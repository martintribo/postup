-- Drop stored Google photo references and personal archive columns.
-- Place photos now come only from Places UI Kit widgets (loaded by google_place_id).
-- Production never had these columns. This is a no-op there, and a release can ship without it.
-- It runs after 0002_main_to_foundation, which creates "place" without these columns.
DO $$
BEGIN
	IF to_regclass('public.place') IS NULL THEN
		RETURN;
	END IF;
	EXECUTE 'ALTER TABLE "place" DROP COLUMN IF EXISTS "photo_ref"';
	EXECUTE 'ALTER TABLE "place" DROP COLUMN IF EXISTS "photo_archived_at"';
	EXECUTE 'ALTER TABLE "place" DROP COLUMN IF EXISTS "photo_archive_key"';
	EXECUTE 'ALTER TABLE "place" DROP COLUMN IF EXISTS "photo_etag"';
END $$;
