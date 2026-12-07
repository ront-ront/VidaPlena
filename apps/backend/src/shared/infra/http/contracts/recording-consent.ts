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
  serverNow: z.iso.datetime(),
  policy: z.object({
    maxBytes: z.number().int().positive(),
    maxMinutes: z.number().positive(),
    maxFiles: z.number().int().positive(),
    heartbeatSeconds: z.number().positive(),
    captureLeaseSeconds: z.number().positive(),
    uploadGraceMinutes: z.number().positive(),
    durationToleranceSeconds: z.number().nonnegative(),
    retrySeconds: z.number().positive(),
  }),
  control: z.object({
    requestedAt: z.iso.datetime().nullable(),
    capture: z
      .object({
        captureId: z.uuid(),
        consentEventId: z.uuid(),
        startedAt: z.iso.datetime(),
        expiresAt: z.iso.datetime(),
      })
      .nullable(),
  }),
})
export const recordingControlResponse = recordingConsentResponse.pick({
  serverNow: true,
  control: true,
})
export const recordingControlBody = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('request') }),
  ...(['start', 'renew', 'stop'] as const).map((action) =>
    z.strictObject({
      action: z.literal(action),
      captureId: z.uuid(),
      consentEventId: z.uuid(),
    }),
  ),
])
