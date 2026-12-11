import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

test('BE-051 P-106: falha após criar PostgreSQL remove somente recursos próprios e conserva relatório', async () => {
  const parent = await mkdtemp(join(tmpdir(), 'vidaplena-local-cleanup-test-'))
  let report = join(parent, 'reports')
  try {
    for (const point of ['before-seed', 'after-seed']) {
      report = join(parent, point)
      const result = spawnSync(
        process.execPath,
        ['--import', 'tsx', resolve('ops/performance/local-run.ts')],
        {
          env: {
            ...process.env,
            PERF_K6_BIN: '/bin/false',
            PERF_LOCAL_REPORT_DIR: report,
            PERF_LOCAL_SCENARIOS: 'base',
            PERF_LOCAL_TEST_FAILURE: point,
          },
          encoding: 'utf8',
          timeout: 600000,
        },
      )
      assert.equal(result.status, 1, result.stderr)
      const [cleanup] = JSON.parse(
        await readFile(join(report, 'cleanup.json'), 'utf8'),
      )
      assert.equal(cleanup.failure, 'CONTROLLED_FAILURE')
      assert.equal(cleanup.cleanupVerified, true)
      assert.equal(cleanup.rootGone, true)
      assert.equal(cleanup.containerGone, true)
      assert.ok(cleanup.conservativePeakBytes < cleanup.budgetBytes)
      assert.equal(cleanup.referenceConformity, false)
      // A path that already exists is refused, never adopted or removed.
      const rejected = spawnSync(
        process.execPath,
        ['--import', 'tsx', resolve('ops/performance/local-run.ts')],
        {
          env: {
            ...process.env,
            PERF_K6_BIN: '/bin/false',
            PERF_LOCAL_REPORT_DIR: report,
          },
          encoding: 'utf8',
          timeout: 10000,
        },
      )
      assert.equal(rejected.status, 1)
      assert.deepEqual(
        JSON.parse(await readFile(join(report, 'cleanup.json'), 'utf8')),
        [cleanup],
      )
    }
  } finally {
    await rm(parent, { recursive: true, force: true })
  }
})
