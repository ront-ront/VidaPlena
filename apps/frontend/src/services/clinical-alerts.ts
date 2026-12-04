import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

export const clinicalAlertKinds = [
  'allergy',
  'condition',
  'continuous_medication',
  'other',
] as const
export const clinicalAlertLabels = {
  allergy: 'Alergia',
  condition: 'Condição crítica',
  continuous_medication: 'Medicamento contínuo',
  other: 'Alerta',
}
const author = z.object({ id: z.uuid(), name: z.string() })
export const clinicalAlertSummary = z.object({
  id: z.uuid(),
  patientId: z.uuid(),
  kind: z.enum(clinicalAlertKinds),
  term: z.string(),
  substanceCode: z.string().nullable(),
  verificationState: z.enum(['reported', 'confirmed']),
  active: z.boolean(),
  version: z.number().int().positive(),
  author,
  date: z.iso.datetime(),
})
const alert = clinicalAlertSummary.extend({
  history: z
    .array(
      z.object({
        id: z.uuid(),
        kind: z.enum(['created', 'confirmed', 'deactivated']),
        version: z.number().int().positive(),
        author,
        date: z.iso.datetime(),
        reason: z.string().nullable(),
      }),
    )
    .optional(),
})
const page = z.object({
  items: z.array(alert),
  nextCursor: z.uuid().nullable(),
})
export const clinicalAlertInput = z
  .object({
    kind: z.enum(clinicalAlertKinds),
    term: z.string().trim().min(1).max(500),
    substanceCode: z.string().trim().min(1).max(80).optional(),
    verificationState: z.enum(['reported', 'confirmed']),
  })
  .strict()
export type ClinicalAlert = z.infer<typeof alert>
export type ClinicalAlertPage = z.infer<typeof page>
export type ClinicalAlertInput = z.infer<typeof clinicalAlertInput>
async function request<T>(
  path: `/v1/${string}`,
  schema: z.ZodType<T>,
  init?: RequestInit,
) {
  const parsed = schema.safeParse(await apiClient.request<unknown>(path, init))
  if (!parsed.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return parsed.data
}
function scoped(result: ClinicalAlert, patientId: string, id?: string) {
  if (result.patientId !== patientId || (id && result.id !== id))
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result
}
export const clinicalAlerts = {
  async list(
    patientId: string,
    active?: boolean,
    cursor?: string,
    signal?: AbortSignal,
  ) {
    const query = new URLSearchParams()
    if (active !== undefined) query.set('active', String(active))
    if (cursor) query.set('cursor', cursor)
    const result = await request(
      `/v1/clinical/records/${patientId}/alerts${query.size ? `?${query}` : ''}`,
      page,
      { signal },
    )
    for (const item of result.items) scoped(item, patientId)
    return result
  },
  async create(patientId: string, input: ClinicalAlertInput) {
    return scoped(
      await request(`/v1/clinical/records/${patientId}/alerts`, alert, {
        method: 'POST',
        body: JSON.stringify(clinicalAlertInput.parse(input)),
      }),
      patientId,
    )
  },
  async confirm(item: ClinicalAlert) {
    return scoped(
      await request(`/v1/clinical/alerts/${item.id}/confirm`, alert, {
        method: 'POST',
        body: JSON.stringify({ expectedVersion: item.version }),
      }),
      item.patientId,
      item.id,
    )
  },
  async deactivate(item: ClinicalAlert, reason: string) {
    return scoped(
      await request(`/v1/clinical/alerts/${item.id}/deactivate`, alert, {
        method: 'POST',
        body: JSON.stringify({
          expectedVersion: item.version,
          reason: z.string().trim().min(1).max(1000).parse(reason),
        }),
      }),
      item.patientId,
      item.id,
    )
  },
}
