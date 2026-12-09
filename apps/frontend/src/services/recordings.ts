import { z } from 'zod'
import { ApiError, apiClient } from './api-client'
import { clinicalFileBlob } from './clinical-files'

export const recordingConsentStatusSchema = z.enum([
  'pending',
  'accepted',
  'refused',
  'revoked',
  'outdated',
])
export const recordingControlSchema = z.object({
  requestedAt: z.iso.datetime().nullable(),
  capture: z
    .object({
      captureId: z.uuid(),
      consentEventId: z.uuid(),
      startedAt: z.iso.datetime(),
      expiresAt: z.iso.datetime(),
    })
    .nullable(),
})
export const recordingConsentNoticeSchema = z
  .object({
    status: recordingConsentStatusSchema,
    recordingAllowed: z.boolean(),
  })
  .refine((value) => value.recordingAllowed === (value.status === 'accepted'))
const stateSchema = z
  .object({
    sessionId: z.uuid(),
    term: z.object({ version: z.string().min(1), text: z.string().min(1) }),
    status: recordingConsentStatusSchema,
    recordingAllowed: z.boolean(),
    consent: z
      .object({
        eventId: z.uuid(),
        kind: z.enum(['grant', 'reject', 'revoke']),
        at: z.iso.datetime(),
        termVersion: z.string(),
      })
      .nullable(),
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
    control: recordingControlSchema,
  })
  .refine(
    (value) =>
      value.recordingAllowed === (value.status === 'accepted') &&
      (!value.recordingAllowed ||
        (value.consent?.kind === 'grant' &&
          value.consent.termVersion === value.term.version)) &&
      (!value.control.capture ||
        (value.recordingAllowed &&
          value.control.capture.consentEventId === value.consent?.eventId)),
  )
const controlResponse = z.object({
  serverNow: z.iso.datetime(),
  control: recordingControlSchema,
})
const controlCommand = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('request') }),
  ...(['start', 'renew', 'stop'] as const).map((action) =>
    z.strictObject({
      action: z.literal(action),
      captureId: z.uuid(),
      consentEventId: z.uuid(),
    }),
  ),
])
const receipt = z.object({
  recordingId: z.uuid(),
  status: z.literal('stopped'),
  retentionUntil: z.iso.datetime(),
})
export const recordingItemSchema = receipt
  .extend({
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
  })
  .refine((value) => value.fileId === value.file.id)
const uploadMetadata = z.strictObject({
  consentEventId: z.uuid(),
  startedAt: z.iso.datetime(),
  stoppedAt: z.iso.datetime(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
})
export type RecordingState = z.infer<typeof stateSchema>
export type RecordingPolicy = RecordingState['policy']
export type RecordingControl = z.infer<typeof recordingControlSchema>
export type RecordingItem = z.infer<typeof recordingItemSchema>
export type RecordingCommand = z.infer<typeof controlCommand>
const base = (appointmentId: string, sessionId: string): `/v1/${string}` =>
  `/v1/teleconsultations/${z.uuid().parse(appointmentId)}/sessions/${z.uuid().parse(sessionId)}`
async function parsed<T>(
  schema: z.ZodType<T>,
  path: `/v1/${string}`,
  init?: RequestInit,
  expectedStatus?: number,
) {
  const result = schema.safeParse(
    await apiClient.request(
      path,
      init,
      expectedStatus ? { expectedStatus } : undefined,
    ),
  )
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
export const recordings = {
  async state(appointmentId: string, sessionId: string, signal?: AbortSignal) {
    const value = await parsed(
      stateSchema,
      `${base(appointmentId, sessionId)}/recording-consent`,
      { signal },
    )
    if (value.sessionId !== sessionId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return value
  },
  consent: (
    appointmentId: string,
    sessionId: string,
    termVersion: string,
    accepted: boolean,
    signal?: AbortSignal,
  ) =>
    parsed(
      z.object({
        eventId: z.uuid(),
        status: recordingConsentStatusSchema,
        at: z.iso.datetime(),
      }),
      `${base(appointmentId, sessionId)}/recording-consent`,
      {
        method: 'POST',
        body: JSON.stringify({ termVersion, accepted }),
        signal,
      },
      201,
    ),
  control: (
    appointmentId: string,
    sessionId: string,
    input: RecordingCommand,
    signal?: AbortSignal,
  ) =>
    parsed(
      controlResponse,
      `${base(appointmentId, sessionId)}/recording-control`,
      {
        method: 'POST',
        body: JSON.stringify(controlCommand.parse(input)),
        signal,
      },
    ),
  revoke: (appointmentId: string, sessionId: string, signal?: AbortSignal) =>
    parsed(
      z.object({
        status: z.literal('revoked'),
        revokedAt: z.iso.datetime(),
        deletionJobId: z.uuid(),
      }),
      `${base(appointmentId, sessionId)}/recordings/revoke`,
      { method: 'POST', body: '{}', signal },
    ),
  list: (appointmentId: string, sessionId: string, signal?: AbortSignal) =>
    parsed(
      z.object({ items: z.array(recordingItemSchema) }),
      `${base(appointmentId, sessionId)}/recordings`,
      { signal },
    ),
  async upload(
    appointmentId: string,
    sessionId: string,
    blob: Blob,
    input: Omit<z.infer<typeof uploadMetadata>, 'sha256'> & { sha256?: string },
    signal?: AbortSignal,
  ) {
    const digest = input.sha256
      ? null
      : await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
    signal?.throwIfAborted()
    const sha256 =
      input.sha256 ??
      [...new Uint8Array(digest ?? new ArrayBuffer(0))]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')
    const body = new FormData()
    body.append(
      'data',
      JSON.stringify(uploadMetadata.parse({ ...input, sha256 })),
    )
    body.append(
      'file',
      new File([blob], 'teleconsulta.webm', { type: 'video/webm' }),
    )
    return parsed(
      receipt,
      `${base(appointmentId, sessionId)}/recordings`,
      { method: 'POST', body, signal },
      201,
    )
  },
  download: (item: RecordingItem, signal?: AbortSignal) =>
    clinicalFileBlob(item.file, signal),
}
