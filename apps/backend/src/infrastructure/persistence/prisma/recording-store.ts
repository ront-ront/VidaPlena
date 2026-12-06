import type { FileCategory, FileRecord } from '../../../application/ports/files'
import type {
  Recording,
  RecordingStore,
  RecordingTransaction,
} from '../../../application/ports/recordings'
import type { VideoProof } from '../../../application/ports/video-sessions'
import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { PrismaRecordingConsentStore } from './recording-consent-store'

const include = { file: true } as const
type Row = Prisma.RecordingGetPayload<{ include: typeof include }>
function file(row: NonNullable<Row['file']>): FileRecord {
  return {
    ...row,
    category: row.category as FileCategory,
    size: Number(row.size),
  }
}
function project(row: Row): Recording {
  return {
    ...row,
    status: row.status as Recording['status'],
    file: row.file ? file(row.file) : null,
  }
}
export class PrismaRecordingStore implements RecordingStore {
  constructor(
    private readonly db: PrismaClient,
    private readonly consent: PrismaRecordingConsentStore,
  ) {}
  transaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (tx: RecordingTransaction) => Promise<T>,
  ): Promise<T> {
    return this.consent.withTransaction(appointmentId, actor, (consent, tx) =>
      run({
        ...consent,
        provisionalFile: async (id) => {
          const row = await tx.fileObject.findUnique({ where: { id } })
          return row ? { ...file(row), uploadedBy: row.uploadedBy } : null
        },
        recordingByFile: async (fileId) => {
          const row = await tx.recording.findFirst({
            where: { fileId, session: { appointmentId } },
            include,
          })
          return row ? project(row) : null
        },
        withdrawnSince: async (row) => {
          const grant = await tx.recordingConsentEvent.findUniqueOrThrow({
            where: { id: row.consentEventId },
          })
          return (
            !!(await tx.recordingConsentEvent.findFirst({
              where: {
                sessionId: row.sessionId,
                kind: 'revoke',
                sequence: { gt: grant.sequence },
              },
            })) ||
            !!(await tx.consentEvent.findFirst({
              where: {
                patientId: row.patientId,
                action: 'revoke',
                occurredAt: { gte: grant.at },
                documentVersion: { kind: 'data' },
              },
            })) ||
            !!(await tx.teleconsultConsent.findFirst({
              where: {
                appointmentId,
                action: 'revoke',
                occurredAt: { gte: grant.at },
              },
            }))
          )
        },
        recordings: async (sessionId) =>
          (
            await tx.recording.findMany({
              where: { sessionId, session: { appointmentId } },
              include,
              orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
            })
          ).map(project),
        createRecording: async (
          intent,
          fileId,
          createdBy,
          receivedAt,
          metadata,
          retentionUntil,
        ) =>
          project(
            await tx.recording.create({
              data: {
                id: intent.id,
                sessionId: intent.sessionId,
                patientId: intent.patientId,
                consentEventId: intent.consentEventId,
                fileId,
                createdBy,
                startedAt: intent.startedAt,
                stoppedAt: intent.stoppedAt,
                receivedAt,
                durationMs: metadata.durationMs,
                retentionUntil,
                status: 'stopped',
              },
              include,
            }),
          ),
      }),
    )
  }
  async appointmentForFile(fileId: string) {
    return (
      (
        await this.db.recording.findUnique({
          where: { fileId },
          select: { session: { select: { appointmentId: true } } },
        })
      )?.session.appointmentId ?? null
    )
  }
  async uploadCandidates(patientId: string, userId: string, since: Date) {
    return (
      await this.db.videoSession.findMany({
        where: {
          appointment: {
            patientId,
            professional: { userId },
            status: { in: ['confirmed', 'waiting', 'in_service'] },
          },
          OR: [{ endedAt: null }, { endedAt: { gte: since } }],
        },
        select: { id: true, appointmentId: true },
      })
    ).map((row) => ({ appointmentId: row.appointmentId, sessionId: row.id }))
  }
}
