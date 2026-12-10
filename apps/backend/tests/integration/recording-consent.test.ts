import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, afterEach, before, test } from 'node:test'
import request from 'supertest'
import {
  recordingConsentReceipt,
  recordingConsentResponse,
} from '../../src/shared/infra/http/contracts/recording-consent'
import { teleconsultTermsResponse } from '../../src/shared/infra/http/contracts/teleconsult-consent'
import { databaseJson } from '../support/database-json'
import { createVideoFixture } from '../support/m3-video'

let f: Awaited<ReturnType<typeof createVideoFixture>>,
  termVersion = '',
  version = 0
before(async () => {
  f = await createVideoFixture()
})
afterEach(async () => {
  await f.clear()
})
after(async () => {
  if (f) await f.close()
})
async function publish() {
  termVersion = `recording-${++version}`
  await request(f.app)
    .post('/v1/admin/consent-documents')
    .set('Authorization', f.admin.token)
    .send({
      kind: 'recording',
      version: termVersion,
      bodyReference: `Termo fictício de gravação ${termVersion}.`,
    })
    .expect(201)
  return termVersion
}
function consent(
  v: { consentPath: string; actor: typeof f.admin },
  accepted = true,
  extra = {},
  actor = v.actor,
) {
  return request(f.app)
    .post(v.consentPath)
    .set('Authorization', actor.token)
    .send({ termVersion, accepted, ...extra })
}
function read(
  v: { consentPath: string; actor: typeof f.admin },
  actor = v.actor,
) {
  return request(f.app).get(v.consentPath).set('Authorization', actor.token)
}

test('BE-047: não fabrica termo/grant e publicação de gravação é independente e exige admin', async () => {
  const v = await f.open()
  await read(v).expect(409)
  await consent(v).expect(400)
  for (const actor of [v.actor, v.professional, f.reception])
    await request(f.app)
      .post('/v1/admin/consent-documents')
      .set('Authorization', actor.token)
      .send({
        kind: 'recording',
        version: 'forbidden',
        bodyReference: 'Não publicar.',
      })
      .expect(403)
  await publish()
  const initial = (await read(v, v.professional).expect(200)).body
  assert.ok(recordingConsentResponse.safeParse(initial).success)
  assert.equal(initial.recordingAllowed, false)
  assert.equal(initial.status, 'pending')
  const terms = (
    await request(f.app)
      .get(`${v.base}/terms`)
      .set('Authorization', v.actor.token)
      .expect(200)
  ).body
  assert.ok(teleconsultTermsResponse.safeParse(terms).success)
  assert.equal(terms.recordingTerm.version, termVersion)
  assert.equal(terms.teleconsultConsentStatus, 'accepted')
  assert.equal(terms.recordingConsentStatus, 'pending')
  assert.equal(
    (
      await request(f.app)
        .get('/v1/consent-documents/current?kind=data')
        .expect(200)
    ).body.id,
    f.documentId,
  )
})

test('BE-047: recusa separada não encerra vídeo; grant deixa prova append-only e auditável', async () => {
  const v = await f.open()
  const refused = (await consent(v, false).expect(201)).body
  assert.ok(recordingConsentReceipt.safeParse(refused).success)
  assert.equal(refused.status, 'refused')
  assert.equal((await read(v).expect(200)).body.recordingAllowed, false)
  assert.equal(
    (
      await f.db.videoSession.findUniqueOrThrow({
        where: { id: v.grant.sessionId },
      })
    ).status,
    'active',
  )
  const granted = (await consent(v).expect(201)).body
  assert.equal(granted.status, 'accepted')
  const state = (await read(v, v.professional).expect(200)).body
  assert.equal(state.recordingAllowed, true)
  assert.equal(state.consent.eventId, granted.eventId)
  assert.equal(state.consent.actorId, v.actor.user.id)
  const row = await f.db.recordingConsentEvent.findUniqueOrThrow({
    where: { id: granted.eventId },
  })
  assert.equal(row.kind, 'grant')
  assert.equal(row.guardianLinkId, null)
  await assert.rejects(
    f.db.recordingConsentEvent.update({
      where: { id: row.id },
      data: { kind: 'reject' },
    }),
  )
  await assert.rejects(
    f.db.recordingConsentEvent.delete({ where: { id: row.id } }),
  )
  await assert.rejects(
    f.db.$executeRawUnsafe('TRUNCATE "RecordingConsentEvent" CASCADE'),
  )
  await consent(v, false).expect(409)
  const events = await f.db.auditEvent.findMany({
    where: { resourceId: row.id },
  })
  assert.ok(
    events.some(
      (event) =>
        event.action === 'recording.consent_grant' &&
        event.authorizationBasis === 'patient:self',
    ),
  )
  assert.ok(!databaseJson(events).includes('Termo fictício'))
  assert.equal(
    (
      await request(f.app)
        .get(`${v.base}/terms`)
        .set('Authorization', v.actor.token)
        .expect(200)
    ).body.recordingConsentStatus,
    'accepted',
  )
})

test('BE-047: profissional/terceiro não consentem, e IDs/payloads não ampliam escopo', async () => {
  const v = await f.open(),
    outsider = await f.patient()
  for (const actor of [v.professional, outsider, f.admin, f.reception])
    await consent(v, true, {}, actor).expect(403)
  await consent(v, true, { guardianLinkId: randomUUID() }).expect(403)
  await consent(v, true, { actorId: outsider.user.id }).expect(400)
  await request(f.app).get(v.consentPath).expect(401)
  await read(v, outsider).expect(403)
  await request(f.app)
    .get(v.consentPath.replace(v.grant.sessionId, randomUUID()))
    .set('Authorization', v.actor.token)
    .expect(404)
  assert.equal(
    await f.db.recordingConsentEvent.count({
      where: { sessionId: v.grant.sessionId },
    }),
    0,
  )
})

test('BE-047: responsável ativo consente por menor; vínculo revogado e menor sozinho são negados', async () => {
  const v = await f.open(true)
  await consent(v, true, {}, v.patient).expect(403)
  const granted = (
    await consent(v, true, { guardianLinkId: v.guardianLinkId }).expect(201)
  ).body
  const row = await f.db.recordingConsentEvent.findUniqueOrThrow({
    where: { id: granted.eventId },
  })
  assert.equal(row.actorId, v.actor.user.id)
  assert.equal(row.patientId, v.patientId)
  assert.equal(row.guardianLinkId, v.guardianLinkId)
  await f.db.guardianLink.update({
    where: { id: v.guardianLinkId },
    data: { status: 'inactive', endedAt: new Date() },
  })
  await consent(v).expect(403)
})

test('BE-047: termo substituído invalida grant e versão antiga não é aceita', async () => {
  const v = await f.open(),
    oldVersion = termVersion
  await consent(v).expect(201)
  await publish()
  const outdated = (await read(v).expect(200)).body
  assert.equal(outdated.status, 'outdated')
  assert.equal(outdated.recordingAllowed, false)
  await consent(v, true, { termVersion: oldVersion }).expect(409)
  await consent(v).expect(201)
  assert.equal((await read(v).expect(200)).body.recordingAllowed, true)
})

test('BE-047: publicação concorrente serializa manifestação e nunca mantém aceite antigo autorizado', async () => {
  const v = await f.open(),
    oldVersion = termVersion
  const [accept] = await Promise.all([
    consent(v, true, { termVersion: oldVersion }),
    publish(),
  ])
  assert.ok([201, 409].includes(accept.status))
  const state = (await read(v).expect(200)).body
  assert.equal(state.recordingAllowed, false)
  assert.equal(state.term.version, termVersion)
})

test('BE-047: sala encerrada e teleconsentimento revogado bloqueiam novas manifestações', async () => {
  const v = await f.open()
  await request(f.app)
    .post(`${v.base}/consent/revoke`)
    .set('Authorization', v.actor.token)
    .send({ termVersion: 'm3-remote-test' })
    .expect(201)
  await consent(v).expect(410)
  await read(v).expect(410)
  assert.equal(
    await f.db.recordingConsentEvent.count({
      where: { sessionId: v.grant.sessionId },
    }),
    0,
  )
})
