import type { ClinicalRecordTransaction } from './clinical-records'
import type { FileRecord } from './files'
import type { VideoProof, VideoTransaction } from './video-sessions'

export type SessionFileIncorporation = {
  id: string
  sharedFileId: string
  recordId: string
  encounterId: string
  incorporatedByProfessionalId: string
  reason: string
  incorporatedAt: Date
}
export type SharedSessionFile = {
  id: string
  sessionId: string
  fileId: string
  uploadedBy: string
  sharedAt: Date
  visibility: 'participants'
  revokedAt: Date | null
  file: FileRecord
  incorporation: SessionFileIncorporation | null
}
export type SessionFileIntent = {
  id: string
  appointmentId: string
  sessionId: string
  patientId: string
  visibility: 'participants'
}
export interface SessionFileTransaction extends VideoTransaction {
  clinical: ClinicalRecordTransaction
  file(id: string): Promise<(FileRecord & { uploadedBy: string | null }) | null>
  shared(id: string): Promise<SharedSessionFile | null>
  sharedByFile(id: string): Promise<SharedSessionFile | null>
  incorporatedFile(id: string): Promise<SharedSessionFile | null>
  listShared(sessionId: string): Promise<SharedSessionFile[]>
  createShared(
    intent: SessionFileIntent,
    fileId: string,
    userId: string,
    at: Date,
  ): Promise<SharedSessionFile>
  createIncorporation(
    input: Omit<SessionFileIncorporation, 'id'>,
    retention: { years: number; until: Date },
  ): Promise<SessionFileIncorporation>
}
export interface SessionFileStore {
  transaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (tx: SessionFileTransaction) => Promise<T>,
  ): Promise<T>
  appointmentForFile(id: string): Promise<string | null>
  appointmentForIncorporation(id: string): Promise<string | null>
  activeAppointments(patientId: string): Promise<string[]>
}
