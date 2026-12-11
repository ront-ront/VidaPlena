import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import request from 'supertest'
import { WebSocket } from 'ws'
import { startServer } from '../../src/shared/infra/http/bootstrap'
import {
  videoSessionCreatedResponse,
  videoSessionResponse,
} from '../../src/shared/infra/http/contracts/video-sessions'
import { databaseJson } from '../support/database-json'
import { createBookingFixture } from '../support/m1-bookings'

let f: Awaited<ReturnType<typeof createBookingFixture>>,
  server: Awaited<ReturnType<typeof startServer>>,
  url: string
let offset = 0,
  termVersion = 'video-1'
const sockets = new Set<WebSocket>()
before(async () => {
  f = await createBookingFixture()
  server = await startServer(
    { ...f.config, port: 0 },
    { ...f.runtime, close: async () => {} },
  )
  url = `ws://127.0.0.1:${(server.server.address() as AddressInfo).port}/v1/teleconsultations/signal`
  await publish(termVersion)
  await csrf(f.professionalAccounts[0])
})
after(async () => {
  for (const ws of sockets) ws.terminate()
  try {
    if (server) await server.close()
  } finally {
    if (f) await f.close()
  }
})
async function publish(version: string) {
  await request(f.app)
    .post('/v1/admin/consent-documents')
    .set('Authorization', f.admin.token)
    .send({
      kind: 'teleconsultation',
      version,
      bodyReference: 'Termo fictício para testes de vídeo.',
    })
    .expect(201)
  termVersion = version
}
async function csrf(actor: typeof f.admin) {
  const value = randomBytes(32).toString('base64url')
  await f.db.session.update({
    where: { id: actor.session.id },
    data: { csrfTokenHash: createHash('sha256').update(value).digest('hex') },
  })
  Object.assign(actor, { csrf: value })
  return value
}
function cookie(actor: typeof f.admin) {
  return `vp_csrf=${(actor as typeof actor & { csrf: string }).csrf}`
}
async function remote(accept = true) {
  const patient = await f.patient()
  await csrf(patient)
  const appointment = await f.book(patient, ++offset, {
    modality: 'remote',
    startsAt: f.at(offset, '13:00'),
  })
  await f.db.careLink.updateMany({
    where: { sourceAppointmentId: appointment.id },
    data: { startsAt: new Date(Date.now() - 1000) },
  })
  const base = `/v1/teleconsultations/${appointment.id}`
  if (accept)
    await request(f.app)
      .post(`${base}/consent`)
      .set('Authorization', patient.token)
      .send({ termVersion, accepted: true })
      .expect(201)
  return { patient, appointment, base }
}
function create(v: { base: string }, actor: typeof f.admin, extra = {}) {
  return request(f.app)
    .post(`${v.base}/sessions`)
    .set('Authorization', actor.token)
    .send({
      clientCapabilities: {
        camera: true,
        microphone: true,
        downloadMbps: f.config.video.minDownloadMbps,
        uploadMbps: f.config.video.minUploadMbps,
        testedAt: new Date().toISOString(),
        ...extra,
      },
    })
}
type Grant = { sessionId: string; participantId: string; wsTicket: string }
function connect(
  grant: Grant,
  actor: typeof f.admin,
  origin = 'http://localhost:3000',
) {
  const ws = new WebSocket(`${url}?ticket=${grant.wsTicket}`, {
    origin,
    headers: { Cookie: cookie(actor) },
  })
  sockets.add(ws)
  return new Promise<WebSocket>((resolve, reject) => {
    ws.once('open', () => resolve(ws))
    ws.once('error', reject)
    ws.once('unexpected-response', (_req, res) => {
      res.resume()
      ws.terminate()
      reject(new Error(`upgrade:${res.statusCode}`))
    })
  })
}
function message(ws: WebSocket, type: string) {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', listener)
      reject(new Error(`Mensagem ${type} não recebida`))
    }, 3000)
    const listener = (data: Buffer) => {
      const parsed = JSON.parse(data.toString())
      if (parsed.type === type) {
        clearTimeout(timer)
        ws.off('message', listener)
        resolve(parsed)
      }
    }
    ws.on('message', listener)
  })
}
function closed(ws: WebSocket) {
  if (ws.readyState === WebSocket.CLOSED) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Socket não foi fechado')),
      4000,
    )
    ws.once('close', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}
async function until(check: () => Promise<boolean>) {
  const end = Date.now() + 4000
  while (!(await check())) {
    assert.ok(Date.now() < end, 'Estado não convergiu')
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}
function signal(g: Grant, type: string, seq: number, payload: unknown) {
  return JSON.stringify({
    type,
    sessionId: g.sessionId,
    participantId: g.participantId,
    seq,
    payload,
  })
}

test('BE-045: pré-teste autorizado sem aceite; consentimento e capacidades bloqueiam criação', async () => {
  const v = await remote(false)
  await request(f.app)
    .get(`${v.base}/preflight`)
    .set('Authorization', v.patient.token)
    .expect(200)
  await create(v, v.patient).expect(403)
  await request(f.app)
    .post(`${v.base}/consent`)
    .set('Authorization', v.patient.token)
    .send({ termVersion, accepted: false })
    .expect(201)
  await create(v, v.patient).expect(403)
  await request(f.app)
    .post(`${v.base}/consent`)
    .set('Authorization', v.patient.token)
    .send({ termVersion, accepted: true })
    .expect(201)
  for (const extra of [
    { camera: false },
    { microphone: false },
    { uploadMbps: 0 },
    { downloadMbps: 0 },
    { testedAt: new Date(Date.now() + 60000).toISOString() },
    {
      testedAt: new Date(
        Date.now() - (f.config.video.pretestMaxAgeSeconds + 1) * 1000,
      ).toISOString(),
    },
  ])
    await create(v, v.patient, extra).expect(400)
  for (const actor of [
    f.admin,
    f.reception,
    f.professionalAccounts[1],
    await f.account('patient'),
  ])
    await create(v, actor).expect(403)
  const grant = await create(v, v.patient).expect(201)
  assert.equal(videoSessionCreatedResponse.safeParse(grant.body).success, true)
  assert.equal(grant.body.status, 'waiting')
  assert.equal(grant.body.clinicalContext, null)
  const professionalGrant = await create(v, f.professionalAccounts[0]).expect(
    201,
  )
  assert.deepEqual(professionalGrant.body.clinicalContext, {
    patientId: v.patient.patientId,
  })
  const professionalPreflight = await request(f.app)
    .get(`${v.base}/preflight`)
    .set('Authorization', f.professionalAccounts[0].token)
    .expect(200)
  assert.equal(professionalPreflight.body.role, 'professional')
  await publish('video-2')
  await create(v, v.patient).expect(409)
  const invalidated = await request(f.app)
    .get(`${v.base}/sessions/${grant.body.sessionId}`)
    .set('Authorization', v.patient.token)
  // Reconciliation may already have ended the room: reading its final metadata is 200,
  // while a still-open but outdated room is 410. Neither response authorizes media.
  assert.ok([200, 410].includes(invalidated.status))
  if (invalidated.status === 200) assert.equal(invalidated.body.status, 'ended')
  await assert.rejects(connect(grant.body, v.patient), /upgrade:401/)
})

test('BE-045: ticket hash/uso único vincula Origin, usuário e sessão; erro não consome ticket alheio', async () => {
  const v = await remote(),
    grant = (await create(v, v.patient).expect(201)).body
  const other = await f.patient()
  await csrf(other)
  await assert.rejects(connect(grant, other), /upgrade:401/)
  await assert.rejects(
    connect(grant, v.patient, 'https://evil.example'),
    /upgrade:401/,
  )
  const alternateCsrf = randomBytes(32).toString('base64url')
  const alternate = { ...v.patient, csrf: alternateCsrf }
  await assert.rejects(connect(grant, alternate), /upgrade:401/)
  const hash = createHash('sha256').update(grant.wsTicket).digest('hex'),
    stored = await f.db.videoSessionTicket.findUniqueOrThrow({
      where: { hash },
    })
  assert.equal(stored.consumedAt, null)
  assert.notEqual(stored.hash, grant.wsTicket)
  const ws = await connect(grant, v.patient)
  await assert.rejects(connect(grant, v.patient), /upgrade:401/)
  await request(f.app)
    .post(`${v.base}/sessions/${grant.sessionId}/end`)
    .set('Authorization', v.patient.token)
    .send({ reason: 'user_left' })
    .expect(200)
  await closed(ws)
  const ended = await request(f.app)
    .post(`${v.base}/sessions/${grant.sessionId}/end`)
    .set('Authorization', v.patient.token)
    .send({ reason: 'technical_failure' })
    .expect(200)
  assert.equal(ended.body.status, 'ended')
})

test('BE-045: sinalização isola salas; reconexão mantém sessão e não persiste SDP/ICE', async (t) => {
  const a = await remote(),
    b = await remote()
  const ga = (await create(a, a.patient).expect(201)).body,
    gb = (await create(b, b.patient).expect(201)).body
  const wa = await connect(ga, a.patient),
    wb = await connect(gb, b.patient)
  let leaked = 0
  wb.on('message', (raw) => {
    if (
      ['offer', 'answer', 'ice-candidate'].includes(
        JSON.parse(raw.toString()).type,
      )
    )
      leaked++
  })
  const gp = (await create(a, f.professionalAccounts[0]).expect(201)).body
  assert.equal(gp.sessionId, ga.sessionId)
  const active = message(wa, 'join'),
    wp = await connect(gp, f.professionalAccounts[0])
  assert.equal(((await active).payload as { status: string }).status, 'active')
  const received = message(wp, 'ice-candidate')
  wa.send(
    signal(ga, 'ice-candidate', 1, {
      candidate: 'candidate:fictional-do-not-persist',
      sdpMid: '0',
      sdpMLineIndex: 0,
    }),
  )
  assert.equal((await received).participantId, ga.participantId)
  const answer = message(wa, 'answer')
  wp.send(
    signal(gp, 'answer', 1, {
      type: 'answer',
      sdp: 'v=0\r\ns=synthetic-do-not-persist',
    }),
  )
  await answer
  assert.equal(leaked, 0)
  const disconnect = closed(wa)
  wa.terminate()
  await disconnect
  await until(
    async () =>
      (
        await f.db.videoSession.findUniqueOrThrow({
          where: { id: ga.sessionId },
        })
      ).status === 'reconnecting',
  )
  const resumed = (await create(a, a.patient).expect(201)).body
  assert.equal(resumed.sessionId, ga.sessionId)
  const again = message(wp, 'join'),
    replacement = await connect(resumed, a.patient)
  assert.equal(((await again).payload as { status: string }).status, 'active')
  const read = await request(f.app)
    .get(`${a.base}/sessions/${ga.sessionId}`)
    .set('Authorization', a.patient.token)
    .expect(200)
  assert.equal(videoSessionResponse.safeParse(read.body).success, true)
  assert.equal(read.body.status, 'active')
  const audit = await f.db.auditEvent.findMany({
    where: { action: { startsWith: 'video.' } },
  })
  // Reconciliation may observe transport loss before the socket close callback.
  const transportAudit = audit.find(
    (row) =>
      row.resourceId === ga.participantId &&
      (row.action === 'video.participant_disconnected' ||
        (row.action === 'video.connection_recovered' &&
          (row.metadataSafe as { reasonCode?: string } | null)?.reasonCode ===
            'transport_lost')),
  )
  assert.ok(
    transportAudit,
    'Perda de transporte do participante deve ser auditada',
  )
  t.diagnostic(`transportAudit=${transportAudit.action}`)
  assert.ok(!databaseJson(audit).includes('do-not-persist'))
  await request(f.app)
    .post(`${a.base}/sessions/${ga.sessionId}/end`)
    .set('Authorization', f.professionalAccounts[0].token)
    .send({ reason: 'professional_ended' })
    .expect(200)
  await Promise.all([closed(replacement), closed(wp)])
  await request(f.app)
    .post(`${b.base}/sessions/${gb.sessionId}/end`)
    .set('Authorization', b.patient.token)
    .send({ reason: 'user_left' })
    .expect(200)
  await closed(wb)
})

test('BE-045: revogação fecha sockets e invalida ticket; novo aceite não ressuscita sessão antiga', async () => {
  const v = await remote(),
    g = (await create(v, v.patient).expect(201)).body,
    ws = await connect(g, v.patient)
  const pending = (await create(v, f.professionalAccounts[0]).expect(201)).body
  await request(f.app)
    .post(`${v.base}/consent/revoke`)
    .set('Authorization', v.patient.token)
    .send({ termVersion })
    .expect(201)
  await closed(ws)
  await create(v, v.patient).expect(403)
  await assert.rejects(
    connect(pending, f.professionalAccounts[0]),
    /upgrade:401/,
  )
  await request(f.app)
    .post(`${v.base}/consent`)
    .set('Authorization', v.patient.token)
    .send({ termVersion, accepted: true })
    .expect(201)
  const fresh = (await create(v, v.patient).expect(201)).body
  assert.notEqual(fresh.sessionId, g.sessionId)
  await assert.rejects(
    connect(pending, f.professionalAccounts[0]),
    /upgrade:401/,
  )
})

test('BE-045: protocolo rejeita binário, identidade forjada, sequência repetida e excesso de tamanho', async () => {
  for (const invalid of [
    'binary',
    'identity',
    'sequence',
    'size',
    'json',
    'rate',
  ]) {
    const v = await remote(),
      g = (await create(v, v.patient).expect(201)).body,
      ws = await connect(g, v.patient),
      end = closed(ws)
    if (invalid === 'binary') ws.send(Buffer.alloc(1))
    if (invalid === 'identity')
      ws.send(signal({ ...g, participantId: randomUUID() }, 'join', 1, {}))
    if (invalid === 'sequence') {
      ws.send(signal(g, 'join', 1, {}))
      ws.send(signal(g, 'join', 1, {}))
    }
    if (invalid === 'size')
      ws.send('x'.repeat(f.config.video.signalMaxBytes + 1))
    if (invalid === 'json') ws.send('{invalid')
    if (invalid === 'rate')
      for (let i = 1; i <= f.config.video.signalMessagesPerSecond + 1; i++)
        ws.send(signal(g, 'join', i, {}))
    await end
  }
})

test('BE-045: sonda sintética exige participante, tipo/tamanho/conteúdo e limite por ator', async () => {
  const v = await remote(false),
    probe = `${v.base}/network-probe`
  await request(f.app).get(probe).expect(401)
  await request(f.app)
    .get(probe)
    .set('Authorization', f.admin.token)
    .expect(403)
  const download = await request(f.app)
    .get(probe)
    .set('Authorization', v.patient.token)
    .expect(200)
  assert.equal(download.body.length, f.config.video.probeBytes)
  assert.ok(download.body.every((byte: number) => byte === 0))
  assert.ok(download.headers['cache-control'].includes('no-store'))
  await request(f.app)
    .post(probe)
    .set('Authorization', v.patient.token)
    .set('Content-Type', 'application/octet-stream')
    .send(Buffer.alloc(f.config.video.probeBytes))
    .expect(200, { bytes: f.config.video.probeBytes })
  await request(f.app)
    .post(probe)
    .set('Authorization', v.patient.token)
    .set('Content-Type', 'application/octet-stream')
    .send(Buffer.alloc(f.config.video.probeBytes, 1))
    .expect(400)
  await request(f.app)
    .post(probe)
    .set('Authorization', v.patient.token)
    .set('Content-Type', 'application/octet-stream')
    .send(Buffer.alloc(10))
    .expect(400)
  await request(f.app)
    .post(probe)
    .set('Authorization', v.patient.token)
    .send({ bytes: 1 })
    .expect(400)
  for (let i = 5; i < f.config.video.probeRequestsPerMinute; i++)
    await request(f.app)
      .get(probe)
      .set('Authorization', v.patient.token)
      .expect(200)
  await request(f.app)
    .get(probe)
    .set('Authorization', v.patient.token)
    .expect(429)
  assert.equal(await f.db.fileObject.count(), 0)
})

test('BE-045: tickets expirados e consulta presencial são recusados; concorrência não duplica sessão', async () => {
  const v = await remote()
  const grants = await Promise.all([
    create(v, v.patient).expect(201),
    create(v, v.patient).expect(201),
  ])
  assert.equal(grants[0].body.sessionId, grants[1].body.sessionId)
  assert.equal(
    await f.db.videoSession.count({
      where: { appointmentId: v.appointment.id },
    }),
    1,
  )
  const tickets = await f.db.videoSessionTicket.findMany({
    where: { participantId: grants[0].body.participantId },
  })
  assert.equal(tickets.filter((ticket) => !ticket.consumedAt).length, 1)
  const old = grants.find((grant) =>
    tickets.some(
      (ticket) =>
        ticket.consumedAt &&
        ticket.hash ===
          createHash('sha256').update(grant.body.wsTicket).digest('hex'),
    ),
  )
  assert.ok(
    old,
    'A emissão posterior invalida a anterior, independentemente da ordem de chegada concorrente',
  )
  await assert.rejects(connect(old.body, v.patient), /upgrade:401/)
  const raw = randomBytes(32).toString('base64url')
  await f.db.videoSessionTicket.create({
    data: {
      hash: createHash('sha256').update(raw).digest('hex'),
      participantId: grants[1].body.participantId,
      authSessionId: v.patient.session.id,
      createdAt: new Date(Date.now() - 120000),
      expiresAt: new Date(Date.now() - 1000),
    },
  })
  await assert.rejects(
    connect({ ...grants[1].body, wsTicket: raw }, v.patient),
    /upgrade:401/,
  )
  const patient = await f.patient()
  await csrf(patient)
  const onsite = await f.book(patient, ++offset)
  await create({ base: `/v1/teleconsultations/${onsite.id}` }, patient).expect(
    409,
  )
})

test('BE-045: perda de vínculo, sessão HTTP, dados e cancelamento fecham sockets sem novo sinal', async () => {
  for (const reason of [
    'care_link',
    'auth_session',
    'data_consent',
    'appointment',
  ]) {
    const v = await remote(),
      actor = reason === 'care_link' ? f.professionalAccounts[0] : v.patient
    const g = (await create(v, actor).expect(201)).body,
      ws = await connect(g, actor)
    if (reason === 'care_link')
      await f.db.careLink.updateMany({
        where: { sourceAppointmentId: v.appointment.id },
        data: { status: 'revoked', revokedAt: new Date() },
      })
    if (reason === 'auth_session')
      await f.db.session.update({
        where: { id: actor.session.id },
        data: { revokedAt: new Date() },
      })
    if (reason === 'data_consent')
      await f.db.consentEvent.create({
        data: {
          patientId: v.patient.patientId,
          documentVersionId: f.documentId,
          actorUserId: v.patient.user.id,
          consentingPersonName: v.patient.user.fullName,
          action: 'revoke',
          source: 'portal',
        },
      })
    if (reason === 'appointment')
      await request(f.app)
        .post(`/v1/appointments/${v.appointment.id}/cancel`)
        .set('Authorization', v.patient.token)
        .set('Idempotency-Key', randomUUID())
        .send({ expectedVersion: 1, origin: 'patient' })
        .expect(200)
    await closed(ws)
    await assert.rejects(connect(g, actor), /upgrade:401/)
    assert.equal(
      (
        await f.db.videoSession.findUniqueOrThrow({
          where: { id: g.sessionId },
        })
      ).status,
      'ended',
    )
  }
})

test('BE-045: reconexão vencida encerra a sala e nova tentativa cria sessão independente', async () => {
  const v = await remote(),
    g = (await create(v, v.patient).expect(201)).body,
    ws = await connect(g, v.patient)
  const end = closed(ws)
  ws.terminate()
  await end
  await until(
    async () =>
      (
        await f.db.videoParticipant.findUniqueOrThrow({
          where: { id: g.participantId },
        })
      ).connectionState === 'disconnected',
  )
  await f.db.videoParticipant.update({
    where: { id: g.participantId },
    data: { reconnectUntil: new Date(Date.now() - 1000) },
  })
  await until(
    async () =>
      (
        await f.db.videoSession.findUniqueOrThrow({
          where: { id: g.sessionId },
        })
      ).status === 'ended',
  )
  const fresh = (await create(v, v.patient).expect(201)).body
  assert.notEqual(fresh.sessionId, g.sessionId)
})

test('BE-045: representante não ocupa o lado reservado durante a janela de reconexão', async () => {
  const v = await remote(),
    guardian = await f.patient()
  await csrf(guardian)
  await f.db.guardianLink.create({
    data: {
      patientId: v.patient.patientId,
      guardianUserId: guardian.user.id,
      relationship: 'responsável',
    },
  })
  const g = (await create(v, v.patient).expect(201)).body,
    ws = await connect(g, v.patient)
  await create(v, guardian).expect(409)
  const end = closed(ws)
  ws.terminate()
  await end
  await until(
    async () =>
      (
        await f.db.videoParticipant.findUniqueOrThrow({
          where: { id: g.participantId },
        })
      ).connectionState === 'disconnected',
  )
  await create(v, guardian).expect(409)
  const resumed = (await create(v, v.patient).expect(201)).body
  assert.equal(resumed.sessionId, g.sessionId)
  const replacement = await connect(resumed, v.patient)
  await request(f.app)
    .post(`${v.base}/sessions/${g.sessionId}/end`)
    .set('Authorization', v.patient.token)
    .send({ reason: 'user_left' })
    .expect(200)
  await closed(replacement)
})

test('BE-045: shutdown drena sockets e mantém evidência de desconexão antes de fechar recursos', async () => {
  const v = await remote(),
    g = (await create(v, v.patient).expect(201)).body,
    ws = await connect(g, v.patient),
    end = closed(ws)
  await server.close()
  await end
  assert.equal(server.server.listening, false)
  assert.equal(
    (
      await f.db.videoParticipant.findUniqueOrThrow({
        where: { id: g.participantId },
      })
    ).connectionState,
    'disconnected',
  )
})
