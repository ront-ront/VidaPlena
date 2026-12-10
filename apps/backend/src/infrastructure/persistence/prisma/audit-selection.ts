import type {
  AuditFilter,
  AuditItem,
} from '../../../application/ports/audit-queries'
import { safeAuditMetadata } from '../../../application/ports/audit-writer'
import { auditFlags } from '../../../domain/rules/reports'
import { Prisma } from '../../../generated/prisma/client'
export type AuditRow = {
  id: string
  occurredAt: Date
  actorUserId: string | null
  actorRoles: string[]
  action: string
  resourceType: string
  resourceId: string
  originIp: string | null
  originClient: string | null
  requestId: string
  authorizationBasis: string
  metadataSafe: Record<string, unknown>
}
export function auditConditions(
  filter: AuditFilter,
  window: { startsAt: Date; endsAt: Date },
  maximum: bigint,
) {
  return Prisma.sql`a.sequence<=${maximum} AND a."occurredAt">=${window.startsAt} AND a."occurredAt"<${window.endsAt}
    AND (${filter.actorId ?? null}::uuid IS NULL OR a."actorUserId"=${filter.actorId ?? null}::uuid)
    AND (${filter.patientId ?? null}::uuid IS NULL OR a."subjectPatientId"=${filter.patientId ?? null}::uuid)
    AND (${filter.eventType ?? null}::text IS NULL OR a.action=${filter.eventType ?? null}::text)`
}
export function auditProjection(row: AuditRow): AuditItem {
  const raw =
    row.metadataSafe &&
    typeof row.metadataSafe === 'object' &&
    !Array.isArray(row.metadataSafe)
      ? row.metadataSafe
      : {}
  return {
    id: row.id,
    occurredAt: row.occurredAt.toISOString(),
    actor: { id: row.actorUserId, roles: row.actorRoles },
    action: row.action,
    resource: { type: row.resourceType, id: row.resourceId },
    origin: { ip: row.originIp, client: row.originClient },
    requestId: row.requestId,
    authorizationBasis: row.authorizationBasis,
    metadata: safeAuditMetadata(raw),
    ...auditFlags(row.action, row.authorizationBasis),
  }
}
