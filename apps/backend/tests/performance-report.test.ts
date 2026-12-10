import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareGrowth } from '../ops/performance/growth'
import { loadPerformancePolicy } from '../ops/performance/policy'
import {
  operationTargets,
  serverTimingSummary,
  summarizePerformance,
} from '../ops/performance/report'

test('BE-051: ausência de métricas permanece pendente, sem zero fictício ou conformidade', () => {
  const result = summarizePerformance({
    format: 'vidaplena.k6.v1',
    runId: 'test',
    scenario: 'base',
    profile: 'reference-base',
    reference: true,
    users: 50,
    warmupSeconds: 120,
    steadySeconds: 600,
    startedAt: '2026-12-10T00:00:00Z',
    policy: loadPerformancePolicy(),
    metrics: {},
  })
  assert.equal(result.localMeasurementsComplete, false)
  assert.equal(result.referenceConformity, false)
  assert.equal(result.state, 'pendente de ambiente')
  for (const row of result.operations) {
    assert.equal(row.p50Ms, null)
    assert.equal(row.p95Ms, null)
    assert.equal(row.p99Ms, null)
    assert.equal(row.targetMet, false)
  }
})
test('BE-051: comparação3x exige massa/política/schema coerentes e verifica degradação e meta absoluta', () => {
  const policy = loadPerformancePolicy()
  const baseline = {
    format: 'vidaplena.performance.v1',
    scenario: 'base',
    policy,
    operations: Object.keys(operationTargets).map((operation) => ({
      operation,
      p95Ms: 100,
      count: 10,
      targetP95Ms: 200,
    })),
    dataset: {
      fingerprint: 'base',
      schema: 'same',
      counts: { patients: 5000, historical: 100000, future: 10000 },
    },
  }
  const load = {
    ...baseline,
    scenario: 'load-3x',
    operations: baseline.operations.map((row) => ({ ...row, p95Ms: 119 })),
  }
  const data = {
    ...load,
    scenario: 'data-3x',
    dataset: {
      ...load.dataset,
      fingerprint: 'data3x',
      counts: { patients: 15000, historical: 300000, future: 30000 },
    },
  }
  const good = compareGrowth(baseline, load, data)
  assert.ok(
    good.comparisons.every((row) => row.state === 'verificado localmente'),
  )
  assert.equal(good.referenceConformity, false)
  const nearLimit = {
    ...baseline,
    operations: baseline.operations.map((row) => ({
      ...row,
      p95Ms:
        policy[
          operationTargets[row.operation as keyof typeof operationTargets]
        ] * 0.95,
    })),
  }
  const overAbsolute = {
    ...load,
    operations: load.operations.map((row) => ({
      ...row,
      p95Ms:
        policy[
          operationTargets[row.operation as keyof typeof operationTargets]
        ] * 1.05,
    })),
  }
  const absolute = compareGrowth(nearLimit, overAbsolute, null).comparisons[0]
  assert.equal(absolute.state, 'falhou')
  assert.ok(
    absolute.operations.every(
      (row) =>
        row.withinDegradationLimit === true &&
        row.withinAbsoluteTarget === false,
    ),
  )

  const degraded = compareGrowth(
    baseline,
    {
      ...load,
      operations: load.operations.map((row) => ({ ...row, p95Ms: 125 })),
    },
    null,
  )
  assert.equal(degraded.comparisons[0].state, 'falhou')
  assert.equal(degraded.comparisons[1].state, 'pendente de ambiente')
  assert.equal(
    compareGrowth(
      baseline,
      { ...load, policy: { ...policy, 'perf.chart_p95_ms': 99999 } },
      null,
    ).comparisons[0].comparable,
    false,
  )
  assert.equal(
    compareGrowth(baseline, null, { ...data, dataset: baseline.dataset })
      .comparisons[1].comparable,
    false,
  )
})
test('BE-051: tempos Pino são separados do cliente e filtrados pela janela estável', () => {
  const lines = [
    JSON.stringify({
      event: 'http.request',
      time: 1,
      route: '/test',
      durationMs: 999,
    }),
    ...[10, 20, 30].map((durationMs) =>
      JSON.stringify({
        event: 'http.request',
        time: 10,
        route: '/test',
        durationMs,
      }),
    ),
    JSON.stringify({
      event: 'other',
      time: 10,
      route: '/test',
      durationMs: 5000,
    }),
    'incomplete',
  ].join('\n')
  assert.deepEqual(serverTimingSummary(lines, 5, 15), [
    { route: '/test', count: 3, p50Ms: 20, p95Ms: 30, p99Ms: 30 },
  ])
  assert.throws(() => loadPerformancePolicy({ PERF_BOOKING_P95_MS: 'NaN' }))
  assert.equal(
    loadPerformancePolicy({ PERF_BOOKING_P95_MS: '333' })[
      'perf.booking_p95_ms'
    ],
    333,
  )
})
