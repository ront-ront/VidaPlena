import { z } from 'zod'
import { ApiError, apiClient } from './api-client'

// Projections of specs/shared/api-contracts.md#m3; policy values always come from the API.
export const videoPolicySchema = z.object({
  ticketTtlSeconds: z.number().positive(),
  sessionTtlMinutes: z.number().positive(),
  pretestMaxAgeSeconds: z.number().positive(),
  minUploadMbps: z.number().positive(),
  minDownloadMbps: z.number().positive(),
  reconnectSeconds: z.number().positive(),
  heartbeatSeconds: z.number().positive(),
  signalMaxBytes: z.number().positive(),
  signalMessagesPerSecond: z.number().int().positive(),
  signalMaxBufferedBytes: z.number().int().positive(),
  probeBytes: z.number().int().positive().max(4194304),
})
const status = z.enum(['pending', 'accepted', 'refused', 'revoked', 'outdated'])
const term = z.object({ version: z.string(), text: z.string() })
export const teleconsultTermsSchema = z.object({
  appointmentId: z.uuid(),
  appointmentVersion: z.number().int().positive(),
  teleconsultTerm: term,
  recordingTerm: term.nullable(),
  teleconsultConsentStatus: status,
  recordingConsentStatus: status,
  consent: z
    .object({
      eventId: z.uuid(),
      termVersion: z.string(),
      action: z.enum(['accept', 'refuse', 'revoke']),
      actorUserId: z.uuid(),
      guardianLinkId: z.uuid().nullable(),
      at: z.iso.datetime(),
    })
    .nullable(),
})
export type VideoPolicy = z.infer<typeof videoPolicySchema>
export type TeleconsultTerms = z.infer<typeof teleconsultTermsSchema>
export type VideoCapabilities = {
  camera: boolean
  microphone: boolean
  downloadMbps: number
  uploadMbps: number
  testedAt: string
}
export type DeviceCheckResult = VideoCapabilities & {
  checkedAt: number
  policy: VideoPolicy
}
export function currentDeviceCheck(value: DeviceCheckResult | null) {
  return (
    !!value &&
    value.camera &&
    value.microphone &&
    value.uploadMbps >= value.policy.minUploadMbps &&
    value.downloadMbps >= value.policy.minDownloadMbps &&
    performance.now() - value.checkedAt >= 0 &&
    performance.now() - value.checkedAt <
      value.policy.pretestMaxAgeSeconds * 1000
  )
}
function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw)
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
function base(id: string): `/v1/${string}` {
  return `/v1/teleconsultations/${z.uuid().parse(id)}`
}
export const teleconsultations = {
  async devicePolicy(appointmentId?: string, signal?: AbortSignal) {
    const path: `/v1/${string}` = appointmentId
      ? `${base(appointmentId)}/preflight`
      : '/v1/teleconsultations/device-check'
    return parse(
      z.object({ policy: videoPolicySchema }),
      await apiClient.request(path, { signal }),
    ).policy
  },
  async measure(
    policy: VideoPolicy,
    appointmentId?: string,
    signal?: AbortSignal,
  ) {
    const path: `/v1/${string}` = appointmentId
      ? `${base(appointmentId)}/network-probe`
      : '/v1/teleconsultations/network-probe'
    const downloadStart = performance.now()
    const downloaded = await apiClient.request<Blob>(
      path,
      { signal },
      { responseType: 'blob' },
    )
    const downloadMs = performance.now() - downloadStart
    if (
      downloaded.size !== policy.probeBytes ||
      downloaded.type !== 'application/octet-stream'
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    const body = new Blob([new ArrayBuffer(policy.probeBytes)], {
      type: 'application/octet-stream',
    })
    const uploadStart = performance.now()
    const uploaded = await apiClient.request<unknown>(path, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/octet-stream' },
      body,
    })
    const uploadMs = performance.now() - uploadStart
    if (
      parse(z.object({ bytes: z.number().int() }), uploaded).bytes !==
      policy.probeBytes
    )
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return {
      downloadMbps: (downloaded.size * 8) / Math.max(1, downloadMs) / 1000,
      uploadMbps: (body.size * 8) / Math.max(1, uploadMs) / 1000,
    }
  },
  async terms(id: string, signal?: AbortSignal) {
    return parse(
      teleconsultTermsSchema,
      await apiClient.request(`${base(id)}/terms`, { signal }),
    )
  },
  async consent(id: string, version: string, accepted: boolean) {
    return parse(
      z.object({
        eventId: z.uuid(),
        appointmentId: z.uuid(),
        appointmentVersion: z.number().int(),
        termVersion: z.string(),
        action: z.enum(['accept', 'refuse']),
        at: z.iso.datetime(),
      }),
      await apiClient.request(
        `${base(id)}/consent`,
        {
          method: 'POST',
          body: JSON.stringify({ termVersion: version, accepted }),
        },
        { expectedStatus: 201 },
      ),
    )
  },
}
