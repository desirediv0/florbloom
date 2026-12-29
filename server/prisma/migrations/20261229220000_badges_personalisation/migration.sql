-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "personalisation" JSONB;

-- AlterTable
ALTER TABLE "Product" ADD COLUMN     "personalisation" JSONB;

-- CreateTable
CREATE TABLE "Badge" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "bgColor" TEXT NOT NULL,
    "textColor" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Badge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductBadge" (
    "productId" TEXT NOT NULL,
    "badgeId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductBadge_pkey" PRIMARY KEY ("productId","badgeId")
);

-- CreateIndex
CREATE INDEX "ProductBadge_badgeId_idx" ON "ProductBadge"("badgeId");

-- AddForeignKey
ALTER TABLE "ProductBadge" ADD CONSTRAINT "ProductBadge_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductBadge" ADD CONSTRAINT "ProductBadge_badgeId_fkey" FOREIGN KEY ("badgeId") REFERENCES "Badge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

