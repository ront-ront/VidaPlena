import type { AuditWriter } from './audit-writer'
import type { TeleconsultContext } from './teleconsult-consent'

export type VideoRole = 'patient' | 'professional'
export type VideoStatus = 'waiting' | 'active' | 'reconnecting' | 'ended'
export type VideoConnectionState =
  | 'pending'
  | 'connected'
  | 'disconnected'
  | 'left'
export interface VideoPolicy {
  enabled: boolean
  ticketTtlSeconds: number
  sessionTtlMinutes: number
  pretestMaxAgeSeconds: number
  minUploadMbps: number
  minDownloadMbps: number
  reconnectSeconds: number
  heartbeatSeconds: number
  revalidateIntervalMs: number
  signalMaxBytes: number
  signalMessagesPerSecond: number
  signalMaxBufferedBytes: number
  probeBytes: number
  probeRequestsPerMinute: number
  turnCredentialTtlSeconds: number
}
export interface VideoCapabilities {
  camera: boolean
  microphone: boolean
  downloadMbps: number
  uploadMbps: number
  testedAt: string
}
export interface VideoRoom {
  id: string
  appointmentId: string
  appointmentVersion: number
  consentEventId: string
  consentSequence: bigint
  termVersion: string
  status: VideoStatus
  createdAt: Date
  startedAt: Date | null
  endedAt: Date | null
  expiresAt: Date
  closedReason: string | null
}
export interface VideoMember {
  id: string
  sessionId: string
  userId: string
  authSessionId: string | null
  role: VideoRole
  connectionState: VideoConnectionState
  connectionId: string | null
  createdAt: Date
  joinedAt: Date | null
  lastSeenAt: Date | null
  leftAt: Date | null
  reconnectUntil: Date | null
}
export interface VideoTicket {
  hash: string
  participantId: string
  authSessionId: string
  csrfHash: string | null
  expiresAt: Date
  consumedAt: Date | null
}
export type VideoProof = { userId: string; sessionId: string }
export type VideoSelector =
  | { appointmentId: string }
  | { ticketHash: string }
  | { participantId: string }
  | { sessionId: string }
export type VideoParticipantUpdate = Partial<
  Pick<
    VideoMember,
    | 'authSessionId'
    | 'connectionState'
    | 'connectionId'
    | 'joinedAt'
    | 'lastSeenAt'
    | 'leftAt'
    | 'reconnectUntil'
  >
>
export interface VideoTransaction {
  context: TeleconsultContext
  ticket: VideoTicket | null
  contextFor(proof: VideoProof): Promise<TeleconsultContext>
  csrfHash(authSessionId: string): Promise<string | null>
  currentRoom(): Promise<VideoRoom | null>
  room(id: string): Promise<VideoRoom | null>
  createRoom(input: {
    consentEventId: string
    expiresAt: Date
    at: Date
  }): Promise<VideoRoom>
  updateRoom(
    id: string,
    input: {
      status: VideoStatus
      startedAt?: Date
      endedAt?: Date
      closedReason?: string
    },
  ): Promise<VideoRoom>
  endRequested(room: VideoRoom): Promise<boolean>
  members(roomId: string): Promise<VideoMember[]>
  member(id: string): Promise<VideoMember | null>
  reserveMember(
    roomId: string,
    userId: string,
    role: VideoRole,
    at: Date,
  ): Promise<VideoMember>
  updateMember(id: string, input: VideoParticipantUpdate): Promise<VideoMember>
  createTicket(input: {
    hash: string
    participantId: string
    authSessionId: string
    expiresAt: Date
    at: Date
  }): Promise<void>
  consumeTicket(hash: string, at: Date): Promise<boolean>
  audit: AuditWriter
}
export interface VideoSessionStore {
  /** Non-terminal signaling; independent appointments may progress concurrently.
   * Still excludes authorization changes and serializes the same appointment.
   */
  signalTransaction<T>(
    selector: VideoSelector,
    proof: VideoProof,
    run: (tx: VideoTransaction) => Promise<T>,
  ): Promise<T>
  transaction<T>(
    selector: VideoSelector,
    proof: VideoProof | null,
    run: (tx: VideoTransaction) => Promise<T>,
  ): Promise<T>
  openRoomIds(): Promise<string[]>
  activity(proof: VideoProof): Promise<void>
  connections(sessionId: string): Promise<VideoIdentity[]>
}
export interface VideoIdentity extends VideoProof {
  participantId: string
  videoSessionId: string
  appointmentId: string
  connectionId: string
  role: VideoRole
}
export type VideoSignal = {
  type:
    | 'join'
    | 'offer'
    | 'answer'
    | 'ice-candidate'
    | 'connection-state'
    | 'leave'
  sessionId: string
  participantId: string
  seq: number
  at?: string
  payload: Record<string, unknown>
}
export interface VideoSessionProvider {
  connected(participantId: string, connectionId: string): boolean
  relay(identity: VideoIdentity, signal: VideoSignal): void
  notify(
    sessionId: string,
    event:
      | 'join'
      | 'connection-state'
      | 'leave'
      | 'recording-consent'
      | 'recording-state',
    data: Record<string, unknown>,
  ): void
  closeSession(sessionId: string, reason: string): void
  closeMember(participantId: string, connectionId: string, reason: string): void
}
export interface VideoIceServers {
  issue(
    scopeId: string,
    expiresAt: Date,
  ): Array<{ urls: string[]; username?: string; credential?: string }>
}
