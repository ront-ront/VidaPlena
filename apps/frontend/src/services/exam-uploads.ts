import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

const contextSchema = z.object({
  patientId: z.uuid(),
  formats: z
    .array(z.enum(['application/pdf', 'image/jpeg', 'image/png']))
    .min(1),
  maxBytes: z.number().int().positive(),
  maxFiles: z.literal(1),
  parameterKey: z.literal('file.result_max_mb'),
})
export type ExamUploadContext = z.infer<typeof contextSchema>
const orderSchema = z.object({
  id: z.uuid(),
  documentId: z.uuid(),
  issuedAt: z.iso.datetime(),
  requester: z.object({ id: z.uuid(), name: z.string() }),
  signatureStatus: z.enum(['issued_dev', 'issued_valid']),
})
const pageSchema = z.object({
  patientId: z.uuid(),
  items: z.array(orderSchema),
  nextCursor: z.uuid().nullable(),
})
export type UploadOrder = z.infer<typeof orderSchema>
export type UploadOrderPage = z.infer<typeof pageSchema>
export const examUploadMetadata = z
  .object({
    patientId: z.uuid(),
    origin: z.enum(['external', 'ordered']),
    orderId: z.uuid().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if ((value.origin === 'ordered') !== !!value.orderId)
      ctx.addIssue({
        code: 'custom',
        path: ['orderId'],
        message: 'Escolha o pedido da clínica.',
      })
  })
const receiptSchema = z.object({
  resultId: z.uuid(),
  patientId: z.uuid(),
  fileId: z.uuid(),
  orderId: z.uuid().nullable(),
  origin: z.enum(['external', 'ordered']),
  receivedAt: z.iso.datetime(),
})
export type ExamUploadReceipt = z.infer<typeof receiptSchema>
async function parsed<T>(
  schema: z.ZodType<T>,
  path: `/v1/${string}`,
  init?: RequestInit,
) {
  const value = schema.safeParse(await apiClient.request<unknown>(path, init))
  if (!value.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return value.data
}
export const examUploads = {
  async context(patientId: string, signal?: AbortSignal) {
    z.uuid().parse(patientId)
    const value = await parsed(
      contextSchema,
      `/v1/clinical/exam-results/upload-context?patientId=${patientId}`,
      { signal },
    )
    if (value.patientId !== patientId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  candidate: (cpf: string) =>
    parsed(
      z.object({ patientId: z.uuid(), fullName: z.string() }),
      `/v1/patients/exam-result-candidate?${new URLSearchParams({ cpf })}`,
    ),
  async orders(
    patientId: string,
    documentId?: string,
    cursor?: string,
    signal?: AbortSignal,
  ) {
    const query = new URLSearchParams({ patientId: z.uuid().parse(patientId) })
    if (documentId) query.set('documentId', z.uuid().parse(documentId))
    if (cursor) query.set('cursor', z.uuid().parse(cursor))
    const value = await parsed(
      pageSchema,
      `/v1/clinical/exam-results/order-candidates?${query}`,
      { signal },
    )
    if (
      value.patientId !== patientId ||
      (documentId && value.items.some((item) => item.documentId !== documentId))
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  async create(input: z.infer<typeof examUploadMetadata>, file: File) {
    const data = examUploadMetadata.parse(input),
      form = new FormData()
    form.append('data', JSON.stringify(data))
    form.append('resultFile', file, file.name)
    const value = await parsed(receiptSchema, '/v1/clinical/exam-results', {
      method: 'POST',
      body: form,
    })
    if (
      value.patientId !== data.patientId ||
      value.origin !== data.origin ||
      value.orderId !== (data.orderId ?? null)
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
}
