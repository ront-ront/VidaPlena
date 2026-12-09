import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import request from 'supertest'
import { AesSecretBox } from '../../src/infrastructure/security/aes-secret-box'
import { indicatorsResponse } from '../../src/shared/infra/http/contracts/management-indicators'
import { createIndicatorFixture } from '../support/m4-indicators'

async function fixture(
  run: (f: Awaited<ReturnType<typeof createIndicatorFixture>>) => Promise<void>,
  overrides: Record<string, string> = {},
) {
  const f = await createIndicatorFixture(overrides)
  try {
    await run(f)
  } finally {
    await f.close()
  }
}
const get = (
  f: Awaited<ReturnType<typeof createIndicatorFixture>>,
  extra = {},
  token = f.manager.token,
) =>
  request(f.app)
    .get('/v1/management/indicators')
    .set('Authorization', token)
    .query({ from: f.date, to: f.date, ...extra })

test('BE-048: fórmulas, bloqueio, modalidade e produtividade usam dados reais agregados', async () =>
  fixture(async (f) => {
    const { body, headers } = await get(f).expect(200)
    indicatorsResponse.parse(body)
    assert.equal(headers['cache-control'], 'no-store')
    assert.deepEqual(body.privacy, { suppressed: false, reason: null })
    assert.equal(body.occupancy.denominator, 480)
    assert.equal(body.occupancy.value, 225 / 480)
    assert.equal(body.absence.denominator, 15)
    assert.equal(body.absence.value, 5 / 15)
    assert.equal(body.visitsBySpecialty[0].metric.value, 10)
    assert.equal(body.productivity[0].metric.value, 10)
    assert.equal(body.productivity[0].metric.denominator, 1)
    assert.deepEqual(
      body.visitsByModality.map(
        (row: { metric: { value: number } }) => row.metric.value,
      ),
      [0.5, 0.5],
    )
    const serialized = JSON.stringify(body)
    for (const person of f.patients)
      for (const value of [
        person.profile.id,
        person.profile.cpf,
        person.profile.fullName,
      ])
        assert.ok(!serialized.includes(value))
    assert.ok(!serialized.includes('NAO_SERIALIZAR_NOTA_ADMINISTRATIVA'))
    const audit = await f.db.auditEvent.findFirst({
      where: {
        action: 'management.indicators_read',
        actorUserId: f.manager.user.id,
      },
    })
    assert.ok(audit)
    assert.equal((audit.metadataSafe as { from: string }).from, f.date)
    assert.equal(
      JSON.stringify(audit.metadataSafe).includes(f.patients[0].profile.id),
      false,
    )
    await get(f, {}, f.admin.token).expect(200)
  }))

test('BE-048: período e filtro sem dados retornam insufficientData e não zero enganoso', async () =>
  fixture(async (f) => {
    for (const filter of [
      { from: '2026-11-03', to: '2026-11-03' },
      { professionalId: f.professionals[1].id },
      { specialtyId: randomUUID() },
    ]) {
      const { body } = await get(f, filter).expect(200)
      assert.equal(body.occupancy.insufficientData, true)
      assert.equal(body.occupancy.value, null)
      assert.equal(body.absence.insufficientData, true)
      assert.equal(body.absence.value, null)
      assert.deepEqual(body.productivity, [])
    }
  }))

test('BE-048: recepção/paciente/profissional e MFA ausente são negados no servidor', async () =>
  fixture(async (f) => {
    for (const role of ['receptionist', 'patient', 'professional'] as const) {
      const actor = await f.account(role)
      await get(f, {}, actor.token).expect(403)
    }
    await f.db.session.update({
      where: { id: f.manager.session.id },
      data: { mfaVerifiedAt: null },
    })
    await get(f).expect(401)
    assert.equal(
      await f.db.auditEvent.count({
        where: { action: 'management.indicators_read' },
      }),
      0,
    )
  }))

test('BE-048: célula pequena suprime valores, denominadores, grupos e complementos mesmo com filtros combinados', async () =>
  fixture(async (f) => {
    await f.appointment({ professionalId: f.professionals[1].id })
    for (const filter of [
      {},
      { professionalId: f.professionals[0].id },
      { specialtyId: f.specialty.id, professionalId: f.professionals[0].id },
    ]) {
      const { body } = await get(f, filter).expect(200)
      assert.deepEqual(body.privacy, {
        suppressed: true,
        reason: 'small_group',
      })
      for (const key of ['occupancy', 'absence'])
        assert.deepEqual(body[key], {
          value: null,
          denominator: null,
          suppressed: true,
          insufficientData: false,
        })
      for (const key of [
        'visitsBySpecialty',
        'visitsByModality',
        'productivity',
      ])
        assert.deepEqual(body[key], [])
      assert.equal(JSON.stringify(body).includes('subjects'), false)
    }
  }))

test('BE-048: repetição do mesmo paciente não satisfaz mínimo de sujeitos distintos', async () =>
  fixture(async (f) => {
    const person = f.patients[0]
    for (let i = 0; i < f.config.managementIndicators.minimum + 1; i++)
      await f.appointment({
        patientId: person.profile.id,
        professionalId: f.professionals[1].id,
        minute: i * 5,
      })
    const { body } = await get(f).expect(200)
    assert.equal(body.privacy.suppressed, true)
  }))

test('BE-048: revogação e perda de perfil invalidam consultas iguais sem cache', async () =>
  fixture(async (f) => {
    assert.equal((await get(f).expect(200)).body.privacy.suppressed, false)
    const patient = f.patients[0]
    await f.db.consentEvent.create({
      data: {
        patientId: patient.profile.id,
        documentVersionId: f.document.id,
        action: 'revoke',
        actorUserId: patient.user.id,
        source: 'portal',
        consentingPersonName: patient.profile.fullName,
      },
    })
    assert.equal((await get(f).expect(200)).body.privacy.suppressed, true)
    await f.db.userRoleAssignment.updateMany({
      where: { userId: f.manager.user.id },
      data: { revokedAt: new Date() },
    })
    await get(f).expect(403)
  }))

test('BE-048: termo substituído não mantém dados autorizados por versão antiga no agregado', async () =>
  fixture(async (f) => {
    await f.db.consentDocumentVersion.create({
      data: {
        kind: 'data',
        version: 'new-m4',
        bodyReference: 'Novo termo fictício',
        effectiveAt: new Date('2026-01-01'),
        publishedBy: f.admin.user.id,
      },
    })
    const { body } = await get(f).expect(200)
    assert.equal(body.absence.insufficientData, true)
    assert.deepEqual(body.visitsBySpecialty, [])
  }))

test('BE-048: datas, janela, UUID e campos extras são validados; flag desativada retorna503', async () => {
  await fixture(async (f) => {
    for (const filter of [
      { from: 'invalid' },
      { to: '2026-11-01' },
      { from: '2020-01-01' },
      { professionalId: 'invalid' },
      { patientId: randomUUID() },
    ])
      await get(f, filter).expect(400)
    const spec = (await request(f.app).get('/v1/openapi.json').expect(200)).body
    assert.ok(spec.paths['/management/indicators'])
    assert.ok(spec.paths['/management/indicators'].get.responses['503'])
  })
  await fixture(
    async (f) => {
      await get(f).expect(503)
    },
    { MANAGEMENT_INDICATORS_ENABLED: 'false' },
  )
})

test('BE-048: cancelamento não altera fórmulas nem cria célula pequena', async () =>
  fixture(async (f) => {
    await f.appointment({
      status: 'cancelled',
      professionalId: f.professionals[1].id,
    })
    const { body } = await get(f).expect(200)
    assert.equal(body.privacy.suppressed, false)
    assert.equal(body.absence.denominator, 15)
    assert.equal(body.occupancy.value, 225 / 480)
  }))

test('BE-048: versão publicada no meio do dia substitui grade e bloqueios sem duplicar capacidade', async () =>
  fixture(async (f) => {
    await f.db.scheduleVersion.create({
      data: {
        professionalId: f.professionals[0].id,
        version: 2,
        clinicTimeZone: 'America/Fortaleza',
        publishedBy: f.admin.user.id,
        publishedAt: f.at(9),
        rules: {
          create: [
            {
              weekday: 1,
              localStart: '08:00',
              localEnd: '12:00',
              effectiveFrom: new Date('2026-01-01'),
              modality: 'onsite',
            },
            {
              weekday: 1,
              localStart: '13:00',
              localEnd: '18:00',
              effectiveFrom: new Date('2026-01-01'),
              modality: 'remote',
            },
          ],
        },
      },
    })
    const { body } = await get(f).expect(200)
    assert.equal(body.occupancy.denominator, 540)
    assert.equal(body.occupancy.value, 225 / 540)
  }))

test('BE-048: grade histórica desconhecida informa insuficiência sem fabricar ocupação', async () =>
  fixture(async (f) => {
    for (let i = 0; i < f.config.managementIndicators.minimum; i++)
      await f.appointment({
        professionalId: f.professionals[1].id,
        minute: i * 15,
      })
    const { body } = await get(f).expect(200)
    assert.equal(body.privacy.suppressed, false)
    assert.equal(body.occupancy.insufficientData, true)
    assert.equal(body.occupancy.value, null)
    assert.equal(body.visitsBySpecialty[0].metric.value, 15)
  }))

test('BE-048: falta por falha da clínica não aumenta absenteísmo do paciente', async () =>
  fixture(async (f) => {
    const noShows = f.appointments.filter((row) => row.status === 'no_show')
    for (const appointment of noShows) {
      const decidedAt = new Date()
      const explanationEncrypted = new AesSecretBox(
        f.config.encryptionKey,
        'absence',
      ).seal('Falha fictícia da clínica', `absence:${appointment.id}`)
      await f.db.absence.create({
        data: {
          appointmentId: appointment.id,
          appointmentVersion: 1,
          patientId: appointment.patientId,
          occurredAt: appointment.startsAt,
          penaltyExpiresAt: new Date('2027-11-02'),
          clinicTimeZone: 'America/Fortaleza',
          kind: 'clinic_fault',
          explanationEncrypted,
          recordedAt: decidedAt,
          recordedBy: f.admin.user.id,
          decidedBy: f.admin.user.id,
          decidedAt,
          revisions: {
            create: {
              version: 1,
              kind: 'clinic_fault',
              explanationEncrypted,
              actorId: f.admin.user.id,
              occurredAt: decidedAt,
            },
          },
        },
      })
    }
    const { body } = await get(f).expect(200)
    assert.equal(body.privacy.suppressed, false)
    assert.equal(body.absence.value, 0)
    assert.equal(body.absence.denominator, 10)
  }))

test('BE-048: datas civis respeitam fuso da clínica e a fronteira UTC', async () =>
  fixture(async (f) => {
    for (let i = 0; i < f.config.managementIndicators.minimum; i++)
      await f.appointment({
        professionalId: f.professionals[1].id,
        hour: -1,
        minute: i * 5,
      })
    const current = (await get(f).expect(200)).body
    assert.equal(current.visitsBySpecialty[0].metric.value, 10)
    const previous = (
      await get(f, { from: '2026-11-01', to: '2026-11-01' }).expect(200)
    ).body
    assert.equal(
      previous.visitsBySpecialty[0].metric.value,
      f.config.managementIndicators.minimum,
    )
    assert.equal(previous.period.timeZone, 'America/Fortaleza')
  }))

test('BE-048: ocupação pondera minutos de primeira consulta e retorno sem contar slots iguais', async () =>
  fixture(async (f) => {
    await f.appointment({
      hour: 10,
      minute: 30,
      duration: 30,
      visitType: 'first',
    })
    const { body } = await get(f).expect(200)
    assert.equal(body.privacy.suppressed, false)
    assert.equal(body.occupancy.value, 255 / 480)
    assert.equal(body.occupancy.denominator, 480)
    assert.equal(body.absence.denominator, 16)
    assert.equal(body.visitsBySpecialty[0].metric.value, 11)
  }))
