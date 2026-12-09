import { ApplicationError } from '../../../application/errors/application-error'
import type { AuditContext } from '../../../application/ports/audit-writer'
import type {
  IndicatorCell,
  IndicatorFilter,
  IndicatorSnapshot,
  IndicatorStore,
} from '../../../application/ports/management-indicators'
import { mayAccess, type Principal } from '../../../domain/rules/access'
import { Prisma, type PrismaClient } from '../../../generated/prisma/client'
import { readPrincipal } from './access-store'
import { PrismaAuditWriter } from './audit-writer'

function consentSource(now: Date) {
  return Prisma.sql`WITH current_document AS (
    SELECT id FROM "ConsentDocumentVersion" WHERE kind = 'data' AND "effectiveAt" <= ${now}
    ORDER BY "effectiveAt" DESC, "publishedAt" DESC, id DESC LIMIT 1
  ), current_consent AS (
    SELECT DISTINCT ON (c."patientId") c."patientId", CASE
      WHEN c."documentVersionId" = (SELECT id FROM current_document) THEN c.action
      ELSE 'pending' END AS action
    FROM "ConsentEvent" c
    JOIN "ConsentDocumentVersion" d ON d.id = c."documentVersionId"
    WHERE d.kind = 'data' AND d."effectiveAt" <= ${now}
    ORDER BY c."patientId", c.sequence DESC
  )`
}
const professionalSelection = (filter: IndicatorFilter) => Prisma.sql`
  (${filter.professionalId ?? null}::uuid IS NULL OR p.id = ${filter.professionalId ?? null}::uuid)
  AND (${filter.specialtyId ?? null}::uuid IS NULL OR EXISTS (
    SELECT 1 FROM "ProfessionalSpecialty" ps WHERE ps."professionalId" = p.id
    AND ps."specialtyId" = ${filter.specialtyId ?? null}::uuid
  ))`

/** Aggregates in PostgreSQL. No Patient/Evolution object or subject ID leaves this adapter. */
export class PrismaIndicatorStore implements IndicatorStore {
  constructor(
    private readonly db: PrismaClient,
    private readonly idlePolicy: {
      internalMinutes: number
      patientMinutes: number
    },
  ) {}
  async read(
    actor: Principal,
    filter: IndicatorFilter,
    window: { startsAt: Date; endsAt: Date },
    context: AuditContext,
    now: Date,
  ): Promise<IndicatorSnapshot> {
    const snapshot = await this.db.$transaction(
      async (tx) => {
        const cells = await tx.$queryRaw<
          IndicatorCell[]
        >(Prisma.sql`${consentSource(now)}
        SELECT a."specialtyId", a."professionalId", a.modality::text,
          CASE WHEN a.status = 'no_show' AND ab.kind = 'clinic_fault' THEN 'clinic_fault' ELSE a.status::text END AS status,
          s.name AS "specialtyLabel", u."fullName" AS "professionalLabel",
          count(*)::int AS count, count(DISTINCT a."patientId")::int AS subjects
        FROM "Appointment" a
        JOIN current_consent cc ON cc."patientId" = a."patientId" AND cc.action = 'accept'
        JOIN "Specialty" s ON s.id = a."specialtyId"
        JOIN "ProfessionalProfile" p ON p.id = a."professionalId"
        JOIN "User" u ON u.id = p."userId"
        LEFT JOIN "Absence" ab ON ab."appointmentId" = a.id
        WHERE a."startsAt" >= ${window.startsAt} AND a."startsAt" < ${window.endsAt}
          AND a.status <> 'cancelled'
        GROUP BY a."specialtyId", a."professionalId", a.modality,
          CASE WHEN a.status = 'no_show' AND ab.kind = 'clinic_fault' THEN 'clinic_fault' ELSE a.status::text END,
          s.name, u."fullName"
      `)
        const capacity = await tx.$queryRaw<
          Array<{
            eligibleMinutes: number
            occupiedMinutes: number
            capacityKnown: boolean
          }>
        >(Prisma.sql`${consentSource(now)},
        people AS (
          SELECT p.id FROM "ProfessionalProfile" p WHERE ${professionalSelection(filter)}
        ),
        versions AS (
          SELECT v.*, lead(v."publishedAt", 1, 'infinity'::timestamptz)
            OVER (PARTITION BY v."professionalId" ORDER BY v."publishedAt", v.version) AS until
          FROM "ScheduleVersion" v JOIN people p ON p.id = v."professionalId"
        ),
        source AS (
          SELECT a."professionalId", a."startsAt", a."endsAt" FROM "Appointment" a
          JOIN current_consent cc ON cc."patientId" = a."patientId" AND cc.action = 'accept'
          WHERE a."startsAt" < ${window.endsAt} AND a."endsAt" > ${window.startsAt}
            AND a.status <> 'cancelled'
            AND (${filter.specialtyId ?? null}::uuid IS NULL OR a."specialtyId" = ${filter.specialtyId ?? null}::uuid)
            AND (${filter.professionalId ?? null}::uuid IS NULL OR a."professionalId" = ${filter.professionalId ?? null}::uuid)
        ),
        openings AS (
          SELECT v."professionalId", greatest(
              (day::date + r."localStart"::time) AT TIME ZONE v."clinicTimeZone",
              v."publishedAt", ${window.startsAt}::timestamptz
            ) AS lo,
            least(
              (day::date + CASE WHEN r."localEnd" = '24:00' THEN interval '1 day' ELSE r."localEnd"::time - time '00:00' END)
                AT TIME ZONE v."clinicTimeZone",
              v.until, ${window.endsAt}::timestamptz
            ) AS hi
          FROM versions v JOIN "AvailabilityRule" r
            ON r."professionalId" = v."professionalId" AND r."publishedVersion" = v.version
          CROSS JOIN LATERAL generate_series(
            (${window.startsAt}::timestamptz AT TIME ZONE v."clinicTimeZone")::date::timestamp,
            (${window.endsAt}::timestamptz AT TIME ZONE v."clinicTimeZone")::date::timestamp,
            interval '1 day'
          ) day
          WHERE v."publishedAt" < ${window.endsAt} AND v.until > ${window.startsAt}
            AND extract(isodow FROM day) = r.weekday
            AND day::date >= r."effectiveFrom" AND (r."effectiveTo" IS NULL OR day::date <= r."effectiveTo")
        ),
        closures AS (
          SELECT v."professionalId", greatest(b."startsAt", v."publishedAt", ${window.startsAt}::timestamptz) AS lo,
            least(b."endsAt", v.until, ${window.endsAt}::timestamptz) AS hi
          FROM versions v JOIN "ScheduleBlock" b
            ON b."professionalId" = v."professionalId" AND b."publishedVersion" = v.version
        ),
        ranges AS (
          SELECT "professionalId", range_agg(tstzrange(lo, hi, '[)')) AS spans
          FROM openings WHERE lo < hi GROUP BY "professionalId"
        ),
        blocks AS (
          SELECT "professionalId", range_agg(tstzrange(lo, hi, '[)')) AS spans
          FROM closures WHERE lo < hi GROUP BY "professionalId"
        ),
        eligible AS (
          SELECT r."professionalId", r.spans - coalesce(b.spans, '{}'::tstzmultirange) AS spans
          FROM ranges r LEFT JOIN blocks b USING ("professionalId")
        ),
        booked AS (
          SELECT "professionalId", range_agg(tstzrange("startsAt", "endsAt", '[)')) AS spans
          FROM source GROUP BY "professionalId"
        ),
        totals AS (
          SELECT coalesce(sum(extract(epoch FROM upper(span) - lower(span)) / 60), 0)::float8 AS minutes
          FROM eligible e CROSS JOIN LATERAL unnest(e.spans) span
        ),
        occupied AS (
          SELECT coalesce(sum(extract(epoch FROM upper(span) - lower(span)) / 60), 0)::float8 AS minutes
          FROM eligible e JOIN booked b USING ("professionalId")
          CROSS JOIN LATERAL unnest(e.spans * b.spans) span
        )
        SELECT totals.minutes AS "eligibleMinutes", occupied.minutes AS "occupiedMinutes",
          NOT EXISTS (
            SELECT 1 FROM source a WHERE NOT EXISTS (
              SELECT 1 FROM versions v WHERE v."professionalId" = a."professionalId" AND v."publishedAt" <= a."startsAt"
            )
          ) AS "capacityKnown"
        FROM totals CROSS JOIN occupied
      `)
        return { cells, ...capacity[0] }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 30000,
      },
    )
    // Recheck current account/session after the snapshot. Never reuse cached role/MFA state.
    const fresh = await readPrincipal(
      this.db,
      actor.userId,
      actor.sessionId,
      this.idlePolicy,
      new Date(),
      false,
    )
    if (!fresh) throw new ApplicationError('UNAUTHENTICATED')
    if (!mayAccess(fresh, 'management_indicators'))
      throw new ApplicationError('FORBIDDEN')
    await new PrismaAuditWriter(this.db).append({
      ...context,
      actorUserId: fresh.userId,
      actorRoles: fresh.roles,
      action: 'management.indicators_read',
      resourceType: 'ManagementIndicators',
      resourceId: 'aggregate',
      authorizationBasis: 'management_indicators',
      metadata: {
        from: filter.from,
        to: filter.to,
        specialtyId: filter.specialtyId,
        professionalId: filter.professionalId,
        version: 'm4-dev-1',
      },
    })
    return snapshot
  }
}
