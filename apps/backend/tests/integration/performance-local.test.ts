import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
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

test('BE-051 P-106: falha assíncrona de medição não é orçamento excedido e limpa os dados', async () => {
  const parent = await mkdtemp(
    join(tmpdir(), 'vidaplena-local-measurement-test-'),
  )
  const commands = await mkdtemp('/tmp/vidaplena-du-commands-')
  const report = join(parent, 'reports')
  try {
    await writeFile(
      join(commands, 'du'),
      '#!/bin/sh\ncount=0\nif [ -f "$0.count" ]; then read -r count < "$0.count"; fi\ncount=$((count + 1))\nprintf "%s\\n" "$count" > "$0.count"\nif [ "$count" -ge 3 ]; then exit 1; fi\nexec /usr/bin/du "$@"\n',
      { mode: 0o700 },
    )
    const result = spawnSync(
      process.execPath,
      ['--import', 'tsx', resolve('ops/performance/local-run.ts')],
      {
        env: {
          ...process.env,
          PATH: `${commands}:${process.env.PATH ?? ''}`,
          PERF_K6_BIN: '/bin/false',
          PERF_LOCAL_REPORT_DIR: report,
          PERF_LOCAL_SCENARIOS: 'base',
          PERF_LOCAL_TEST_FAILURE: 'none',
        },
        encoding: 'utf8',
        timeout: 120000,
      },
    )
    assert.equal(result.status, 1, result.stderr)
    const [cleanup] = JSON.parse(
      await readFile(join(report, 'cleanup.json'), 'utf8'),
    )
    assert.equal(cleanup.failure, 'STORAGE_MEASUREMENT_FAILED')
    assert.equal(
      cleanup.storageMeasurementFailure,
      'STORAGE_MEASUREMENT_FAILED',
    )
    assert.equal(cleanup.storageGuardTriggered, false)
    assert.equal(cleanup.cleanupVerified, true)
    assert.ok(cleanup.conservativePeakBytes < cleanup.budgetBytes)
  } finally {
    await rm(parent, { recursive: true, force: true })
    await rm(commands, { recursive: true, force: true })
  }
})
