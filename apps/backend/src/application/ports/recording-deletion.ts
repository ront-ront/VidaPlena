import type { FileRecord } from './files'
import type { RecordingConsentTransaction } from './recording-consent'
import type { VideoProof } from './video-sessions'
export type DeletionReason =
  | 'recording_revoked'
  | 'teleconsult_revoked'
  | 'data_revoked'
  | 'expired'
export type DeletionPolicy = {
  enabled: boolean
  deleteDays: number
  backupDays: number
  leaseSeconds: number
  retrySeconds: number
}
export type DeletionJob = {
  id: string
  sessionId: string
  consentEventId: string | null
  reason: DeletionReason
  requestedAt: Date
  dueAt: Date
  backupDueAt: Date
  localDeletedAt: Date | null
  leaseToken: string | null
}
export interface RecordingSuppression {
  initialize(): Promise<void>
  suppressed(file: FileRecord): Promise<boolean>
  grantSuppressed(id: string): Promise<boolean>
  suppressGrant(id: string): Promise<void>
  suppress(file: FileRecord): Promise<void>
  rotate(files: FileRecord[]): Promise<void>
}
export interface RecordingDeletionTransaction
  extends RecordingConsentTransaction {
  deletionForEvent(id: string): Promise<DeletionJob | null>
  termForEvent(id: string): Promise<string>
  withdrawnGrants(id: string): Promise<string[]>
  enqueue(
    sessionId: string,
    reason: DeletionReason,
    consentEventId: string | null,
    at: Date,
    policy: DeletionPolicy,
    recordingIds?: string[],
  ): Promise<DeletionJob>
}
export interface RecordingDeletionStore {
  transaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (tx: RecordingDeletionTransaction) => Promise<T>,
  ): Promise<T>
  reconcile(policy: DeletionPolicy, at: Date): Promise<number>
  claim(at: Date, leaseSeconds: number): Promise<DeletionJob | null>
  files(jobId: string): Promise<FileRecord[]>
  localDeleted(job: DeletionJob, at: Date): Promise<void>
  complete(job: DeletionJob, at: Date): Promise<void>
  retry(job: DeletionJob, at: Date, failureCode: string): Promise<void>
}
