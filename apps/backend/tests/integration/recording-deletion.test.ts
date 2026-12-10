import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import {
  access,
  readdir,
  readFile,
  rename,
  unlink,
  writeFile,
} from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { PassThrough, Readable } from 'node:stream'
import { after, afterEach, before, test } from 'node:test'
import request from 'supertest'
import { restoreFiles, snapshotFiles } from '../../ops/backup/file-snapshots'
import type { FileStorage } from '../../src/application/ports/files'
import { ManageRecordingDeletion } from '../../src/application/use-cases/manage-recording-deletion'
import { LocalRecordingStorage } from '../../src/infrastructure/files/local-recording-storage'
import { LocalRecordingSuppression } from '../../src/infrastructure/files/recording-suppression'
import { PrismaAuditWriter } from '../../src/infrastructure/persistence/prisma/audit-writer'
import { PrismaRecordingDeletionStore } from '../../src/infrastructure/persistence/prisma/recording-deletion-store'
import { PrismaVideoSessionStore } from '../../src/infrastructure/persistence/prisma/video-session-store'
import { services } from '../../src/shared/composition/container'
import { recordingRevoked } from '../../src/shared/infra/http/contracts/recordings'
import { databaseJson } from '../support/database-json'
import { createVideoFixture } from '../support/m3-video'

let f: Awaited<ReturnType<typeof createVideoFixture>>,
  webm: Buffer,
  service: ManageRecordingDeletion,
  store: PrismaRecordingDeletionStore,
  clock: Date
const version = 'deletion-test'
before(async () => {
  f = await createVideoFixture({ RECORDING_PURGE_POLL_SECONDS: '3600' })
  webm = await readFile(resolve(__dirname, '../fixtures/video/synthetic.webm'))
  const video = new PrismaVideoSessionStore(
    f.db,
    {
      internalMinutes: f.config.internalIdleMinutes,
      patientMinutes: f.config.patientIdleMinutes,
    },
    { maxWait: 5000, timeout: 10000 },
  )
  store = new PrismaRecordingDeletionStore(f.db, video)
  service = new ManageRecordingDeletion(
    store,
    new LocalRecordingSuppression(
      f.config.recordingPurge.suppressionPath,
      f.config.recordingPurge.backupPath,
      f.config.recordingPurge.key,
    ),
    new LocalRecordingStorage(
      f.scope.resolve<FileStorage>(services.fileStorage),
    ),
    {
      connected: () => false,
      relay: () => {},
      notify: () => {},
      closeSession: () => {},
      closeMember: () => {},
    },
    new PrismaAuditWriter(f.db),
    {
      ...f.config.recordingPurge,
      adultAgeYears: f.config.patientLegalAdultAgeYears,
    },
    () => clock,
  )
  await request(f.app)
    .post('/v1/admin/consent-documents')
    .set('Authorization', f.admin.token)
    .send({
      kind: 'recording',
      version,
      bodyReference: 'Termo fictício para expurgo.',
    })
    .expect(201)
})
afterEach(async () => {
  await f.clear()
})
after(async () => {
  if (f) await f.close()
})
async function open(minor = false) {
  clock = new Date()
  const v = await f.open(minor),
    grant = (
      await request(f.app)
        .post(v.consentPath)
        .set('Authorization', v.actor.token)
        .send({
          termVersion: version,
          accepted: true,
          guardianLinkId: v.guardianLinkId,
        })
        .expect(201)
    ).body
  const base = `${v.base}/sessions/${v.grant.sessionId}/recordings`
  const metadata = {
    consentEventId: grant.eventId,
    startedAt: grant.at,
    stoppedAt: new Date(
      Math.max(Date.now(), Date.parse(grant.at) + 1),
    ).toISOString(),
    sha256: createHash('sha256').update(webm).digest('hex'),
  }
  return { ...v, base, metadata }
}
function upload(v: Awaited<ReturnType<typeof open>>) {
  return request(f.app)
    .post(v.base)
    .set('Authorization', v.professional.token)
    .field('data', JSON.stringify(v.metadata))
    .attach('file', webm, 'auxiliar.webm')
}
function revoke(v: Awaited<ReturnType<typeof open>>, actor = v.actor) {
  return request(f.app)
    .post(`${v.base}/revoke`)
    .set('Authorization', actor.token)
    .send({})
}
async function row(id: string) {
  return f.db.recording.findUniqueOrThrow({
    where: { id },
    include: { file: true },
  })
}
async function finalize(v: Awaited<ReturnType<typeof open>>) {
  const draft = (
    await request(f.app)
      .post(`/v1/clinical/encounters/${v.encounterId}/evolutions/draft`)
      .set('Authorization', v.professional.token)
      .send({ complaint: 'Queixa fictícia', conduct: 'Conduta fictícia' })
      .expect(201)
  ).body
  await request(f.app)
    .post(`/v1/clinical/evolutions/${draft.evolutionId}/finalize`)
    .set('Authorization', v.professional.token)
    .send({ expectedDraftVersion: 1 })
    .expect(200)
  return f.db.clinicalEvolution.findUniqueOrThrow({
    where: { id: draft.evolutionId },
  })
}
test('BE-054: revogação após finalizar clínica é idempotente, invalida link e preserva evolução assinada', async () => {
  const v = await open(),
    saved = (await upload(v).expect(201)).body,
    recording = await row(saved.recordingId)
  const link = (
    await request(f.app)
      .post(`/v1/files/${recording.fileId}/download-link`)
      .set('Authorization', v.professional.token)
      .expect(200)
  ).body
  const evolution = await finalize(v),
    before = await f.db.recordingConsentEvent.count()
  for (const actor of [f.admin, f.reception, v.professional, await f.patient()])
    await revoke(v, actor).expect(403)
  const response = (await revoke(v).expect(200)).body
  assert.ok(recordingRevoked.safeParse(response).success)
  assert.deepEqual((await revoke(v).expect(200)).body, response)
  assert.equal(await f.db.recordingConsentEvent.count(), before + 1)
  assert.equal((await row(saved.recordingId)).status, 'revoked')
  await request(f.app)
    .get(link.url)
    .set('Authorization', v.professional.token)
    .expect(410)
  const job = await f.db.recordingDeletionJob.findUniqueOrThrow({
    where: { id: response.deletionJobId },
  })
  assert.equal(
    +job.dueAt - +job.requestedAt,
    f.config.recordingPurge.deleteDays * 86400000,
  )
  assert.equal(
    +job.backupDueAt - +job.requestedAt,
    f.config.recordingPurge.backupDays * 86400000,
  )
  clock = new Date(Date.now() + 1000)
  await service.runOnce()
  await assert.rejects(
    access(
      join(
        f.config.fileStoragePath,
        'recording',
        recording.file?.storageKey as string,
      ),
    ),
  )
  assert.equal((await row(saved.recordingId)).status, 'deleted')
  assert.deepEqual(
    await f.db.clinicalEvolution.findUniqueOrThrow({
      where: { id: evolution.id },
    }),
    evolution,
  )
  const audit = await f.db.auditEvent.findMany({
    where: { resourceId: response.deletionJobId },
  })
  assert.ok(audit.some((e) => e.action === 'recording.content_deleted'))
  assert.ok(!databaseJson(audit).includes('Queixa fictícia'))
})
test('BE-054: responsável ativo revoga depois de encerrar sala; menor não revoga pelo responsável', async () => {
  const v = await open(true)
  await upload(v).expect(201)
  await request(f.app)
    .post(`${v.base.replace(/\/recordings$/, '')}/end`)
    .set('Authorization', v.professional.token)
    .send({ reason: 'professional_ended' })
    .expect(200)
  await revoke(v, v.patient).expect(403)
  const result = (await revoke(v).expect(200)).body
  assert.ok(result.deletionJobId)
  clock = new Date(Date.now() + 1000)
  await service.runOnce()
})
test('BE-054: retirada antes do primeiro upload cria job vazio e upload antigo não entra', async () => {
  const v = await open(),
    signal = f.waitForSignal(v.grant.sessionId, 'recording-consent'),
    result = (await revoke(v).expect(200)).body
  assert.deepEqual((await signal).payload, {
    recordingAllowed: false,
    status: 'revoked',
  })
  await upload(v).expect(403)
  assert.equal(
    await f.db.recording.count({ where: { sessionId: v.grant.sessionId } }),
    0,
  )
  clock = new Date(Date.now() + 1000)
  await service.runOnce()
  assert.equal(
    (
      await f.db.recordingDeletionJob.findUniqueOrThrow({
        where: { id: result.deletionJobId },
      })
    ).state,
    'waiting_backup',
  )
})
test('BE-054: retirada concorrente em stream lento impede commit e não deixa provisório', async () => {
  const v = await open(),
    directory = join(f.config.fileStoragePath, 'recording'),
    original = new Set(await readdir(directory).catch(() => [])),
    count = await f.db.fileObject.count(),
    source = new PassThrough()
  const sending = request(f.app)
    .post(v.base)
    .set('Authorization', v.professional.token)
    .field('data', JSON.stringify(v.metadata))
    .attach('file', source, { filename: 'lento.webm' })
    .then((r) => r)
  source.write(webm.subarray(0, 256))
  try {
    const deadline = Date.now() + 5000
    while (
      !(await readdir(directory).catch(() => [])).some((n) => !original.has(n))
    ) {
      assert.ok(Date.now() < deadline)
      await new Promise((r) => setTimeout(r, 20))
    }
    await revoke(v).expect(200)
  } finally {
    source.end(webm.subarray(256))
  }
  assert.equal((await sending).status, 403)
  assert.equal(await f.db.fileObject.count(), count)
  assert.deepEqual(new Set(await readdir(directory)), original)
})
test('BE-054: job remove derivado, suprime snapshot antigo e rota só blobs auxiliares; repetir é seguro', async () => {
  const v = await open(),
    saved = (await upload(v).expect(201)).body,
    r = await row(saved.recordingId),
    storage = f.scope.resolve<FileStorage>(services.fileStorage)
  const derived = await storage.write(
    'recording',
    Readable.from(Buffer.alloc(64, 7)),
    1024,
  )
  const file = await f.db.fileObject.create({
    data: {
      category: 'recording',
      ownerPatientId: r.patientId,
      uploadedBy: r.createdBy,
      linkedResourceType: 'RecordingDerivative',
      linkedResourceId: r.id,
      storageKey: derived.storageKey,
      contentTypeDetected: 'application/octet-stream',
      size: BigInt(derived.size),
      sha256: derived.sha256,
      scanStatus: 'skipped_dev',
      encryptionKeyRef: 'local:v1',
    },
  })
  await f.db.recordingDerivative.create({
    data: { recordingId: r.id, fileId: file.id },
  })
  const clinical = await storage.write(
    'attachment',
    Readable.from(Buffer.alloc(64, 8)),
    1024,
  )
  const snap = await snapshotFiles(
    f.config.fileStoragePath,
    f.config.recordingPurge.backupPath,
    f.config.recordingPurge.key,
    'full',
  )
  const result = (await revoke(v).expect(200)).body
  clock = new Date(Date.now() + 1000)
  await service.runOnce()
  await service.runOnce()
  for (const key of [derived.storageKey, r.file?.storageKey])
    await assert.rejects(
      access(join(f.config.fileStoragePath, 'recording', key as string)),
    )
  await access(
    join(f.config.fileStoragePath, 'attachment', clinical.storageKey),
  )
  const target = join(
      f.config.fileStoragePath,
      '..',
      `restore-${randomUUID()}`,
    ),
    restore = await restoreFiles(
      f.config.recordingPurge.backupPath,
      target,
      f.config.recordingPurge.key,
      snap.id,
    )
  assert.ok(restore.suppressed >= 2)
  await access(join(target, 'attachment', clinical.storageKey))
  const job = await f.db.recordingDeletionJob.findUniqueOrThrow({
    where: { id: result.deletionJobId },
  })
  clock = new Date(+job.backupDueAt + 1)
  await service.runOnce()
  await service.runOnce()
  assert.equal(
    (
      await f.db.recordingDeletionJob.findUniqueOrThrow({
        where: { id: job.id },
      })
    ).state,
    'completed',
  )
  assert.equal(
    await f.db.recordingDerivative.count({ where: { recordingId: r.id } }),
    1,
  )
  await restoreFiles(
    f.config.recordingPurge.backupPath,
    join(f.config.fileStoragePath, '..', `restore-${randomUUID()}`),
    f.config.recordingPurge.key,
    snap.id,
  )
})
test('BE-054: novo aceite permite mídia nova sem ressuscitar gravação retirada', async () => {
  const v = await open(),
    old = (await upload(v).expect(201)).body
  await revoke(v).expect(200)
  const grant = (
    await request(f.app)
      .post(v.consentPath)
      .set('Authorization', v.actor.token)
      .send({ termVersion: version, accepted: true })
      .expect(201)
  ).body
  v.metadata = {
    ...v.metadata,
    consentEventId: grant.eventId,
    startedAt: grant.at,
    stoppedAt: new Date(
      Math.max(Date.now(), Date.parse(grant.at) + 1),
    ).toISOString(),
  }
  const newer = (await upload(v).expect(201)).body
  const list = (
    await request(f.app)
      .get(v.base)
      .set('Authorization', v.professional.token)
      .expect(200)
  ).body
  assert.deepEqual(
    list.items.map((i: { recordingId: string }) => i.recordingId),
    [newer.recordingId],
  )
  assert.equal((await row(old.recordingId)).status, 'revoked')
  clock = new Date(Date.now() + 1000)
  await service.runOnce()
})
test('BE-054: lease impede dois workers; falha na réplica retém bytes e retry conclui', async () => {
  const v = await open(),
    r = await row((await upload(v).expect(201)).body.recordingId),
    result = (await revoke(v).expect(200)).body
  clock = new Date(Date.now() + 1000)
  const claims = await Promise.all([
    store.claim(clock, 300),
    store.claim(clock, 300),
  ])
  const claimed = claims.filter((j) => j?.id === result.deletionJobId)
  assert.equal(claimed.length, 1)
  const job = claimed[0]
  assert.ok(job)
  await store.retry(job, clock, 'RECORDING_PURGE_RETRY')
  const failing = new ManageRecordingDeletion(
    store,
    {
      initialize: async () => {},
      suppressed: async () => false,
      grantSuppressed: async () => false,
      suppressGrant: async () => {},
      suppress: async () => {
        throw new Error('replica indisponível')
      },
      rotate: async () => {},
    },
    new LocalRecordingStorage(f.scope.resolve(services.fileStorage)),
    {
      connected: () => false,
      relay: () => {},
      notify: () => {},
      closeSession: () => {},
      closeMember: () => {},
    },
    new PrismaAuditWriter(f.db),
    { ...f.config.recordingPurge, adultAgeYears: 18 },
    () => clock,
  )
  await assert.rejects(failing.runOnce())
  await access(
    join(f.config.fileStoragePath, 'recording', r.file?.storageKey as string),
  )
  assert.equal((await row(r.id)).status, 'revoked')
  clock = new Date(+clock + (f.config.recordingPurge.retrySeconds + 1) * 1000)
  await service.runOnce()
  assert.equal((await row(r.id)).status, 'deleted')
})
test('BE-054: expiração normal enfileira descarte sem inventar consentimento de gravação', async () => {
  const v = await open(),
    r = await row((await upload(v).expect(201)).body.recordingId),
    events = await f.db.recordingConsentEvent.count()
  clock = new Date(+r.retentionUntil + 1)
  await service.runOnce()
  const ended = await row(r.id),
    job = await f.db.recordingDeletionJob.findUniqueOrThrow({
      where: { id: ended.deletionJobId as string },
    })
  assert.equal(job.reason, 'expired')
  assert.equal(await f.db.recordingConsentEvent.count(), events)
})

test('BE-054: supressão externa impede download mesmo com estado stopped de DB restaurado', async () => {
  const v = await open(),
    r = await row((await upload(v).expect(201)).body.recordingId)
  const link = (
    await request(f.app)
      .post(`/v1/files/${r.fileId}/download-link`)
      .set('Authorization', v.professional.token)
      .expect(200)
  ).body
  const files = await f.db.fileObject.findUniqueOrThrow({
    where: { id: r.fileId as string },
  })
  await new LocalRecordingSuppression(
    f.config.recordingPurge.suppressionPath,
    f.config.recordingPurge.backupPath,
    f.config.recordingPurge.key,
  ).suppress({ ...files, category: 'recording', size: Number(files.size) })
  assert.equal((await row(r.id)).status, 'stopped')
  await request(f.app)
    .get(link.url)
    .set('Authorization', v.professional.token)
    .expect(410)
  await request(f.app)
    .get(v.base)
    .set('Authorization', v.professional.token)
    .expect(410)
})
test('BE-054: revogação de dados/teleconsulta é reconciliada; aceite posterior não resgata mídia antiga', async () => {
  for (const kind of ['data', 'teleconsultation']) {
    const v = await open(),
      r = await row((await upload(v).expect(201)).body.recordingId),
      count = await f.db.recordingConsentEvent.count()
    await new Promise((resolve) => setTimeout(resolve, 2))
    if (kind === 'teleconsultation') {
      await request(f.app)
        .post(`${v.base.split('/sessions/')[0]}/consent/revoke`)
        .set('Authorization', v.actor.token)
        .send({ termVersion: 'm3-remote-test' })
        .expect(201)
    } else {
      // Same append-only data event used by the privacy flow; patient sessions are intentionally invalidated there.
      await f.db.consentEvent.create({
        data: {
          patientId: v.patientId,
          documentVersionId: f.documentId,
          actorUserId: v.actor.user.id,
          action: 'revoke',
          source: 'portal',
          consentingPersonName: v.actor.user.fullName,
        },
      })
      await f.db.consentEvent.create({
        data: {
          patientId: v.patientId,
          documentVersionId: f.documentId,
          actorUserId: v.actor.user.id,
          action: 'accept',
          source: 'portal',
          consentingPersonName: v.actor.user.fullName,
        },
      })
      await request(f.app)
        .get(v.base)
        .set('Authorization', v.professional.token)
        .expect(410)
    }
    clock = new Date(Date.now() + 1000)
    await service.runOnce()
    const updated = await row(r.id),
      job = await f.db.recordingDeletionJob.findUniqueOrThrow({
        where: { id: updated.deletionJobId as string },
      })
    assert.equal(
      job.reason,
      kind === 'data' ? 'data_revoked' : 'teleconsult_revoked',
    )
    assert.equal(updated.status, 'deleted')
    assert.equal(await f.db.recordingConsentEvent.count(), count)
    await f.clear()
  }
})

test('BE-054: confirmação exige supressão durável; réplica indisponível retorna503 e retry idempotente repara', async () => {
  const v = await open(),
    r = await row((await upload(v).expect(201)).body.recordingId),
    repo = f.config.recordingPurge.backupPath,
    holding = `${repo}.test-hold`
  await rename(repo, holding)
  await writeFile(repo, 'bloqueio sintético')
  try {
    await revoke(v).expect(503)
    assert.equal((await row(r.id)).status, 'revoked')
    await access(
      join(f.config.fileStoragePath, 'recording', r.file?.storageKey as string),
    )
  } finally {
    await unlink(repo)
    await rename(holding, repo)
  }
  const count = await f.db.recordingConsentEvent.count(),
    response = (await revoke(v).expect(200)).body
  assert.equal(await f.db.recordingConsentEvent.count(), count)
  assert.deepEqual((await revoke(v).expect(200)).body, response)
  clock = new Date(Date.now() + 1000)
  await service.runOnce()
})
test('BE-054: marcador externo impede upload com aceite retirado que reapareça em DB antigo', async () => {
  const v = await open(),
    before = await f.db.fileObject.count()
  await new LocalRecordingSuppression(
    f.config.recordingPurge.suppressionPath,
    f.config.recordingPurge.backupPath,
    f.config.recordingPurge.key,
  ).suppressGrant(v.metadata.consentEventId)
  await upload(v).expect(403)
  assert.equal(await f.db.fileObject.count(), before)
})
