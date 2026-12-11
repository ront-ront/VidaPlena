import assert from 'node:assert/strict'
import { test } from 'node:test'
import { careWindow } from '../src/domain/rules/care-link'
import {
  appointmentLink,
  basisActor,
  basisFixture,
  basisNow,
  basisPolicy,
  delegatedLink,
} from './support/care-basis'

test('Base clínica: durante precede pós e pré, mesmo com expiração menor', async () => {
  const before = appointmentLink('pre', {
    startsAt: new Date('2030-05-12T16:00:00Z'),
    endsAt: new Date('2030-05-12T17:00:00Z'),
  })
  const post = appointmentLink('post', { status: 'completed' })
  const during = appointmentLink(
    'during',
    {},
    { endsAt: new Date('2030-05-13T00:00:00Z') },
  )
  const selected = await basisFixture([before, post, during]).basis()
  assert.equal(selected.id, 'during')
  assert.equal(selected.phase, 'during')
  assert.equal((await basisFixture([before, post]).basis()).id, 'post')
})

test('Base clínica: maior expiração vence na mesma fase; empate preserva a ordem original', async () => {
  const later = appointmentLink('later'),
    earlier = appointmentLink(
      'earlier',
      {},
      { endsAt: new Date('2030-05-14T00:00:00Z') },
    )
  assert.equal((await basisFixture([earlier, later]).basis()).id, 'later')
  const tied = appointmentLink('tied')
  assert.equal((await basisFixture([tied, later]).basis()).id, 'tied')
  assert.equal((await basisFixture([later, tied]).basis()).id, 'later')
})

test('Base clínica: prioridade potencial nunca autoriza candidato inválido', async () => {
  const valid = delegatedLink('coverage', null, 'substitution')
  const invalid = [
    appointmentLink('cancelled', { status: 'cancelled' }),
    appointmentLink('revoked', {}, { status: 'revoked' }),
    appointmentLink('future-link', {}, { startsAt: new Date(+basisNow + 1) }),
    appointmentLink('expired-link', {}, { endsAt: basisNow }),
    appointmentLink('missing-appointment', {}, { appointment: null }),
    appointmentLink('wrong-patient', { patientId: 'alien' }),
    appointmentLink('wrong-professional', { professionalId: 'alien' }),
    appointmentLink('expired-current-policy', {
      startsAt: new Date('2029-01-01T00:00:00Z'),
      endsAt: new Date('2029-01-01T01:00:00Z'),
    }),
  ]
  assert.equal((await basisFixture([...invalid, valid]).basis()).id, 'coverage')
  await assert.rejects(basisFixture(invalid).basis(), {
    code: 'NOT_FOUND_OR_FORBIDDEN',
  })
})

test('Base clínica: compartilhamento valida pai e nunca transforma pré-consulta em pós', async () => {
  const pre = appointmentLink('pre', {
    startsAt: new Date('2030-05-12T16:00:00Z'),
    endsAt: new Date('2030-05-12T17:00:00Z'),
  })
  const invalid = [
    delegatedLink('no-parent', null),
    delegatedLink('pre-parent', pre),
    delegatedLink(
      'revoked-parent',
      appointmentLink('revoked', {}, { status: 'revoked' }),
    ),
    delegatedLink(
      'expired-parent',
      appointmentLink('expired', {}, { endsAt: basisNow }),
    ),
    delegatedLink(
      'alien-parent',
      appointmentLink('alien', {}, { patientId: 'alien' }),
    ),
    delegatedLink(
      'non-appointment-parent',
      delegatedLink('coverage', null, 'substitution'),
    ),
  ]
  await assert.rejects(basisFixture(invalid).basis(), {
    code: 'NOT_FOUND_OR_FORBIDDEN',
  })
  const shared = delegatedLink('valid-share', appointmentLink('parent'))
  const result = await basisFixture([...invalid, shared]).basis()
  assert.equal(result.id, 'valid-share')
  assert.equal(result.phase, 'post')
})

test('Base clínica: consulta explícita exclui cobertura/compartilhamento e outras consultas', async () => {
  const a = appointmentLink('a'),
    b = appointmentLink('b')
  const fixture = basisFixture([
    a,
    delegatedLink('coverage', null, 'substitution'),
    b,
  ])
  assert.equal(
    (await fixture.basis(b.sourceAppointmentId ?? undefined)).id,
    'b',
  )
  await assert.rejects(fixture.basis('missing'), {
    code: 'NOT_FOUND_OR_FORBIDDEN',
  })
})

test('Base clínica: recalcula estado atual e nega papel, MFA ou profissional removido', async () => {
  const f = basisFixture([appointmentLink('valid')])
  await f.basis()
  for (const current of [
    null,
    { ...basisActor, roles: [] },
    { ...basisActor, mfaVerified: false },
  ]) {
    f.setCurrent(current)
    await assert.rejects(f.basis(), { code: 'FORBIDDEN' })
  }
  f.setCurrent(basisActor)
  f.setProfile(null)
  await assert.rejects(f.basis(), { code: 'FORBIDDEN' })
  assert.equal(f.counts().principalReads, 5)
  assert.equal(f.counts().linksReads, 1)
})

test('Base clínica: limites e dias civis usam careWindow atual, inclusive DST', async () => {
  const policy = { ...basisPolicy, timeZone: 'America/New_York', postDays: 1 }
  const appointment = {
    startsAt: new Date('2030-03-09T15:00:00Z'),
    endsAt: new Date('2030-03-09T16:00:00Z'),
    status: 'completed',
  }
  const row = appointmentLink('dst', appointment, {
    startsAt: new Date('2030-01-01T00:00:00Z'),
    endsAt: new Date('2030-12-01T00:00:00Z'),
  })
  assert.ok(row.appointment)
  const window = careWindow(row.appointment, policy)
  assert.ok(window)
  assert.equal(window.endsAt.toISOString(), '2030-03-10T15:00:00.000Z')
  await assert.rejects(
    basisFixture([row], new Date(+window.startsAt - 1), policy).basis(),
    { code: 'NOT_FOUND_OR_FORBIDDEN' },
  )
  assert.equal(
    (await basisFixture([row], window.startsAt, policy).basis()).phase,
    'post',
  )
  await assert.rejects(basisFixture([row], window.endsAt, policy).basis(), {
    code: 'NOT_FOUND_OR_FORBIDDEN',
  })
})
