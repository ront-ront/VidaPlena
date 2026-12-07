import { z } from 'zod'
import type {
  RecordingConsentEvent,
  RecordingConsentStore,
  RecordingConsentTransaction,
} from '../../../application/ports/recording-consent'
import type { VideoProof } from '../../../application/ports/video-sessions'
import { Prisma } from '../../../generated/prisma/client'
import type { PrismaVideoSessionStore } from './video-session-store'

const include = { documentVersion: true } as const
const captureSchema = z.strictObject({
  captureId: z.uuid(),
  consentEventId: z.uuid(),
  participantId: z.uuid(),
  connectionId: z.uuid(),
  startedAt: z.iso.datetime().transform((value) => new Date(value)),
  expiresAt: z.iso.datetime().transform((value) => new Date(value)),
})
function event(
  row: Prisma.RecordingConsentEventGetPayload<{ include: typeof include }>,
): RecordingConsentEvent {
  return {
    eventId: row.id,
    sessionId: row.sessionId,
    patientId: row.patientId,
    actorId: row.actorId,
    guardianLinkId: row.guardianLinkId,
    termVersion: row.documentVersion.version,
    kind: row.kind as RecordingConsentEvent['kind'],
    at: row.at,
  }
}
export async function currentRecordingTerm(
  tx: Prisma.TransactionClient,
  now: Date,
) {
  const row = await tx.consentDocumentVersion.findFirst({
    where: { kind: 'recording', effectiveAt: { lte: now } },
    orderBy: [{ effectiveAt: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }],
  })
  return row
    ? { id: row.id, version: row.version, text: row.bodyReference }
    : null
}
export async function latestRecordingConsent(
  tx: Prisma.TransactionClient,
  appointmentId: string,
  sessionId: string,
) {
  const row = await tx.recordingConsentEvent.findFirst({
    where: { sessionId, session: { appointmentId } },
    include,
    orderBy: { sequence: 'desc' },
  })
  return row ? event(row) : null
}
export class PrismaRecordingConsentStore implements RecordingConsentStore {
  constructor(
    private readonly video: PrismaVideoSessionStore,
    private readonly now = () => new Date(),
  ) {}
  transaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (tx: RecordingConsentTransaction) => Promise<T>,
  ): Promise<T> {
    return this.withTransaction(appointmentId, actor, (scope) => run(scope))
  }
  withTransaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (
      scope: RecordingConsentTransaction,
      tx: Prisma.TransactionClient,
    ) => Promise<T>,
  ): Promise<T> {
    return this.video.withTransaction(
      { appointmentId },
      actor,
      async (video, tx) =>
        run(
          {
            ...video,
            recordingControl: async (sessionId) => {
              const row = await tx.videoSession.findFirstOrThrow({
                where: { id: sessionId, appointmentId },
                select: { recordingRequestedAt: true, recordingCapture: true },
              })
              const capture = captureSchema.safeParse(row.recordingCapture)
              return {
                requestedAt: row.recordingRequestedAt,
                capture: capture.success ? capture.data : null,
              }
            },
            updateRecordingControl: async (sessionId, input) => {
              await tx.videoSession.updateMany({
                where: {
                  id: sessionId,
                  appointmentId,
                  status: { not: 'ended' },
                },
                data: {
                  ...(input.requestedAt !== undefined
                    ? { recordingRequestedAt: input.requestedAt }
                    : {}),
                  ...(input.capture !== undefined
                    ? {
                        recordingCapture: input.capture
                          ? JSON.parse(JSON.stringify(input.capture))
                          : Prisma.DbNull,
                      }
                    : {}),
                },
              })
            },
            recordingTerm: () => currentRecordingTerm(tx, this.now()),
            latestRecordingConsent: (sessionId) =>
              latestRecordingConsent(tx, appointmentId, sessionId),
            appendRecordingConsent: async (input) => {
              const result = event(
                await tx.recordingConsentEvent.create({ data: input, include }),
              )
              if (input.kind === 'revoke')
                await tx.videoSession.updateMany({
                  where: {
                    id: input.sessionId,
                    appointmentId,
                    status: { not: 'ended' },
                  },
                  data: { recordingCapture: Prisma.DbNull },
                })
              return result
            },
          },
          tx,
        ),
    )
  }
}
