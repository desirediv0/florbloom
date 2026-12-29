-- Secret token Shiprocket must send (x-api-key header) with every tracking update.
ALTER TABLE IF EXISTS "ShiprocketSettings" ADD COLUMN IF NOT EXISTS "webhookSecret" TEXT;
