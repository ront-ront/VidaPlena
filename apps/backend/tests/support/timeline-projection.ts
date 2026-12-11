import { randomUUID } from 'node:crypto'
import type { PrismaClient } from '../../src/generated/prisma/client'
import { PrismaCareLinkStore } from '../../src/infrastructure/persistence/prisma/care-link-store'
import { PrismaClinicalRecordStore } from '../../src/infrastructure/persistence/prisma/clinical-record-store'
import { PrismaEmergencyAccessStore } from '../../src/infrastructure/persistence/prisma/emergency-access-store'
import { AesSecretBox } from '../../src/infrastructure/security/aes-secret-box'
import { createBookingFixture } from './m1-bookings'

/** Synthetic index rows only; this fixture does not issue signed clinical acts. */
export async function createTimelineProjectionFixture() {
  const f = await createBookingFixture()
  try {
    function store(db: PrismaClient, Store = PrismaClinicalRecordStore) {
      const links = new PrismaCareLinkStore(
        db,
        f.config.careLinkPolicy,
        {
          internalMinutes: f.config.internalIdleMinutes,
          patientMinutes: f.config.patientIdleMinutes,
        },
        new AesSecretBox(f.config.encryptionKey, 'care-link'),
      )
      const emergency = new PrismaEmergencyAccessStore(
        db,
        links,
        new AesSecretBox(f.config.encryptionKey, 'emergency-access'),
      )
      return new Store(
        db,
        emergency,
        new AesSecretBox(f.config.encryptionKey, 'clinical-record'),
        f.config.careLinkPolicy,
      )
    }
    const patient = await f.patient(),
      peer = await f.patient()
    const record = await f.db.clinicalRecord.create({
      data: {
        patientId: patient.patientId,
        recordNumber: `PROJECTION-${randomUUID()}`,
      },
    })
    const peerRecord = await f.db.clinicalRecord.create({
      data: {
        patientId: peer.patientId,
        recordNumber: `PROJECTION-${randomUUID()}`,
      },
    })
    const otherSpecialty = await f.db.specialty.create({
      data: {
        code: 'PROJECTION',
        name: 'Especialidade Sintética Árvore',
        allowedModalities: ['onsite', 'remote'],
        defaultMinutesFirst: 60,
        defaultMinutesReturn: 30,
      },
    })
    for (const [i, actor] of f.professionalAccounts.entries())
      await f.db.user.update({
        where: { id: actor.user.id },
        data: { fullName: `Profissional Sintético Árvore ${i}` },
      })
    const base = new Date(Date.now() - 86_400_000)
    const current = store(f.db)
    const entries: { id: string }[] = []
    for (let i = 0; i < 67; i++) {
      entries.push(
        await current.transaction((tx) =>
          tx.appendTimeline({
            recordId: record.id,
            type: 'imported_history',
            resourceId: randomUUID(),
            occurredAt: new Date(+base - Math.floor(i / 4) * 60_000),
            professionalId: i % 3 === 0 ? null : f.professionalIds[i % 2],
            specialtyId:
              i % 4 === 0
                ? null
                : i % 2 === 0
                  ? f.specialtyId
                  : otherSpecialty.id,
            modality: i % 2 === 0 ? 'onsite' : null,
            summary: `Resumo sintético ${i}`,
            importedOrigin:
              i % 3 === 0
                ? null
                : {
                    origin: 'fonte_sintetica',
                    importedAt: base.toISOString(),
                    importedBy: f.admin.user.id,
                  },
          }),
        ),
      )
    }
    const peerEntry = await current.transaction((tx) =>
      tx.appendTimeline({
        recordId: peerRecord.id,
        type: 'imported_history',
        resourceId: randomUUID(),
        occurredAt: base,
        summary: 'Índice de outro paciente',
        professionalId: f.professionalIds[0],
      }),
    )
    for (let i = 0; i < 3; i++) {
      const endsAt = new Date(+base - i * 3_600_000)
      await f.db.appointment.create({
        data: {
          ...(i === 0 ? { id: entries[0].id } : {}),
          patientId: patient.patientId,
          professionalId: f.professionalIds[i % 2],
          specialtyId: i % 2 === 0 ? f.specialtyId : otherSpecialty.id,
          modality: 'remote',
          visitType: i % 2 === 0 ? 'first' : 'return',
          startsAt: new Date(+endsAt - 3_600_000),
          endsAt,
          durationMinutes: 60,
          specialtyVersion: 1,
          status: 'completed',
          bookingSource: 'imported',
          createdBy: f.admin.user.id,
        },
      })
    }
    // Historic names must remain available even if an author is no longer active.
    await f.db.professionalProfile.update({
      where: { id: f.professionalIds[1] },
      data: { active: false },
    })
    return {
      ...f,
      store,
      record,
      peerRecord,
      peerEntry,
      entries,
      base,
      otherSpecialty,
    }
  } catch (error) {
    await f.close()
    throw error
  }
}
