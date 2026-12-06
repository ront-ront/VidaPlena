import type { Principal } from '../../domain/rules/access'
import type { AuditWriter } from './audit-writer'
import type { RecordingConsentEvent, RecordingTerm } from './recording-consent'

export type TeleconsultAction = 'accept' | 'refuse' | 'revoke'
export interface TeleconsultEvent {
  eventId: string
  appointmentId: string
  appointmentVersion: number
  termVersion: string
  action: TeleconsultAction
  actorUserId: string
  guardianLinkId: string | null
  at: Date
}
export interface TeleconsultContext {
  actor: Principal | null
  appointment: {
    id: string
    patientId: string
    patientUserId: string | null
    birthDate: Date
    modality: string
    status: string
    version: number
  } | null
  guardianLinkId: string | null
  professionalLinked: boolean
  professionalLinkId?: string | null
  dataActive: boolean
  term: { id: string; version: string; text: string } | null
  latest: TeleconsultEvent | null
}
export interface TeleconsultConsentTransaction {
  context: TeleconsultContext
  recordingSummary(): Promise<{
    term: RecordingTerm | null
    consent: RecordingConsentEvent | null
  }>
  append(
    action: TeleconsultAction,
    guardianLinkId: string | null,
    documentVersionId: string | null,
  ): Promise<TeleconsultEvent>
  requestEnd(event: TeleconsultEvent): Promise<void>
  audit: AuditWriter
}
export interface TeleconsultConsentStore {
  transaction<T>(
    appointmentId: string,
    proof: { userId: string; sessionId: string },
    run: (tx: TeleconsultConsentTransaction) => Promise<T>,
  ): Promise<T>
}
