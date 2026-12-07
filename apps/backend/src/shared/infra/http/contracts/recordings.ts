import { z } from 'zod'
export const recordingMetadata = z.strictObject({
  consentEventId: z.uuid(),
  startedAt: z.iso.datetime(),
  stoppedAt: z.iso.datetime(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
})
export const recordingReceipt = z.object({
  recordingId: z.uuid(),
  status: z.literal('stopped'),
  retentionUntil: z.iso.datetime(),
})
export const recordingListResponse = z.object({
  items: z.array(
    recordingReceipt.extend({
      startedAt: z.iso.datetime(),
      stoppedAt: z.iso.datetime(),
      durationMs: z.number().int().positive(),
      fileId: z.uuid(),
      file: z.object({
        id: z.uuid(),
        contentType: z.literal('video/webm'),
        size: z.number().int().positive(),
        sha256: z.string().regex(/^[a-f0-9]{64}$/),
      }),
    }),
  ),
})

export const recordingRevokeBody = z
  .strictObject({ reason: z.string().max(1000).optional() })
  .optional()
export const recordingRevoked = z.object({
  status: z.literal('revoked'),
  revokedAt: z.iso.datetime(),
  deletionJobId: z.uuid(),
})
