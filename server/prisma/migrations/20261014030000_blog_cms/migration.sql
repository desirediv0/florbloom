ALTER TABLE "BlogPost" ADD COLUMN IF NOT EXISTS "coverImageAlt" TEXT;
ALTER TABLE "BlogPost" ADD COLUMN IF NOT EXISTS "publishedAt" TIMESTAMP(3);
ALTER TABLE "BlogPost" ADD COLUMN IF NOT EXISTS "readingTime" INTEGER NOT NULL DEFAULT 1;
UPDATE "BlogPost" SET "publishedAt" = "createdAt" WHERE "isPublished" = true AND "publishedAt" IS NULL;
CREATE INDEX IF NOT EXISTS "BlogPost_isPublished_publishedAt_idx" ON "BlogPost"("isPublished", "publishedAt");
ALTER TABLE "BlogCategory" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "BlogCategory" ADD COLUMN IF NOT EXISTS "metaTitle" TEXT;
ALTER TABLE "BlogCategory" ADD COLUMN IF NOT EXISTS "metaDescription" TEXT;
CREATE TABLE IF NOT EXISTS "BlogTag" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT,
  "metaTitle" TEXT,
  "metaDescription" TEXT,
  CONSTRAINT "BlogTag_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "BlogTag_slug_key" ON "BlogTag"("slug");
CREATE TABLE IF NOT EXISTS "_BlogTagToBlogPost" (
  "A" TEXT NOT NULL,
  "B" TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "_BlogTagToBlogPost_AB_unique" ON "_BlogTagToBlogPost"("A", "B");
CREATE INDEX IF NOT EXISTS "_BlogTagToBlogPost_B_index" ON "_BlogTagToBlogPost"("B");
DO $$ BEGIN
  ALTER TABLE "_BlogTagToBlogPost" ADD CONSTRAINT "_BlogTagToBlogPost_A_fkey" FOREIGN KEY ("A") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "_BlogTagToBlogPost" ADD CONSTRAINT "_BlogTagToBlogPost_B_fkey" FOREIGN KEY ("B") REFERENCES "BlogTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
