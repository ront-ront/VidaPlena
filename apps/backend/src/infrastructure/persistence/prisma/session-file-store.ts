import { randomUUID } from 'node:crypto'
import { ApplicationError } from '../../../application/errors/application-error'
import type { FileCategory, FileRecord } from '../../../application/ports/files'
import type { SecretBox } from '../../../application/ports/secret-box'
import type {
  SessionFileIncorporation,
  SessionFileStore,
  SessionFileTransaction,
  SharedSessionFile,
} from '../../../application/ports/session-files'
import type { VideoProof } from '../../../application/ports/video-sessions'
import type { Prisma, PrismaClient } from '../../../generated/prisma/client'
import type { PrismaClinicalRecordStore } from './clinical-record-store'
import type { PrismaVideoSessionStore } from './video-session-store'

const include = { file: true, incorporation: true } as const
type SharedRow = Prisma.SharedSessionFileGetPayload<{ include: typeof include }>
type IncorporationRow = NonNullable<SharedRow['incorporation']>
function file(row: SharedRow['file']): FileRecord {
  return {
    ...row,
    category: row.category as FileCategory,
    size: Number(row.size),
  }
}
export class PrismaSessionFileStore implements SessionFileStore {
  constructor(
    private readonly db: PrismaClient,
    private readonly video: PrismaVideoSessionStore,
    private readonly clinical: PrismaClinicalRecordStore,
    private readonly secrets: SecretBox,
  ) {}
  private incorporation(row: IncorporationRow): SessionFileIncorporation {
    const { reasonEncrypted, ...data } = row
    return {
      ...data,
      reason: this.secrets.open(
        reasonEncrypted,
        `session_file_incorporation:${row.id}`,
      ),
    }
  }
  private shared(row: SharedRow): SharedSessionFile {
    return {
      ...row,
      visibility: 'participants',
      file: file(row.file),
      incorporation: row.incorporation
        ? this.incorporation(row.incorporation)
        : null,
    }
  }
  transaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (tx: SessionFileTransaction) => Promise<T>,
  ): Promise<T> {
    return this.video.withTransaction(
      { appointmentId },
      actor,
      async (video, tx) =>
        run({
          ...video,
          clinical: {
            ...this.clinical.scope(tx),
            principal: async (proof) => (await video.contextFor(proof)).actor,
          },
          file: async (id) => {
            const row = await tx.fileObject.findUnique({ where: { id } })
            return row ? { ...file(row), uploadedBy: row.uploadedBy } : null
          },
          shared: async (id) => {
            const row = await tx.sharedSessionFile.findFirst({
              where: { id, session: { appointmentId } },
              include,
            })
            return row ? this.shared(row) : null
          },
          sharedByFile: async (fileId) => {
            const row = await tx.sharedSessionFile.findFirst({
              where: { fileId, session: { appointmentId } },
              include,
            })
            return row ? this.shared(row) : null
          },
          listShared: async (sessionId) =>
            (
              await tx.sharedSessionFile.findMany({
                where: {
                  sessionId,
                  session: { appointmentId },
                  revokedAt: null,
                  file: { revokedAt: null },
                },
                include,
                orderBy: [{ sharedAt: 'asc' }, { id: 'asc' }],
              })
            ).map((row) => this.shared(row)),
          incorporatedFile: async (id) => {
            const row = await tx.sharedSessionFile.findFirst({
              where: { incorporation: { id }, session: { appointmentId } },
              include,
            })
            return row ? this.shared(row) : null
          },
          createShared: async (intent, fileId, userId, at) => {
            if (intent.appointmentId !== appointmentId)
              throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
            return this.shared(
              await tx.sharedSessionFile.create({
                data: {
                  id: intent.id,
                  sessionId: intent.sessionId,
                  fileId,
                  uploadedBy: userId,
                  sharedAt: at,
                  visibility: intent.visibility,
                },
                include,
              }),
            )
          },
          createIncorporation: async (input, retention) => {
            const id = randomUUID(),
              { reason, ...data } = input
            const row = await tx.sessionFileIncorporation.create({
              data: {
                ...data,
                id,
                reasonEncrypted: this.secrets.seal(
                  reason,
                  `session_file_incorporation:${id}`,
                ),
              },
            })
            await tx.clinicalRetentionEvent.create({
              data: {
                recordId: input.recordId,
                sessionFileIncorporationId: id,
                anchorAt: input.incorporatedAt,
                retentionYears: retention.years,
                retainUntil: retention.until,
                createdAt: input.incorporatedAt,
              },
            })
            return this.incorporation(row)
          },
        }),
    )
  }
  async appointmentForFile(fileId: string) {
    return (
      (
        await this.db.fileObject
          .findUnique({
            where: { id: fileId },
            select: { linkedResourceType: true, linkedResourceId: true },
          })
          .then(async (row) =>
            row?.linkedResourceType === 'SharedSessionFile'
              ? this.db.videoSession.findUnique({
                  where: { id: row.linkedResourceId },
                  select: { appointmentId: true },
                })
              : null,
          )
      )?.appointmentId ?? null
    )
  }
  async activeAppointments(patientId: string) {
    return (
      await this.db.videoSession.findMany({
        where: { status: 'active', appointment: { patientId } },
        select: { appointmentId: true },
      })
    ).map((row) => row.appointmentId)
  }
  async appointmentForIncorporation(id: string) {
    return (
      (
        await this.db.sessionFileIncorporation.findUnique({
          where: { id },
          select: {
            sharedFile: {
              select: { session: { select: { appointmentId: true } } },
            },
          },
        })
      )?.sharedFile.session.appointmentId ?? null
    )
  }
}
