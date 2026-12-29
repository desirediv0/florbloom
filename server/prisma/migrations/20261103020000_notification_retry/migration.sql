ALTER TABLE "NotificationLog" ADD COLUMN IF NOT EXISTS "payload" JSONB;
ALTER TABLE "NotificationLog" ADD COLUMN IF NOT EXISTS "attempts" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "NotificationLog" ADD COLUMN IF NOT EXISTS "nextRetryAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "NotificationLog_status_nextRetryAt_idx" ON "NotificationLog"("status","nextRetryAt");
