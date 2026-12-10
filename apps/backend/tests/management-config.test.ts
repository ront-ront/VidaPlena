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
test('BE-048: parâmetros provisórios são validados por Zod e configuráveis', () => {
  assert.equal(loadConfig(base).managementIndicators.minimum, 5)
  assert.equal(loadConfig(base).managementIndicators.enabled, true)
  assert.equal(
    loadConfig({ ...base, REPORT_AGGREGATION_MIN_SUBJECTS: '9' })
      .managementIndicators.minimum,
    9,
  )
  for (const change of [
    { REPORT_AGGREGATION_MIN_SUBJECTS: '1' },
    { REPORT_AGGREGATION_MIN_SUBJECTS: '1.5' },
    { REPORT_AGGREGATION_MIN_SUBJECTS: 'NaN' },
    { REPORT_MAX_WINDOW_DAYS: '0' },
    { REPORT_MAX_WINDOW_DAYS: '367' },
    { MANAGEMENT_INDICATORS_ENABLED: 'invalid' },
  ])
    assert.throws(() => loadConfig({ ...base, ...change }), ConfigurationError)
})
test('BE-048: P-14 bloqueia indicador em staging/production mesmo com mínimo configurado', () => {
  for (const APP_ENV of ['staging', 'production']) {
    const deployed = {
      ...base,
      APP_ENV,
      ENVIRONMENT_ID: `${APP_ENV}-test`,
      DATA_REGION_COUNTRY: 'BR',
      CORS_ORIGINS: 'https://clinic.example.test',
      SIGNATURE_PROVIDER: 'disabled',
      MALWARE_SCANNER: 'disabled',
      EMAIL_SENDER: 'disabled',
    }
    assert.equal(loadConfig(deployed).managementIndicators.enabled, false)
    assert.throws(
      () =>
        loadConfig({
          ...deployed,
          MANAGEMENT_INDICATORS_ENABLED: 'true',
          REPORT_AGGREGATION_MIN_SUBJECTS: '5',
        }),
      ConfigurationError,
    )
  }
})

test('BE-049: parâmetros do worker/stream e isolamento do storage são validados por Zod', () => {
  const config = loadConfig({
    ...base,
    FILE_STORAGE_PATH: '/tmp/clinical-files',
    REPORT_SYNC_MAX_ROWS: '3',
    REPORT_PREVIEW_MAX_ROWS: '2',
  })
  assert.equal(config.reports.syncMaxRows, 3)
  assert.equal(config.reports.previewMaxRows, 2)
  assert.equal(config.reports.storagePath, '/tmp/clinical-files.reports')
  for (const change of [
    { REPORT_SYNC_MAX_ROWS: '0' },
    { REPORT_SYNC_TIMEOUT_SECONDS: 'NaN' },
    { REPORT_FETCH_BATCH_ROWS: '0' },
    {
      REPORT_WORKER_LEASE_SECONDS: '120',
      REPORT_GENERATION_TIMEOUT_SECONDS: '120',
    },
    { REPORT_FILE_STORAGE_PATH: '/tmp/clinical-files/exports' },
    { REPORT_FILE_STORAGE_PATH: '/tmp' },
    { REPORT_CONNECTION_LIMIT: '11' },
  ])
    assert.throws(
      () =>
        loadConfig({
          ...base,
          FILE_STORAGE_PATH: '/tmp/clinical-files',
          ...change,
        }),
      ConfigurationError,
    )
  for (const APP_ENV of ['staging', 'production']) {
    const deployed = {
      ...base,
      APP_ENV,
      ENVIRONMENT_ID: `${APP_ENV}-test`,
      DATA_REGION_COUNTRY: 'BR',
      CORS_ORIGINS: 'https://clinic.example.test',
      SIGNATURE_PROVIDER: 'disabled',
      MALWARE_SCANNER: 'disabled',
      EMAIL_SENDER: 'disabled',
    }
    assert.equal(loadConfig(deployed).reports.enabled, false)
    assert.throws(
      () => loadConfig({ ...deployed, MANAGEMENT_REPORTS_ENABLED: 'true' }),
      ConfigurationError,
    )
  }
})

test('BE-050: paginação/cursor da auditoria têm limites de configuração', () => {
  assert.equal(loadConfig(base).auditQueries.pageSize, 50)
  assert.equal(
    loadConfig({ ...base, AUDIT_PAGE_SIZE: '3', AUDIT_CURSOR_TTL_MINUTES: '2' })
      .auditQueries.cursorTtlMinutes,
    2,
  )
  for (const change of [
    { AUDIT_PAGE_SIZE: '0' },
    { AUDIT_PAGE_SIZE: '101' },
    { AUDIT_CURSOR_TTL_MINUTES: '0' },
    { AUDIT_CURSOR_TTL_MINUTES: 'NaN' },
  ])
    assert.throws(() => loadConfig({ ...base, ...change }), ConfigurationError)
})
