import { mayAccess, type Principal } from '../../domain/rules/access'
import { isUnderCivilAge } from '../../domain/rules/patient-identity'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext, AuditWriter } from '../ports/audit-writer'
import type {
  DeletionPolicy,
  RecordingDeletionStore,
  RecordingSuppression,
} from '../ports/recording-deletion'
import type { RecordingStorage } from '../ports/recordings'
import type { VideoSessionProvider } from '../ports/video-sessions'

export class ManageRecordingDeletion {
  constructor(
    private readonly store: RecordingDeletionStore,
    private readonly suppression: RecordingSuppression,
    private readonly storage: RecordingStorage,
    private readonly provider: VideoSessionProvider,
    private readonly audit: AuditWriter,
    private readonly policy: DeletionPolicy & { adultAgeYears: number },
    private readonly now = () => new Date(),
  ) {}
  async revoke(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    context: AuditContext,
  ) {
    let result: {
      status: 'revoked'
      revokedAt: Date
      deletionJobId: string
      grantIds: string[]
    }
    try {
      result = await this.store.transaction(
        appointmentId,
        actor,
        async (tx) => {
          const c = tx.context,
            a = c.actor,
            appointment = c.appointment
          if (!a) throw new ApplicationError('UNAUTHENTICATED')
          if (
            !mayAccess(a, 'session') ||
            !a.roles.includes('patient') ||
            !appointment
          )
            throw new ApplicationError('FORBIDDEN')
          const self =
            appointment.patientUserId === a.userId &&
            !isUnderCivilAge(
              appointment.birthDate,
              this.now(),
              this.policy.adultAgeYears,
            )
          if (!self && !c.guardianLinkId)
            throw new ApplicationError('FORBIDDEN')
          if (!(await tx.room(sessionId)))
            throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
          const last = await tx.latestRecordingConsent(sessionId)
          if (!last || last.kind === 'reject')
            throw new ApplicationError('CONFLICT')
          if (last.kind === 'revoke') {
            const job = await tx.deletionForEvent(last.eventId)
            if (!job) throw new ApplicationError('CONFLICT')
            return {
              status: 'revoked' as const,
              revokedAt: last.at,
              deletionJobId: job.id,
              grantIds: await tx.withdrawnGrants(last.eventId),
            }
          }
          const at = this.now(),
            event = await tx.appendRecordingConsent({
              sessionId,
              patientId: appointment.patientId,
              actorId: a.userId,
              guardianLinkId: self ? null : c.guardianLinkId,
              documentVersionId: await tx.termForEvent(last.eventId),
              kind: 'revoke',
              at,
            })
          const job = await tx.enqueue(
            sessionId,
            'recording_revoked',
            event.eventId,
            at,
            this.policy,
          )
          await tx.audit.append({
            ...context,
            actorUserId: a.userId,
            actorRoles: a.roles,
            action: 'recording.consent_revoked',
            resourceType: 'RecordingConsentEvent',
            resourceId: event.eventId,
            subjectPatientId: appointment.patientId,
            authorizationBasis: self ? 'patient:self' : 'guardian:active',
            metadata: { deletionJobId: job.id },
          })
          return {
            status: 'revoked' as const,
            revokedAt: at,
            deletionJobId: job.id,
            grantIds: await tx.withdrawnGrants(event.eventId),
          }
        },
      )
    } catch (e) {
      if (e instanceof ApplicationError)
        await this.audit.append({
          ...context,
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'recording.revocation_denied',
          resourceType: 'VideoSession',
          resourceId: sessionId,
          metadata: { reasonCode: e.code },
        })
      throw e
    }
    this.provider.notify(sessionId, 'recording-consent', {
      recordingAllowed: false,
      status: 'revoked',
    })
    // Acknowledged withdrawal must outlive a DB restore. Failed replication leaves the
    // logical block/job committed and returns503; an identical retry repairs the ledger.
    try {
      for (const grantId of result.grantIds)
        await this.suppression.suppressGrant(grantId)
      for (const file of await this.store.files(result.deletionJobId))
        await this.suppression.suppress(file)
    } catch {
      throw new ApplicationError('SERVICE_UNAVAILABLE')
    }
    const { grantIds: _grantIds, ...response } = result
    return response
  }
  async runOnce() {
    const at = this.now()
    await this.store.reconcile(this.policy, at)
    if (!this.policy.enabled) return 0
    let count = 0
    for (let i = 0; i < 25; i++) {
      const job = await this.store.claim(this.now(), this.policy.leaseSeconds)
      if (!job) break
      try {
        const files = await this.store.files(job.id)
        if (!job.localDeletedAt) {
          // Persist both ledgers before removing any byte. Partial success is safely replayable.
          for (const file of files) await this.suppression.suppress(file)
          for (const file of files) await this.storage.remove(file)
          await this.store.localDeleted(job, this.now())
          count++
          continue
        }
        if (job.backupDueAt <= this.now()) {
          await this.suppression.rotate(files)
          await this.store.complete(job, this.now())
        }
        count++
      } catch {
        await this.store.retry(
          job,
          new Date(+this.now() + this.policy.retrySeconds * 1000),
          'RECORDING_PURGE_RETRY',
        )
        // Alert contains no path, content or underlying error; DB retains pending work.
        throw new ApplicationError('SERVICE_UNAVAILABLE')
      }
    }
    return count
  }
}
