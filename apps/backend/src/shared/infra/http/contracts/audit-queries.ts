import { z } from 'zod'
import { reportJobResponse } from './reports'
export const auditFilters = z.strictObject({
  from: z.iso.date(),
  to: z.iso.date(),
  actorId: z.uuid().optional(),
  patientId: z.uuid().optional(),
  eventType: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-zA-Z0-9_.:-]+$/)
    .optional(),
})
export const auditQuery = auditFilters.extend({
  cursor: z.string().min(50).max(2048).optional(),
})
export const auditExportBody = auditFilters.extend({
  reason: z.string().trim().min(10).max(500),
})
export const auditExportResponse = reportJobResponse.extend({
  type: z.literal('audit'),
})
export const auditAcceptedResponse = z.strictObject({
  jobId: z.uuid(),
  status: z.enum(['queued', 'running', 'ready', 'failed']),
})
export const auditListResponse = z.strictObject({
  items: z.array(
    z.strictObject({
      id: z.uuid(),
      occurredAt: z.iso.datetime(),
      actor: z.strictObject({
        id: z.uuid().nullable(),
        roles: z.array(z.string()),
      }),
      action: z.string(),
      resource: z.strictObject({ type: z.string(), id: z.string() }),
      origin: z.strictObject({
        ip: z.string().nullable(),
        client: z.string().nullable(),
      }),
      requestId: z.uuid(),
      authorizationBasis: z.string(),
      metadata: z.record(
        z.string(),
        z.union([z.string(), z.number(), z.boolean()]),
      ),
      urgency: z.boolean(),
      permissionChange: z.boolean(),
    }),
  ),
  nextCursor: z.string().nullable(),
})
