// Isolated lab entry only: bundle the existing product transport, never a second WebRTC implementation.
import {
  BrowserVideoSessionProvider,
  initialVideoSnapshot,
} from '../../../frontend/src/lib/video/session-provider'
import { apiClient } from '../../../frontend/src/services/api-client'
import { teleconsultations } from '../../../frontend/src/services/teleconsultations'

const NativePeer = globalThis.RTCPeerConnection
const peers: RTCPeerConnection[] = []
let forcedEstimate: number | null = null
let forceRelay = false
let state = initialVideoSnapshot()
let provider: BrowserVideoSessionProvider | undefined
let beganAt = 0
let connectedAt: number | null = null
let reconnectBeganAt: number | null = null
let recoveredMs: number | null = null
let heartbeatSeconds = 0
let mediaError: string | null = null
let httpFailureStatus: number | null = null
const capture = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
navigator.mediaDevices.getUserMedia = async (constraints) => {
  try {
    return await capture(constraints)
  } catch (error) {
    const name = (error as Error).name
    mediaError = [
      'NotAllowedError',
      'NotFoundError',
      'NotReadableError',
      'OverconstrainedError',
      'AbortError',
      'SecurityError',
    ].includes(name)
      ? name
      : 'OtherError'
    throw error
  }
}
const request = apiClient.request.bind(apiClient)
apiClient.request = async <T>(
  ...args: Parameters<typeof apiClient.request>
): Promise<T> => {
  try {
    return await request<T>(...args)
  } catch (error) {
    if (typeof (error as { status?: unknown }).status === 'number')
      httpFailureStatus = (error as { status: number }).status
    throw error
  }
}
const previous = new Map<string, { frames: number; at: number }>()
class ObservedPeer extends NativePeer {
  constructor(configuration?: RTCConfiguration) {
    super({
      ...configuration,
      ...(forceRelay ? { iceTransportPolicy: 'relay' as const } : {}),
    })
    peers.push(this)
  }
  async getStats(selector?: MediaStreamTrack | null) {
    const report = await super.getStats(selector)
    if (forcedEstimate === null) return report
    // Only the optional adaptation branch test sees this synthetic estimate.
    // The collector below always calls NativePeer.getStats for genuine counters.
    return new Map(
      [...report.entries()].map(([id, row]) => [
        id,
        row.type === 'candidate-pair' &&
        row.state === 'succeeded' &&
        row.nominated
          ? { ...row, availableOutgoingBitrate: forcedEstimate }
          : row,
      ]),
    ) as RTCStatsReport
  }
}
globalThis.RTCPeerConnection = ObservedPeer
const finite = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null
function media(stream: MediaStream | null, id: string) {
  if (!stream) return
  let element = document.getElementById(id) as HTMLVideoElement | null
  if (!element) {
    element = document.createElement('video')
    element.id = id
    element.autoplay = true
    element.muted = true
    element.playsInline = true
    document.body.append(element)
  }
  if (element.srcObject !== stream) {
    element.srcObject = stream
    void element.play().catch(() => undefined)
  }
}
const harness = {
  async start(input: {
    appointmentId: string
    role: 'patient' | 'professional'
    termVersion: string
    accessToken: string
    expiresAt: string
    relay: boolean
  }) {
    forceRelay = input.relay
    apiClient.adoptSession(input)
    const policy = await teleconsultations.devicePolicy(input.appointmentId)
    const network = await teleconsultations.measure(policy, input.appointmentId)
    heartbeatSeconds = policy.heartbeatSeconds
    beganAt = performance.now()
    provider = new BrowserVideoSessionProvider(
      input.appointmentId,
      input.role,
      (next) => {
        if (next.phase === 'connected' && connectedAt === null)
          connectedAt = performance.now()
        if (next.phase === 'reconnecting' && reconnectBeganAt === null)
          reconnectBeganAt = performance.now()
        if (next.phase === 'connected' && reconnectBeganAt !== null)
          recoveredMs = performance.now() - reconnectBeganAt
        state = next
        media(next.remote, 'remote')
        media(next.local, 'local')
      },
    )
    await provider.start(
      {
        camera: true,
        microphone: true,
        ...network,
        policy,
        checkedAt: performance.now(),
        testedAt: new Date().toISOString(),
      },
      input.termVersion,
    )
    return {
      pretest: network,
      heartbeatSeconds,
      reconnectSeconds: policy.reconnectSeconds,
    }
  },
  async sample() {
    const pc = peers.at(-1)
    const result = {
      phase: state.phase,
      mediaError,
      httpFailureStatus,
      audioPriority: state.audioPriority,
      microphoneEnabled:
        state.local
          ?.getAudioTracks()
          .some((t) => t.enabled && t.readyState === 'live') ?? false,
      cameraEnabled:
        state.local
          ?.getVideoTracks()
          .some((t) => t.enabled && t.readyState === 'live') ?? false,
      connectionState: pc?.connectionState ?? null,
      connectedMs: connectedAt === null ? null : connectedAt - beganAt,
      recoveredMs,
      heartbeatSeconds,
      iceRttMs: null as number | null,
      outgoingEstimateMbps: null as number | null,
      candidateTypes: [] as string[],
      dtlsState: null as string | null,
      streams: [] as Array<Record<string, string | number | null>>,
    }
    if (!pc || pc.connectionState === 'closed') return result
    const report = await NativePeer.prototype.getStats.call(pc)
    report.forEach((row) => {
      if (row.type === 'transport' && typeof row.dtlsState === 'string')
        result.dtlsState = row.dtlsState
      if (
        row.type === 'candidate-pair' &&
        row.state === 'succeeded' &&
        row.nominated
      ) {
        const rtt = finite(row.currentRoundTripTime),
          bitrate = finite(row.availableOutgoingBitrate)
        result.iceRttMs = rtt === null ? null : rtt * 1000
        result.outgoingEstimateMbps =
          bitrate === null ? null : bitrate / 1000000
        for (const key of ['localCandidateId', 'remoteCandidateId']) {
          const type = report.get(row[key])?.candidateType
          if (['host', 'srflx', 'prflx', 'relay'].includes(type))
            result.candidateTypes.push(type)
        }
      }
      if (
        !['inbound-rtp', 'outbound-rtp'].includes(row.type) ||
        !['audio', 'video'].includes(row.kind)
      )
        return
      const frames = finite(
        row.type === 'inbound-rtp' ? row.framesDecoded : row.framesEncoded,
      )
      const last = previous.get(row.id)
      const fps =
        finite(row.framesPerSecond) ??
        (frames !== null && last && row.timestamp > last.at
          ? ((frames - last.frames) * 1000) / (row.timestamp - last.at)
          : null)
      if (frames !== null) previous.set(row.id, { frames, at: row.timestamp })
      result.streams.push({
        direction: row.type === 'inbound-rtp' ? 'inbound' : 'outbound',
        kind: row.kind,
        width: finite(row.frameWidth),
        height: finite(row.frameHeight),
        fps,
        bytes: finite(
          row.type === 'inbound-rtp' ? row.bytesReceived : row.bytesSent,
        ),
        packets: finite(
          row.type === 'inbound-rtp' ? row.packetsReceived : row.packetsSent,
        ),
        packetsLost: finite(row.packetsLost),
        jitterMs: finite(row.jitter) === null ? null : row.jitter * 1000,
        frames,
        framesDropped: finite(row.framesDropped),
      })
    })
    return result
  },
  forceLowEstimate() {
    forcedEstimate = 0
  },
  restoreEstimate() {
    forcedEstimate = null
  },
  stop() {
    provider?.dispose()
    for (const peer of peers) peer.close()
  },
}
Object.assign(globalThis, { vpVideoHarness: harness })
