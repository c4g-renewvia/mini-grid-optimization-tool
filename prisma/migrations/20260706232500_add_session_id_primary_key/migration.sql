-- Add Auth.js-required primary key on Session.
ALTER TABLE "Session" ADD COLUMN "id" TEXT;

-- Backfill existing rows using the already-unique session token.
UPDATE "Session"
SET "id" = "sessionToken"
WHERE "id" IS NULL;

ALTER TABLE "Session" ALTER COLUMN "id" SET NOT NULL;

ALTER TABLE "Session"
ADD CONSTRAINT "Session_pkey" PRIMARY KEY ("id");
