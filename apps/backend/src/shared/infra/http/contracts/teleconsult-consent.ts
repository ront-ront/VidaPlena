import { z } from 'zod'
import { idSchema } from './m0'

export const teleconsultParams = z.object({ appointmentId: idSchema })
const termVersion = z.string().trim().min(1).max(50)
export const teleconsultConsentBody = z.strictObject({
  termVersion,
  accepted: z.boolean(),
  guardianLinkId: idSchema.optional(),
})
export const teleconsultRevokeBody = z.strictObject({ termVersion })
export const teleconsultEventResponse = z.object({
  eventId: idSchema,
  appointmentId: idSchema,
  appointmentVersion: z.number().int().positive(),
  termVersion,
  action: z.enum(['accept', 'refuse', 'revoke']),
  actorUserId: idSchema,
  guardianLinkId: idSchema.nullable(),
  at: z.iso.datetime(),
})
export const teleconsultConsentResponse = teleconsultEventResponse.extend({
  endRequested: z.boolean(),
})
export const teleconsultTermsResponse = z.object({
  appointmentId: idSchema,
  appointmentVersion: z.number().int().positive(),
  teleconsultTerm: z.object({ version: termVersion, text: z.string() }),
  recordingTerm: z
    .object({ version: termVersion, text: z.string() })
    .nullable(),
  recordingConsentStatus: z.enum([
    'pending',
    'accepted',
    'refused',
    'revoked',
    'outdated',
  ]),
  teleconsultConsentStatus: z.enum([
    'pending',
    'accepted',
    'refused',
    'revoked',
    'outdated',
  ]),
  consent: teleconsultEventResponse.nullable(),
})
