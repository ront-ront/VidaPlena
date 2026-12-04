import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

const linkSchema = z.object({
  url: z.string().regex(/^\/v1\/file-download\/[A-Za-z0-9_.-]{40,1024}$/),
  expiresAt: z.iso.datetime(),
})
export async function clinicalFileBlob(
  file: { id: string; contentType: string; size: number; sha256: string },
  signal?: AbortSignal,
) {
  z.uuid().parse(file.id)
  const link = linkSchema.safeParse(
    await apiClient.request<unknown>(`/v1/files/${file.id}/download-link`, {
      method: 'POST',
      signal,
    }),
  )
  if (!link.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  // Each preview/download obtains a fresh authorization and audited delivery.
  const blob = await apiClient.request<Blob>(
    link.data.url as `/v1/${string}`,
    { signal },
    { responseType: 'blob' },
  )
  if (blob.size !== file.size || blob.type !== file.contentType)
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  const sha256 = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  if (sha256 !== file.sha256) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return blob
}
