import { createHash } from 'node:crypto'
import { expect, type Page } from '@playwright/test'
import { videoId } from './teleconsultation-api'
import type { setupVideoWire } from './video-wire'

export async function observeRecording(page: Page) {
  await page.addInitScript(() => {
    type Probe = {
      recorders: MediaRecorder[]
      outputs: MediaStreamTrack[]
      uploads: Array<{ metadata: Record<string, string>; bytes: number[] }>
    }
    const root = window as typeof window & { __vpRecording: Probe }
    root.__vpRecording = { recorders: [], outputs: [], uploads: [] }
    const Native = window.MediaRecorder
    if (Native) {
      window.MediaRecorder = class extends Native {
        constructor(stream: MediaStream, options?: MediaRecorderOptions) {
          super(stream, options)
          root.__vpRecording.recorders.push(this)
          root.__vpRecording.outputs.push(...stream.getTracks())
        }
      }
    }
    const original = window.fetch.bind(window)
    window.fetch = async (input, init) => {
      if (
        String(input).endsWith('/recordings') &&
        init?.body instanceof FormData
      ) {
        const file = init.body.get('file')
        if (file instanceof Blob)
          root.__vpRecording.uploads.push({
            metadata: JSON.parse(String(init.body.get('data'))),
            bytes: [...new Uint8Array(await file.arrayBuffer())],
          })
      }
      return original(input, init)
    }
  })
}
export async function setupRecordingApi(
  page: Page,
  wire: Awaited<ReturnType<typeof setupVideoWire>>,
  options: { accepted?: boolean; policy?: Record<string, number> } = {},
) {
  const policy = {
    maxBytes: 5 * 1024 * 1024,
    maxMinutes: 1,
    maxFiles: 3,
    heartbeatSeconds: 10,
    captureLeaseSeconds: 20,
    uploadGraceMinutes: 10,
    durationToleranceSeconds: 2,
    retrySeconds: 1,
    ...options.policy,
  }
  const state = {
    status: options.accepted ? 'accepted' : 'pending',
    requestedAt: null as string | null,
    grantId: videoId(800),
    capture: null as null | {
      captureId: string
      consentEventId: string
      startedAt: string
      expiresAt: string
    },
    requests: [] as Record<string, unknown>[],
    consents: [] as unknown[],
    uploads: [] as Array<{ metadata: Record<string, string>; bytes: Buffer }>,
    items: [] as Array<Record<string, unknown>>,
    revokeFailures: 0,
    revokes: 0,
    denyReads: 0,
    denyRenew: false,
    uploadFailure: false,
    storeBeforeFailure: false,
    holdUpload: false,
    releaseUpload: null as null | (() => void),
    links: 0,
  }
  const event = (type: string, payload: unknown) =>
    wire.sockets.at(-1)?.send(
      JSON.stringify({
        type,
        payload,
        sessionId: videoId(40),
        participantId: videoId(wire.ownRole === 'professional' ? 31 : 30),
        seq: 0,
        at: new Date().toISOString(),
      }),
    )
  const revoke = () => {
    state.status = 'revoked'
    state.capture = null
    state.items = []
    event('recording-consent', { recordingAllowed: false, status: 'revoked' })
  }
  const headers = {
    'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers':
      'authorization,content-type,x-request-id,x-csrf-token',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  }
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname
    if (
      !/(recording-consent|recording-control|recordings(?:\/revoke)?|download-link|file-download\/[^/]+)$/.test(
        path,
      )
    )
      return route.fallback()
    if (request.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    expect(request.headers().authorization).toBe('Bearer test-only')
    const json = (value: unknown, status = 200) =>
      route.fulfill({ status, headers, json: value })
    const control = () => ({
      requestedAt: state.requestedAt,
      capture: state.capture,
    })
    if (path.endsWith('/recording-consent')) {
      if (state.denyReads)
        return json({ error: { code: 'FORBIDDEN' } }, state.denyReads)
      if (request.method() === 'POST') {
        const input = request.postDataJSON()
        state.consents.push(input)
        state.status = input.accepted ? 'accepted' : 'refused'
        state.capture = null
        event('recording-consent', {
          recordingAllowed: input.accepted,
          status: state.status,
        })
        return json(
          {
            eventId: state.grantId,
            status: state.status,
            at: new Date().toISOString(),
          },
          201,
        )
      }
      return json({
        sessionId: videoId(40),
        term: {
          version: 'recording-1',
          text: 'Termo fictício de gravação. Material auxiliar; consentimento pode ser revogado.',
        },
        status: state.status,
        recordingAllowed: state.status === 'accepted',
        consent:
          state.status === 'pending'
            ? null
            : {
                eventId: state.grantId,
                kind:
                  state.status === 'accepted'
                    ? 'grant'
                    : state.status === 'revoked'
                      ? 'revoke'
                      : 'reject',
                termVersion: 'recording-1',
                at: new Date().toISOString(),
              },
        serverNow: new Date().toISOString(),
        policy,
        control: control(),
      })
    }
    if (path.endsWith('/recording-control')) {
      const input = request.postDataJSON()
      state.requests.push(input)
      if (input.action === 'request')
        state.requestedAt = new Date().toISOString()
      else if (input.action === 'stop') state.capture = null
      else {
        if (
          state.status !== 'accepted' ||
          (input.action === 'renew' && state.denyRenew)
        )
          return json({ error: { code: 'FORBIDDEN' } }, 403)
        state.capture = {
          captureId: input.captureId,
          consentEventId: input.consentEventId,
          startedAt: state.capture?.startedAt ?? new Date().toISOString(),
          expiresAt: new Date(
            Date.now() + policy.captureLeaseSeconds * 1000,
          ).toISOString(),
        }
      }
      if (input.action !== 'renew')
        event('recording-state', { control: control() })
      return json({ serverNow: new Date().toISOString(), control: control() })
    }
    if (path.endsWith('/recordings/revoke')) {
      state.revokes++
      if (state.revokeFailures-- > 0)
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      revoke()
      return json({
        status: 'revoked',
        revokedAt: new Date().toISOString(),
        deletionJobId: videoId(899),
      })
    }
    if (path.endsWith('/recordings')) {
      if (request.method() === 'GET') return json({ items: state.items })
      const captured = await page.evaluate(() =>
        (
          window as typeof window & {
            __vpRecording: {
              uploads: Array<{
                metadata: Record<string, string>
                bytes: number[]
              }>
            }
          }
        ).__vpRecording.uploads.at(-1),
      )
      if (!captured) return json({ error: { code: 'UNPROCESSABLE_FILE' } }, 422)
      const bytes = Buffer.from(captured.bytes),
        metadata = captured.metadata
      expect(createHash('sha256').update(bytes).digest('hex')).toBe(
        metadata.sha256,
      )
      state.uploads.push({ metadata, bytes })
      if (state.holdUpload)
        await new Promise<void>((resolve) => {
          state.releaseUpload = resolve
        })
      if (state.status !== 'accepted')
        return json({ error: { code: 'FORBIDDEN' } }, 403)
      const receipt = {
        recordingId: videoId(810 + state.uploads.length),
        status: 'stopped',
        retentionUntil: new Date(Date.now() + 86400000).toISOString(),
      }
      if (!state.uploadFailure || state.storeBeforeFailure)
        state.items.push({
          ...receipt,
          startedAt: metadata.startedAt,
          stoppedAt: metadata.stoppedAt,
          durationMs:
            Date.parse(metadata.stoppedAt) - Date.parse(metadata.startedAt),
          fileId: videoId(820),
          file: {
            id: videoId(820),
            contentType: 'video/webm',
            size: bytes.length,
            sha256: metadata.sha256,
          },
        })
      if (state.uploadFailure)
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      return json(receipt, 201)
    }
    if (path.endsWith('/download-link')) {
      state.links++
      return json({
        url: `/v1/file-download/${'t'.repeat(48)}${state.links}`,
        expiresAt: new Date(Date.now() + 120000).toISOString(),
      })
    }
    return route.fulfill({
      headers: { ...headers, 'Content-Type': 'video/webm' },
      body: state.uploads[0]?.bytes ?? Buffer.alloc(0),
    })
  })
  return { state, policy, event, revoke }
}
