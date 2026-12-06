import assert from 'node:assert/strict'
import { test } from 'node:test'
import { teleconsultConsentStatus } from '../src/domain/rules/teleconsult-consent'

test('RN-010: somente aceite da versão vigente e da mesma consulta autoriza vídeo', () => {
  assert.equal(teleconsultConsentStatus(null, 'v2', 2), 'pending')
  const event = {
    action: 'accept' as const,
    termVersion: 'v2',
    appointmentVersion: 2,
  }
  assert.equal(teleconsultConsentStatus(event, 'v2', 2), 'accepted')
  assert.equal(teleconsultConsentStatus(event, 'v3', 2), 'outdated')
  assert.equal(teleconsultConsentStatus(event, 'v2', 3), 'outdated')
  assert.equal(
    teleconsultConsentStatus({ ...event, action: 'refuse' }, 'v3', 3),
    'refused',
  )
  assert.equal(
    teleconsultConsentStatus({ ...event, action: 'revoke' }, 'v3', 3),
    'revoked',
  )
})
