ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "extCourierWaybill" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "extCourierRef" TEXT;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "extCourierStatus" TEXT;
CREATE TABLE IF NOT EXISTS "CourierSetting" (
  "id" TEXT NOT NULL, "provider" TEXT NOT NULL,
  "isEnabled" BOOLEAN NOT NULL DEFAULT false,
  "environment" TEXT NOT NULL DEFAULT 'test',
  "bookingMode" TEXT NOT NULL DEFAULT 'MANUAL',
  "credentials" TEXT, "config" JSONB NOT NULL DEFAULT '{}',
  "defaultLength" DOUBLE PRECISION NOT NULL DEFAULT 10,
  "defaultBreadth" DOUBLE PRECISION NOT NULL DEFAULT 10,
  "defaultHeight" DOUBLE PRECISION NOT NULL DEFAULT 10,
  "defaultWeight" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  "webhookSecret" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL, "updatedBy" TEXT,
  CONSTRAINT "CourierSetting_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CourierSetting_provider_key" ON "CourierSetting"("provider");
