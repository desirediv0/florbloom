-- AlterTable
ALTER TABLE "Coupon" ADD COLUMN     "emails" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "NotificationSetting" ADD COLUMN     "reviewDelayDays" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "reviewMessage" TEXT,
ADD COLUMN     "reviewSubject" TEXT,
ADD COLUMN     "reviewTiming" TEXT NOT NULL DEFAULT 'DELIVERED';

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "reviewRequestDueAt" TIMESTAMP(3);

