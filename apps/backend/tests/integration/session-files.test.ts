import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { after, afterEach, before, test } from 'node:test'
import request from 'supertest'
import { WebSocket } from 'ws'
import type { FileDownloadTokens } from '../../src/application/ports/files'
import { services } from '../../src/shared/composition/container'
import { startServer } from '../../src/shared/infra/http/bootstrap'
import {
  clinicalSessionFileResponse,
  sessionFileIncorporationResponse,
  sessionFileListResponse,
  sessionFileReceipt,
} from '../../src/shared/infra/http/contracts/session-files'
import { databaseJson } from '../support/database-json'
import { createClinicalFixture } from '../support/m2-clinical'

let f: Awaited<ReturnType<typeof createClinicalFixture>>,
  server: Awaited<ReturnType<typeof startServer>>,
  wsUrl: string
const sockets = new Set<WebSocket>(),
  pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF')
const termVersion = 'session-files-test'
before(async () => {
  f = await createClinicalFixture()
  server = await startServer(
    { ...f.config, port: 0 },
    { ...f.runtime, close: async () => {} },
  )
  wsUrl = `ws://127.0.0.1:${(server.server.address() as AddressInfo).port}/v1/teleconsultations/signal`
  await request(f.app)
    .post('/v1/admin/consent-documents')
    .set('Authorization', f.admin.token)
    .send({
      kind: 'teleconsultation',
      version: termVersion,
      bodyReference: 'Termo remoto demonstrativo de teste.',
    })
    .expect(201)
})
afterEach(async () => {
  for (const socket of sockets) socket.terminate()
  sockets.clear()
  await f.clearActive()
})
after(async () => {
  try {
    if (server) await server.close()
  } finally {
    if (f) await f.close()
  }
})
async function prepare() {
  const v = await f.visit(),
    patient = v.patient,
    professional = f.professionalAccounts[0],
    base = `/v1/teleconsultations/${v.appointmentId}`
  for (const actor of [patient, professional]) {
    const value = randomBytes(32).toString('base64url')
    await f.db.session.update({
      where: { id: actor.session.id },
      data: { csrfTokenHash: createHash('sha256').update(value).digest('hex') },
    })
    Object.assign(actor, { csrf: value })
  }
  await request(f.app)
    .post(`${base}/consent`)
    .set('Authorization', patient.token)
    .send({ termVersion, accepted: true })
    .expect(201)
  const joinCall = async (actor: typeof patient) => {
    const g = (
      await request(f.app)
        .post(`${base}/sessions`)
        .set('Authorization', actor.token)
        .send({
          clientCapabilities: {
            camera: true,
            microphone: true,
            uploadMbps: f.config.video.minUploadMbps,
            downloadMbps: f.config.video.minDownloadMbps,
            testedAt: new Date().toISOString(),
          },
        })
        .expect(201)
    ).body
    const socket = new WebSocket(`${wsUrl}?ticket=${g.wsTicket}`, {
      origin: 'http://localhost:3000',
      headers: {
        Cookie: `vp_csrf=${(actor as typeof actor & { csrf: string }).csrf}`,
      },
    })
    sockets.add(socket)
    await new Promise<void>((resolve, reject) => {
      socket.once('open', resolve)
      socket.once('error', reject)
    })
    return g
  }
  const g = await joinCall(patient)
  await joinCall(professional)
  return {
    ...v,
    patient,
    professional,
    base,
    grant: g,
    files: `${base}/sessions/${g.sessionId}/files`,
  }
}
function upload(
  v: { files: string; patient: typeof f.admin },
  actor = v.patient,
  content = pdf,
  filename = 'teste.pdf',
) {
  return request(f.app)
    .post(v.files)
    .set('Authorization', actor.token)
    .field('data', JSON.stringify({ visibility: 'participants' }))
    .attach('file', content, { filename })
}
function link(fileId: string, actor: typeof f.admin) {
  return request(f.app)
    .post(`/v1/files/${fileId}/download-link`)
    .set('Authorization', actor.token)
}

test('BE-046: compartilha original cifrado e permite leitura auditada apenas aos participantes', async () => {
  const v = await prepare(),
    shared = (await upload(v).expect(201)).body
  assert.ok(sessionFileReceipt.safeParse(shared).success)
  const stored = await f.db.fileObject.findUniqueOrThrow({
    where: { id: shared.fileId },
  })
  assert.equal(stored.linkedResourceType, 'SharedSessionFile')
  assert.equal(stored.linkedResourceId, v.grant.sessionId)
  const bytes = await readFile(
    join(f.config.fileStoragePath, 'attachment', stored.storageKey),
  )
  assert.ok(!bytes.includes(pdf))
  for (const actor of [v.patient, v.professional]) {
    const list = (
      await request(f.app)
        .get(v.files)
        .set('Authorization', actor.token)
        .expect(200)
    ).body
    assert.ok(sessionFileListResponse.safeParse(list).success)
    assert.equal(
      list.policy.maxBytes,
      f.config.fileAttachmentMaxMb * 1024 * 1024,
    )
    assert.equal(list.policy.maxFiles, f.config.fileMaxPerRecord)
    assert.ok(
      list.policy.formats.some(
        (item: { contentType: string }) =>
          item.contentType === 'application/pdf',
      ),
    )
    assert.equal(list.items.length, 1)
    assert.equal(list.items[0].incorporation, null)
    assert.ok(!JSON.stringify(list).includes(stored.storageKey))
    const signed = (await link(shared.fileId, actor).expect(200)).body
    const downloaded = await request(f.app)
      .get(signed.url)
      .set('Authorization', actor.token)
      .expect(200)
    assert.deepEqual(downloaded.body, pdf)
  }
  assert.equal(await f.db.sessionFileIncorporation.count(), 0)
  const events = await f.db.auditEvent.findMany({
    where: { resourceId: shared.fileId },
  })
  assert.equal(
    events.filter((event) => event.action === 'file.downloaded').length,
    2,
  )
  assert.ok(!databaseJson(events).includes('%PDF'))
})

test('BE-046: acesso alheio/administrativo e token de outra sessão ou expirado são negados', async () => {
  const v = await prepare(),
    shared = (await upload(v).expect(201)).body
  for (const actor of [
    f.admin,
    f.reception,
    f.professionalAccounts[1],
    await f.patient(),
  ]) {
    await request(f.app)
      .get(v.files)
      .set('Authorization', actor.token)
      .expect(403)
    await link(shared.fileId, actor).expect(404)
  }
  await request(f.app)
    .get(v.files.replace(v.grant.sessionId, randomUUID()))
    .set('Authorization', v.patient.token)
    .expect(404)
  const signed = (await link(shared.fileId, v.patient).expect(200)).body
  await request(f.app)
    .get(signed.url)
    .set('Authorization', v.professional.token)
    .expect(403)
  const expired = f.scope
    .resolve<FileDownloadTokens>(services.fileTokens)
    .issue({
      fileId: shared.fileId,
      userId: v.patient.user.id,
      sessionId: v.patient.session.id,
      expiresAt: new Date(Date.now() - 1000),
    })
  await request(f.app)
    .get(`/v1/file-download/${expired}`)
    .set('Authorization', v.patient.token)
    .expect(410)
})

test('BE-046: tipo/extensão falsos e arquivo excedente são recusados sem deixar objeto', async () => {
  const v = await prepare(),
    before = await f.db.fileObject.count()
  await upload(
    v,
    v.patient,
    Buffer.from('arquivo sem assinatura real'),
    'falso.pdf',
  ).expect(422)
  await upload(v, v.patient, pdf, 'falso.png').expect(422)
  const huge = Buffer.alloc(f.config.fileAttachmentMaxMb * 1024 * 1024 + 1)
  pdf.copy(huge)
  await upload(v, v.patient, huge).expect(422)
  assert.equal(await f.db.fileObject.count(), before)
  for (let i = 0; i < f.config.fileMaxPerRecord; i++)
    await upload(v).expect(201)
  await upload(v, v.professional).expect(422)
  assert.equal(
    await f.db.sharedSessionFile.count({
      where: { sessionId: v.grant.sessionId },
    }),
    f.config.fileMaxPerRecord,
  )
})

test('BE-046: multipart estrito e upload sem sessão ativa são recusados', async () => {
  const v = await prepare(),
    before = await f.db.fileObject.count()
  await request(f.app)
    .post(v.files)
    .set('Authorization', v.patient.token)
    .field('data', JSON.stringify({ visibility: 'public' }))
    .attach('file', pdf, 'teste.pdf')
    .expect(400)
  await request(f.app)
    .post(v.files)
    .set('Authorization', v.patient.token)
    .attach('file', pdf, 'teste.pdf')
    .field('data', JSON.stringify({ visibility: 'participants' }))
    .expect(400)
  await request(f.app)
    .post(v.files)
    .set('Authorization', v.patient.token)
    .field('data', JSON.stringify({ visibility: 'participants' }))
    .attach('file', pdf, 'teste.pdf')
    .attach('file', pdf, 'duplicado.pdf')
    .expect(400)
  assert.equal(await f.db.fileObject.count(), before)
  await request(f.app)
    .post(`${v.base}/sessions/${v.grant.sessionId}/end`)
    .set('Authorization', v.professional.token)
    .send({ reason: 'professional_ended' })
    .expect(200)
  await upload(v).expect(410)
  assert.equal(await f.db.fileObject.count(), before)
})

test('BE-046: incorporação é explícita, imutável, idempotente, auditada e com retenção/timeline', async () => {
  const v = await prepare(),
    shared = (await upload(v).expect(201)).body,
    attach = `${v.files}/${shared.sharedFileId}/attach-to-record`
  const body = {
    patientId: v.patientId,
    encounterId: v.encounterId,
    reason: 'Resultado relevante informado durante teleconsulta.',
  }
  await request(f.app)
    .post(attach)
    .set('Authorization', v.patient.token)
    .send(body)
    .expect(404)
  await request(f.app)
    .post(attach)
    .set('Authorization', v.professional.token)
    .send({ ...body, patientId: randomUUID() })
    .expect(404)
  const evolutionBefore = await f.db.clinicalEvolution.findMany()
  const incorporated = (
    await request(f.app)
      .post(attach)
      .set('Authorization', v.professional.token)
      .send(body)
      .expect(201)
  ).body
  assert.ok(sessionFileIncorporationResponse.safeParse(incorporated).success)
  const repeat = (
    await request(f.app)
      .post(attach)
      .set('Authorization', v.professional.token)
      .send(body)
      .expect(201)
  ).body
  assert.deepEqual(repeat, incorporated)
  await request(f.app)
    .post(attach)
    .set('Authorization', v.professional.token)
    .send({ ...body, reason: 'Outro motivo.' })
    .expect(409)
  const row = await f.db.sessionFileIncorporation.findUniqueOrThrow({
    where: { id: incorporated.id },
  })
  assert.ok(!row.reasonEncrypted.includes(body.reason))
  const retention = await f.db.clinicalRetentionEvent.findUniqueOrThrow({
    where: { sessionFileIncorporationId: row.id },
  })
  assert.equal(retention.retentionYears, f.config.clinicalRetentionYears)
  assert.ok(retention.retainUntil > retention.anchorAt)
  assert.equal(
    await f.db.clinicalTimelineEntry.count({
      where: { type: 'session_file', resourceId: row.id },
    }),
    1,
  )
  assert.deepEqual(await f.db.clinicalEvolution.findMany(), evolutionBefore)
  await assert.rejects(
    f.db.sessionFileIncorporation.update({
      where: { id: row.id },
      data: { reasonEncrypted: 'adulterado' },
    }),
  )
  await assert.rejects(
    f.db.fileObject.update({
      where: { id: shared.fileId },
      data: { sha256: '0'.repeat(64) },
    }),
  )
  const events = await f.db.auditEvent.findMany({
    where: { action: 'session_file.incorporated', resourceId: row.id },
  })
  assert.equal(events.length, 1)
  assert.ok(events[0].authorizationBasis.startsWith('care_link:'))
  assert.ok(!databaseJson(events).includes(body.reason))
  const oldLink = (await link(shared.fileId, v.patient).expect(200)).body
  await request(f.app)
    .post(`${v.base}/sessions/${v.grant.sessionId}/end`)
    .set('Authorization', v.professional.token)
    .send({ reason: 'professional_ended' })
    .expect(200)
  await request(f.app)
    .get(oldLink.url)
    .set('Authorization', v.patient.token)
    .expect(404)
  const clinicalLink = (await link(shared.fileId, v.professional).expect(200))
    .body
  await request(f.app)
    .get(clinicalLink.url)
    .set('Authorization', v.professional.token)
    .expect(200)
  const detail = (
    await request(f.app)
      .get(`/v1/clinical/session-files/${row.id}`)
      .set('Authorization', v.professional.token)
      .expect(200)
  ).body
  assert.ok(clinicalSessionFileResponse.safeParse(detail).success)
  assert.equal(detail.fileId, shared.fileId)
  assert.equal(detail.sourceSessionId, v.grant.sessionId)
  assert.ok(!JSON.stringify(detail).includes(body.reason))
  for (const actor of [v.patient, f.admin, f.reception])
    await request(f.app)
      .get(`/v1/clinical/session-files/${row.id}`)
      .set('Authorization', actor.token)
      .expect(403)
  await request(f.app)
    .get(`/v1/clinical/session-files/${randomUUID()}`)
    .set('Authorization', v.professional.token)
    .expect(404)
})

test('BE-046: falha de auditoria no commit reverte compartilhamento e compensa arquivo provisório', async () => {
  const v = await prepare(),
    before = await f.db.fileObject.count()
  await f.db.$executeRawUnsafe(
    `CREATE FUNCTION test_reject_session_file_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW."action"='session_file.shared' THEN RAISE EXCEPTION 'synthetic audit failure'; END IF; RETURN NEW; END $$`,
  )
  await f.db.$executeRawUnsafe(
    `CREATE TRIGGER test_reject_session_file_audit BEFORE INSERT ON "AuditEvent" FOR EACH ROW EXECUTE FUNCTION test_reject_session_file_audit()`,
  )
  try {
    await upload(v).expect(500)
    assert.equal(await f.db.fileObject.count(), before)
    assert.equal(
      await f.db.sharedSessionFile.count({
        where: { sessionId: v.grant.sessionId },
      }),
      0,
    )
  } finally {
    await f.db.$executeRawUnsafe(
      'DROP TRIGGER test_reject_session_file_audit ON "AuditEvent"',
    )
    await f.db.$executeRawUnsafe(
      'DROP FUNCTION test_reject_session_file_audit()',
    )
  }
})

test('BE-046: revogação durante upload é revalidada no commit e o arquivo é compensado', async () => {
  const v = await prepare(),
    directory = join(f.config.fileStoragePath, 'attachment')
  const names = async () =>
    readdir(directory).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return []
      throw error
    })
  const beforeNames = new Set(await names()),
    beforeCount = await f.db.fileObject.count()
  const source = new PassThrough()
  const sending = request(f.app)
    .post(v.files)
    .set('Authorization', v.patient.token)
    .field('data', JSON.stringify({ visibility: 'participants' }))
    .attach('file', source, { filename: 'lento.pdf' })
    .then((result) => result)
  source.write(pdf)
  try {
    const deadline = Date.now() + 5000
    while (!(await names()).some((name) => !beforeNames.has(name))) {
      assert.ok(Date.now() < deadline, 'Upload não chegou ao storage')
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    await request(f.app)
      .post(`${v.base}/consent/revoke`)
      .set('Authorization', v.patient.token)
      .send({ termVersion })
      .expect(201)
  } finally {
    source.end(Buffer.alloc(100))
  }
  assert.equal((await sending).status, 410)
  assert.equal(await f.db.fileObject.count(), beforeCount)
  assert.equal(
    await f.db.sharedSessionFile.count({
      where: { sessionId: v.grant.sessionId },
    }),
    0,
  )
  assert.deepEqual(new Set(await names()), beforeNames)
})
