import type { Readable } from 'node:stream'
import type { FileRecord } from './files'
import type { RecordingConsentTransaction } from './recording-consent'
import type { VideoProof } from './video-sessions'
export interface RecordingStorage {
  read(file: FileRecord): Promise<Readable>
  remove(file: FileRecord): Promise<void>
}
export type RecordingMetadata = { durationMs: number; tracks: number }
export interface RecordingInspector {
  inspect(file: FileRecord): Promise<RecordingMetadata>
}
export type RecordingInspectionPolicy = {
  maxBytes: number
  maxMinutes: number
  maxBufferMb: number
  maxElements: number
  maxDepth: number
}
export type RecordingPolicy = {
  enabled: boolean
  maxMinutes: number
  maxPerSession: number
  retentionDays: number
  durationToleranceSeconds: number
  uploadGraceMinutes: number
  environment: string
}
export type RecordingIntent = {
  id: string
  appointmentId: string
  sessionId: string
  patientId: string
  consentEventId: string
  startedAt: Date
  stoppedAt: Date
  sha256: string
}
export type Recording = {
  id: string
  sessionId: string
  patientId: string
  consentEventId: string
  fileId: string | null
  createdBy: string
  startedAt: Date
  stoppedAt: Date
  receivedAt: Date
  durationMs: number
  status: 'stopped' | 'revoked' | 'deleted'
  retentionUntil: Date
  revokedAt: Date | null
  deletedAt: Date | null
  file: FileRecord | null
}
export interface RecordingTransaction extends RecordingConsentTransaction {
  provisionalFile(
    id: string,
  ): Promise<(FileRecord & { uploadedBy: string | null }) | null>
  recordingByFile(id: string): Promise<Recording | null>
  recordings(sessionId: string): Promise<Recording[]>
  withdrawnSince(recording: Recording): Promise<boolean>
  createRecording(
    intent: RecordingIntent,
    fileId: string,
    userId: string,
    at: Date,
    metadata: RecordingMetadata,
    retentionUntil: Date,
  ): Promise<Recording>
}
export interface RecordingStore {
  transaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (tx: RecordingTransaction) => Promise<T>,
  ): Promise<T>
  appointmentForFile(fileId: string): Promise<string | null>
  uploadCandidates(
    patientId: string,
    userId: string,
    since: Date,
  ): Promise<{ appointmentId: string; sessionId: string }[]>
}
