-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "deliveryDate" TEXT,
ADD COLUMN     "deliveryMethodName" TEXT,
ADD COLUMN     "deliverySlotId" TEXT,
ADD COLUMN     "deliverySlotLabel" TEXT;

-- CreateTable
CREATE TABLE "DeliveryPincode" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "area" TEXT,
    "city" TEXT,
    "extraCharge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryPincode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryMethod" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "charge" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "cutoffTime" TEXT,
    "leadMinutes" INTEGER NOT NULL DEFAULT 0,
    "minDays" INTEGER NOT NULL DEFAULT 0,
    "maxDays" INTEGER NOT NULL DEFAULT 30,
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryMethod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliverySlot" (
    "id" TEXT NOT NULL,
    "methodId" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "maxOrders" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DeliverySlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryLimit" (
    "id" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "slotId" TEXT,
    "maxOrders" INTEGER NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeliveryLimit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PincodeRequest" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "pincode" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PincodeRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryPincode_code_key" ON "DeliveryPincode"("code");

-- CreateIndex
CREATE INDEX "DeliveryPincode_isActive_idx" ON "DeliveryPincode"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "DeliveryMethod_code_key" ON "DeliveryMethod"("code");

-- CreateIndex
CREATE UNIQUE INDEX "DeliverySlot_methodId_startTime_endTime_key" ON "DeliverySlot"("methodId", "startTime", "endTime");

-- CreateIndex
CREATE INDEX "DeliveryLimit_date_idx" ON "DeliveryLimit"("date");

-- CreateIndex
CREATE INDEX "PincodeRequest_pincode_idx" ON "PincodeRequest"("pincode");

-- CreateIndex
CREATE UNIQUE INDEX "PincodeRequest_email_pincode_key" ON "PincodeRequest"("email", "pincode");

-- CreateIndex
CREATE INDEX "Order_deliveryDate_deliverySlotId_idx" ON "Order"("deliveryDate", "deliverySlotId");

-- AddForeignKey
ALTER TABLE "DeliverySlot" ADD CONSTRAINT "DeliverySlot_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "DeliveryMethod"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryLimit" ADD CONSTRAINT "DeliveryLimit_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "DeliverySlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

