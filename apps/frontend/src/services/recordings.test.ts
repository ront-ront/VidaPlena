import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { mock, test } from 'node:test'
import { incomingSignal } from '../lib/video/protocol'
import { ApiError, apiClient } from './api-client'
import { recordings } from './recordings'

const appointmentId = randomUUID(),
  sessionId = randomUUID(),
  consentEventId = randomUUID()
const at = new Date().toISOString()
function state() {
  return {
    sessionId,
    term: { version: 'test', text: 'Termo fictício.' },
    status: 'accepted',
    recordingAllowed: true,
    consent: {
      eventId: consentEventId,
      kind: 'grant',
      termVersion: 'test',
      at,
    },
    serverNow: at,
    policy: {
      maxBytes: 1024,
      maxMinutes: 1,
      maxFiles: 2,
      heartbeatSeconds: 1,
      captureLeaseSeconds: 2,
      uploadGraceMinutes: 1,
      durationToleranceSeconds: 1,
      retrySeconds: 1,
    },
    control: { requestedAt: at, capture: null },
  }
}
function session() {
  apiClient.adoptSession({
    accessToken: 'test-only',
    expiresAt: new Date(Date.now() + 600000).toISOString(),
  })
}
function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

test('FE-034: cliente vincula resposta à sala e rejeita permissão inconsistente', async () => {
  session()
  for (const value of [
    { ...state(), sessionId: randomUUID() },
    { ...state(), status: 'revoked' },
    { ...state(), consent: null },
    {
      ...state(),
      control: {
        requestedAt: at,
        capture: {
          captureId: randomUUID(),
          consentEventId: randomUUID(),
          startedAt: at,
          expiresAt: at,
        },
      },
    },
  ]) {
    const fetch = mock.method(globalThis, 'fetch', async () => json(value))
    try {
      await assert.rejects(
        recordings.state(appointmentId, sessionId),
        (error) => error instanceof ApiError && error.status === 502,
      )
    } finally {
      fetch.mock.restore()
    }
  }
})

test('FE-034: upload preserva ordem multipart, WebM, hash real, bearer e AbortSignal', async () => {
  session()
  const blob = new Blob([new Uint8Array([0, 1, 2, 255, 0])], {
      type: 'video/webm;codecs=vp8,opus',
    }),
    controller = new AbortController()
  const fetch = mock.method(globalThis, 'fetch', async (url, init) => {
    assert.ok(String(url).endsWith(`/sessions/${sessionId}/recordings`))
    assert.equal(init?.signal, controller.signal)
    assert.equal(
      new Headers(init?.headers).get('Authorization'),
      'Bearer test-only',
    )
    assert.equal(init?.credentials, 'include')
    assert.ok(init?.body instanceof FormData)
    const entries = [...init.body.entries()]
    assert.deepEqual(
      entries.map(([key]) => key),
      ['data', 'file'],
    )
    const metadata = JSON.parse(String(entries[0][1]))
    assert.equal(metadata.consentEventId, consentEventId)
    assert.equal(
      metadata.sha256,
      createHash('sha256')
        .update(Buffer.from(await blob.arrayBuffer()))
        .digest('hex'),
    )
    const file = entries[1][1]
    assert.ok(file instanceof File)
    assert.equal(file.name, 'teleconsulta.webm')
    assert.equal(file.type, 'video/webm')
    assert.deepEqual(await file.arrayBuffer(), await blob.arrayBuffer())
    return json(
      { recordingId: randomUUID(), status: 'stopped', retentionUntil: at },
      201,
    )
  })
  try {
    await recordings.upload(
      appointmentId,
      sessionId,
      blob,
      { consentEventId, startedAt: at, stoppedAt: at },
      controller.signal,
    )
  } finally {
    fetch.mock.restore()
  }
})

test('FE-034: abort durante preparação impede enviar buffer revogado', async () => {
  session()
  const controller = new AbortController()
  controller.abort()
  const fetch = mock.method(globalThis, 'fetch', async () => {
    throw new Error('Não pode enviar.')
  })
  try {
    await assert.rejects(
      recordings.upload(
        appointmentId,
        sessionId,
        new Blob(['ficticio']),
        { consentEventId, startedAt: at, stoppedAt: at },
        controller.signal,
      ),
      (error) => error instanceof DOMException && error.name === 'AbortError',
    )
    assert.equal(fetch.mock.calls.length, 0)
  } finally {
    fetch.mock.restore()
  }
})

test('FE-034: evento servidor aceita estados coerentes, jamais transforma seq de peer em autorização', () => {
  const envelope = { sessionId, participantId: randomUUID(), seq: 0, at }
  for (const status of [
    'pending',
    'accepted',
    'refused',
    'revoked',
    'outdated',
  ]) {
    assert.ok(
      incomingSignal.safeParse({
        ...envelope,
        type: 'recording-consent',
        payload: { status, recordingAllowed: status === 'accepted' },
      }).success,
    )
  }
  assert.ok(
    !incomingSignal.safeParse({
      ...envelope,
      seq: 1,
      type: 'recording-consent',
      payload: { status: 'accepted', recordingAllowed: true },
    }).success,
  )
  assert.ok(
    !incomingSignal.safeParse({
      ...envelope,
      type: 'recording-consent',
      payload: { status: 'revoked', recordingAllowed: true },
    }).success,
  )
  assert.ok(
    incomingSignal.safeParse({
      ...envelope,
      type: 'recording-state',
      payload: { control: { requestedAt: at, capture: null } },
    }).success,
  )
  assert.ok(
    !incomingSignal.safeParse({
      ...envelope,
      seq: 1,
      type: 'recording-state',
      payload: { control: { requestedAt: at, capture: null } },
    }).success,
  )
})

test('FE-034: arquivo projetado com ID divergente não chega à leitura de bytes', async () => {
  session()
  const fetch = mock.method(globalThis, 'fetch', async () =>
    json({
      items: [
        {
          recordingId: randomUUID(),
          status: 'stopped',
          retentionUntil: at,
          startedAt: at,
          stoppedAt: at,
          durationMs: 1000,
          fileId: randomUUID(),
          file: {
            id: randomUUID(),
            contentType: 'video/webm',
            size: 5,
            sha256: 'a'.repeat(64),
          },
        },
      ],
    }),
  )
  try {
    await assert.rejects(
      recordings.list(appointmentId, sessionId),
      (error) => error instanceof ApiError && error.status === 502,
    )
  } finally {
    fetch.mock.restore()
  }
})
