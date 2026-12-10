import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

export const subjectKind = z.enum(['access', 'correction', 'export', 'erasure'])
export const subjectDecision = z.enum([
  'approved',
  'denied',
  'retained',
  'referred',
])
const resolution = z.strictObject({
  decision: subjectDecision,
  explanation: z.string(),
  deleted: z.array(z.string()),
  preserved: z.array(z.string()),
})
const request = z.strictObject({
  id: z.uuid(),
  subjectPatientId: z.uuid(),
  requesterUserId: z.uuid(),
  kind: subjectKind,
  status: z.enum(['open', 'resolved']),
  submittedAt: z.iso.datetime(),
  dueAt: z.iso.datetime(),
  handledBy: z.uuid().nullable(),
  completedAt: z.iso.datetime().nullable(),
  resolution: resolution.nullable(),
})
const queue = z.strictObject({
  items: z.array(request),
  nextCursor: z.uuid().nullable(),
  summary: z.strictObject({
    open: z.number().int().nonnegative(),
    overdue: z.number().int().nonnegative(),
  }),
  serverNow: z.iso.datetime(),
  dpoDesignated: z.boolean(),
  fallback: z.boolean(),
})
const consentPage = z.strictObject({
  items: z.array(
    z.strictObject({
      id: z.uuid(),
      patientId: z.uuid(),
      action: z.enum(['accept', 'refuse', 'revoke']),
      actorUserId: z.uuid().nullable(),
      source: z.string(),
      occurredAt: z.iso.datetime(),
      version: z.string(),
    }),
  ),
  nextCursor: z.uuid().nullable(),
})
const receipt = z.strictObject({
  requestId: z.uuid(),
  status: z.literal('resolved'),
  resolution,
  exportReady: z.boolean(),
})
export type SubjectRequest = z.infer<typeof request>
export type SubjectQueue = z.infer<typeof queue>
export type ConsentMetadataPage = z.infer<typeof consentPage>
export type SubjectReceipt = z.infer<typeof receipt>
export type SubjectDecision = z.infer<typeof subjectDecision>
export type QueueFilters = {
  kind?: z.infer<typeof subjectKind>
  status?: 'open' | 'resolved'
  overdue?: boolean
}
export const explanationSchema = z.string().trim().min(1).max(2000)
function parse<T>(schema: z.ZodType<T>, raw: unknown) {
  const result = schema.safeParse(raw)
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
export const privacy = {
  async queue(filters: QueueFilters, signal: AbortSignal, cursor?: string) {
    const query = new URLSearchParams()
    if (filters.kind) query.set('kind', filters.kind)
    if (filters.status) query.set('status', filters.status)
    if (filters.overdue) query.set('overdue', 'true')
    if (cursor) query.set('cursor', z.uuid().parse(cursor))
    return parse(
      queue,
      await apiClient.request(`/v1/privacy/subject-requests?${query}`, {
        signal,
      }),
    )
  },
  async consents(
    patientId: string,
    action: '' | 'accept' | 'refuse' | 'revoke',
    signal: AbortSignal,
    cursor?: string,
  ) {
    const query = new URLSearchParams({ patientId: z.uuid().parse(patientId) })
    if (action) query.set('action', action)
    if (cursor) query.set('cursor', z.uuid().parse(cursor))
    const page = parse(
      consentPage,
      await apiClient.request(`/v1/privacy/consents?${query}`, { signal }),
    )
    if (page.items.some((item) => item.patientId !== patientId))
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return page
  },
  async resolve(
    id: string,
    decision: SubjectDecision,
    explanation: string,
    signal: AbortSignal,
  ) {
    z.uuid().parse(id)
    const result = parse(
      receipt,
      await apiClient.request(`/v1/privacy/subject-requests/${id}/resolve`, {
        method: 'POST',
        signal,
        body: JSON.stringify({
          decision,
          explanation: explanationSchema.parse(explanation),
        }),
      }),
    )
    if (result.requestId !== id || result.resolution.decision !== decision)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return result
  },
}
