import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

// Client projections of specs/shared/api-contracts.md M4/P-91. Formulas remain on the API.
export const indicatorFiltersSchema = z
  .strictObject({
    from: z.iso.date(),
    to: z.iso.date(),
    specialtyId: z.uuid().optional(),
    professionalId: z.uuid().optional(),
  })
  .refine((value) => value.from <= value.to, {
    path: ['to'],
    message: 'A data final deve ser igual ou posterior à inicial.',
  })
export const indicatorMetricSchema = z.strictObject({
  value: z.number().nonnegative().nullable(),
  denominator: z.number().nonnegative().nullable(),
  suppressed: z.boolean(),
  insufficientData: z.boolean(),
})
const zone = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: value })
    return true
  } catch {
    return false
  }
})
export const indicatorsSchema = z.strictObject({
  period: z.strictObject({
    from: z.iso.date(),
    to: z.iso.date(),
    timeZone: zone,
  }),
  filters: z.strictObject({
    specialtyId: z.uuid().nullable(),
    professionalId: z.uuid().nullable(),
  }),
  occupancy: indicatorMetricSchema,
  absence: indicatorMetricSchema,
  visitsBySpecialty: z.array(
    z.strictObject({
      specialtyId: z.uuid(),
      label: z.string(),
      metric: indicatorMetricSchema,
    }),
  ),
  visitsByModality: z.array(
    z.strictObject({
      modality: z.enum(['onsite', 'remote']),
      label: z.string(),
      metric: indicatorMetricSchema,
    }),
  ),
  productivity: z.array(
    z.strictObject({
      professionalId: z.uuid(),
      label: z.string(),
      metric: indicatorMetricSchema,
    }),
  ),
  privacy: z.strictObject({
    suppressed: z.boolean(),
    reason: z.enum(['small_group', 'policy_pending']).nullable(),
  }),
  formulaVersion: z.literal('m4-dev-1'),
  generatedAt: z.iso.datetime(),
})
export type IndicatorFilters = z.infer<typeof indicatorFiltersSchema>
export type IndicatorMetric = z.infer<typeof indicatorMetricSchema>
export type Indicators = z.infer<typeof indicatorsSchema>
export type IndicatorOption = { id: string; label: string; active: boolean }
function parse<T>(schema: z.ZodType<T>, raw: unknown) {
  const result = schema.safeParse(raw)
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
export function monthPeriod(localDate: string) {
  const date = z.iso.date().parse(localDate),
    [year, month] = date.split('-').map(Number)
  return {
    from: `${date.slice(0, 7)}-01`,
    to: `${date.slice(0, 7)}-${new Date(Date.UTC(year, month, 0)).getUTCDate()}`,
  }
}
async function options(
  kind: 'specialties' | 'professionals',
  signal: AbortSignal,
) {
  const item = z
    .object({
      id: z.uuid(),
      name: z.string().optional(),
      displayName: z.string().optional(),
      active: z.boolean(),
    })
    .refine(
      (value) => !!(kind === 'specialties' ? value.name : value.displayName),
    )
  const schema = z.object({
    items: z.array(item),
    nextCursor: z.string().nullable(),
  })
  const found = new Map<string, IndicatorOption>(),
    seen = new Set<string>()
  let cursor: string | null = null
  do {
    const page = parse(
      schema,
      await apiClient.request(
        `/v1/admin/${kind}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
        { signal },
      ),
    )
    for (const value of page.items)
      found.set(value.id, {
        id: value.id,
        label: (kind === 'specialties' ? value.name : value.displayName) ?? '',
        active: value.active,
      })
    cursor = page.nextCursor
    if (cursor && seen.has(cursor))
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    if (cursor) seen.add(cursor)
  } while (cursor)
  return [...found.values()]
}
export const managementIndicators = {
  async context(signal: AbortSignal) {
    return parse(
      z.object({
        clinicTimeZone: zone,
        localDate: z.iso.date(),
        serverNow: z.iso.datetime(),
      }),
      await apiClient.request('/v1/scheduling/context', { signal }),
    )
  },
  async options(signal: AbortSignal) {
    const [specialties, professionals] = await Promise.all([
      options('specialties', signal),
      options('professionals', signal),
    ])
    return { specialties, professionals }
  },
  async read(filters: IndicatorFilters, signal: AbortSignal) {
    const input = indicatorFiltersSchema.parse(filters),
      query = new URLSearchParams()
    for (const [key, value] of Object.entries(input))
      if (value) query.set(key, value)
    const result = parse(
      indicatorsSchema,
      await apiClient.request(`/v1/management/indicators?${query}`, { signal }),
    )
    if (
      result.period.from !== input.from ||
      result.period.to !== input.to ||
      result.filters.specialtyId !== (input.specialtyId ?? null) ||
      result.filters.professionalId !== (input.professionalId ?? null)
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return result
  },
}
