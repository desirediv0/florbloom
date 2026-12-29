-- AlterTable
ALTER TABLE "ContactSubmission" ADD COLUMN     "form" TEXT NOT NULL DEFAULT 'contact';


-- Corporate enquiries saved before this column existed
UPDATE "ContactSubmission" SET "form" = 'corporate' WHERE "details" IS NOT NULL AND "subject" LIKE 'Corporate gifts%';
