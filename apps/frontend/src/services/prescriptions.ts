import { z } from 'zod'
import { ApiError, apiClient } from './api-client'
import { type ClinicalDocument, clinicalDocuments } from './clinical-documents'

const text = (max: number) => z.string().trim().max(max)
const substance = z.object({ code: z.string(), description: z.string() })
export const medicationSchema = z.object({
  code: z.string(),
  name: z.string(),
  activeSubstances: z.array(substance),
  active: z.boolean(),
  controlled: z.boolean(),
  version: z.string(),
  source: z.string(),
  demo: z.boolean(),
})
export type Medication = z.infer<typeof medicationSchema>
const itemFields = z.object({
  medicationCode: text(80).min(1).optional(),
  medicationVersion: text(100).min(1).optional(),
  name: text(300).min(1).optional(),
  activeSubstance: text(300).optional(),
  dose: text(200).min(1, 'Informe a dose e unidade.'),
  route: text(100).min(1, 'Informe a via.'),
  frequency: text(200).min(1, 'Informe a frequência.'),
  quantity: text(100).min(1, 'Informe a quantidade e unidade.'),
  instructions: text(2000).default(''),
})
const selection = <T extends z.ZodType<z.infer<typeof itemFields>>>(value: T) =>
  value
    .refine((i) => !!i.medicationCode || !!i.name, {
      path: ['name'],
      message: 'Selecione um medicamento ou informe o nome.',
    })
    .refine((i) => !i.medicationCode || !!i.medicationVersion, {
      path: ['medicationVersion'],
      message: 'Selecione novamente o medicamento no catálogo.',
    })
export const prescriptionInput = z
  .object({ items: z.array(selection(itemFields.strict())).min(1).max(30) })
  .strict()
export const prescriptionStored = z
  .object({
    items: z
      .array(
        selection(
          itemFields
            .extend({
              activeSubstance: text(6100).optional(),
              medicationSnapshot: medicationSchema.optional(),
              mappingStatus: z.enum(['catalog', 'unverified']).optional(),
            })
            .strict(),
        ),
      )
      .min(1)
      .max(30),
  })
  .strict()
export type PrescriptionPayload = z.infer<typeof prescriptionStored>
export type PrescriptionDocument = ClinicalDocument & {
  payload: PrescriptionPayload
}
export function prescriptionDocument(
  document: ClinicalDocument,
): PrescriptionDocument {
  const payload = prescriptionStored.safeParse(document.payload)
  if (
    document.typeCode !== 'prescription' ||
    !payload.success ||
    payload.data.items.some(
      (item) =>
        item.medicationCode &&
        (!item.medicationSnapshot ||
          item.medicationSnapshot.code !== item.medicationCode ||
          item.medicationSnapshot.version !== item.medicationVersion),
    )
  )
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return { ...document, payload: payload.data }
}
const allergyReview = z.object({
  documentId: z.uuid(),
  version: z.number().int().positive(),
  allergies: z.array(
    z.object({
      id: z.uuid(),
      term: z.string(),
      verificationState: z.enum(['reported', 'confirmed']),
      version: z.number().int().positive(),
      match: z.enum([
        'matched_substance',
        'unmapped_alert',
        'unmapped_item',
        'no_catalog_match',
      ]),
      requiresAcknowledgement: z.boolean(),
    }),
  ),
  requiredAlertIds: z.array(z.uuid()),
  demo: z.boolean(),
})
export type PrescriptionAllergyReview = z.infer<typeof allergyReview>
export const prescriptions = {
  async read(patientId: string, id: string) {
    const document = await clinicalDocuments.read(patientId, id, 'prescription')
    return prescriptionDocument(document)
  },
  async medications(q: string, cursor?: string) {
    const query = new URLSearchParams({ q })
    if (cursor) query.set('cursor', cursor)
    const parsed = z
      .object({
        items: z.array(medicationSchema),
        nextCursor: z.uuid().nullable(),
        catalogVersion: z.string().nullable(),
        demo: z.boolean(),
      })
      .safeParse(
        await apiClient.request(`/v1/terminologies/medications?${query}`),
      )
    if (!parsed.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return parsed.data
  },
  async review(document: ClinicalDocument) {
    const parsed = allergyReview.safeParse(
      await apiClient.request(
        `/v1/clinical/documents/${document.documentId}/allergy-check`,
      ),
    )
    if (
      !parsed.success ||
      parsed.data.documentId !== document.documentId ||
      parsed.data.version !== document.version ||
      parsed.data.requiredAlertIds.some(
        (id) =>
          !parsed.data.allergies.some(
            (a) => a.id === id && a.requiresAcknowledgement,
          ),
      )
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return parsed.data
  },
}
