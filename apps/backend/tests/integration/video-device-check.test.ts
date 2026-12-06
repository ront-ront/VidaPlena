import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import request from 'supertest'
import { videoPolicyResponse } from '../../src/shared/infra/http/contracts/video-sessions'
import { createBookingFixture } from '../support/m1-bookings'

let f: Awaited<ReturnType<typeof createBookingFixture>>
before(async () => {
  f = await createBookingFixture()
})
after(async () => {
  if (f) await f.close()
})
test('BE-045/P-86: pré-teste antes da reserva exige sessão/papel e não cria sala, mídia ou agendamento', async () => {
  const patient = await f.patient(),
    sessions = await f.db.videoSession.count(),
    appointments = await f.db.appointment.count(),
    files = await f.db.fileObject.count()
  await request(f.app).get('/v1/teleconsultations/device-check').expect(401)
  for (const actor of [f.admin, f.reception])
    await request(f.app)
      .get('/v1/teleconsultations/device-check')
      .set('Authorization', actor.token)
      .expect(403)
  for (const actor of [patient, f.professionalAccounts[0]]) {
    const result = await request(f.app)
      .get('/v1/teleconsultations/device-check')
      .set('Authorization', actor.token)
      .expect(200)
    assert.ok(videoPolicyResponse.safeParse(result.body.policy).success)
    assert.match(result.headers['cache-control'], /no-store/)
    assert.equal(result.body.appointmentId, undefined)
  }
  const downloaded = await request(f.app)
    .get('/v1/teleconsultations/network-probe')
    .set('Authorization', patient.token)
    .expect(200)
  assert.equal(downloaded.body.length, f.config.video.probeBytes)
  assert.ok(downloaded.body.every((b: number) => b === 0))
  assert.equal(downloaded.headers['content-encoding'], 'identity')
  const received = await request(f.app)
    .post('/v1/teleconsultations/network-probe')
    .set('Authorization', patient.token)
    .set('Content-Type', 'application/octet-stream')
    .send(Buffer.alloc(f.config.video.probeBytes))
    .expect(200)
  assert.equal(received.body.bytes, f.config.video.probeBytes)
  assert.equal(await f.db.videoSession.count(), sessions)
  assert.equal(await f.db.appointment.count(), appointments)
  assert.equal(await f.db.fileObject.count(), files)
})
test('BE-045/P-86: probe recusa tamanho/conteúdo/método e aplica quota por ator', async () => {
  const patient = await f.patient(),
    path = '/v1/teleconsultations/network-probe'
  await request(f.app).get(path).expect(401)
  await request(f.app).get(path).set('Authorization', f.admin.token).expect(403)
  await request(f.app)
    .post(path)
    .set('Authorization', patient.token)
    .set('Content-Type', 'application/octet-stream')
    .send(Buffer.alloc(10))
    .expect(400)
  await request(f.app)
    .post(path)
    .set('Authorization', patient.token)
    .set('Content-Type', 'application/octet-stream')
    .send(Buffer.alloc(f.config.video.probeBytes, 1))
    .expect(400)
  await request(f.app).put(path).set('Authorization', patient.token).expect(405)
  for (let n = 2; n < f.config.video.probeRequestsPerMinute; n++)
    await request(f.app)
      .get(path)
      .set('Authorization', patient.token)
      .expect(200)
  const limited = await request(f.app)
    .get(path)
    .set('Authorization', patient.token)
    .expect(429)
  assert.ok(Number(limited.headers['retry-after']) > 0)
})
test('BE-045/P-86: vídeo desabilitado não oferece teste pré-reserva', async () => {
  const isolated = await createBookingFixture({ VIDEO_ENABLED: 'false' })
  try {
    const patient = await isolated.patient()
    await request(isolated.app)
      .get('/v1/teleconsultations/device-check')
      .set('Authorization', patient.token)
      .expect(503)
    await request(isolated.app)
      .get('/v1/teleconsultations/network-probe')
      .set('Authorization', patient.token)
      .expect(503)
  } finally {
    await isolated.close()
  }
})
