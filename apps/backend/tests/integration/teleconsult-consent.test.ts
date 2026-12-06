import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import request from 'supertest'
import {
  teleconsultConsentResponse,
  teleconsultTermsResponse,
} from '../../src/shared/infra/http/contracts/teleconsult-consent'
import { createBookingFixture } from '../support/m1-bookings'

let f: Awaited<ReturnType<typeof createBookingFixture>>
let version = 0,
  offset = 0
before(async () => {
  f = await createBookingFixture()
})
after(async () => {
  if (f) await f.close()
})
async function publish() {
  const termVersion = `remote-${++version}`
  const result = await request(f.app)
    .post('/v1/admin/consent-documents')
    .set('Authorization', f.admin.token)
    .send({
      kind: 'teleconsultation',
      version: termVersion,
      bodyReference: `Termo remoto fictício ${termVersion}, somente teste.`,
    })
    .expect(201)
  return { ...result.body, termVersion }
}
async function remote() {
  const patient = await f.patient()
  const appointment = await f.book(patient, ++offset, {
    modality: 'remote',
    startsAt: f.at(offset, '13:00'),
  })
  const base = `/v1/teleconsultations/${appointment.id}`
  return { patient, appointment, base }
}
function manifest(
  base: string,
  token: string,
  termVersion: string,
  accepted = true,
  extra = {},
) {
  return request(f.app)
    .post(`${base}/consent`)
    .set('Authorization', token)
    .send({ termVersion, accepted, ...extra })
}

test('BE-044: sem termo remoto não fabrica consentimento; publicação é separada e exige admin/MFA', async () => {
  const v = await remote()
  await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', v.patient.token)
    .expect(409)
  await request(f.app)
    .get('/v1/consent-documents/current?kind=teleconsultation')
    .expect(400)
  const count = await f.db.consentDocumentVersion.count()
  for (const actor of [
    v.patient,
    f.reception,
    f.professionalAccounts[0],
    await f.account('manager'),
  ])
    await request(f.app)
      .post('/v1/admin/consent-documents')
      .set('Authorization', actor.token)
      .send({
        kind: 'teleconsultation',
        version: 'forbidden',
        bodyReference: 'Não publicar',
      })
      .expect(403)
  const noMfa = await f.account('admin')
  await f.db.session.update({
    where: { id: noMfa.session.id },
    data: { mfaVerifiedAt: null },
  })
  await request(f.app)
    .post('/v1/admin/consent-documents')
    .set('Authorization', noMfa.token)
    .send({
      kind: 'teleconsultation',
      version: 'no-mfa',
      bodyReference: 'Não publicar',
    })
    .expect(401)
  assert.equal(await f.db.consentDocumentVersion.count(), count)
  const term = await publish()
  const data = await request(f.app)
    .get('/v1/consent-documents/current?kind=data')
    .expect(200)
  assert.equal(data.body.id, f.documentId)
  const state = await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', v.patient.token)
    .expect(200)
  teleconsultTermsResponse.parse(state.body)
  assert.equal(state.body.teleconsultTerm.version, term.termVersion)
  assert.equal(state.body.teleconsultConsentStatus, 'pending')
  assert.equal(state.body.recordingTerm, null)
  assert.equal(state.headers['cache-control'], 'no-store')
})

test('BE-044: aceite guarda ator/versão/data e auditoria, sem alterar consentimento de dados nem habilitar gravação', async () => {
  const v = await remote(),
    term = await publish()
  const count = await f.db.consentEvent.count()
  const result = await manifest(
    v.base,
    v.patient.token,
    term.termVersion,
  ).expect(201)
  teleconsultConsentResponse.parse(result.body)
  assert.equal(result.body.actorUserId, v.patient.user.id)
  assert.equal(result.body.appointmentVersion, v.appointment.version)
  assert.equal(result.body.endRequested, false)
  const state = await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', v.patient.token)
    .expect(200)
  assert.equal(state.body.teleconsultConsentStatus, 'accepted')
  assert.equal(state.body.consent.eventId, result.body.eventId)
  assert.equal(state.body.recordingConsentStatus, 'pending')
  assert.equal(await f.db.consentEvent.count(), count)
  const audit = await f.db.auditEvent.findFirstOrThrow({
    where: {
      resourceId: result.body.eventId,
      action: 'teleconsult.consent_accept',
    },
  })
  assert.equal(audit.actorUserId, v.patient.user.id)
  assert.equal(audit.subjectPatientId, v.patient.patientId)
  assert.deepEqual(audit.metadataSafe, {})
  const event = await f.db.teleconsultConsent.findUniqueOrThrow({
    where: { id: result.body.eventId },
  })
  await assert.rejects(
    f.db.teleconsultConsent.update({
      where: { id: event.id },
      data: { action: 'refuse' },
    }),
  )
  await assert.rejects(
    f.db.teleconsultConsent.delete({ where: { id: event.id } }),
  )
  await assert.rejects(
    f.db.$executeRawUnsafe('TRUNCATE "TeleconsultConsent" CASCADE'),
  )
})

test('BE-044: recusa/revogação são eventos e pedidos duráveis, sem conversão de modalidade nem exclusão do aceite', async () => {
  const v = await remote(),
    term = await publish()
  const accepted = await manifest(
    v.base,
    v.patient.token,
    term.termVersion,
  ).expect(201)
  const revoked = await request(f.app)
    .post(`${v.base}/consent/revoke`)
    .set('Authorization', v.patient.token)
    .send({ termVersion: term.termVersion })
    .expect(201)
  assert.equal(revoked.body.action, 'revoke')
  assert.equal(revoked.body.endRequested, true)
  const ending = await f.db.teleconsultTerminationRequest.findUniqueOrThrow({
    where: { consentEventId: revoked.body.eventId },
  })
  assert.equal(ending.appointmentId, v.appointment.id)
  const state = await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', v.patient.token)
    .expect(200)
  assert.equal(state.body.teleconsultConsentStatus, 'revoked')
  assert.equal(
    (
      await f.db.teleconsultConsent.findUniqueOrThrow({
        where: { id: accepted.body.eventId },
      })
    ).action,
    'accept',
  )
  const count = await f.db.teleconsultConsent.count()
  await request(f.app)
    .post(`${v.base}/consent/revoke`)
    .set('Authorization', v.patient.token)
    .send({ termVersion: term.termVersion })
    .expect(409)
  assert.equal(await f.db.teleconsultConsent.count(), count)
  const refusal = await manifest(
    v.base,
    v.patient.token,
    term.termVersion,
    false,
  ).expect(201)
  assert.ok(
    await f.db.teleconsultTerminationRequest.findUnique({
      where: { consentEventId: refusal.body.eventId },
    }),
  )
  const refused = await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', v.patient.token)
    .expect(200)
  assert.equal(refused.body.teleconsultConsentStatus, 'refused')
  const appointment = await f.db.appointment.findUniqueOrThrow({
    where: { id: v.appointment.id },
  })
  assert.equal(appointment.modality, 'remote')
  assert.equal(appointment.status, 'confirmed')
  await assert.rejects(
    f.db.teleconsultTerminationRequest.delete({ where: { id: ending.id } }),
  )
})

test('BE-044: termo substituído e remarcação invalidam o aceite; versão antiga não grava evento parcial', async () => {
  const v = await remote(),
    first = await publish()
  await manifest(v.base, v.patient.token, first.termVersion).expect(201)
  const second = await publish()
  let state = await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', v.patient.token)
    .expect(200)
  assert.equal(state.body.teleconsultConsentStatus, 'outdated')
  const count = await f.db.teleconsultConsent.count()
  await manifest(v.base, v.patient.token, first.termVersion).expect(409)
  assert.equal(await f.db.teleconsultConsent.count(), count)
  // Revoking an older accepted version is still possible after publication.
  await request(f.app)
    .post(`${v.base}/consent/revoke`)
    .set('Authorization', v.patient.token)
    .send({ termVersion: first.termVersion })
    .expect(201)
  await manifest(v.base, v.patient.token, second.termVersion).expect(201)
  await f.db.appointment.update({
    where: { id: v.appointment.id },
    data: { version: { increment: 1 } },
  })
  state = await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', v.patient.token)
    .expect(200)
  assert.equal(state.body.teleconsultConsentStatus, 'outdated')
})

test('BE-044: presencial e estados encerrados recusam manifestações sem mexer na reserva', async () => {
  const p = await f.patient(),
    a = await f.book(p, ++offset),
    term = await publish()
  const base = `/v1/teleconsultations/${a.id}`
  const before = await f.db.teleconsultConsent.count()
  await manifest(base, p.token, term.termVersion).expect(409)
  for (const status of ['completed', 'cancelled', 'no_show'] as const) {
    const v = await remote()
    await f.db.$transaction(async (tx) => {
      await tx.slotReservation.updateMany({
        where: { appointmentId: v.appointment.id },
        data: { state: 'released' },
      })
      await tx.appointment.update({
        where: { id: v.appointment.id },
        data: { status },
      })
    })
    await manifest(v.base, v.patient.token, term.termVersion).expect(409)
  }
  assert.equal(await f.db.teleconsultConsent.count(), before)
  assert.equal(
    (
      await f.db.slotReservation.findFirstOrThrow({
        where: { appointmentId: a.id },
      })
    ).state,
    'confirmed',
  )
})

test('BE-044: responsável ativo consente pelo menor; terceiros, vínculo encerrado e link forjado são negados', async () => {
  const v = await remote(),
    guardian = await f.patient(),
    other = await f.patient(),
    term = await publish()
  await f.db.patientProfile.update({
    where: { id: v.patient.patientId },
    data: { birthDate: new Date('2020-01-01') },
  })
  const link = await f.db.guardianLink.create({
    data: {
      patientId: v.patient.patientId,
      guardianUserId: guardian.user.id,
      relationship: 'mãe',
    },
  })
  await manifest(v.base, v.patient.token, term.termVersion).expect(403)
  await manifest(v.base, other.token, term.termVersion, false, {
    guardianLinkId: link.id,
  }).expect(403)
  await manifest(v.base, guardian.token, term.termVersion, true, {
    guardianLinkId: randomUUID(),
  }).expect(403)
  const result = await manifest(
    v.base,
    guardian.token,
    term.termVersion,
    true,
    { guardianLinkId: link.id },
  ).expect(201)
  assert.equal(result.body.guardianLinkId, link.id)
  assert.equal(result.body.actorUserId, guardian.user.id)
  await f.db.guardianLink.update({
    where: { id: link.id },
    data: { status: 'inactive', endedAt: new Date() },
  })
  await manifest(v.base, guardian.token, term.termVersion).expect(403)
  await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', guardian.token)
    .expect(403)
  assert.ok(
    await f.db.auditEvent.count({
      where: {
        action: 'teleconsult.authorization_denied',
        actorUserId: guardian.user.id,
      },
    }),
  )
})

test('BE-044: somente profissional atribuído e com vínculo pode ler, ninguém da equipe aceita pelo paciente', async () => {
  const v = await remote(),
    term = await publish()
  await f.db.careLink.updateMany({
    where: { sourceAppointmentId: v.appointment.id },
    data: {
      startsAt: new Date(Date.now() - 1000),
      endsAt: new Date(Date.now() + 60000),
    },
  })
  await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', f.professionalAccounts[0].token)
    .expect(200)
  for (const actor of [
    f.admin,
    f.reception,
    f.professionalAccounts[0],
    f.professionalAccounts[1],
  ])
    await manifest(v.base, actor.token, term.termVersion).expect(403)
  await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', f.professionalAccounts[1].token)
    .expect(403)
  await f.db.careLink.updateMany({
    where: { sourceAppointmentId: v.appointment.id },
    data: { status: 'revoked', revokedAt: new Date() },
  })
  await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', f.professionalAccounts[0].token)
    .expect(403)
})

test('BE-044: consentimento de dados do dependente é revalidado mesmo com sessão ativa do responsável', async () => {
  const v = await remote(),
    guardian = await f.patient(),
    term = await publish()
  await f.db.guardianLink.create({
    data: {
      patientId: v.patient.patientId,
      guardianUserId: guardian.user.id,
      relationship: 'responsável',
    },
  })
  await f.db.consentEvent.create({
    data: {
      patientId: v.patient.patientId,
      documentVersionId: f.documentId,
      action: 'revoke',
      source: 'portal',
      actorUserId: v.patient.user.id,
      consentingPersonName: 'Paciente fictício',
    },
  })
  await manifest(v.base, guardian.token, term.termVersion).expect(403)
  await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', guardian.token)
    .expect(403)
})

test('BE-044: payloads inválidos e IDs arbitrários não criam manifestações; contrato publicado usa schemas reais', async () => {
  const v = await remote(),
    term = await publish()
  const count = await f.db.teleconsultConsent.count()
  await request(f.app).get(`${v.base}/terms`).expect(401)
  for (const input of [
    { termVersion: term.termVersion, accepted: 'true' },
    { termVersion: ' ', accepted: true },
    { termVersion: term.termVersion, accepted: true, patientId: randomUUID() },
    {
      termVersion: term.termVersion,
      accepted: true,
      guardianLinkId: 'invalid',
    },
  ])
    await request(f.app)
      .post(`${v.base}/consent`)
      .set('Authorization', v.patient.token)
      .send(input)
      .expect(400)
  await request(f.app)
    .get('/v1/teleconsultations/not-a-uuid/terms')
    .set('Authorization', v.patient.token)
    .expect(400)
  await manifest(
    `/v1/teleconsultations/${randomUUID()}`,
    v.patient.token,
    term.termVersion,
  ).expect(404)
  assert.equal(await f.db.teleconsultConsent.count(), count)
  const api = (await request(f.app).get('/v1/openapi.json').expect(200)).body
  assert.ok(api.paths['/teleconsultations/{appointmentId}/terms'].get)
  assert.ok(api.paths['/teleconsultations/{appointmentId}/consent'].post)
  assert.ok(api.paths['/teleconsultations/{appointmentId}/consent/revoke'].post)
})

test('BE-044: publicação concorrente serializa aceite; após commit da versão nova a antiga é sempre recusada', async () => {
  const v = await remote(),
    first = await publish()
  const nextVersion = `remote-${++version}`
  const [p, accepted] = await Promise.all([
    request(f.app)
      .post('/v1/admin/consent-documents')
      .set('Authorization', f.admin.token)
      .send({
        kind: 'teleconsultation',
        version: nextVersion,
        bodyReference: 'Termo de corrida fictício',
      }),
    manifest(v.base, v.patient.token, first.termVersion),
  ])
  assert.equal(p.status, 201)
  assert.ok([201, 409].includes(accepted.status))
  await manifest(v.base, v.patient.token, first.termVersion).expect(409)
  const current = await request(f.app)
    .get(`${v.base}/terms`)
    .set('Authorization', v.patient.token)
    .expect(200)
  assert.equal(current.body.teleconsultTerm.version, nextVersion)
  assert.notEqual(current.body.teleconsultConsentStatus, 'accepted')
  // Simultaneous refusal/acceptance preserves a strictly ordered history.
  await manifest(v.base, v.patient.token, nextVersion).expect(201)
  await Promise.all([
    manifest(v.base, v.patient.token, nextVersion, false).expect(201),
    manifest(v.base, v.patient.token, nextVersion).expect(201),
  ])
  const events = await f.db.teleconsultConsent.findMany({
    where: { appointmentId: v.appointment.id },
    orderBy: { sequence: 'desc' },
  })
  assert.ok(events[0].sequence > events[1].sequence)
})

test('BE-044: banco rejeita paciente/termo de dados incompatíveis sem escrever evidência falsa', async () => {
  const v = await remote(),
    other = await f.patient()
  await assert.rejects(
    f.db.teleconsultConsent.create({
      data: {
        appointmentId: v.appointment.id,
        appointmentVersion: v.appointment.version,
        patientId: other.patientId,
        actorUserId: other.user.id,
        documentVersionId: f.documentId,
        action: 'accept',
      },
    }),
  )
  await assert.rejects(
    f.db.teleconsultConsent.create({
      data: {
        appointmentId: v.appointment.id,
        appointmentVersion: v.appointment.version,
        patientId: v.patient.patientId,
        actorUserId: v.patient.user.id,
        documentVersionId: f.documentId,
        action: 'accept',
      },
    }),
  )
})
