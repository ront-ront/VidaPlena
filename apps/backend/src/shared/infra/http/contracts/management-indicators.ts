import { z } from 'zod'

export const indicatorsQuery = z.strictObject({
  from: z.iso.date(),
  to: z.iso.date(),
  specialtyId: z.uuid().optional(),
  professionalId: z.uuid().optional(),
})
export const indicatorMetricSchema = z.strictObject({
  value: z.number().nonnegative().nullable(),
  denominator: z.number().nonnegative().nullable(),
  suppressed: z.boolean(),
  insufficientData: z.boolean(),
})
export const indicatorsResponse = z.strictObject({
  period: z.strictObject({
    from: z.iso.date(),
    to: z.iso.date(),
    timeZone: z.string(),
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
