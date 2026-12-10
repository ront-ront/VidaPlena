import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { stringify } from 'csv-stringify'
import { Pool } from 'pg'
import QueryStream from 'pg-query-stream'
import type { FileStorage, StoredFile } from '../../../application/ports/files'
import type {
  ReportJob,
  ReportRenderer,
} from '../../../application/ports/reports'
import type { ReadManagementIndicators } from '../../../application/use-cases/read-management-indicators'
import type { Principal } from '../../../domain/rules/access'
import {
  inertReportCell,
  reportCatalog,
  reportCatalogVersion,
} from '../../../domain/rules/reports'
import { civilWindow } from '../../../domain/rules/schedule'
import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import {
  type AuditRow,
  auditConditions,
  auditProjection,
} from './audit-selection'
import { consentSource } from './management-consent'
import { reportAuthorizationStamp } from './report-store'

export class ReportCsvRenderer implements ReportRenderer {
  private readonly pool: Pool
  constructor(
    databaseUrl: string,
    private readonly db: PrismaClient,
    private readonly storage: FileStorage,
    private readonly indicators: ReadManagementIndicators,
    private readonly policy: {
      connectionLimit: number
      fetchBatchRows: number
      previewMaxRows: number
      maxBytes: number
      generationTimeoutSeconds: number
      timeZone: string
      maxWindowDays: number
    },
  ) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: policy.connectionLimit,
      connectionTimeoutMillis: policy.generationTimeoutSeconds * 1000,
      idleTimeoutMillis: 10000,
    })
    this.pool.on('error', () => undefined) // Delivery records only safe job errors; never log SQL/rows.
  }
  private selection(job: ReportJob) {
    const window = civilWindow(
      job.filters.from,
      job.filters.to,
      this.policy.timeZone,
      this.policy.maxWindowDays,
    )
    return Prisma.sql`${consentSource(new Date())} SELECT a.id::text AS atendimento,
      a."startsAt" AS inicio,a."endsAt" AS fim,pt."fullName" AS paciente,
      u."fullName" AS profissional,s.name AS especialidade,a.modality::text AS modalidade,a.status::text AS status
      FROM "Appointment" a JOIN current_consent cc ON cc."patientId"=a."patientId" AND cc.action='accept'
      JOIN "PatientProfile" pt ON pt.id=a."patientId" JOIN "ProfessionalProfile" p ON p.id=a."professionalId"
      JOIN "User" u ON u.id=p."userId" JOIN "Specialty" s ON s.id=a."specialtyId"
      WHERE a."startsAt">=${window.startsAt} AND a."startsAt"<${window.endsAt}
      AND (${job.filters.specialtyId ?? null}::uuid IS NULL OR a."specialtyId"=${job.filters.specialtyId ?? null}::uuid)
      AND (${job.filters.professionalId ?? null}::uuid IS NULL OR a."professionalId"=${job.filters.professionalId ?? null}::uuid)
      ORDER BY a."startsAt",a.id`
  }
  private async connect(signal: AbortSignal) {
    signal.throwIfAborted()
    const client = await this.pool.connect()
    let released = false
    const release = (destroy = false) => {
      if (!released) {
        released = true
        client.release(destroy)
      }
    }
    const abort = () => release(true)
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) {
      abort()
      signal.throwIfAborted()
    }
    return {
      client,
      release: () => {
        signal.removeEventListener('abort', abort)
        release()
      },
    }
  }
  async estimate(job: ReportJob, signal: AbortSignal) {
    if (job.type === 'audit') return Number.MAX_SAFE_INTEGER
    if (job.type === 'indicators') return 10 // Bounded aggregate projection, counted exactly during generation.
    const connection = await this.connect(signal)
    try {
      const sql = this.selection(job)
      const result = await connection.client.query(
        `SELECT count(*)::int AS count FROM (${sql.text}) source`,
        sql.values,
      )
      return result.rows[0].count as number
    } finally {
      connection.release()
    }
  }
  private async *appointments(job: ReportJob, signal: AbortSignal) {
    const connection = await this.connect(signal)
    let transaction = false
    try {
      await connection.client.query(
        'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY',
      )
      transaction = true
      const sql = this.selection(job)
      const cursor = connection.client.query(
        new QueryStream(sql.text, sql.values, {
          batchSize: this.policy.fetchBatchRows,
        }),
      )
      const abort = () => cursor.destroy(new Error('Aborted report'))
      signal.addEventListener('abort', abort, { once: true })
      try {
        for await (const row of cursor) {
          signal.throwIfAborted()
          yield reportCatalog[1].columns.map((column) =>
            row[column] instanceof Date
              ? row[column].toISOString()
              : row[column],
          )
        }
      } finally {
        signal.removeEventListener('abort', abort)
        cursor.destroy()
      }
      await connection.client.query('COMMIT')
      transaction = false
    } finally {
      if (transaction && !signal.aborted)
        await connection.client.query('ROLLBACK').catch(() => undefined)
      connection.release()
    }
  }
  private async *auditRows(job: ReportJob, signal: AbortSignal) {
    const connection = await this.connect(signal)
    const window = civilWindow(
      job.filters.from,
      job.filters.to,
      this.policy.timeZone,
      this.policy.maxWindowDays,
    )
    try {
      await connection.client.query(
        'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY',
      )
      const sql = Prisma.sql`SELECT a.* FROM "AuditEvent" a WHERE ${auditConditions(job.filters, window, job.snapshotSequence ?? 0n)} ORDER BY a."occurredAt",a.id`
      const cursor = connection.client.query(
        new QueryStream(sql.text, sql.values, {
          batchSize: this.policy.fetchBatchRows,
        }),
      )
      const abort = () => cursor.destroy(new Error('Aborted export'))
      signal.addEventListener('abort', abort, { once: true })
      try {
        for await (const row of cursor) {
          signal.throwIfAborted()
          const item = auditProjection(row as AuditRow)
          yield [
            item.id,
            item.occurredAt,
            item.actor.id,
            item.actor.roles.join(','),
            item.action,
            item.resource.type,
            item.resource.id,
            row.subjectPatientId,
            item.origin.ip,
            item.origin.client,
            item.requestId,
            item.authorizationBasis,
            JSON.stringify(item.metadata),
            item.urgency,
            item.permissionChange,
          ]
        }
      } finally {
        signal.removeEventListener('abort', abort)
        cursor.destroy()
      }
      await connection.client.query('COMMIT')
    } catch (error) {
      if (!signal.aborted)
        await connection.client.query('ROLLBACK').catch(() => undefined)
      throw error
    } finally {
      connection.release()
    }
  }
  private async *indicatorRows(job: ReportJob, actor: Principal) {
    const data = await this.indicators.execute(actor, job.filters, {
      actorUserId: actor.userId,
      actorRoles: actor.roles,
      requestId: job.requestId,
      authorizationBasis: 'management_indicators',
    })
    for (const [name, metric] of [
      ['ocupacao', data.occupancy],
      ['absenteismo', data.absence],
    ] as const)
      yield [
        name,
        '',
        metric.value,
        metric.denominator,
        metric.suppressed,
        metric.insufficientData,
      ]
    for (const [name, rows] of [
      ['especialidade', data.visitsBySpecialty],
      ['modalidade', data.visitsByModality],
      ['produtividade', data.productivity],
    ] as const)
      for (const item of rows)
        yield [
          name,
          item.label,
          item.metric.value,
          item.metric.denominator,
          item.metric.suppressed,
          item.metric.insufficientData,
        ]
  }
  async generate(job: ReportJob, actor: Principal, signal: AbortSignal) {
    const stamp =
      job.type === 'audit'
        ? 'audit-v1'
        : await reportAuthorizationStamp(this.db)
    const columns = [
      ...(job.type === 'audit'
        ? reportCatalog[2].columns
        : job.type === 'appointments'
          ? reportCatalog[1].columns
          : reportCatalog[0].columns),
    ]
    const preview = { columns, rows: [] as string[][] }
    let rowCount = 0
    const data =
      job.type === 'audit'
        ? this.auditRows(job, signal)
        : job.type === 'appointments'
          ? this.appointments(job, signal)
          : this.indicatorRows(job, actor)
    async function* rows() {
      yield [
        '#metadata',
        JSON.stringify({
          type: job.type,
          version: job.type === 'audit' ? 'audit-v1' : reportCatalogVersion,
          filters: job.filters,
          generatedAt: new Date().toISOString(),
          timeZone: policy.timeZone,
        }),
      ]
      yield columns
      for await (const row of data) {
        signal.throwIfAborted()
        const cells = row.map(inertReportCell)
        rowCount++
        if (preview.rows.length < policy.previewMaxRows)
          preview.rows.push(cells)
        yield cells
      }
    }
    const policy = this.policy
    const source = Readable.from(rows())
    const csv = stringify({
      bom: true,
      delimiter: ';',
      record_delimiter: '\r\n',
      escape_formulas: true,
    })
    const pumping = pipeline(source, csv, { signal })
    void pumping.catch(() => undefined)
    let file: StoredFile | undefined
    try {
      file = await this.storage.write('attachment', csv, this.policy.maxBytes)
      await pumping
      signal.throwIfAborted()
      return { file, rowCount, preview, stamp }
    } catch (error) {
      source.destroy()
      csv.destroy()
      await pumping.catch(() => undefined)
      if (file) await this.discard(file)
      throw error
    }
  }
  discard(file: StoredFile) {
    return this.storage.remove(file.category, file.storageKey)
  }
  async exists(fileId: string) {
    const file = await this.db.fileObject.findUnique({ where: { id: fileId } })
    if (!file || file.revokedAt) return false
    try {
      const stream = await this.storage.read(
        'attachment',
        file.storageKey,
        file.sha256,
      )
      stream.destroy()
      return true
    } catch {
      return false
    }
  }
  close() {
    return this.pool.end()
  }
}
