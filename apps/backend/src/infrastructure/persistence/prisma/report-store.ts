import { createHash, randomUUID } from 'node:crypto'
import { ApplicationError } from '../../../application/errors/application-error'
import type { AuditContext } from '../../../application/ports/audit-writer'
import type { FileStorage, StoredFile } from '../../../application/ports/files'
import type {
  OperationalReportSummary,
  ReportJob,
  ReportRequest,
  ReportStore,
} from '../../../application/ports/reports'
import type { SecretBox } from '../../../application/ports/secret-box'
import { mayAccess, type Principal } from '../../../domain/rules/access'
import {
  type ReportPreview,
  type ReportType,
  reportCatalogVersion,
} from '../../../domain/rules/reports'
import {
  Prisma,
  type PrismaClient,
  type ReportJob as StoredJob,
} from '../../../generated/prisma/client'
import { readPrincipal } from './access-store'
import { PrismaAuditWriter } from './audit-writer'
import { enqueueNotification } from './notification-store'

const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex')
export async function reportAuthorizationStamp(db: Prisma.TransactionClient) {
  const [row] = await db.$queryRaw<
    Array<{ document: string | null; sequence: string }>
  >`SELECT
    (SELECT id::text FROM "ConsentDocumentVersion" WHERE kind='data' AND "effectiveAt"<=now()
      ORDER BY "effectiveAt" DESC,"publishedAt" DESC,id DESC LIMIT 1) AS document,
    (SELECT coalesce(max(c.sequence),0)::text FROM "ConsentEvent" c JOIN "ConsentDocumentVersion" d
      ON d.id=c."documentVersionId" WHERE d.kind='data') AS sequence`
  return hash(row)
}
export class PrismaReportStore implements ReportStore {
  constructor(
    private readonly db: PrismaClient,
    private readonly secrets: SecretBox,
    private readonly storage: FileStorage,
    private readonly policy: {
      leaseSeconds: number
      retentionHours: number
      retrySeconds: number
      maxAttempts: number
      internalMinutes: number
      patientMinutes: number
    },
  ) {}
  private map(row: StoredJob): ReportJob {
    return {
      ...row,
      type: row.type as ReportJob['type'],
      status: row.status as ReportJob['status'],
      filters: row.filters as ReportJob['filters'],
      preview: row.previewEncrypted
        ? (JSON.parse(
            this.secrets.open(row.previewEncrypted, `report:${row.id}`),
          ) as ReportPreview)
        : null,
    }
  }
  principal(actor: Pick<Principal, 'userId' | 'sessionId'>) {
    return readPrincipal(
      this.db,
      actor.userId,
      actor.sessionId,
      this.policy,
      new Date(),
      false,
    )
  }
  stamp(type?: ReportType) {
    return type === 'audit'
      ? Promise.resolve('audit-v1')
      : reportAuthorizationStamp(this.db)
  }
  async create(
    actor: Principal,
    key: string,
    input: ReportRequest,
    context: AuditContext,
    inlineSeconds: number,
  ) {
    const requestKey = hash([actor.userId, key])
    const normalized = {
      type: input.type,
      filters: {
        from: input.filters.from,
        to: input.filters.to,
        specialtyId: input.filters.specialtyId ?? null,
        professionalId: input.filters.professionalId ?? null,
        ...(input.type === 'audit'
          ? {
              actorId: input.filters.actorId ?? null,
              patientId: input.filters.patientId ?? null,
              eventType: input.filters.eventType ?? null,
            }
          : {}),
      },
      ...(input.type === 'audit' ? { reason: input.reason ?? null } : {}),
      format: input.format,
      acknowledgePersonalData: input.acknowledgePersonalData ?? false,
    }
    const requestHash = hash(normalized)
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${requestKey},0))`
      const previous = await tx.reportJob.findUnique({ where: { requestKey } })
      if (previous) {
        if (previous.requestHash !== requestHash)
          throw new ApplicationError('CONFLICT')
        return { job: this.map(previous), created: false }
      }
      const id = randomUUID()
      const snapshot =
        input.type === 'audit'
          ? await tx.auditEvent.aggregate({ _max: { sequence: true } })
          : null
      const job = await tx.reportJob.create({
        data: {
          id,
          reasonEncrypted:
            input.type === 'audit' && input.reason
              ? this.secrets.seal(input.reason, `report-reason:${id}`)
              : null,
          snapshotSequence:
            input.type === 'audit' ? (snapshot?._max.sequence ?? 0n) : null,
          requesterId: actor.userId,
          requestedSessionId: actor.sessionId,
          requestKey,
          requestHash,
          type: input.type,
          catalogVersion: reportCatalogVersion,
          filters: input.filters,
          acknowledgePersonalData: !!input.acknowledgePersonalData,
          requestId: context.requestId,
          nextAttemptAt: new Date(Date.now() + inlineSeconds * 1000),
        },
      })
      await new PrismaAuditWriter(tx).append({
        ...context,
        actorUserId: actor.userId,
        actorRoles: actor.roles,
        action:
          input.type === 'audit'
            ? 'audit.export_requested'
            : 'management.report_requested',
        resourceType: 'ReportJob',
        resourceId: job.id,
        authorizationBasis:
          input.type === 'audit' ? 'audit' : 'management_indicators',
        subjectPatientId: input.filters.patientId,
        metadata: {
          scope: input.type,
          ...input.filters,
          ...(input.reason ? { reasonHash: hash(input.reason) } : {}),
        },
      })
      return { job: this.map(job), created: true }
    })
  }
  async get(id: string) {
    const row = await this.db.reportJob.findUnique({ where: { id } })
    return row ? this.map(row) : null
  }
  async listOperational(
    actor: Principal,
    cursor: string | undefined,
    limit: number,
    context: AuditContext,
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(775001)`
      const current = await readPrincipal(
        tx,
        actor.userId,
        actor.sessionId,
        this.policy,
        new Date(),
        false,
      )
      if (!current) throw new ApplicationError('UNAUTHENTICATED')
      if (!mayAccess(current, 'management_indicators'))
        throw new ApplicationError('FORBIDDEN')
      const scope = {
        requesterId: actor.userId,
        type: { in: ['indicators', 'appointments'] },
      }
      const anchor = cursor
        ? await tx.reportJob.findFirst({
            where: { ...scope, id: cursor },
            select: { id: true, requestedAt: true },
          })
        : null
      if (cursor && !anchor)
        throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
      const rows = await tx.reportJob.findMany({
        where: {
          ...scope,
          ...(anchor
            ? {
                OR: [
                  { requestedAt: { lt: anchor.requestedAt } },
                  { requestedAt: anchor.requestedAt, id: { lt: anchor.id } },
                ],
              }
            : {}),
        },
        orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        select: {
          id: true,
          type: true,
          status: true,
          requestedAt: true,
          expiresAt: true,
          filters: true,
        },
      })
      const items: OperationalReportSummary[] = rows
        .slice(0, limit)
        .map((row) => {
          const filters = row.filters as ReportJob['filters']
          return {
            id: row.id,
            type: row.type as OperationalReportSummary['type'],
            status: row.status as ReportJob['status'],
            requestedAt: row.requestedAt,
            expiresAt: row.expiresAt,
            filters: {
              from: filters.from,
              to: filters.to,
              ...(filters.specialtyId
                ? { specialtyId: filters.specialtyId }
                : {}),
              ...(filters.professionalId
                ? { professionalId: filters.professionalId }
                : {}),
            },
          }
        })
      await new PrismaAuditWriter(tx).append({
        ...context,
        actorUserId: actor.userId,
        actorRoles: current.roles,
        action: 'management.report_history_read',
        authorizationBasis: 'management_indicators',
        resourceType: 'ReportJob',
        resourceId: 'own_history',
        metadata: { count: items.length },
      })
      return {
        items,
        nextCursor: rows.length > limit ? (items.at(-1)?.id ?? null) : null,
      }
    })
  }
  async claim(id?: string) {
    return this.db.$transaction(async (tx) => {
      const now = new Date()
      const rows = await tx.$queryRaw<
        Array<{ id: string }>
      >(Prisma.sql`SELECT id FROM "ReportJob"
        WHERE ((${id ?? null}::uuid IS NOT NULL AND id=${id ?? null}::uuid AND status='queued') OR
          (${id ?? null}::uuid IS NULL AND ((status='queued' AND "nextAttemptAt"<=${now}) OR (status='running' AND "leaseUntil"<=${now}))))
        ORDER BY "requestedAt",id LIMIT 1 FOR UPDATE SKIP LOCKED`)
      if (!rows[0]) return null
      const candidate = await tx.reportJob.findUniqueOrThrow({
        where: { id: rows[0].id },
      })
      if (candidate.attempts >= this.policy.maxAttempts) {
        await tx.reportJob.update({
          where: { id: candidate.id },
          data: {
            status: 'failed',
            runToken: null,
            leaseUntil: null,
            finishedAt: now,
            errorCode: 'GENERATION_FAILED',
          },
        })
        return null
      }
      const job = await tx.reportJob.update({
        where: { id: rows[0].id },
        data: {
          status: 'running',
          runToken: randomUUID(),
          leaseUntil: new Date(now.getTime() + this.policy.leaseSeconds * 1000),
          attempts: { increment: 1 },
          ...(!id ? { notificationRequested: true } : {}),
        },
      })
      return this.map(job)
    })
  }
  async defer(job: ReportJob) {
    await this.db.reportJob.updateMany({
      where: { id: job.id, status: 'running', runToken: job.runToken },
      data: {
        status: 'queued',
        runToken: null,
        leaseUntil: null,
        nextAttemptAt: new Date(),
        notificationRequested: true,
        attempts: { decrement: 1 },
      },
    })
  }
  async complete(
    job: ReportJob,
    file: StoredFile,
    rowCount: number,
    preview: ReportPreview,
    stamp: string,
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ReportJob" WHERE id=${job.id}::uuid FOR UPDATE`
      const current = await tx.reportJob.findUniqueOrThrow({
        where: { id: job.id },
      })
      if (
        current.status !== 'running' ||
        current.runToken !== job.runToken ||
        !current.leaseUntil ||
        current.leaseUntil <= new Date()
      )
        return false
      const actor = await readPrincipal(
        tx,
        job.requesterId,
        job.requestedSessionId,
        this.policy,
        new Date(),
        false,
      )
      if (
        !actor ||
        !mayAccess(
          actor,
          job.type === 'audit' ? 'audit' : 'management_indicators',
        ) ||
        stamp !==
          (job.type === 'audit'
            ? 'audit-v1'
            : await reportAuthorizationStamp(tx))
      )
        throw new ApplicationError('FORBIDDEN')
      const record = await tx.fileObject.create({
        data: {
          category: 'attachment',
          linkedResourceType: 'ReportJob',
          linkedResourceId: job.id,
          storageKey: file.storageKey,
          contentTypeDetected: 'text/csv; charset=utf-8',
          size: BigInt(file.size),
          sha256: file.sha256,
          encryptionKeyRef: 'report-v1',
          scanStatus: 'trusted_generated_csv',
          uploadedBy: actor.userId,
        },
      })
      await tx.reportJob.update({
        where: { id: job.id },
        data: {
          status: 'ready',
          runToken: null,
          leaseUntil: null,
          fileId: record.id,
          finishedAt: new Date(),
          expiresAt: new Date(
            Date.now() + this.policy.retentionHours * 3600000,
          ),
          rowCount,
          previewEncrypted: this.secrets.seal(
            JSON.stringify(preview),
            `report:${job.id}`,
          ),
          authorizationStamp: stamp,
          errorCode: null,
        },
      })
      await new PrismaAuditWriter(tx).append({
        actorUserId: actor.userId,
        actorRoles: actor.roles,
        requestId: job.requestId,
        authorizationBasis:
          job.type === 'audit' ? 'audit' : 'management_indicators',
        action:
          job.type === 'audit'
            ? 'audit.export_generated'
            : 'management.report_generated',
        resourceType: 'ReportJob',
        resourceId: job.id,
        metadata: { scope: job.type, count: rowCount, ...job.filters },
      })
      if (current.notificationRequested)
        await enqueueNotification(
          tx,
          {
            type: job.type === 'audit' ? 'audit.export_ready' : 'report.ready',
            aggregateId: job.id,
            version: 1,
            userId: actor.userId,
            requestId: job.requestId,
          },
          null,
        )
      return true
    })
  }
  async fail(job: ReportJob, code: string) {
    const retry =
      code === 'GENERATION_FAILED' && job.attempts < this.policy.maxAttempts
    await this.db.reportJob.updateMany({
      where: { id: job.id, status: 'running', runToken: job.runToken },
      data: {
        status: retry ? 'queued' : 'failed',
        runToken: null,
        leaseUntil: null,
        nextAttemptAt: new Date(Date.now() + this.policy.retrySeconds * 1000),
        errorCode: code,
        ...(!retry
          ? { finishedAt: new Date() }
          : { notificationRequested: true }),
      },
    })
  }
  async invalidate(job: ReportJob, code: string) {
    await this.db.$transaction(async (tx) => {
      const changed = await tx.reportJob.updateMany({
        where: { id: job.id, status: 'ready' },
        data: { status: 'failed', errorCode: code, previewEncrypted: null },
      })
      if (changed.count && job.fileId)
        await tx.fileObject.update({
          where: { id: job.fileId },
          data: { revokedAt: new Date() },
        })
    })
  }
  async cleanup() {
    const expired = await this.db.reportJob.findMany({
      where: { status: 'ready', expiresAt: { lte: new Date() } },
      take: 100,
    })
    for (const job of expired) await this.invalidate(this.map(job), 'EXPIRED')
    const revoked = await this.db.reportJob.findMany({
      where: { status: 'failed', fileId: { not: null }, filePurgedAt: null },
      include: { file: true },
      take: 100,
    })
    for (const job of revoked) {
      if (job.file) await this.storage.remove('attachment', job.file.storageKey)
      await this.db.reportJob.update({
        where: { id: job.id },
        data: { filePurgedAt: new Date() },
      })
    }
    return revoked.length
  }
}
