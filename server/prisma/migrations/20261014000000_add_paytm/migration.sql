ALTER TYPE "PaymentGatewayType" ADD VALUE IF NOT EXISTS 'PAYTM';
ALTER TYPE "OrderPaymentMethod" ADD VALUE IF NOT EXISTS 'PAYTM';
ALTER TABLE "PaymentSettings" ADD COLUMN IF NOT EXISTS "paytmEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PaymentGatewaySetting" ADD COLUMN IF NOT EXISTS "paytmMerchantId" TEXT;
ALTER TABLE "PaymentGatewaySetting" ADD COLUMN IF NOT EXISTS "paytmMerchantKey" TEXT;
ALTER TABLE "PaymentGatewaySetting" ADD COLUMN IF NOT EXISTS "paytmWebsite" TEXT;
CREATE TABLE IF NOT EXISTS "PaytmTransaction" (
  "id" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'INITIATED',
  "txnId" TEXT,
  "mode" TEXT NOT NULL DEFAULT 'TEST',
  "paymentOwnerId" TEXT,
  "context" JSONB,
  "gatewayResponse" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaytmTransaction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PaytmTransaction_orderId_key" ON "PaytmTransaction"("orderId");
CREATE UNIQUE INDEX IF NOT EXISTS "PaytmTransaction_txnId_key" ON "PaytmTransaction"("txnId");
CREATE INDEX IF NOT EXISTS "PaytmTransaction_userId_idx" ON "PaytmTransaction"("userId");
