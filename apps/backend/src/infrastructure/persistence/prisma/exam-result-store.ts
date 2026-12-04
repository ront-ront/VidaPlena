import { ApplicationError } from '../../../application/errors/application-error'
import type {
  ExamResultRecord,
  ExamResultStore,
  ExamResultTransaction,
  ResultOrderCandidate,
} from '../../../application/ports/exam-results'
import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import type { PrismaClinicalRecordStore } from './clinical-record-store'
import { dataConsentState } from './consent-state'
import { enqueueNotification } from './notification-store'

const include = {
  record: { select: { patientId: true } },
  file: true,
  order: {
    select: {
      documentId: true,
      document: {
        select: {
          author: {
            select: { id: true, user: { select: { fullName: true } } },
          },
        },
      },
    },
  },
} as const
type Row = Prisma.ExamResultGetPayload<{ include: typeof include }>
const project = (r: Row): ExamResultRecord => ({
  id: r.id,
  patientId: r.record.patientId,
  recordId: r.recordId,
  orderId: r.orderId,
  orderDocumentId: r.order?.documentId ?? null,
  requester: r.order
    ? {
        id: r.order.document.author.id,
        name: r.order.document.author.user.fullName,
      }
    : null,
  submittedBy: r.submittedBy,
  receivedAt: r.receivedAt,
  origin: r.origin as ExamResultRecord['origin'],
  file: {
    id: r.file.id,
    contentType: r.file.contentTypeDetected,
    size: Number(r.file.size),
    sha256: r.file.sha256,
    scanStatus: r.file.scanStatus,
  },
})
export class PrismaExamResultStore implements ExamResultStore {
  constructor(
    private readonly db: PrismaClient,
    private readonly clinical: PrismaClinicalRecordStore,
    private readonly environment: string,
  ) {}
  transaction<T>(run: (tx: ExamResultTransaction) => Promise<T>): Promise<T> {
    return this.db.$transaction(
      async (tx) => {
        // Same lock as consent/guardian changes: upload authorization is fresh at commit.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(775001)`
        return run(this.scope(tx))
      },
      { timeout: 10000 },
    )
  }
  scope(tx: Prisma.TransactionClient): ExamResultTransaction {
    return {
      ...this.clinical.scope(tx),
      uploadSubject: async (userId, patientId) => {
        const patient = await tx.patientProfile.findUnique({
          where: { id: patientId },
          select: {
            userId: true,
            guardians: {
              where: {
                guardianUserId: userId,
                status: 'active',
                endedAt: null,
              },
              select: { id: true },
            },
          },
        })
        return {
          exists: !!patient,
          owns:
            !!patient &&
            (patient.userId === userId || patient.guardians.length > 0),
          consentState: patient
            ? await dataConsentState(tx, patientId)
            : 'pending',
        }
      },
      resultOrderCandidates: async (patientId, publishedOnly, query) => {
        const { cursor } = query
        const source = Prisma.sql`"ExamOrder" e JOIN "ClinicalDocument" d ON d."id"=e."documentId" JOIN "ClinicalRecord" r ON r."id"=d."recordId" JOIN "ProfessionalProfile" pro ON pro."id"=d."authorProfessionalId" JOIN "User" u ON u."id"=pro."userId"`
        const visible = publishedOnly
          ? Prisma.sql`AND EXISTS(SELECT 1 FROM "PatientPublication" pub WHERE pub."patientId"=r."patientId" AND pub."resourceType"='ClinicalDocument' AND pub."resourceId"=d."id" AND pub."visibilityKind"='document' AND pub."revokedAt" IS NULL)`
          : Prisma.empty
        const where = Prisma.sql`r."patientId"=${patientId}::uuid ${query.documentId ? Prisma.sql`AND d."id"=${query.documentId}::uuid` : Prisma.empty} AND d."status" IN ('issued_dev','issued_valid') AND d."issuedAt" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "ClinicalDocumentVoid" v WHERE v."documentId"=d."id") ${visible}`
        let seek = Prisma.sql`TRUE`
        if (cursor) {
          const [entry] = await tx.$queryRaw<{ id: string; issuedAt: Date }[]>(
            Prisma.sql`SELECT e."id",d."issuedAt" FROM ${source} WHERE ${where} AND e."id"=${cursor}::uuid LIMIT 1`,
          )
          if (!entry) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
          seek = Prisma.sql`(d."issuedAt",e."id")<(${entry.issuedAt},${entry.id}::uuid)`
        }
        const rows = await tx.$queryRaw<
          {
            id: string
            documentId: string
            issuedAt: Date
            professionalId: string
            name: string
            signatureStatus: ResultOrderCandidate['signatureStatus']
          }[]
        >(
          Prisma.sql`SELECT e."id",d."id" AS "documentId",d."issuedAt",pro."id" AS "professionalId",u."fullName" AS "name",d."status" AS "signatureStatus" FROM ${source} WHERE ${where} AND ${seek} ORDER BY d."issuedAt" DESC,e."id" DESC LIMIT 31`,
        )
        return {
          items: rows.slice(0, 30).map((row) => ({
            id: row.id,
            documentId: row.documentId,
            issuedAt: row.issuedAt,
            requester: { id: row.professionalId, name: row.name },
            signatureStatus: row.signatureStatus,
          })),
          nextCursor: rows.length > 30 ? rows[29].id : null,
        }
      },
      resultOrder: async (id) => {
        const order = await tx.examOrder.findUnique({
          where: { id },
          include: {
            document: {
              include: {
                record: true,
                author: true,
                encounter: { include: { appointment: true } },
                voidEvent: true,
              },
            },
          },
        })
        if (!order) return null
        const d = order.document
        return {
          id: order.id,
          documentId: d.id,
          recordId: d.recordId,
          patientId: d.record.patientId,
          requesterId: d.authorProfessionalId,
          requesterUserId: d.author.userId,
          specialtyId: d.encounter.appointment.specialtyId,
          modality: d.encounter.appointment.modality as 'onsite' | 'remote',
          issued: ['issued_dev', 'issued_valid'].includes(d.status),
          voided: !!d.voidEvent,
        }
      },
      lockResultOrder: async (id) => {
        await tx.$queryRaw`SELECT d."id" FROM "ClinicalDocument" d JOIN "ExamOrder" e ON e."documentId"=d."id" WHERE e."id"=${id}::uuid FOR UPDATE OF d`
        await tx.$queryRaw`SELECT "id" FROM "ExamOrder" WHERE "id"=${id}::uuid FOR UPDATE`
      },
      resultSubject: async (id) => {
        const r = await tx.examResult.findUnique({
          where: { id },
          select: { recordId: true, record: { select: { patientId: true } } },
        })
        return r
          ? { recordId: r.recordId, patientId: r.record.patientId }
          : null
      },
      result: async (id) => {
        const r = await tx.examResult.findUnique({ where: { id }, include })
        return r ? project(r) : null
      },
      results: async (recordId, query) => {
        const where: Prisma.ExamResultWhereInput = {
          recordId,
          ...(query.orderId ? { orderId: query.orderId } : {}),
        }
        if (
          query.orderId &&
          !(await tx.examOrder.findFirst({
            where: { id: query.orderId, document: { recordId } },
            select: { id: true },
          }))
        )
          throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
        if (query.cursor) {
          const cursor = await tx.examResult.findFirst({
            where: { ...where, id: query.cursor },
            select: { id: true, receivedAt: true },
          })
          if (!cursor) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
          where.OR = [
            { receivedAt: { lt: cursor.receivedAt } },
            { receivedAt: cursor.receivedAt, id: { lt: cursor.id } },
          ]
        }
        const rows = await tx.examResult.findMany({
          where,
          include,
          orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
          take: 31,
        })
        return {
          items: rows.slice(0, 30).map(project),
          nextCursor: rows.length > 30 ? rows[29].id : null,
        }
      },
      resultFileMatches: async (intent, fileId, userId) => {
        await tx.$queryRaw`SELECT "id" FROM "FileObject" WHERE "id"=${fileId}::uuid FOR UPDATE`
        return !!(await tx.fileObject.findFirst({
          where: {
            id: fileId,
            category: 'result',
            ownerPatientId: intent.patientId,
            linkedResourceType: 'ExamResult',
            linkedResourceId: intent.id,
            uploadedBy: userId,
            revokedAt: null,
            examResult: { is: null },
            ...(['staging', 'production'].includes(this.environment)
              ? { scanStatus: 'clean' }
              : {}),
          },
          select: { id: true },
        }))
      },
      createResult: async (intent, recordId, fileId, userId, now) => {
        await tx.examResult.create({
          data: {
            id: intent.id,
            recordId,
            fileId,
            submittedBy: userId,
            receivedAt: now,
            orderId: intent.orderId ?? null,
            origin: intent.origin,
          },
        })
      },
      markOrderReceived: async (orderId, now) => {
        await tx.examOrder.updateMany({
          where: { id: orderId, resultReceivedAt: null },
          data: { resultReceivedAt: now },
        })
      },
      retainResult: async (
        examResultId,
        recordId,
        anchorAt,
        retentionYears,
        retainUntil,
      ) => {
        await tx.clinicalRetentionEvent.create({
          data: {
            examResultId,
            recordId,
            anchorAt,
            retentionYears,
            retainUntil,
            createdAt: anchorAt,
          },
        })
      },
      queueResultNotice: async (order, resultId, context) => {
        await enqueueNotification(
          tx,
          {
            type: 'exam.result_received',
            aggregateId: resultId,
            version: 1,
            userId: order.requesterUserId,
            patientId: order.patientId,
            requestId: context.requestId,
          },
          null,
        )
      },
    }
  }
}
