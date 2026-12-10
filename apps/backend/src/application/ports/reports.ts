import type { Principal } from '../../domain/rules/access'
import type {
  ReportPreview,
  ReportStatus,
  ReportType,
} from '../../domain/rules/reports'
import type { AuditContext } from './audit-writer'
import type { StoredFile } from './files'
import type { IndicatorFilter } from './management-indicators'
export type ReportFilter = IndicatorFilter & {
  actorId?: string
  patientId?: string
  eventType?: string
}
export type ReportRequest = {
  type: ReportType
  filters: ReportFilter
  reason?: string
  format: 'csv'
  acknowledgePersonalData?: boolean
}
export type ReportJob = {
  id: string
  requesterId: string
  requestedSessionId: string
  type: ReportType
  filters: ReportFilter
  status: ReportStatus
  requestedAt: Date
  expiresAt: Date | null
  fileId: string | null
  rowCount: number | null
  preview: ReportPreview | null
  authorizationStamp: string | null
  runToken: string | null
  attempts: number
  errorCode: string | null
  requestId: string
  snapshotSequence: bigint | null
}
export type OperationalReportSummary = Pick<
  ReportJob,
  'id' | 'status' | 'requestedAt' | 'expiresAt' | 'filters'
> & { type: 'indicators' | 'appointments' }
export interface ReportStore {
  principal(
    actor: Pick<Principal, 'userId' | 'sessionId'>,
  ): Promise<Principal | null>
  stamp(type?: ReportType): Promise<string>
  create(
    actor: Principal,
    key: string,
    input: ReportRequest,
    context: AuditContext,
    inlineSeconds: number,
  ): Promise<{ job: ReportJob; created: boolean }>
  get(id: string): Promise<ReportJob | null>
  listOperational(
    actor: Principal,
    cursor: string | undefined,
    limit: number,
    context: AuditContext,
  ): Promise<{ items: OperationalReportSummary[]; nextCursor: string | null }>
  claim(id?: string): Promise<ReportJob | null>
  defer(job: ReportJob): Promise<void>
  complete(
    job: ReportJob,
    file: StoredFile,
    rowCount: number,
    preview: ReportPreview,
    stamp: string,
  ): Promise<boolean>
  fail(job: ReportJob, code: string): Promise<void>
  invalidate(job: ReportJob, code: string): Promise<void>
  cleanup(): Promise<number>
}
export interface ReportRenderer {
  estimate(job: ReportJob, signal: AbortSignal): Promise<number>
  generate(
    job: ReportJob,
    actor: Principal,
    signal: AbortSignal,
  ): Promise<{
    file: StoredFile
    rowCount: number
    preview: ReportPreview
    stamp: string
  }>
  discard(file: StoredFile): Promise<void>
  exists(fileId: string): Promise<boolean>
}
export type ReportPolicy = {
  enabled: boolean
  syncMaxRows: number
  syncTimeoutSeconds: number
  previewMaxRows: number
  historyPageSize: number
  maxWindowDays: number
  timeZone: string
  generationTimeoutSeconds: number
}
