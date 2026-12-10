import { z } from 'zod'
import { indicatorsQuery } from './management-indicators'
export const reportBody = z.strictObject({
  type: z.enum(['indicators', 'appointments']),
  filters: indicatorsQuery,
  format: z.literal('csv'),
  acknowledgePersonalData: z.boolean().optional(),
})
export const reportHeaders = z.object({ 'idempotency-key': z.uuid() })
export const reportParams = z.strictObject({ jobId: z.uuid() })
export const reportHistoryQuery = z.strictObject({
  cursor: z.uuid().optional(),
})
export const reportHistoryResponse = z.strictObject({
  items: z.array(
    z.strictObject({
      jobId: z.uuid(),
      type: z.enum(['indicators', 'appointments']),
      status: z.enum(['queued', 'running', 'ready', 'failed']),
      requestedAt: z.iso.datetime(),
      expiresAt: z.iso.datetime().nullable(),
      filters: indicatorsQuery,
    }),
  ),
  nextCursor: z.uuid().nullable(),
})
const preview = z.strictObject({
  columns: z.array(z.string()),
  rows: z.array(z.array(z.string())),
})
const downloadToken = z.strictObject({
  url: z.string(),
  expiresAt: z.iso.datetime(),
})
export const reportJobResponse = z.strictObject({
  jobId: z.uuid(),
  type: z.enum(['indicators', 'appointments']),
  status: z.enum(['queued', 'running', 'ready', 'failed']),
  requestedAt: z.iso.datetime(),
  filters: indicatorsQuery.optional(),
  expiresAt: z.iso.datetime().optional(),
  rowCount: z.number().int().nonnegative().optional(),
  preview: preview.optional(),
  downloadToken: downloadToken.optional(),
  errorCode: z
    .enum([
      'GENERATION_FAILED',
      'AUTHORIZATION_CHANGED',
      'FILE_TOO_LARGE',
      'EXPIRED',
      'FILE_UNAVAILABLE',
    ])
    .optional(),
})
export const reportRequestResponse = z.union([
  reportJobResponse.extend({
    mode: z.literal('sync'),
    status: z.literal('ready'),
  }),
  z.strictObject({
    mode: z.literal('async'),
    jobId: z.uuid(),
    status: z.enum(['queued', 'running']),
  }),
])
export const reportTypesResponse = z.strictObject({
  version: z.literal('operational-v1'),
  types: z.array(
    z.strictObject({
      id: z.enum(['indicators', 'appointments']),
      label: z.string(),
      containsPersonalData: z.boolean(),
      columns: z.array(z.string()),
    }),
  ),
  policy: z.strictObject({
    syncMaxRows: z.number(),
    syncTimeoutSeconds: z.number(),
    previewMaxRows: z.number(),
  }),
  timeZone: z.string(),
})
