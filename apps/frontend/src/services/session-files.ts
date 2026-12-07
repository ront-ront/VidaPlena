import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

const incorporation = z.object({
  id: z.uuid(),
  recordId: z.uuid(),
  encounterId: z.uuid(),
  incorporatedBy: z.uuid(),
  incorporatedAt: z.iso.datetime(),
})
const receipt = z.object({
  sharedFileId: z.uuid(),
  fileId: z.uuid(),
  uploadedBy: z.uuid(),
  sharedAt: z.iso.datetime(),
})
export const sessionFileSchema = receipt.extend({
  visibility: z.literal('participants'),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  size: z.number().int().positive(),
  incorporation: incorporation.nullable(),
})
const policySchema = z.object({
  maxBytes: z.number().int().positive(),
  maxFiles: z.number().int().positive(),
  formats: z
    .array(
      z.object({
        contentType: z.string(),
        extensions: z.array(z.string().regex(/^\.[a-z0-9]+$/)).min(1),
      }),
    )
    .min(1),
})
const pageSchema = z.object({
  items: z.array(sessionFileSchema),
  policy: policySchema,
})
export type SessionFile = z.infer<typeof sessionFileSchema>
export type SessionFilePage = z.infer<typeof pageSchema>
export type SessionFilePolicy = SessionFilePage['policy']
const path = (appointmentId: string, sessionId: string): `/v1/${string}` =>
  `/v1/teleconsultations/${z.uuid().parse(appointmentId)}/sessions/${z.uuid().parse(sessionId)}/files`
async function parsed<T>(
  schema: z.ZodType<T>,
  url: `/v1/${string}`,
  init?: RequestInit,
  expectedStatus?: number,
): Promise<T> {
  const result = schema.safeParse(
    await apiClient.request(
      url,
      init,
      expectedStatus ? { expectedStatus } : undefined,
    ),
  )
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
export function validateSessionFile(
  file: File,
  policy: SessionFilePolicy,
): string | null {
  const schema = z
    .custom<File>((value) => value instanceof File)
    .superRefine((value, ctx) => {
      const extension = value.name
        .slice(value.name.lastIndexOf('.'))
        .toLowerCase()
      const format = policy.formats.find((item) =>
        item.extensions.includes(extension),
      )
      if (!format || (value.type && value.type !== format.contentType))
        ctx.addIssue({
          code: 'custom',
          message: 'Formato ou extensão não permitido para esta sessão.',
        })
      if (value.size <= 0 || value.size > policy.maxBytes)
        ctx.addIssue({
          code: 'custom',
          message: `O arquivo deve ter conteúdo e até ${(policy.maxBytes / 1024 / 1024).toLocaleString('pt-BR')} MB.`,
        })
    })
  const result = schema.safeParse(file)
  return result.success
    ? null
    : (result.error.issues[0]?.message ?? 'Confira o arquivo.')
}
export const sessionFiles = {
  list: (appointmentId: string, sessionId: string, signal?: AbortSignal) =>
    parsed(pageSchema, path(appointmentId, sessionId), { signal }),
  upload: (
    appointmentId: string,
    sessionId: string,
    file: File,
    signal?: AbortSignal,
  ) => {
    const body = new FormData()
    body.append('data', JSON.stringify({ visibility: 'participants' }))
    body.append('file', file)
    return parsed(
      receipt,
      path(appointmentId, sessionId),
      { method: 'POST', body, signal },
      201,
    )
  },
  attach: (
    appointmentId: string,
    sessionId: string,
    sharedFileId: string,
    input: { patientId: string; encounterId: string; reason: string },
    signal?: AbortSignal,
  ) =>
    parsed(
      incorporation.extend({ sharedFileId: z.uuid(), fileId: z.uuid() }),
      `${path(appointmentId, sessionId)}/${z.uuid().parse(sharedFileId)}/attach-to-record`,
      { method: 'POST', body: JSON.stringify(input), signal },
      201,
    ),
  async clinical(id: string, signal?: AbortSignal) {
    const file = await parsed(
      sessionFileSchema.extend({ sourceSessionId: z.uuid(), incorporation }),
      `/v1/clinical/session-files/${z.uuid().parse(id)}`,
      { signal },
    )
    if (file.incorporation.id !== id)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return file
  },
  async download(file: SessionFile, signal?: AbortSignal) {
    const link = await parsed(
      z.object({
        url: z.string().regex(/^\/v1\/file-download\/[A-Za-z0-9_.-]{40,1024}$/),
        expiresAt: z.iso.datetime(),
      }),
      `/v1/files/${z.uuid().parse(file.fileId)}/download-link`,
      { method: 'POST', signal },
    )
    const blob = await apiClient.request<Blob>(
      link.url as `/v1/${string}`,
      { signal },
      { responseType: 'blob' },
    )
    if (blob.size !== file.size || blob.type !== file.contentType)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return blob
  },
}
