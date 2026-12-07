import type { Principal } from '../../domain/rules/access'
import { teleconsultConsentStatus } from '../../domain/rules/teleconsult-consent'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext } from '../ports/audit-writer'
import type { OpaqueTokens } from '../ports/passwords'
import type {
  VideoCapabilities,
  VideoIceServers,
  VideoIdentity,
  VideoMember,
  VideoPolicy,
  VideoRoom,
  VideoSessionProvider,
  VideoSessionStore,
  VideoSignal,
  VideoTransaction,
} from '../ports/video-sessions'
import { authorizeTeleconsultParticipant } from './authorize-teleconsult-participant'
import {
  isNormalVideoCompletion,
  isVideoRoomCurrent,
} from './authorize-video-room'

export class ManageVideoSessions {
  constructor(
    private readonly store: VideoSessionStore,
    private readonly provider: VideoSessionProvider,
    private readonly tokens: OpaqueTokens,
    private readonly ice: VideoIceServers,
    private readonly policy: VideoPolicy,
    private readonly legalAdultAgeYears: number,
    private readonly nextId: () => string,
    private readonly now = () => new Date(),
  ) {}

  publicPolicy() {
    const p = this.policy
    return {
      ticketTtlSeconds: p.ticketTtlSeconds,
      sessionTtlMinutes: p.sessionTtlMinutes,
      pretestMaxAgeSeconds: p.pretestMaxAgeSeconds,
      minUploadMbps: p.minUploadMbps,
      minDownloadMbps: p.minDownloadMbps,
      reconnectSeconds: p.reconnectSeconds,
      heartbeatSeconds: p.heartbeatSeconds,
      signalMaxBytes: p.signalMaxBytes,
      signalMessagesPerSecond: p.signalMessagesPerSecond,
      signalMaxBufferedBytes: p.signalMaxBufferedBytes,
      probeBytes: p.probeBytes,
    }
  }
  private enabled() {
    if (!this.policy.enabled) throw new ApplicationError('SERVICE_UNAVAILABLE')
  }
  private authority(tx: VideoTransaction, command = false) {
    return authorizeTeleconsultParticipant(
      tx.context,
      command,
      this.legalAdultAgeYears,
      this.now(),
    )
  }
  private accepted(tx: VideoTransaction) {
    const c = tx.context
    if (!c.term || !c.appointment)
      throw new ApplicationError('CONSENT_REQUIRED')
    const status = teleconsultConsentStatus(
      c.latest,
      c.term.version,
      c.appointment.version,
    )
    if (status !== 'accepted')
      throw new ApplicationError(
        status === 'outdated' ? 'CONFLICT' : 'FORBIDDEN',
      )
    if (!c.latest) throw new ApplicationError('FORBIDDEN')
    return c.latest
  }
  private async current(tx: VideoTransaction, room: VideoRoom) {
    return isVideoRoomCurrent(tx, room, this.now())
  }
  private async ended(
    tx: VideoTransaction,
    room: VideoRoom,
    reason: string,
    context: AuditContext,
  ) {
    if (room.status === 'ended') return room
    const now = this.now()
    const ended = await tx.updateRoom(room.id, {
      status: 'ended',
      endedAt: now,
      closedReason: reason,
    })
    for (const m of await tx.members(room.id))
      if (m.connectionState !== 'left')
        await tx.updateMember(m.id, {
          connectionState: 'left',
          leftAt: now,
          reconnectUntil: null,
          connectionId: null,
        })
    await tx.audit.append({
      ...context,
      action: 'video.session_ended',
      resourceType: 'VideoSession',
      resourceId: room.id,
      subjectPatientId: tx.context.appointment?.patientId,
      metadata: { reasonCode: reason },
    })
    return ended
  }
  private summary(room: VideoRoom, members: VideoMember[]) {
    const reconnect = members
      .map((m) => m.reconnectUntil)
      .filter((value): value is Date => !!value)
    return {
      sessionId: room.id,
      status: room.status,
      startedAt: room.startedAt,
      endedAt: room.endedAt,
      expiresAt: room.expiresAt,
      reconnectUntil: reconnect.length
        ? new Date(Math.max(...reconnect.map((value) => +value)))
        : null,
      participants: members.map((m) => ({
        participantId: m.id,
        role: m.role,
        connectionState: m.connectionState,
      })),
      policy: this.publicPolicy(),
    }
  }
  private context(actor: Principal, context: AuditContext) {
    return {
      ...context,
      actorUserId: actor.userId,
      actorRoles: actor.roles,
      authorizationBasis: 'teleconsult:participant',
    }
  }

  preflight(actor: Principal, appointmentId: string) {
    this.enabled()
    return this.store.transaction({ appointmentId }, actor, async (tx) => {
      const { role } = this.authority(tx)
      return { appointmentId, role, policy: this.publicPolicy() }
    })
  }
  async create(
    actor: Principal,
    appointmentId: string,
    capabilities: VideoCapabilities,
    context: AuditContext,
  ) {
    this.enabled()
    const now = this.now(),
      elapsed = now.getTime() - Date.parse(capabilities.testedAt)
    if (
      !capabilities.camera ||
      !capabilities.microphone ||
      capabilities.downloadMbps < this.policy.minDownloadMbps ||
      capabilities.uploadMbps < this.policy.minUploadMbps ||
      !Number.isFinite(elapsed) ||
      elapsed < 0 ||
      elapsed > this.policy.pretestMaxAgeSeconds * 1000
    )
      throw new ApplicationError('VALIDATION_ERROR', [
        {
          field: 'clientCapabilities',
          reason:
            'Confira câmera, microfone e conexão novamente antes de entrar.',
        },
      ])
    const closed: string[] = []
    const result = await this.store.transaction(
      { appointmentId },
      actor,
      async (tx) => {
        const authority = this.authority(tx),
          accepted = this.accepted(tx)
        if (!(await tx.csrfHash(authority.actor.sessionId)))
          throw new ApplicationError('FORBIDDEN')
        let room = await tx.currentRoom()
        if (room && !(await this.current(tx, room))) {
          await this.ended(
            tx,
            room,
            'authorization_changed',
            this.context(authority.actor, context),
          )
          closed.push(room.id)
          room = null
        }
        if (!room) {
          room = await tx.createRoom({
            consentEventId: accepted.eventId,
            expiresAt: new Date(+now + this.policy.sessionTtlMinutes * 60000),
            at: now,
          })
          await tx.audit.append({
            ...this.context(authority.actor, context),
            action: 'video.session_created',
            resourceType: 'VideoSession',
            resourceId: room.id,
            subjectPatientId: authority.appointment.patientId,
          })
        }
        const participant = await tx.reserveMember(
          room.id,
          authority.actor.userId,
          authority.role,
          now,
        )
        const raw = this.tokens.issue(),
          ticketExpiresAt = new Date(
            Math.min(
              +room.expiresAt,
              +now + this.policy.ticketTtlSeconds * 1000,
            ),
          )
        await tx.createTicket({
          hash: this.tokens.digest(raw),
          participantId: participant.id,
          authSessionId: authority.actor.sessionId,
          expiresAt: ticketExpiresAt,
          at: now,
        })
        await tx.audit.append({
          ...this.context(authority.actor, context),
          action: 'video.ticket_issued',
          resourceType: 'VideoParticipant',
          resourceId: participant.id,
          subjectPatientId: authority.appointment.patientId,
        })
        const credentialExpiresAt = new Date(
          Math.min(
            +room.expiresAt,
            +now + this.policy.turnCredentialTtlSeconds * 1000,
          ),
        )
        return {
          sessionId: room.id,
          status: room.status,
          participantId: participant.id,
          role: participant.role,
          clinicalContext:
            participant.role === 'professional'
              ? { patientId: authority.appointment.patientId }
              : null,
          wsTicket: raw,
          expiresAt: room.expiresAt,
          ticketExpiresAt,
          iceServers: this.ice.issue(participant.id, credentialExpiresAt),
          policy: this.publicPolicy(),
        }
      },
    )
    for (const roomId of closed)
      this.provider.closeSession(roomId, 'authorization_changed')
    return result
  }
  async read(actor: Principal, appointmentId: string, sessionId: string) {
    this.enabled()
    return this.store.transaction({ appointmentId }, actor, async (tx) => {
      this.authority(tx)
      const room = await tx.room(sessionId)
      if (!room) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
      if (room.status !== 'ended' && !(await this.current(tx, room)))
        throw new ApplicationError('VIDEO_SESSION_GONE')
      return this.summary(room, await tx.members(room.id))
    })
  }
  async end(
    actor: Principal,
    appointmentId: string,
    sessionId: string,
    reason: string,
    context: AuditContext,
  ) {
    this.enabled()
    const result = await this.store.transaction(
      { appointmentId },
      actor,
      async (tx) => {
        const authority = this.authority(tx)
        if (
          reason === 'professional_ended' &&
          authority.role !== 'professional'
        )
          throw new ApplicationError('FORBIDDEN')
        const room = await tx.room(sessionId)
        if (!room) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        const final = await this.ended(
          tx,
          room,
          reason,
          this.context(authority.actor, context),
        )
        return { status: final.status, endedAt: final.endedAt }
      },
    )
    this.provider.closeSession(sessionId, reason)
    return result
  }

  async claim(
    rawTicket: string,
    csrfHash: string | null,
    context: AuditContext,
  ) {
    this.enabled()
    if (!/^[A-Za-z0-9_-]{43}$/.test(rawTicket) || !csrfHash)
      throw new ApplicationError('UNAUTHENTICATED')
    return this.store.transaction(
      { ticketHash: this.tokens.digest(rawTicket) },
      null,
      async (tx) => {
        const t = tx.ticket,
          now = this.now()
        if (
          !t ||
          t.consumedAt ||
          t.expiresAt <= now ||
          !t.csrfHash ||
          t.csrfHash !== csrfHash
        )
          throw new ApplicationError('UNAUTHENTICATED')
        const a = this.authority(tx)
        const m = await tx.member(t.participantId)
        if (
          !m ||
          m.userId !== a.actor.userId ||
          m.role !== a.role ||
          t.authSessionId !== a.actor.sessionId
        )
          throw new ApplicationError('FORBIDDEN')
        const room = await tx.room(m.sessionId)
        if (!room || !(await this.current(tx, room)))
          throw new ApplicationError('VIDEO_SESSION_GONE')
        if (!(await tx.consumeTicket(t.hash, now)))
          throw new ApplicationError('UNAUTHENTICATED')
        const connectionId = this.nextId()
        await tx.updateMember(m.id, {
          authSessionId: t.authSessionId,
          connectionId,
          connectionState: 'connected',
          joinedAt: m.joinedAt ?? now,
          lastSeenAt: now,
          leftAt: null,
          reconnectUntil: null,
        })
        const members = await tx.members(room.id)
        const both = ['patient', 'professional'].every((role) =>
          members.some(
            (item) =>
              item.role === role &&
              item.connectionState === 'connected' &&
              !item.leftAt,
          ),
        )
        const updated = both
          ? await tx.updateRoom(room.id, {
              status: 'active',
              ...(room.startedAt ? {} : { startedAt: now }),
            })
          : room
        await tx.audit.append({
          ...this.context(a.actor, context),
          action: 'video.participant_joined',
          resourceType: 'VideoParticipant',
          resourceId: m.id,
          subjectPatientId: a.appointment.patientId,
        })
        const identity: VideoIdentity = {
          userId: a.actor.userId,
          sessionId: a.actor.sessionId,
          videoSessionId: room.id,
          participantId: m.id,
          appointmentId: a.appointment.id,
          role: m.role,
          connectionId,
        }
        return { identity, state: this.summary(updated, members) }
      },
    )
  }
  private async live(tx: VideoTransaction, identity: VideoIdentity) {
    const authority = this.authority(tx),
      room = await tx.room(identity.videoSessionId),
      m = await tx.member(identity.participantId)
    if (
      !m ||
      m.userId !== authority.actor.userId ||
      m.authSessionId !== authority.actor.sessionId ||
      m.connectionId !== identity.connectionId ||
      m.connectionState !== 'connected' ||
      m.leftAt ||
      m.role !== authority.role
    )
      throw new ApplicationError('FORBIDDEN')
    if (!room || !(await this.current(tx, room)))
      throw new ApplicationError('VIDEO_SESSION_GONE')
    return { authority, room, member: m }
  }
  async signal(
    identity: VideoIdentity,
    message: VideoSignal,
    context: AuditContext,
  ) {
    if (
      message.sessionId !== identity.videoSessionId ||
      message.participantId !== identity.participantId
    )
      throw new ApplicationError('FORBIDDEN')
    await this.store.activity(identity)
    const outcome = await this.store.transaction(
      { appointmentId: identity.appointmentId },
      identity,
      async (tx) => {
        const { authority, room } = await this.live(tx, identity)
        for (const m of await tx.members(room.id)) {
          if (
            m.id === identity.participantId ||
            m.connectionState !== 'connected' ||
            !m.authSessionId
          )
            continue
          const recipient = authorizeTeleconsultParticipant(
            await tx.contextFor({
              userId: m.userId,
              sessionId: m.authSessionId,
            }),
            false,
            this.legalAdultAgeYears,
            this.now(),
          )
          if (recipient.role !== m.role) throw new ApplicationError('FORBIDDEN')
        }
        await tx.updateMember(identity.participantId, {
          lastSeenAt: this.now(),
        })
        if (message.type === 'leave') {
          await this.ended(
            tx,
            room,
            'user_left',
            this.context(authority.actor, context),
          )
          return 'ended' as const
        }
        if (
          ['offer', 'answer', 'ice-candidate'].includes(message.type) &&
          room.status !== 'active'
        )
          throw new ApplicationError('CONFLICT')
        return 'relay' as const
      },
    )
    if (outcome === 'ended')
      this.provider.closeSession(identity.videoSessionId, 'user_left')
    else this.provider.relay(identity, message)
  }
  async disconnected(identity: VideoIdentity, context: AuditContext) {
    const state = await this.store.transaction(
      { appointmentId: identity.appointmentId },
      null,
      async (tx) => {
        const m = await tx.member(identity.participantId),
          room = await tx.room(identity.videoSessionId)
        if (
          !m ||
          !room ||
          m.connectionId !== identity.connectionId ||
          room.status === 'ended'
        )
          return null
        const now = this.now()
        await tx.updateMember(m.id, {
          connectionState: 'disconnected',
          leftAt: now,
          connectionId: null,
          reconnectUntil: new Date(+now + this.policy.reconnectSeconds * 1000),
        })
        const updated = room.startedAt
          ? await tx.updateRoom(room.id, { status: 'reconnecting' })
          : room
        await tx.audit.append({
          ...context,
          actorUserId: identity.userId,
          actorRoles: [identity.role],
          authorizationBasis: 'teleconsult:connection',
          action: 'video.participant_disconnected',
          resourceType: 'VideoParticipant',
          resourceId: m.id,
          subjectPatientId: tx.context.appointment?.patientId,
        })
        return this.summary(updated, await tx.members(room.id))
      },
    )
    if (state)
      this.provider.notify(identity.videoSessionId, 'connection-state', state)
  }
  async reconcile(context: AuditContext) {
    for (const id of await this.store.openRoomIds()) {
      try {
        for (const connection of await this.store.connections(id))
          if (
            this.provider.connected(
              connection.participantId,
              connection.connectionId,
            )
          )
            await this.store.activity(connection)
        const reason = await this.store.transaction(
          { sessionId: id },
          null,
          async (tx) => {
            const room = await tx.room(id)
            if (!room || room.status === 'ended') return null
            let cause = !(await this.current(tx, room))
              ? (await isNormalVideoCompletion(tx, room, this.now()))
                ? 'appointment_completed'
                : 'authorization_changed'
              : null
            for (const m of await tx.members(id)) {
              if (cause) break
              if (
                m.connectionState === 'connected' &&
                m.connectionId &&
                !this.provider.connected(m.id, m.connectionId)
              ) {
                // A process restart can leave persisted connections without sockets.
                // Start the same bounded recovery window used for transport loss.
                const now = this.now()
                await tx.updateMember(m.id, {
                  connectionState: 'disconnected',
                  connectionId: null,
                  leftAt: now,
                  reconnectUntil: new Date(
                    +now + this.policy.reconnectSeconds * 1000,
                  ),
                })
                if (room.startedAt)
                  await tx.updateRoom(room.id, { status: 'reconnecting' })
                await tx.audit.append({
                  ...context,
                  action: 'video.connection_recovered',
                  resourceType: 'VideoParticipant',
                  resourceId: m.id,
                  subjectPatientId: tx.context.appointment?.patientId,
                  metadata: { reasonCode: 'transport_lost' },
                })
              }
              if (
                m.connectionState === 'disconnected' &&
                m.reconnectUntil &&
                m.reconnectUntil <= this.now()
              )
                cause = 'reconnect_timeout'
              if (m.connectionState === 'connected' && m.authSessionId) {
                try {
                  const a = authorizeTeleconsultParticipant(
                    await tx.contextFor({
                      userId: m.userId,
                      sessionId: m.authSessionId,
                    }),
                    false,
                    this.legalAdultAgeYears,
                    this.now(),
                  )
                  if (a.role !== m.role) cause = 'authorization_changed'
                } catch {
                  cause = 'authorization_changed'
                }
              }
            }
            if (cause) await this.ended(tx, room, cause, context)
            return cause
          },
        )
        if (reason) this.provider.closeSession(id, reason)
      } catch {
        // An unavailable authority source must never leave sockets authorized.
        this.provider.closeSession(id, 'authorization_unavailable')
      }
    }
  }
}
