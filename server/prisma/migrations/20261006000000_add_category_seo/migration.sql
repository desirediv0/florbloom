-- SEO fields for category and sub-category pages (meta title / meta description)
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "metaTitle" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "metaDescription" TEXT;
ALTER TABLE "SubCategory" ADD COLUMN IF NOT EXISTS "metaTitle" TEXT;
ALTER TABLE "SubCategory" ADD COLUMN IF NOT EXISTS "metaDescription" TEXT;
