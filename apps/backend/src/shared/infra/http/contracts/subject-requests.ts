import { z } from 'zod'
import { idSchema } from './m0'

export const subjectRequestBody = z.object({
  patientId: idSchema,
  kind: z.enum(['access', 'correction', 'export', 'erasure']),
  description: z.string().trim().min(1).max(2000).optional(),
})
export const subjectRequestParams = z.object({ id: idSchema })
export const subjectRequestListQuery = z.object({ cursor: idSchema.optional() })
export const subjectQueueQuery = subjectRequestListQuery.extend({
  kind: z.enum(['access', 'correction', 'export', 'erasure']).optional(),
  status: z.enum(['open', 'resolved']).optional(),
  overdue: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
})
export const consentMetadataQuery = subjectRequestListQuery.extend({
  patientId: idSchema.optional(),
  action: z.enum(['accept', 'refuse', 'revoke']).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
})
export const subjectResolutionBody = z.object({
  decision: z.enum(['approved', 'denied', 'retained', 'referred']),
  explanation: z.string().trim().min(1).max(2000),
})
export const subjectCreatedResponse = z.object({
  requestId: idSchema,
  status: z.literal('open'),
  dueAt: z.iso.datetime(),
})
export const subjectResolvedResponse = z.object({
  requestId: idSchema,
  status: z.literal('resolved'),
  resolution: z.object({
    decision: z.enum(['approved', 'denied', 'retained', 'referred']),
    explanation: z.string(),
    deleted: z.array(z.string()),
    preserved: z.array(z.string()),
  }),
  exportReady: z.boolean(),
})

export const subjectQueueResponse = z.strictObject({
  items: z.array(
    z.strictObject({
      id: idSchema,
      subjectPatientId: idSchema,
      requesterUserId: idSchema,
      kind: z.enum(['access', 'correction', 'export', 'erasure']),
      status: z.enum(['open', 'resolved']),
      submittedAt: z.iso.datetime(),
      dueAt: z.iso.datetime(),
      handledBy: idSchema.nullable(),
      completedAt: z.iso.datetime().nullable(),
      resolution: subjectResolvedResponse.shape.resolution.nullable(),
    }),
  ),
  nextCursor: idSchema.nullable(),
  summary: z.strictObject({
    open: z.number().int().nonnegative(),
    overdue: z.number().int().nonnegative(),
  }),
  serverNow: z.iso.datetime(),
  dpoDesignated: z.boolean(),
  fallback: z.boolean(),
})
export const consentMetadataResponse = z.strictObject({
  items: z.array(
    z.strictObject({
      id: idSchema,
      patientId: idSchema,
      action: z.enum(['accept', 'refuse', 'revoke']),
      actorUserId: idSchema.nullable(),
      source: z.string(),
      occurredAt: z.iso.datetime(),
      version: z.string(),
    }),
  ),
  nextCursor: idSchema.nullable(),
})
