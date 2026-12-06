import { createHmac } from 'node:crypto'
import type { VideoIceServers } from '../../application/ports/video-sessions'

// coturn TURN REST credentials; the shared secret never leaves this adapter.
export class CoturnCredentials implements VideoIceServers {
  constructor(
    private readonly urls: readonly string[],
    private readonly secret: string | null,
  ) {}
  issue(scopeId: string, expiresAt: Date) {
    const stun = this.urls.filter((url) => /^stuns?:/.test(url))
    const turn = this.urls.filter((url) => /^turns?:/.test(url))
    const items: Array<{
      urls: string[]
      username?: string
      credential?: string
    }> = []
    if (stun.length) items.push({ urls: stun })
    if (turn.length && this.secret) {
      const username = `${Math.floor(expiresAt.getTime() / 1000)}:${scopeId}`
      const credential = createHmac('sha1', this.secret)
        .update(username)
        .digest('base64')
      items.push({ urls: turn, username, credential })
    }
    return items
  }
}
