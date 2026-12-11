import { Readable } from 'node:stream'
import { PDFDocument } from 'pdf-lib'
import type { Authenticate } from '../../src/application/use-cases/authenticate'
import type { Authorize } from '../../src/application/use-cases/authorize'
import type { ManageClinicalDocuments } from '../../src/application/use-cases/manage-clinical-documents'
import type { ManagePatientPublications } from '../../src/application/use-cases/manage-patient-publications'
import type { PrismaClient } from '../../src/generated/prisma/client'
import { DevMalwareScanner } from '../../src/infrastructure/files/dev-malware-scanner'
import { LocalEncryptedFileStorage } from '../../src/infrastructure/files/local-encrypted-file-storage'
import { PrismaAuditWriter } from '../../src/infrastructure/persistence/prisma/audit-writer'
import { JwtAccessTokens } from '../../src/infrastructure/security/access-tokens'
import { AesSecretBox } from '../../src/infrastructure/security/aes-secret-box'
import {
  createServiceContainer,
  services,
} from '../../src/shared/composition/container'
import type { AppConfig } from '../../src/shared/config/environment'
import { retainDemoResource } from './clinical'
import {
  type DemoManifest,
  demoAccounts,
  demoId,
  mfaCode,
  professionals,
} from './plan'

export async function seedDemoResults(
  db: PrismaClient,
  config: AppConfig,
  manifest: DemoManifest,
) {
  const storage = new LocalEncryptedFileStorage(
    config.fileStoragePath,
    config.encryptionKey,
  )
  const scanner = new DevMalwareScanner(config.environment)
  for (let patient = 0; patient < 10; patient++) {
    const id = demoId('result', patient)
    if (await db.examResult.findUnique({ where: { id } })) continue
    const pdf = await PDFDocument.create()
    const page = pdf.addPage()
    page.drawText('VIDAPLENA - RESULTADO FICTICIO', { x: 45, y: 760, size: 18 })
    page.drawText(
      `Prontuario VP-DEMO-${String(patient + 1).padStart(3, '0')}`,
      { x: 45, y: 720, size: 12 },
    )
    page.drawText(
      'Arquivo para apresentacao academica. Sem validade clinica.',
      { x: 45, y: 690, size: 12 },
    )
    page.drawText('Nenhuma amostra biologica ou dado real foi utilizado.', {
      x: 45,
      y: 665,
      size: 12,
    })
    const bytes = Buffer.from(await pdf.save())
    const maxBytes = config.fileResultMaxMb * 1024 * 1024
    const stored = await storage.write(
      'result',
      Readable.from([bytes]),
      maxBytes,
    )
    try {
      const scan = await scanner.scan({
        category: 'result',
        filename: 'resultado-demo.pdf',
        size: stored.size,
        firstBytes: stored.firstBytes,
        maxBytes,
      })
      const at = new Date(manifest.createdAt)
      await db.$transaction(async (tx) => {
        await tx.fileObject.create({
          data: {
            id: demoId('result-file', patient),
            category: 'result',
            ownerPatientId: demoId('patient', patient),
            linkedResourceType: 'ExamResult',
            linkedResourceId: id,
            storageKey: stored.storageKey,
            contentTypeDetected: scan.detectedType,
            scanStatus: scan.status,
            size: BigInt(stored.size),
            sha256: stored.sha256,
            encryptionKeyRef: 'file-v1',
            uploadedBy: demoId('patient-user', patient),
            createdAt: at,
          },
        })
        await tx.examResult.create({
          data: {
            id,
            recordId: demoId('record', patient),
            fileId: demoId('result-file', patient),
            submittedBy: demoId('patient-user', patient),
            receivedAt: at,
            origin: 'external',
          },
        })
        await retainDemoResource(
          tx,
          config,
          { recordId: demoId('record', patient), examResultId: id },
          at,
          demoId('result-retention', patient),
        )
        const timelineId = demoId('result-timeline', patient)
        await tx.clinicalTimelineEntry.create({
          data: {
            id: timelineId,
            recordId: demoId('record', patient),
            type: 'exam_result',
            resourceId: id,
            occurredAt: at,
            summaryEncrypted: new AesSecretBox(
              config.encryptionKey,
              'clinical-record',
            ).seal(
              'Resultado de exame fictício anexado',
              `clinical_timeline:${timelineId}`,
            ),
          },
        })
        await tx.patientPublication.create({
          data: {
            id: demoId('result-publication', patient),
            patientId: demoId('patient', patient),
            resourceType: 'ExamResult',
            resourceId: id,
            visibilityKind: 'result',
            timelineType: 'exam_result',
            publishedByProfessionalId: demoId('professional', patient % 5),
            publishedAt: at,
            occurredAt: at,
          },
        })
        await new PrismaAuditWriter(tx).append({
          actorRoles: [],
          requestId: demoId('results-request'),
          originClient: 'presentation-seed',
          authorizationBasis: 'development_fictional_fixture',
          action: 'demo.result_seeded',
          resourceType: 'ExamResult',
          resourceId: id,
          subjectPatientId: demoId('patient', patient),
        })
      })
    } catch (error) {
      // A failed commit acknowledgement must not delete a file which did commit.
      const committed = await db.fileObject.findUnique({
        where: { storageKey: stored.storageKey },
        select: { id: true },
      })
      if (!committed) await storage.remove('result', stored.storageKey)
      throw error
    }
  }
}

export async function seedDemoDocuments(
  db: PrismaClient,
  config: AppConfig,
  manifest: DemoManifest,
) {
  const scope = createServiceContainer(config, db)
  const documents = scope.resolve<ManageClinicalDocuments>(
    services.manageClinicalDocuments,
  )
  const publications = scope.resolve<ManagePatientPublications>(
    services.managePatientPublications,
  )
  const auth = scope.resolve<Authenticate>(services.authenticate)
  const authorize = scope.resolve<Authorize>(services.authorize)
  const context = {
    actorRoles: [],
    requestId: demoId('documents-request'),
    originClient: 'presentation-seed',
    authorizationBasis: 'development_fictional_fixture',
  }
  for (let p = 0; p < professionals.length; p++) {
    // Second patient of each professional: recent completed encounter with a post-care link.
    const patient = p + professionals.length
    const encounterId = demoId(`encounter-${demoId('history-3', patient)}`)
    const existing = await db.clinicalDocument.findFirst({
      where: { encounterId, typeVersion: { type: { code: 'declaration' } } },
      orderBy: { createdAt: 'asc' },
    })
    if (
      existing &&
      existing.status !== 'draft' &&
      (await db.patientPublication.findFirst({
        where: { resourceType: 'ClinicalDocument', resourceId: existing.id },
      }))
    )
      continue
    const account = demoAccounts.find(
      (a) => a.id === demoId('professional-user', p),
    )
    if (!account) throw new Error('Conta demonstrativa ausente.')
    const challenge = await auth.login(
      account.email,
      manifest.password,
      context,
    )
    if (challenge.status !== 'mfa_required' || challenge.enrollmentRequired)
      throw new Error('MFA demonstrativo indisponível.')
    const session = await auth.verifyMfa(
      challenge.challengeId,
      mfaCode(manifest.mfa[account.id]),
      context,
    )
    if (session.status !== 'authenticated')
      throw new Error('Sessão demonstrativa indisponível.')
    try {
      const proof = await new JwtAccessTokens(config.jwtSecret).verify(
        session.accessToken,
      )
      if (!proof) throw new Error('Prova da sessão indisponível.')
      const actor = await authorize.execute(proof, 'clinical_actor', context)
      const draft =
        existing ??
        (await documents.createDraft(
          actor,
          encounterId,
          'declaration',
          {
            templateVersion: '1',
            body: 'DECLARAÇÃO FICTÍCIA. Exemplo de comparecimento em atendimento demonstrativo. Sem validade jurídica e sem atendimento de pessoa real.',
          },
          context,
        ))
      const documentId = 'documentId' in draft ? draft.documentId : draft.id
      if (draft.status === 'draft')
        await documents.issue(
          actor,
          documentId,
          { expectedVersion: draft.version },
          context,
        )
      await publications.publish(
        actor,
        {
          patientId: demoId('patient', patient),
          resourceType: 'ClinicalDocument',
          resourceId: documentId,
          visibilityKind: 'document',
          reviewedForPatient: true,
        },
        context,
      )
    } finally {
      await auth.logout(session.refreshToken, session.csrfToken, context)
    }
  }
}
