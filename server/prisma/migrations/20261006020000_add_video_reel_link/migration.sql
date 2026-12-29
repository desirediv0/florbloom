-- Video reels can be an uploaded file (UPLOAD) or a link to a reel / video (LINK)
ALTER TABLE "VideoReel" ADD COLUMN IF NOT EXISTS "sourceType" TEXT NOT NULL DEFAULT 'UPLOAD';
ALTER TABLE "VideoReel" ADD COLUMN IF NOT EXISTS "reelUrl" TEXT;
