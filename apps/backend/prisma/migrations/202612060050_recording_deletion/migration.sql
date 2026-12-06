CREATE TABLE "RecordingDeletionJob" (
 "id" UUID PRIMARY KEY, "sessionId" UUID NOT NULL REFERENCES "VideoSession"("id") ON DELETE RESTRICT,
 "consentEventId" UUID UNIQUE REFERENCES "RecordingConsentEvent"("id") ON DELETE RESTRICT,
 "reason" TEXT NOT NULL CHECK("reason" IN ('recording_revoked','teleconsult_revoked','data_revoked','expired')),
 "requestedAt" TIMESTAMPTZ(3) NOT NULL, "dueAt" TIMESTAMPTZ(3) NOT NULL, "backupDueAt" TIMESTAMPTZ(3) NOT NULL,
 "state" TEXT NOT NULL DEFAULT 'queued' CHECK("state" IN ('queued','waiting_backup','completed')),
 "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL, "leaseUntil" TIMESTAMPTZ(3), "leaseToken" UUID,
 "attempts" INTEGER NOT NULL DEFAULT 0 CHECK("attempts">=0), "localDeletedAt" TIMESTAMPTZ(3), "completedAt" TIMESTAMPTZ(3), "failureCode" TEXT,
 CHECK("dueAt">="requestedAt" AND "backupDueAt">="requestedAt"),
 CHECK(("state"='completed')=("completedAt" IS NOT NULL))
);
CREATE INDEX "RecordingDeletionJob_state_nextAttemptAt_leaseUntil_idx" ON "RecordingDeletionJob"("state","nextAttemptAt","leaseUntil");
ALTER TABLE "Recording" ADD COLUMN "deletionJobId" UUID REFERENCES "RecordingDeletionJob"("id") ON DELETE RESTRICT;
CREATE TABLE "RecordingDerivative" (
 "id" UUID PRIMARY KEY, "recordingId" UUID NOT NULL REFERENCES "Recording"("id") ON DELETE RESTRICT,
 "fileId" UUID NOT NULL UNIQUE REFERENCES "FileObject"("id") ON DELETE RESTRICT
);
CREATE FUNCTION validate_recording_derivative() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP<>'INSERT' THEN RAISE EXCEPTION 'Auxiliary derivative identity is immutable'; END IF;
 IF NOT EXISTS(SELECT 1 FROM "Recording" r JOIN "FileObject" f ON f."id"=NEW."fileId" WHERE r."id"=NEW."recordingId" AND r."status"='stopped' AND f."category"='recording' AND f."ownerPatientId"=r."patientId" AND f."linkedResourceType"='RecordingDerivative' AND f."linkedResourceId"=r."id"::text AND f."revokedAt" IS NULL) THEN RAISE EXCEPTION 'Invalid auxiliary derivative binding'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER recording_derivative_binding BEFORE INSERT OR UPDATE OR DELETE ON "RecordingDerivative" FOR EACH ROW EXECUTE FUNCTION validate_recording_derivative();
CREATE TRIGGER recording_derivative_no_truncate BEFORE TRUNCATE ON "RecordingDerivative" FOR EACH STATEMENT EXECUTE FUNCTION preserve_consent_history();
CREATE FUNCTION protect_recording_derivative_file() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM "RecordingDerivative" WHERE "fileId"=OLD."id") THEN RAISE EXCEPTION 'Auxiliary derivative file metadata is immutable'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER recording_derivative_file_immutable BEFORE UPDATE OR DELETE ON "FileObject" FOR EACH ROW EXECUTE FUNCTION protect_recording_derivative_file();
CREATE FUNCTION validate_recording_deletion_job() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Recording deletion evidence is preserved'; END IF;
 IF TG_OP='UPDATE' AND (ROW(NEW."id",NEW."sessionId",NEW."consentEventId",NEW."reason",NEW."requestedAt",NEW."dueAt",NEW."backupDueAt") IS DISTINCT FROM ROW(OLD."id",OLD."sessionId",OLD."consentEventId",OLD."reason",OLD."requestedAt",OLD."dueAt",OLD."backupDueAt") OR (OLD."localDeletedAt" IS NOT NULL AND NEW."localDeletedAt" IS DISTINCT FROM OLD."localDeletedAt") OR OLD."state"='completed') THEN RAISE EXCEPTION 'Recording deletion evidence is immutable'; END IF;
 IF NEW."consentEventId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "RecordingConsentEvent" e WHERE e."id"=NEW."consentEventId" AND e."sessionId"=NEW."sessionId" AND e."kind"='revoke') THEN RAISE EXCEPTION 'Invalid revocation job binding'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER recording_deletion_job_binding BEFORE INSERT OR UPDATE OR DELETE ON "RecordingDeletionJob" FOR EACH ROW EXECUTE FUNCTION validate_recording_deletion_job();
CREATE TRIGGER recording_deletion_job_no_truncate BEFORE TRUNCATE ON "RecordingDeletionJob" FOR EACH STATEMENT EXECUTE FUNCTION preserve_consent_history();
CREATE FUNCTION validate_recording_deletion_binding() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD."deletionJobId" IS NOT NULL AND NEW."deletionJobId" IS DISTINCT FROM OLD."deletionJobId" THEN RAISE EXCEPTION 'Recording deletion binding is immutable'; END IF;
 IF NEW."deletionJobId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "RecordingDeletionJob" j WHERE j."id"=NEW."deletionJobId" AND j."sessionId"=NEW."sessionId") THEN RAISE EXCEPTION 'Invalid deletion job session'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER recording_deletion_binding BEFORE INSERT OR UPDATE ON "Recording" FOR EACH ROW EXECUTE FUNCTION validate_recording_deletion_binding();
