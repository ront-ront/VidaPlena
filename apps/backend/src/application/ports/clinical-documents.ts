import type { Principal } from '../../domain/rules/access'
import type { AuditContext } from './audit-writer'
import type { ClinicalRecordTransaction } from './clinical-records'
import type { ClinicalDocumentFile } from './document-artifacts'
import type { StoredFile } from './files'
import type { MedicationTransaction } from './medications'
import type {
  DocumentSigner,
  SignatureEvidence,
  SignatureLevel,
} from './signature-provider'
import type { TerminologyTransaction } from './terminologies'
export const documentTypeCodes = [
  'prescription',
  'certificate',
  'exam_order',
  'declaration',
  'report',
  'referral',
] as const
export type DocumentTypeCode = (typeof documentTypeCodes)[number]
export type ClinicalDocumentQuery = {
  typeCode?: DocumentTypeCode
  status?: 'draft' | 'issued_dev' | 'issued_valid' | 'voided'
  encounterId?: string
  cursor?: string
}
export type DocumentTypeVersion = {
  id: string
  typeId: string
  version: number
  code: DocumentTypeCode
  label: string
  requiredSignatureLevel: SignatureLevel
  templateVersion: string
  active: boolean
  reason: string | null
  changedBy: { id: string; name: string } | null
  createdAt: Date
}
export type ClinicalDocument = {
  id: string
  recordId: string
  patientId: string
  encounterId: string
  authorProfessionalId: string
  type: DocumentTypeVersion
  examOrder: { id: string; resultReceivedAt: string | null } | null
  copiedFromDocumentId: string | null
  files: ClinicalDocumentFile[]
  allergyAcknowledgements: {
    alertId: string
    alertVersion: number
    professionalId: string
    acknowledgedAt: string
  }[]
  payloadVersion: number
  payload: unknown
  version: number
  status: 'draft' | 'issued_dev' | 'issued_valid'
  createdAt: Date
  savedAt: Date
  canonical: string | null
  signature: SignatureEvidence | null
  verificationCode: string | null
  verificationCodeHash: string | null
  sha256: string | null
  issuedAt: Date | null
  voidEvent: {
    id: string
    reason: string
    replacementDocumentId: string | null
    createdAt: Date
    authorProfessionalId: string
  } | null
}
export type DocumentSubject = Pick<
  ClinicalDocument,
  'id' | 'patientId' | 'encounterId' | 'authorProfessionalId' | 'status'
> & { typeCode: DocumentTypeCode }
export type DocumentEncounter = {
  id: string
  recordId: string
  patientId: string
  professionalId: string
  status: string
  appointmentId: string
  appointmentStatus: string
  specialtyId: string
  modality: 'onsite' | 'remote'
  startedAt: Date
  endedAt: Date | null
  appointmentStartsAt: Date
  appointmentEndsAt: Date
}
export interface ClinicalDocumentTransaction
  extends ClinicalRecordTransaction,
    MedicationTransaction,
    TerminologyTransaction {
  registerExamOrder(documentId: string, now: Date): Promise<void>
  retainDocument(
    document: ClinicalDocument,
    now: Date,
    years: number,
    retainUntil: Date,
  ): Promise<void>
  documentTypes(): Promise<
    { type: DocumentTypeVersion; history: DocumentTypeVersion[] }[]
  >
  documentType(idOrCode: string): Promise<DocumentTypeVersion | null>
  lockDocumentType(typeId: string): Promise<void>
  changeDocumentType(
    type: DocumentTypeVersion,
    actorUserId: string,
    input: {
      requiredSignatureLevel: SignatureLevel
      templateVersion: string
      active: boolean
      reason: string
    },
    now: Date,
  ): Promise<DocumentTypeVersion>
  documentSubject(id: string): Promise<DocumentSubject | null>
  document(id: string): Promise<ClinicalDocument | null>
  documentPage(
    patientId: string,
    professionalId: string,
    includeOwnDrafts: boolean,
    query: ClinicalDocumentQuery,
  ): Promise<{ ids: string[]; nextCursor: string | null }>
  documentByVerificationHash(hash: string): Promise<string | null>
  documentEncounter(id: string): Promise<DocumentEncounter | null>
  documentEncounterPage(
    patientId: string,
    professionalId: string,
    now: Date,
    cursor?: string,
  ): Promise<{ ids: string[]; nextCursor: string | null }>
  documentSigner(id: string): Promise<DocumentSigner | null>
  lockDocument(id: string): Promise<void>
  createDocument(
    encounter: DocumentEncounter,
    type: DocumentTypeVersion,
    payload: unknown,
    now: Date,
    copiedFromDocumentId?: string,
  ): Promise<ClinicalDocument>
  attachDocumentFile(
    document: ClinicalDocument,
    stored: StoredFile,
    scan: { detectedType: string; status: string },
    maxPerRecord: number,
    context: AuditContext,
  ): Promise<ClinicalDocumentFile>
  acknowledgePrescriptionAllergy(
    documentId: string,
    alertId: string,
    alertVersion: number,
    professionalId: string,
    now: Date,
  ): Promise<void>
  updateDocument(
    id: string,
    typeVersionId: string,
    payload: unknown,
    expectedVersion: number,
    now: Date,
  ): Promise<ClinicalDocument>
  issueDocument(
    id: string,
    input: {
      canonical: string
      signature: SignatureEvidence
      verificationCode: string
      verificationCodeHash: string
      issuedAt: Date
      status: 'issued_dev' | 'issued_valid'
    },
  ): Promise<ClinicalDocument>
  voidDocument(
    id: string,
    authorProfessionalId: string,
    reason: string,
    replacementDocumentId: string | null,
    now: Date,
  ): Promise<ClinicalDocument>
}
export interface ClinicalDocumentStore {
  transaction<T>(
    run: (tx: ClinicalDocumentTransaction) => Promise<T>,
  ): Promise<T>
}
export interface DocumentContentPolicy {
  readonly allowCompletedEncounter?: boolean
  validate(payload: unknown, templateVersion: string): unknown
  prepare?(
    tx: ClinicalDocumentTransaction,
    payload: unknown,
    templateVersion: string,
    context: {
      actor: Principal
      patientId: string
      encounterId: string
      reusing: boolean
    },
  ): Promise<unknown>
  review?(
    tx: ClinicalDocumentTransaction,
    document: ClinicalDocument,
  ): Promise<Record<string, unknown>>
  summary(payload: unknown): string
  beforeIssue(
    tx: ClinicalDocumentTransaction,
    document: ClinicalDocument,
    actor: Principal,
    acknowledgedAllergyIds: string[],
    context: AuditContext,
  ): Promise<void>
}
export interface DocumentPolicies {
  get(typeCode: DocumentTypeCode): DocumentContentPolicy | null
}
