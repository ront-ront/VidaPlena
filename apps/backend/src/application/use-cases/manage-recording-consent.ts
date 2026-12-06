import type { Principal } from '../../domain/rules/access'
import { recordingConsentStatus } from '../../domain/rules/recording-consent'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext, AuditWriter } from '../ports/audit-writer'
import type {
  RecordingConsentStore,
  RecordingConsentTransaction,
} from '../ports/recording-consent'
import { authorizeTeleconsultParticipant } from './authorize-teleconsult-participant'
import { isVideoRoomCurrent } from './authorize-video-room'

export class ManageRecordingConsent {
  constructor(
    private readonly store: RecordingConsentStore,
    private readonly audit: AuditWriter,
    private readonly policy: { enabled: boolean; adultAgeYears: number },
    private readonly now = () => new Date(),
  ) {}
  private async run<T>(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    context: AuditContext,
    command: boolean,
    execute: (
      tx: RecordingConsentTransaction,
      guardian: string | null,
    ) => Promise<T>,
  ) {
    if (!this.policy.enabled) throw new ApplicationError('SERVICE_UNAVAILABLE')
    try {
      return await this.store.transaction(appointmentId, actor, async (tx) => {
        const a = authorizeTeleconsultParticipant(
            tx.context,
            command,
            this.policy.adultAgeYears,
            this.now(),
          ),
          room = await tx.room(sessionId)
        if (!room) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        if (
          room.status !== 'active' ||
          !(await isVideoRoomCurrent(tx, room, this.now()))
        )
          throw new ApplicationError('VIDEO_SESSION_GONE')
        const member = (await tx.members(sessionId)).find(
          (m) =>
            m.userId === a.actor.userId &&
            m.authSessionId === actor.sessionId &&
            m.role === a.role &&
            m.connectionState === 'connected' &&
            !m.leftAt,
        )
        if (!member) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        return execute(tx, a.guardianLinkId)
      })
    } catch (error) {
      if (error instanceof ApplicationError)
        await this.audit.append({
          ...context,
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'recording.consent_denied',
          resourceType: 'VideoSession',
          resourceId: sessionId,
          metadata: { reasonCode: error.code },
        })
      throw error
    }
  }
  read(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    context: AuditContext,
  ) {
    return this.run(
      actor,
      appointmentId,
      sessionId,
      context,
      false,
      async (tx) => {
        const term = await tx.recordingTerm()
        if (!term) throw new ApplicationError('CONFLICT')
        const consent = await tx.latestRecordingConsent(sessionId),
          status = recordingConsentStatus(consent, term.version)
        await tx.audit.append({
          ...context,
          actorUserId: actor.userId,
          actorRoles: tx.context.actor?.roles ?? [],
          action: 'recording.consent_viewed',
          resourceType: 'VideoSession',
          resourceId: sessionId,
          subjectPatientId: tx.context.appointment?.patientId,
          authorizationBasis: 'teleconsult:participant',
        })
        return {
          sessionId,
          term: { version: term.version, text: term.text },
          status,
          recordingAllowed: status === 'accepted',
          consent,
        }
      },
    )
  }
  record(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    input: { termVersion: string; accepted: boolean; guardianLinkId?: string },
    context: AuditContext,
  ) {
    return this.run(
      actor,
      appointmentId,
      sessionId,
      context,
      true,
      async (tx, guardian) => {
        const term = await tx.recordingTerm()
        if (!term || term.version !== input.termVersion)
          throw new ApplicationError('CONFLICT')
        if (input.guardianLinkId && input.guardianLinkId !== guardian)
          throw new ApplicationError('FORBIDDEN')
        const last = await tx.latestRecordingConsent(sessionId)
        if (!input.accepted && last?.kind === 'grant')
          throw new ApplicationError('CONFLICT', [
            {
              field: 'accepted',
              reason:
                'Use a revogação da gravação para retirar um aceite já registrado.',
            },
          ])
        const patientId = tx.context.appointment?.patientId
        if (!patientId) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        const event = await tx.appendRecordingConsent({
          sessionId,
          patientId,
          actorId: actor.userId,
          guardianLinkId: guardian,
          documentVersionId: term.id,
          kind: input.accepted ? 'grant' : 'reject',
          at: this.now(),
        })
        await tx.audit.append({
          ...context,
          actorUserId: actor.userId,
          actorRoles: tx.context.actor?.roles ?? [],
          action: `recording.consent_${event.kind}`,
          resourceType: 'RecordingConsentEvent',
          resourceId: event.eventId,
          subjectPatientId: patientId,
          authorizationBasis: guardian ? 'guardian:active' : 'patient:self',
          metadata: { version: term.version },
        })
        return {
          eventId: event.eventId,
          status: recordingConsentStatus(event, term.version),
          at: event.at,
        }
      },
    )
  }
}
