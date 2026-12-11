import { createHash } from 'node:crypto'
import type { Prisma } from '../../src/generated/prisma/client'
import { PrismaAuditWriter } from '../../src/infrastructure/persistence/prisma/audit-writer'
import { syncAppointmentCareLink } from '../../src/infrastructure/persistence/prisma/care-link-store'
import { AesSecretBox } from '../../src/infrastructure/security/aes-secret-box'
import type { AppConfig } from '../../src/shared/config/environment'
import { seedDemoEvolution } from './clinical'
import {
  appointmentPlan,
  type DemoManifest,
  demoDate,
  demoId,
  professionals,
} from './plan'

export async function seedDemoAppointments(
  tx: Prisma.TransactionClient,
  config: AppConfig,
  manifest: DemoManifest,
) {
  const audit = new PrismaAuditWriter(tx)
  const context = {
    actorRoles: [],
    requestId: demoId('appointments-request'),
    originClient: 'presentation-seed',
    authorizationBasis: 'development_fictional_fixture',
  }
  for (const slot of appointmentPlan(manifest)) {
    const appointment = await tx.appointment.create({
      data: {
        id: slot.id,
        patientId: demoId('patient', slot.patient),
        professionalId: demoId('professional', slot.professional),
        specialtyId: demoId(
          'specialty',
          professionals[slot.professional].specialty,
        ),
        roomId:
          slot.modality === 'onsite' ? demoId('room', slot.professional) : null,
        modality: slot.modality,
        visitType: 'return',
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        durationMinutes: slot.current ? 60 : 30,
        specialtyVersion: 1,
        status: slot.status,
        bookingSource: slot.current ? 'fit_in' : 'reception',
        createdBy: demoId('reception'),
        createdAt: new Date(+slot.startsAt - 7 * 86400000),
        reason:
          'Cenário fictício de apresentação. Encaixe atual justificado exclusivamente para demonstrar o atendimento.',
      },
    })
    await tx.slotReservation.create({
      data: {
        id: demoId(`reservation-${slot.id}`),
        appointmentId: slot.id,
        professionalId: appointment.professionalId,
        roomId: appointment.roomId,
        modality: slot.modality,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        state: ['confirmed', 'waiting', 'in_service'].includes(slot.status)
          ? 'confirmed'
          : 'released',
        requestKey: demoId(`request-${slot.id}`),
        requestHash: createHash('sha256').update(slot.id).digest('hex'),
      },
    })
    await tx.appointmentHistory.create({
      data: {
        id: demoId(`history-${slot.id}`),
        appointmentId: slot.id,
        actorUserId: demoId('reception'),
        action: 'demo_seeded',
        origin: 'clinic',
        reason:
          'Registro fictício de uso simulado, criado por seed de desenvolvimento.',
        occurredAt: new Date(manifest.createdAt),
        next: {
          status: slot.status,
          startsAt: slot.startsAt.toISOString(),
          endsAt: slot.endsAt.toISOString(),
          source: 'presentation_seed',
        },
      },
    })
    if (slot.status === 'completed' || slot.status === 'in_service')
      await seedDemoEvolution(tx, config, slot)
    if (slot.status === 'waiting' || slot.status === 'in_service')
      await tx.checkIn.create({
        data: {
          id: demoId(`checkin-${slot.id}`),
          appointmentId: slot.id,
          appointmentVersion: 1,
          arrivedAt: slot.startsAt,
          recordedAt: new Date(manifest.createdAt),
          recordedBy: demoId('reception'),
          lateFlag: false,
          toleranceMinutes: config.appointmentLateToleranceMinutes,
          clinicTimeZone: manifest.timeZone,
        },
      })
    if (slot.status === 'no_show') {
      const id = demoId(`absence-${slot.id}`)
      const at = new Date(+slot.endsAt + 60000)
      const explanation = new AesSecretBox(
        config.encryptionKey,
        'absence',
      ).seal(
        'Ausência justificada fictícia para demonstrar o histórico.',
        `absence:${id}`,
      )
      const data = {
        kind: 'justified',
        explanationEncrypted: explanation,
        actorId: demoId('reception'),
        occurredAt: at,
      }
      await tx.absence.create({
        data: {
          id,
          appointmentId: slot.id,
          appointmentVersion: 1,
          patientId: appointment.patientId,
          occurredAt: slot.startsAt,
          penaltyExpiresAt: new Date(+slot.startsAt + 30 * 86400000),
          clinicTimeZone: manifest.timeZone,
          kind: data.kind,
          explanationEncrypted: explanation,
          recordedBy: data.actorId,
          recordedAt: at,
          decidedBy: data.actorId,
          decidedAt: at,
          revisions: {
            create: {
              id: demoId(`absence-revision-${slot.id}`),
              version: 1,
              ...data,
            },
          },
        },
      })
    }
    await syncAppointmentCareLink(
      tx,
      appointment,
      config.careLinkPolicy,
      null,
      context,
    )
    await audit.append({
      ...context,
      action: 'demo.appointment_seeded',
      resourceType: 'Appointment',
      resourceId: slot.id,
      subjectPatientId: appointment.patientId,
      metadata: { status: slot.status },
    })
  }
  for (let i = 0; i < 5; i++) {
    const patient = 25 + i
    const dateFrom = demoDate(manifest, 1),
      dateTo = demoDate(
        manifest,
        Math.min(14, config.waitlistMaxWindowDays - 1),
      )
    const timePreferences = [
      { weekdays: [1, 2, 3, 4, 5], localStart: '08:00', localEnd: '12:00' },
    ]
    const patientId = demoId('patient', patient),
      specialtyId = demoId('specialty', professionals[i].specialty)
    await tx.waitlistEntry.create({
      data: {
        id: demoId('waitlist', i),
        patientId,
        specialtyId,
        modality: 'onsite',
        visitType: 'return',
        dateFrom: new Date(dateFrom),
        dateTo: new Date(dateTo),
        timePreferences,
        fingerprint: createHash('sha256')
          .update(
            JSON.stringify([
              patientId,
              specialtyId,
              'onsite',
              'return',
              dateFrom,
              dateTo,
              timePreferences,
            ]),
          )
          .digest('hex'),
        createdBy: demoId('reception'),
        queuedAt: new Date(manifest.createdAt),
      },
    })
  }
  for (const [i, kind] of ['access', 'correction', 'export'].entries())
    await tx.dataSubjectRequest.create({
      data: {
        id: demoId('privacy-request', i),
        subjectPatientId: demoId('patient', i),
        requesterUserId: demoId('patient-user', i),
        kind,
        description:
          '[FICTÍCIO] Solicitação de demonstração para a fila de privacidade.',
        submittedAt: new Date(manifest.createdAt),
        dueAt: new Date(
          Date.parse(manifest.createdAt) + config.subjectRequestDays * 86400000,
        ),
      },
    })
}
