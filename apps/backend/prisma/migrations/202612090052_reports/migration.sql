CREATE TABLE "ReportJob" (
  id UUID PRIMARY KEY, "requesterId" UUID NOT NULL REFERENCES "User"(id) ON DELETE RESTRICT,
  "requestedSessionId" UUID NOT NULL REFERENCES "Session"(id) ON DELETE RESTRICT,
  "requestKey" TEXT NOT NULL UNIQUE, "requestHash" TEXT NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('indicators','appointments')),
  "catalogVersion" TEXT NOT NULL CHECK("catalogVersion"='operational-v1'),
  filters JSONB NOT NULL, "acknowledgePersonalData" BOOLEAN NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','running','ready','failed')),
  "requestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(), "finishedAt" TIMESTAMPTZ(3), "expiresAt" TIMESTAMPTZ(3),
  "nextAttemptAt" TIMESTAMPTZ(3) NOT NULL DEFAULT now(), attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
  "leaseUntil" TIMESTAMPTZ(3), "runToken" UUID, "notificationRequested" BOOLEAN NOT NULL DEFAULT false,
  "fileId" UUID UNIQUE REFERENCES "FileObject"(id) ON DELETE RESTRICT, "rowCount" INTEGER CHECK("rowCount">=0),
  "filePurgedAt" TIMESTAMPTZ(3), "previewEncrypted" TEXT, "authorizationStamp" TEXT, "errorCode" TEXT, "requestId" UUID NOT NULL,
  CHECK ((status='running') = ("leaseUntil" IS NOT NULL AND "runToken" IS NOT NULL)),
  CHECK (status <> 'ready' OR ("fileId" IS NOT NULL AND "rowCount" IS NOT NULL AND "previewEncrypted" IS NOT NULL
    AND "authorizationStamp" IS NOT NULL AND "expiresAt" IS NOT NULL)),
  CHECK (type <> 'appointments' OR "acknowledgePersonalData")
);
CREATE INDEX "ReportJob_requesterId_requestedAt_id_idx" ON "ReportJob"("requesterId","requestedAt",id);
CREATE INDEX "ReportJob_status_nextAttemptAt_leaseUntil_idx" ON "ReportJob"(status,"nextAttemptAt","leaseUntil");
CREATE INDEX "ReportJob_expiresAt_idx" ON "ReportJob"("expiresAt");
CREATE FUNCTION preserve_report_origin() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
  IF ROW(NEW."requesterId",NEW."requestedSessionId",NEW."requestKey",NEW."requestHash",NEW.type,NEW."catalogVersion",
    NEW.filters,NEW."acknowledgePersonalData",NEW."requestedAt",NEW."requestId") IS DISTINCT FROM
    ROW(OLD."requesterId",OLD."requestedSessionId",OLD."requestKey",OLD."requestHash",OLD.type,OLD."catalogVersion",
    OLD.filters,OLD."acknowledgePersonalData",OLD."requestedAt",OLD."requestId") THEN
    RAISE EXCEPTION 'Report origin is immutable';
  END IF;
  IF OLD.status='ready' AND (NEW.status NOT IN ('ready','failed') OR NEW."fileId" IS DISTINCT FROM OLD."fileId") THEN
    RAISE EXCEPTION 'Published report cannot be regenerated';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER "ReportJob_origin_immutable" BEFORE UPDATE ON "ReportJob" FOR EACH ROW EXECUTE FUNCTION preserve_report_origin();
