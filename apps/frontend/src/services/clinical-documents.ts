import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

export const documentTypeCodes = [
  'prescription',
  'certificate',
  'exam_order',
  'declaration',
  'report',
  'referral',
] as const
const level = z.enum(['simple', 'qualified'])
const named = z.object({ id: z.uuid(), name: z.string() })
const signature = z.object({
  provider: z.string(),
  level,
  signer: named.extend({
    council: z.object({
      type: z.string(),
      region: z.string(),
      number: z.string(),
    }),
  }),
  signedAt: z.iso.datetime(),
  version: z.string(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  legalValidity: z.boolean(),
  seal: z.string().nullable(),
})
export const clinicalDocumentSchema = z.object({
  documentId: z.uuid(),
  patientId: z.uuid(),
  encounterId: z.uuid(),
  authorProfessionalId: z.uuid(),
  typeCode: z.enum(documentTypeCodes),
  typeLabel: z.string(),
  typeVersion: z.number().int().positive(),
  templateVersion: z.string(),
  requiredSignatureLevel: level,
  examOrder: z
    .object({ id: z.uuid(), resultReceivedAt: z.iso.datetime().nullable() })
    .nullable(),
  copiedFromDocumentId: z.uuid().nullable(),
  files: z.array(
    z.object({
      id: z.uuid(),
      contentType: z.string(),
      size: z.number().int().nonnegative(),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
    }),
  ),
  allergyAcknowledgements: z.array(
    z.object({
      alertId: z.uuid(),
      alertVersion: z.number(),
      professionalId: z.uuid(),
      acknowledgedAt: z.iso.datetime(),
    }),
  ),
  payloadVersion: z.number().int().positive(),
  payload: z.unknown(),
  version: z.number().int().positive(),
  status: z.enum(['draft', 'issued_dev', 'issued_valid', 'voided']),
  savedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  issuedAt: z.iso.datetime().nullable(),
  signature: signature.nullable(),
  verificationCode: z.string().nullable(),
  sha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),
  voidEvent: z
    .object({
      id: z.uuid(),
      reason: z.string(),
      replacementDocumentId: z.uuid().nullable(),
      createdAt: z.iso.datetime(),
      authorProfessionalId: z.uuid(),
    })
    .nullable(),
})
const metadata = clinicalDocumentSchema.pick({
  documentId: true,
  patientId: true,
  encounterId: true,
  authorProfessionalId: true,
  typeCode: true,
  typeLabel: true,
  typeVersion: true,
  templateVersion: true,
  requiredSignatureLevel: true,
  examOrder: true,
  version: true,
  status: true,
  createdAt: true,
  savedAt: true,
  issuedAt: true,
  signature: true,
})
const documentPage = z.object({
  items: z.array(metadata),
  nextCursor: z.uuid().nullable(),
})
export const documentTypeSchema = z.object({
  id: z.uuid(),
  code: z.enum(documentTypeCodes),
  label: z.string(),
  version: z.number().int().positive(),
  requiredSignatureLevel: level,
  templateVersion: z.string(),
  active: z.boolean(),
  source: z.enum(['seed', 'admin']),
  changedBy: named.nullable(),
  changedAt: z.iso.datetime(),
})
export const documentTypesSchema = z.object({
  items: z.array(documentTypeSchema),
  provider: z.object({
    kind: z.string(),
    developmentOnly: z.boolean(),
    legalValidity: z.boolean(),
  }),
})
export type ClinicalDocument = z.infer<typeof clinicalDocumentSchema>
export type ClinicalDocumentMetadata = z.infer<typeof metadata>
export type ClinicalDocumentPage = z.infer<typeof documentPage>
export type DocumentType = z.infer<typeof documentTypeSchema>
async function request<T>(
  path: `/v1/${string}`,
  schema: z.ZodType<T>,
  init?: RequestInit,
) {
  const parsed = schema.safeParse(await apiClient.request<unknown>(path, init))
  if (!parsed.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return parsed.data
}
function scoped<T extends ClinicalDocumentMetadata>(
  value: T,
  patientId: string,
  typeCode?: string,
  documentId?: string,
): T {
  if (
    value.patientId !== patientId ||
    (typeCode && value.typeCode !== typeCode) ||
    (documentId && value.documentId !== documentId)
  )
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  if (
    (value.status === 'issued_dev' &&
      (!value.signature ||
        value.signature.legalValidity ||
        value.signature.seal !== 'sem validade jurídica')) ||
    (value.status === 'issued_valid' && !value.signature?.legalValidity) ||
    (value.status === 'draft' && value.signature) ||
    (value.status !== 'draft' &&
      (!value.signature ||
        !value.issuedAt ||
        value.signature.signer.id !== value.authorProfessionalId ||
        (!value.signature.legalValidity &&
          value.signature.seal !== 'sem validade jurídica')))
  )
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  if (
    (value.typeCode === 'exam_order' &&
      value.status !== 'draft' &&
      !value.examOrder) ||
    ((value.typeCode !== 'exam_order' || value.status === 'draft') &&
      value.examOrder)
  )
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return value
}
export function documentLegalLabel(value: ClinicalDocumentMetadata) {
  if (value.status === 'draft') return 'Rascunho — sem validade jurídica'
  if (!value.signature?.legalValidity) return 'Sem validade jurídica'
  return value.status === 'voided' ? 'Documento anulado' : 'Assinatura válida'
}
export const clinicalDocuments = {
  types: () => request('/v1/document-types', documentTypesSchema),
  async list(
    patientId: string,
    typeCode: (typeof documentTypeCodes)[number],
    status?: ClinicalDocument['status'],
    cursor?: string,
  ) {
    const query = new URLSearchParams({ typeCode })
    if (status) query.set('status', status)
    if (cursor) query.set('cursor', cursor)
    const value = await request(
      `/v1/clinical/records/${patientId}/documents?${query}`,
      documentPage,
    )
    for (const item of value.items) scoped(item, patientId, typeCode)
    return value
  },
  async read(patientId: string, id: string, typeCode?: string) {
    return scoped(
      await request(`/v1/clinical/documents/${id}`, clinicalDocumentSchema),
      patientId,
      typeCode,
      id,
    )
  },
  async create(
    patientId: string,
    encounterId: string,
    typeCode: (typeof documentTypeCodes)[number],
    payload: unknown,
  ) {
    const value = scoped(
      await request(
        `/v1/clinical/encounters/${encounterId}/documents/drafts`,
        clinicalDocumentSchema,
        { method: 'POST', body: JSON.stringify({ typeCode, payload }) },
      ),
      patientId,
      typeCode,
    )
    if (value.encounterId !== encounterId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  async patch(document: ClinicalDocument, payload: unknown) {
    return scoped(
      await request(
        `/v1/clinical/documents/${document.documentId}/draft`,
        clinicalDocumentSchema,
        {
          method: 'PATCH',
          body: JSON.stringify({ payload, expectedVersion: document.version }),
        },
      ),
      document.patientId,
      document.typeCode,
      document.documentId,
    )
  },
  async reuse(
    patientId: string,
    encounterId: string,
    source: ClinicalDocument,
  ) {
    const value = scoped(
      await request(
        `/v1/clinical/encounters/${encounterId}/documents/reuse`,
        clinicalDocumentSchema,
        {
          method: 'POST',
          body: JSON.stringify({ sourceDocumentId: source.documentId }),
        },
      ),
      patientId,
      source.typeCode,
    )
    if (
      value.encounterId !== encounterId ||
      value.copiedFromDocumentId !== source.documentId ||
      value.documentId === source.documentId
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  async issue(document: ClinicalDocument, acknowledgedAllergyIds: string[]) {
    return scoped(
      await request(
        `/v1/clinical/documents/${document.documentId}/issue`,
        clinicalDocumentSchema,
        {
          method: 'POST',
          body: JSON.stringify({
            expectedVersion: document.version,
            acknowledgedAllergyIds,
          }),
        },
      ),
      document.patientId,
      document.typeCode,
      document.documentId,
    )
  },
  async void(
    document: ClinicalDocument,
    reason: string,
    replacementDocumentId?: string,
  ) {
    return scoped(
      await request(
        `/v1/clinical/documents/${document.documentId}/void`,
        clinicalDocumentSchema,
        {
          method: 'POST',
          body: JSON.stringify({ reason, replacementDocumentId }),
        },
      ),
      document.patientId,
      document.typeCode,
      document.documentId,
    )
  },
}
