import { createHash, randomUUID } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer } from 'ws'
import type {
  AuditContext,
  AuditWriter,
} from '../../application/ports/audit-writer'
import type {
  VideoIdentity,
  VideoPolicy,
  VideoSessionProvider,
  VideoSignal,
} from '../../application/ports/video-sessions'
import type { ManageVideoSessions } from '../../application/use-cases/manage-video-sessions'
import { videoSignalSchema } from '../../shared/infra/http/contracts/video-sessions'

type Peer = {
  socket: WebSocket
  identity: VideoIdentity
  alive: boolean
  failed: boolean
  seq: number
  window: number
  count: number
  queued: number
  chain: Promise<void>
  context: AuditContext
}

/** Signaling only: the protocol has no binary/media message. One process owns the sockets. */
export class WsVideoSessionProvider implements VideoSessionProvider {
  private readonly wss: WebSocketServer
  private readonly peers = new Map<string, Peer>()
  private readonly pending = new Set<Promise<unknown>>()
  private service?: ManageVideoSessions
  private server?: Server
  private stopping = false
  private heartbeat?: ReturnType<typeof setInterval>
  private reconcile?: ReturnType<typeof setInterval>
  private reconciling = false

  constructor(
    private readonly policy: VideoPolicy,
    private readonly origins: string[],
    private readonly audit: AuditWriter,
  ) {
    this.wss = new WebSocketServer({
      noServer: true,
      maxPayload: policy.signalMaxBytes,
      perMessageDeflate: false,
    })
    this.wss.on('error', () => this.closeAll('transport_unavailable'))
  }
  bind(service: ManageVideoSessions) {
    this.service = service
  }
  private track(task: Promise<unknown>) {
    this.pending.add(task)
    void task.then(
      () => this.pending.delete(task),
      () => this.pending.delete(task),
    )
  }
  private context(req?: IncomingMessage): AuditContext {
    return {
      requestId: randomUUID(),
      actorRoles: [],
      originIp: req?.socket.remoteAddress,
      originClient: 'websocket',
      authorizationBasis: 'teleconsult:ticket',
    }
  }
  private async denied(
    context: AuditContext,
    reason: string,
    identity?: VideoIdentity,
  ) {
    await this.audit.append({
      ...context,
      actorUserId: identity?.userId,
      actorRoles: identity ? [identity.role] : [],
      action: 'video.access_denied',
      resourceType: 'VideoSession',
      resourceId: identity?.videoSessionId ?? 'signal',
      metadata: { reasonCode: reason },
    })
  }
  private reject(socket: Duplex) {
    if (!socket.destroyed)
      socket.end(
        'HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n',
      )
  }
  private upgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    this.track(this.accept(req, socket, head).catch(() => this.reject(socket)))
  }
  private async accept(req: IncomingMessage, socket: Duplex, head: Buffer) {
    const context = this.context(req)
    try {
      const url = new URL(req.url ?? '/', 'http://localhost')
      if (
        this.stopping ||
        !this.service ||
        url.pathname !== '/v1/teleconsultations/signal' ||
        !this.origins.includes(req.headers.origin ?? '')
      )
        throw new Error('origin_or_path')
      const tickets = url.searchParams.getAll('ticket')
      if (
        tickets.length !== 1 ||
        [...url.searchParams.keys()].some((k) => k !== 'ticket')
      )
        throw new Error('ticket')
      const cookies = (req.headers.cookie ?? '')
        .split(';')
        .map((part) => part.trim())
        .filter((part) => part.startsWith('vp_csrf='))
      if (cookies.length !== 1) throw new Error('cookie')
      const csrf = decodeURIComponent(cookies[0].slice('vp_csrf='.length))
      if (!/^[A-Za-z0-9_-]{43}$/.test(csrf)) throw new Error('cookie')
      const claim = await this.service.claim(
        tickets[0],
        createHash('sha256').update(csrf).digest('hex'),
        context,
      )
      if (this.stopping || socket.destroyed) {
        await this.service.disconnected(claim.identity, context)
        return this.reject(socket)
      }
      this.wss.handleUpgrade(req, socket, head, (ws) => {
        const previous = this.peers.get(claim.identity.participantId)
        if (previous)
          this.closeMember(
            previous.identity.participantId,
            previous.identity.connectionId,
            'connection_replaced',
          )
        const peer: Peer = {
          socket: ws,
          identity: claim.identity,
          alive: true,
          failed: false,
          seq: 0,
          window: Date.now(),
          count: 0,
          queued: 0,
          chain: Promise.resolve(),
          context,
        }
        this.peers.set(claim.identity.participantId, peer)
        ws.on('pong', () => {
          peer.alive = true
        })
        ws.on('error', () => ws.terminate())
        ws.on('message', (data, binary) => {
          if (peer.failed || ws.readyState !== WebSocket.OPEN) return
          const now = Date.now()
          if (now - peer.window >= 1000) {
            peer.window = now
            peer.count = 0
          }
          if (
            binary ||
            ++peer.count > this.policy.signalMessagesPerSecond ||
            ++peer.queued > this.policy.signalMessagesPerSecond
          ) {
            this.track(this.fail(peer, 'message_limit'))
            return
          }
          // Parse before queueing; raw SDP/ICE is neither logged nor persisted.
          let message: VideoSignal
          try {
            message = videoSignalSchema.parse(JSON.parse(data.toString()))
            if (message.seq <= peer.seq) throw new Error('sequence')
            peer.seq = message.seq
          } catch {
            this.track(this.fail(peer, 'invalid_message'))
            return
          }
          peer.chain = peer.chain
            .then(async () => {
              if (ws.readyState !== WebSocket.OPEN || this.stopping) return
              try {
                await this.service?.signal(peer.identity, message, context)
              } catch {
                await this.fail(peer, 'authorization_or_state')
              }
            })
            .finally(() => {
              peer.queued--
            })
          this.track(peer.chain)
        })
        ws.on('close', () => {
          if (this.peers.get(peer.identity.participantId) === peer)
            this.peers.delete(peer.identity.participantId)
          this.track(
            (
              this.service?.disconnected(peer.identity, context) ??
              Promise.resolve()
            ).catch(() =>
              this.closeSession(
                peer.identity.videoSessionId,
                'authorization_unavailable',
              ),
            ),
          )
        })
        this.notify(claim.identity.videoSessionId, 'join', claim.state)
      })
    } catch {
      this.reject(socket)
      await this.denied(context, 'handshake_rejected')
    }
  }
  private async fail(peer: Peer, reason: string) {
    if (peer.failed) return
    peer.failed = true
    // Close first, even if the audit sink is unavailable.
    this.closeMember(
      peer.identity.participantId,
      peer.identity.connectionId,
      reason,
    )
    try {
      await this.denied(peer.context, reason, peer.identity)
    } catch {
      /* Fail closed. */
    }
  }
  attach(server: Server) {
    if (this.server || this.stopping)
      throw new Error('Transporte de vídeo já iniciado/encerrado.')
    if (!this.policy.enabled) return
    this.server = server
    server.on('upgrade', this.upgrade)
    this.heartbeat = setInterval(() => {
      for (const peer of this.peers.values()) {
        if (!peer.alive) {
          peer.socket.terminate()
          continue
        }
        peer.alive = false
        if (peer.socket.readyState === WebSocket.OPEN) peer.socket.ping()
      }
    }, this.policy.heartbeatSeconds * 1000)
    this.heartbeat.unref()
    this.reconcile = setInterval(() => {
      if (this.reconciling || !this.service) return
      this.reconciling = true
      this.track(
        this.service
          .reconcile(this.context())
          .catch(() => this.closeAll('authorization_unavailable'))
          .finally(() => {
            this.reconciling = false
          }),
      )
    }, this.policy.revalidateIntervalMs)
    this.reconcile.unref()
  }
  private send(peer: Peer, data: unknown) {
    if (peer.socket.readyState !== WebSocket.OPEN) return
    const json = JSON.stringify(data)
    if (
      peer.socket.bufferedAmount + Buffer.byteLength(json) >
      this.policy.signalMaxBufferedBytes
    ) {
      peer.socket.terminate()
      return
    }
    peer.socket.send(json, (error) => {
      if (error) peer.socket.terminate()
    })
  }
  relay(identity: VideoIdentity, signal: VideoSignal) {
    for (const peer of this.peers.values())
      if (
        peer.identity.videoSessionId === identity.videoSessionId &&
        peer.identity.participantId !== identity.participantId
      )
        this.send(peer, { ...signal, at: new Date().toISOString() })
  }
  connected(participantId: string, connectionId: string) {
    const peer = this.peers.get(participantId)
    return (
      peer?.identity.connectionId === connectionId &&
      peer.socket.readyState === WebSocket.OPEN
    )
  }
  notify(
    sessionId: string,
    event:
      | 'join'
      | 'connection-state'
      | 'leave'
      | 'recording-consent'
      | 'recording-state',
    data: Record<string, unknown>,
  ) {
    for (const peer of this.peers.values())
      if (peer.identity.videoSessionId === sessionId)
        this.send(peer, {
          type: event,
          sessionId,
          participantId: peer.identity.participantId,
          seq: 0,
          at: new Date().toISOString(),
          payload: data,
        })
  }
  closeMember(participantId: string, connectionId: string, reason: string) {
    const peer = this.peers.get(participantId)
    if (!peer || peer.identity.connectionId !== connectionId) return
    this.send(peer, {
      type: 'leave',
      sessionId: peer.identity.videoSessionId,
      participantId,
      seq: 0,
      at: new Date().toISOString(),
      payload: { reason },
    })
    // terminate bounds shutdown and prevents slow peers holding resources.
    peer.socket.terminate()
  }
  closeSession(sessionId: string, reason: string) {
    for (const peer of this.peers.values())
      if (peer.identity.videoSessionId === sessionId)
        this.closeMember(
          peer.identity.participantId,
          peer.identity.connectionId,
          reason,
        )
  }
  private closeAll(reason: string) {
    for (const peer of this.peers.values())
      this.closeMember(
        peer.identity.participantId,
        peer.identity.connectionId,
        reason,
      )
  }
  async close() {
    if (this.stopping) {
      await Promise.allSettled([...this.pending])
      return
    }
    this.stopping = true
    if (this.server) this.server.off('upgrade', this.upgrade)
    clearInterval(this.heartbeat)
    clearInterval(this.reconcile)
    this.closeAll('server_shutdown')
    await new Promise<void>((resolve) => this.wss.close(() => resolve()))
    // close callbacks can add disconnect transactions while the server drains.
    while (this.pending.size) await Promise.allSettled([...this.pending])
  }
}
