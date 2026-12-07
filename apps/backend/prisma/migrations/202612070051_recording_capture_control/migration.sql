-- Ephemeral capture metadata only; Recording remains immutable and is created after validated upload.
ALTER TABLE "VideoSession"
  ADD COLUMN "recordingRequestedAt" TIMESTAMPTZ(3),
  ADD COLUMN "recordingCapture" JSONB;
ALTER TABLE "VideoSession" ADD CONSTRAINT "VideoSession_capture_object"
  CHECK ("recordingCapture" IS NULL OR jsonb_typeof("recordingCapture") = 'object');
