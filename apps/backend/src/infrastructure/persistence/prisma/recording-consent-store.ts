import type {
  RecordingConsentEvent,
  RecordingConsentStore,
  RecordingConsentTransaction,
} from '../../../application/ports/recording-consent'
import type { VideoProof } from '../../../application/ports/video-sessions'
import type { Prisma } from '../../../generated/prisma/client'
import type { PrismaVideoSessionStore } from './video-session-store'

const include = { documentVersion: true } as const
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
            recordingTerm: () => currentRecordingTerm(tx, this.now()),
            latestRecordingConsent: (sessionId) =>
              latestRecordingConsent(tx, appointmentId, sessionId),
            appendRecordingConsent: async (input) =>
              event(
                await tx.recordingConsentEvent.create({ data: input, include }),
              ),
          },
          tx,
        ),
    )
  }
}
