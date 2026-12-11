import type { EvolutionPayload } from '../../src/application/ports/evolution-drafts'
import {
  evolutionAddendumHash,
  finalizedEvolutionHash,
} from '../../src/application/use-cases/evolution-integrity'
import type { Prisma } from '../../src/generated/prisma/client'
import { AesSecretBox } from '../../src/infrastructure/security/aes-secret-box'
import type { AppConfig } from '../../src/shared/config/environment'
import { type DemoAppointment, type DemoManifest, demoId } from './plan'

export async function seedDemoEvolution(
  tx: Prisma.TransactionClient,
  config: AppConfig,
  row: DemoAppointment,
) {
  const id = demoId(`evolution-${row.id}`)
  const encounterId = demoId(`encounter-${row.id}`)
  const professionalId = demoId('professional', row.professional)
  const finalized = row.status === 'completed'
  const payload: EvolutionPayload = {
    complaint: '[FICTÍCIO] Consulta de acompanhamento e revisão de histórico.',
    history:
      'Paciente de demonstração relata evolução favorável desde o atendimento anterior. Conteúdo criado exclusivamente para apresentação.',
    physicalExam:
      'Registro demonstrativo de exame físico, sem dados de pessoa real.',
    diagnosticHypotheses:
      'Avaliação fictícia para demonstrar a organização do prontuário.',
    conduct:
      '[FICTÍCIO] Orientações de acompanhamento registradas para a demonstração. Sem indicação clínica real.',
    diagnosisCodes: [],
  }
  const secrets = new AesSecretBox(config.encryptionKey, 'clinical-evolution')
  await tx.clinicalEncounter.create({
    data: {
      id: encounterId,
      appointmentId: row.id,
      recordId: demoId('record', row.patient),
      professionalId,
      startedAt: row.startsAt,
      endedAt: finalized ? row.endsAt : null,
      status: finalized ? 'completed' : 'in_progress',
    },
  })
  const evolution = {
    id,
    encounterId,
    authorProfessionalId: professionalId,
    status: 'draft' as const,
    payload,
    draftVersion: 1,
    savedAt: row.startsAt,
    createdAt: row.startsAt,
    finalizedAt: null,
    contentHash: null,
    integrityVersion: 1,
  }
  await tx.clinicalEvolution.create({
    data: {
      id,
      encounterId,
      authorProfessionalId: professionalId,
      payloadEncrypted: secrets.seal(
        JSON.stringify(payload),
        `clinical_evolution:${id}`,
      ),
      createdAt: row.startsAt,
      savedAt: row.startsAt,
    },
  })
  if (!finalized) return
  const contentHash = finalizedEvolutionHash(evolution, [], row.endsAt)
  await tx.clinicalEvolution.update({
    where: { id },
    data: { status: 'finalized', finalizedAt: row.endsAt, contentHash },
  })
  const entryId = demoId(`timeline-${id}`)
  await tx.clinicalTimelineEntry.create({
    data: {
      id: entryId,
      recordId: demoId('record', row.patient),
      resourceId: id,
      type: 'evolution',
      occurredAt: row.endsAt,
      professionalId,
      specialtyId: demoId(
        'specialty',
        row.professional < 2 ? 0 : row.professional < 4 ? 1 : 2,
      ),
      modality: row.modality,
      summaryEncrypted: new AesSecretBox(
        config.encryptionKey,
        'clinical-record',
      ).seal(
        'Acompanhamento demonstrativo finalizado',
        `clinical_timeline:${entryId}`,
      ),
    },
  })
  await retainDemoResource(
    tx,
    config,
    { recordId: demoId('record', row.patient), encounterId },
    row.endsAt,
    demoId(`retention-${id}`),
  )
  const publicationId = demoId(`publication-${id}`)
  await tx.patientPublication.create({
    data: {
      id: publicationId,
      patientId: demoId('patient', row.patient),
      resourceType: 'ClinicalEvolution',
      resourceId: id,
      visibilityKind: 'orientation',
      timelineType: 'orientation',
      publishedByProfessionalId: professionalId,
      publishedAt: row.endsAt,
      occurredAt: row.endsAt,
      specialtyId: demoId(
        'specialty',
        row.professional < 2 ? 0 : row.professional < 4 ? 1 : 2,
      ),
      modality: row.modality,
      projectionEncrypted: new AesSecretBox(
        config.encryptionKey,
        'patient-publication',
      ).seal(
        JSON.stringify({
          text: 'Orientações fictícias do atendimento demonstrativo. Nenhuma orientação clínica real está sendo fornecida.',
        }),
        `publication:${publicationId}`,
      ),
    },
  })
  if (row.id === demoId('history-3', row.professional)) {
    const addendumId = demoId('addendum', row.professional)
    const addendum = {
      originalEvolutionId: id,
      authorProfessionalId: professionalId,
      reason:
        'Exemplo fictício de complemento sem alterar o registro original.',
      correctionText:
        'Complemento demonstrativo: informação adicional vinculada à evolução original.',
      createdAt: new Date(+row.endsAt + 60000),
    }
    await tx.evolutionAddendum.create({
      data: {
        id: addendumId,
        originalEvolutionId: id,
        authorProfessionalId: professionalId,
        createdAt: addendum.createdAt,
        contentHash: evolutionAddendumHash(addendum, contentHash),
        contentEncrypted: new AesSecretBox(
          config.encryptionKey,
          'evolution-addendum',
        ).seal(
          JSON.stringify({
            reason: addendum.reason,
            correctionText: addendum.correctionText,
          }),
          `evolution_addendum:${addendumId}`,
        ),
      },
    })
  }
}

export async function retainDemoResource(
  tx: Prisma.TransactionClient,
  config: AppConfig,
  source: { recordId: string; encounterId?: string; examResultId?: string },
  at: Date,
  id: string,
) {
  const until = new Date(at)
  until.setUTCFullYear(until.getUTCFullYear() + config.clinicalRetentionYears)
  await tx.clinicalRetentionEvent.create({
    data: {
      id,
      ...source,
      anchorAt: at,
      retainUntil: until,
      retentionYears: config.clinicalRetentionYears,
      createdAt: at,
    },
  })
}

export async function seedDemoAlerts(
  tx: Prisma.TransactionClient,
  config: AppConfig,
  manifest: DemoManifest,
) {
  const secrets = new AesSecretBox(config.encryptionKey, 'clinical-record')
  const createdAt = new Date(`${manifest.baseDate}T00:00:00Z`)
  for (let i = 0; i < 10; i++) {
    const id = demoId('alert', i)
    await tx.clinicalAlert.create({
      data: {
        id,
        patientId: demoId('patient', i),
        authorProfessionalId: demoId('professional', i % 5),
        kind: i % 2 ? 'condition' : 'allergy',
        verificationState: i % 2 ? 'reported' : 'confirmed',
        createdAt,
        payloadEncrypted: secrets.seal(
          JSON.stringify({
            term:
              i % 2
                ? '[FICTÍCIO] Condição em acompanhamento'
                : '[FICTÍCIO] Alergia a substância de teste',
            substanceCode: null,
          }),
          `clinical_alert:${id}`,
        ),
        events: {
          create: {
            id: demoId('alert-event', i),
            kind: 'created',
            version: 1,
            authorProfessionalId: demoId('professional', i % 5),
            createdAt,
          },
        },
      },
    })
  }
}
