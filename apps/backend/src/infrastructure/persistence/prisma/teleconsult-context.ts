import type {
  TeleconsultAction,
  TeleconsultContext,
} from '../../../application/ports/teleconsult-consent'
import type { Prisma } from '../../../generated/prisma/client'
import { readPrincipal } from './access-store'
import { dataConsentState } from './consent-state'

/** Caller holds the consent lock. Authentication below is a read-only snapshot. */
export async function lockTeleconsultContext(
  tx: Prisma.TransactionClient,
  appointmentId: string,
) {
  await tx.$queryRaw`SELECT "id" FROM "Appointment" WHERE "id"=${appointmentId}::uuid FOR UPDATE`
}

// Caller holds the consent lock and the appointment row lock. No session row is updated here.
export async function readTeleconsultContext(
  tx: Prisma.TransactionClient,
  appointmentId: string,
  proof: { userId: string; sessionId: string },
  idlePolicy: { internalMinutes: number; patientMinutes: number },
  now: Date,
) {
  const actor = await readPrincipal(
    tx,
    proof.userId,
    proof.sessionId,
    idlePolicy,
    now,
    false,
  )
  const appointment = await tx.appointment.findUnique({
    where: { id: appointmentId },
    include: { patient: true, professional: true },
  })
  const term = await tx.consentDocumentVersion.findFirst({
    where: { kind: 'teleconsultation', effectiveAt: { lte: now } },
    orderBy: [{ effectiveAt: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }],
  })
  const last = await tx.teleconsultConsent.findFirst({
    where: { appointmentId },
    orderBy: { sequence: 'desc' },
    include: { documentVersion: true },
  })
  const guardian =
    appointment && actor
      ? await tx.guardianLink.findFirst({
          where: {
            patientId: appointment.patientId,
            guardianUserId: actor.userId,
            status: 'active',
            startedAt: { lte: now },
            endedAt: null,
          },
        })
      : null
  const linked =
    appointment &&
    actor?.roles.includes('professional') &&
    appointment.professional.userId === actor.userId &&
    appointment.professional.active
      ? await tx.careLink.findFirst({
          where: {
            patientId: appointment.patientId,
            professionalId: appointment.professionalId,
            status: 'active',
            revokedAt: null,
            startsAt: { lte: now },
            endsAt: { gt: now },
          },
          select: { id: true },
        })
      : null

  const context: TeleconsultContext = {
    actor,
    appointment: appointment
      ? {
          id: appointment.id,
          patientId: appointment.patientId,
          patientUserId: appointment.patient.userId,
          birthDate: appointment.patient.birthDate,
          modality: appointment.modality,
          status: appointment.status,
          version: appointment.version,
        }
      : null,
    guardianLinkId: guardian?.id ?? null,
    professionalLinked: !!linked,
    professionalLinkId: linked?.id ?? null,
    dataActive:
      !!appointment &&
      appointment.patient.status === 'active' &&
      (await dataConsentState(tx, appointment.patientId, now)) === 'active',
    term: term
      ? { id: term.id, version: term.version, text: term.bodyReference }
      : null,
    latest: last
      ? {
          eventId: last.id,
          appointmentId,
          appointmentVersion: last.appointmentVersion,
          termVersion: last.documentVersion.version,
          action: last.action as TeleconsultAction,
          actorUserId: last.actorUserId,
          guardianLinkId: last.guardianLinkId,
          at: last.occurredAt,
        }
      : null,
  }
  return { context, actor, appointment, term, last }
}
