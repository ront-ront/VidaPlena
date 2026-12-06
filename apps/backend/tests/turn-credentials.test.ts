import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { CoturnCredentials } from '../src/infrastructure/video/turn-credentials'

test('BE-045: TURN REST usa credencial temporária HMAC e não revela segredo', () => {
  const secret = 'segredo-ficticio-exclusivo-para-teste',
    expiry = new Date('2027-01-01T12:00:00Z')
  const result = new CoturnCredentials(
    ['stun:localhost:3478', 'turn:localhost:3478?transport=udp'],
    secret,
  ).issue('participant', expiry)
  assert.deepEqual(result[0], { urls: ['stun:localhost:3478'] })
  const username = `${Math.floor(+expiry / 1000)}:participant`
  assert.equal(result[1].username, username)
  assert.equal(
    result[1].credential,
    createHmac('sha1', secret).update(username).digest('base64'),
  )
  assert.ok(!JSON.stringify(result).includes(secret))
  const later = new CoturnCredentials(['turn:localhost:3478'], secret).issue(
    'participant',
    new Date(+expiry + 1000),
  )
  assert.notEqual(later[0].credential, result[1].credential)
  assert.deepEqual(
    new CoturnCredentials([], null).issue('participant', expiry),
    [],
  )
})
