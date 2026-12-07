import { z } from 'zod'
import {
  recordingConsentNoticeSchema,
  recordingControlSchema,
} from '@/services/recordings'
import { videoSummarySchema } from '@/services/video-sessions'

const envelope = {
  sessionId: z.uuid(),
  participantId: z.uuid(),
  seq: z.number().int().nonnegative(),
  at: z.iso.datetime().optional(),
}
const description = (type: 'offer' | 'answer') =>
  z.strictObject({
    ...envelope,
    type: z.literal(type),
    seq: z.number().int().positive(),
    payload: z.strictObject({ type: z.literal(type), sdp: z.string().min(1) }),
  })
export const incomingSignal = z.union([
  description('offer'),
  description('answer'),
  z.strictObject({
    ...envelope,
    type: z.literal('ice-candidate'),
    seq: z.number().int().positive(),
    payload: z.strictObject({
      candidate: z.string(),
      sdpMid: z.string().nullable().optional(),
      sdpMLineIndex: z.number().int().nonnegative().nullable().optional(),
      usernameFragment: z.string().optional(),
    }),
  }),
  z.strictObject({
    ...envelope,
    type: z.enum(['join', 'connection-state']),
    seq: z.literal(0),
    payload: videoSummarySchema,
  }),
  z.strictObject({
    ...envelope,
    type: z.literal('connection-state'),
    seq: z.number().int().positive(),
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
    ...envelope,
    type: z.literal('leave'),
    payload: z.object({ reason: z.string().optional() }),
  }),
  z.strictObject({
    ...envelope,
    type: z.literal('error'),
    seq: z.literal(0),
    payload: z.object({ code: z.string().optional() }),
  }),
  z.strictObject({
    ...envelope,
    type: z.literal('recording-consent'),
    seq: z.literal(0),
    payload: recordingConsentNoticeSchema,
  }),
  z.strictObject({
    ...envelope,
    type: z.literal('recording-state'),
    seq: z.literal(0),
    payload: z.object({ control: recordingControlSchema }),
  }),
])
export type IncomingSignal = z.infer<typeof incomingSignal>
