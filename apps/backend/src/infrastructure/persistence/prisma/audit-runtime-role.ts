import type { Prisma } from '../../../generated/prisma/client'
export async function auditRuntimeRoleIsSafe(db: Prisma.TransactionClient) {
  const [row] = await db.$queryRaw<Array<{ safe: boolean }>>`SELECT
    NOT r.rolsuper AND NOT r.rolcreaterole AND NOT r.rolreplication
    AND NOT pg_has_role(current_user,c.relowner,'MEMBER')
    AND NOT has_table_privilege(current_user,'"AuditEvent"','UPDATE')
    AND NOT has_any_column_privilege(current_user,'"AuditEvent"','UPDATE')
    AND NOT has_table_privilege(current_user,'"AuditEvent"','DELETE')
    AND NOT has_table_privilege(current_user,'"AuditEvent"','TRUNCATE')
    AND NOT has_table_privilege(current_user,'"AuditEvent"','TRIGGER')
    AND has_table_privilege(current_user,'"AuditEvent"','SELECT')
    AND has_table_privilege(current_user,'"AuditEvent"','INSERT') AS safe
    FROM pg_roles r CROSS JOIN pg_class c WHERE r.rolname=current_user AND c.oid='"AuditEvent"'::regclass`
  return row?.safe === true
}
export async function requireAppendOnlyRuntimeRole(
  db: Prisma.TransactionClient,
  environment: string,
) {
  if (
    ['staging', 'production'].includes(environment) &&
    !(await auditRuntimeRoleIsSafe(db))
  )
    throw new Error(
      'Credencial runtime incompatível com auditoria append-only. Consulte ops/audit/README.md.',
    )
}
