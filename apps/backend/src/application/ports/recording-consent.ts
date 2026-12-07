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
export type RecordingCapture = {
  captureId: string
  consentEventId: string
  participantId: string
  connectionId: string
  startedAt: Date
  expiresAt: Date
}
export type RecordingControl = {
  requestedAt: Date | null
  capture: RecordingCapture | null
}
export type RecordingControlCommand =
  | { action: 'request' }
  | {
      action: 'start' | 'renew' | 'stop'
      captureId: string
      consentEventId: string
    }
export interface RecordingConsentTransaction extends VideoTransaction {
  recordingControl(sessionId: string): Promise<RecordingControl>
  updateRecordingControl(
    sessionId: string,
    input: Partial<RecordingControl>,
  ): Promise<void>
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
