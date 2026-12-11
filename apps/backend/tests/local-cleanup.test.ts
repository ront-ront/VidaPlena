import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { localContainerAbsent } from '../ops/performance/local-cleanup'

test('BE-051 P-106: Docker indisponível ou container presente não comprovam limpeza', async () => {
  const directory = await mkdtemp(
    join(tmpdir(), 'vidaplena-docker-probe-test-'),
  )
  const previousPath = process.env.PATH
  const name = 'vidaplena-perf5gb-23ecb062-5dda-4eaf-8b02-cf615c49dbbf'
  try {
    process.env.PATH = `${directory}:${previousPath ?? ''}`
    const binary = join(directory, 'docker')
    await writeFile(binary, '#!/bin/sh\nexit 1\n', { mode: 0o700 })
    assert.equal(localContainerAbsent(name), false)
    await writeFile(binary, '#!/bin/sh\nexit 0\n')
    assert.equal(localContainerAbsent(name), true)
    await writeFile(binary, '#!/bin/sh\nprintf "still-present\\n"\n')
    assert.equal(localContainerAbsent(name), false)
    assert.equal(localContainerAbsent('vp-postgres'), false)
  } finally {
    if (previousPath === undefined) delete process.env.PATH
    else process.env.PATH = previousPath
    await rm(directory, { recursive: true, force: true })
  }
})
