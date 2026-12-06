import type { ImportReport } from '../ports/patient-imports'
export type ErrorCode =
  | 'VIDEO_SESSION_GONE'
  | 'IMPORT_TOO_LARGE'
  | 'ACCOUNT_LOCKED'
  | 'TOKEN_EXPIRED'
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND_OR_FORBIDDEN'
  | 'CONFLICT'
  | 'CONSENT_REQUIRED'
  | 'RATE_LIMITED'
  | 'SERVICE_UNAVAILABLE'
  | 'UNPROCESSABLE_FILE'
  | 'SCHEDULE_IMPACT_REVIEW'
  | 'SLOT_UNAVAILABLE'
  | 'OFFER_EXPIRED'
  | 'DUPLICATE_SPECIALTY_WARNING'
  | 'AUTO_BOOKING_SUSPENDED'
  | 'BOOKING_LEAD_TIME'
  | 'BOOKING_CHANGE_WINDOW'
  | 'WAITLIST_NOT_NEEDED'

export class ApplicationError extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly details?: Array<{ field: string; reason: string }>,
    readonly context?: {
      allergyConflict?: { documentId: string; requiredAlertIds: string[] }
      draftConflict?: {
        evolutionId: string
        currentDraftVersion: number
        savedAt: string
        status: 'draft' | 'finalized'
      }
      importReport?: ImportReport
      affectedAppointments?: Array<{
        id: string
        startsAt: string
        endsAt: string
      }>
      duplicateAppointments?: Array<{ id: string; startsAt: string }>
      alternatives?: Array<{
        startsAt: string
        endsAt: string
        professionalId: string
        roomAvailable: boolean
      }>
    },
  ) {
    super(code)
    this.name = 'ApplicationError'
  }
}
