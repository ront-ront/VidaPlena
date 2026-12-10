import { z } from 'zod'
import { ApiError, apiClient } from './api-client'
import { indicatorFiltersSchema } from './management-indicators'

// Projeções do contrato M4/P-97; a API é a autoridade sobre conteúdo e autorização.
const type = z.enum(['indicators', 'appointments'])
const status = z.enum(['queued', 'running', 'ready', 'failed'])
const preview = z.strictObject({
  columns: z.array(z.string()).min(1),
  rows: z.array(z.array(z.string())),
})
const link = z.strictObject({
  url: z.string().regex(/^\/v1\/file-download\/[A-Za-z0-9_.-]{40,1024}$/),
  expiresAt: z.iso.datetime(),
})
const jobSchema = z
  .strictObject({
    jobId: z.uuid(),
    type,
    status,
    requestedAt: z.iso.datetime(),
    filters: indicatorFiltersSchema,
    expiresAt: z.iso.datetime().optional(),
    rowCount: z.number().int().nonnegative().optional(),
    preview: preview.optional(),
    downloadToken: link.optional(),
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
  .superRefine((job, context) => {
    if (
      job.status === 'ready' &&
      (!job.preview ||
        !job.downloadToken ||
        !job.expiresAt ||
        job.rowCount === undefined ||
        job.preview.rows.length > job.rowCount ||
        job.preview.rows.some(
          (row) => row.length !== job.preview?.columns.length,
        ))
    )
      context.addIssue({ code: 'custom', message: 'Resultado incompleto.' })
    if (job.status !== 'ready' && (job.preview || job.downloadToken))
      context.addIssue({ code: 'custom', message: 'Prévia indisponível.' })
  })
const requestResponse = z.union([
  jobSchema.safeExtend({ mode: z.literal('sync'), status: z.literal('ready') }),
  z.strictObject({
    mode: z.literal('async'),
    jobId: z.uuid(),
    status: z.enum(['queued', 'running']),
  }),
])
const catalogSchema = z.strictObject({
  version: z.literal('operational-v1'),
  types: z.array(
    z.strictObject({
      id: type,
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
const historySchema = z.strictObject({
  items: z.array(
    z.strictObject({
      jobId: z.uuid(),
      type,
      status,
      requestedAt: z.iso.datetime(),
      expiresAt: z.iso.datetime().nullable(),
      filters: indicatorFiltersSchema,
    }),
  ),
  nextCursor: z.uuid().nullable(),
})
export type ReportJob = z.infer<typeof jobSchema>
export type ReportCatalog = z.infer<typeof catalogSchema>
export type ReportHistory = z.infer<typeof historySchema>
export type ReportCommand = {
  key: string
  body: {
    type: z.infer<typeof type>
    filters: ReportJob['filters']
    format: 'csv'
    acknowledgePersonalData: boolean
  }
}
function parse<T>(schema: z.ZodType<T>, raw: unknown) {
  const parsed = schema.safeParse(raw)
  if (!parsed.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return parsed.data
}
export const reports = {
  async catalog(signal: AbortSignal) {
    return parse(
      catalogSchema,
      await apiClient.request('/v1/management/reports/types', { signal }),
    )
  },
  async history(signal: AbortSignal, cursor?: string) {
    if (cursor) z.uuid().parse(cursor)
    return parse(
      historySchema,
      await apiClient.request(
        `/v1/management/reports${cursor ? `?cursor=${cursor}` : ''}`,
        { signal },
      ),
    )
  },
  async request(command: ReportCommand, signal: AbortSignal) {
    const result = parse(
      requestResponse,
      await apiClient.request('/v1/management/reports', {
        method: 'POST',
        headers: { 'Idempotency-Key': command.key },
        body: JSON.stringify(command.body),
        signal,
      }),
    )
    if (
      result.mode === 'sync' &&
      (result.type !== command.body.type ||
        !sameFilters(result.filters, command.body.filters))
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return result
  },
  async get(id: string, signal: AbortSignal) {
    z.uuid().parse(id)
    const job = parse(
      jobSchema,
      await apiClient.request(`/v1/management/reports/${id}`, { signal }),
    )
    if (job.jobId !== id) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return job
  },
  async download(id: string, signal: AbortSignal) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const job = await reports.get(id, signal)
      if (job.status !== 'ready' || !job.downloadToken)
        return { job, blob: null }
      try {
        const blob = await apiClient.request<Blob>(
          job.downloadToken.url as `/v1/${string}`,
          { signal },
          { responseType: 'blob' },
        )
        if (blob.type.split(';')[0] !== 'text/csv' || !blob.size)
          throw new ApiError(502, 'SERVICE_UNAVAILABLE')
        return { job, blob }
      } catch (error) {
        if (
          attempt === 0 &&
          error instanceof ApiError &&
          error.code === 'TOKEN_EXPIRED'
        )
          continue
        throw error
      }
    }
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  },
}
export function sameFilters(a: ReportJob['filters'], b: ReportJob['filters']) {
  return (
    a.from === b.from &&
    a.to === b.to &&
    a.specialtyId === b.specialtyId &&
    a.professionalId === b.professionalId
  )
}
