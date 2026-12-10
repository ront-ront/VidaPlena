import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { PassThrough, Readable } from 'node:stream'
import { after, afterEach, before, test } from 'node:test'
import request from 'supertest'
import { inspectWebm } from '../../src/infrastructure/files/webm-recording-inspector'
import {
  recordingListResponse,
  recordingReceipt,
} from '../../src/shared/infra/http/contracts/recordings'
import { databaseJson } from '../support/database-json'
import { createVideoFixture } from '../support/m3-video'

let f: Awaited<ReturnType<typeof createVideoFixture>>, webm: Buffer
const termVersion = 'recordings-test'
before(async () => {
  f = await createVideoFixture({
    FILE_RECORDING_MAX_MB: '1',
    FILE_MAX_PER_RECORD: '2',
  })
  webm = await readFile(resolve(__dirname, '../fixtures/video/synthetic.webm'))
  await request(f.app)
    .post('/v1/admin/consent-documents')
    .set('Authorization', f.admin.token)
    .send({
      kind: 'recording',
      version: termVersion,
      bodyReference: 'Termo de gravação fictício para teste.',
    })
    .expect(201)
})
afterEach(async () => {
  await f.clear()
})
after(async () => {
  if (f) await f.close()
})
async function open(accept = true) {
  const v = await f.open()
  const receipt = accept
    ? (
        await request(f.app)
          .post(v.consentPath)
          .set('Authorization', v.actor.token)
          .send({ termVersion, accepted: true })
          .expect(201)
      ).body
    : null
  // The short synthetic file fits the configured tolerance; timestamps are generated after the grant.
  const startedAt = receipt?.at ?? new Date().toISOString()
  const stoppedAt = new Date(
    Math.max(Date.now(), Date.parse(startedAt) + 1),
  ).toISOString()
  return {
    ...v,
    path: `${v.base}/sessions/${v.grant.sessionId}/recordings`,
    metadata: {
      consentEventId: receipt?.eventId ?? randomUUID(),
      startedAt,
      stoppedAt,
      sha256: createHash('sha256').update(webm).digest('hex'),
    },
  }
}
function upload(
  v: Awaited<ReturnType<typeof open>>,
  actor = v.professional,
  extra = {},
  content = webm,
  filename = 'gravacao.webm',
) {
  return request(f.app)
    .post(v.path)
    .set('Authorization', actor.token)
    .field('data', JSON.stringify({ ...v.metadata, ...extra }))
    .attach('file', content, filename)
}
function list(
  v: { path: string; professional: typeof f.admin },
  actor = v.professional,
) {
  return request(f.app).get(v.path).set('Authorization', actor.token)
}
function link(id: string, actor: typeof f.admin) {
  return request(f.app)
    .post(`/v1/files/${id}/download-link`)
    .set('Authorization', actor.token)
}

test('BE-053/047: sem grant específico, upload é403 e nenhum objeto ou Recording persiste', async () => {
  const v = await open(false),
    before = await f.db.fileObject.count()
  await upload(v).expect(403)
  await list(v).expect(403)
  assert.equal(await f.db.fileObject.count(), before)
  assert.equal(
    await f.db.recording.count({ where: { sessionId: v.grant.sessionId } }),
    0,
  )
})

test('BE-053: WebM válido é cifrado, retido pelo parâmetro e acessado/auditado só pelo autor', async () => {
  const v = await open(),
    evolutionBefore = await f.db.clinicalEvolution.count(),
    stored = (await upload(v).expect(201)).body
  assert.ok(recordingReceipt.safeParse(stored).success)
  const row = await f.db.recording.findUniqueOrThrow({
    where: { id: stored.recordingId },
    include: { file: true },
  })
  assert.equal(row.status, 'stopped')
  assert.equal(row.consentEventId, v.metadata.consentEventId)
  assert.equal(row.createdBy, v.professional.user.id)
  assert.equal(
    +row.retentionUntil - +row.receivedAt,
    f.config.recording.retentionDays * 86400000,
  )
  assert.ok(row.durationMs > 0)
  assert.ok(row.file)
  const ciphertext = await readFile(
    join(f.config.fileStoragePath, 'recording', row.file.storageKey),
  )
  assert.ok(!ciphertext.includes(webm))
  const response = (await list(v).expect(200)).body
  assert.ok(recordingListResponse.safeParse(response).success)
  assert.equal(response.items[0].fileId, row.fileId)
  const signed = (await link(row.fileId as string, v.professional).expect(200))
    .body
  const downloaded = await request(f.app)
    .get(signed.url)
    .set('Authorization', v.professional.token)
    .expect(200)
  assert.deepEqual(downloaded.body, webm)
  for (const actor of [
    v.actor,
    f.admin,
    f.reception,
    f.professionalAccounts[1],
  ]) {
    await list(v, actor).expect(403)
    await link(row.fileId as string, actor).expect(404)
  }
  const events = await f.db.auditEvent.findMany({
    where: { resourceId: row.fileId as string },
  })
  assert.ok(
    events.some(
      (event) =>
        event.action === 'file.downloaded' &&
        event.authorizationBasis.startsWith('care_link:'),
    ),
  )
  assert.ok(!databaseJson(events).includes(webm.toString('base64')))
  assert.equal(await f.db.clinicalEvolution.count(), evolutionBefore)
  await assert.rejects(
    f.db.recording.update({ where: { id: row.id }, data: { durationMs: 5 } }),
  )
  await assert.rejects(
    f.db.fileObject.update({
      where: { id: row.fileId as string },
      data: { sha256: '0'.repeat(64) },
    }),
  )
})

test('BE-053: autorização, grant/horário/hash, tipo/extensão e limites são revalidados sem deixar órfão', async () => {
  const v = await open(),
    before = await f.db.fileObject.count()
  await upload(v, v.actor).expect(403)
  await upload(v, f.professionalAccounts[1]).expect(403)
  await upload(v, v.professional, { consentEventId: randomUUID() }).expect(403)
  await upload(v, v.professional, {
    startedAt: new Date(Date.parse(v.metadata.startedAt) - 1).toISOString(),
  }).expect(403)
  await upload(v, v.professional, {
    stoppedAt: new Date(Date.now() + 10000).toISOString(),
  }).expect(422)
  await upload(v, v.professional, { sha256: '0'.repeat(64) }).expect(422)
  await upload(
    v,
    v.professional,
    {},
    Buffer.from('falso'),
    'falso.webm',
  ).expect(422)
  await upload(v, v.professional, {}, webm, 'falso.pdf').expect(422)
  await upload(
    v,
    v.professional,
    {},
    webm.subarray(0, webm.length - 20),
    'truncado.webm',
  ).expect(422)
  const oversized = Buffer.alloc(f.config.fileRecordingMaxMb * 1024 * 1024 + 1)
  webm.copy(oversized)
  await upload(v, v.professional, {}, oversized).expect(422)
  const hugeSpan = {
    startedAt: new Date(
      Date.now() - (f.config.fileRecordingMaxMinutes + 1) * 60000,
    ).toISOString(),
    stoppedAt: new Date().toISOString(),
  }
  await upload(v, v.professional, hugeSpan).expect(422)
  assert.equal(await f.db.fileObject.count(), before)
  assert.equal(
    await f.db.recording.count({ where: { sessionId: v.grant.sessionId } }),
    0,
  )
})

test('BE-053: fechamento normal permite concluir upload, sem virar evolução ou perder leitura ao finalizar clínica', async () => {
  const v = await open()
  await request(f.app)
    .post(`${v.base}/sessions/${v.grant.sessionId}/end`)
    .set('Authorization', v.professional.token)
    .send({ reason: 'professional_ended' })
    .expect(200)
  const saved = (await upload(v).expect(201)).body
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
  const response = (await list(v).expect(200)).body
  assert.equal(response.items[0].recordingId, saved.recordingId)
  await link(response.items[0].fileId, v.professional).expect(200)
  await upload(v).expect(410)
})

test('BE-053: revogação remota durante upload bloqueia commit e remove conteúdo provisório', async () => {
  const v = await open(),
    directory = join(f.config.fileStoragePath, 'recording')
  const names = async () =>
    readdir(directory).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return []
      throw error
    })
  const original = new Set(await names()),
    before = await f.db.fileObject.count(),
    source = new PassThrough()
  const sending = request(f.app)
    .post(v.path)
    .set('Authorization', v.professional.token)
    .field('data', JSON.stringify(v.metadata))
    .attach('file', source, { filename: 'lento.webm' })
    .then((response) => response)
  source.write(webm.subarray(0, 256))
  try {
    const deadline = Date.now() + 5000
    while (!(await names()).some((name) => !original.has(name))) {
      assert.ok(Date.now() < deadline)
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    await request(f.app)
      .post(`${v.base}/consent/revoke`)
      .set('Authorization', v.actor.token)
      .send({ termVersion: 'm3-remote-test' })
      .expect(201)
  } finally {
    source.end(webm.subarray(256))
  }
  assert.equal((await sending).status, 403)
  assert.equal(await f.db.fileObject.count(), before)
  assert.equal(
    await f.db.recording.count({ where: { sessionId: v.grant.sessionId } }),
    0,
  )
  assert.deepEqual(new Set(await names()), original)
})

test('BE-053: limite por sessão e evento de revogação específico são respeitados', async () => {
  const v = await open()
  for (let i = 0; i < f.config.fileMaxPerRecord; i++)
    await upload(v).expect(201)
  await upload(v).expect(422)
  assert.equal(
    await f.db.recording.count({ where: { sessionId: v.grant.sessionId } }),
    f.config.fileMaxPerRecord,
  )
  const grant = await f.db.recordingConsentEvent.findUniqueOrThrow({
    where: { id: v.metadata.consentEventId },
  })
  await f.db.recordingConsentEvent.create({
    data: {
      sessionId: grant.sessionId,
      patientId: grant.patientId,
      actorId: grant.actorId,
      guardianLinkId: grant.guardianLinkId,
      documentVersionId: grant.documentVersionId,
      kind: 'revoke',
      at: new Date(),
    },
  })
  const count = await f.db.fileObject.count()
  await upload(v).expect(403)
  assert.equal(await f.db.fileObject.count(), count)
})

test('BE-053: finalização clínica sem end explícito encerra sinalização como conclusão normal', async () => {
  const v = await open(),
    stored = (await upload(v).expect(201)).body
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
  const deadline = Date.now() + 5000
  while (
    (
      await f.db.videoSession.findUniqueOrThrow({
        where: { id: v.grant.sessionId },
      })
    ).status !== 'ended'
  ) {
    assert.ok(Date.now() < deadline)
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  assert.equal(
    (
      await f.db.videoSession.findUniqueOrThrow({
        where: { id: v.grant.sessionId },
      })
    ).closedReason,
    'appointment_completed',
  )
  assert.equal(
    (await list(v).expect(200)).body.items[0].recordingId,
    stored.recordingId,
  )
})

test('FE-034/P-90: arquivo nativo multicluster passa no HTTP real e download permanece exclusivo do autor', async () => {
  const v = await open()
  const native = await readFile(
    resolve(__dirname, '../fixtures/video/firefox-mediarecorder.webm'),
  )
  const inspected = await inspectWebm(Readable.from([native]), {
    maxBytes: f.config.fileRecordingMaxMb * 1024 * 1024,
    maxMinutes: f.config.fileRecordingMaxMinutes,
    maxBufferMb: f.config.recording.containerMaxBufferMb,
    maxElements: f.config.recording.containerMaxElements,
    maxDepth: f.config.recording.containerMaxDepth,
  })
  assert.ok(inspected.durationMs > 0 && inspected.durationMs < 4000)
  const stoppedAt = new Date(
    Date.parse(v.metadata.startedAt) + inspected.durationMs,
  )
  await new Promise((resolve) =>
    setTimeout(resolve, Math.max(0, +stoppedAt - Date.now())),
  )
  await request(f.app)
    .post(`${v.base}/sessions/${v.grant.sessionId}/end`)
    .set('Authorization', v.professional.token)
    .send({ reason: 'professional_ended' })
    .expect(200)
  const count = await f.db.clinicalEvolution.count()
  const response = await upload(
    v,
    v.professional,
    {
      stoppedAt: stoppedAt.toISOString(),
      sha256: createHash('sha256').update(native).digest('hex'),
    },
    native,
  ).expect(201)
  const page = (await list(v).expect(200)).body
  assert.ok(recordingListResponse.safeParse(page).success)
  const recording = page.items.find(
    (item: { recordingId: string }) =>
      item.recordingId === response.body.recordingId,
  )
  assert.ok(recording)
  assert.equal(recording.durationMs, inspected.durationMs)
  const url = (await link(recording.fileId, v.professional).expect(200)).body
    .url
  const download = await request(f.app)
    .get(url)
    .set('Authorization', v.professional.token)
    .expect(200)
  assert.deepEqual(download.body, native)
  await link(recording.fileId, v.actor).expect(404)
  assert.equal(await f.db.clinicalEvolution.count(), count)
})
