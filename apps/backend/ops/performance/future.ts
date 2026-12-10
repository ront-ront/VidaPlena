import { createHash } from 'node:crypto'
import { careWindow } from '../../src/domain/rules/care-link'
import type { PrismaClient } from '../../src/generated/prisma/client'
import type { AppConfig } from '../../src/shared/config/environment'
import type { seedFoundation } from './foundation'
import { deterministicId, type PerformancePlan } from './plan'

export async function seedFutureAppointments(
  db: PrismaClient,
  config: AppConfig,
  plan: PerformancePlan,
  foundation: Awaited<ReturnType<typeof seedFoundation>>,
) {
  const id = (kind: string, index = 0) =>
    deterministicId(plan.seed, kind, index)
  const counters = Array.from({ length: plan.professionals }, () => 0)
  const base = Date.parse(`${plan.baseDate}T11:00:00Z`)
  for (let i = 0; i < plan.future; i++) {
    const patient = i % plan.patients,
      professional = patient % plan.professionals,
      slot = counters[professional]++
    const startsAt = new Date(
        base + Math.floor(slot / 40) * 86400000 + (slot % 40) * 15 * 60000,
      ),
      endsAt = new Date(+startsAt + 15 * 60000)
    const appointment = {
      id: id('appointment', plan.historical + i),
      patientId: id('patient', patient),
      professionalId: id('professional', professional),
      specialtyId: foundation.specialtyId,
      roomId: id('room', professional),
      modality: 'onsite' as const,
      visitType: 'return',
      startsAt,
      endsAt,
      durationMinutes: 15,
      specialtyVersion: 1,
      status: 'confirmed' as const,
      version: 1,
      bookingSource: 'reception',
      createdBy: foundation.receptionistId,
    }
    const window = careWindow(appointment, config.careLinkPolicy)
    if (!window) throw new Error('Janela sintética de vínculo inválida.')
    await db.$transaction(async (tx) => {
      await tx.appointment.create({ data: appointment })
      await tx.slotReservation.create({
        data: {
          id: id('reservation', i),
          professionalId: appointment.professionalId,
          roomId: appointment.roomId,
          modality: appointment.modality,
          startsAt,
          endsAt,
          state: 'confirmed',
          appointmentId: appointment.id,
          requestKey: `performance:${id('reservation', i)}`,
          requestHash: createHash('sha256')
            .update(JSON.stringify(appointment))
            .digest('hex'),
        },
      })
      await tx.careLink.create({
        data: {
          id: id('appointment-link', i),
          patientId: appointment.patientId,
          professionalId: appointment.professionalId,
          source: 'appointment',
          sourceAppointmentId: appointment.id,
          appointmentVersion: 1,
          ...window,
        },
      })
    })
  }
  return {
    freeDate: new Date(
      base + (Math.ceil(Math.max(...counters) / 40) + 2) * 86400000,
    )
      .toISOString()
      .slice(0, 10),
  }
}
