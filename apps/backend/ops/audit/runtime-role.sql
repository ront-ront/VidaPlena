\set ON_ERROR_STOP on
-- Run with the migration owner, after migrations; runtime_role must already exist.
-- Example: psql "$MIGRATION_DATABASE_URL" -v runtime_role=vidaplena_app -f ops/audit/runtime-role.sql
BEGIN;
GRANT USAGE ON SCHEMA public TO :"runtime_role";
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO :"runtime_role";
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO :"runtime_role";
REVOKE ALL ON TABLE "AuditEvent" FROM :"runtime_role";
GRANT SELECT,INSERT ON TABLE "AuditEvent" TO :"runtime_role";
REVOKE ALL ON TABLE "_prisma_migrations" FROM :"runtime_role";
COMMIT;
