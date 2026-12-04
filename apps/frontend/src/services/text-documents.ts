import { Temporal } from '@js-temporal/polyfill'
import { z } from 'zod'
import { ApiError, apiClient } from './api-client'
import { type ClinicalDocument, clinicalDocuments } from './clinical-documents'

export const textDocumentCodes = [
  'certificate',
  'declaration',
  'report',
  'referral',
] as const
export type TextDocumentCode = (typeof textDocumentCodes)[number]
export const textDocumentLabels: Record<TextDocumentCode, string> = {
  certificate: 'Atestado',
  declaration: 'Declaração de comparecimento',
  report: 'Relatório',
  referral: 'Encaminhamento',
}
const period = z
  .object({ startsAt: z.iso.datetime(), endsAt: z.iso.datetime() })
  .strict()
  .refine((v) => Date.parse(v.endsAt) > Date.parse(v.startsAt), {
    message: 'O fim deve ser posterior ao início.',
  })
export const textPayloadSchema = z
  .object({
    templateVersion: z.literal('1'),
    body: z
      .string()
      .max(20000)
      .refine((v) => v.isWellFormed()),
    period: period.optional(),
  })
  .strict()
export type TextPayload = z.infer<typeof textPayloadSchema>
export type TextDocument = ClinicalDocument & {
  typeCode: TextDocumentCode
  payload: TextPayload
}
export function textDocument(document: ClinicalDocument): TextDocument {
  const code = z.enum(textDocumentCodes).safeParse(document.typeCode),
    payload = textPayloadSchema.safeParse(document.payload)
  if (
    !code.success ||
    !payload.success ||
    payload.data.templateVersion !== document.templateVersion
  )
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return { ...document, typeCode: code.data, payload: payload.data }
}
const encounterSchema = z.object({
  id: z.uuid(),
  status: z.enum(['in_progress', 'completed']),
  appointmentId: z.uuid(),
  startedAt: z.iso.datetime(),
  endedAt: z.iso.datetime().nullable(),
  appointmentStartsAt: z.iso.datetime(),
  appointmentEndsAt: z.iso.datetime(),
  specialtyId: z.uuid(),
  modality: z.enum(['onsite', 'remote']),
})
const encounterPage = z.object({
  patientId: z.uuid(),
  items: z.array(encounterSchema),
  nextCursor: z.uuid().nullable(),
})
export type DocumentEncounterPage = z.infer<typeof encounterPage>
export const documentContextSchema = z.object({
  patient: z.object({
    id: z.uuid(),
    name: z.string(),
    birthDate: z.iso.date(),
  }),
  recordNumber: z.string(),
  encounter: encounterSchema,
  signer: z.object({
    id: z.uuid(),
    name: z.string(),
    council: z.object({
      type: z.string(),
      number: z.string(),
      region: z.string(),
    }),
  }),
  type: z.object({
    code: z.enum(textDocumentCodes),
    label: z.string(),
    version: z.number().int().positive(),
    templateVersion: z.string(),
    requiredSignatureLevel: z.enum(['simple', 'qualified']),
  }),
  initialPayload: textPayloadSchema,
})
export type DocumentContext = z.infer<typeof documentContextSchema>
export const textFormSchema = z.object({
  body: z.string(),
  hasPeriod: z.boolean(),
  startsAt: z.string(),
  endsAt: z.string(),
})
export type TextForm = z.infer<typeof textFormSchema>
export const emptyTextForm = (): TextForm => ({
  body: '',
  hasPeriod: false,
  startsAt: '',
  endsAt: '',
})
export function textFormFromPayload(
  payload: TextPayload,
  zone: string,
): TextForm {
  const local = (value: string) =>
    Temporal.Instant.from(value)
      .toZonedDateTimeISO(zone)
      .toPlainDateTime()
      .toString({ smallestUnit: 'millisecond' })
  return {
    body: payload.body,
    hasPeriod: !!payload.period,
    startsAt: payload.period ? local(payload.period.startsAt) : '',
    endsAt: payload.period ? local(payload.period.endsAt) : '',
  }
}
export function buildTextPayload(
  form: TextForm,
  templateVersion: string,
  zone: string,
) {
  if (!form.hasPeriod)
    return textPayloadSchema.safeParse({ templateVersion, body: form.body })
  const instant = z
    .string()
    .min(1)
    .transform((value, ctx) => {
      try {
        return Temporal.PlainDateTime.from(value)
          .toZonedDateTime(zone, { disambiguation: 'reject' })
          .toInstant()
          .toString()
      } catch {
        ctx.addIssue({
          code: 'custom',
          message: 'Informe data e horário válidos no fuso da clínica.',
        })
        return z.NEVER
      }
    })
  const localPeriod = z
    .object({ startsAt: instant, endsAt: instant })
    .safeParse({ startsAt: form.startsAt, endsAt: form.endsAt })
  if (!localPeriod.success) return localPeriod
  return textPayloadSchema.safeParse({
    templateVersion,
    body: form.body,
    period: localPeriod.data,
  })
}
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
export const textDocuments = {
  async read(patientId: string, id: string) {
    return textDocument(await clinicalDocuments.read(patientId, id))
  },
  async encounters(patientId: string, cursor?: string, signal?: AbortSignal) {
    const page = await request(
      `/v1/clinical/records/${patientId}/document-encounters${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      encounterPage,
      signal,
    )
    if (page.patientId !== patientId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return page
  },
  async context(
    patientId: string,
    encounterId: string,
    typeCode: TextDocumentCode,
  ) {
    const value = await request(
      `/v1/clinical/encounters/${encounterId}/document-context?typeCode=${typeCode}`,
      documentContextSchema,
    )
    if (
      value.patient.id !== patientId ||
      value.encounter.id !== encounterId ||
      value.type.code !== typeCode ||
      value.type.templateVersion !== value.initialPayload.templateVersion
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  async eligibleEncounter(
    patientId: string,
    encounterId: string,
    firstPage: DocumentEncounterPage,
    signal?: AbortSignal,
  ): Promise<boolean> {
    if (firstPage.patientId !== patientId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    let page = firstPage
    const seen = new Set<string>()
    for (;;) {
      if (page.items.some((item) => item.id === encounterId)) return true
      if (!page.nextCursor) return false
      if (seen.has(page.nextCursor))
        throw new ApiError(502, 'SERVICE_UNAVAILABLE')
      seen.add(page.nextCursor)
      page = await textDocuments.encounters(patientId, page.nextCursor, signal)
    }
  },
}
