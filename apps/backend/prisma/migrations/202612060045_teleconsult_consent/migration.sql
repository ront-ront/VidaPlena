CREATE TABLE "TeleconsultConsent" (
  "id" UUID NOT NULL PRIMARY KEY,
  "sequence" BIGSERIAL NOT NULL UNIQUE,
  "appointmentId" UUID NOT NULL REFERENCES "Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "appointmentVersion" INTEGER NOT NULL CHECK ("appointmentVersion" > 0),
  "patientId" UUID NOT NULL REFERENCES "PatientProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "actorUserId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "guardianLinkId" UUID REFERENCES "GuardianLink"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "documentVersionId" UUID NOT NULL REFERENCES "ConsentDocumentVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "action" TEXT NOT NULL CHECK ("action" IN ('accept','refuse','revoke')),
  "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "TeleconsultConsent_appointmentId_sequence_idx" ON "TeleconsultConsent"("appointmentId","sequence");
CREATE INDEX "TeleconsultConsent_patientId_occurredAt_idx" ON "TeleconsultConsent"("patientId","occurredAt");

CREATE TABLE "TeleconsultTerminationRequest" (
  "id" UUID NOT NULL PRIMARY KEY,
  "consentEventId" UUID NOT NULL UNIQUE REFERENCES "TeleconsultConsent"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "appointmentId" UUID NOT NULL REFERENCES "Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "requestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "TeleconsultTerminationRequest_appointmentId_requestedAt_idx" ON "TeleconsultTerminationRequest"("appointmentId","requestedAt");

CREATE FUNCTION validate_teleconsult_consent() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "Appointment" WHERE "id"=NEW."appointmentId" AND "patientId"=NEW."patientId")
    OR NOT EXISTS (SELECT 1 FROM "ConsentDocumentVersion" WHERE "id"=NEW."documentVersionId" AND "kind"='teleconsultation') THEN
    RAISE EXCEPTION 'Invalid teleconsult consent context' USING ERRCODE='23514';
  END IF;
  IF NEW."guardianLinkId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "GuardianLink" WHERE "id"=NEW."guardianLinkId" AND "patientId"=NEW."patientId" AND "guardianUserId"=NEW."actorUserId"
  ) THEN RAISE EXCEPTION 'Invalid teleconsult guardian' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER teleconsult_consent_context BEFORE INSERT ON "TeleconsultConsent" FOR EACH ROW EXECUTE FUNCTION validate_teleconsult_consent();
CREATE FUNCTION validate_teleconsult_end_request() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "TeleconsultConsent" WHERE "id"=NEW."consentEventId" AND "appointmentId"=NEW."appointmentId" AND "action" IN ('refuse','revoke')) THEN
    RAISE EXCEPTION 'Invalid teleconsult termination context' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER teleconsult_end_request_context BEFORE INSERT ON "TeleconsultTerminationRequest" FOR EACH ROW EXECUTE FUNCTION validate_teleconsult_end_request();
CREATE TRIGGER teleconsult_consent_immutable BEFORE UPDATE OR DELETE ON "TeleconsultConsent" FOR EACH ROW EXECUTE FUNCTION preserve_consent_history();
CREATE TRIGGER teleconsult_consent_no_truncate BEFORE TRUNCATE ON "TeleconsultConsent" FOR EACH STATEMENT EXECUTE FUNCTION preserve_consent_history();
CREATE TRIGGER teleconsult_end_request_immutable BEFORE UPDATE OR DELETE ON "TeleconsultTerminationRequest" FOR EACH ROW EXECUTE FUNCTION preserve_consent_history();
CREATE TRIGGER teleconsult_end_request_no_truncate BEFORE TRUNCATE ON "TeleconsultTerminationRequest" FOR EACH STATEMENT EXECUTE FUNCTION preserve_consent_history();
