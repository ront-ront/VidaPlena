import { z } from 'zod'
import { idSchema } from './m0'
import { teleconsultParams } from './teleconsult-consent'

export const videoParams = teleconsultParams.extend({ id: idSchema })
export const videoCapabilities = z.strictObject({
  camera: z.boolean(),
  microphone: z.boolean(),
  downloadMbps: z.number().finite().nonnegative(),
  uploadMbps: z.number().finite().nonnegative(),
  testedAt: z.iso.datetime(),
})
export const createVideoBody = z.strictObject({
  clientCapabilities: videoCapabilities,
})
export const endVideoBody = z.strictObject({
  reason: z.enum(['user_left', 'professional_ended', 'technical_failure']),
})
const base = {
  sessionId: idSchema,
  participantId: idSchema,
  seq: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  at: z.iso.datetime().optional(),
}
export const videoSignalSchema = z.discriminatedUnion('type', [
  z.strictObject({
    ...base,
    type: z.literal('join'),
    payload: z.strictObject({}),
  }),
  z.strictObject({
    ...base,
    type: z.literal('offer'),
    payload: z.strictObject({
      type: z.literal('offer'),
      sdp: z.string().min(1),
    }),
  }),
  z.strictObject({
    ...base,
    type: z.literal('answer'),
    payload: z.strictObject({
      type: z.literal('answer'),
      sdp: z.string().min(1),
    }),
  }),
  z.strictObject({
    ...base,
    type: z.literal('ice-candidate'),
    payload: z.strictObject({
      candidate: z.string(),
      sdpMid: z.string().nullable().optional(),
      sdpMLineIndex: z.number().int().nonnegative().nullable().optional(),
      usernameFragment: z.string().optional(),
    }),
  }),
  z.strictObject({
    ...base,
    type: z.literal('connection-state'),
    payload: z.strictObject({
      state: z.enum([
        'new',
        'connecting',
        'connected',
        'disconnected',
        'failed',
        'closed',
      ]),
    }),
  }),
  z.strictObject({
    ...base,
    type: z.literal('leave'),
    payload: z.strictObject({}),
  }),
])
export const videoPolicyResponse = z.object({
  ticketTtlSeconds: z.number(),
  sessionTtlMinutes: z.number(),
  pretestMaxAgeSeconds: z.number(),
  minUploadMbps: z.number(),
  minDownloadMbps: z.number(),
  reconnectSeconds: z.number(),
  heartbeatSeconds: z.number(),
  signalMaxBytes: z.number(),
  signalMessagesPerSecond: z.number(),
  signalMaxBufferedBytes: z.number(),
  probeBytes: z.number(),
})
export const videoSessionCreatedResponse = z.object({
  sessionId: idSchema,
  participantId: idSchema,
  role: z.enum(['patient', 'professional']),
  clinicalContext: z.object({ patientId: idSchema }).nullable(),
  status: z.enum(['waiting', 'active', 'reconnecting', 'ended']),
  wsTicket: z.string(),
  expiresAt: z.iso.datetime(),
  ticketExpiresAt: z.iso.datetime(),
  iceServers: z.array(
    z.object({
      urls: z.array(z.string()),
      username: z.string().optional(),
      credential: z.string().optional(),
    }),
  ),
  policy: videoPolicyResponse,
})
export const videoSessionResponse = z.object({
  sessionId: idSchema,
  status: z.enum(['waiting', 'active', 'reconnecting', 'ended']),
  startedAt: z.iso.datetime().nullable(),
  endedAt: z.iso.datetime().nullable(),
  expiresAt: z.iso.datetime(),
  reconnectUntil: z.iso.datetime().nullable(),
  participants: z.array(
    z.object({
      participantId: idSchema,
      role: z.enum(['patient', 'professional']),
      connectionState: z.enum(['pending', 'connected', 'disconnected', 'left']),
    }),
  ),
  policy: videoPolicyResponse,
})
export const videoPreflightResponse = z.object({
  appointmentId: idSchema,
  role: z.enum(['patient', 'professional']),
  policy: videoPolicyResponse,
})
