import { Prisma } from '../../../generated/prisma/client'
export function consentSource(now: Date) {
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
