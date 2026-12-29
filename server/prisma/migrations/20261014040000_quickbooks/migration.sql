CREATE TABLE IF NOT EXISTS "QuickBooksSetting" (
  "id" TEXT NOT NULL DEFAULT 'default',
  "clientId" TEXT, "clientSecret" TEXT,
  "environment" TEXT NOT NULL DEFAULT 'sandbox',
  "realmId" TEXT, "companyName" TEXT, "accessToken" TEXT, "refreshToken" TEXT,
  "accessExpiresAt" TIMESTAMP(3), "refreshExpiresAt" TIMESTAMP(3),
  "incomeAccountId" TEXT, "depositAccountId" TEXT,
  "autoSync" BOOLEAN NOT NULL DEFAULT true,
  "connectedAt" TIMESTAMP(3), "lastError" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "QuickBooksSetting_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "QuickBooksSync" (
  "id" TEXT NOT NULL, "orderId" TEXT NOT NULL, "orderNumber" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "qbSalesReceiptId" TEXT, "qbDocNumber" TEXT, "qbRefundId" TEXT,
  "attempts" INTEGER NOT NULL DEFAULT 0, "lastError" TEXT, "syncedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "QuickBooksSync_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "QuickBooksSync_orderId_key" ON "QuickBooksSync"("orderId");
CREATE INDEX IF NOT EXISTS "QuickBooksSync_status_idx" ON "QuickBooksSync"("status");
CREATE TABLE IF NOT EXISTS "QuickBooksMap" (
  "id" TEXT NOT NULL, "kind" TEXT NOT NULL, "key" TEXT NOT NULL, "qbId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuickBooksMap_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "QuickBooksMap_kind_key_key" ON "QuickBooksMap"("kind","key");
