import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

export const auditFiltersSchema = z
  .strictObject({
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
  .refine((value) => value.from <= value.to)
export type AuditFilters = z.infer<typeof auditFiltersSchema>
const pageSchema = z.strictObject({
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
const jobSchema = z
  .strictObject({
    jobId: z.uuid(),
    type: z.literal('audit'),
    status: z.enum(['queued', 'running', 'ready', 'failed']),
    requestedAt: z.iso.datetime(),
    expiresAt: z.iso.datetime().optional(),
    rowCount: z.number().int().nonnegative().optional(),
    preview: z
      .strictObject({
        columns: z.array(z.string()),
        rows: z.array(z.array(z.string())),
      })
      .optional(),
    downloadToken: z
      .strictObject({
        url: z.string().regex(/^\/v1\/file-download\/[A-Za-z0-9_.-]{40,1024}$/),
        expiresAt: z.iso.datetime(),
      })
      .optional(),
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
  .refine(
    (job) =>
      job.status !== 'ready' ||
      (!!job.downloadToken && !!job.expiresAt && job.rowCount !== undefined),
  )
export type AuditPage = z.infer<typeof pageSchema>
export type AuditJob = Omit<z.infer<typeof jobSchema>, 'preview'>
export type AuditCommand = {
  key: string
  body: AuditFilters & { reason: string }
}
export const auditReasonSchema = z.string().trim().min(10).max(500)
function parse<T>(schema: z.ZodType<T>, raw: unknown) {
  const result = schema.safeParse(raw)
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
export const audit = {
  async list(filters: AuditFilters, signal: AbortSignal, cursor?: string) {
    const query = new URLSearchParams()
    for (const [key, value] of Object.entries(
      auditFiltersSchema.parse(filters),
    ))
      if (value) query.set(key, value)
    if (cursor) query.set('cursor', cursor)
    return parse(
      pageSchema,
      await apiClient.request(`/v1/admin/audit-events?${query}`, { signal }),
    )
  },
  async request(command: AuditCommand, signal: AbortSignal) {
    return parse(
      z.strictObject({
        jobId: z.uuid(),
        status: z.enum(['queued', 'running', 'ready', 'failed']),
      }),
      await apiClient.request(
        '/v1/admin/audit-exports',
        {
          method: 'POST',
          signal,
          headers: { 'Idempotency-Key': command.key },
          body: JSON.stringify(command.body),
        },
        { expectedStatus: 202 },
      ),
    )
  },
  async get(id: string, signal: AbortSignal): Promise<AuditJob> {
    z.uuid().parse(id)
    const { preview: _, ...job } = parse(
      jobSchema,
      await apiClient.request(`/v1/admin/audit-exports/${id}`, { signal }),
    )
    if (job.jobId !== id) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return job
  },
  async download(id: string, signal: AbortSignal) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const job = await audit.get(id, signal)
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
          !attempt &&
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
