-- AlterTable
ALTER TABLE "Address" ADD COLUMN     "isRecipient" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "giftMessage" TEXT,
ADD COLUMN     "hideSender" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "orderFor" TEXT NOT NULL DEFAULT 'SELF',
ADD COLUMN     "senderEmail" TEXT,
ADD COLUMN     "senderName" TEXT,
ADD COLUMN     "senderPhone" TEXT;

