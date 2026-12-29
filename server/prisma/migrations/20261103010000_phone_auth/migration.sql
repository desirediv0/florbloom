ALTER TABLE "NotificationSetting" ADD COLUMN IF NOT EXISTS "authMethods" TEXT NOT NULL DEFAULT 'BOTH';
CREATE TABLE IF NOT EXISTS "PhoneOtp" ("id" TEXT NOT NULL, "phone" TEXT NOT NULL, "otpHash" TEXT NOT NULL, "name" TEXT, "attempts" INTEGER NOT NULL DEFAULT 0, "expiresAt" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "PhoneOtp_pkey" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "PhoneOtp_phone_createdAt_idx" ON "PhoneOtp"("phone","createdAt");
