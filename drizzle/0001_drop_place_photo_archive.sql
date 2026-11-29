-- Photo columns are a leftover from feature/places-photos (979747c).
-- Drop a column only when it exists and every value is null.
-- A non-null value stays. This does not delete rows.
-- It runs after 0002_main_to_foundation, which creates "place" without these columns.
DO $$
DECLARE
	col text;
	n integer;
BEGIN
	IF to_regclass('public.place') IS NULL THEN
		RETURN;
	END IF;
	FOREACH col IN ARRAY ARRAY['photo_ref', 'photo_archived_at', 'photo_archive_key', 'photo_etag']
	LOOP
		IF NOT EXISTS (
			SELECT 1 FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = 'place' AND column_name = col
		) THEN
			CONTINUE;
		END IF;
		EXECUTE format('SELECT count(*) FROM place WHERE %I IS NOT NULL', col) INTO n;
		IF n = 0 THEN
			EXECUTE format('ALTER TABLE place DROP COLUMN IF EXISTS %I', col);
		END IF;
	END LOOP;
END $$;
