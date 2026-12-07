import { z } from 'zod'
import { ApiError, apiClient } from './api-client'
import { publicEnv } from './env'
import { type DeviceCheckResult, videoPolicySchema } from './teleconsultations'
export const videoMemberSchema = z.object({
  participantId: z.uuid(),
  role: z.enum(['patient', 'professional']),
  connectionState: z.enum(['pending', 'connected', 'disconnected', 'left']),
})
export const videoSummarySchema = z.object({
  sessionId: z.uuid(),
  status: z.enum(['waiting', 'active', 'reconnecting', 'ended']),
  startedAt: z.iso.datetime().nullable(),
  endedAt: z.iso.datetime().nullable(),
  expiresAt: z.iso.datetime(),
  reconnectUntil: z.iso.datetime().nullable(),
  participants: z.array(videoMemberSchema),
  policy: videoPolicySchema,
})
export const videoGrantSchema = z
  .object({
    sessionId: z.uuid(),
    participantId: z.uuid(),
    role: z.enum(['patient', 'professional']),
    status: z.enum(['waiting', 'active', 'reconnecting', 'ended']),
    clinicalContext: z.object({ patientId: z.uuid() }).nullable(),
    wsTicket: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    expiresAt: z.iso.datetime(),
    ticketExpiresAt: z.iso.datetime(),
    iceServers: z.array(
      z.object({
        urls: z.array(z.string()),
        username: z.string().optional(),
        credential: z.string().optional(),
      }),
    ),
    policy: videoPolicySchema,
  })
  .refine(
    (value) => (value.role === 'professional') === !!value.clinicalContext,
  )
export type VideoGrant = z.infer<typeof videoGrantSchema>
export type VideoSummary = z.infer<typeof videoSummarySchema>
export type VideoRole = VideoGrant['role']
export type VideoEndReason =
  | 'user_left'
  | 'professional_ended'
  | 'technical_failure'
export function videoSignalUrl(ticket: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(ticket))
    throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  const url = new URL(
    '/v1/teleconsultations/signal',
    publicEnv.NEXT_PUBLIC_API_ORIGIN,
  )
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.searchParams.set('ticket', ticket)
  return url.toString()
}
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) throw new ApiError(502, 'SERVICE_UNAVAILABLE')
  return result.data
}
const path = (id: string): `/v1/${string}` =>
  `/v1/teleconsultations/${z.uuid().parse(id)}/sessions`
export const videoSessions = {
  async role(id: string, signal?: AbortSignal) {
    const result = parse(
      z.object({
        appointmentId: z.uuid(),
        role: z.enum(['patient', 'professional']),
      }),
      await apiClient.request(
        `/v1/teleconsultations/${z.uuid().parse(id)}/preflight`,
        { signal },
      ),
    )
    if (result.appointmentId !== id)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    return result.role
  },
  async create(id: string, check: DeviceCheckResult, signal?: AbortSignal) {
    const { camera, microphone, downloadMbps, uploadMbps, testedAt } = check
    return parse(
      videoGrantSchema,
      await apiClient.request(
        path(id),
        {
          method: 'POST',
          signal,
          body: JSON.stringify({
            clientCapabilities: {
              camera,
              microphone,
              downloadMbps,
              uploadMbps,
              testedAt,
            },
          }),
        },
        { expectedStatus: 201 },
      ),
    )
  },
  async read(id: string, sessionId: string, signal?: AbortSignal) {
    return parse(
      videoSummarySchema,
      await apiClient.request(`${path(id)}/${z.uuid().parse(sessionId)}`, {
        signal,
      }),
    )
  },
  async end(
    id: string,
    sessionId: string,
    reason: VideoEndReason = 'user_left',
  ) {
    return parse(
      z.object({ status: z.literal('ended'), endedAt: z.iso.datetime() }),
      await apiClient.request(`${path(id)}/${z.uuid().parse(sessionId)}/end`, {
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({ reason }),
      }),
    )
  },
}
