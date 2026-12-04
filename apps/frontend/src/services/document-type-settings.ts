import { z } from 'zod'
import { ApiError, apiClient } from './api-client'
import {
  type DocumentType,
  documentTypeSchema,
  documentTypesSchema,
} from './clinical-documents'

const historySchema = documentTypeSchema.extend({
  reason: z.string().nullable(),
})
export const adminDocumentTypeSchema = documentTypeSchema.extend({
  history: z.array(historySchema),
})
export type AdminDocumentType = z.infer<typeof adminDocumentTypeSchema>
const catalogSchema = documentTypesSchema.extend({
  items: z.array(adminDocumentTypeSchema),
})
export type DocumentTypeCatalog = z.infer<typeof catalogSchema>
export const documentTypeChangeSchema = z
  .object({
    expectedVersion: z.number().int().positive(),
    requiredSignatureLevel: z.enum(['simple', 'qualified']),
    templateVersion: z.string().trim().min(1).max(80),
    active: z.boolean(),
    reason: z.string().trim().min(1).max(1000),
  })
  .strict()
async function parsed<T>(
  schema: z.ZodType<T>,
  path: `/v1/${string}`,
  init?: RequestInit,
) {
  const value = schema.safeParse(await apiClient.request<unknown>(path, init))
  if (!value.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return value.data
}
export const documentTypeSettings = {
  async list(signal?: AbortSignal) {
    const value = await parsed(catalogSchema, '/v1/document-types', { signal })
    if (
      value.items.some((type) =>
        type.history.some(
          (version) => version.id !== type.id || version.code !== type.code,
        ),
      )
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  async change(
    type: DocumentType,
    level: 'simple' | 'qualified',
    reason: string,
  ) {
    const input = documentTypeChangeSchema.parse({
        expectedVersion: type.version,
        requiredSignatureLevel: level,
        templateVersion: type.templateVersion,
        active: type.active,
        reason,
      }),
      value = await parsed(
        documentTypeSchema,
        `/v1/admin/document-types/${type.id}`,
        { method: 'PUT', body: JSON.stringify(input) },
      )
    if (
      value.id !== type.id ||
      value.code !== type.code ||
      value.version !== type.version + 1 ||
      value.requiredSignatureLevel !== input.requiredSignatureLevel ||
      value.active !== input.active ||
      value.templateVersion !== input.templateVersion
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
}
export const signatureLevelLabel = (level: 'simple' | 'qualified') =>
  level === 'qualified' ? 'Qualificada' : 'Simples'
