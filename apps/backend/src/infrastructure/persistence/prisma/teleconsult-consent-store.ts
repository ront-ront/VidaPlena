import { ApplicationError } from '../../../application/errors/application-error'
import type {
  TeleconsultConsentStore,
  TeleconsultConsentTransaction,
  TeleconsultEvent,
} from '../../../application/ports/teleconsult-consent'
import type { PrismaClient } from '../../../generated/prisma/client'
import { PrismaAuditWriter } from './audit-writer'
import {
  currentRecordingTerm,
  latestRecordingConsent,
} from './recording-consent-store'
import {
  lockTeleconsultContext,
  readTeleconsultContext,
} from './teleconsult-context'

export class PrismaTeleconsultConsentStore implements TeleconsultConsentStore {
  constructor(
    private readonly db: PrismaClient,
    private readonly idlePolicy: {
      internalMinutes: number
      patientMinutes: number
    },
    private readonly now = () => new Date(),
  ) {}

  transaction<T>(
    appointmentId: string,
    proof: { userId: string; sessionId: string },
    run: (tx: TeleconsultConsentTransaction) => Promise<T>,
  ): Promise<T> {
    return this.db.$transaction(async (tx) => {
      // Same lock order as data consent, booking and account changes.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(775001)`
      await lockTeleconsultContext(tx, appointmentId)
      const now = this.now()
      const { context, actor, appointment, last } =
        await readTeleconsultContext(
          tx,
          appointmentId,
          proof,
          this.idlePolicy,
          now,
        )
      return run({
        context,
        recordingSummary: async () => {
          const term = await currentRecordingTerm(tx, now)
          const room = await tx.videoSession.findFirst({
            where: { appointmentId, status: { not: 'ended' } },
            select: { id: true },
          })
          return {
            term,
            consent: room
              ? await latestRecordingConsent(tx, appointmentId, room.id)
              : null,
          }
        },
        append: async (action, guardianLinkId, documentVersionId) => {
          const documentId =
            action === 'revoke' ? last?.documentVersionId : documentVersionId
          if (!appointment || !actor || !documentId)
            throw new ApplicationError('CONFLICT')
          const row = await tx.teleconsultConsent.create({
            data: {
              appointmentId,
              appointmentVersion: appointment.version,
              patientId: appointment.patientId,
              actorUserId: actor.userId,
              guardianLinkId,
              documentVersionId: documentId,
              action,
              occurredAt: now,
            },
            include: { documentVersion: true },
          })
          return {
            eventId: row.id,
            appointmentId,
            appointmentVersion: row.appointmentVersion,
            termVersion: row.documentVersion.version,
            action,
            actorUserId: row.actorUserId,
            guardianLinkId,
            at: row.occurredAt,
          }
        },
        requestEnd: async (event: TeleconsultEvent) => {
          await tx.teleconsultTerminationRequest.create({
            data: {
              appointmentId,
              consentEventId: event.eventId,
              requestedAt: now,
            },
          })
        },
        audit: new PrismaAuditWriter(tx),
      })
    })
  }
}
