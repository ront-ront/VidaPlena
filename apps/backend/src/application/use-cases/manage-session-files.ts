import { Temporal } from '@js-temporal/polyfill'
import type { Principal } from '../../domain/rules/access'
import { attachmentFormats } from '../../domain/rules/file-formats'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext, AuditWriter } from '../ports/audit-writer'
import type { FileRecord } from '../ports/files'
import type {
  SessionFileIncorporation,
  SessionFileIntent,
  SessionFileStore,
  SessionFileTransaction,
  SharedSessionFile,
} from '../ports/session-files'
import { type AuthorizeClinical, clinicalBasisId } from './authorize-clinical'
import { authorizeTeleconsultParticipant } from './authorize-teleconsult-participant'
import { isVideoRoomCurrent } from './authorize-video-room'
import type { ManageCareLinks } from './manage-care-links'

export class ManageSessionFiles {
  constructor(
    private readonly store: SessionFileStore,
    private readonly clinical: AuthorizeClinical,
    private readonly links: ManageCareLinks,
    private readonly audit: AuditWriter,
    private readonly policy: {
      enabled: boolean
      adultAgeYears: number
      retentionYears: number
      environment: string
      maxBytes: number
      maxFiles: number
    },
    private readonly nextId: () => string,
    private readonly now = () => new Date(),
  ) {}
  private async run<T>(
    actor: Principal,
    appointmentId: string,
    context: AuditContext,
    fn: (tx: SessionFileTransaction) => Promise<T>,
  ) {
    try {
      return await this.store.transaction(appointmentId, actor, fn)
    } catch (error) {
      if (error instanceof ApplicationError)
        await this.audit.append({
          ...context,
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          action: 'session_file.access_denied',
          resourceType: 'Appointment',
          resourceId: appointmentId,
          metadata: { reasonCode: error.code },
        })
      throw error
    }
  }
  private async participant(
    tx: SessionFileTransaction,
    actor: Principal,
    sessionId: string,
  ) {
    if (!this.policy.enabled) throw new ApplicationError('SERVICE_UNAVAILABLE')
    const authority = authorizeTeleconsultParticipant(
      tx.context,
      false,
      this.policy.adultAgeYears,
      this.now(),
    )
    const room = await tx.room(sessionId)
    if (!room) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
    if (
      room.status !== 'active' ||
      !(await isVideoRoomCurrent(tx, room, this.now()))
    )
      throw new ApplicationError('VIDEO_SESSION_GONE')
    const member = (await tx.members(sessionId)).find(
      (m) =>
        m.userId === authority.actor.userId &&
        m.authSessionId === actor.sessionId &&
        m.role === authority.role &&
        m.connectionState === 'connected' &&
        !m.leftAt,
    )
    if (!member) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
    return authority
  }
  private readable(row: SharedSessionFile) {
    return (
      !row.revokedAt &&
      !row.file.revokedAt &&
      row.file.category === 'attachment' &&
      (!['staging', 'production'].includes(this.policy.environment) ||
        row.file.scanStatus === 'clean')
    )
  }
  private projection(row: SharedSessionFile) {
    const i = row.incorporation
    return {
      sharedFileId: row.id,
      fileId: row.fileId,
      uploadedBy: row.uploadedBy,
      sharedAt: row.sharedAt,
      visibility: row.visibility,
      contentType: row.file.contentTypeDetected,
      size: row.file.size,
      incorporation: i
        ? {
            id: i.id,
            recordId: i.recordId,
            encounterId: i.encounterId,
            incorporatedAt: i.incorporatedAt,
            incorporatedBy: i.incorporatedByProfessionalId,
          }
        : null,
    }
  }
  private incorporationView(row: SessionFileIncorporation, fileId: string) {
    return {
      id: row.id,
      sharedFileId: row.sharedFileId,
      fileId,
      recordId: row.recordId,
      encounterId: row.encounterId,
      incorporatedBy: row.incorporatedByProfessionalId,
      incorporatedAt: row.incorporatedAt,
    }
  }
  prepare(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    context: AuditContext,
  ) {
    return this.run(actor, appointmentId, context, async (tx) => {
      const a = await this.participant(tx, actor, sessionId)
      return {
        id: this.nextId(),
        appointmentId,
        sessionId,
        patientId: a.appointment.patientId,
        visibility: 'participants' as const,
      }
    })
  }
  commit(
    actor: Principal,
    intent: SessionFileIntent,
    fileId: string,
    context: AuditContext,
  ) {
    return this.run(actor, intent.appointmentId, context, async (tx) => {
      const a = await this.participant(tx, actor, intent.sessionId),
        file = await tx.file(fileId)
      if (
        a.appointment.patientId !== intent.patientId ||
        !file ||
        file.uploadedBy !== a.actor.userId ||
        file.category !== 'attachment' ||
        file.ownerPatientId !== intent.patientId ||
        file.linkedResourceType !== 'SharedSessionFile' ||
        file.linkedResourceId !== intent.sessionId ||
        file.revokedAt
      )
        throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
      const row = await tx.createShared(
        intent,
        fileId,
        a.actor.userId,
        this.now(),
      )
      await tx.audit.append({
        ...context,
        actorUserId: a.actor.userId,
        actorRoles: a.actor.roles,
        action: 'session_file.shared',
        resourceType: 'SharedSessionFile',
        resourceId: row.id,
        subjectPatientId: intent.patientId,
        authorizationBasis: 'teleconsult:participant',
      })
      return {
        sharedFileId: row.id,
        fileId,
        uploadedBy: row.uploadedBy,
        sharedAt: row.sharedAt,
      }
    })
  }
  list(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    context: AuditContext,
  ) {
    return this.run(actor, appointmentId, context, async (tx) => {
      const a = await this.participant(tx, actor, sessionId),
        items = (await tx.listShared(sessionId))
          .filter((row) => this.readable(row))
          .map((row) => this.projection(row))
      await tx.audit.append({
        ...context,
        actorUserId: a.actor.userId,
        actorRoles: a.actor.roles,
        action: 'session_file.listed',
        resourceType: 'VideoSession',
        resourceId: sessionId,
        subjectPatientId: a.appointment.patientId,
        authorizationBasis: 'teleconsult:participant',
        metadata: { count: items.length },
      })
      return {
        items,
        policy: {
          maxBytes: this.policy.maxBytes,
          maxFiles: this.policy.maxFiles,
          formats: attachmentFormats,
        },
      }
    })
  }
  attach(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    sharedId: string,
    input: { patientId: string; encounterId: string; reason: string },
    context: AuditContext,
  ) {
    return this.run(actor, appointmentId, context, async (tx) => {
      const a = await this.participant(tx, actor, sessionId)
      if (
        a.role !== 'professional' ||
        a.appointment.patientId !== input.patientId
      )
        throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
      const basis = await this.links.basis(
        tx.clinical,
        actor,
        input.patientId,
        appointmentId,
      )
      if (basis.phase !== 'during')
        throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
      const encounter = await tx.clinical.encounterByAppointment(appointmentId),
        row = await tx.shared(sharedId)
      if (
        !encounter ||
        encounter.id !== input.encounterId ||
        encounter.professionalId !== basis.professionalId ||
        encounter.status !== 'in_progress' ||
        !row ||
        row.sessionId !== sessionId ||
        !this.readable(row)
      )
        throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
      if (row.incorporation) {
        if (
          row.incorporation.encounterId !== input.encounterId ||
          row.incorporation.reason !== input.reason ||
          row.incorporation.incorporatedByProfessionalId !==
            basis.professionalId
        )
          throw new ApplicationError('CONFLICT')
        return this.incorporationView(row.incorporation, row.fileId)
      }
      const at = this.now(),
        until = new Date(
          Temporal.Instant.from(at.toISOString())
            .toZonedDateTimeISO('UTC')
            .add({ years: this.policy.retentionYears }).epochMilliseconds,
        )
      const incorporation = await tx.createIncorporation(
        {
          sharedFileId: row.id,
          recordId: encounter.recordId,
          encounterId: encounter.id,
          incorporatedByProfessionalId: basis.professionalId,
          reason: input.reason,
          incorporatedAt: at,
        },
        { years: this.policy.retentionYears, until },
      )
      await tx.clinical.appendTimeline({
        type: 'session_file',
        resourceId: incorporation.id,
        recordId: encounter.recordId,
        occurredAt: at,
        professionalId: basis.professionalId,
        specialtyId: null,
        modality: 'remote',
        summary:
          'Arquivo compartilhado em teleconsulta, incorporado pelo profissional.',
      })
      await tx.audit.append({
        ...context,
        actorUserId: a.actor.userId,
        actorRoles: a.actor.roles,
        action: 'session_file.incorporated',
        resourceType: 'SessionFileIncorporation',
        resourceId: incorporation.id,
        subjectPatientId: input.patientId,
        authorizationBasis: clinicalBasisId(basis),
      })
      return this.incorporationView(incorporation, row.fileId)
    })
  }
  async canUpload(actor: Principal, patientId: string) {
    for (const appointmentId of await this.store.activeAppointments(
      patientId,
    )) {
      try {
        if (
          await this.store.transaction(appointmentId, actor, async (tx) => {
            const room = await tx.currentRoom()
            if (!room) return false
            await this.participant(tx, actor, room.id)
            return true
          })
        )
          return true
      } catch (error) {
        if (!(error instanceof ApplicationError)) throw error
      }
    }
    return false
  }
  async clinicalDetail(actor: Principal, id: string, context: AuditContext) {
    const appointmentId = await this.store.appointmentForIncorporation(id)
    if (!appointmentId) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
    return this.run(actor, appointmentId, context, async (tx) => {
      const row = await tx.incorporatedFile(id)
      if (
        !row?.incorporation ||
        !row.file.ownerPatientId ||
        !this.readable(row)
      )
        throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
      const basis = await this.clinical.basis(
        tx.clinical,
        actor,
        row.file.ownerPatientId,
      )
      if (basis.phase === 'pre')
        throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
      await tx.audit.append({
        ...context,
        actorUserId: actor.userId,
        actorRoles: actor.roles,
        action: 'session_file.clinical_read',
        resourceType: 'SessionFileIncorporation',
        resourceId: id,
        subjectPatientId: row.file.ownerPatientId,
        authorizationBasis: clinicalBasisId(basis),
      })
      return { ...this.projection(row), sourceSessionId: row.sessionId }
    })
  }
  async fileBasis(actor: Principal, file: FileRecord, context: AuditContext) {
    const appointmentId = await this.store.appointmentForFile(file.id)
    if (!appointmentId) return false
    try {
      return await this.run(actor, appointmentId, context, async (tx) => {
        const row = await tx.sharedByFile(file.id)
        if (!row || !this.readable(row))
          throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        try {
          await this.participant(tx, actor, row.sessionId)
          return { authorizationBasis: 'teleconsult:participant' }
        } catch (error) {
          if (!(error instanceof ApplicationError)) throw error
        }
        if (!row.incorporation || !file.ownerPatientId)
          throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        const basis = await this.clinical.basis(
          tx.clinical,
          actor,
          file.ownerPatientId,
        )
        if (basis.phase === 'pre')
          throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        return { authorizationBasis: clinicalBasisId(basis) }
      })
    } catch (error) {
      if (error instanceof ApplicationError) return false
      throw error
    }
  }
}
