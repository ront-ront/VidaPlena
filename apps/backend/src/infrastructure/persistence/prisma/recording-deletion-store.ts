import { randomUUID } from 'node:crypto'
import type { FileCategory, FileRecord } from '../../../application/ports/files'
import type {
  DeletionJob,
  DeletionPolicy,
  DeletionReason,
  RecordingDeletionStore,
  RecordingDeletionTransaction,
} from '../../../application/ports/recording-deletion'
import type { VideoProof } from '../../../application/ports/video-sessions'
import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import { PrismaAuditWriter } from './audit-writer'
import { PrismaRecordingConsentStore } from './recording-consent-store'
import type { PrismaVideoSessionStore } from './video-session-store'

type JobRow = Prisma.RecordingDeletionJobGetPayload<object>
function project(row: JobRow): DeletionJob {
  return { ...row, reason: row.reason as DeletionReason }
}
async function enqueue(
  tx: Prisma.TransactionClient,
  sessionId: string,
  reason: DeletionReason,
  consentEventId: string | null,
  at: Date,
  policy: DeletionPolicy,
  ids?: string[],
) {
  const row = await tx.recordingDeletionJob.create({
    data: {
      sessionId,
      consentEventId,
      reason,
      requestedAt: at,
      dueAt: new Date(+at + policy.deleteDays * 86400000),
      backupDueAt: new Date(+at + policy.backupDays * 86400000),
      nextAttemptAt: at,
    },
  })
  // Same consent/appointment lock as upload; metadata is preserved, not deleted.
  await tx.recording.updateMany({
    where: {
      sessionId,
      status: 'stopped',
      deletionJobId: null,
      ...(ids ? { id: { in: ids } } : {}),
    },
    data: { status: 'revoked', revokedAt: at, deletionJobId: row.id },
  })
  return project(row)
}
type Candidate = {
  id: string
  sessionId: string
  appointmentId: string
  reason: DeletionReason
  eventId: string | null
  requestedAt: Date
}
/** Historical withdrawals still apply after a later re-grant; scan eligible rows, never starve behind active media. */
async function candidates(
  db: Pick<Prisma.TransactionClient, '$queryRaw'>,
  at: Date,
  sessionId?: string,
): Promise<Candidate[]> {
  return db.$queryRaw<Candidate[]>(Prisma.sql`
    SELECT r."id",r."sessionId",v."appointmentId",
      CASE WHEN d."id" IS NOT NULL THEN 'data_revoked' WHEN t."id" IS NOT NULL THEN 'teleconsult_revoked' WHEN c."id" IS NOT NULL THEN 'recording_revoked' ELSE 'expired' END AS "reason",
      CASE WHEN d."id" IS NULL AND t."id" IS NULL THEN c."id" ELSE NULL END AS "eventId",
      LEAST(d."at",t."at",c."at",r."retentionUntil") AS "requestedAt"
    FROM "Recording" r JOIN "VideoSession" v ON v."id"=r."sessionId"
    JOIN "RecordingConsentEvent" g ON g."id"=r."consentEventId"
    LEFT JOIN LATERAL (SELECT e."id",e."occurredAt" AS "at" FROM "ConsentEvent" e JOIN "ConsentDocumentVersion" dv ON dv."id"=e."documentVersionId" WHERE e."patientId"=r."patientId" AND dv."kind"='data' AND e."action"='revoke' AND e."occurredAt">=g."at" AND e."occurredAt"<=${at} ORDER BY e."sequence" LIMIT 1) d ON TRUE
    LEFT JOIN LATERAL (SELECT e."id",e."occurredAt" AS "at" FROM "TeleconsultConsent" e WHERE e."appointmentId"=v."appointmentId" AND e."action"='revoke' AND e."occurredAt">=g."at" AND e."occurredAt"<=${at} ORDER BY e."sequence" LIMIT 1) t ON TRUE
    LEFT JOIN LATERAL (SELECT e."id",e."at" FROM "RecordingConsentEvent" e WHERE e."sessionId"=r."sessionId" AND e."kind"='revoke' AND e."sequence">g."sequence" AND e."at"<=${at} ORDER BY e."sequence" LIMIT 1) c ON TRUE
    WHERE r."status"='stopped' AND r."deletionJobId" IS NULL AND (r."retentionUntil"<=${at} OR d."id" IS NOT NULL OR t."id" IS NOT NULL OR c."id" IS NOT NULL)
    ${sessionId ? Prisma.sql`AND r."sessionId"=${sessionId}::uuid` : Prisma.empty}
    ORDER BY r."retentionUntil",r."id" LIMIT 1000`)
}
export class PrismaRecordingDeletionStore implements RecordingDeletionStore {
  private readonly consent: PrismaRecordingConsentStore
  constructor(
    private readonly db: PrismaClient,
    private readonly video: PrismaVideoSessionStore,
  ) {
    this.consent = new PrismaRecordingConsentStore(video)
  }
  transaction<T>(
    appointmentId: string,
    actor: VideoProof,
    run: (tx: RecordingDeletionTransaction) => Promise<T>,
  ) {
    return this.consent.withTransaction(appointmentId, actor, (scope, tx) =>
      run({
        ...scope,
        deletionForEvent: async (consentEventId) => {
          const row = await tx.recordingDeletionJob.findUnique({
            where: { consentEventId },
          })
          return row ? project(row) : null
        },
        withdrawnGrants: async (id) => {
          const revoke = await tx.recordingConsentEvent.findUniqueOrThrow({
            where: { id },
          })
          return (
            await tx.recordingConsentEvent.findMany({
              where: {
                sessionId: revoke.sessionId,
                kind: 'grant',
                sequence: { lt: revoke.sequence },
              },
              orderBy: { sequence: 'desc' },
            })
          ).map((event) => event.id)
        },
        termForEvent: async (id) =>
          (await tx.recordingConsentEvent.findUniqueOrThrow({ where: { id } }))
            .documentVersionId,
        enqueue: (sessionId, reason, eventId, at, policy, ids) =>
          enqueue(tx, sessionId, reason, eventId, at, policy, ids),
      }),
    )
  }
  async reconcile(policy: DeletionPolicy, at: Date) {
    const eligible = await candidates(this.db, at)
    const sessions = new Map(
      eligible.map((row) => [row.sessionId, row.appointmentId]),
    )
    let count = 0
    for (const [sessionId, appointmentId] of sessions)
      await this.video.withTransaction(
        { appointmentId },
        null,
        async (_scope, tx) => {
          const current = await candidates(tx, at, sessionId)
          const groups = new Map<string, Candidate[]>()
          for (const row of current) {
            const key = `${row.reason}:${row.eventId ?? ''}`
            groups.set(key, [...(groups.get(key) ?? []), row])
          }
          for (const rows of groups.values()) {
            const first = rows[0]
            if (!first) continue
            const prior = first.eventId
              ? await tx.recordingDeletionJob.findUnique({
                  where: { consentEventId: first.eventId },
                })
              : null
            if (prior)
              await tx.recording.updateMany({
                where: {
                  id: { in: rows.map((r) => r.id) },
                  status: 'stopped',
                  deletionJobId: null,
                },
                data: {
                  status: 'revoked',
                  revokedAt: prior.requestedAt,
                  deletionJobId: prior.id,
                },
              })
            else
              await enqueue(
                tx,
                sessionId,
                first.reason,
                first.eventId,
                new Date(Math.min(...rows.map((r) => +r.requestedAt))),
                policy,
                rows.map((r) => r.id),
              )
            count++
          }
        },
      )
    return count
  }
  async claim(at: Date, leaseSeconds: number) {
    const token = randomUUID()
    const rows = await this.db.$queryRaw<JobRow[]>`
      UPDATE "RecordingDeletionJob" SET "leaseToken"=${token}::uuid,"leaseUntil"=${new Date(+at + leaseSeconds * 1000)},"attempts"="attempts"+1
      WHERE "id"=(SELECT "id" FROM "RecordingDeletionJob" WHERE "state"<>'completed' AND "nextAttemptAt"<=${at} AND ("leaseUntil" IS NULL OR "leaseUntil"<=${at}) ORDER BY "nextAttemptAt","id" FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *`
    return rows[0] ? project(rows[0]) : null
  }
  async files(jobId: string): Promise<FileRecord[]> {
    const rows = await this.db.recording.findMany({
      where: { deletionJobId: jobId },
      include: { file: true, derivatives: { include: { file: true } } },
    })
    return rows
      .flatMap((row) => [
        ...(row.file ? [row.file] : []),
        ...row.derivatives.map((d) => d.file),
      ])
      .map((f) => ({
        ...f,
        category: f.category as FileCategory,
        size: Number(f.size),
      }))
  }
  async localDeleted(job: DeletionJob, at: Date) {
    await this.db.$transaction(async (tx) => {
      const claimed = await tx.recordingDeletionJob.updateMany({
        where: {
          id: job.id,
          leaseToken: job.leaseToken,
          state: { not: 'completed' },
        },
        data: {
          localDeletedAt: at,
          state: 'waiting_backup',
          nextAttemptAt: job.backupDueAt,
          leaseToken: null,
          leaseUntil: null,
          failureCode: null,
        },
      })
      if (!claimed.count) throw new Error('Lease de expurgo substituído.')
      await tx.recording.updateMany({
        where: { deletionJobId: job.id, status: 'revoked' },
        data: { status: 'deleted', deletedAt: at },
      })
      await new PrismaAuditWriter(tx).append({
        requestId: randomUUID(),
        actorRoles: [],
        originClient: 'recording-deletion-worker',
        authorizationBasis: 'recording:retention',
        action: 'recording.content_deleted',
        resourceType: 'RecordingDeletionJob',
        resourceId: job.id,
        metadata: { reasonCode: job.reason },
      })
    })
  }
  async complete(job: DeletionJob, at: Date) {
    // localDeleted released the lease; if backup was already due, next claim finishes it.
    await this.db.$transaction(async (tx) => {
      const updated = await tx.recordingDeletionJob.updateMany({
        where: {
          id: job.id,
          leaseToken: job.leaseToken,
          state: 'waiting_backup',
        },
        data: {
          state: 'completed',
          completedAt: at,
          leaseToken: null,
          leaseUntil: null,
          failureCode: null,
        },
      })
      if (updated.count)
        await new PrismaAuditWriter(tx).append({
          requestId: randomUUID(),
          actorRoles: [],
          originClient: 'recording-deletion-worker',
          authorizationBasis: 'recording:retention',
          action: 'recording.backup_purged',
          resourceType: 'RecordingDeletionJob',
          resourceId: job.id,
        })
    })
  }
  async retry(job: DeletionJob, at: Date, failureCode: string) {
    await this.db.recordingDeletionJob.updateMany({
      where: {
        id: job.id,
        leaseToken: job.leaseToken,
        state: { not: 'completed' },
      },
      data: {
        nextAttemptAt: at,
        leaseToken: null,
        leaseUntil: null,
        failureCode,
      },
    })
  }
}
