CREATE TABLE "RecordingConsentEvent" (
 "id" UUID PRIMARY KEY, "sequence" BIGSERIAL NOT NULL UNIQUE,
 "sessionId" UUID NOT NULL REFERENCES "VideoSession"("id") ON DELETE RESTRICT,
 "patientId" UUID NOT NULL REFERENCES "PatientProfile"("id") ON DELETE RESTRICT,
 "actorId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "guardianLinkId" UUID REFERENCES "GuardianLink"("id") ON DELETE RESTRICT,
 "documentVersionId" UUID NOT NULL REFERENCES "ConsentDocumentVersion"("id") ON DELETE RESTRICT,
 "kind" TEXT NOT NULL CHECK ("kind" IN ('grant','reject','revoke')),
 "at" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "RecordingConsentEvent_sessionId_sequence_idx" ON "RecordingConsentEvent"("sessionId","sequence");
CREATE INDEX "RecordingConsentEvent_patientId_at_idx" ON "RecordingConsentEvent"("patientId","at");
CREATE TRIGGER recording_consent_immutable BEFORE UPDATE OR DELETE ON "RecordingConsentEvent" FOR EACH ROW EXECUTE FUNCTION preserve_consent_history();
CREATE TRIGGER recording_consent_no_truncate BEFORE TRUNCATE ON "RecordingConsentEvent" FOR EACH STATEMENT EXECUTE FUNCTION preserve_consent_history();
CREATE FUNCTION validate_recording_consent() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM "VideoSession" v JOIN "Appointment" a ON a."id"=v."appointmentId" WHERE v."id"=NEW."sessionId" AND a."patientId"=NEW."patientId") OR NOT EXISTS(SELECT 1 FROM "ConsentDocumentVersion" WHERE "id"=NEW."documentVersionId" AND "kind"='recording') THEN RAISE EXCEPTION 'Invalid recording consent context'; END IF;
 IF NEW."guardianLinkId" IS NOT NULL AND NOT EXISTS(SELECT 1 FROM "GuardianLink" WHERE "id"=NEW."guardianLinkId" AND "patientId"=NEW."patientId" AND "guardianUserId"=NEW."actorId") THEN RAISE EXCEPTION 'Invalid recording guardian'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER recording_consent_context BEFORE INSERT ON "RecordingConsentEvent" FOR EACH ROW EXECUTE FUNCTION validate_recording_consent();
