import type { PrismaClient } from '../../src/generated/prisma/client'
import type { PerformancePlan } from './plan'
import { deterministicId, syntheticCpf } from './plan'

export async function seedFoundation(db: PrismaClient, plan: PerformancePlan) {
  const id = (kind: string, index = 0) =>
    deterministicId(plan.seed, kind, index)
  const publishedAt = new Date(`${plan.baseDate}T00:00:00Z`)
  publishedAt.setUTCFullYear(publishedAt.getUTCFullYear() - 2)
  for (const [index, role] of ['admin', 'manager', 'receptionist'].entries())
    await db.user.create({
      data: {
        id: id('staff', index),
        email: `perf-${role}@example.test`,
        fullName: `Pessoa Sintética ${role}`,
        status: 'active',
        emailVerifiedAt: publishedAt,
        createdAt: publishedAt,
        roles: { create: { id: id('staff-role', index), roleCode: role } },
      },
    })
  const adminId = id('staff'),
    managerId = id('staff', 1),
    receptionistId = id('staff', 2)
  const documentId = id('data-consent'),
    specialtyId = id('specialty')
  await db.consentDocumentVersion.create({
    data: {
      id: documentId,
      kind: 'data',
      version: plan.version,
      bodyReference: 'TERMO SINTÉTICO EXCLUSIVO DO ENSAIO',
      effectiveAt: publishedAt,
      publishedAt,
      publishedBy: adminId,
    },
  })
  await db.specialty.create({
    data: {
      id: specialtyId,
      code: 'PERF',
      name: 'Especialidade Sintética',
      allowedModalities: ['onsite', 'remote'],
      defaultMinutesFirst: 30,
      defaultMinutesReturn: 15,
    },
  })
  for (let i = 0; i < plan.professionals; i++) {
    await db.user.create({
      data: {
        id: id('professional-user', i),
        email: `perf-professional-${i}@example.test`,
        fullName: `Profissional Sintético ${i}`,
        status: 'active',
        emailVerifiedAt: publishedAt,
        createdAt: publishedAt,
        roles: {
          create: { id: id('professional-role', i), roleCode: 'professional' },
        },
      },
    })
    await db.professionalProfile.create({
      data: {
        id: id('professional', i),
        userId: id('professional-user', i),
        councilType: 'CRM',
        councilNumber: String(10000 + i),
        councilRegion: 'CE',
        modalities: ['onsite', 'remote'],
        specialties: { create: { specialtyId } },
      },
    })
    await db.room.create({
      data: { id: id('room', i), name: `Sala Sintética ${i}` },
    })
    await db.scheduleVersion.create({
      data: {
        professionalId: id('professional', i),
        version: 1,
        clinicTimeZone: 'America/Fortaleza',
        publishedBy: adminId,
        publishedAt,
        rules: {
          create: Array.from({ length: 7 }, (_, weekday) => ({
            id: id('availability-rule', i * 7 + weekday),
            weekday: weekday + 1,
            localStart: '08:00',
            localEnd: '18:00',
            effectiveFrom: publishedAt,
            modality: 'onsite' as const,
          })),
        },
      },
    })
  }
  for (let start = 0; start < plan.patients; start += 200) {
    const indexes = Array.from(
      { length: Math.min(200, plan.patients - start) },
      (_, offset) => start + offset,
    )
    await db.$transaction(async (tx) => {
      await tx.user.createMany({
        data: indexes.map((i) => ({
          id: id('patient-user', i),
          email: `perf-patient-${i}@example.test`,
          fullName: `Paciente Sintético ${String(i).padStart(5, '0')}`,
          status: 'active' as const,
          emailVerifiedAt: publishedAt,
          createdAt: publishedAt,
        })),
      })
      await tx.userRoleAssignment.createMany({
        data: indexes.map((i) => ({
          id: id('patient-role', i),
          userId: id('patient-user', i),
          roleCode: 'patient',
        })),
      })
      await tx.patientProfile.createMany({
        data: indexes.map((i) => ({
          id: id('patient', i),
          userId: id('patient-user', i),
          cpf: syntheticCpf(i),
          fullName: `Paciente Sintético ${String(i).padStart(5, '0')}`,
          birthDate: new Date('1990-01-01'),
        })),
      })
      await tx.consentEvent.createMany({
        data: indexes.map((i) => ({
          id: id('consent', i),
          patientId: id('patient', i),
          documentVersionId: documentId,
          actorUserId: id('patient-user', i),
          source: 'portal',
          action: 'accept',
          consentingPersonName: `Paciente Sintético ${i}`,
          occurredAt: publishedAt,
        })),
      })
      await tx.clinicalRecord.createMany({
        data: indexes.map((i) => ({
          id: id('record', i),
          patientId: id('patient', i),
          recordNumber: `PERF-${i}`,
          createdAt: publishedAt,
        })),
      })
    })
  }
  const operationalUserIds: string[] = []
  for (let i = 0; i < (plan.profile === 'smoke' ? 1 : 120); i++) {
    const userId = id('operational-user', i)
    await db.user.create({
      data: {
        id: userId,
        email: `perf-operation-${i}@example.test`,
        fullName: `Operação Sintética ${i}`,
        status: 'active',
        emailVerifiedAt: publishedAt,
        createdAt: publishedAt,
        roles: {
          create: [
            { id: id('operational-role-manager', i), roleCode: 'manager' },
            {
              id: id('operational-role-reception', i),
              roleCode: 'receptionist',
            },
          ],
        },
      },
    })
    operationalUserIds.push(userId)
  }
  return {
    adminId,
    managerId,
    receptionistId,
    specialtyId,
    documentId,
    operationalUserIds,
  }
}
