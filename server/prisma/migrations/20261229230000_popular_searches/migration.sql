-- CreateTable
CREATE TABLE "PopularSearch" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "PopularSearch_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PopularSearch_text_key" ON "PopularSearch"("text");


-- A first list for a new store. The admin can change it under Products > Popular searches.
INSERT INTO "PopularSearch" ("id", "text", "position") VALUES
  (gen_random_uuid()::text, 'Roses', 0),
  (gen_random_uuid()::text, 'Birthday cakes', 1),
  (gen_random_uuid()::text, 'Anniversary flowers', 2),
  (gen_random_uuid()::text, 'Lilies', 3),
  (gen_random_uuid()::text, 'Indoor plants', 4),
  (gen_random_uuid()::text, 'Chocolate cake', 5);
