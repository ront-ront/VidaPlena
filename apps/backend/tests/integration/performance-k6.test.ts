import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { makePerformancePlan } from '../../ops/performance/plan'
import { runPerformance } from '../../ops/performance/run'
import { fixtureEnvironment } from '../../ops/performance/runtime'
import { generatePerformanceFixture } from '../../ops/performance/seed'
import { loadConfig } from '../../src/shared/config/environment'
import { createM1Database } from '../support/m1-database'

test('BE-051: k6 real executa todas as operações no servidor isolado e gera relatório sanitizado', {
  skip: !process.env.PERF_K6_BIN,
}, async () => {
  const f = await createM1Database()
  try {
    const root = join(dirname(f.config.fileStoragePath), 'performance')
    const environment = fixtureEnvironment(f.config.databaseUrl, root),
      config = loadConfig(environment)
    const baseDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    const plan = makePerformancePlan({ profile: 'smoke', baseDate })
    await generatePerformanceFixture(f.db, config, root, plan)
    await writeFile(
      join(root, 'private-config.json'),
      JSON.stringify(environment),
      { flag: 'wx', mode: 0o600 },
    )
    const { result } = await runPerformance({
      PERF_OUTPUT_DIR: root,
      PERF_K6_BIN: process.env.PERF_K6_BIN,
      PERF_SCENARIO: 'smoke',
      PERF_SMOKE_SECONDS: '10',
    })
    assert.ok(
      [0, 99].includes(result.k6ExitCode ?? -1),
      'Somente sucesso ou metas não atingidas; erro de script não é evidência válida.',
    )
    assert.equal(result.referenceConformity, false)
    assert.equal(result.state, 'parcial')
    assert.equal(result.localMeasurementsComplete, true)
    assert.equal(result.operations.length, 7)
    for (const operation of result.operations) {
      assert.ok(operation.count > 0, operation.operation)
      assert.ok(
        operation.p50Ms !== null &&
          operation.p95Ms !== null &&
          operation.p99Ms !== null,
      )
      assert.ok(operation.targetKey.startsWith('perf.'))
    }
    assert.equal(result.errorRatePercent, 0)
    assert.ok(
      result.serverTimings.length > 0,
      'Pino mede tempos dentro do servidor, separados do HTTP do cliente.',
    )
    assert.ok(result.resources.length > 0)
    assert.equal(result.lcp.valueMs, null)
    const serialized = JSON.stringify(result)
    for (const forbidden of [
      environment.JWT_SECRET,
      environment.FILE_ENCRYPTION_KEY,
      f.config.databaseUrl,
      'Bearer ',
      'refreshTokenHash',
      'Queixa sintética',
    ])
      assert.ok(
        !serialized.includes(forbidden),
        'Relatório não contém credenciais/connstring/conteúdo clínico.',
      )
    assert.equal(await f.db.session.count({ where: { revokedAt: null } }), 0)
    if (process.env.PERF_REPORT_OUTPUT)
      await writeFile(
        process.env.PERF_REPORT_OUTPUT,
        JSON.stringify(result, null, 2),
        { flag: 'wx', mode: 0o600 },
      )
  } finally {
    await f.close()
  }
})
