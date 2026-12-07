import { Temporal } from '@js-temporal/polyfill'
import { mayAccess, type Principal } from '../../domain/rules/access'
import { recordingConsentStatus } from '../../domain/rules/recording-consent'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext, AuditWriter } from '../ports/audit-writer'
import type { FileRecord } from '../ports/files'
import type { RecordingSuppression } from '../ports/recording-deletion'
import type {
  Recording,
  RecordingInspector,
  RecordingIntent,
  RecordingPolicy,
  RecordingStore,
  RecordingTransaction,
} from '../ports/recordings'
import type { VideoRoom } from '../ports/video-sessions'

export class ManageRecordings {
  constructor(
    private readonly store: RecordingStore,
    private readonly inspector: RecordingInspector,
    private readonly audit: AuditWriter,
    private readonly policy: RecordingPolicy,
    private readonly nextId: () => string,
    private readonly suppression: RecordingSuppression,
    private readonly now = () => new Date(),
  ) {}
  private async run<T>(
    actor: Principal,
    appointmentId: string,
    context: AuditContext,
    execute: (tx: RecordingTransaction) => Promise<T>,
  ) {
    if (!this.policy.enabled) throw new ApplicationError('SERVICE_UNAVAILABLE')
    try {
      return await this.store.transaction(appointmentId, actor, execute)
    } catch (error) {
      if (error instanceof ApplicationError)
        await this.audit.append({
          ...context,
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'recording.access_denied',
          resourceType: 'Appointment',
          resourceId: appointmentId,
          metadata: { reasonCode: error.code },
        })
      throw error
    }
  }
  private author(tx: RecordingTransaction) {
    const c = tx.context,
      actor = c.actor
    if (!actor) throw new ApplicationError('UNAUTHENTICATED')
    if (
      !mayAccess(actor, 'clinical_actor') ||
      !c.professionalLinked ||
      !c.appointment
    )
      throw new ApplicationError('FORBIDDEN')
    return {
      actor,
      appointment: c.appointment,
      basis: c.professionalLinkId
        ? `care_link:${c.professionalLinkId}`
        : 'teleconsult:recording_author',
    }
  }
  private async room(
    tx: RecordingTransaction,
    sessionId: string,
    upload: boolean,
  ) {
    const a = this.author(tx),
      c = tx.context,
      room = await tx.room(sessionId)
    if (!room) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
    if (!c.dataActive || !c.term || c.latest?.action !== 'accept')
      throw new ApplicationError('FORBIDDEN')
    if (
      c.latest.termVersion !== c.term.version ||
      room.termVersion !== c.term.version ||
      c.latest.appointmentVersion !== room.appointmentVersion ||
      (await tx.endRequested(room))
    )
      throw new ApplicationError('CONFLICT')
    const completed =
      a.appointment.status === 'completed' &&
      a.appointment.version === room.appointmentVersion + 1
    if (
      a.appointment.modality !== 'remote' ||
      !['confirmed', 'waiting', 'in_service', 'completed'].includes(
        a.appointment.status,
      ) ||
      (a.appointment.version !== room.appointmentVersion &&
        !(completed && !upload))
    )
      throw new ApplicationError('VIDEO_SESSION_GONE')
    if (upload && completed) throw new ApplicationError('VIDEO_SESSION_GONE')
    const normal = [
      'user_left',
      'professional_ended',
      'technical_failure',
      'server_shutdown',
      ...(!upload ? ['appointment_completed'] : []),
    ]
    if (
      room.status === 'waiting' ||
      !room.startedAt ||
      (room.status === 'ended' &&
        (!room.closedReason || !normal.includes(room.closedReason)))
    )
      throw new ApplicationError('VIDEO_SESSION_GONE')
    if (
      (room.status !== 'ended' && room.expiresAt <= this.now()) ||
      (upload &&
        room.endedAt &&
        +this.now() > +room.endedAt + this.policy.uploadGraceMinutes * 60000)
    )
      throw new ApplicationError('VIDEO_SESSION_GONE')
    const term = await tx.recordingTerm(),
      consent = await tx.latestRecordingConsent(room.id)
    if (
      !term ||
      recordingConsentStatus(consent, term.version) !== 'accepted' ||
      !consent
    )
      throw new ApplicationError('FORBIDDEN')
    if (await this.suppression.grantSuppressed(consent.eventId))
      throw new ApplicationError('FORBIDDEN')
    return { ...a, room, term, consent }
  }
  private times(
    intent: Pick<RecordingIntent, 'startedAt' | 'stoppedAt'>,
    room: VideoRoom,
    grantAt: Date,
  ) {
    const { startedAt, stoppedAt } = intent,
      span = +stoppedAt - +startedAt
    if (
      !Number.isFinite(span) ||
      span <= 0 ||
      stoppedAt > this.now() ||
      span > this.policy.maxMinutes * 60000
    )
      throw new ApplicationError('UNPROCESSABLE_FILE')
    if (startedAt < grantAt) throw new ApplicationError('FORBIDDEN')
    if (
      !room.startedAt ||
      startedAt < room.startedAt ||
      (room.endedAt && stoppedAt > room.endedAt) ||
      stoppedAt > room.expiresAt
    )
      throw new ApplicationError('UNPROCESSABLE_FILE')
  }
  private async capacity(tx: RecordingTransaction, sessionId: string) {
    if (
      (await tx.recordings(sessionId)).filter((row) => row.status !== 'deleted')
        .length >= this.policy.maxPerSession
    )
      throw new ApplicationError('UNPROCESSABLE_FILE')
  }
  prepare(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    input: {
      consentEventId: string
      startedAt: string
      stoppedAt: string
      sha256: string
    },
    context: AuditContext,
  ) {
    return this.run(actor, appointmentId, context, async (tx) => {
      const a = await this.room(tx, sessionId, true)
      if (input.consentEventId !== a.consent.eventId)
        throw new ApplicationError('FORBIDDEN')
      const times = {
        startedAt: new Date(input.startedAt),
        stoppedAt: new Date(input.stoppedAt),
      }
      this.times(times, a.room, a.consent.at)
      await this.capacity(tx, sessionId)
      return {
        id: this.nextId(),
        appointmentId,
        sessionId,
        patientId: a.appointment.patientId,
        consentEventId: a.consent.eventId,
        ...times,
        sha256: input.sha256,
      }
    })
  }
  async commit(
    actor: Principal,
    intent: RecordingIntent,
    fileId: string,
    context: AuditContext,
  ) {
    const file = await this.run(
      actor,
      intent.appointmentId,
      context,
      async (tx) => {
        const a = await this.room(tx, intent.sessionId, true),
          file = await tx.provisionalFile(fileId)
        if (
          a.consent.eventId !== intent.consentEventId ||
          a.appointment.patientId !== intent.patientId ||
          !file ||
          file.category !== 'recording' ||
          file.linkedResourceType !== 'Recording' ||
          file.linkedResourceId !== intent.id ||
          file.ownerPatientId !== intent.patientId ||
          file.uploadedBy !== a.actor.userId ||
          file.revokedAt
        )
          throw new ApplicationError('FORBIDDEN')
        if (file.sha256 !== intent.sha256)
          throw new ApplicationError('UNPROCESSABLE_FILE')
        this.times(intent, a.room, a.consent.at)
        return file
      },
    )
    const metadata = await this.inspector.inspect(file)
    if (
      Math.abs(metadata.durationMs - (+intent.stoppedAt - +intent.startedAt)) >
      this.policy.durationToleranceSeconds * 1000
    )
      throw new ApplicationError('UNPROCESSABLE_FILE')
    return this.run(actor, intent.appointmentId, context, async (tx) => {
      const a = await this.room(tx, intent.sessionId, true),
        current = await tx.provisionalFile(fileId)
      if (
        a.consent.eventId !== intent.consentEventId ||
        !current ||
        current.sha256 !== file.sha256 ||
        current.storageKey !== file.storageKey ||
        current.revokedAt
      )
        throw new ApplicationError('FORBIDDEN')
      this.times(intent, a.room, a.consent.at)
      await this.capacity(tx, intent.sessionId)
      const at = this.now(),
        retentionUntil = new Date(
          Temporal.Instant.from(at.toISOString())
            .toZonedDateTimeISO('UTC')
            .add({ days: this.policy.retentionDays }).epochMilliseconds,
        )
      const recording = await tx.createRecording(
        intent,
        fileId,
        a.actor.userId,
        at,
        metadata,
        retentionUntil,
      )
      await tx.audit.append({
        ...context,
        actorUserId: a.actor.userId,
        actorRoles: a.actor.roles,
        action: 'recording.stored',
        resourceType: 'Recording',
        resourceId: recording.id,
        subjectPatientId: intent.patientId,
        authorizationBasis: a.basis,
      })
      return {
        recordingId: recording.id,
        status: 'stopped' as const,
        retentionUntil,
      }
    })
  }
  private async readable(tx: RecordingTransaction, recording: Recording) {
    return (
      !(await tx.withdrawnSince(recording)) &&
      recording.status === 'stopped' &&
      !recording.revokedAt &&
      !recording.deletedAt &&
      recording.retentionUntil > this.now() &&
      !!recording.file &&
      !recording.file.revokedAt &&
      !(await this.suppression.suppressed(recording.file)) &&
      (!['staging', 'production'].includes(this.policy.environment) ||
        recording.file.scanStatus === 'clean')
    )
  }
  list(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    context: AuditContext,
  ) {
    return this.run(actor, appointmentId, context, async (tx) => {
      const a = await this.room(tx, sessionId, false),
        all = await tx.recordings(sessionId),
        visible = await Promise.all(
          all.map(async (row) =>
            row.createdBy === a.actor.userId && (await this.readable(tx, row))
              ? row
              : null,
          ),
        ),
        rows = visible.filter((row) => row !== null)
      if (all.length && !rows.length)
        throw new ApplicationError('VIDEO_SESSION_GONE')
      await tx.audit.append({
        ...context,
        actorUserId: a.actor.userId,
        actorRoles: a.actor.roles,
        action: 'recording.listed',
        resourceType: 'VideoSession',
        resourceId: sessionId,
        subjectPatientId: a.appointment.patientId,
        authorizationBasis: a.basis,
        metadata: { count: rows.length },
      })
      return {
        items: rows.flatMap((row) =>
          row.file
            ? [
                {
                  recordingId: row.id,
                  status: row.status,
                  startedAt: row.startedAt,
                  stoppedAt: row.stoppedAt,
                  durationMs: row.durationMs,
                  retentionUntil: row.retentionUntil,
                  fileId: row.fileId,
                  file: {
                    id: row.file.id,
                    contentType: row.file.contentTypeDetected,
                    size: row.file.size,
                    sha256: row.file.sha256,
                  },
                },
              ]
            : [],
        ),
      }
    })
  }
  async canUpload(actor: Principal, patientId: string) {
    const since = new Date(+this.now() - this.policy.uploadGraceMinutes * 60000)
    for (const candidate of await this.store.uploadCandidates(
      patientId,
      actor.userId,
      since,
    )) {
      try {
        if (
          await this.store.transaction(
            candidate.appointmentId,
            actor,
            async (tx) => {
              await this.room(tx, candidate.sessionId, true)
              return true
            },
          )
        )
          return true
      } catch (error) {
        if (!(error instanceof ApplicationError)) throw error
      }
    }
    return false
  }
  async fileBasis(actor: Principal, file: FileRecord, context: AuditContext) {
    const appointmentId = await this.store.appointmentForFile(file.id)
    if (!appointmentId) return false
    try {
      return await this.run(actor, appointmentId, context, async (tx) => {
        const row = await tx.recordingByFile(file.id)
        if (!row) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        const author = this.author(tx)
        if (row.createdBy !== author.actor.userId)
          throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        if (!(await this.readable(tx, row)))
          throw new ApplicationError('VIDEO_SESSION_GONE')
        const a = await this.room(tx, row.sessionId, false)
        if (row.createdBy !== a.actor.userId)
          throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        return { authorizationBasis: a.basis }
      })
    } catch (error) {
      if (
        error instanceof ApplicationError &&
        error.code !== 'VIDEO_SESSION_GONE'
      )
        return false
      throw error
    }
  }
}
