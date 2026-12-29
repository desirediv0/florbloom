CREATE TABLE IF NOT EXISTS "TrackingSetting" (
  "id" TEXT NOT NULL,
  "googleAnalyticsIds" TEXT,
  "googleTagManagerId" TEXT,
  "googleSiteVerification" TEXT,
  "metaPixelIds" TEXT,
  "metaDomainVerification" TEXT,
  "bingSiteVerification" TEXT,
  "clarityId" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "updatedBy" TEXT,
  CONSTRAINT "TrackingSetting_pkey" PRIMARY KEY ("id")
);
