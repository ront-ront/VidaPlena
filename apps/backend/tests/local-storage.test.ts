import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  directoryBytes,
  postgresTmpfsUsage,
} from '../ops/performance/local-storage'

const header = 'Filesystem 1024-blocks Used Available Capacity Mounted on'
const sample = `${header}\ntmpfs 1048576 65536 983040 7% /var/lib/postgresql/data\ntmpfs 64 4 60 7% /run/postgresql\ntmpfs 16384 0 16384 0% /tmp\ntmpfs 65536 0 65536 0% /dev/shm`
test('BE-051 P-106: df contabiliza os quatro tmpfs; amostra incompleta não vira zero', () => {
  assert.deepEqual(postgresTmpfsUsage(sample), {
    usedBytes: 67112960,
    capacityBytes: 1157693440,
  })
  assert.deepEqual(
    postgresTmpfsUsage(
      sample.replace('/run/postgresql', '/var/run/postgresql'),
    ),
    postgresTmpfsUsage(sample),
  )
  assert.throws(() =>
    postgresTmpfsUsage(sample.split('\n').slice(0, -1).join('\n')),
  )
  assert.throws(() => postgresTmpfsUsage(sample.replace('65536', 'unknown')))
  assert.throws(() =>
    postgresTmpfsUsage(`${sample}\ntmpfs 64 0 64 0% /run/postgresql`),
  )
})
test('BE-051 P-106: du repete falha transitória e recusa ausência persistente de medição', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'vidaplena-du-probe-test-'))
  const previousPath = process.env.PATH
  try {
    const binary = join(directory, 'du')
    process.env.PATH = `${directory}:${previousPath ?? ''}`
    await writeFile(
      binary,
      '#!/bin/sh\nif [ ! -f "$0.once" ]; then : > "$0.once"; exit 1; fi\nprintf "8192\\tfixture\\n"\n',
      { mode: 0o700 },
    )
    assert.equal(await directoryBytes('/fixture'), 8192)
    await writeFile(binary, '#!/bin/sh\nexit 1\n')
    await assert.rejects(
      directoryBytes('/fixture'),
      /STORAGE_MEASUREMENT_FAILED/,
    )
    await writeFile(binary, '#!/bin/sh\nexit 0\n')
    await assert.rejects(
      directoryBytes('/fixture'),
      /STORAGE_MEASUREMENT_FAILED/,
    )
  } finally {
    if (previousPath === undefined) delete process.env.PATH
    else process.env.PATH = previousPath
    await rm(directory, { recursive: true, force: true })
  }
})
