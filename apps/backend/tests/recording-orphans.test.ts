import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import {
  access,
  mkdir,
  mkdtemp,
  rm,
  symlink,
  utimes,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { RecordingOrphanReconciler } from '../src/infrastructure/jobs/recording-orphan-reconciler'

test('BE-054: temporário antigo sem registro é removido; recente, registrado, symlink e clínico permanecem', async () => {
  const root = await mkdtemp(join(tmpdir(), 'vp-recording-orphans-'))
  try {
    const recording = join(root, 'recording'),
      attachment = join(root, 'attachment'),
      old = randomUUID(),
      fresh = randomUUID(),
      registered = randomUUID(),
      link = randomUUID(),
      clinical = randomUUID(),
      now = new Date(),
      stale = new Date(+now - 120 * 60000)
    await mkdir(recording)
    await mkdir(attachment)
    for (const name of [old, fresh, registered])
      await writeFile(join(recording, name), Buffer.alloc(64))
    for (const name of [old, registered])
      await utimes(join(recording, name), stale, stale)
    await writeFile(join(attachment, clinical), Buffer.alloc(64))
    await utimes(join(attachment, clinical), stale, stale)
    await symlink(join(attachment, clinical), join(recording, link))
    const reconciler = new RecordingOrphanReconciler(
      root,
      async (key) => key === registered,
      60,
      () => now,
    )
    assert.equal(await reconciler.runOnce(), 1)
    assert.equal(await reconciler.runOnce(), 0)
    await assert.rejects(access(join(recording, old)))
    for (const name of [fresh, registered, link])
      await access(join(recording, name))
    await access(join(attachment, clinical))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
