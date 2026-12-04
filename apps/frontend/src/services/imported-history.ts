import { z } from 'zod'
import { ApiError, apiClient } from './api-client'
export const historyMetadataSchema = z
  .object({
    origin: z.string().trim().min(1).max(200),
    originalDate: z.iso.date().optional(),
    originalAuthor: z.string().trim().min(1).max(200).optional(),
  })
  .strict()
export type HistoryMetadata = z.infer<typeof historyMetadataSchema>
const professional = z.object({ id: z.uuid(), name: z.string() })
const checkSchema = z.object({
  id: z.uuid(),
  professional,
  checkedAt: z.iso.datetime(),
})
export const historyAddendumFormSchema = z.object({
  reason: z.string(),
  correctionText: z.string(),
})
export const historyAddendumSchema = z.object({
  reason: z.string().trim().min(1).max(1000),
  correctionText: z.string().trim().min(1).max(20000),
})
const addendumSchema = historyAddendumSchema.extend({
  id: z.uuid(),
  professional,
  createdAt: z.iso.datetime(),
})
const receiptSchema = z.object({
  id: z.uuid(),
  patientId: z.uuid(),
  originalDate: z.iso.date().nullable(),
  origin: z.string(),
  importedBy: z.uuid(),
  importedAt: z.iso.datetime(),
  signatureStatus: z.literal('not_signed'),
  fileReceived: z.literal(true),
})
export type ImportedHistoryReceipt = z.infer<typeof receiptSchema>
const detailSchema = receiptSchema.omit({ fileReceived: true }).extend({
  originalAuthor: z.string().nullable(),
  file: z.object({
    id: z.uuid(),
    contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
    size: z.number().int().positive(),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    scanStatus: z.string(),
  }),
  check: checkSchema.nullable(),
  addenda: z.array(addendumSchema),
})
export type ImportedHistory = z.infer<typeof detailSchema>
const policySchema = z.object({
  blindEntry: z.literal(true),
  formats: z
    .array(z.enum(['application/pdf', 'image/jpeg', 'image/png']))
    .min(1),
  maxBytes: z.number().int().positive(),
  maxFiles: z.literal(1),
  parameterKey: z.literal('file.attachment_max_mb'),
})
export type HistoryUploadPolicy = z.infer<typeof policySchema>
export function validateHistoryFile(
  file: File | null,
  policy: HistoryUploadPolicy,
) {
  if (!file) return 'Selecione um arquivo.'
  const mimeByExtension: Record<string, string> = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
  }
  const mime = mimeByExtension[file.name.split('.').at(-1)?.toLowerCase() ?? '']
  if (
    !mime ||
    !policy.formats.some((format) => format === mime) ||
    (file.type && file.type !== mime)
  )
    return 'Selecione um PDF, JPG ou PNG com extensão e tipo correspondentes.'
  if (!file.size || file.size > policy.maxBytes)
    return 'O arquivo está vazio ou ultrapassa o limite informado pela clínica.'
  return ''
}
async function parsed<T>(
  schema: z.ZodType<T>,
  path: `/v1/${string}`,
  init?: RequestInit,
) {
  const value = schema.safeParse(await apiClient.request<unknown>(path, init))
  if (!value.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return value.data
}
export const importedHistory = {
  policy: () => parsed(policySchema, '/v1/clinical/imported-history/policy'),
  candidate: (cpf: string) =>
    parsed(
      z.object({ patientId: z.uuid(), fullName: z.string() }),
      `/v1/patients/import-candidate?${new URLSearchParams({ cpf })}`,
    ),
  async create(patientId: string, metadata: HistoryMetadata, file: File) {
    const form = new FormData()
    form.append('data', JSON.stringify(historyMetadataSchema.parse(metadata)))
    form.append('file', file, file.name)
    const value = await parsed(
      receiptSchema,
      `/v1/clinical/records/${patientId}/imported-history`,
      { method: 'POST', body: form },
    )
    if (value.patientId !== patientId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  async read(patientId: string, historyId: string, signal?: AbortSignal) {
    z.uuid().parse(historyId)
    const value = await parsed(
      detailSchema,
      `/v1/clinical/imported-history/${historyId}`,
      { signal },
    )
    if (value.patientId !== patientId || value.id !== historyId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  check: (id: string) =>
    parsed(checkSchema, `/v1/clinical/imported-history/${id}/check`, {
      method: 'POST',
      body: '{}',
    }),
  addendum: (id: string, input: z.infer<typeof historyAddendumSchema>) =>
    parsed(addendumSchema, `/v1/clinical/imported-history/${id}/addenda`, {
      method: 'POST',
      body: JSON.stringify(historyAddendumSchema.parse(input)),
    }),
}
