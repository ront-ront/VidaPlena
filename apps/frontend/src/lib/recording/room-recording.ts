import { z } from 'zod'
import { ApiError } from '@/services/api-client'
import {
  type RecordingItem,
  type RecordingState,
  recordings,
} from '@/services/recordings'
import type { VideoRole } from '@/services/video-sessions'
import {
  BrowserRecorder,
  type RecorderFailure,
  type RecordingClip,
} from '../video/browser-recorder'
import type {
  VideoRoomEvent,
  VideoSessionProvider,
  VideoSnapshot,
} from '../video/session-provider'
import { recordingRevocations } from './revocation-queue'

type Phase =
  | 'idle'
  | 'preparing'
  | 'recording'
  | 'stopping'
  | 'uploading'
  | 'upload_failed'
export type RecordingView = {
  state: RecordingState | null
  loading: boolean
  error: string
  notice: string
  phase: Phase
  actionBusy: boolean
  elapsedMs: number
  bytes: number
  items: RecordingItem[]
  itemsError: string
  pendingRevocation: boolean
  durable: boolean
  supported: boolean
  localRecording: boolean
}
type PendingClip = {
  clip: RecordingClip
  consentEventId: string
  startedAt: string
  stoppedAt: string
  sha256: string
}
const failureMessage: Record<RecorderFailure, string> = {
  unsupported:
    'Este navegador não oferece gravação WebM. A chamada pode continuar sem gravar.',
  unavailable:
    'Não foi possível gravar áudio e vídeo. Confira as permissões e tente novamente.',
  source_lost:
    'Uma fonte de áudio ou vídeo foi interrompida. A gravação foi descartada e não será retomada automaticamente.',
  size: 'O limite de tamanho foi atingido. A captura foi interrompida e o buffer foi descartado.',
  duration: 'O limite de duração foi atingido e a gravação foi interrompida.',
}
export class RoomRecording {
  private view: RecordingView = {
    state: null,
    loading: false,
    error: '',
    notice: '',
    phase: 'idle',
    actionBusy: false,
    elapsedMs: 0,
    bytes: 0,
    items: [],
    itemsError: '',
    pendingRevocation: false,
    durable: true,
    supported: false,
    localRecording: false,
  }
  private readonly listeners = new Set<() => void>()
  private room: VideoSnapshot | null = null
  private provider: VideoSessionProvider | null = null
  private unsubscribe: (() => void) | undefined
  private unsubscribeQueue: (() => void) | undefined
  private recorder: BrowserRecorder | null = null
  private captureId: string | null = null
  private grantId: string | null = null
  private pending: PendingClip | null = null
  private version = 0
  private closed = false
  private normalEnd = false
  private action: AbortController | null = null
  private reading: AbortController | null = null
  private poll: ReturnType<typeof setInterval> | undefined
  private lease: ReturnType<typeof setTimeout> | undefined
  private anchor: { server: number; local: number } | null = null
  constructor(
    readonly appointmentId: string,
    readonly sessionId: string,
    readonly userId: string,
    readonly role: VideoRole,
  ) {}
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  snapshot = () => this.view
  private update(patch: Partial<RecordingView>) {
    if (this.closed) return
    this.view = { ...this.view, ...patch }
    for (const listener of this.listeners) listener()
  }
  get available() {
    return (
      this.room?.summary?.status === 'active' &&
      ['connecting', 'connected'].includes(this.room.phase)
    )
  }
  get capturing() {
    return ['preparing', 'recording', 'stopping'].includes(this.view.phase)
  }
  private get hasBuffer() {
    return this.capturing || !!this.recorder || !!this.pending
  }
  private signal(controller: AbortController) {
    const seconds =
      this.view.state?.policy.heartbeatSeconds ??
      this.room?.summary?.policy.heartbeatSeconds
    return seconds
      ? AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(seconds * 1000),
        ])
      : controller.signal
  }
  attach(provider: VideoSessionProvider) {
    if (this.provider === provider) return
    this.unsubscribe?.()
    this.provider = provider
    this.unsubscribe = provider.subscribe(this.event)
    if (!this.unsubscribeQueue) {
      this.unsubscribeQueue = recordingRevocations.subscribe(this.queueChanged)
      window.addEventListener('offline', this.offline)
      window.addEventListener('pagehide', this.pagehide)
      window.addEventListener('beforeunload', this.beforeUnload)
    }
    this.queueChanged()
    this.update({ supported: BrowserRecorder.mimeType() !== null })
  }
  private offline = () =>
    this.cancel(
      this.hasBuffer
        ? 'Você está offline. A captura e o envio foram interrompidos; não serão retomados automaticamente.'
        : 'Você está offline. A revogação pode ser solicitada, mas sua confirmação depende do retorno da conexão.',
    )
  private pagehide = () => this.dispose()
  private beforeUnload = (event: BeforeUnloadEvent) => {
    if (this.capturing || this.pending) {
      event.preventDefault()
      event.returnValue = ''
    }
  }
  updateRoom(room: VideoSnapshot) {
    if (this.closed) return
    const wasAvailable = this.available
    this.room = room
    if (this.available && !wasAvailable && room.summary) {
      this.normalEnd = false
      void this.refresh()
      clearInterval(this.poll)
      this.poll = setInterval(() => {
        void this.refresh()
      }, room.summary.policy.heartbeatSeconds * 1000)
    } else if (!this.available && wasAvailable) {
      clearInterval(this.poll)
      this.reading?.abort()
      if (!this.normalEnd)
        this.cancel(
          this.hasBuffer
            ? 'A gravação foi interrompida com a conexão. Confira o estado e inicie novamente se desejar.'
            : this.view.notice,
        )
    }
  }
  private queueChanged = () => {
    const entry = JSON.parse(recordingRevocations.snapshot(this.userId)) as {
      durable: boolean
    }
    const pendingRevocation = recordingRevocations.pending(
      this.userId,
      this.appointmentId,
      this.sessionId,
    )
    if (pendingRevocation && !this.view.pendingRevocation)
      this.cancel('Revogação solicitada. Aguardando confirmação da plataforma.')
    const before = this.view.pendingRevocation
    this.update({ pendingRevocation, durable: entry.durable })
    if (before && !pendingRevocation) {
      this.update({
        state: null,
        notice:
          'Revogação confirmada. Gravações e derivados estão bloqueados; a exclusão física segue a política da clínica.',
      })
      void this.refresh()
    }
  }
  private event = (event: VideoRoomEvent) => {
    if (event.type === 'transport-stopping') {
      const value = z.object({ reason: z.string() }).safeParse(event.payload)
      if (
        value.success &&
        ['user_left', 'professional_ended'].includes(value.data.reason)
      ) {
        this.normalEnd = true
        if (this.view.phase === 'recording') void this.stop()
      } else
        this.cancel(
          this.hasBuffer
            ? 'A gravação foi descartada porque a conexão ou a autorização terminou.'
            : this.view.notice,
        )
      return
    }
    if (event.type === 'recording-consent') {
      this.cancel(
        'O consentimento da gravação mudou. Confira o estado antes de iniciar novamente.',
      )
      this.update({ state: null })
    } else if (this.capturing && this.view.phase !== 'stopping') {
      const control = z
        .object({
          control: z.object({
            capture: z.object({ captureId: z.string() }).nullable(),
          }),
        })
        .safeParse(event.payload)
      if (
        control.success &&
        control.data.control.capture?.captureId !== this.captureId
      )
        this.cancel(
          'A captura não está mais autorizada. O buffer foi descartado.',
        )
    }
    void this.refresh()
  }
  private setLease(
    serverNow: string,
    expiresAt: string,
    elapsedRequestMs: number,
  ) {
    clearTimeout(this.lease)
    const remaining =
      Date.parse(expiresAt) - Date.parse(serverNow) - elapsedRequestMs
    if (remaining <= 0) {
      this.cancel(
        'A autorização de captura expirou. Confira o consentimento antes de iniciar novamente.',
      )
      return
    }
    this.lease = setTimeout(() => {
      if (this.capturing)
        this.cancel(
          'A autorização de captura expirou. O buffer foi descartado e não será retomado automaticamente.',
        )
      if (this.view.state)
        this.update({
          state: {
            ...this.view.state,
            control: { ...this.view.state.control, capture: null },
          },
        })
    }, remaining)
  }
  async refresh() {
    if (
      this.closed ||
      !this.available ||
      this.reading ||
      this.view.actionBusy ||
      this.view.phase === 'preparing'
    )
      return
    const controller = new AbortController(),
      version = this.version,
      sent = performance.now()
    this.reading = controller
    this.update({ loading: !this.view.state })
    try {
      if (this.view.phase === 'recording' && this.captureId && this.grantId) {
        const renewed = await recordings.control(
          this.appointmentId,
          this.sessionId,
          {
            action: 'renew',
            captureId: this.captureId,
            consentEventId: this.grantId,
          },
          this.signal(controller),
        )
        if (version !== this.version || controller.signal.aborted) return
        if (!renewed.control.capture) throw new ApiError(403, 'FORBIDDEN')
        this.setLease(
          renewed.serverNow,
          renewed.control.capture.expiresAt,
          performance.now() - sent,
        )
      }
      const state = await recordings.state(
        this.appointmentId,
        this.sessionId,
        this.signal(controller),
      )
      if (
        version !== this.version ||
        controller.signal.aborted ||
        !this.available ||
        this.view.pendingRevocation
      )
        return
      if (
        (!state.recordingAllowed ||
          (this.grantId && state.consent?.eventId !== this.grantId)) &&
        (this.capturing || this.pending)
      )
        this.cancel(
          'O consentimento não permite mais esta gravação. O buffer foi descartado.',
        )
      if (
        this.view.phase === 'recording' &&
        state.control.capture?.captureId !== this.captureId
      )
        this.cancel(
          'A captura não está mais ativa na plataforma. O buffer foi descartado.',
        )
      if (state.control.capture)
        this.setLease(
          state.serverNow,
          state.control.capture.expiresAt,
          performance.now() - sent,
        )
      this.update({ state, error: '' })
      if (
        this.role === 'professional' &&
        state.recordingAllowed &&
        this.view.phase === 'idle'
      )
        void this.loadItems()
    } catch (error) {
      if (version === this.version && !this.closed) {
        this.cancel(
          this.hasBuffer
            ? 'Não foi possível confirmar a autorização. A captura foi interrompida.'
            : '',
        )
        this.update({
          state: null,
          error:
            error instanceof ApiError && error.status === 409
              ? 'O termo de gravação ainda não está disponível. A chamada pode continuar sem gravar.'
              : 'Não foi possível consultar a gravação. Tente atualizar; a chamada pode continuar.',
        })
      }
    } finally {
      if (this.reading === controller) {
        this.reading = null
        this.update({ loading: false })
      }
    }
  }
  async requestConsent() {
    await this.perform((signal) =>
      recordings.control(
        this.appointmentId,
        this.sessionId,
        { action: 'request' },
        signal,
      ),
    )
  }
  async consent(accepted: boolean) {
    const state = this.view.state
    if (this.role !== 'patient' || !state || this.view.pendingRevocation) return
    await this.perform((signal) =>
      recordings.consent(
        this.appointmentId,
        this.sessionId,
        state.term.version,
        accepted,
        signal,
      ),
    )
  }
  private async perform(run: (signal: AbortSignal) => Promise<unknown>) {
    if (
      !this.available ||
      this.view.actionBusy ||
      this.capturing ||
      this.view.pendingRevocation
    )
      return
    const controller = new AbortController(),
      version = this.version
    this.action = controller
    this.update({ actionBusy: true, error: '', notice: '' })
    try {
      await run(this.signal(controller))
    } catch (error) {
      if (version === this.version)
        this.update({
          error:
            error instanceof ApiError
              ? error.message
              : 'Não foi possível confirmar. Tente novamente.',
        })
    } finally {
      if (this.action === controller) {
        this.action = null
        this.update({ actionBusy: false })
        void this.refresh()
      }
    }
  }
  async start() {
    if (
      this.closed ||
      !this.available ||
      this.role !== 'professional' ||
      this.view.phase !== 'idle' ||
      this.view.actionBusy ||
      this.view.pendingRevocation ||
      !this.view.state?.recordingAllowed ||
      !this.room?.local ||
      !this.room.remote ||
      this.room.phase !== 'connected'
    )
      return
    if (!BrowserRecorder.mimeType()) {
      this.update({ error: failureMessage.unsupported })
      return
    }
    const controller = new AbortController(),
      version = ++this.version
    this.action = controller
    this.update({
      phase: 'preparing',
      actionBusy: true,
      error: '',
      notice: '',
      elapsedMs: 0,
      bytes: 0,
    })
    try {
      const state = await recordings.state(
        this.appointmentId,
        this.sessionId,
        this.signal(controller),
      )
      if (!state.recordingAllowed || !state.consent)
        throw new ApiError(403, 'FORBIDDEN')
      if (version !== this.version || controller.signal.aborted) return
      this.anchor = {
        server: Date.parse(state.serverNow),
        local: performance.now(),
      }
      this.grantId = state.consent.eventId
      this.captureId = crypto.randomUUID()
      this.update({ state })
      const recorder = new BrowserRecorder(state.policy, {
        progress: (elapsedMs, bytes) => {
          if (version === this.version) this.update({ elapsedMs, bytes })
        },
        failed: (reason) => {
          if (version === this.version) this.cancel(failureMessage[reason])
        },
        limit: (clip, reason) => {
          if (version === this.version) {
            if (clip && this.view.phase === 'recording')
              void this.saveClip(clip, version)
            else this.cancel(failureMessage[reason])
          }
        },
      })
      this.recorder = recorder
      await recorder.start(this.room.local, this.room.remote)
      if (version !== this.version || controller.signal.aborted) {
        recorder.discard()
        return
      }
      this.update({ localRecording: true })
      const sent = performance.now()
      const control = await recordings.control(
        this.appointmentId,
        this.sessionId,
        {
          action: 'start',
          captureId: this.captureId,
          consentEventId: this.grantId,
        },
        this.signal(controller),
      )
      if (version !== this.version || controller.signal.aborted) {
        recorder.discard()
        return
      }
      if (
        !control.control.capture ||
        control.control.capture.captureId !== this.captureId
      )
        throw new ApiError(403, 'FORBIDDEN')
      this.setLease(
        control.serverNow,
        control.control.capture.expiresAt,
        performance.now() - sent,
      )
      if (version === this.version)
        this.update({
          phase: 'recording',
          state: { ...state, control: control.control },
        })
    } catch (error) {
      if (version === this.version)
        this.cancel(
          error instanceof ApiError
            ? error.message
            : failureMessage.unavailable,
        )
    } finally {
      if (this.action === controller) {
        this.action = null
        this.update({ actionBusy: false })
      }
    }
  }
  async stop() {
    if (this.view.phase !== 'recording' || !this.recorder) return
    const version = this.version
    this.update({ phase: 'stopping', localRecording: false })
    const clip = await this.recorder.finish()
    if (version !== this.version) return
    if (clip) await this.saveClip(clip, version)
    else
      this.cancel(
        'A gravação não gerou um arquivo válido dentro dos limites e foi descartada.',
      )
  }
  private stopControl() {
    const captureId = this.captureId,
      consentEventId = this.grantId
    this.captureId = null
    clearTimeout(this.lease)
    if (this.view.state)
      this.update({
        state: {
          ...this.view.state,
          control: { ...this.view.state.control, capture: null },
        },
      })
    if (captureId && consentEventId && navigator.onLine) {
      const timeout = this.view.state?.policy.heartbeatSeconds
      void recordings
        .control(
          this.appointmentId,
          this.sessionId,
          { action: 'stop', captureId, consentEventId },
          timeout ? AbortSignal.timeout(timeout * 1000) : undefined,
        )
        .catch(() => undefined)
    }
  }
  private async saveClip(clip: RecordingClip, version: number) {
    if (version !== this.version || !this.grantId || !this.anchor) return
    this.update({ phase: 'stopping', localRecording: false })
    this.stopControl()
    const startedAt = new Date(
      this.anchor.server + clip.started - this.anchor.local,
    ).toISOString()
    const stoppedAt = new Date(
      this.anchor.server + clip.stopped - this.anchor.local,
    ).toISOString()
    this.recorder = null
    const hash = await crypto.subtle.digest(
      'SHA-256',
      await clip.blob.arrayBuffer(),
    )
    if (version !== this.version) return
    const sha256 = [...new Uint8Array(hash)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('')
    this.pending = {
      clip,
      consentEventId: this.grantId,
      startedAt,
      stoppedAt,
      sha256,
    }
    await this.upload(false)
  }
  async upload(retry = true) {
    const pending = this.pending
    if (
      !pending ||
      this.closed ||
      this.view.pendingRevocation ||
      this.view.phase === 'uploading'
    )
      return
    const version = this.version,
      controller = new AbortController()
    this.action = controller
    this.update({ phase: 'uploading', error: '', actionBusy: true })
    try {
      let alreadyStored = false
      if (retry) {
        const rows = await recordings.list(
          this.appointmentId,
          this.sessionId,
          this.signal(controller),
        )
        alreadyStored = rows.items.some(
          (item) =>
            item.file.sha256 === pending.sha256 &&
            item.startedAt === pending.startedAt &&
            item.stoppedAt === pending.stoppedAt,
        )
      }
      if (!alreadyStored)
        await recordings.upload(
          this.appointmentId,
          this.sessionId,
          pending.clip.blob,
          {
            consentEventId: pending.consentEventId,
            startedAt: pending.startedAt,
            stoppedAt: pending.stoppedAt,
            sha256: pending.sha256,
          },
          controller.signal,
        )
      if (version !== this.version || controller.signal.aborted) return
      this.pending = null
      this.grantId = null
      this.update({
        phase: 'idle',
        bytes: 0,
        notice:
          'Gravação recebida. Material auxiliar, separado da evolução clínica.',
      })
      await this.loadItems()
    } catch (error) {
      if (version !== this.version || controller.signal.aborted) return
      if (
        error instanceof ApiError &&
        [401, 403, 404, 409, 410, 422].includes(error.status)
      )
        this.cancel(
          'A plataforma recusou a gravação por autorização, estado ou formato. O buffer foi descartado.',
        )
      else
        this.update({
          phase: 'upload_failed',
          error:
            'O envio não foi confirmado. O arquivo permanece somente na memória desta página; tente novamente ou descarte.',
        })
    } finally {
      if (this.action === controller) {
        this.action = null
        this.update({ actionBusy: false })
      }
    }
  }
  async loadItems() {
    if (
      this.role !== 'professional' ||
      this.closed ||
      this.view.pendingRevocation
    )
      return
    const version = this.version
    try {
      const page = await recordings.list(this.appointmentId, this.sessionId)
      if (version === this.version)
        this.update({ items: page.items, itemsError: '' })
    } catch {
      if (version === this.version)
        this.update({
          items: [],
          itemsError:
            'Não há gravações disponíveis para este acesso. Atualize para conferir novamente.',
        })
    }
  }
  revoke() {
    if (
      this.role !== 'patient' ||
      !this.view.state ||
      this.view.state.status !== 'accepted'
    )
      return
    const retrySeconds = this.view.state.policy.retrySeconds
    this.cancel('Revogação solicitada. Aguardando confirmação da plataforma.')
    recordingRevocations.enqueue(this.userId, {
      appointmentId: this.appointmentId,
      sessionId: this.sessionId,
      retrySeconds,
    })
  }
  cancel(message = 'Buffer da gravação descartado.') {
    this.version++
    this.action?.abort()
    this.action = null
    this.reading?.abort()
    this.reading = null
    this.recorder?.discard()
    this.recorder = null
    this.pending = null
    this.stopControl()
    this.grantId = null
    this.update({
      phase: 'idle',
      localRecording: false,
      loading: false,
      actionBusy: false,
      bytes: 0,
      items: [],
      notice: message,
      ...(this.view.state
        ? {
            state: {
              ...this.view.state,
              control: { ...this.view.state.control, capture: null },
            },
          }
        : {}),
    })
  }
  dispose() {
    this.cancel('')
    this.closed = true
    this.unsubscribe?.()
    this.unsubscribeQueue?.()
    clearInterval(this.poll)
    clearTimeout(this.lease)
    window.removeEventListener('offline', this.offline)
    window.removeEventListener('pagehide', this.pagehide)
    window.removeEventListener('beforeunload', this.beforeUnload)
  }
}
