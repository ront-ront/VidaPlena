import { expect, type Page, type WebSocketRoute } from '@playwright/test'
import { videoId, videoPolicy } from './teleconsultation-api'
export async function setupVideoWire(
  page: Page,
  policy = videoPolicy,
  ownRole: 'patient' | 'professional' = 'patient',
) {
  const selfId = videoId(ownRole === 'patient' ? 30 : 31),
    peerId = videoId(ownRole === 'patient' ? 31 : 30)
  const sockets: WebSocketRoute[] = [],
    sent: Array<Record<string, unknown>> = [],
    tickets: string[] = []
  let active = false
  let handler: ((message: Record<string, unknown>) => Promise<void>) | null =
      null,
    remoteSeq = 0
  const summary = (active = false) => ({
    sessionId: videoId(40),
    status: active ? 'active' : 'waiting',
    startedAt: active ? new Date().toISOString() : null,
    endedAt: null,
    expiresAt: new Date(
      Date.now() + policy.sessionTtlMinutes * 60000,
    ).toISOString(),
    reconnectUntil: null,
    participants: [
      {
        participantId: videoId(30),
        role: 'patient',
        connectionState:
          ownRole === 'patient' || active ? 'connected' : 'pending',
      },
      {
        participantId: videoId(31),
        role: 'professional',
        connectionState:
          ownRole === 'professional' || active ? 'connected' : 'pending',
      },
    ],
    policy,
  })
  await page.routeWebSocket(
    /\/v1\/teleconsultations\/signal\?ticket=/,
    (socket) => {
      const ticket = new URL(socket.url()).searchParams.get('ticket')
      expect(tickets).not.toContain(ticket)
      tickets.push(ticket ?? '')
      sockets.push(socket)
      socket.onMessage(async (raw) => {
        const value = JSON.parse(String(raw))
        sent.push(value)
        await handler?.(value)
      })
      socket.send(
        JSON.stringify({
          type: 'join',
          sessionId: videoId(40),
          participantId: selfId,
          seq: 0,
          at: new Date().toISOString(),
          payload: summary(active),
        }),
      )
    },
  )
  return {
    ownRole,
    sockets,
    sent,
    tickets,
    activate() {
      active = true
      sockets.at(-1)?.send(
        JSON.stringify({
          type: 'join',
          sessionId: videoId(40),
          participantId: selfId,
          seq: 0,
          at: new Date().toISOString(),
          payload: summary(true),
        }),
      )
    },
    signal(type: string, payload: unknown) {
      sockets.at(-1)?.send(
        JSON.stringify({
          type,
          sessionId: videoId(40),
          participantId: peerId,
          seq: ++remoteSeq,
          at: new Date().toISOString(),
          payload,
        }),
      )
    },
    end(reason = 'authorization_changed') {
      sockets.at(-1)?.send(
        JSON.stringify({
          type: 'leave',
          sessionId: videoId(40),
          participantId: selfId,
          seq: 0,
          at: new Date().toISOString(),
          payload: { reason },
        }),
      )
    },
    malformed() {
      sockets.at(-1)?.send(
        JSON.stringify({
          type: 'join',
          sessionId: videoId(999),
          participantId: selfId,
          seq: 0,
          payload: summary(active),
        }),
      )
    },
    receive(fn: (message: Record<string, unknown>) => Promise<void>) {
      handler = fn
    },
  }
}
const peerBindings = new WeakSet<Page>()
/** Native remote peer; only signaling is mocked. Real SDP/ICE/DTLS/RTP run in the browser. */
export async function connectNativePeer(
  page: Page,
  wire: Awaited<ReturnType<typeof setupVideoWire>>,
) {
  if (!peerBindings.has(page))
    await page.exposeFunction(
      '__vpPeerSend',
      (message: { type: string; payload: unknown }) =>
        wire.signal(message.type, message.payload),
    )
  peerBindings.add(page)
  wire.receive(async (message) => {
    await page.evaluate((value) => {
      ;(
        window as typeof window & {
          __vpPeerReceive: (m: Record<string, unknown>) => void
        }
      ).__vpPeerReceive(value)
    }, message)
  })
  await page.evaluate(async () => {
    const exposed = window as typeof window & {
      __vpPeerSend: (m: { type: string; payload: unknown }) => Promise<void>
      __vpPeerReceive: (m: Record<string, unknown>) => void
      __vpPeer: RTCPeerConnection
      __vpStopPeer: () => void
    }
    const pc = new RTCPeerConnection()
    exposed.__vpPeer = pc
    const canvas = document.createElement('canvas')
    canvas.width = 1280
    canvas.height = 720
    let color = false
    const frame = setInterval(() => {
      const context = canvas.getContext('2d')
      if (context) {
        context.fillStyle = color ? '#0C4E80' : '#397EAA'
        context.fillRect(0, 0, 1280, 720)
        color = !color
      }
    }, 100)
    const audio = new AudioContext(),
      destination = audio.createMediaStreamDestination(),
      oscillator = audio.createOscillator()
    oscillator.connect(destination)
    oscillator.start()
    const stream = new MediaStream([
      ...canvas.captureStream(10).getVideoTracks(),
      ...destination.stream.getAudioTracks(),
    ])
    for (const track of stream.getTracks()) pc.addTrack(track, stream)
    const candidates: RTCIceCandidateInit[] = []
    let chain = Promise.resolve()
    exposed.__vpPeerReceive = (value) => {
      chain = chain.then(async () => {
        if (value.type === 'answer' || value.type === 'offer') {
          await pc.setRemoteDescription(
            value.payload as RTCSessionDescriptionInit,
          )
          for (const candidate of candidates.splice(0))
            await pc.addIceCandidate(candidate)
          if (value.type === 'offer') {
            await pc.setLocalDescription(await pc.createAnswer())
            await exposed.__vpPeerSend({
              type: 'answer',
              payload: { type: 'answer', sdp: pc.localDescription?.sdp },
            })
          }
        }
        if (value.type === 'ice-candidate') {
          if (pc.remoteDescription)
            await pc.addIceCandidate(value.payload as RTCIceCandidateInit)
          else candidates.push(value.payload as RTCIceCandidateInit)
        }
      })
    }
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        const candidate = event.candidate.toJSON()
        if (candidate.usernameFragment === null)
          delete candidate.usernameFragment
        void exposed.__vpPeerSend({
          type: 'ice-candidate',
          payload: candidate,
        })
      }
    }
    exposed.__vpStopPeer = () => {
      clearInterval(frame)
      pc.close()
      for (const track of stream.getTracks()) track.stop()
      oscillator.stop()
      void audio.close()
    }
  })
  wire.activate()
  if (wire.ownRole === 'patient')
    await page.evaluate(async () => {
      const exposed = window as typeof window & {
        __vpPeer: RTCPeerConnection
        __vpPeerSend: (m: { type: string; payload: unknown }) => Promise<void>
      }
      const pc = exposed.__vpPeer
      await pc.setLocalDescription(await pc.createOffer())
      await exposed.__vpPeerSend({
        type: 'offer',
        payload: { type: 'offer', sdp: pc.localDescription?.sdp },
      })
    })
}
export const connectNativeProfessional = connectNativePeer
