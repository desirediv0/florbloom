ALTER TABLE "NotificationSetting" ALTER COLUMN "authMethods" SET DEFAULT 'EMAIL';
UPDATE "NotificationSetting" SET "authMethods" = 'EMAIL' WHERE "authMethods" = 'BOTH' AND NOT COALESCE((events->'AUTH_OTP'->>'sms')::boolean, false);
