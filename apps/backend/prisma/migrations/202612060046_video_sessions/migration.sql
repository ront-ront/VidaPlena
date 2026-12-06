CREATE TABLE "VideoSession" (
  "id" UUID PRIMARY KEY,
  "appointmentId" UUID NOT NULL REFERENCES "Appointment"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "appointmentVersion" INTEGER NOT NULL CHECK ("appointmentVersion">0),
  "consentEventId" UUID NOT NULL REFERENCES "TeleconsultConsent"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "providerKind" TEXT NOT NULL DEFAULT 'p2p_dev' CHECK ("providerKind"='p2p_dev'),
  "status" TEXT NOT NULL DEFAULT 'waiting' CHECK ("status" IN ('waiting','active','reconnecting','ended')),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMPTZ(3), "endedAt" TIMESTAMPTZ(3),
  "expiresAt" TIMESTAMPTZ(3) NOT NULL, "closedReason" TEXT,
  CHECK ("expiresAt">"createdAt"),
  CHECK (("status"='ended')=("endedAt" IS NOT NULL)),
  CHECK ("status" NOT IN ('active','reconnecting') OR "startedAt" IS NOT NULL)
);
CREATE UNIQUE INDEX "VideoSession_one_active_appointment" ON "VideoSession"("appointmentId") WHERE "status"<>'ended';
CREATE INDEX "VideoSession_appointmentId_createdAt_idx" ON "VideoSession"("appointmentId","createdAt");
CREATE INDEX "VideoSession_status_expiresAt_idx" ON "VideoSession"("status","expiresAt");
CREATE TABLE "VideoParticipant" (
  "id" UUID PRIMARY KEY,
  "sessionId" UUID NOT NULL REFERENCES "VideoSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "authSessionId" UUID REFERENCES "Session"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "role" TEXT NOT NULL CHECK ("role" IN ('patient','professional')),
  "connectionState" TEXT NOT NULL DEFAULT 'pending' CHECK ("connectionState" IN ('pending','connected','disconnected','left')),
  "connectionId" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "joinedAt" TIMESTAMPTZ(3), "lastSeenAt" TIMESTAMPTZ(3), "leftAt" TIMESTAMPTZ(3), "reconnectUntil" TIMESTAMPTZ(3),
  UNIQUE ("sessionId","userId")
);
CREATE UNIQUE INDEX "VideoParticipant_one_active_role" ON "VideoParticipant"("sessionId","role") WHERE "leftAt" IS NULL;
CREATE INDEX "VideoParticipant_sessionId_role_leftAt_idx" ON "VideoParticipant"("sessionId","role","leftAt");
CREATE TABLE "VideoSessionTicket" (
  "hash" TEXT PRIMARY KEY,
  "participantId" UUID NOT NULL REFERENCES "VideoParticipant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "authSessionId" UUID NOT NULL REFERENCES "Session"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "consumedAt" TIMESTAMPTZ(3),
  CHECK ("expiresAt">"createdAt")
);
CREATE INDEX "VideoSessionTicket_expiresAt_consumedAt_idx" ON "VideoSessionTicket"("expiresAt","consumedAt");

CREATE FUNCTION protect_video_session() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Video history is preserved'; END IF;
  IF TG_OP='INSERT' THEN
    IF NOT EXISTS (SELECT 1 FROM "TeleconsultConsent" WHERE "id"=NEW."consentEventId" AND "appointmentId"=NEW."appointmentId" AND "appointmentVersion"=NEW."appointmentVersion" AND "action"='accept') THEN
      RAISE EXCEPTION 'Invalid video consent anchor' USING ERRCODE='23514';
    END IF;
  ELSE
    IF OLD."status"='ended' OR ROW(NEW."id",NEW."appointmentId",NEW."appointmentVersion",NEW."consentEventId",NEW."providerKind",NEW."createdAt",NEW."expiresAt") IS DISTINCT FROM ROW(OLD."id",OLD."appointmentId",OLD."appointmentVersion",OLD."consentEventId",OLD."providerKind",OLD."createdAt",OLD."expiresAt") THEN
      RAISE EXCEPTION 'Video identity or ended session is immutable' USING ERRCODE='23514';
    END IF;
    IF OLD."startedAt" IS NOT NULL AND NEW."startedAt" IS DISTINCT FROM OLD."startedAt" THEN RAISE EXCEPTION 'Video start is immutable'; END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER video_session_integrity BEFORE INSERT OR UPDATE OR DELETE ON "VideoSession" FOR EACH ROW EXECUTE FUNCTION protect_video_session();
CREATE TRIGGER video_session_no_truncate BEFORE TRUNCATE ON "VideoSession" FOR EACH STATEMENT EXECUTE FUNCTION preserve_consent_history();

CREATE FUNCTION validate_video_participant() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."authSessionId" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "Session" WHERE "id"=NEW."authSessionId" AND "userId"=NEW."userId") THEN RAISE EXCEPTION 'Invalid video participant session'; END IF;
  IF TG_OP='UPDATE' AND ROW(NEW."id",NEW."sessionId",NEW."userId",NEW."role",NEW."createdAt") IS DISTINCT FROM ROW(OLD."id",OLD."sessionId",OLD."userId",OLD."role",OLD."createdAt") THEN RAISE EXCEPTION 'Video participant identity is immutable'; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER video_participant_integrity BEFORE INSERT OR UPDATE ON "VideoParticipant" FOR EACH ROW EXECUTE FUNCTION validate_video_participant();
CREATE FUNCTION protect_video_ticket() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    IF NOT EXISTS (SELECT 1 FROM "VideoParticipant" p JOIN "Session" s ON s."userId"=p."userId" WHERE p."id"=NEW."participantId" AND s."id"=NEW."authSessionId") THEN RAISE EXCEPTION 'Video ticket owner mismatch'; END IF;
  ELSIF OLD."consumedAt" IS NOT NULL OR ROW(NEW."hash",NEW."participantId",NEW."authSessionId",NEW."createdAt",NEW."expiresAt") IS DISTINCT FROM ROW(OLD."hash",OLD."participantId",OLD."authSessionId",OLD."createdAt",OLD."expiresAt") OR NEW."consumedAt" IS NULL THEN
    RAISE EXCEPTION 'Video ticket can only be consumed once';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER video_ticket_integrity BEFORE INSERT OR UPDATE ON "VideoSessionTicket" FOR EACH ROW EXECUTE FUNCTION protect_video_ticket();
