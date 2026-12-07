import { z } from 'zod'
import { videoParams } from './video-sessions'
export const sessionFileParams = videoParams.extend({ sharedFileId: z.uuid() })
export const clinicalSessionFileParams = z.object({ id: z.uuid() })
export const sessionFileMetadata = z.strictObject({
  visibility: z.literal('participants'),
})
export const sessionFileIncorporationBody = z.strictObject({
  patientId: z.uuid(),
  encounterId: z.uuid(),
  reason: z.string().trim().min(1).max(1000),
})
export const sessionFileReceipt = z.object({
  sharedFileId: z.uuid(),
  fileId: z.uuid(),
  uploadedBy: z.uuid(),
  sharedAt: z.iso.datetime(),
})
export const sessionFileIncorporationResponse = z.object({
  id: z.uuid(),
  sharedFileId: z.uuid(),
  fileId: z.uuid(),
  recordId: z.uuid(),
  encounterId: z.uuid(),
  incorporatedBy: z.uuid(),
  incorporatedAt: z.iso.datetime(),
})
export const sessionFileListResponse = z.object({
  policy: z.object({
    maxBytes: z.number().int().positive(),
    maxFiles: z.number().int().positive(),
    formats: z.array(
      z.object({ contentType: z.string(), extensions: z.array(z.string()) }),
    ),
  }),
  items: z.array(
    sessionFileReceipt.extend({
      visibility: z.literal('participants'),
      contentType: z.string(),
      size: z.number().int().positive(),
      incorporation: sessionFileIncorporationResponse
        .omit({ sharedFileId: true, fileId: true })
        .nullable(),
    }),
  ),
})
export const clinicalSessionFileResponse =
  sessionFileListResponse.shape.items.element.extend({
    sourceSessionId: z.uuid(),
    incorporation: sessionFileIncorporationResponse.omit({
      sharedFileId: true,
      fileId: true,
    }),
  })
