import { z } from 'zod'
import { recordings } from '@/services/recordings'

const intentSchema = z.strictObject({
  appointmentId: z.uuid(),
  sessionId: z.uuid(),
  requestedAt: z.iso.datetime(),
  retrySeconds: z.number().int().min(1).max(3600),
})
export type RevocationIntent = z.infer<typeof intentSchema>
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type Entry = { items: RevocationIntent[]; durable: boolean }
/** Persists control intents only. Never stores media, consent grants, terms or credentials. */
export class RecordingRevocationQueue {
  private readonly cache = new Map<string, Entry>()
  private readonly listeners = new Set<() => void>()
  private current: string | null = null
  private epoch = 0
  private busy = false
  private request: AbortController | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  constructor(
    private readonly storage: () => StoragePort | null,
    private readonly online: () => boolean,
    private readonly revoke = recordings.revoke,
  ) {}
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  private changed() {
    for (const listener of this.listeners) listener()
  }
  private key(userId: string) {
    return `vp-recording-revocations:${z.uuid().parse(userId)}`
  }
  private read(userId: string): Entry {
    const cached = this.cache.get(userId)
    if (cached) return cached
    let entry: Entry = { items: [], durable: true }
    try {
      const storage = this.storage()
      if (!storage) entry.durable = false
      const raw = storage?.getItem(this.key(userId))
      if (raw) {
        const parsed = z.array(intentSchema).safeParse(JSON.parse(raw))
        if (parsed.success) entry.items = parsed.data
        else entry.durable = false
      }
    } catch {
      entry = { items: [], durable: false }
    }
    this.cache.set(userId, entry)
    return entry
  }
  snapshot(userId: string): string {
    return JSON.stringify(this.read(userId))
  }
  pending(userId: string, appointmentId: string, sessionId: string) {
    return this.read(userId).items.some(
      (item) =>
        item.appointmentId === appointmentId && item.sessionId === sessionId,
    )
  }
  private save(userId: string, items: RevocationIntent[]) {
    let durable = true
    try {
      const storage = this.storage()
      if (!storage) durable = false
      else if (items.length)
        storage.setItem(this.key(userId), JSON.stringify(items))
      else storage.removeItem(this.key(userId))
    } catch {
      durable = false
    }
    this.cache.set(userId, { items, durable })
    this.changed()
  }
  enqueue(userId: string, input: Omit<RevocationIntent, 'requestedAt'>) {
    const item = intentSchema.parse({
      ...input,
      requestedAt: new Date().toISOString(),
    })
    const items = this.read(userId).items
    if (
      !items.some(
        (prior) =>
          prior.appointmentId === item.appointmentId &&
          prior.sessionId === item.sessionId,
      )
    )
      this.save(userId, [...items, item])
    void this.flush()
  }
  reload(userId: string) {
    const previous = this.cache.get(userId)
    this.cache.delete(userId)
    const entry = this.read(userId)
    // Storage failure must never erase a withdrawal still held in memory.
    if (previous && !previous.durable) {
      for (const intent of previous.items)
        if (
          !entry.items.some(
            (item) =>
              item.appointmentId === intent.appointmentId &&
              item.sessionId === intent.sessionId,
          )
        )
          entry.items.push(intent)
      entry.durable = false
    }
    this.changed()
    void this.flush()
  }
  activate(userId: string | null) {
    if (userId === this.current) return
    this.epoch++
    this.current = userId
    this.request?.abort()
    clearTimeout(this.timer)
    if (userId) {
      this.read(userId)
      void this.flush()
    }
  }
  async flush() {
    const userId = this.current
    if (!userId || this.busy) return
    clearTimeout(this.timer)
    const first = this.read(userId).items[0]
    if (!first) return
    if (!this.online()) {
      this.timer = setTimeout(() => {
        void this.flush()
      }, first.retrySeconds * 1000)
      return
    }
    const epoch = this.epoch
    this.busy = true
    try {
      for (const item of [...this.read(userId).items]) {
        if (this.current !== userId || epoch !== this.epoch || !this.online())
          return
        const request = new AbortController()
        this.request = request
        const timeout = setTimeout(
          () => request.abort(),
          item.retrySeconds * 1000,
        )
        try {
          await this.revoke(item.appointmentId, item.sessionId, request.signal)
          if (
            request.signal.aborted ||
            this.current !== userId ||
            epoch !== this.epoch
          )
            return
          this.save(
            userId,
            this.read(userId).items.filter(
              (candidate) =>
                candidate.appointmentId !== item.appointmentId ||
                candidate.sessionId !== item.sessionId,
            ),
          )
        } catch {
          // Only a validated successful response confirms withdrawal. Keep 401/403/409/503 pending.
          break
        } finally {
          clearTimeout(timeout)
          if (this.request === request) this.request = null
        }
      }
    } finally {
      this.busy = false
      if (epoch !== this.epoch) {
        void this.flush()
      } else if (this.current === userId && this.read(userId).items.length) {
        const retry = this.read(userId).items[0]?.retrySeconds
        if (retry)
          this.timer = setTimeout(() => {
            void this.flush()
          }, retry * 1000)
      }
    }
  }
}
export const recordingRevocations = new RecordingRevocationQueue(
  () => (typeof window === 'undefined' ? null : window.localStorage),
  () => typeof navigator !== 'undefined' && navigator.onLine,
)
