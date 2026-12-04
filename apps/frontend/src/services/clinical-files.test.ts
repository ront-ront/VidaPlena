import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mock, test } from 'node:test'
import { ApiError, apiClient } from './api-client'
import { clinicalFileBlob } from './clinical-files'

const bytes = '%PDF-1.7\nconteudo ficticio de teste'
const file = {
  id: '60000000-0000-4000-8000-000000000001',
  contentType: 'application/pdf',
  size: Buffer.byteLength(bytes),
  sha256: createHash('sha256').update(bytes).digest('hex'),
}
const link = {
  url: `/v1/file-download/${'a'.repeat(50)}`,
  expiresAt: new Date(Date.now() + 120000).toISOString(),
}
function session() {
  apiClient.adoptSession({
    accessToken: 'test-only',
    expiresAt: new Date(Date.now() + 600000).toISOString(),
  })
}
const rejected = (error: unknown) =>
  error instanceof ApiError && error.status === 502

test('arquivo clínico só entrega Blob com MIME/tamanho/hash vinculados e autenticação em cada leitura', async () => {
  session()
  const calls: string[] = []
  const fetch = mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push(String(url))
    assert.equal(
      new Headers(init?.headers).get('Authorization'),
      'Bearer test-only',
    )
    assert.equal(init?.cache, 'no-store')
    return String(url).endsWith('/download-link')
      ? new Response(JSON.stringify(link), {
          headers: { 'Content-Type': 'application/json' },
        })
      : new Response(bytes, { headers: { 'Content-Type': 'application/pdf' } })
  })
  try {
    assert.equal(await (await clinicalFileBlob(file)).text(), bytes)
    assert.equal(calls.length, 2)
    await clinicalFileBlob(file)
    assert.equal(calls.length, 4)
  } finally {
    fetch.mock.restore()
  }
})
test('link externo ou caminho inesperado é recusado antes de enviar credenciais a outro destino', async () => {
  for (const url of [
    'https://invalid.example/file',
    '/v1/file-download/invalid/../../me',
  ]) {
    session()
    let calls = 0
    const fetch = mock.method(globalThis, 'fetch', async () => {
      calls++
      return new Response(JSON.stringify({ ...link, url }), {
        headers: { 'Content-Type': 'application/json' },
      })
    })
    try {
      await assert.rejects(clinicalFileBlob(file), rejected)
      assert.equal(calls, 1)
    } finally {
      fetch.mock.restore()
    }
  }
})
test('MIME trocado, truncamento e bytes alterados não viram arquivo para visualização', async () => {
  for (const response of [
    { body: bytes, type: 'text/html' },
    { body: bytes.slice(0, -1), type: 'application/pdf' },
    { body: bytes.replace('teste', 'outro'), type: 'application/pdf' },
  ]) {
    session()
    const fetch = mock.method(globalThis, 'fetch', async (url) =>
      String(url).endsWith('/download-link')
        ? new Response(JSON.stringify(link), {
            headers: { 'Content-Type': 'application/json' },
          })
        : new Response(response.body, {
            headers: { 'Content-Type': response.type },
          }),
    )
    try {
      await assert.rejects(clinicalFileBlob(file), rejected)
    } finally {
      fetch.mock.restore()
    }
  }
})
test('recusa do link pessoal/expirado continua erro autorizado, sem Blob com mensagem de erro', async () => {
  session()
  const fetch = mock.method(globalThis, 'fetch', async (url) =>
    String(url).endsWith('/download-link')
      ? new Response(JSON.stringify(link), {
          headers: { 'Content-Type': 'application/json' },
        })
      : new Response(
          JSON.stringify({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }),
          { status: 404, headers: { 'Content-Type': 'application/json' } },
        ),
  )
  try {
    await assert.rejects(
      clinicalFileBlob(file),
      (error) => error instanceof ApiError && error.status === 404,
    )
  } finally {
    fetch.mock.restore()
  }
})
