import { randomUUID } from 'node:crypto'
import type { PrismaClient } from '../../src/generated/prisma/client'

export async function exerciseBookingCollision(
  db: PrismaClient,
  input: {
    api: string
    origin: string
    authorization: string
    patientIds: string[]
    professionalIds: string[]
    roomIds: string[]
    specialtyId: string
    starts: string[]
  },
) {
  const endpoint = new URL(input.api)
  if (
    endpoint.hostname !== '127.0.0.1' ||
    endpoint.protocol !== 'http:' ||
    input.patientIds.length < 2 ||
    input.professionalIds.length < 2 ||
    input.roomIds.length < 2 ||
    input.starts.length !== 3
  )
    throw new Error(
      'A corrida exige servidor local e fixture com dois profissionais/salas e três slots.',
    )
  const [{ name }] = await db.$queryRaw<
    Array<{ name: string }>
  >`SELECT current_database() AS name`
  if (!name.endsWith('_test'))
    throw new Error('Corrida permitida somente em banco _test.')
  const cases = []
  for (const [caseIndex, kind] of [
    'same_professional_and_room',
    'same_professional_different_rooms',
    'different_professionals_same_room',
  ].entries()) {
    const startsAt = input.starts[caseIndex]
    const barrier = Promise.withResolvers<void>()
    const pending = input.patientIds.map(async (patientId, index) => {
      await barrier.promise
      const response = await fetch(`${input.api}/v1/appointments`, {
        method: 'POST',
        headers: {
          Authorization: input.authorization,
          Origin: input.origin,
          'Content-Type': 'application/json',
          'Idempotency-Key': randomUUID(),
        },
        body: JSON.stringify({
          patientId,
          professionalId:
            input.professionalIds[
              kind === 'different_professionals_same_room' ? index % 2 : 0
            ],
          roomId:
            input.roomIds[
              kind === 'same_professional_different_rooms' ? index % 2 : 0
            ],
          specialtyId: input.specialtyId,
          modality: 'onsite',
          visitType: 'return',
          startsAt,
          confirmDuplicateSpecialty: true,
        }),
      })
      const body = (await response.json()) as {
        error?: { code?: string }
        appointment?: { id?: string }
      }
      return {
        status: response.status,
        errorCode: body.error?.code,
        appointmentId: body.appointment?.id,
      }
    })
    barrier.resolve()
    const responses = await Promise.all(pending)
    const accepted = responses.filter((result) => result.status === 201),
      rejected = responses.filter(
        (result) =>
          result.status === 409 && result.errorCode === 'SLOT_UNAVAILABLE',
      )
    const appointments = await db.appointment.findMany({
      where: {
        startsAt: new Date(startsAt),
        status: { in: ['confirmed', 'waiting', 'in_service'] },
      },
      select: { id: true },
    })
    const reservations = await db.slotReservation.findMany({
      where: { startsAt: new Date(startsAt), state: 'confirmed' },
      select: { appointmentId: true },
    })
    const partial = reservations.filter(
      (row) =>
        !appointments.some(
          (appointment) => appointment.id === row.appointmentId,
        ),
    ).length
    const [{ overlaps }] = await db.$queryRaw<
      Array<{ overlaps: number }>
    >`SELECT count(*)::int AS overlaps FROM "SlotReservation" a JOIN "SlotReservation" b ON a.id<b.id
      AND a.state='confirmed' AND b.state='confirmed' AND (a."professionalId"=b."professionalId" OR a."roomId"=b."roomId")
      AND a."startsAt"<b."endsAt" AND b."startsAt"<a."endsAt"`
    const valid =
      accepted.length === 1 &&
      rejected.length === input.patientIds.length - 1 &&
      appointments.length === 1 &&
      reservations.length === 1 &&
      partial === 0 &&
      overlaps === 0
    cases.push({
      kind,
      concurrentRequests: input.patientIds.length,
      accepted: accepted.length,
      expectedConflicts: rejected.length,
      unexpectedStatuses: responses
        .filter(
          (result) =>
            result.status !== 201 &&
            !(result.status === 409 && result.errorCode === 'SLOT_UNAVAILABLE'),
        )
        .map((result) => ({ status: result.status, code: result.errorCode })),
      persistedAppointments: appointments.length,
      persistedReservations: reservations.length,
      partialReservations: partial,
      overlappingPairs: overlaps,
      state: valid ? 'verificado' : 'falhou',
    })
  }
  return {
    requirement: 'RF-008',
    state: cases.every((item) => item.state === 'verificado')
      ? 'verificado'
      : 'falhou',
    referencePerformanceConformity: false,
    cases,
  }
}
