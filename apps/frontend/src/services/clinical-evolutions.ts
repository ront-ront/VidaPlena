import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

export const evolutionFields = [
  'complaint',
  'history',
  'physicalExam',
  'diagnosticHypotheses',
  'conduct',
] as const
export type EvolutionField = (typeof evolutionFields)[number]
export const evolutionLabels: Record<EvolutionField, string> = {
  complaint: 'Queixa',
  history: 'História clínica',
  physicalExam: 'Exame físico',
  diagnosticHypotheses: 'Hipóteses diagnósticas',
  conduct: 'Conduta',
}
const term = z.object({
  code: z.string(),
  description: z.string(),
  version: z.string(),
  source: z.string(),
  demo: z.boolean(),
})
const fields = z.object({
  complaint: z.string().max(20000),
  history: z.string().max(20000),
  physicalExam: z.string().max(20000),
  diagnosticHypotheses: z.string().max(20000),
  conduct: z.string().max(20000),
  diagnosisCodes: z.array(term).max(50),
})
const receipt = z.object({
  evolutionId: z.uuid(),
  draftVersion: z.number().int().positive(),
  savedAt: z.iso.datetime(),
  status: z.literal('draft'),
})
const draft = receipt.extend({
  encounterId: z.uuid(),
  patientId: z.uuid(),
  authorProfessionalId: z.uuid(),
  ...fields.shape,
})
const author = z.object({ id: z.uuid(), name: z.string() })
const addendum = z.object({
  addendumId: z.uuid(),
  originalEvolutionId: z.uuid(),
  authorProfessionalId: z.uuid(),
  author,
  reason: z.string(),
  correctionText: z.string(),
  createdAt: z.iso.datetime(),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
})
const finalized = draft.omit({ status: true }).extend({
  status: z.literal('finalized'),
  patient: z.object({
    id: z.uuid(),
    name: z.string(),
    birthDate: z.iso.date(),
  }),
  author,
  finalizedAt: z.iso.datetime(),
  contentHash: z.string().regex(/^[a-f0-9]{64}$/),
  integrityVersion: z.literal(1),
  attachments: z.array(
    z.object({
      id: z.uuid(),
      contentType: z.string(),
      size: z.number(),
      sha256: z.string(),
      scanStatus: z.string(),
    }),
  ),
  addenda: z.array(addendum),
  legalSignatureStatus: z.literal('not_provided'),
})
export const draftConflictSchema = z.object({
  evolutionId: z.uuid(),
  currentDraftVersion: z.number().int().positive(),
  savedAt: z.iso.datetime(),
  status: z.enum(['draft', 'finalized']),
})
export type EvolutionForm = z.infer<typeof fields>
export type EvolutionReceipt = z.infer<typeof receipt>
export type DraftEvolution = z.infer<typeof draft>
export type FinalizedEvolution = z.infer<typeof finalized>
export type Evolution = DraftEvolution | FinalizedEvolution
export type DiagnosisTerm = z.infer<typeof term>
export function emptyEvolutionForm(): EvolutionForm {
  return {
    complaint: '',
    history: '',
    physicalExam: '',
    diagnosticHypotheses: '',
    conduct: '',
    diagnosisCodes: [],
  }
}
export function evolutionForm(value: EvolutionForm): EvolutionForm {
  return {
    complaint: value.complaint,
    history: value.history,
    physicalExam: value.physicalExam,
    diagnosticHypotheses: value.diagnosticHypotheses,
    conduct: value.conduct,
    diagnosisCodes: value.diagnosisCodes,
  }
}
async function request<T>(
  path: `/v1/${string}`,
  schema: z.ZodType<T>,
  init?: RequestInit,
) {
  const result = schema.safeParse(await apiClient.request<unknown>(path, init))
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
function payload(form: EvolutionForm, includeDiagnoses = true) {
  const parsed = fields.parse(form)
  const { diagnosisCodes, ...texts } = parsed
  return {
    ...texts,
    ...(includeDiagnoses
      ? {
          diagnosisCodes: diagnosisCodes.map(({ code, version }) => ({
            code,
            version,
          })),
        }
      : {}),
  }
}
export const clinicalEvolutions = {
  async start(appointmentId: string) {
    return request(
      '/v1/clinical/encounters',
      z.object({
        encounter: z.object({
          id: z.uuid(),
          appointmentId: z.uuid(),
          status: z.enum(['in_progress', 'completed']),
          startedAt: z.iso.datetime(),
          endedAt: z.iso.datetime().nullable(),
        }),
      }),
      { method: 'POST', body: JSON.stringify({ appointmentId }) },
    )
  },
  policy: () =>
    request(
      '/v1/clinical/evolution-policy',
      z.object({ requiredFields: z.array(z.enum(evolutionFields)) }),
    ),
  async lookup(encounterId: string): Promise<Evolution | null> {
    try {
      const result = await request(
        `/v1/clinical/encounters/${encounterId}/evolutions/draft`,
        z.object({ evolution: draft.nullable() }),
      )
      if (result.evolution && result.evolution.encounterId !== encounterId)
        throw new ApiError(502, 'SERVICE_UNAVAILABLE')
      return result.evolution
    } catch (error) {
      const conflict =
        error instanceof ApiError && error.status === 409
          ? draftConflictSchema.safeParse(error.draftConflict)
          : null
      if (conflict?.success && conflict.data.status === 'finalized') {
        const result = await clinicalEvolutions.read(conflict.data.evolutionId)
        if (result.encounterId !== encounterId)
          throw new ApiError(502, 'SERVICE_UNAVAILABLE')
        return result
      }
      throw error
    }
  },
  async read(id: string): Promise<Evolution> {
    const result = await request(
      `/v1/clinical/evolutions/${id}`,
      z.discriminatedUnion('status', [draft, finalized]),
    )
    if (result.evolutionId !== id)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    if (result.status === 'finalized' && result.patient.id !== result.patientId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return result
  },
  create: (encounterId: string, form: EvolutionForm) =>
    request(
      `/v1/clinical/encounters/${encounterId}/evolutions/draft`,
      receipt,
      { method: 'POST', body: JSON.stringify(payload(form)) },
    ),
  patch: (
    id: string,
    form: EvolutionForm,
    expectedDraftVersion: number,
    nonce: string,
    includeDiagnoses: boolean,
  ) =>
    request(`/v1/clinical/evolutions/${id}/draft`, receipt, {
      method: 'PATCH',
      headers: { 'Idempotency-Key': nonce },
      body: JSON.stringify({
        ...payload(form, includeDiagnoses),
        expectedDraftVersion,
      }),
    }),
  finalize: (id: string, expectedDraftVersion: number) =>
    request(
      `/v1/clinical/evolutions/${id}/finalize`,
      z.object({
        evolutionId: z.uuid(),
        status: z.literal('finalized'),
        finalizedAt: z.iso.datetime(),
        contentHash: z.string().regex(/^[a-f0-9]{64}$/),
        integrityVersion: z.literal(1),
        legalSignatureStatus: z.literal('not_provided'),
      }),
      { method: 'POST', body: JSON.stringify({ expectedDraftVersion }) },
    ),
  addendum: (id: string, reason: string, correctionText: string) =>
    request(`/v1/clinical/evolutions/${id}/addenda`, addendum, {
      method: 'POST',
      body: JSON.stringify({ reason, correctionText }),
    }),
  terms(q: string, cursor?: string, signal?: AbortSignal) {
    const query = new URLSearchParams({ q })
    if (cursor) query.set('cursor', cursor)
    return request(
      `/v1/terminologies/cid10?${query}`,
      z.object({
        items: z.array(term),
        nextCursor: z.uuid().nullable(),
        catalogVersion: z.string().nullable(),
        demo: z.boolean(),
      }),
      { signal },
    )
  },
  async mine(patientId: string, cursor?: string) {
    const query = new URLSearchParams({ patientId })
    if (cursor) query.set('cursor', cursor)
    const result = await request(
      `/v1/clinical/evolutions/mine?${query}`,
      z.object({
        items: z.array(
          z.object({
            evolutionId: z.uuid(),
            encounterId: z.uuid(),
            patientId: z.uuid(),
            finalizedAt: z.iso.datetime(),
            summary: z.string(),
          }),
        ),
        nextCursor: z.uuid().nullable(),
      }),
    )
    if (result.items.some((item) => item.patientId !== patientId))
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return result
  },
}
