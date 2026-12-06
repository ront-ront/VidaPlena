import { z } from 'zod'

export { teleconsultConsentBody as recordingConsentBody } from './teleconsult-consent'
export const recordingConsentStatusSchema = z.enum([
  'pending',
  'accepted',
  'refused',
  'revoked',
  'outdated',
])
export const recordingConsentReceipt = z.object({
  eventId: z.uuid(),
  status: recordingConsentStatusSchema,
  at: z.iso.datetime(),
})
export const recordingConsentEventSchema = z.object({
  eventId: z.uuid(),
  sessionId: z.uuid(),
  patientId: z.uuid(),
  actorId: z.uuid(),
  guardianLinkId: z.uuid().nullable(),
  termVersion: z.string(),
  kind: z.enum(['grant', 'reject', 'revoke']),
  at: z.iso.datetime(),
})
export const recordingConsentResponse = z.object({
  sessionId: z.uuid(),
  term: z.object({ version: z.string(), text: z.string() }),
  status: recordingConsentStatusSchema,
  recordingAllowed: z.boolean(),
  consent: recordingConsentEventSchema.nullable(),
})
