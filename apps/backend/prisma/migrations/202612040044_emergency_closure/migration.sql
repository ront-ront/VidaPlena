CREATE TABLE "EmergencyAccessClosure" (
 "id" UUID PRIMARY KEY,
 "grantId" UUID NOT NULL UNIQUE REFERENCES "EmergencyAccessGrant"("id") ON DELETE RESTRICT,
 "closedByUserId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT,
 "closedAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE TRIGGER "EmergencyAccessClosure_immutable" BEFORE UPDATE OR DELETE ON "EmergencyAccessClosure" FOR EACH ROW EXECUTE FUNCTION protect_emergency_access();
