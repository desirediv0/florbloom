CREATE TABLE IF NOT EXISTS "SeoPage" (
  "id" TEXT NOT NULL, "title" TEXT NOT NULL, "slug" TEXT NOT NULL, "categoryId" TEXT,
  "description" TEXT, "additionalContent" TEXT, "faqs" JSONB NOT NULL DEFAULT '[]',
  "metaTitle" TEXT, "metaDescription" TEXT, "keywords" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SeoPage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "SeoPage_slug_key" ON "SeoPage"("slug");
CREATE INDEX IF NOT EXISTS "SeoPage_categoryId_idx" ON "SeoPage"("categoryId");
DO $$ BEGIN
  ALTER TABLE "SeoPage" ADD CONSTRAINT "SeoPage_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
