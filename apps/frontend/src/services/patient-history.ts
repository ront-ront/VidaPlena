import { Temporal } from '@js-temporal/polyfill'
import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

export const historyTypes = {
  prescription: 'Prescrição',
  exam_order: 'Pedido de exame',
  document: 'Documento',
  exam_result: 'Resultado de exame',
  orientation: 'Orientação',
  confirmed_summary: 'Resumo confirmado',
} as const
export type HistoryType = keyof typeof historyTypes
const named = z.object({ id: z.uuid(), name: z.string() })
const diagnosis = z.object({
  code: z.string(),
  description: z.string(),
  version: z.string(),
  source: z.string(),
  demo: z.boolean(),
})
export const publishedDocumentSchema = z.object({
  publicationId: z.uuid(),
  patientId: z.uuid(),
  resourceType: z.enum(['ClinicalDocument', 'ExamResult']),
  resourceId: z.uuid(),
  type: z.string(),
  label: z.string(),
  publishedAt: z.iso.datetime(),
  date: z.iso.datetime(),
  signatureStatus: z.enum([
    'issued_dev',
    'issued_valid',
    'voided',
    'not_signed',
  ]),
  legalValidity: z.boolean(),
  seal: z.string().nullable(),
  files: z.array(
    z.object({
      id: z.uuid(),
      contentType: z.enum(['application/pdf', 'image/png', 'image/jpeg']),
      size: z.number().int().positive(),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  ),
  verificationCode: z.string().nullable().optional(),
  origin: z.enum(['ordered', 'external']).optional(),
  voidedAt: z.iso.datetime().nullable().optional(),
})
export type PublishedDocument = z.infer<typeof publishedDocumentSchema>
const historyPageSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      type: z.enum([
        'prescription',
        'exam_order',
        'document',
        'exam_result',
        'orientation',
        'confirmed_summary',
      ]),
      date: z.iso.datetime(),
      publishedAt: z.iso.datetime(),
      professional: named,
      specialty: named.nullable(),
      modality: z.enum(['onsite', 'remote']).nullable(),
      summary: z.string(),
      orientation: z.string().optional(),
      confirmedSummary: z
        .object({
          text: z.string(),
          diagnosisConfirmed: z.literal(true).optional(),
          diagnoses: z.array(diagnosis).optional(),
        })
        .nullable()
        .optional(),
      publishedDocument: publishedDocumentSchema.optional(),
      importedOrigin: z
        .object({
          origin: z.string(),
          importedAt: z.iso.datetime(),
          importedBy: z.uuid(),
        })
        .optional(),
    }),
  ),
  nextCursor: z.uuid().nullable(),
})
export type HistoryPage = z.infer<typeof historyPageSchema>
export type HistoryFilters = {
  type: string
  from: string
  to: string
  specialtyId: string
}
export const emptyHistoryFilters: HistoryFilters = {
  type: '',
  from: '',
  to: '',
  specialtyId: '',
}
export function historyQuery(
  patientId: string,
  filters: HistoryFilters,
  zone: string,
  cursor?: string,
) {
  z.uuid().parse(patientId)
  const query = new URLSearchParams({ patientId })
  if (filters.type)
    query.set(
      'type',
      z
        .enum([
          'prescription',
          'exam_order',
          'document',
          'exam_result',
          'orientation',
          'confirmed_summary',
        ])
        .parse(filters.type),
    )
  if (filters.specialtyId)
    query.set('specialtyId', z.uuid().parse(filters.specialtyId))
  const instant = (value: string, next: boolean) => {
    const date = Temporal.PlainDate.from(value)
    return (next ? date.add({ days: 1 }) : date)
      .toZonedDateTime({ timeZone: zone, plainTime: '00:00' })
      .toInstant()
      .toString()
  }
  if (filters.from && filters.to && filters.to < filters.from)
    throw new Error('invalid period')
  if (filters.from) query.set('from', instant(filters.from, false))
  if (filters.to) query.set('to', instant(filters.to, true))
  if (cursor) query.set('cursor', z.uuid().parse(cursor))
  return query
}
export const patientHistory = {
  async list(
    patientId: string,
    filters: HistoryFilters,
    zone: string,
    cursor?: string,
    signal?: AbortSignal,
  ) {
    const parsed = historyPageSchema.safeParse(
      await apiClient.request<unknown>(
        `/v1/me/clinical-history?${historyQuery(patientId, filters, zone, cursor)}`,
        { signal },
      ),
    )
    if (
      !parsed.success ||
      parsed.data.items.some(
        (item) =>
          item.publishedDocument &&
          (item.publishedDocument.patientId !== patientId ||
            item.publishedDocument.publicationId !== item.id),
      )
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return parsed.data
  },
  async document(id: string, signal?: AbortSignal) {
    z.uuid().parse(id)
    const parsed = publishedDocumentSchema.safeParse(
      await apiClient.request<unknown>(`/v1/me/clinical-documents/${id}`, {
        signal,
      }),
    )
    if (!parsed.success || parsed.data.publicationId !== id)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return parsed.data
  },
}
export function publishedStatus(value: PublishedDocument) {
  const status =
    value.signatureStatus === 'voided'
      ? 'Documento anulado'
      : value.signatureStatus === 'not_signed'
        ? 'Resultado anexado, sem assinatura documental'
        : value.signatureStatus === 'issued_valid' && value.legalValidity
          ? 'Documento assinado'
          : 'Documento demonstrativo'
  return `${status}${value.seal ? ` · ${value.seal}` : value.signatureStatus === 'issued_dev' ? ' · sem validade jurídica' : ''}`
}
