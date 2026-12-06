CREATE TABLE "SharedSessionFile" (
 "id" UUID PRIMARY KEY, "sessionId" UUID NOT NULL REFERENCES "VideoSession"("id") ON DELETE RESTRICT,
 "fileId" UUID NOT NULL UNIQUE REFERENCES "FileObject"("id") ON DELETE RESTRICT,
 "uploadedBy" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "sharedAt" TIMESTAMPTZ(3) NOT NULL, "visibility" TEXT NOT NULL DEFAULT 'participants' CHECK ("visibility"='participants'), "revokedAt" TIMESTAMPTZ(3)
);
CREATE INDEX "SharedSessionFile_sessionId_sharedAt_id_idx" ON "SharedSessionFile"("sessionId","sharedAt","id");
CREATE TABLE "SessionFileIncorporation" (
 "id" UUID PRIMARY KEY, "sharedFileId" UUID NOT NULL UNIQUE REFERENCES "SharedSessionFile"("id") ON DELETE RESTRICT,
 "recordId" UUID NOT NULL REFERENCES "ClinicalRecord"("id") ON DELETE RESTRICT,
 "encounterId" UUID NOT NULL REFERENCES "ClinicalEncounter"("id") ON DELETE RESTRICT,
 "incorporatedByProfessionalId" UUID NOT NULL REFERENCES "ProfessionalProfile"("id") ON DELETE RESTRICT,
 "reasonEncrypted" TEXT NOT NULL, "incorporatedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "SessionFileIncorporation_recordId_incorporatedAt_id_idx" ON "SessionFileIncorporation"("recordId","incorporatedAt","id");
CREATE TRIGGER session_file_incorporation_immutable BEFORE UPDATE OR DELETE ON "SessionFileIncorporation" FOR EACH ROW EXECUTE FUNCTION protect_clinical_record();
CREATE TRIGGER session_file_incorporation_no_truncate BEFORE TRUNCATE ON "SessionFileIncorporation" FOR EACH STATEMENT EXECUTE FUNCTION protect_clinical_record();
CREATE TRIGGER shared_session_file_no_truncate BEFORE TRUNCATE ON "SharedSessionFile" FOR EACH STATEMENT EXECUTE FUNCTION protect_clinical_record();
CREATE FUNCTION check_shared_session_file() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Shared session file preserves provenance'; END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD."revokedAt" IS NOT NULL OR NEW."revokedAt" IS NULL OR ROW(NEW."id",NEW."sessionId",NEW."fileId",NEW."uploadedBy",NEW."sharedAt",NEW."visibility") IS DISTINCT FROM ROW(OLD."id",OLD."sessionId",OLD."fileId",OLD."uploadedBy",OLD."sharedAt",OLD."visibility") THEN RAISE EXCEPTION 'Shared file identity is immutable'; END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM "FileObject" f JOIN "VideoSession" v ON v."id"=NEW."sessionId" JOIN "Appointment" a ON a."id"=v."appointmentId" WHERE f."id"=NEW."fileId" AND f."category"='attachment' AND f."linkedResourceType"='SharedSessionFile' AND f."linkedResourceId"=v."id"::text AND f."ownerPatientId"=a."patientId" AND f."uploadedBy"=NEW."uploadedBy" AND f."revokedAt" IS NULL AND v."status"='active') THEN RAISE EXCEPTION 'Invalid shared session file binding'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER shared_session_file_binding BEFORE INSERT OR UPDATE OR DELETE ON "SharedSessionFile" FOR EACH ROW EXECUTE FUNCTION check_shared_session_file();
CREATE FUNCTION protect_shared_session_file_object() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM "SharedSessionFile" WHERE "fileId"=OLD."id") THEN RAISE EXCEPTION 'Shared original file is immutable'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;
CREATE TRIGGER shared_session_file_object_immutable BEFORE UPDATE OR DELETE ON "FileObject" FOR EACH ROW EXECUTE FUNCTION protect_shared_session_file_object();
CREATE FUNCTION check_session_file_incorporation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM "SharedSessionFile" f JOIN "VideoSession" v ON v."id"=f."sessionId" JOIN "Appointment" a ON a."id"=v."appointmentId" JOIN "ClinicalEncounter" e ON e."appointmentId"=a."id" JOIN "ClinicalRecord" r ON r."id"=e."recordId" WHERE f."id"=NEW."sharedFileId" AND f."revokedAt" IS NULL AND e."id"=NEW."encounterId" AND e."recordId"=NEW."recordId" AND e."status"='in_progress' AND e."professionalId"=NEW."incorporatedByProfessionalId" AND a."professionalId"=NEW."incorporatedByProfessionalId" AND a."patientId"=r."patientId" AND v."status"='active') THEN RAISE EXCEPTION 'Invalid session file clinical incorporation'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER session_file_incorporation_binding BEFORE INSERT ON "SessionFileIncorporation" FOR EACH ROW EXECUTE FUNCTION check_session_file_incorporation();
ALTER TABLE "ClinicalTimelineEntry" DROP CONSTRAINT "ClinicalTimelineEntry_type_check";
ALTER TABLE "ClinicalTimelineEntry" ADD CONSTRAINT "ClinicalTimelineEntry_type_check" CHECK ("type" IN ('evolution','prescription','exam_order','exam_result','document','imported_history','session_file'));
ALTER TABLE "ClinicalRetentionEvent" ADD COLUMN "sessionFileIncorporationId" UUID UNIQUE REFERENCES "SessionFileIncorporation"("id") ON DELETE RESTRICT;
ALTER TABLE "ClinicalRetentionEvent" DROP CONSTRAINT "ClinicalRetentionEvent_one_source";
ALTER TABLE "ClinicalRetentionEvent" ADD CONSTRAINT "ClinicalRetentionEvent_one_source" CHECK (num_nonnulls("encounterId","examResultId","clinicalDocumentId","sessionFileIncorporationId")=1);
CREATE OR REPLACE FUNCTION check_clinical_retention() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW."encounterId" IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM "ClinicalEncounter" WHERE "id"=NEW."encounterId" AND "recordId"=NEW."recordId" AND "status"='completed' AND "endedAt"=NEW."anchorAt") THEN RAISE EXCEPTION 'Retention anchor must match completed encounter'; END IF;
 ELSIF NEW."examResultId" IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM "ExamResult" WHERE "id"=NEW."examResultId" AND "recordId"=NEW."recordId" AND "receivedAt"=NEW."anchorAt") THEN RAISE EXCEPTION 'Retention anchor must match received result'; END IF;
 ELSIF NEW."clinicalDocumentId" IS NOT NULL THEN
  IF NOT EXISTS(SELECT 1 FROM "ClinicalDocument" WHERE "id"=NEW."clinicalDocumentId" AND "recordId"=NEW."recordId" AND "status" IN ('issued_dev','issued_valid') AND "issuedAt"=NEW."anchorAt") THEN RAISE EXCEPTION 'Retention anchor must match issued document'; END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM "SessionFileIncorporation" WHERE "id"=NEW."sessionFileIncorporationId" AND "recordId"=NEW."recordId" AND "incorporatedAt"=NEW."anchorAt") THEN RAISE EXCEPTION 'Retention anchor must match session file incorporation'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION require_session_file_projections() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM "ClinicalRetentionEvent" WHERE "sessionFileIncorporationId"=NEW."id") OR NOT EXISTS(SELECT 1 FROM "ClinicalTimelineEntry" WHERE "type"='session_file' AND "resourceId"=NEW."id" AND "recordId"=NEW."recordId") THEN RAISE EXCEPTION 'Clinical session file requires timeline and retention'; END IF;
 RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER session_file_incorporation_projections AFTER INSERT ON "SessionFileIncorporation" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION require_session_file_projections();
