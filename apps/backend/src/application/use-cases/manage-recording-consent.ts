import type { Principal } from '../../domain/rules/access'
import { recordingConsentStatus } from '../../domain/rules/recording-consent'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext, AuditWriter } from '../ports/audit-writer'
import type {
  RecordingConsentStore,
  RecordingConsentTransaction,
  RecordingControl,
  RecordingControlCommand,
} from '../ports/recording-consent'
import type { RecordingSuppression } from '../ports/recording-deletion'
import type {
  VideoMember,
  VideoRoom,
  VideoSessionProvider,
} from '../ports/video-sessions'
import { authorizeTeleconsultParticipant } from './authorize-teleconsult-participant'
import { isVideoRoomCurrent } from './authorize-video-room'

export class ManageRecordingConsent {
  constructor(
    private readonly store: RecordingConsentStore,
    private readonly audit: AuditWriter,
    private readonly policy: {
      enabled: boolean
      adultAgeYears: number
      maxBytes: number
      maxMinutes: number
      maxFiles: number
      heartbeatSeconds: number
      captureLeaseSeconds: number
      uploadGraceMinutes: number
      durationToleranceSeconds: number
      retrySeconds: number
    },
    private readonly suppression: RecordingSuppression,
    private readonly provider: VideoSessionProvider,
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
      member: VideoMember,
      room: VideoRoom,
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
        return execute(tx, a.guardianLinkId, member, room)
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
  private async consentState(
    tx: RecordingConsentTransaction,
    sessionId: string,
  ) {
    const term = await tx.recordingTerm()
    if (!term) throw new ApplicationError('CONFLICT')
    const consent = await tx.latestRecordingConsent(sessionId)
    const status =
      consent?.kind === 'grant' &&
      (await this.suppression.grantSuppressed(consent.eventId))
        ? ('revoked' as const)
        : recordingConsentStatus(consent, term.version)
    return { term, consent, status, recordingAllowed: status === 'accepted' }
  }
  private async publicControl(
    tx: RecordingConsentTransaction,
    sessionId: string,
    control: RecordingControl,
    grantId: string | null,
  ) {
    const capture = control.capture
    let active = false
    if (
      capture &&
      capture.consentEventId === grantId &&
      capture.expiresAt > this.now()
    ) {
      const members = await tx.members(sessionId)
      const owner = members.find(
        (m) => m.id === capture.participantId && m.role === 'professional',
      )
      active =
        !!owner?.authSessionId &&
        owner.connectionId === capture.connectionId &&
        ['patient', 'professional'].every((role) =>
          members.some(
            (m) =>
              m.role === role &&
              m.connectionState === 'connected' &&
              !m.leftAt &&
              !!m.connectionId &&
              this.provider.connected(m.id, m.connectionId),
          ),
        )
      if (active && owner?.authSessionId) {
        const context = await tx.contextFor({
          userId: owner.userId,
          sessionId: owner.authSessionId,
        })
        try {
          active =
            authorizeTeleconsultParticipant(
              context,
              false,
              this.policy.adultAgeYears,
              this.now(),
            ).role === 'professional'
        } catch (error) {
          if (!(error instanceof ApplicationError)) throw error
          active = false
        }
      }
    }
    return {
      requestedAt: control.requestedAt,
      capture:
        active && capture
          ? {
              captureId: capture.captureId,
              consentEventId: capture.consentEventId,
              startedAt: capture.startedAt,
              expiresAt: capture.expiresAt,
            }
          : null,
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
        const { term, consent, status, recordingAllowed } =
          await this.consentState(tx, sessionId)
        const control = await this.publicControl(
          tx,
          sessionId,
          await tx.recordingControl(sessionId),
          recordingAllowed ? (consent?.eventId ?? null) : null,
        )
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
          recordingAllowed,
          consent,
          serverNow: this.now(),
          policy: {
            maxBytes: this.policy.maxBytes,
            maxMinutes: this.policy.maxMinutes,
            maxFiles: this.policy.maxFiles,
            heartbeatSeconds: this.policy.heartbeatSeconds,
            captureLeaseSeconds: this.policy.captureLeaseSeconds,
            uploadGraceMinutes: this.policy.uploadGraceMinutes,
            durationToleranceSeconds: this.policy.durationToleranceSeconds,
            retrySeconds: this.policy.retrySeconds,
          },
          control,
        }
      },
    )
  }
  async record(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    input: { termVersion: string; accepted: boolean; guardianLinkId?: string },
    context: AuditContext,
  ) {
    const result = await this.run(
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
        await tx.updateRecordingControl(sessionId, { capture: null })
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
    this.provider.notify(sessionId, 'recording-consent', {
      status: result.status,
      recordingAllowed: result.status === 'accepted',
    })
    return result
  }
  async control(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    input: RecordingControlCommand,
    context: AuditContext,
  ) {
    const result = await this.run(
      actor,
      appointmentId,
      sessionId,
      context,
      false,
      async (tx, _guardian, member, room) => {
        if (
          member.role !== 'professional' ||
          !member.connectionId ||
          !this.provider.connected(member.id, member.connectionId)
        )
          throw new ApplicationError('FORBIDDEN')
        const state = await this.consentState(tx, sessionId)
        const control = await tx.recordingControl(sessionId)
        const current = await this.publicControl(
          tx,
          sessionId,
          control,
          state.recordingAllowed ? (state.consent?.eventId ?? null) : null,
        )
        const at = this.now()
        if (input.action === 'request') {
          if (current.capture) throw new ApplicationError('CONFLICT')
          await tx.updateRecordingControl(sessionId, { requestedAt: at })
          current.requestedAt = at
        } else if (input.action === 'stop') {
          // A late stop may never stop a different/newer capture or another connection.
          if (control.capture?.captureId === input.captureId) {
            if (
              control.capture.participantId !== member.id ||
              control.capture.connectionId !== member.connectionId ||
              control.capture.consentEventId !== input.consentEventId
            )
              throw new ApplicationError('CONFLICT')
            await tx.updateRecordingControl(sessionId, { capture: null })
            current.capture = null
          }
        } else {
          if (
            !state.recordingAllowed ||
            state.consent?.eventId !== input.consentEventId
          )
            throw new ApplicationError('FORBIDDEN')
          const members = await tx.members(sessionId)
          if (
            !['patient', 'professional'].every((role) =>
              members.some(
                (m) =>
                  m.role === role &&
                  m.connectionState === 'connected' &&
                  !m.leftAt &&
                  !!m.connectionId &&
                  this.provider.connected(m.id, m.connectionId),
              ),
            )
          )
            throw new ApplicationError('CONFLICT')
          const existing = control.capture
          const owned =
            current.capture?.captureId === input.captureId &&
            existing?.participantId === member.id &&
            existing.connectionId === member.connectionId
          if (
            (current.capture && !owned) ||
            (input.action === 'renew' && !owned) ||
            (input.action === 'start' &&
              existing?.captureId === input.captureId &&
              !owned)
          )
            throw new ApplicationError('CONFLICT')
          const capture = {
            captureId: input.captureId,
            consentEventId: input.consentEventId,
            participantId: member.id,
            connectionId: member.connectionId,
            startedAt: owned && existing ? existing.startedAt : at,
            expiresAt: new Date(
              Math.min(
                +room.expiresAt,
                +at + this.policy.captureLeaseSeconds * 1000,
              ),
            ),
          }
          await tx.updateRecordingControl(sessionId, { capture })
          current.capture = {
            captureId: capture.captureId,
            consentEventId: capture.consentEventId,
            startedAt: capture.startedAt,
            expiresAt: capture.expiresAt,
          }
        }
        if (input.action !== 'renew')
          await tx.audit.append({
            ...context,
            actorUserId: actor.userId,
            actorRoles: tx.context.actor?.roles ?? [],
            action: `recording.capture_${input.action}`,
            resourceType: 'VideoSession',
            resourceId: sessionId,
            subjectPatientId: tx.context.appointment?.patientId,
            authorizationBasis: 'teleconsult:professional',
          })
        return { serverNow: at, control: current }
      },
    )
    if (input.action !== 'renew')
      this.provider.notify(sessionId, 'recording-state', {
        control: result.control,
      })
    return result
  }
}
