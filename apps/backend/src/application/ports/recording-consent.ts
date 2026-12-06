import type { VideoProof, VideoTransaction } from './video-sessions'
export type RecordingConsentEvent = {
  eventId: string
  sessionId: string
  patientId: string
  actorId: string
  guardianLinkId: string | null
  termVersion: string
  kind: 'grant' | 'reject' | 'revoke'
  at: Date
}
export type RecordingTerm = { id: string; version: string; text: string }
export interface RecordingConsentTransaction extends VideoTransaction {
  recordingTerm(): Promise<RecordingTerm | null>
  latestRecordingConsent(
    sessionId: string,
  ): Promise<RecordingConsentEvent | null>
  appendRecordingConsent(input: {
    sessionId: string
    patientId: string
    actorId: string
    guardianLinkId: string | null
    documentVersionId: string
    kind: 'grant' | 'reject' | 'revoke'
    at: Date
  }): Promise<RecordingConsentEvent>
}
export interface RecordingConsentStore {
  transaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (tx: RecordingConsentTransaction) => Promise<T>,
  ): Promise<T>
}
