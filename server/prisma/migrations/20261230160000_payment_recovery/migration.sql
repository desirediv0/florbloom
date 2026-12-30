-- When to ask Razorpay again about a payment that has no order yet
ALTER TABLE "PaytmTransaction" ADD COLUMN "checks" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "nextCheckAt" TIMESTAMP(3);
ALTER TABLE "Subscription" ADD COLUMN "checks" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "nextCheckAt" TIMESTAMP(3);

CREATE INDEX "PaytmTransaction_nextCheckAt_idx" ON "PaytmTransaction"("nextCheckAt");
CREATE INDEX "Subscription_nextCheckAt_idx" ON "Subscription"("nextCheckAt");

-- Subscriptions waiting for their payment now keep being checked
UPDATE "Subscription" SET "nextCheckAt" = CURRENT_TIMESTAMP WHERE "status" = 'PENDING';
