import { expect, type Page } from '@playwright/test'
export const videoId = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export const videoPolicy = {
  ticketTtlSeconds: 60,
  sessionTtlMinutes: 120,
  pretestMaxAgeSeconds: 600,
  minUploadMbps: 2,
  minDownloadMbps: 2,
  reconnectSeconds: 60,
  heartbeatSeconds: 10,
  signalMaxBytes: 65536,
  signalMessagesPerSecond: 30,
  signalMaxBufferedBytes: 262144,
  probeBytes: 65536,
}
export async function mockDevices(
  page: Page,
  mode: 'allowed' | 'denied' | 'pending' = 'allowed',
) {
  await page.addInitScript(
    ({ mode }) => {
      const stats = { requested: 0, stopped: 0 }
      const exposed = window as typeof window & {
        __vpDevices: typeof stats
        __vpTracks: MediaStreamTrack[]
        __vpAllowDevices?: () => void
      }
      exposed.__vpDevices = stats
      exposed.__vpTracks = []
      // WebKit replaces the MediaDevices wrapper after document initialization.
      Object.defineProperty(
        Object.getPrototypeOf(navigator.mediaDevices),
        'getUserMedia',
        {
          value: async () => {
            stats.requested++
            if (mode === 'denied')
              throw new DOMException('permission denied', 'NotAllowedError')
            const canvas = document.createElement('canvas')
            canvas.width = 1280
            canvas.height = 720
            canvas.getContext('2d')?.fillRect(0, 0, 1280, 720)
            const context = new AudioContext(),
              destination = context.createMediaStreamDestination(),
              oscillator = context.createOscillator()
            oscillator.connect(destination)
            oscillator.start()
            const stream = new MediaStream([
              ...canvas.captureStream(10).getVideoTracks(),
              ...destination.stream.getAudioTracks(),
            ])
            // Retain native wrappers: WebKit may otherwise collect JS overrides.
            const tracks = stream.getTracks()
            exposed.__vpTracks.push(...tracks)
            let stopped = 0
            for (const track of tracks) {
              const stop = track.stop.bind(track)
              track.stop = () => {
                if (track.readyState !== 'ended') {
                  stats.stopped++
                  stopped++
                  if (stopped === stream.getTracks().length) {
                    oscillator.stop()
                    void context.close()
                  }
                }
                stop()
              }
            }
            if (mode === 'pending')
              await new Promise<void>((resolve) => {
                exposed.__vpAllowDevices = resolve
              })
            return stream
          },
          configurable: true,
        },
      )
    },
    { mode },
  )
}
export async function setupTeleconsultation(
  page: Page,
  options: {
    role?: string
    roles?: string[]
    clinicalPatientId?: string
    status?: string
    forbidden?: boolean
    authenticate?: boolean
    policy?: Partial<typeof videoPolicy>
  } = {},
) {
  const state = {
    status: options.status ?? 'pending',
    version: 'remote-1',
    delayMs: 0,
    conflict: false,
    forbidden: options.forbidden ?? false,
    termError: false,
    reads: 0,
    videoStatus: 'waiting' as 'waiting' | 'active' | 'reconnecting' | 'ended',
    sessionDenied: 0,
    preflightDenied: 0,
    malformedClinicalContext: false,
    sessionReadsDenied: 0,
    creates: [] as Record<string, unknown>[],
    ends: [] as unknown[],
    probeGets: 0,
    probePosts: 0,
    preflights: [] as string[],
    consents: [] as { termVersion: string; accepted: boolean }[],
  }
  const policy = { ...videoPolicy, ...options.policy }
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname,
      headers = {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers':
          'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    if (path === '/v1/auth/refresh')
      return json({
        accessToken: 'test-only',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      })
    if (path === '/v1/me')
      return json({
        id: videoId(1),
        patientId: videoId(3),
        roles: options.roles ?? [options.role ?? 'patient'],
        permissions: [],
        profile: {
          fullName: 'Pessoa Fictícia',
          email: 'pessoa@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (!path.startsWith('/v1/teleconsultations/')) return route.fallback()
    if (path.endsWith('/device-check') || path.endsWith('/preflight')) {
      if (state.preflightDenied)
        return json({ error: { code: 'FORBIDDEN' } }, state.preflightDenied)
      state.preflights.push(path)
      return json({
        appointmentId: videoId(8),
        role: options.role === 'professional' ? 'professional' : 'patient',
        policy,
      })
    }
    if (path.endsWith('/network-probe')) {
      expect(req.headers().authorization).toBe('Bearer test-only')
      if (req.method() === 'GET') {
        state.probeGets++
        if (state.delayMs)
          await new Promise((resolve) => setTimeout(resolve, state.delayMs))
        return route.fulfill({
          headers,
          contentType: 'application/octet-stream',
          body: Buffer.alloc(policy.probeBytes),
        })
      }
      state.probePosts++
      expect(req.headers()['content-type']).toBe('application/octet-stream')
      const bytes = req.postDataBuffer()
      if (bytes) {
        expect(bytes.length).toBe(policy.probeBytes)
        expect(bytes.every((b) => b === 0)).toBe(true)
      } else {
        // WebKit's interception omits Blob bodies; native HTTP is covered separately.
        expect(page.context().browser()?.browserType().name()).toBe('webkit')
      }
      return json({ bytes: policy.probeBytes })
    }
    if (path.endsWith('/sessions') && req.method() === 'POST') {
      const body = req.postDataJSON()
      state.creates.push(body)
      expect(Object.keys(body.clientCapabilities).sort()).toEqual(
        [
          'camera',
          'microphone',
          'downloadMbps',
          'uploadMbps',
          'testedAt',
        ].sort(),
      )
      if (state.sessionDenied)
        return json({ error: { code: 'FORBIDDEN' } }, state.sessionDenied)
      return json(
        {
          sessionId: videoId(40),
          participantId: videoId(options.role === 'professional' ? 31 : 30),
          role: options.role === 'professional' ? 'professional' : 'patient',
          clinicalContext:
            options.role === 'professional' && !state.malformedClinicalContext
              ? { patientId: options.clinicalPatientId ?? videoId(3) }
              : null,
          status: state.videoStatus,
          wsTicket: String(state.creates.length).padStart(43, 'a'),
          expiresAt: new Date(
            Date.now() + policy.sessionTtlMinutes * 60000,
          ).toISOString(),
          ticketExpiresAt: new Date(
            Date.now() + policy.ticketTtlSeconds * 1000,
          ).toISOString(),
          iceServers: [],
          policy,
        },
        201,
      )
    }
    if (path.endsWith(`/sessions/${videoId(40)}`)) {
      if (state.sessionReadsDenied)
        return json({ error: { code: 'FORBIDDEN' } }, state.sessionReadsDenied)
      return json({
        sessionId: videoId(40),
        status: state.videoStatus,
        startedAt:
          state.videoStatus === 'waiting' ? null : new Date().toISOString(),
        endedAt:
          state.videoStatus === 'ended' ? new Date().toISOString() : null,
        expiresAt: new Date(
          Date.now() + policy.sessionTtlMinutes * 60000,
        ).toISOString(),
        reconnectUntil: null,
        participants: [
          {
            participantId: videoId(30),
            role: 'patient',
            connectionState: 'connected',
          },
          {
            participantId: videoId(31),
            role: 'professional',
            connectionState:
              state.videoStatus === 'active' ? 'connected' : 'pending',
          },
        ],
        policy,
      })
    }
    if (path.endsWith('/end')) {
      state.ends.push(req.postDataJSON())
      state.videoStatus = 'ended'
      return json({ status: 'ended', endedAt: new Date().toISOString() })
    }
    if (path.endsWith('/terms')) {
      state.reads++
      if (state.termError)
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      return json({
        appointmentId: videoId(8),
        appointmentVersion: 1,
        teleconsultTerm: {
          version: state.version,
          text: 'Termo fictício de teleconsulta. Leia antes de aceitar.',
        },
        recordingTerm: null,
        teleconsultConsentStatus: state.status,
        recordingConsentStatus: 'pending',
        consent:
          state.status === 'accepted'
            ? {
                eventId: videoId(20),
                termVersion: state.version,
                action: 'accept',
                actorUserId: videoId(1),
                guardianLinkId: null,
                at: new Date().toISOString(),
              }
            : null,
      })
    }
    if (path.endsWith('/consent')) {
      const body = req.postDataJSON()
      state.consents.push(body)
      if (state.forbidden) return json({ error: { code: 'FORBIDDEN' } }, 403)
      if (state.conflict) {
        state.version = 'remote-2'
        state.status = 'outdated'
        return json({ error: { code: 'CONFLICT' } }, 409)
      }
      state.status = body.accepted ? 'accepted' : 'refused'
      return json(
        {
          eventId: videoId(20),
          appointmentId: videoId(8),
          appointmentVersion: 1,
          termVersion: body.termVersion,
          action: body.accepted ? 'accept' : 'refuse',
          at: new Date().toISOString(),
        },
        201,
      )
    }
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return state
}
