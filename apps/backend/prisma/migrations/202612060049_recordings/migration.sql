CREATE TABLE "Recording" (
 "id" UUID PRIMARY KEY, "sessionId" UUID NOT NULL REFERENCES "VideoSession"("id") ON DELETE RESTRICT,
 "patientId" UUID NOT NULL REFERENCES "PatientProfile"("id") ON DELETE RESTRICT,
 "consentEventId" UUID NOT NULL REFERENCES "RecordingConsentEvent"("id") ON DELETE RESTRICT,
 "fileId" UUID UNIQUE REFERENCES "FileObject"("id") ON DELETE RESTRICT,
 "createdBy" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "startedAt" TIMESTAMPTZ(3) NOT NULL, "stoppedAt" TIMESTAMPTZ(3) NOT NULL,
 "receivedAt" TIMESTAMPTZ(3) NOT NULL, "durationMs" INTEGER NOT NULL CHECK ("durationMs">0),
 "status" TEXT NOT NULL DEFAULT 'stopped' CHECK ("status" IN ('stopped','revoked','deleted')),
 "retentionUntil" TIMESTAMPTZ(3) NOT NULL,
 "revokedAt" TIMESTAMPTZ(3), "deletedAt" TIMESTAMPTZ(3),
 CHECK ("stoppedAt">"startedAt" AND "receivedAt">="stoppedAt" AND "retentionUntil">"receivedAt"),
 CHECK ("status"<>'stopped' OR ("fileId" IS NOT NULL AND "revokedAt" IS NULL AND "deletedAt" IS NULL)),
 CHECK ("status"<>'revoked' OR ("revokedAt" IS NOT NULL AND "deletedAt" IS NULL)),
 CHECK ("status"<>'deleted' OR "deletedAt" IS NOT NULL)
);
CREATE INDEX "Recording_sessionId_receivedAt_id_idx" ON "Recording"("sessionId","receivedAt","id");
CREATE INDEX "Recording_status_retentionUntil_idx" ON "Recording"("status","retentionUntil");
CREATE FUNCTION validate_recording_binding() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW."status"<>'stopped' OR NOT EXISTS(SELECT 1 FROM "RecordingConsentEvent" c JOIN "VideoSession" v ON v."id"=c."sessionId" JOIN "Appointment" a ON a."id"=v."appointmentId" JOIN "ProfessionalProfile" p ON p."id"=a."professionalId" JOIN "FileObject" f ON f."id"=NEW."fileId" WHERE c."id"=NEW."consentEventId" AND c."kind"='grant' AND c."patientId"=NEW."patientId" AND c."sessionId"=NEW."sessionId" AND c."at"<=NEW."startedAt" AND p."userId"=NEW."createdBy" AND f."category"='recording' AND f."ownerPatientId"=NEW."patientId" AND f."uploadedBy"=NEW."createdBy" AND f."linkedResourceType"='Recording' AND f."linkedResourceId"=NEW."id"::text AND f."revokedAt" IS NULL) THEN RAISE EXCEPTION 'Invalid recording consent/file/author binding'; END IF;
 ELSIF TG_OP='DELETE' THEN RAISE EXCEPTION 'Recording metadata is preserved';
 ELSE
  IF OLD."status"='deleted' OR ROW(NEW."id",NEW."sessionId",NEW."patientId",NEW."consentEventId",NEW."createdBy",NEW."startedAt",NEW."stoppedAt",NEW."receivedAt",NEW."durationMs",NEW."retentionUntil") IS DISTINCT FROM ROW(OLD."id",OLD."sessionId",OLD."patientId",OLD."consentEventId",OLD."createdBy",OLD."startedAt",OLD."stoppedAt",OLD."receivedAt",OLD."durationMs",OLD."retentionUntil") OR NEW."status"='stopped' OR (OLD."revokedAt" IS NOT NULL AND NEW."revokedAt" IS DISTINCT FROM OLD."revokedAt") OR (NEW."fileId" IS DISTINCT FROM OLD."fileId" AND NOT (NEW."status"='deleted' AND NEW."fileId" IS NULL)) THEN RAISE EXCEPTION 'Recording identity/content is immutable'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER recording_binding BEFORE INSERT OR UPDATE OR DELETE ON "Recording" FOR EACH ROW EXECUTE FUNCTION validate_recording_binding();
CREATE TRIGGER recording_no_truncate BEFORE TRUNCATE ON "Recording" FOR EACH STATEMENT EXECUTE FUNCTION preserve_consent_history();
CREATE FUNCTION protect_recording_file_object() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM "Recording" WHERE "fileId"=OLD."id") THEN RAISE EXCEPTION 'Recording file metadata is immutable'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER recording_file_immutable BEFORE UPDATE OR DELETE ON "FileObject" FOR EACH ROW EXECUTE FUNCTION protect_recording_file_object();
