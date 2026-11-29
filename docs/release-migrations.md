# Release migrations

This is the SQL that takes a database shaped like `main` at `684fb0d` to the `app/foundation` schema. Staging (`https://staging.postup.now`, Neon branch `staging`) is a copy of production and is still on that old shape. The Vercel build does not run SQL.

`npm run db:migrate` is `drizzle-kit migrate`. It applies the files in `drizzle/` in journal order and reads `DATABASE_URL`. Martin runs it on his machine. Agents do not get the Neon URL.

## Files, in order

1. `drizzle/0002_main_to_foundation.sql` adds every new column and table. It keeps existing rows.
2. `drizzle/0001_drop_place_photo_archive.sql` drops `photo_ref`, `photo_archived_at`, `photo_archive_key`, and `photo_etag` only when that column exists and every value is null. A non-null value stays. It does not delete rows.

`0002` does all of the following:

- Drops `NOT NULL` on `user.password_hash`. The column and every existing hash stay. An SSO account can have a null hash. Production password signup stays off.
- Adds `user.display_name`, `avatar_url`, `email`, `bio`, `notify_prefs`, `deleted_at`, and `created_at`.
- Adds `post.goals`, `place_id`, `user_id`, `project_id`, `ends_at`, `join_mode` (default `open`), `capacity`, `status` (default `live`), `photo_url`, and `note`.
- Fills `post.ends_at` from `start_time` plus `hours`. `hours` and `start_time` stay.
- Adds `project.hidden` (default false) and `project.user_id`.
- Creates `oauth_account`, `place`, `place_review`, `place_tag`, `agent_token`, `project_status`, `project_change`, `join_request`, `notification`, `message`, `chat_read`, `report`, `block`, `device_token`, `follow`, `rate_bucket`, `paid_cache`, and `paid_spend`.

There is no data backfill besides `ends_at`. Old posts have no `user_id` until someone edits them. That matches `main`, where a post stored a display name and not a user id.

## Column check

Run this on the staging database before `db:migrate`. It only reads. Compare the result to `main` at `684fb0d`.

```sql
SELECT table_name, column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('user', 'session', 'post', 'project')
ORDER BY table_name, ordinal_position;
```

Expected result, 30 rows. `password_hash` is `NO`. A database created from that schema returns them in this order:

```text
post	id	integer	NO
post	name	text	NO
post	activity	text	NO
post	location	text	NO
post	latitude	real	NO
post	longitude	real	NO
post	hours	integer	NO
post	neighborhood	text	YES
post	locality	text	YES
post	district	text	YES
post	session_id	text	YES
post	created_at	timestamp with time zone	NO
post	start_time	timestamp with time zone	NO
project	id	integer	NO
project	name	text	NO
project	type	text	NO
project	short_description	text	NO
project	description	text	NO
project	active	boolean	NO
project	session_id	text	YES
project	created_at	timestamp with time zone	NO
project	updated_at	timestamp with time zone	NO
project	last_post_up_at	timestamp with time zone	YES
session	id	text	NO
session	user_id	text	NO
session	expires_at	timestamp with time zone	NO
user	id	text	NO
user	age	integer	YES
user	username	text	NO
user	password_hash	text	NO
```

Two results are safe to continue from. Any other difference: stop and send the output back.

- Clean `main`: these 30 rows, and the table query below returns nothing.
- The staging shape already seen: these 30 rows plus `post.place_id` (`integer`, `YES`), `post.goals` (`text`, `YES`), and `project.user_id` (`text`, `YES`). `place` exists. `rate_bucket`, `paid_cache`, and `paid_spend` do not. Continue at Drift check 2. Those three columns are the app's own columns; their history is below.

The migrate command creates `rate_bucket`, `paid_cache`, and `paid_spend`. Stop when this returns any of those three names:

```sql
SELECT c.relname
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN ('rate_bucket', 'paid_cache', 'paid_spend')
ORDER BY 1;
```

## Where the extra columns come from

`main` at `684fb0d` has no `place` table and none of the three extra columns. They were introduced on other branches and match the columns the app uses now. Keep them. There is nothing to rename.

- `post.place_id` is the cafe for that post, a nullable integer FK to `place.id`. First added in `bc6de08` (2026-03-11, "Add places system"). The same column is on `feature/places-photos` `979747c`, `feature/places-uikit` `e1ad455`, and the `postup-m*` worktrees that include cafes.
- `post.goals` is optional text on the post. First added in `57d8bf8` (2026-05-11, "cafe picker"). Same column on the photos and uikit schemas.
- `project.user_id` is the project owner, a nullable text FK to `user.id`. It is on that May 2026 schema, and `20292fd` (2026-10-12, `feature/projects-agent`) adds it again on its own base. `postup-projects` at `20292fd` has this column and does not define `place`.
- `place` is the cafe table from `bc6de08`. Later commits add hours, phone, website, Google id, and parking. `postup-photos` at `979747c` is the widest copy: those columns plus `photo_ref`, `photo_archived_at`, `photo_archive_key`, and `photo_etag`. Its `user` table is still `main`'s four columns, and it has `post.goals`, `post.place_id`, and `project.user_id`, with no `rate_bucket`. That is the same gap staging showed. `postup-m0` through `postup-m12` and `phase/m3-cafes` carry the same three columns on top of a newer user table, which staging does not have.

`0002` now adds a column or table only when it is missing, and adds the foreign keys when they are missing. A `place_id` or `project.user_id` that does not match a parent row makes that statement fail, and the transaction rolls the upgrade back.

## Drift check 2

Run this on staging after the column check shows the 33-column shape. It only reads. Paste the whole result.

```sql
SELECT c.relname AS table_name
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY 1;
```

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'place'
ORDER BY ordinal_position;
```

```sql
SELECT c.relname AS table_name, con.conname, con.contype, pg_get_constraintdef(con.oid) AS def
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('place', 'post', 'project', 'place_review', 'place_tag')
ORDER BY 1, 2;
```

```sql
SELECT tablename, indexname
FROM pg_indexes
WHERE schemaname = 'public' AND tablename IN ('place', 'post', 'project')
ORDER BY 1, 2;
```

```sql
SELECT
  (SELECT count(*) FROM place) AS place_rows,
  (SELECT count(*) FROM post WHERE place_id IS NOT NULL) AS post_place_id,
  (SELECT count(*) FROM post WHERE goals IS NOT NULL) AS post_goals,
  (SELECT count(*) FROM project WHERE user_id IS NOT NULL) AS project_user_id,
  (SELECT count(*) FROM post p WHERE p.place_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM place x WHERE x.id = p.place_id)) AS orphan_place_id,
  (SELECT count(*) FROM project j WHERE j.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "user" u WHERE u.id = j.user_id)) AS orphan_project_user;
```

```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'place'
  AND column_name IN ('photo_ref', 'photo_archived_at', 'photo_archive_key', 'photo_etag')
ORDER BY 1;
```

```sql
SELECT t.typname, e.enumlabel
FROM pg_type t
JOIN pg_enum e ON e.enumtypid = t.oid
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public'
ORDER BY 1, e.enumsortorder;
```

```sql
SELECT to_regclass('drizzle.__drizzle_migrations') AS journal;
```

If `journal` is not null, also run `SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY id`.

Continue to Steps only when all of these hold. Anything else depends on this output: stop and send it back.

- Public tables are only `user`, `session`, `post`, `project`, `place`, and optionally `place_review` and `place_tag`.
- Every `place` column below has that type and nullability. Extra columns are only the four photo columns, each `text` or `timestamp with time zone`, nullable. A missing column from this list is fine; the migration adds it.

```text
id	integer	NO
name	text	NO
address	text	NO
latitude	real	NO
longitude	real	NO
mapbox_id	text	YES
category	text	YES
open_hours	jsonb	YES
website	text	YES
phone	text	YES
google_place_id	text	YES
parking	text	YES
session_id	text	YES
created_by	text	YES
created_at	timestamp with time zone	NO
updated_at	timestamp with time zone	NO
```

- `orphan_place_id` and `orphan_project_user` are 0. A non-zero count makes the foreign key fail and the transaction rolls back.
- No enum rows, or only `join_mode` (`open`, `ask`), `join_status` (`pending`, `approved`, `declined`, `left`, `removed`), and `post_status` (`live`, `ended`, `cancelled`).
- `journal` is null. A recorded migration can make `db:migrate` skip these files.

`post.place_id`, `post.goals`, and `project.user_id` stay, including when the counts above are 0. Photo columns with a value stay. Photo columns that are entirely null are dropped by `0001`.

## One transaction

`drizzle-kit` 0.31.8 in this repo loads the `postgres` driver (`pg` is not installed) and calls `drizzle-orm` 0.44.7 `PgDialect.migrate`. That creates the empty `drizzle.__drizzle_migrations` table first, then runs every pending statement from both files inside one `postgres` transaction (`client.begin`). A SQL error rolls the statement work back, including the journal insert, and leaves `user`, `session`, `post`, and `project` as they were. Retry the same command after a SQL error. If the process dies and it is unclear whether the session ended, reset the Neon staging branch from the snapshot in Steps and run the check again. The snapshot restore is the recovery. Do not point a reset at production.

## Steps

1. Snapshot or branch the staging database. That snapshot is the rollback.
2. Run the column check. The clean 30-row result goes straight to the migrate command. The 33-column staging shape goes through Drift check 2, and continues only when that section's checks all hold.
3. Check out the `app/foundation` commit that contains these files. Run this with the staging URL only. Do not run `npm run db:push` against Neon.

```bash
DATABASE_URL='<Neon staging branch URL>' npm run db:migrate
```

4. Open `https://staging.postup.now` and test Google sign-in. Home should load. An existing project and post should still be there. Google sign-in should create a session. Session validation reads `display_name`, `avatar_url`, and `deleted_at`. The feed reads `post.status` and `ends_at`.

Production stays on the current schema until staging looks right. The same command with the production URL, and any merge of `app/foundation` into `main`, wait for Martin's go-ahead. Vercel deploys `main` and does not run this SQL.

## Rollback

Restore the Neon branch from the snapshot in Steps. That puts staging back on the four tables (`user`, `session`, `post`, `project`) with the rows it had before the command. Do not point the restore at production.

An in-place down script was rehearsed on a local copy of the migrated database (`postup_rollback` on `127.0.0.1:25027`). It dropped the new tables and columns, set `password_hash` back to `NOT NULL`, and left the original two users, two posts, and two projects. Use that only on a local database. On Neon, restore the snapshot.

```sql
ALTER TABLE post
  DROP COLUMN IF EXISTS goals,
  DROP COLUMN IF EXISTS place_id,
  DROP COLUMN IF EXISTS user_id,
  DROP COLUMN IF EXISTS project_id,
  DROP COLUMN IF EXISTS ends_at,
  DROP COLUMN IF EXISTS join_mode,
  DROP COLUMN IF EXISTS capacity,
  DROP COLUMN IF EXISTS status,
  DROP COLUMN IF EXISTS photo_url,
  DROP COLUMN IF EXISTS note;
ALTER TABLE project
  DROP COLUMN IF EXISTS hidden,
  DROP COLUMN IF EXISTS user_id;
ALTER TABLE "user"
  DROP COLUMN IF EXISTS display_name,
  DROP COLUMN IF EXISTS avatar_url,
  DROP COLUMN IF EXISTS email,
  DROP COLUMN IF EXISTS bio,
  DROP COLUMN IF EXISTS notify_prefs,
  DROP COLUMN IF EXISTS deleted_at,
  DROP COLUMN IF EXISTS created_at;
DROP TABLE IF EXISTS
  follow, rate_bucket, device_token, block, report,
  chat_read, message, notification, join_request,
  project_status, project_change, place_tag, place_review,
  paid_spend, paid_cache, oauth_account, agent_token, place
CASCADE;
DROP TYPE IF EXISTS join_mode;
DROP TYPE IF EXISTS post_status;
DROP TYPE IF EXISTS join_status;
ALTER TABLE "user" ALTER COLUMN password_hash SET NOT NULL;
```

`SET NOT NULL` fails if any row has a null password. Staging before the migration had none.

## Local proof

On `127.0.0.1:25027`, database `postup`, which had `main`'s four tables and a small seed: `npm run db:migrate` kept Maya and Sam, both posts, and both projects. Password hashes were unchanged. `ends_at` was filled. `rate_bucket`, `paid_cache`, and `paid_spend` exist. The same two files then migrated an empty `postup_test` that had been created from that pre-migration schema. Playwright against that database: 47 passed (`FLOW_REPLAY=1`, feature flags on), including sign-in, a live postup, and the post-host flow. Nothing here was run against Neon.
