-- The MiniGridRun table predates the migration history in some databases, so guard both ends.
ALTER TABLE IF EXISTS "MiniGridRun" ADD COLUMN IF NOT EXISTS "lengthConstraints" JSONB;
