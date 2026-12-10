ALTER TABLE "AuditEvent" ADD COLUMN sequence BIGSERIAL NOT NULL;
CREATE UNIQUE INDEX "AuditEvent_sequence_key" ON "AuditEvent"(sequence);
CREATE INDEX "AuditEvent_occurredAt_id_idx" ON "AuditEvent"("occurredAt",id);
CREATE INDEX "AuditEvent_actorUserId_occurredAt_id_idx" ON "AuditEvent"("actorUserId","occurredAt",id);
CREATE INDEX "AuditEvent_subjectPatientId_occurredAt_id_idx" ON "AuditEvent"("subjectPatientId","occurredAt",id);
CREATE INDEX "AuditEvent_action_occurredAt_id_idx" ON "AuditEvent"(action,"occurredAt",id);
REVOKE UPDATE,DELETE,TRUNCATE ON "AuditEvent" FROM PUBLIC;
ALTER TABLE "ReportJob" ADD COLUMN "reasonEncrypted" TEXT, ADD COLUMN "snapshotSequence" BIGINT;
-- Preserve all old constraints; expand only the engine's internal export type.
ALTER TABLE "ReportJob" DROP CONSTRAINT "ReportJob_type_check";
ALTER TABLE "ReportJob" ADD CONSTRAINT "ReportJob_type_check" CHECK(type IN ('indicators','appointments','audit'));
ALTER TABLE "ReportJob" ADD CONSTRAINT "ReportJob_audit_context_check"
  CHECK(type<>'audit' OR ("reasonEncrypted" IS NOT NULL AND "snapshotSequence" IS NOT NULL AND "snapshotSequence">=0));
CREATE FUNCTION preserve_audit_export_context() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF ROW(NEW."reasonEncrypted",NEW."snapshotSequence") IS DISTINCT FROM ROW(OLD."reasonEncrypted",OLD."snapshotSequence") THEN
    RAISE EXCEPTION 'Audit export origin is immutable';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "ReportJob_audit_context_immutable" BEFORE UPDATE ON "ReportJob" FOR EACH ROW EXECUTE FUNCTION preserve_audit_export_context();
