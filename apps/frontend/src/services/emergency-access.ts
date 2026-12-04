import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

const contextSchema = z.object({
  patient: z.object({ id: z.uuid(), name: z.string() }),
  durationMinutes: z.number().int().positive(),
  serverNow: z.iso.datetime(),
})
const createdSchema = z.object({
  grantId: z.uuid(),
  expiresAt: z.iso.datetime(),
})
const detailSchema = createdSchema.extend({
  patientId: z.uuid(),
  professionalId: z.uuid(),
  grantedAt: z.iso.datetime(),
  status: z.enum(['active', 'expired', 'revoked', 'closed']),
  reviewed: z.boolean(),
  closedAt: z.iso.datetime().nullable(),
  justification: z.string(),
})
const closedSchema = z.object({
  grantId: z.uuid(),
  closedAt: z.iso.datetime(),
  status: z.literal('closed'),
})
export type EmergencyContext = z.infer<typeof contextSchema>
export type EmergencyGrant = z.infer<typeof detailSchema>
export const emergencyInput = z.object({
  patientId: z.uuid(),
  justification: z.string().trim().min(1).max(1000),
})
async function parsed<T>(
  schema: z.ZodType<T>,
  path: `/v1/${string}`,
  init?: RequestInit,
) {
  const result = schema.safeParse(await apiClient.request<unknown>(path, init))
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
export const emergencyAccess = {
  async context(patientId: string) {
    z.uuid().parse(patientId)
    const value = await parsed(
      contextSchema,
      `/v1/clinical/emergency-access/context?patientId=${patientId}`,
    )
    if (value.patient.id !== patientId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  request(patientId: string, justification: string) {
    return parsed(createdSchema, '/v1/clinical/emergency-access', {
      method: 'POST',
      body: JSON.stringify(emergencyInput.parse({ patientId, justification })),
    })
  },
  async detail(id: string) {
    z.uuid().parse(id)
    const value = await parsed(
      detailSchema,
      `/v1/clinical/emergency-access/${id}`,
    )
    if (value.grantId !== id) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  async close(id: string) {
    z.uuid().parse(id)
    const value = await parsed(
      closedSchema,
      `/v1/clinical/emergency-access/${id}/close`,
      { method: 'POST' },
    )
    if (value.grantId !== id) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
}
