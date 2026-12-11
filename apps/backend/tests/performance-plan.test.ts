import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  deterministicId,
  makePerformancePlan,
  syntheticCpf,
} from '../ops/performance/plan'
import { normalizeCpf } from '../src/domain/rules/patient-identity'

test('BE-051: planos oficiais têm contagens exatas, pesado300 e média20 compensada', () => {
  for (const [profile, multiplier] of [
    ['reference-base', 1],
    ['reference-data-3x', 3],
  ] as const) {
    const plan = makePerformancePlan({ profile, baseDate: '2027-01-04' })
    assert.equal(plan.patients, 5000 * multiplier)
    assert.equal(plan.professionals, 30)
    assert.equal(plan.historical, 100000 * multiplier)
    assert.equal(plan.future, 10000 * multiplier)
    assert.equal(plan.attachments, 20000 * multiplier)
    assert.equal(plan.perPatient(0), 300)
    assert.equal(
      Array.from({ length: plan.patients }, (_, i) =>
        plan.perPatient(i),
      ).reduce((a, b) => a + b, 0),
      plan.historical,
    )
    assert.equal(plan.estimatedFileBytes, plan.attachments * (1024 * 1024 + 28))
  }
})
test('BE-051: mesma seed/baseDate gera IDs/fingerprint iguais, smoke não é referência', () => {
  const input = { profile: 'smoke' as const, baseDate: '2027-01-04' }
  const one = makePerformancePlan(input),
    two = makePerformancePlan(input)
  assert.equal(one.reference, false)
  assert.equal(one.fingerprint, two.fingerprint)
  assert.notEqual(
    one.fingerprint,
    makePerformancePlan({ ...input, seed: 'other' }).fingerprint,
  )
  assert.notEqual(
    one.fingerprint,
    makePerformancePlan({ ...input, baseDate: '2027-01-05' }).fingerprint,
  )
  assert.match(
    deterministicId('test', 'patient', 0),
    /^[a-f0-9]{8}-[a-f0-9]{4}-8[a-f0-9]{3}-a[a-f0-9]{3}-[a-f0-9]{12}$/,
  )
  for (let i = 0; i < 15000; i++)
    assert.equal(normalizeCpf(syntheticCpf(i)), syntheticCpf(i))
})

test('BE-051 P-106: massa reduzida preserva distribuição e cabe com banco reservado em 5 GB', () => {
  for (const [profile, multiplier] of [
    ['local-5gb-base', 1],
    ['local-5gb-data-3x', 3],
  ] as const) {
    const plan = makePerformancePlan({ profile, baseDate: '2027-01-04' })
    assert.equal(plan.reference, false)
    assert.equal(plan.patients, 250 * multiplier)
    assert.equal(plan.historical, 5000 * multiplier)
    assert.equal(plan.future, 500 * multiplier)
    assert.equal(plan.professionals, 30)
    assert.equal(plan.perPatient(0), 300)
    assert.equal(
      Array.from({ length: plan.patients }, (_, i) =>
        plan.perPatient(i),
      ).reduce((a, b) => a + b, 0),
      plan.historical,
    )
    assert.ok(
      plan.estimatedFileBytes + 1157693440 + 268435456 + 268435456 < 5000000000,
    )
  }
})
