import { ApplicationError } from '../../../application/errors/application-error'
import type {
  VideoConnectionState,
  VideoMember,
  VideoProof,
  VideoRole,
  VideoRoom,
  VideoSelector,
  VideoSessionStore,
  VideoStatus,
  VideoTransaction,
} from '../../../application/ports/video-sessions'
import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import { readPrincipal } from './access-store'
import { PrismaAuditWriter } from './audit-writer'
import {
  lockTeleconsultContext,
  readTeleconsultContext,
} from './teleconsult-context'

const anchor = { consentEvent: { include: { documentVersion: true } } } as const
type RoomRow = Prisma.VideoSessionGetPayload<{ include: typeof anchor }>
type MemberRow = Prisma.VideoParticipantGetPayload<Record<string, never>>
function room(row: RoomRow): VideoRoom {
  return {
    id: row.id,
    appointmentId: row.appointmentId,
    appointmentVersion: row.appointmentVersion,
    consentEventId: row.consentEventId,
    consentSequence: row.consentEvent.sequence,
    termVersion: row.consentEvent.documentVersion.version,
    status: row.status as VideoStatus,
    createdAt: row.createdAt,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    expiresAt: row.expiresAt,
    closedReason: row.closedReason,
  }
}
function member(row: MemberRow): VideoMember {
  return {
    ...row,
    role: row.role as VideoRole,
    connectionState: row.connectionState as VideoConnectionState,
  }
}
const noProof = {
  userId: '00000000-0000-4000-8000-000000000000',
  sessionId: '00000000-0000-4000-8000-000000000000',
}

export class PrismaVideoSessionStore implements VideoSessionStore {
  constructor(
    private readonly db: PrismaClient,
    private readonly idlePolicy: {
      internalMinutes: number
      patientMinutes: number
    },
    private readonly transactionPolicy: { maxWait: number; timeout: number },
    private readonly now = () => new Date(),
  ) {}

  transaction<T>(
    selector: VideoSelector,
    proof: VideoProof | null,
    run: (tx: VideoTransaction) => Promise<T>,
  ): Promise<T> {
    return this.withTransaction(selector, proof, (scope) => run(scope))
  }

  signalTransaction<T>(
    selector: VideoSelector,
    proof: VideoProof,
    run: (tx: VideoTransaction) => Promise<T>,
  ): Promise<T> {
    return this.runTransaction(selector, proof, (scope) => run(scope), true)
  }

  /** Infrastructure adapters may add ports to this same locked transaction. */
  withTransaction<T>(
    selector: VideoSelector,
    proof: VideoProof | null,
    run: (scope: VideoTransaction, tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.runTransaction(selector, proof, run, false)
  }

  private runTransaction<T>(
    selector: VideoSelector,
    proof: VideoProof | null,
    run: (scope: VideoTransaction, tx: Prisma.TransactionClient) => Promise<T>,
    signaling: boolean,
  ): Promise<T> {
    return this.db.$transaction(async (tx) => {
      // Non-terminal signals share the consent barrier, but retain the appointment
      // row lock below. Revocations and every other video adapter remain exclusive.
      if (signaling)
        await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(775001)`
      else await tx.$executeRaw`SELECT pg_advisory_xact_lock(775001)`
      const ticket =
        'ticketHash' in selector
          ? await tx.videoSessionTicket.findUnique({
              where: { hash: selector.ticketHash },
              include: {
                authSession: true,
                participant: { include: { session: true } },
              },
            })
          : null
      let appointmentId: string | undefined
      if ('appointmentId' in selector) appointmentId = selector.appointmentId
      else if ('sessionId' in selector)
        appointmentId = (
          await tx.videoSession.findUnique({
            where: { id: selector.sessionId },
            select: { appointmentId: true },
          })
        )?.appointmentId
      else if ('participantId' in selector)
        appointmentId = (
          await tx.videoParticipant.findUnique({
            where: { id: selector.participantId },
            select: { session: { select: { appointmentId: true } } },
          })
        )?.session.appointmentId
      else appointmentId = ticket?.participant.session.appointmentId
      if (!appointmentId)
        throw new ApplicationError(
          'ticketHash' in selector
            ? 'UNAUTHENTICATED'
            : 'NOT_FOUND_OR_FORBIDDEN',
        )
      const id = appointmentId
      const at = this.now()
      const effectiveProof =
        proof ??
        (ticket
          ? {
              userId: ticket.authSession.userId,
              sessionId: ticket.authSessionId,
            }
          : noProof)
      await lockTeleconsultContext(tx, id)
      const snapshot = await readTeleconsultContext(
        tx,
        id,
        effectiveProof,
        this.idlePolicy,
        at,
      )
      const scopedRoom = (roomId: string) =>
        tx.videoSession.findFirst({
          where: { id: roomId, appointmentId: id },
          include: anchor,
        })
      const scopedMember = (memberId: string) =>
        tx.videoParticipant.findFirst({
          where: { id: memberId, session: { appointmentId: id } },
        })
      return run(
        {
          context: snapshot.context,
          ticket: ticket
            ? {
                hash: ticket.hash,
                participantId: ticket.participantId,
                authSessionId: ticket.authSessionId,
                csrfHash: ticket.authSession.csrfTokenHash,
                expiresAt: ticket.expiresAt,
                consumedAt: ticket.consumedAt,
              }
            : null,
          contextFor: async (nextProof) =>
            (
              await readTeleconsultContext(
                tx,
                id,
                nextProof,
                this.idlePolicy,
                at,
              )
            ).context,
          csrfHash: async (authSessionId) =>
            (
              await tx.session.findUnique({
                where: { id: authSessionId },
                select: { csrfTokenHash: true },
              })
            )?.csrfTokenHash ?? null,
          currentRoom: async () => {
            const row = await tx.videoSession.findFirst({
              where: { appointmentId: id, status: { not: 'ended' } },
              include: anchor,
            })
            return row ? room(row) : null
          },
          room: async (roomId) => {
            const row = await scopedRoom(roomId)
            return row ? room(row) : null
          },
          createRoom: async (input) => {
            const appointment = snapshot.context.appointment
            if (!appointment)
              throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
            return room(
              await tx.videoSession.create({
                data: {
                  appointmentId: id,
                  appointmentVersion: appointment.version,
                  consentEventId: input.consentEventId,
                  expiresAt: input.expiresAt,
                  createdAt: input.at,
                },
                include: anchor,
              }),
            )
          },
          updateRoom: async (roomId, input) => {
            if (!(await scopedRoom(roomId)))
              throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
            return room(
              await tx.videoSession.update({
                where: { id: roomId },
                data: {
                  ...input,
                  ...(input.status === 'ended'
                    ? { recordingCapture: Prisma.DbNull }
                    : {}),
                },
                include: anchor,
              }),
            )
          },
          endRequested: async (current) =>
            !!(await tx.teleconsultTerminationRequest.findFirst({
              where: {
                appointmentId: id,
                consentEvent: { sequence: { gt: current.consentSequence } },
              },
              select: { id: true },
            })),
          members: async (roomId) =>
            (
              await tx.videoParticipant.findMany({
                where: { sessionId: roomId, session: { appointmentId: id } },
                orderBy: { createdAt: 'asc' },
              })
            ).map(member),
          member: async (memberId) => {
            const row = await scopedMember(memberId)
            return row ? member(row) : null
          },
          reserveMember: async (roomId, userId, role, now) => {
            if (!(await scopedRoom(roomId)))
              throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
            let active = await tx.videoParticipant.findFirst({
              where: {
                sessionId: roomId,
                role,
                OR: [
                  { leftAt: null },
                  {
                    connectionState: 'disconnected',
                    reconnectUntil: { gt: now },
                  },
                ],
              },
            })
            if (
              active &&
              active.userId !== userId &&
              active.connectionState === 'pending' &&
              !active.joinedAt &&
              !(await tx.videoSessionTicket.findFirst({
                where: {
                  participantId: active.id,
                  consumedAt: null,
                  expiresAt: { gt: now },
                },
              }))
            ) {
              await tx.videoParticipant.update({
                where: { id: active.id },
                data: { leftAt: now, connectionState: 'left' },
              })
              active = null
            }
            if (active && active.userId !== userId)
              throw new ApplicationError('CONFLICT')
            const old = await tx.videoParticipant.findUnique({
              where: { sessionId_userId: { sessionId: roomId, userId } },
            })
            if (old && old.role !== role) throw new ApplicationError('CONFLICT')
            return member(
              await tx.videoParticipant.upsert({
                where: { sessionId_userId: { sessionId: roomId, userId } },
                create: { sessionId: roomId, userId, role, createdAt: now },
                update: { leftAt: null },
              }),
            )
          },
          updateMember: async (memberId, input) => {
            if (!(await scopedMember(memberId)))
              throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
            return member(
              await tx.videoParticipant.update({
                where: { id: memberId },
                data: input,
              }),
            )
          },
          createTicket: async (input) => {
            if (!(await scopedMember(input.participantId)))
              throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
            await tx.videoSessionTicket.updateMany({
              where: { participantId: input.participantId, consumedAt: null },
              data: { consumedAt: input.at },
            })
            await tx.videoSessionTicket.create({
              data: {
                hash: input.hash,
                participantId: input.participantId,
                authSessionId: input.authSessionId,
                createdAt: input.at,
                expiresAt: input.expiresAt,
              },
            })
          },
          consumeTicket: async (hash, now) =>
            (
              await tx.videoSessionTicket.updateMany({
                where: { hash, consumedAt: null, expiresAt: { gt: now } },
                data: { consumedAt: now },
              })
            ).count === 1,
          audit: new PrismaAuditWriter(tx),
        },
        tx,
      )
    }, this.transactionPolicy)
  }

  async openRoomIds() {
    return (
      await this.db.videoSession.findMany({
        where: { status: { not: 'ended' } },
        select: { id: true },
        orderBy: { createdAt: 'asc' },
      })
    ).map((row) => row.id)
  }
  async activity(proof: VideoProof) {
    // Update activity outside appointment transactions to avoid clinical lock inversion.
    await readPrincipal(
      this.db,
      proof.userId,
      proof.sessionId,
      this.idlePolicy,
      this.now(),
    )
  }
  async connections(sessionId: string) {
    return (
      await this.db.videoParticipant.findMany({
        where: {
          sessionId,
          connectionState: 'connected',
          authSessionId: { not: null },
          connectionId: { not: null },
        },
        include: { session: { select: { appointmentId: true } } },
      })
    ).map((row) => ({
      userId: row.userId,
      sessionId: row.authSessionId as string,
      participantId: row.id,
      videoSessionId: row.sessionId,
      appointmentId: row.session.appointmentId,
      connectionId: row.connectionId as string,
      role: row.role as VideoRole,
    }))
  }
}
