ALTER TABLE "NotificationSetting" ADD COLUMN IF NOT EXISTS "smtpHost" TEXT;
ALTER TABLE "NotificationSetting" ADD COLUMN IF NOT EXISTS "smtpPort" INTEGER;
ALTER TABLE "NotificationSetting" ADD COLUMN IF NOT EXISTS "smtpSecure" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "NotificationSetting" ADD COLUMN IF NOT EXISTS "smtpUser" TEXT;
ALTER TABLE "NotificationSetting" ADD COLUMN IF NOT EXISTS "smtpPassword" TEXT;
ALTER TABLE "NotificationSetting" ADD COLUMN IF NOT EXISTS "fromName" TEXT;
ALTER TABLE "NotificationSetting" ADD COLUMN IF NOT EXISTS "fromEmail" TEXT;
