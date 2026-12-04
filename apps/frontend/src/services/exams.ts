import { z } from 'zod'
import { ApiError, apiClient } from './api-client'
import { type ClinicalDocument, clinicalDocuments } from './clinical-documents'

export const procedureTerm = z.object({
  code: z.string(),
  description: z.string(),
  version: z.string(),
  source: z.string(),
  demo: z.boolean(),
})
export type ProcedureTerm = z.infer<typeof procedureTerm>
const text = (max: number) => z.string().trim().min(1).max(max)
const examItem = z.object({
  tussCode: text(50).optional(),
  tussVersion: text(100).optional(),
  description: text(500).optional(),
  indication: text(2000),
})
const valid = (v: {
  privateVisit: boolean
  exams: { tussCode?: string; tussVersion?: string; description?: string }[]
}) =>
  v.exams.every((e) =>
    e.tussCode ? !!e.tussVersion : v.privateVisit && !!e.description,
  )
export const examOrderInput = z
  .object({
    privateVisit: z.boolean(),
    exams: z.array(examItem.strict()).min(1).max(30),
  })
  .strict()
  .refine(valid, {
    path: ['exams'],
    message:
      'Selecione TUSS e versão ou informe descrição para pedido particular.',
  })
export const examOrderPayload = z
  .object({
    privateVisit: z.boolean(),
    exams: z
      .array(
        examItem
          .extend({ procedureSnapshot: procedureTerm.nullable().optional() })
          .strict(),
      )
      .min(1)
      .max(30),
  })
  .strict()
  .refine(valid)
export type ExamOrderPayload = z.infer<typeof examOrderPayload>
export type ExamOrderDocument = ClinicalDocument & { payload: ExamOrderPayload }
export function examOrderDocument(value: ClinicalDocument): ExamOrderDocument {
  const payload = examOrderPayload.safeParse(value.payload)
  if (
    value.typeCode !== 'exam_order' ||
    !payload.success ||
    payload.data.exams.some(
      (e) =>
        e.tussCode &&
        (!e.procedureSnapshot ||
          e.procedureSnapshot.code !== e.tussCode ||
          e.procedureSnapshot.version !== e.tussVersion ||
          e.procedureSnapshot.description !== e.description),
    ) ||
    (value.status !== 'draft' && !value.examOrder)
  )
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return { ...value, payload: payload.data }
}
const resultSchema = z
  .object({
    id: z.uuid(),
    patientId: z.uuid(),
    recordId: z.uuid(),
    orderId: z.uuid().nullable(),
    orderDocumentId: z.uuid().nullable(),
    requester: z.object({ id: z.uuid(), name: z.string() }).nullable(),
    submittedBy: z.uuid(),
    receivedAt: z.iso.datetime(),
    origin: z.enum(['ordered', 'external']),
    file: z.object({
      id: z.uuid(),
      contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
      size: z.number().int().positive(),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      scanStatus: z.string(),
    }),
  })
  .refine((v) =>
    v.origin === 'external'
      ? !v.orderId && !v.orderDocumentId && !v.requester
      : !!v.orderId && !!v.orderDocumentId && !!v.requester,
  )
const resultPage = z.object({
  items: z.array(resultSchema),
  nextCursor: z.uuid().nullable(),
})
export type ExamResult = z.infer<typeof resultSchema>
export type ExamResultPage = z.infer<typeof resultPage>
const pendingPage = z.object({
  items: z.array(
    z.object({
      orderId: z.uuid(),
      documentId: z.uuid(),
      patient: z.object({ id: z.uuid(), name: z.string() }),
      orderedAt: z.iso.datetime(),
      signatureStatus: z.enum(['issued_dev', 'issued_valid']),
    }),
  ),
  nextCursor: z.uuid().nullable(),
  thresholdDays: z.number().int().positive(),
  asOf: z.iso.datetime(),
})
export type PendingExamPage = z.infer<typeof pendingPage>
async function request<T>(
  path: `/v1/${string}`,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
) {
  const value = schema.safeParse(
    await apiClient.request<unknown>(path, { signal }),
  )
  if (!value.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return value.data
}
export const exams = {
  async read(patientId: string, documentId: string) {
    return examOrderDocument(
      await clinicalDocuments.read(patientId, documentId, 'exam_order'),
    )
  },
  terms(q: string, cursor?: string) {
    const query = new URLSearchParams({ q })
    if (cursor) query.set('cursor', cursor)
    return request(
      `/v1/terminologies/tuss?${query}`,
      z.object({
        items: z.array(procedureTerm),
        nextCursor: z.uuid().nullable(),
        catalogVersion: z.string().nullable(),
        demo: z.boolean(),
      }),
    )
  },
  async results(
    patientId: string,
    orderId?: string,
    cursor?: string,
    signal?: AbortSignal,
  ) {
    const query = new URLSearchParams()
    if (orderId) query.set('orderId', orderId)
    if (cursor) query.set('cursor', cursor)
    const value = await request(
      `/v1/clinical/records/${patientId}/exam-results${query.size ? `?${query}` : ''}`,
      resultPage,
      signal,
    )
    if (
      value.items.some(
        (r) => r.patientId !== patientId || (orderId && r.orderId !== orderId),
      )
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  async pending(patientId?: string, cursor?: string, signal?: AbortSignal) {
    const query = new URLSearchParams()
    if (patientId) query.set('patientId', patientId)
    if (cursor) query.set('cursor', cursor)
    const value = await request(
      `/v1/clinical/exam-orders/pending${query.size ? `?${query}` : ''}`,
      pendingPage,
      signal,
    )
    if (patientId && value.items.some((r) => r.patient.id !== patientId))
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
}
