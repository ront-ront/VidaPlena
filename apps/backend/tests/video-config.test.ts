import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ConfigurationError,
  loadConfig,
} from '../src/shared/config/environment'

const base = {
  APP_ENV: 'test',
  DATABASE_URL: 'postgresql://test:test@localhost/isolated_test',
  CORS_ORIGINS: 'http://localhost:3000',
  JWT_SECRET: 'x'.repeat(32),
  FILE_ENCRYPTION_KEY: Buffer.alloc(32, 3).toString('base64'),
}
test('BE-045: política de rede é validada por Zod e mantém mínimos RNF-008/025', () => {
  const config = loadConfig(base)
  assert.equal(config.video.enabled, true)
  assert.equal(config.video.minUploadMbps, 2)
  assert.equal(config.video.minDownloadMbps, 2)
  assert.equal(config.video.reconnectSeconds, 60)
  for (const change of [
    { VIDEO_MIN_UPLOAD_MBPS: '1' },
    { VIDEO_MIN_DOWNLOAD_MBPS: '1' },
    { VIDEO_RECONNECT_SECONDS: '59' },
    { VIDEO_ICE_URLS: 'invalid' },
    { VIDEO_ICE_URLS: '["https://example.test"]' },
    { VIDEO_ICE_URLS: '["turn:localhost:3478"]' },
    { VIDEO_SESSION_TTL_MINUTES: '240' },
    {
      VIDEO_SIGNAL_MAX_BYTES: '100000',
      VIDEO_SIGNAL_MAX_BUFFERED_BYTES: '65536',
    },
  ])
    assert.throws(() => loadConfig({ ...base, ...change }), ConfigurationError)
})
test('BE-045: ativar vídeo implantado exige TURN próprio e segredo; erro nunca revela segredo', () => {
  const deployed = {
    ...base,
    APP_ENV: 'production',
    ENVIRONMENT_ID: 'production-test',
    DATA_REGION_COUNTRY: 'BR',
    CORS_ORIGINS: 'https://clinic.example.test',
    SIGNATURE_PROVIDER: 'disabled',
    MALWARE_SCANNER: 'disabled',
    EMAIL_SENDER: 'disabled',
  }
  assert.equal(loadConfig(deployed).video.enabled, false)
  assert.throws(
    () => loadConfig({ ...deployed, VIDEO_ENABLED: 'true' }),
    ConfigurationError,
  )
  const secret = 'segredo-apenas-sintetico-de-teste-32'
  const config = loadConfig({
    ...deployed,
    VIDEO_ENABLED: 'true',
    VIDEO_ICE_URLS:
      '["stun:turn.clinic.example.test:3478","turns:turn.clinic.example.test:5349?transport=tcp"]',
    VIDEO_TURN_SECRET: secret,
    BACKUP_FILE_KEY: Buffer.alloc(32, 9).toString('base64'),
    RECORDING_SUPPRESSION_PATH: '/tmp/vp-config-test-suppression',
    BACKUP_FILE_REPO_PATH: '/tmp/vp-config-test-backups',
  })
  assert.equal(config.video.enabled, true)
  assert.equal(config.video.iceUrls.length, 2)
  try {
    loadConfig({ ...base, VIDEO_TURN_SECRET: 'segredo-curto-nao-expor' })
  } catch (error) {
    assert.ok(error instanceof ConfigurationError)
    assert.deepEqual(error.fields, ['VIDEO_TURN_SECRET'])
    assert.ok(!error.message.includes('segredo-curto-nao-expor'))
  }
})

test('FE-034/P-90: lease configurável exige ao menos dois heartbeats e rejeita valores inválidos', () => {
  assert.equal(loadConfig(base).recording.captureLeaseHeartbeats, 2)
  assert.equal(
    loadConfig({ ...base, RECORDING_CAPTURE_LEASE_HEARTBEATS: '3' }).recording
      .captureLeaseHeartbeats,
    3,
  )
  for (const value of ['0', '1', '7', '2.5', 'invalid']) {
    assert.throws(
      () => loadConfig({ ...base, RECORDING_CAPTURE_LEASE_HEARTBEATS: value }),
      ConfigurationError,
    )
  }
})
