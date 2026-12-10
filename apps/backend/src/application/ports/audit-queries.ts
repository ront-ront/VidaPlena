import type { Principal } from '../../domain/rules/access'
import type { AuditContext } from './audit-writer'
export type AuditFilter = {
  from: string
  to: string
  actorId?: string
  patientId?: string
  eventType?: string
}
export type AuditQuery = AuditFilter & { cursor?: string }
export interface AuditItem {
  id: string
  occurredAt: string
  actor: { id: string | null; roles: string[] }
  action: string
  resource: { type: string; id: string }
  origin: { ip: string | null; client: string | null }
  requestId: string
  authorizationBasis: string
  metadata: Record<string, string | number | boolean>
  urgency: boolean
  permissionChange: boolean
}
export interface AuditQueryStore {
  read(
    actor: Principal,
    filter: AuditQuery,
    window: { startsAt: Date; endsAt: Date },
    context: AuditContext,
  ): Promise<{ items: AuditItem[]; nextCursor: string | null }>
}
