import { createHash } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'
import { z } from 'zod'
import { ApplicationError } from '../../../application/errors/application-error'
import type {
  AuditQuery,
  AuditQueryStore,
} from '../../../application/ports/audit-queries'
import type { AuditContext } from '../../../application/ports/audit-writer'
import { mayAccess, type Principal } from '../../../domain/rules/access'
import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import { readPrincipal } from './access-store'
import {
  type AuditRow,
  auditConditions,
  auditProjection,
} from './audit-selection'
import { PrismaAuditWriter } from './audit-writer'

const cursorBody = z.object({
  lastAt: z.iso.datetime(),
  lastId: z.uuid(),
  maximum: z.string().regex(/^\d+$/),
  fingerprint: z.string(),
})
export class PrismaAuditQueryStore implements AuditQueryStore {
  private readonly key: Uint8Array
  constructor(
    private readonly db: PrismaClient,
    key: string,
    private readonly policy: {
      pageSize: number
      cursorTtlMinutes: number
      internalMinutes: number
      patientMinutes: number
    },
  ) {
    this.key = new TextEncoder().encode(key)
  }
  async read(
    actor: Principal,
    query: AuditQuery,
    window: { startsAt: Date; endsAt: Date },
    context: AuditContext,
  ) {
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          query.from,
          query.to,
          query.actorId ?? null,
          query.patientId ?? null,
          query.eventType ?? null,
        ]),
      )
      .digest('hex')
    let cursor: z.infer<typeof cursorBody> | undefined
    if (query.cursor) {
      try {
        const verified = await jwtVerify(query.cursor, this.key, {
          algorithms: ['HS256'],
          issuer: 'vidaplena-audit',
          audience: 'audit-cursor',
          subject: actor.userId,
        })
        cursor = cursorBody.parse(verified.payload)
        if (cursor.fingerprint !== fingerprint)
          throw new Error('Changed filters')
      } catch {
        throw new ApplicationError('VALIDATION_ERROR', [
          {
            field: 'cursor',
            reason: 'Página inválida ou expirada. Refaça a pesquisa.',
          },
        ])
      }
    }
    const snapshot = await this.db.$transaction(
      async (tx) => {
        const maximum = cursor
          ? BigInt(cursor.maximum)
          : ((await tx.auditEvent.aggregate({ _max: { sequence: true } }))._max
              .sequence ?? 0n)
        const after = cursor
          ? Prisma.sql`AND (a."occurredAt",a.id)>(${new Date(cursor.lastAt)},${cursor.lastId}::uuid)`
          : Prisma.empty
        const rows = await tx.$queryRaw<
          AuditRow[]
        >(Prisma.sql`SELECT a.* FROM "AuditEvent" a
        WHERE ${auditConditions(query, window, maximum)} ${after} ORDER BY a."occurredAt",a.id LIMIT ${this.policy.pageSize + 1}`)
        return { maximum, rows }
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    )
    const fresh = await readPrincipal(
      this.db,
      actor.userId,
      actor.sessionId,
      this.policy,
      new Date(),
      false,
    )
    if (!fresh) throw new ApplicationError('UNAUTHENTICATED')
    if (!mayAccess(fresh, 'audit')) throw new ApplicationError('FORBIDDEN')
    const page = snapshot.rows.slice(0, this.policy.pageSize),
      last = page.at(-1)
    const nextCursor =
      snapshot.rows.length > this.policy.pageSize && last
        ? await new SignJWT({
            lastAt: last.occurredAt.toISOString(),
            lastId: last.id,
            maximum: snapshot.maximum.toString(),
            fingerprint,
          })
            .setProtectedHeader({ alg: 'HS256' })
            .setIssuer('vidaplena-audit')
            .setAudience('audit-cursor')
            .setSubject(actor.userId)
            .setIssuedAt()
            .setExpirationTime(`${this.policy.cursorTtlMinutes}m`)
            .sign(this.key)
        : null
    await new PrismaAuditWriter(this.db).append({
      ...context,
      actorUserId: fresh.userId,
      actorRoles: fresh.roles,
      subjectPatientId: query.patientId,
      action: 'audit.events_read',
      resourceType: 'AuditEvent',
      resourceId: 'query',
      authorizationBasis: 'audit',
      metadata: {
        from: query.from,
        to: query.to,
        actorId: query.actorId,
        eventType: query.eventType,
        count: page.length,
      },
    })
    return { items: page.map(auditProjection), nextCursor }
  }
}
