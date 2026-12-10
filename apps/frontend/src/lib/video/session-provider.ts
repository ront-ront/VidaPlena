import { ApiError } from '@/services/api-client'
import { publicEnv } from '@/services/env'
import {
  currentDeviceCheck,
  type DeviceCheckResult,
  teleconsultations,
} from '@/services/teleconsultations'
import {
  type VideoEndReason,
  type VideoGrant,
  type VideoRole,
  type VideoSummary,
  videoSessions,
  videoSignalUrl,
  videoSummarySchema,
} from '@/services/video-sessions'
import { incomingSignal } from './protocol'
export type VideoPhase =
  | 'joining'
  | 'waiting'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'ended'
  | 'error'
export type VideoSnapshot = {
  phase: VideoPhase
  message: string
  local: MediaStream | null
  remote: MediaStream | null
  sessionId: string | null
  summary: VideoSummary | null
  microphone: boolean
  camera: boolean
  reconnectUntil: number | null
  endPending: boolean
  clinicalPatientId: string | null
  audioPriority: boolean
}
export const initialVideoSnapshot = (): VideoSnapshot => ({
  phase: 'joining',
  message: 'Conferindo seu acesso…',
  local: null,
  remote: null,
  sessionId: null,
  summary: null,
  microphone: true,
  camera: true,
  reconnectUntil: null,
  endPending: false,
  clinicalPatientId: null,
  audioPriority: false,
})
export interface VideoSessionProvider {
  subscribe(listener: (event: VideoRoomEvent) => void): () => void
  start(check: DeviceCheckResult, termVersion: string): Promise<void>
  toggleMicrophone(): void
  toggleCamera(): void
  retry(): void
  leave(reason?: VideoEndReason): Promise<void>
  dispose(): void
}
export type VideoRoomEvent = {
  type: 'recording-consent' | 'recording-state' | 'transport-stopping'
  payload: unknown
}
/** Owns browser resources only. No SDP, ICE, tickets or media are logged/persisted. */
export class BrowserVideoSessionProvider implements VideoSessionProvider {
  private readonly observers = new Set<(event: VideoRoomEvent) => void>()
  subscribe(listener: (event: VideoRoomEvent) => void) {
    this.observers.add(listener)
    return () => {
      this.observers.delete(listener)
    }
  }
  private emit(event: VideoRoomEvent) {
    for (const listener of this.observers) {
      try {
        listener(event)
      } catch {
        /* An observer may never prevent transport cleanup. */
      }
    }
    this.auxiliary(event)
  }
  private state = initialVideoSnapshot()
  private grant: VideoGrant | null = null
  private pc: RTCPeerConnection | null = null
  private ws: WebSocket | null = null
  private local: MediaStream | null = null
  private epoch = 0
  private closed = false
  private busy = false
  private attempt = 0
  private seq = 0
  private remoteSeq = 0
  private peerId: string | null = null
  private peerReady = false
  private makingOffer = false
  private ignoreOffer = false
  private remoteAnswerPending = false
  private candidates: RTCIceCandidateInit[] = []
  private chain = Promise.resolve()
  private controller: AbortController | null = null
  private deadline = 0
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private deadlineTimer: ReturnType<typeof setTimeout> | undefined
  private expiryTimer: ReturnType<typeof setTimeout> | undefined
  private watchdog: ReturnType<typeof setInterval> | undefined
  private outboundTimer: ReturnType<typeof setTimeout> | undefined
  private outbound: string[] = []
  private queuedBytes = 0
  private audioPrioritySince = 0
  private lastSent = 0
  private check: DeviceCheckResult | null = null
  private termVersion = ''
  constructor(
    private readonly appointmentId: string,
    private readonly role: VideoRole,
    private readonly changed: (state: VideoSnapshot) => void,
    private readonly auxiliary: (event: {
      type: string
      payload: unknown
    }) => void = () => {},
  ) {}
  private update(patch: Partial<VideoSnapshot>) {
    this.state = { ...this.state, ...patch }
    this.changed(this.state)
  }
  private active(epoch: number) {
    return !this.closed && epoch === this.epoch
  }
  private clearTransport(reason = 'transport_lost') {
    this.audioPrioritySince = 0
    this.emit({ type: 'transport-stopping', payload: { reason } })
    this.epoch++
    this.controller?.abort()
    this.controller = null
    this.watchController?.abort()
    this.watchController = null
    clearInterval(this.watchdog)
    clearTimeout(this.expiryTimer)
    clearTimeout(this.outboundTimer)
    this.outboundTimer = undefined
    this.outbound = []
    this.queuedBytes = 0
    this.seq = 0
    this.remoteSeq = 0
    this.peerId = null
    this.peerReady = false
    this.candidates = []
    this.chain = Promise.resolve()
    this.makingOffer = false
    this.ignoreOffer = false
    this.remoteAnswerPending = false
    if (this.ws) {
      this.ws.onclose = null
      this.ws.onerror = null
      this.ws.onmessage = null
      this.ws.close()
      this.ws = null
    }
    if (this.pc) {
      this.pc.ontrack = null
      this.pc.onicecandidate = null
      this.pc.onconnectionstatechange = null
      this.pc.onnegotiationneeded = null
      this.pc.close()
      this.pc = null
    }
    for (const track of this.local?.getTracks() ?? []) track.stop()
    for (const track of this.state.remote?.getTracks() ?? []) track.stop()
    this.local = null
    this.update({ local: null, remote: null, audioPriority: false })
  }
  private terminal(
    phase: 'ended' | 'error',
    message: string,
    reason = 'authorization_changed',
  ) {
    this.closed = true
    this.busy = false
    clearTimeout(this.retryTimer)
    clearTimeout(this.deadlineTimer)
    this.clearTransport(reason)
    this.unlisten()
    this.update({ phase, message, reconnectUntil: null })
  }
  private offline = () => this.recover()
  private online = () => {
    if (this.deadline) this.retry()
  }
  private pagehide = () => this.dispose()
  private listen() {
    window.addEventListener('offline', this.offline)
    window.addEventListener('online', this.online)
    window.addEventListener('pagehide', this.pagehide)
  }
  private unlisten() {
    window.removeEventListener('offline', this.offline)
    window.removeEventListener('online', this.online)
    window.removeEventListener('pagehide', this.pagehide)
  }
  async start(check: DeviceCheckResult, termVersion: string) {
    if (this.closed || this.busy) return
    if (!currentDeviceCheck(check)) {
      this.terminal(
        'error',
        'O teste expirou. Volte ao preparo e teste novamente.',
      )
      return
    }
    this.check = check
    this.termVersion = termVersion
    this.listen()
    this.busy = true
    const attempt = ++this.attempt
    try {
      await this.connect(false)
    } catch (error) {
      if (!this.closed && attempt === this.attempt)
        this.terminal(
          'error',
          error instanceof ApiError
            ? error.message
            : 'Não foi possível iniciar a chamada. Confira as permissões e tente novamente.',
        )
    } finally {
      if (attempt === this.attempt) this.busy = false
    }
  }
  private async connect(reconnecting: boolean) {
    const epoch = this.epoch,
      controller = new AbortController()
    this.controller = controller
    const policy = await teleconsultations.devicePolicy(
      this.appointmentId,
      controller.signal,
    )
    const terms = await teleconsultations.terms(
      this.appointmentId,
      controller.signal,
    )
    if (!this.active(epoch)) return
    if (
      terms.teleconsultConsentStatus !== 'accepted' ||
      terms.teleconsultTerm.version !== this.termVersion
    )
      throw new ApiError(409, 'CONSENT_REQUIRED')
    const previousId = this.grant?.sessionId
    if (reconnecting && previousId) {
      const room = await videoSessions.read(
        this.appointmentId,
        previousId,
        controller.signal,
      )
      if (room.status === 'ended') throw new ApiError(410, 'VIDEO_SESSION_GONE')
    }
    if (!this.active(epoch)) return
    if (!navigator.onLine) throw new ApiError(0, 'SERVICE_UNAVAILABLE')
    const local = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
      audio: true,
    })
    if (!this.active(epoch)) {
      for (const t of local.getTracks()) t.stop()
      return
    }
    this.local = local
    if (!local.getVideoTracks().length || !local.getAudioTracks().length)
      throw new ApiError(400, 'VALIDATION_ERROR')
    for (const t of local.getAudioTracks()) t.enabled = this.state.microphone
    for (const t of local.getVideoTracks()) t.enabled = this.state.camera
    this.update({ local })
    let check = this.check
    if (reconnecting || !currentDeviceCheck(check)) {
      const network = await teleconsultations.measure(
        policy,
        this.appointmentId,
        controller.signal,
      )
      check = {
        camera: true,
        microphone: true,
        ...network,
        testedAt: new Date().toISOString(),
        checkedAt: performance.now(),
        policy,
      }
    }
    if (!this.active(epoch)) return
    if (!check || !currentDeviceCheck(check))
      throw new ApiError(400, 'VALIDATION_ERROR')
    const grant = await videoSessions.create(
      this.appointmentId,
      check,
      controller.signal,
    )
    if (!this.active(epoch)) return
    if (
      grant.role !== this.role ||
      grant.status === 'ended' ||
      (reconnecting && previousId !== grant.sessionId)
    )
      throw new ApiError(410, 'VIDEO_SESSION_GONE')
    this.grant = grant
    this.check = { ...check, policy: grant.policy }
    this.lastSent = 0
    this.update({
      sessionId: grant.sessionId,
      clinicalPatientId: grant.clinicalContext?.patientId ?? null,
      phase: grant.status === 'waiting' ? 'waiting' : 'connecting',
      message:
        grant.status === 'waiting'
          ? 'Aguardando a outra pessoa entrar…'
          : 'Conectando áudio e vídeo…',
    })
    this.pc = new RTCPeerConnection({ iceServers: grant.iceServers })
    const pc = this.pc
    for (const t of local.getTracks()) {
      pc.addTrack(t, local)
      t.addEventListener(
        'ended',
        () => {
          if (this.active(epoch))
            this.terminal(
              'error',
              'Um dispositivo foi desconectado. Volte ao preparo e conecte-o novamente.',
            )
        },
        { once: true },
      )
    }
    pc.ontrack = (event) => {
      if (this.active(epoch)) {
        const remote = this.state.remote ?? new MediaStream()
        if (!remote.getTracks().some((t) => t.id === event.track.id))
          remote.addTrack(event.track)
        this.update({ remote })
      }
    }
    pc.onicecandidate = (event) => {
      if (this.active(epoch) && event.candidate) {
        const candidate = event.candidate.toJSON()
        if (candidate.usernameFragment === null)
          delete candidate.usernameFragment
        this.send('ice-candidate', candidate)
      }
    }
    pc.onnegotiationneeded = () => {
      if (this.active(epoch)) void this.offer(epoch)
    }
    pc.onconnectionstatechange = () => {
      if (!this.active(epoch)) return
      if (pc.connectionState === 'connected') {
        this.deadline = 0
        clearTimeout(this.deadlineTimer)
        clearTimeout(this.retryTimer)
        this.update({
          phase: 'connected',
          message: 'Chamada conectada',
          reconnectUntil: null,
        })
        this.send('connection-state', { state: 'connected' })
        void this.sampleQuality(epoch)
      } else if (['failed', 'disconnected'].includes(pc.connectionState))
        this.recover()
    }
    await this.openSocket(grant, epoch)
    if (!this.active(epoch)) return
    this.expiryTimer = setTimeout(
      () =>
        this.terminal(
          'ended',
          'O tempo desta sessão terminou. Confira o atendimento antes de entrar novamente.',
        ),
      Math.max(1, Date.parse(grant.expiresAt) - Date.now()),
    )
    this.watchdog = setInterval(() => {
      void this.watch(epoch)
      void this.sampleQuality(epoch)
    }, grant.policy.heartbeatSeconds * 1000)
  }
  private openSocket(grant: VideoGrant, epoch: number) {
    return new Promise<void>((resolve, reject) => {
      const socket = new WebSocket(videoSignalUrl(grant.wsTicket))
      this.ws = socket
      let opened = false
      const timeout = setTimeout(
        () => {
          socket.close()
          reject(new ApiError(0, 'SERVICE_UNAVAILABLE'))
        },
        Math.max(1, Date.parse(grant.ticketExpiresAt) - Date.now()),
      )
      const aborted = () => {
        clearTimeout(timeout)
        socket.close()
        resolve()
      }
      this.controller?.signal.addEventListener('abort', aborted, { once: true })
      socket.onopen = () => {
        clearTimeout(timeout)
        if (!this.active(epoch)) {
          socket.close()
          resolve()
          return
        }
        opened = true
        resolve()
      }
      socket.onerror = () => {
        if (!opened) {
          clearTimeout(timeout)
          reject(new ApiError(403, 'FORBIDDEN'))
        }
      }
      socket.onclose = () => {
        clearTimeout(timeout)
        if (this.active(epoch)) {
          if (opened) this.recover()
          else reject(new ApiError(403, 'FORBIDDEN'))
        }
      }
      socket.onmessage = (event) => {
        if (!this.active(epoch)) return
        if (
          typeof event.data !== 'string' ||
          new TextEncoder().encode(event.data).length >
            grant.policy.signalMaxBytes
        ) {
          this.terminal(
            'error',
            'A sinalização da chamada ficou indisponível. Volte ao preparo.',
          )
          return
        }
        this.chain = this.chain
          .then(() => this.message(event.data, epoch))
          .catch(() => {
            if (this.active(epoch))
              this.terminal(
                'error',
                'Não foi possível validar a chamada. Volte ao preparo para tentar novamente.',
              )
          })
      }
    })
  }
  private send(type: string, payload: unknown) {
    const grant = this.grant
    if (this.closed || !grant || this.ws?.readyState !== WebSocket.OPEN) return
    const value = JSON.stringify({
        type,
        sessionId: grant.sessionId,
        participantId: grant.participantId,
        seq: ++this.seq,
        payload,
      }),
      bytes = new TextEncoder().encode(value).length
    if (
      bytes > grant.policy.signalMaxBytes ||
      this.queuedBytes + bytes + this.ws.bufferedAmount >
        grant.policy.signalMaxBufferedBytes
    ) {
      this.terminal(
        'error',
        'A conexão não conseguiu enviar os sinais da chamada. Tente novamente.',
      )
      return
    }
    this.outbound.push(value)
    this.queuedBytes += bytes
    this.pump()
  }
  private pump() {
    if (
      this.outboundTimer ||
      !this.grant ||
      this.ws?.readyState !== WebSocket.OPEN ||
      !this.outbound.length
    )
      return
    const wait = Math.max(
      0,
      this.lastSent +
        Math.ceil(1000 / this.grant.policy.signalMessagesPerSecond) -
        performance.now(),
    )
    this.outboundTimer = setTimeout(() => {
      this.outboundTimer = undefined
      const value = this.outbound.shift()
      if (value && this.ws?.readyState === WebSocket.OPEN) {
        this.queuedBytes -= new TextEncoder().encode(value).length
        this.lastSent = performance.now()
        try {
          this.ws.send(value)
        } catch {
          this.recover()
        }
      }
      this.pump()
    }, wait)
  }
  private async offer(epoch: number) {
    const pc = this.pc
    if (
      !this.active(epoch) ||
      this.role !== 'professional' ||
      !this.peerReady ||
      !pc ||
      this.ws?.readyState !== WebSocket.OPEN ||
      this.makingOffer ||
      pc.signalingState !== 'stable' ||
      pc.localDescription
    )
      return
    try {
      this.makingOffer = true
      await pc.setLocalDescription(await pc.createOffer())
      if (this.active(epoch) && pc.localDescription)
        this.send('offer', { type: 'offer', sdp: pc.localDescription.sdp })
    } catch {
      if (this.active(epoch)) this.recover()
    } finally {
      this.makingOffer = false
    }
  }
  private async message(raw: string, epoch: number) {
    if (!this.active(epoch) || !this.grant || !this.pc) return
    const m = incomingSignal.parse(JSON.parse(raw)),
      pc = this.pc
    if (m.sessionId !== this.grant.sessionId) throw new Error('scope')
    if (m.seq === 0) {
      if (m.participantId !== this.grant.participantId)
        throw new Error('identity')
      if (m.type === 'leave' || m.type === 'error') {
        this.terminal(
          'ended',
          'A chamada foi encerrada ou seu acesso foi alterado. Consulte o atendimento antes de entrar novamente.',
          m.type === 'leave'
            ? (m.payload.reason ?? 'unknown_end')
            : 'authorization_changed',
        )
        return
      }
      if (m.type === 'recording-consent' || m.type === 'recording-state') {
        this.emit({ type: m.type, payload: m.payload })
        return
      }
      const summary = videoSummarySchema.parse(m.payload)
      this.applySummary(summary)
      if (summary.status === 'ended') {
        this.terminal('ended', 'Chamada encerrada.')
        return
      }
      if (summary.status === 'active') await this.offer(epoch)
      return
    }
    if (
      m.participantId === this.grant.participantId ||
      (this.peerId && m.participantId !== this.peerId) ||
      m.seq <= this.remoteSeq
    )
      throw new Error('peer')
    this.remoteSeq = m.seq
    if (m.type === 'leave') {
      this.terminal('ended', 'A outra pessoa encerrou a chamada.', 'user_left')
      return
    }
    if (m.type === 'connection-state') return
    if (m.type === 'offer' || m.type === 'answer') {
      const ready =
          !this.makingOffer &&
          (pc.signalingState === 'stable' || this.remoteAnswerPending),
        collision = m.type === 'offer' && !ready
      this.ignoreOffer = this.role === 'professional' && collision
      if (this.ignoreOffer) return
      this.remoteAnswerPending = m.type === 'answer'
      await pc.setRemoteDescription(m.payload)
      this.remoteAnswerPending = false
      for (const candidate of this.candidates.splice(0))
        await pc.addIceCandidate(candidate)
      if (m.type === 'offer') {
        await pc.setLocalDescription(await pc.createAnswer())
        if (this.active(epoch) && pc.localDescription)
          this.send('answer', { type: 'answer', sdp: pc.localDescription.sdp })
      }
    } else if (m.type === 'ice-candidate' && !this.ignoreOffer) {
      if (pc.remoteDescription) await pc.addIceCandidate(m.payload)
      else {
        if (
          this.candidates.length >=
          this.grant.policy.signalMessagesPerSecond *
            this.grant.policy.ticketTtlSeconds
        )
          throw new Error('ice_limit')
        this.candidates.push(m.payload)
      }
    }
  }
  private applySummary(summary: VideoSummary) {
    if (!this.grant || summary.sessionId !== this.grant.sessionId)
      throw new Error('session')
    const self = summary.participants.find(
      (p) => p.participantId === this.grant?.participantId,
    )
    if (
      !self ||
      self.role !== this.role ||
      self.connectionState !== 'connected'
    )
      throw new Error('participant')
    const peer = summary.participants.find(
      (p) => p.role !== this.role && p.connectionState === 'connected',
    )
    if (this.peerId && peer && peer.participantId !== this.peerId) {
      this.terminal(
        'ended',
        'O participante da chamada mudou. Volte ao preparo para validar o acesso.',
      )
      return
    }
    this.peerId = peer?.participantId ?? this.peerId
    this.peerReady = !!peer
    if (summary.status === 'waiting' && !summary.startedAt && this.deadline) {
      this.deadline = 0
      clearTimeout(this.deadlineTimer)
      clearTimeout(this.retryTimer)
      this.update({
        phase: 'waiting',
        message: 'Aguardando a outra pessoa entrar…',
        reconnectUntil: null,
      })
    }
    if (this.state.phase !== 'connected' && this.state.phase !== 'reconnecting')
      this.update({
        phase: summary.status === 'waiting' ? 'waiting' : 'connecting',
        message:
          summary.status === 'waiting'
            ? 'Aguardando a outra pessoa entrar…'
            : 'Conectando áudio e vídeo…',
      })
    this.update({ summary })
    if (
      summary.status === 'reconnecting' &&
      !peer &&
      this.state.phase === 'connected'
    )
      this.recover()
  }
  private watchController: AbortController | null = null
  private async sampleQuality(epoch: number) {
    const pc = this.pc,
      grant = this.grant
    if (!pc || !grant || pc.connectionState !== 'connected') return
    try {
      const report = await pc.getStats()
      if (!this.active(epoch) || this.pc !== pc) return
      const rates: number[] = []
      report.forEach((item) => {
        if (
          item.type === 'candidate-pair' &&
          item.state === 'succeeded' &&
          item.nominated &&
          typeof item.availableOutgoingBitrate === 'number' &&
          Number.isFinite(item.availableOutgoingBitrate) &&
          item.availableOutgoingBitrate >= 0
        )
          rates.push(item.availableOutgoingBitrate)
      })
      if (!rates.length) return
      // Congestion estimates are distinct from the preflight bandwidth minimum.
      // Probe periodically: pausing video can itself keep its estimate low.
      const rate = Math.min(...rates),
        at = performance.now(),
        audioPriority = this.state.audioPriority
          ? rate < publicEnv.NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS * 1000 &&
            at - this.audioPrioritySince <
              publicEnv.NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS * 1000
          : rate < publicEnv.NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS * 1000
      if (audioPriority && !this.state.audioPriority)
        this.audioPrioritySince = at
      for (const track of this.local?.getVideoTracks() ?? [])
        track.enabled = this.state.camera && !audioPriority
      this.update({ audioPriority })
    } catch {
      // Optional native estimate: never invent a metric or interrupt audio.
    }
  }
  private watching = false
  private async watch(epoch: number) {
    if (this.watching || !this.active(epoch) || !this.grant) return
    this.watching = true
    const controller = new AbortController(),
      timer = setTimeout(
        () => controller.abort(),
        this.grant.policy.heartbeatSeconds * 1000,
      )
    this.watchController = controller
    try {
      const summary = await videoSessions.read(
        this.appointmentId,
        this.grant.sessionId,
        controller.signal,
      )
      if (this.active(epoch)) {
        if (summary.status === 'ended')
          this.terminal('ended', 'Chamada encerrada.')
        else this.applySummary(summary)
      }
    } catch (error) {
      if (this.active(epoch)) {
        if (
          error instanceof ApiError &&
          [401, 403, 404, 409, 410].includes(error.status)
        )
          this.terminal(
            'ended',
            'Seu acesso à chamada não está mais disponível.',
          )
        else this.recover()
      }
    } finally {
      clearTimeout(timer)
      if (this.watchController === controller) this.watchController = null
      this.watching = false
    }
  }
  private recover() {
    if (this.closed || !this.grant) return
    if (!this.deadline) {
      this.deadline =
        performance.now() + this.grant.policy.reconnectSeconds * 1000
      this.deadlineTimer = setTimeout(
        () =>
          this.terminal(
            'error',
            'Não foi possível reconectar no prazo. Volte ao preparo ou solicite atendimento presencial.',
          ),
        this.grant.policy.reconnectSeconds * 1000,
      )
    }
    this.attempt++
    this.clearTransport()
    this.busy = false
    this.update({
      phase: 'reconnecting',
      message: navigator.onLine
        ? 'Conexão interrompida. Tentando reconectar…'
        : 'Você está offline. Aguardando a conexão voltar…',
      reconnectUntil:
        Date.now() + Math.max(0, this.deadline - performance.now()),
    })
    this.retry()
  }
  retry() {
    if (
      this.closed ||
      !this.deadline ||
      this.busy ||
      performance.now() >= this.deadline
    )
      return
    clearTimeout(this.retryTimer)
    if (!navigator.onLine) {
      this.schedule()
      return
    }
    this.busy = true
    const attempt = ++this.attempt
    void this.connect(true)
      .catch((error) => {
        if (this.closed || attempt !== this.attempt) return
        if (
          error instanceof ApiError &&
          [401, 403, 404, 409, 410].includes(error.status)
        )
          this.terminal(
            'ended',
            'A sessão ou a autorização terminou. Volte ao atendimento para conferir.',
          )
        else {
          this.clearTransport()
          this.schedule()
        }
      })
      .finally(() => {
        if (attempt === this.attempt) this.busy = false
      })
  }
  private schedule() {
    if (!this.closed && this.grant)
      this.retryTimer = setTimeout(
        () => this.retry(),
        Math.min(
          this.grant.policy.heartbeatSeconds * 1000,
          Math.max(1, this.deadline - performance.now()),
        ),
      )
  }
  toggleMicrophone() {
    const enabled = !this.state.microphone
    for (const t of this.local?.getAudioTracks() ?? []) t.enabled = enabled
    this.update({ microphone: enabled })
  }
  toggleCamera() {
    const enabled = !this.state.camera
    for (const t of this.local?.getVideoTracks() ?? [])
      t.enabled = enabled && !this.state.audioPriority
    this.update({ camera: enabled })
  }
  async leave(reason: VideoEndReason = 'user_left') {
    const id = this.grant?.sessionId
    this.terminal(
      'ended',
      'Sua participação na chamada foi encerrada neste navegador.',
      reason,
    )
    if (!id) return
    this.update({ endPending: true })
    try {
      await videoSessions.end(this.appointmentId, id, reason)
      this.update({ message: 'Chamada encerrada.', endPending: false })
    } catch {
      this.update({
        message:
          'Mídia interrompida. Não foi possível confirmar o encerramento com a plataforma.',
        endPending: true,
      })
    }
  }
  dispose() {
    const id = this.grant?.sessionId,
      wasClosed = this.closed
    this.terminal('ended', 'Chamada encerrada neste navegador.', 'tab_closed')
    if (id && !wasClosed)
      void videoSessions.end(this.appointmentId, id).catch(() => undefined)
  }
}
