import type { RecordingPolicy } from '@/services/recordings'
import { normalizeRecordedWebm } from './normalize-webm'

export type RecordingClip = {
  blob: Blob
  started: number
  stopped: number
}
export type RecorderFailure =
  | 'unsupported'
  | 'unavailable'
  | 'source_lost'
  | 'size'
  | 'duration'
export type RecorderCallbacks = {
  progress: (elapsedMs: number, bytes: number) => void
  limit: (clip: RecordingClip | null, reason: 'size' | 'duration') => void
  failed: (reason: RecorderFailure) => void
}
/** Owns recording outputs only. Input tracks belong to the call and are never stopped here. */
export class BrowserRecorder {
  private recorder: MediaRecorder | null = null
  private output: MediaStream | null = null
  private audio: AudioContext | null = null
  private sources: MediaStreamAudioSourceNode[] = []
  private videos: HTMLVideoElement[] = []
  private inputs: MediaStreamTrack[] = []
  private frame: ReturnType<typeof setInterval> | undefined
  private deadline: ReturnType<typeof setTimeout> | undefined
  private tick: ReturnType<typeof setInterval> | undefined
  private readonly abort = new AbortController()
  private chunks: Blob[] = []
  private bytes = 0
  private started = 0
  private stopped = 0
  private keep = false
  private closed = false
  private discarded = false
  private finishing: Promise<RecordingClip | null> | null = null
  private resolveFinish: ((value: RecordingClip | null) => void) | null = null

  constructor(
    private readonly policy: RecordingPolicy,
    private readonly callbacks: RecorderCallbacks,
  ) {}

  static mimeType(): string | null {
    if (
      typeof MediaRecorder === 'undefined' ||
      typeof MediaRecorder.isTypeSupported !== 'function' ||
      typeof AudioContext === 'undefined' ||
      typeof HTMLCanvasElement === 'undefined' ||
      typeof HTMLCanvasElement.prototype.captureStream !== 'function'
    )
      return null
    return (
      [
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp9,opus',
        'video/webm',
      ].find((type) => MediaRecorder.isTypeSupported(type)) ?? null
    )
  }
  private async bounded<T>(promise: Promise<T>): Promise<T> {
    const signal = AbortSignal.any([
      this.abort.signal,
      AbortSignal.timeout(this.policy.heartbeatSeconds * 1000),
    ])
    signal.throwIfAborted()
    return new Promise<T>((resolve, reject) => {
      const aborted = () => reject(signal.reason)
      signal.addEventListener('abort', aborted, { once: true })
      promise
        .then(resolve, reject)
        .finally(() => signal.removeEventListener('abort', aborted))
    })
  }
  async start(local: MediaStream, remote: MediaStream): Promise<number> {
    if (this.closed || this.recorder) throw new Error('Captura já utilizada.')
    const mimeType = BrowserRecorder.mimeType()
    if (!mimeType)
      throw new Error('Gravação WebM indisponível neste navegador.')
    try {
      for (const stream of [local, remote]) {
        if (
          !stream.getAudioTracks().some((t) => t.readyState === 'live') ||
          !stream.getVideoTracks().some((t) => t.readyState === 'live')
        )
          throw new Error('Aguarde áudio e vídeo de ambos os participantes.')
      }
      this.inputs = [...local.getTracks(), ...remote.getTracks()]
      for (const track of this.inputs)
        track.addEventListener('ended', this.sourceLost)
      this.audio = new AudioContext()
      const destination = this.audio.createMediaStreamDestination()
      // Retain outputs before any await so cancellation also cleans partial preparation.
      this.output = new MediaStream(destination.stream.getAudioTracks())
      for (const stream of [local, remote]) {
        const source = this.audio.createMediaStreamSource(
          new MediaStream(stream.getAudioTracks()),
        )
        source.connect(destination)
        this.sources.push(source)
        const video = document.createElement('video')
        video.muted = true
        video.playsInline = true
        video.srcObject = stream
        this.videos.push(video)
      }
      await this.bounded(this.audio.resume())
      await this.bounded(Promise.all(this.videos.map((video) => video.play())))
      this.abort.signal.throwIfAborted()
      if (this.audio.state !== 'running')
        throw new Error('Áudio da gravação indisponível.')
      const canvas = document.createElement('canvas')
      canvas.width = 1280
      canvas.height = 720
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Imagem da gravação indisponível.')
      const draw = () => {
        context.fillStyle = '#121413'
        context.fillRect(0, 0, canvas.width, canvas.height)
        this.videos.forEach((video, index) => {
          if (video.readyState < 2 || !video.videoWidth || !video.videoHeight)
            return
          const scale = Math.min(
            640 / video.videoWidth,
            720 / video.videoHeight,
          )
          const width = video.videoWidth * scale,
            height = video.videoHeight * scale
          context.drawImage(
            video,
            index * 640 + (640 - width) / 2,
            (720 - height) / 2,
            width,
            height,
          )
        })
      }
      draw()
      for (const track of canvas.captureStream(15).getVideoTracks())
        this.output.addTrack(track)
      this.frame = setInterval(draw, 1000 / 15)
      const recorder = new MediaRecorder(this.output, { mimeType })
      this.recorder = recorder
      recorder.ondataavailable = (event) => {
        if (this.closed || !event.data.size) return
        if (this.bytes + event.data.size > this.policy.maxBytes) {
          this.discard()
          this.callbacks.limit(null, 'size')
          return
        }
        this.chunks.push(event.data)
        this.bytes += event.data.size
        if (this.started)
          this.callbacks.progress(performance.now() - this.started, this.bytes)
      }
      recorder.onerror = () => {
        if (!this.closed) {
          this.discard()
          this.callbacks.failed('unavailable')
        }
      }
      recorder.onstop = () => {
        void this.complete()
      }
      await this.bounded(
        new Promise<void>((resolve, reject) => {
          recorder.onstart = () => {
            this.started = performance.now()
            resolve()
          }
          try {
            recorder.start(1000)
          } catch (error) {
            reject(error)
          }
        }),
      )
      this.abort.signal.throwIfAborted()
      const maxMs = this.policy.maxMinutes * 60000
      const margin = Math.min(
        maxMs / 2,
        this.policy.durationToleranceSeconds * 1000,
      )
      this.deadline = setTimeout(
        () => {
          void this.finish().then((clip) =>
            this.callbacks.limit(clip, 'duration'),
          )
        },
        Math.max(1, maxMs - margin),
      )
      this.tick = setInterval(
        () =>
          this.callbacks.progress(performance.now() - this.started, this.bytes),
        1000,
      )
      return this.started
    } catch (error) {
      this.discard()
      throw error
    }
  }
  private sourceLost = () => {
    if (!this.closed && !this.keep) {
      this.discard()
      this.callbacks.failed('source_lost')
    }
  }
  finish(): Promise<RecordingClip | null> {
    if (this.closed) return Promise.resolve(null)
    if (this.finishing) return this.finishing
    if (!this.recorder || this.recorder.state === 'inactive' || !this.started) {
      this.discard()
      return Promise.resolve(null)
    }
    this.stopped = performance.now()
    this.keep = true
    this.finishing = new Promise((resolve) => {
      this.resolveFinish = resolve
    })
    clearTimeout(this.deadline)
    clearInterval(this.tick)
    this.recorder.stop()
    return this.finishing
  }
  private async complete() {
    const duration = this.stopped - this.started
    const valid =
      this.keep &&
      duration > 0 &&
      duration <= this.policy.maxMinutes * 60000 &&
      this.bytes > 0 &&
      this.bytes <= this.policy.maxBytes
    let clip = valid
      ? {
          blob: new Blob(this.chunks, { type: 'video/webm' }),
          started: this.started,
          stopped: this.stopped,
        }
      : null
    const resolve = this.resolveFinish
    this.keep = false
    this.chunks = []
    this.cleanup()
    this.closed = true
    if (clip) {
      try {
        const blob = await normalizeRecordedWebm(clip.blob, duration)
        clip =
          this.discarded || blob.size > this.policy.maxBytes
            ? null
            : { ...clip, blob }
      } catch {
        clip = null
      }
    }
    if (this.resolveFinish === resolve) this.resolveFinish = null
    resolve?.(clip)
  }
  discard() {
    this.discarded = true
    this.keep = false
    this.closed = true
    this.abort.abort()
    this.chunks = []
    this.bytes = 0
    if (this.recorder) {
      this.recorder.ondataavailable = null
      this.recorder.onstop = null
      this.recorder.onerror = null
      this.recorder.onstart = null
      if (this.recorder.state !== 'inactive') this.recorder.stop()
    }
    this.cleanup()
    this.resolveFinish?.(null)
    this.resolveFinish = null
    this.finishing = null
  }
  private cleanup() {
    clearInterval(this.frame)
    clearInterval(this.tick)
    clearTimeout(this.deadline)
    for (const track of this.inputs)
      track.removeEventListener('ended', this.sourceLost)
    this.inputs = []
    for (const video of this.videos) {
      video.pause()
      video.srcObject = null
    }
    this.videos = []
    for (const source of this.sources) source.disconnect()
    this.sources = []
    for (const track of this.output?.getTracks() ?? []) track.stop()
    this.output = null
    if (this.audio) void this.audio.close().catch(() => undefined)
    this.audio = null
    if (this.recorder) {
      this.recorder.ondataavailable = null
      this.recorder.onstop = null
      this.recorder.onerror = null
      this.recorder.onstart = null
    }
    this.recorder = null
  }
}
