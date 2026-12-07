import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, before, test } from 'node:test'
import request from 'supertest'
import { LocalRecordingSuppression } from '../../src/infrastructure/files/recording-suppression'
import {
  recordingConsentResponse,
  recordingControlResponse,
} from '../../src/shared/infra/http/contracts/recording-consent'
import { videoSignalSchema } from '../../src/shared/infra/http/contracts/video-sessions'
import { createVideoFixture } from '../support/m3-video'

let f: Awaited<ReturnType<typeof createVideoFixture>>
const termVersion = 'capture-control-test'
before(async () => {
  f = await createVideoFixture({ VIDEO_REVALIDATE_INTERVAL_MS: '10000' })
  await request(f.app)
    .post('/v1/admin/consent-documents')
    .set('Authorization', f.admin.token)
    .send({
      kind: 'recording',
      version: termVersion,
      bodyReference: 'Termo fictício de captura.',
    })
    .expect(201)
})
afterEach(async () => {
  await f.clear()
})
after(async () => {
  if (f) await f.close()
})
type Visit = Awaited<ReturnType<typeof f.open>>
const path = (v: Visit) =>
  v.consentPath.replace('recording-consent', 'recording-control')
function command(v: Visit, input: object, actor = v.professional) {
  return request(f.app)
    .post(path(v))
    .set('Authorization', actor.token)
    .send(input)
}
async function grant(v: Visit) {
  return (
    await request(f.app)
      .post(v.consentPath)
      .set('Authorization', v.actor.token)
      .send({ termVersion, accepted: true })
      .expect(201)
  ).body.eventId as string
}
async function read(v: Visit) {
  const result = (
    await request(f.app)
      .get(v.consentPath)
      .set('Authorization', v.actor.token)
      .expect(200)
  ).body
  assert.ok(recordingConsentResponse.safeParse(result).success)
  return result
}
function capture(consentEventId: string, captureId = randomUUID()) {
  return { action: 'start', captureId, consentEventId }
}

test('FE-034/P-90: política é configurada; solicitação notifica sem consentir ou criar Recording', async () => {
  const v = await f.open()
  const initial = await read(v)
  assert.equal(
    initial.policy.maxBytes,
    f.config.fileRecordingMaxMb * 1024 * 1024,
  )
  assert.equal(initial.policy.maxMinutes, f.config.fileRecordingMaxMinutes)
  assert.equal(initial.policy.maxFiles, f.config.fileMaxPerRecord)
  assert.equal(
    initial.policy.captureLeaseSeconds,
    f.config.video.heartbeatSeconds * f.config.recording.captureLeaseHeartbeats,
  )
  assert.equal(
    initial.policy.uploadGraceMinutes,
    f.config.recording.uploadGraceMinutes,
  )
  assert.equal(
    initial.policy.retrySeconds,
    f.config.recordingPurge.retrySeconds,
  )
  assert.deepEqual(initial.control, { requestedAt: null, capture: null })
  const event = f.waitForSignal(v.grant.sessionId, 'recording-state')
  const result = (await command(v, { action: 'request' }).expect(200)).body
  assert.ok(recordingControlResponse.safeParse(result).success)
  assert.ok(result.control.requestedAt)
  assert.equal((await event).seq, 0)
  assert.equal((await read(v)).recordingAllowed, false)
  assert.equal(
    await f.db.recording.count({ where: { sessionId: v.grant.sessionId } }),
    0,
  )
  assert.equal(
    await f.db.recordingConsentEvent.count({
      where: { sessionId: v.grant.sessionId },
    }),
    0,
  )
})

test('FE-034/P-90: sem grant/ator próprio não captura; payload estrito e sala alheia negados', async () => {
  const v = await f.open()
  await command(v, capture(randomUUID())).expect(403)
  for (const actor of [v.actor, f.reception, f.admin, await f.patient()]) {
    await command(v, { action: 'request' }, actor).expect(403)
  }
  await request(f.app).post(path(v)).send({ action: 'request' }).expect(401)
  await command(v, { action: 'request', recordingAllowed: true }).expect(400)
  await command(v, { action: 'start', captureId: randomUUID() }).expect(400)
  await request(f.app)
    .post(path(v).replace(v.grant.sessionId, randomUUID()))
    .set('Authorization', v.professional.token)
    .send({ action: 'request' })
    .expect(404)
  assert.ok(
    !videoSignalSchema.safeParse({
      type: 'recording-state',
      sessionId: v.grant.sessionId,
      participantId: v.grant.participantId,
      seq: 1,
      payload: { control: {} },
    }).success,
  )
})

test('FE-034/P-90: grant notifica; captura e renovação expõem só metadados públicos', async () => {
  const v = await f.open()
  const event = f.waitForSignal(v.grant.sessionId, 'recording-consent')
  const consentEventId = await grant(v)
  assert.deepEqual((await event).payload, {
    status: 'accepted',
    recordingAllowed: true,
  })
  const input = capture(consentEventId)
  const state = f.waitForSignal(v.grant.sessionId, 'recording-state')
  const result = (await command(v, input).expect(200)).body
  await state
  assert.ok(recordingControlResponse.safeParse(result).success)
  assert.equal(result.control.capture.captureId, input.captureId)
  assert.equal(
    +new Date(result.control.capture.expiresAt) - +new Date(result.serverNow),
    f.config.recording.captureLeaseHeartbeats *
      f.config.video.heartbeatSeconds *
      1000,
  )
  assert.deepEqual(Object.keys(result.control.capture).sort(), [
    'captureId',
    'consentEventId',
    'expiresAt',
    'startedAt',
  ])
  assert.equal((await read(v)).control.capture.captureId, input.captureId)
  const repeated = (await command(v, input).expect(200)).body
  assert.equal(
    repeated.control.capture.startedAt,
    result.control.capture.startedAt,
  )
  const renewed = (await command(v, { ...input, action: 'renew' }).expect(200))
    .body
  assert.equal(
    renewed.control.capture.startedAt,
    result.control.capture.startedAt,
  )
  assert.ok(
    new Date(renewed.control.capture.expiresAt) >=
      new Date(result.control.capture.expiresAt),
  )
  const actions = (
    await f.db.auditEvent.findMany({ where: { resourceId: v.grant.sessionId } })
  ).map((e) => e.action)
  assert.ok(actions.includes('recording.capture_start'))
  assert.ok(!actions.includes('recording.capture_renew'))
})

test('FE-034/P-90: exclusividade; stop repetido/atrasado não encerra captura posterior', async () => {
  const v = await f.open()
  const input = capture(await grant(v))
  await command(v, input).expect(200)
  await command(v, capture(input.consentEventId)).expect(409)
  await command(v, { action: 'request' }).expect(409)
  await command(v, { ...input, action: 'stop' }).expect(200)
  await command(v, { ...input, action: 'stop' }).expect(200)
  const next = capture(input.consentEventId)
  await command(v, next).expect(200)
  await command(v, { ...input, action: 'stop' }).expect(200)
  assert.equal((await read(v)).control.capture.captureId, next.captureId)
  assert.equal((await read(v)).recordingAllowed, true)
})

test('FE-034/P-90: lease expirado fica inativo e não renova/reinicia pelo mesmo ID', async () => {
  const v = await f.open()
  const input = capture(await grant(v))
  await command(v, input).expect(200)
  const row = await f.db.videoSession.findUniqueOrThrow({
    where: { id: v.grant.sessionId },
  })
  await f.db.videoSession.update({
    where: { id: row.id },
    data: {
      recordingCapture: {
        ...(row.recordingCapture as object),
        expiresAt: new Date(Date.now() - 1).toISOString(),
      },
    },
  })
  assert.equal((await read(v)).control.capture, null)
  await command(v, { ...input, action: 'renew' }).expect(409)
  await command(v, input).expect(409)
  await command(v, capture(input.consentEventId)).expect(200)
})

test('FE-034/P-90: revogação apaga captura sob o mesmo lock, sem encerrar vídeo', async () => {
  const v = await f.open()
  const input = capture(await grant(v))
  await command(v, input).expect(200)
  await request(f.app)
    .post(v.consentPath.replace('recording-consent', 'recordings/revoke'))
    .set('Authorization', v.actor.token)
    .send({})
    .expect(200)
  const state = await read(v)
  assert.equal(state.status, 'revoked')
  assert.equal(state.control.capture, null)
  await command(v, { ...input, action: 'renew' }).expect(403)
  await command(v, input).expect(403)
  const row = await f.db.videoSession.findUniqueOrThrow({
    where: { id: v.grant.sessionId },
  })
  assert.equal(row.recordingCapture, null)
  assert.equal(row.status, 'active')
})

test('FE-034/P-90: supressão externa bloqueia leitura autorizante/captura com DB antigo', async () => {
  const v = await f.open()
  const input = capture(await grant(v))
  await command(v, input).expect(200)
  const suppression = new LocalRecordingSuppression(
    f.config.recordingPurge.suppressionPath,
    f.config.recordingPurge.backupPath,
    f.config.recordingPurge.key,
  )
  await suppression.initialize()
  await suppression.suppressGrant(input.consentEventId)
  assert.equal((await read(v)).recordingAllowed, false)
  assert.equal((await read(v)).status, 'revoked')
  assert.equal((await read(v)).control.capture, null)
  await command(v, { ...input, action: 'renew' }).expect(403)
  await command(v, capture(input.consentEventId)).expect(403)
})

test('FE-034/P-90: conexão substituída não herda captura nem pode renová-la', async () => {
  const v = await f.open()
  const input = capture(await grant(v))
  await command(v, input).expect(200)
  await f.db.videoParticipant.updateMany({
    where: { sessionId: v.grant.sessionId, role: 'professional' },
    data: { connectionId: randomUUID() },
  })
  assert.equal((await read(v)).control.capture, null)
  await command(v, { ...input, action: 'renew' }).expect(403)
})

test('FE-034/P-90: nova manifestação invalida captura antiga e grant anterior não renova', async () => {
  const v = await f.open()
  const input = capture(await grant(v))
  await command(v, input).expect(200)
  const nextGrant = await grant(v)
  assert.equal((await read(v)).control.capture, null)
  await command(v, { ...input, action: 'renew' }).expect(403)
  await command(v, capture(nextGrant)).expect(200)
})

test('FE-034/P-90: início concorrente com revogação nunca deixa captura autorizada', async () => {
  const v = await f.open()
  const input = capture(await grant(v))
  const [started, revoked] = await Promise.all([
    command(v, input),
    request(f.app)
      .post(v.consentPath.replace('recording-consent', 'recordings/revoke'))
      .set('Authorization', v.actor.token)
      .send({}),
  ])
  assert.ok([200, 403].includes(started.status))
  assert.equal(revoked.status, 200)
  const state = await read(v)
  assert.equal(state.recordingAllowed, false)
  assert.equal(state.control.capture, null)
  await command(v, { ...input, action: 'renew' }).expect(403)
})

test('FE-034/P-90: encerramento limpa lease e nega novas capturas', async () => {
  const v = await f.open()
  const input = capture(await grant(v))
  await command(v, input).expect(200)
  await request(f.app)
    .post(`${v.base}/sessions/${v.grant.sessionId}/end`)
    .set('Authorization', v.professional.token)
    .send({ reason: 'professional_ended' })
    .expect(200)
  await command(v, input).expect(410)
  assert.equal(
    (
      await f.db.videoSession.findUniqueOrThrow({
        where: { id: v.grant.sessionId },
      })
    ).recordingCapture,
    null,
  )
})

test('FE-034/P-90: revogação suprime todos os aceites anteriores, preservando aceite novo', async () => {
  const v = await f.open()
  const first = await grant(v),
    second = await grant(v)
  const revoke = () =>
    request(f.app)
      .post(v.consentPath.replace('recording-consent', 'recordings/revoke'))
      .set('Authorization', v.actor.token)
      .send({})
  const receipt = (await revoke().expect(200)).body
  assert.deepEqual((await revoke().expect(200)).body, receipt)
  const restoredLedger = new LocalRecordingSuppression(
    f.config.recordingPurge.suppressionPath,
    f.config.recordingPurge.backupPath,
    f.config.recordingPurge.key,
  )
  await restoredLedger.initialize()
  assert.equal(await restoredLedger.grantSuppressed(first), true)
  assert.equal(await restoredLedger.grantSuppressed(second), true)
  const next = await grant(v)
  assert.equal(await restoredLedger.grantSuppressed(next), false)
  await command(v, capture(next)).expect(200)
  await revoke().expect(200)
  assert.equal(await restoredLedger.grantSuppressed(next), true)
})
