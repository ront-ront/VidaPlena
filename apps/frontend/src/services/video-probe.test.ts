import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiClient } from './api-client'

test('FE-030: probe preserva Blob octet-stream, bearer/cookies/signal e resposta binária', async () => {
  const controller = new AbortController(),
    body = new Blob([new ArrayBuffer(16)], { type: 'application/octet-stream' })
  const client = new ApiClient('https://example.test', async (_url, init) => {
    const headers = new Headers(init?.headers)
    assert.equal(headers.get('Content-Type'), 'application/octet-stream')
    assert.equal(headers.get('Authorization'), 'Bearer test-only')
    assert.equal(init?.credentials, 'include')
    assert.equal(init?.cache, 'no-store')
    assert.equal(init?.signal, controller.signal)
    assert.equal(init?.body, body)
    return new Response(body, {
      headers: { 'Content-Type': 'application/octet-stream' },
    })
  })
  client.adoptSession({
    accessToken: 'test-only',
    expiresAt: new Date(Date.now() + 600000).toISOString(),
  })
  const result = await client.request<Blob>(
    '/v1/teleconsultations/network-probe',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body,
      signal: controller.signal,
    },
    { responseType: 'blob' },
  )
  assert.equal(result.type, 'application/octet-stream')
  assert.equal(result.size, body.size)
  assert.deepEqual(
    new Uint8Array(await result.arrayBuffer()),
    new Uint8Array(16),
  )
})
