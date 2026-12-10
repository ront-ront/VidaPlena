import { Readable } from 'node:stream'
import { PDFDocument } from 'pdf-lib'
import { finalizedEvolutionHash } from '../../src/application/use-cases/evolution-integrity'
import { careWindow } from '../../src/domain/rules/care-link'
import { Prisma, type PrismaClient } from '../../src/generated/prisma/client'
import { LocalEncryptedFileStorage } from '../../src/infrastructure/files/local-encrypted-file-storage'
import { AesSecretBox } from '../../src/infrastructure/security/aes-secret-box'
import type { AppConfig } from '../../src/shared/config/environment'
import type { seedFoundation } from './foundation'
import { deterministicId, type PerformancePlan } from './plan'

async function syntheticPdf(size: number, when: Date) {
  const document = await PDFDocument.create()
  document.setTitle('ANEXO SINTÉTICO PARA ENSAIO, SEM DADO REAL')
  document.setCreationDate(when)
  document.setModificationDate(when)
  document.addPage().drawText('Massa ficticia de desempenho VidaPlena')
  const source = Buffer.from(await document.save({ useObjectStreams: false }))
  const split = source.lastIndexOf('startxref')
  const padding = size - source.length
  if (split < 0 || padding < 3)
    throw new Error('Tamanho sintético de PDF inválido.')
  return Buffer.concat([
    source.subarray(0, split),
    Buffer.from(`%${'x'.repeat(padding - 2)}\n`),
    source.subarray(split),
  ])
}
export async function seedClinicalHistory(
  db: PrismaClient,
  config: AppConfig,
  plan: PerformancePlan,
  foundation: Awaited<ReturnType<typeof seedFoundation>>,
) {
  const id = (kind: string, index = 0) =>
    deterministicId(plan.seed, kind, index)
  const base = Date.parse(`${plan.baseDate}T11:00:00Z`) - 7 * 86400000
  const evolutionSecrets = new AesSecretBox(
    config.encryptionKey,
    'clinical-evolution',
  )
  const timelineSecrets = new AesSecretBox(
    config.encryptionKey,
    'clinical-record',
  )
  const careSecrets = new AesSecretBox(config.encryptionKey, 'care-link')
  const storage = new LocalEncryptedFileStorage(
    config.fileStoragePath,
    config.encryptionKey,
  )
  const pdf = await syntheticPdf(plan.attachmentBytes, new Date(base))
  const counters = Array.from({ length: plan.professionals }, () => 0)
  let global = 0
  for (let patient = 0; patient < plan.patients; patient++) {
    const professional = patient % plan.professionals
    const count = plan.perPatient(patient)
    for (let visit = 0; visit < count; visit++, global++) {
      const index = global,
        slot = counters[professional]++,
        startsAt = new Date(
          base - Math.floor(slot / 40) * 86400000 + (slot % 40) * 15 * 60000,
        ),
        endsAt = new Date(+startsAt + 15 * 60000)
      const payload = {
        complaint: `Queixa sintética ${index}`,
        history: 'História fictícia sem dado real',
        physicalExam: '',
        diagnosticHypotheses: '',
        conduct: 'Conduta sintética para ensaio',
        diagnosisCodes: [],
      }
      const attachments: Array<{
        id: string
        contentType: string
        size: number
        sha256: string
        scanStatus: string
      }> = []
      const saved =
        index % 5 === 4
          ? await storage.write(
              'attachment',
              Readable.from([pdf]),
              config.fileAttachmentMaxMb * 1024 * 1024,
            )
          : null
      if (saved)
        attachments.push({
          id: id('attachment', Math.floor(index / 5)),
          contentType: 'application/pdf',
          size: saved.size,
          sha256: saved.sha256,
          scanStatus: 'skipped_dev',
        })
      try {
        await db.$transaction(async (tx) => {
          await tx.appointment.create({
            data: {
              id: id('appointment', index),
              patientId: id('patient', patient),
              professionalId: id('professional', professional),
              specialtyId: foundation.specialtyId,
              roomId: id('room', professional),
              modality: 'onsite',
              visitType: 'return',
              startsAt,
              endsAt,
              durationMinutes: 15,
              specialtyVersion: 1,
              status: 'completed',
              bookingSource: 'reception',
              createdBy: foundation.receptionistId,
              createdAt: startsAt,
            },
          })
          await tx.clinicalEncounter.create({
            data: {
              id: id('encounter', index),
              appointmentId: id('appointment', index),
              recordId: id('record', patient),
              professionalId: id('professional', professional),
              startedAt: startsAt,
              status: 'completed',
              endedAt: endsAt,
            },
          })
          const row = {
            id: id('evolution', index),
            encounterId: id('encounter', index),
            authorProfessionalId: id('professional', professional),
            status: 'draft' as const,
            payload,
            draftVersion: 1,
            createdAt: startsAt,
            savedAt: startsAt,
            finalizedAt: null,
            contentHash: null,
            integrityVersion: 1,
          }
          await tx.clinicalEvolution.create({
            data: {
              id: row.id,
              encounterId: row.encounterId,
              authorProfessionalId: row.authorProfessionalId,
              createdAt: startsAt,
              savedAt: startsAt,
              payloadEncrypted: evolutionSecrets.seal(
                JSON.stringify(payload),
                `clinical_evolution:${row.id}`,
              ),
            },
          })
          if (saved)
            await tx.fileObject.create({
              data: {
                id: attachments[0].id,
                category: 'attachment',
                ownerPatientId: id('patient', patient),
                linkedResourceType: 'ClinicalEvolution',
                linkedResourceId: row.id,
                storageKey: saved.storageKey,
                contentTypeDetected: 'application/pdf',
                size: BigInt(saved.size),
                sha256: saved.sha256,
                encryptionKeyRef: 'file-v1',
                scanStatus: 'skipped_dev',
                uploadedBy: id('professional-user', professional),
                createdAt: startsAt,
              },
            })
          await tx.clinicalEvolution.update({
            where: { id: row.id },
            data: {
              status: 'finalized',
              finalizedAt: endsAt,
              contentHash: finalizedEvolutionHash(row, attachments, endsAt),
            },
          })
          await tx.clinicalTimelineEntry.create({
            data: {
              id: id('timeline', index),
              recordId: id('record', patient),
              type: 'evolution',
              resourceId: row.id,
              occurredAt: endsAt,
              professionalId: row.authorProfessionalId,
              specialtyId: foundation.specialtyId,
              modality: 'onsite',
              summaryEncrypted: timelineSecrets.seal(
                'Evolução sintética finalizada',
                `clinical_timeline:${id('timeline', index)}`,
              ),
            },
          })
          const retainUntil = new Date(endsAt)
          retainUntil.setUTCFullYear(
            retainUntil.getUTCFullYear() + config.clinicalRetentionYears,
          )
          await tx.clinicalRetentionEvent.create({
            data: {
              id: id('retention', index),
              recordId: id('record', patient),
              encounterId: row.encounterId,
              anchorAt: endsAt,
              retentionYears: config.clinicalRetentionYears,
              retainUntil,
              createdAt: endsAt,
            },
          })
          const window = careWindow(
            {
              id: id('appointment', index),
              patientId: id('patient', patient),
              professionalId: row.authorProfessionalId,
              startsAt,
              endsAt,
              status: 'completed',
              version: 1,
              clinicalEndedAt: endsAt,
            },
            config.careLinkPolicy,
          )
          if (!window) throw new Error('Vínculo histórico sintético inválido.')
          await tx.careLink.create({
            data: {
              id: id('historical-link', index),
              patientId: id('patient', patient),
              professionalId: row.authorProfessionalId,
              source: 'appointment',
              sourceAppointmentId: id('appointment', index),
              appointmentVersion: 1,
              createdAt: startsAt,
              ...window,
            },
          })
        })
      } catch (error) {
        if (saved) await storage.remove(saved.category, saved.storageKey)
        throw error
      }
    }
    const link = id('care-link', patient)
    await db.careLink.create({
      data: {
        id: link,
        patientId: id('patient', patient),
        professionalId: id('professional', professional),
        source: 'substitution',
        startsAt: new Date(Date.parse(`${plan.baseDate}T00:00:00Z`) - 86400000),
        endsAt: new Date(Date.parse(`${plan.baseDate}T00:00:00Z`) + 86400000),
        grantedBy: foundation.managerId,
        reasonEncrypted: careSecrets.seal(
          'Concessão sintética para ensaio isolado',
          `care_link:${link}`,
        ),
      },
    })
  }
  for (let professional = 1; professional < plan.professionals; professional++)
    for (const [sample, patient] of [0, plan.professionals].entries()) {
      const link = id('sample-care-link', professional * 2 + sample)
      await db.careLink.create({
        data: {
          id: link,
          patientId: id('patient', patient),
          professionalId: id('professional', professional),
          source: 'substitution',
          startsAt: new Date(
            Date.parse(`${plan.baseDate}T00:00:00Z`) - 86400000,
          ),
          endsAt: new Date(Date.parse(`${plan.baseDate}T00:00:00Z`) + 86400000),
          grantedBy: foundation.managerId,
          reasonEncrypted: careSecrets.seal(
            'Concessão sintética justificada para amostras de carga',
            `care_link:${link}`,
          ),
        },
      })
    }
  await db.$executeRaw(Prisma.sql`ANALYZE "ClinicalEvolution"`)
}
