import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import {
  access,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  initializeSuppression,
  purgeSuppressedRecordingObjects,
  restoreFiles,
  revokeFromRestores,
  snapshotFiles,
  suppressedStorageKeys,
} from '../ops/backup/file-snapshots'
import {
  ConfigurationError,
  loadConfig,
} from '../src/shared/config/environment'

test('BE-054: snapshots novos omitem gravação suprimida; rotação preserva manifestos e arquivos clínicos', async () => {
  const root = await mkdtemp(join(tmpdir(), 'vp-recording-rotation-')),
    source = join(root, 'source'),
    repo = join(root, 'repo'),
    key = randomBytes(32),
    audio = randomUUID(),
    clinical = randomUUID()
  try {
    await mkdir(join(source, 'recording'), { recursive: true })
    await mkdir(join(source, 'attachment'), { recursive: true })
    await writeFile(join(source, 'recording', audio), Buffer.alloc(64, 1))
    await writeFile(join(source, 'attachment', clinical), Buffer.alloc(64, 2))
    const before = await snapshotFiles(source, repo, key, 'full')
    await revokeFromRestores(repo, key, 'recording', audio)
    assert.equal(
      (await snapshotFiles(source, repo, key, 'incremental')).count,
      1,
    )
    assert.equal(await purgeSuppressedRecordingObjects(repo, key, [audio]), 1)
    assert.equal(await purgeSuppressedRecordingObjects(repo, key, [audio]), 0)
    assert.equal((await readdir(join(repo, 'snapshots'))).length, 2)
    const restored = await restoreFiles(
      repo,
      join(root, 'restored'),
      key,
      before.id,
    )
    assert.equal(restored.suppressed, 1)
    assert.equal(restored.restored, 1)
    await access(join(root, 'restored', 'attachment', clinical))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
test('BE-054: blob compartilhado com dado clínico não revogado bloqueia rotação sem excluir dados', async () => {
  const root = await mkdtemp(join(tmpdir(), 'vp-recording-shared-')),
    source = join(root, 'source'),
    repo = join(root, 'repo'),
    key = randomBytes(32),
    audio = randomUUID(),
    clinical = randomUUID()
  try {
    for (const category of ['recording', 'attachment'])
      await mkdir(join(source, category), { recursive: true })
    const bytes = randomBytes(64)
    await writeFile(join(source, 'recording', audio), bytes)
    await writeFile(join(source, 'attachment', clinical), bytes)
    const snap = await snapshotFiles(source, repo, key, 'full')
    await revokeFromRestores(repo, key, 'recording', audio)
    await assert.rejects(purgeSuppressedRecordingObjects(repo, key, [audio]))
    assert.equal((await readdir(join(repo, 'objects'))).length, 1)
    assert.equal(
      (await restoreFiles(repo, join(root, 'restored'), key, snap.id)).restored,
      1,
    )
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
test('BE-054: ledger ausente/adulterado falha fechado; chave, diretórios e produção passam por Zod', async () => {
  const root = await mkdtemp(join(tmpdir(), 'vp-recording-ledger-')),
    key = randomBytes(32)
  try {
    await assert.rejects(suppressedStorageKeys(root, key))
    await initializeSuppression(root, key)
    assert.equal((await suppressedStorageKeys(root, key)).size, 0)
    await writeFile(join(root, 'revoked-ledger.enc'), Buffer.alloc(80))
    await assert.rejects(suppressedStorageKeys(root, key))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
  const base = {
    APP_ENV: 'test',
    DATABASE_URL: 'postgresql://x:x@localhost/isolated_test',
    CORS_ORIGINS: 'http://localhost:3000',
    JWT_SECRET: 'x'.repeat(32),
    FILE_ENCRYPTION_KEY: Buffer.alloc(32, 2).toString('base64'),
  }
  const config = loadConfig(base)
  assert.equal(config.recordingPurge.deleteDays, 7)
  assert.equal(config.recordingPurge.backupDays, 30)
  assert.ok(!config.recordingPurge.key.equals(config.encryptionKey))
  for (const change of [
    { BACKUP_FILE_KEY: base.FILE_ENCRYPTION_KEY },
    { RECORDING_SUPPRESSION_PATH: 'var/files/suppression' },
    { BACKUP_FILE_REPO_PATH: 'var/files' },
    { RECORDING_DELETE_AFTER_REVOCATION_DAYS: '0' },
  ])
    assert.throws(() => loadConfig({ ...base, ...change }), ConfigurationError)
  assert.throws(
    () =>
      loadConfig({
        ...base,
        APP_ENV: 'production',
        ENVIRONMENT_ID: 'production-test',
        DATA_REGION_COUNTRY: 'BR',
        CORS_ORIGINS: 'https://test.example',
        SIGNATURE_PROVIDER: 'disabled',
        MALWARE_SCANNER: 'disabled',
        EMAIL_SENDER: 'disabled',
        RECORDING_PURGE_ENABLED: 'true',
      }),
    ConfigurationError,
  )
})
