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
- Creates `oauth_account`, `place`, `place_review`, `place_tag`, `agent_token`, `project_status`, `project_change`, `join_request`, `notification`, `message`, `chat_read`, `report`, `block`, `device_token`, `follow`, `rate_bucket`, `paid_cache`, and `paid_spend` when each table is missing.
- Adds `project_status.pitch` (`varchar(60)`, nullable) when that table already exists without it. Existing status rows stay, and a null pitch is valid.
- Clears `place.google_place_id` (sets it to null) on every row of a group that shares one non-null id, then adds the unique constraint. No row is deleted. It prints `NOTICE: migration: cleared place.google_place_id on N rows that shared an id`. See "Duplicate Google ids" below.
- Raises in its first statement, and rolls the transaction back, when an existing column type disagrees with the app, when `post.place_id` or `project.user_id` points at a missing parent, when a row in a duplicate `google_place_id` group is used by a post, a review or a tag, when a populated `agent_token`, `project_change`, or `project_status` is missing a required column, or when `rate_bucket`, `paid_cache`, or `paid_spend` already exists and is missing a column. A public table that is not one of these is left as it is.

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

These results are safe to continue from. Any other difference in `user`, `session`, `post`, or `project`: stop and send the output back.

- Clean `main`: these 30 rows, and the table query below returns nothing. Go to Steps.
- The 33-column shape: these 30 rows plus `post.place_id` (`integer`, `YES`), `post.goals` (`text`, `YES`), and `project.user_id` (`text`, `YES`). Continue at the per-table check. Those three columns are the app's own columns; their history is below.
- The same 33-column shape plus `agent_token`, `project_change`, and `project_status`. Continue at the per-table check. Those tables come from `feature/projects-agent` `20292fd`. That `project_status` has no `pitch`; the migration adds the nullable column.

`rate_bucket`, `paid_cache`, and `paid_spend` are created when they are missing. A matching shape that is already present is safe. Stop when this returns a name and the full schema dump for that table disagrees with the columns in `0002`:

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
- `place` is the cafe table from `bc6de08`. Later commits add hours, phone, website, Google id, and parking. `postup-photos` at `979747c` is the widest copy: those columns plus `photo_ref`, `photo_archived_at`, `photo_archive_key`, and `photo_etag`. Its `user` table is still `main`'s four columns, and it has `post.goals`, `post.place_id`, and `project.user_id`, with no `rate_bucket`. That is the same gap the first staging check showed. `postup-m0` through `postup-m12` and `phase/m3-cafes` carry the same three columns on top of a newer user table, which staging does not have.
- `agent_token`, `project_change`, and `project_status` are the app's agent tables. `20292fd`, `d0f4764`, and the tip of `origin/feature/projects-agent` define the same columns the app uses now, except `project_status.pitch`. Staging's second check found these three tables. Their column list had not been read yet. The migration adds `pitch` and leaves every existing row.

`0002` adds a column or table when it is missing, and adds a foreign key when that column has none. The preflight raises before those statements when `post.place_id` or `project.user_id` points at a missing parent, or when a duplicated `google_place_id` is on a place that something uses. The transaction rolls the upgrade back.

## Duplicate Google ids

Staging (handback 005) has 18 `google_place_id` values that are each on 2 `place` rows, 36 rows in all. All were created 2026-03-12 to 2026-03-22. No post points at any of them, and `place_review` and `place_tag` are empty. Production is a copy, so it is expected to match.

- Most pairs are different real cafes that got one id from a bad lookup, for example two Starbucks on Lincoln Blvd (places 14 and 20). Deleting either would lose a real cafe.
- There's no telling which row's id is right, so `0002` clears the id on both rows of every pair, keeps every row, and then adds the unique constraint. Cafe refresh looks the id up again from the name and coordinates, and skips a lookup that would collide.
- If a post, review or tag uses any row in a duplicate group, the preflight raises instead. A person has to decide that case.

Later cleanup, not part of this migration: some pairs are the same cafe stored twice. These are 958/959 ZuTaza (Ensenada), 978/980 Della Fattoria (Petaluma), 962/963 Café La Maria (Ensenada), 35/36 Azucanela (Hawthorne), and probably 5/8 Lion's Den (LMU) and 858/862 Costa Coffee Southwark. They aren't visible, because only cafes with a postup are shown (M1055). Merge or delete them in a separate, reviewed change.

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

Drift check 2 already ran on staging. The table list included `agent_token`, `project_change`, and `project_status` in addition to `user`, `session`, `post`, `project`, `place`, `place_review`, and `place_tag`. The other checks in that handback passed: `place` has the columns below plus `photo_ref` (`text`, nullable), both orphan counts are 0, there are no enums, and `journal` is null. Row counts were user 16, post 12, project 9, place 1059. Four projects have `user_id` set. `post.place_id` and `post.goals` are empty.

## Per-table check

Each table passes or fails on its own. A public table that is not named here stays in the database and does not fail the run. Continue to Steps when every row below passes. The migration's first statement raises for the fail cases, and the transaction rolls back.

| Table | Pass | Fail |
| --- | --- | --- |
| `user`, `session`, `post`, `project` | Missing, or each present column has the type in the preflight list. Missing columns are added. | A present column has a different type. `post.place_id` or `project.user_id` points at a missing parent. |
| `place` | Missing, or each present column in the list below matches. Extra photo columns may remain. Rows that share a `google_place_id` pass when nothing uses them; their ids are cleared. | A listed column has a different type. A post, review or tag uses a row whose `google_place_id` another row also has. |
| `place_review`, `place_tag` | Missing, or each present column matches the app type. | A present column has a different type. |
| `agent_token` | Missing, or the `20292fd` columns are present with the app types (`id`, `user_id`, `agent_session_id`, `scope`, `expires_at`, `revoked_at`, `created_at`). | The table has rows and is missing `user_id`, `agent_session_id`, `expires_at`, or `created_at`. A present column has a different type. |
| `project_change` | Missing, or the `20292fd` columns match. | The table has rows and is missing `user_id`, `agent_session_id`, `action`, `payload`, or `created_at`. A present column has a different type. |
| `project_status` | Missing, or the `20292fd` columns match. `pitch` may be absent; the migration adds `varchar(60)`, nullable. | The table has rows and is missing `project_id`, `body`, `occurred_at`, or `created_at`. A present column, including `pitch`, has a different type. |
| `rate_bucket`, `paid_cache`, `paid_spend` | Missing, or every column from `0002` is present with that type. | The table exists and a required column is missing or has a different type. |
| anything else | Left untouched. | |

`place` columns the app expects:

- Every `place` column below has that type and nullability when the column is present. Extra columns are the photo columns, each `text` or `timestamp with time zone`, nullable. A missing column from this list is added by the migration.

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

Also required before Steps:

- `orphan_place_id` and `orphan_project_user` are 0.
- No enum rows, or only `join_mode` (`open`, `ask`), `join_status` (`pending`, `approved`, `declined`, `left`, `removed`), and `post_status` (`live`, `ended`, `cancelled`).
- `journal` is null. A recorded migration can make `db:migrate` skip these files.

`post.place_id`, `post.goals`, and `project.user_id` stay, including when the counts above are 0. Photo columns with a value stay. Photo columns that are entirely null are dropped by `0001`. `project_status` rows stay, with `pitch` null until a later write.

## Full schema dump

This is one read-only query. Paste it into the Neon SQL editor as it is. It returns one grid with every public table's columns, constraints, indexes, row counts, the enums, and whether the drizzle journal exists. Export or copy the whole grid into a file. On staging it is about 100 rows before the migration.

It is not a gate. The preflight in `0002` checks the cases that would break the app or lose data, and it rolls everything back when one is hit. Run the dump before the migration as a record of the exact shape that was migrated. Run it again whenever the preflight raises, and send both the error and the grid back.

```sql
SELECT section, table_name, item, detail
FROM (
  SELECT 1 AS ord, 'column' AS section, c.table_name::text AS table_name,
    lpad(c.ordinal_position::text, 3, '0') || ' ' || c.column_name AS item,
    c.data_type || ' (' || c.udt_name || ') ' ||
      CASE WHEN c.is_nullable = 'YES' THEN 'null' ELSE 'not null' END ||
      COALESCE(' default ' || c.column_default, '') AS detail
  FROM information_schema.columns c
  WHERE c.table_schema = 'public'
  UNION ALL
  SELECT 2, 'constraint', t.relname::text, con.conname::text, pg_get_constraintdef(con.oid)
  FROM pg_constraint con
  JOIN pg_class t ON t.oid = con.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
  UNION ALL
  SELECT 3, 'index', i.tablename::text, i.indexname::text, i.indexdef
  FROM pg_indexes i
  WHERE i.schemaname = 'public'
  UNION ALL
  SELECT 4, 'rows', t.relname::text, 'count',
    (xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %I.%I', n.nspname, t.relname), false, true, '')))[1]::text
  FROM pg_class t
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public' AND t.relkind = 'r'
  UNION ALL
  SELECT 5, 'enum', t.typname::text, lpad(e.enumsortorder::text, 3, '0'), e.enumlabel::text
  FROM pg_type t
  JOIN pg_enum e ON e.enumtypid = t.oid
  JOIN pg_namespace n ON n.oid = t.typnamespace
  WHERE n.nspname = 'public'
  UNION ALL
  SELECT 6, 'journal', 'drizzle.__drizzle_migrations', 'exists',
    (to_regclass('drizzle.__drizzle_migrations') IS NOT NULL)::text
) d
ORDER BY ord, table_name, item;
```

`section` is `column`, `constraint`, `index`, `rows`, `enum`, or `journal`. Column `detail` is the data type, the `udt_name` in brackets, the nullability, and the default. Constraint `detail` is `pg_get_constraintdef`. Index `detail` is `indexdef`.

The preflight does not check a column's nullability or default, or a constraint the migration does not add. Those do not stop the migration, and the dump is where they show up.

## One transaction

`drizzle-kit` 0.31.8 in this repo loads the `postgres` driver (`pg` is not installed) and calls `drizzle-orm` 0.44.7 `PgDialect.migrate`. That creates the empty `drizzle.__drizzle_migrations` table first, then runs every pending statement from both files inside one `postgres` transaction (`client.begin`). A SQL error, including a preflight `RAISE`, rolls the statement work back, including the journal insert, and leaves the public tables as they were. A failed run leaves that empty `drizzle.__drizzle_migrations` table behind (0 rows). It holds no app data and is harmless. Because it has no rows, the next run applies both files from the start. Retry the same command after a SQL error. If the process dies and it is unclear whether the session ended, reset the Neon staging branch from the snapshot in Steps and run the check again. The snapshot restore is the recovery. Do not point a reset at production.

## Steps

Staging already passed the column check and Drift check 2, apart from the three agent tables, which `0002` now handles. These steps are for staging only.

1. Make sure the undo branch `staging-before-migrate` still exists and was made from `staging` after the last write. If it is gone, branch `staging` again first. That branch is the rollback.
2. Optional: run the full schema dump above on `staging` and save the grid. Also record this number. Step 4 compares against it.

```sql
SELECT count(*) AS place_google_id_null FROM place WHERE google_place_id IS NULL;
```

3. Check out the `app/foundation` commit that contains these files. The repo uses pnpm, so `npm ci` refuses to run (there is no `package-lock.json`). Install with the lockfile, then migrate with the staging URL only. Do not run `npm run db:push` against Neon.

```bash
pnpm install --frozen-lockfile
DATABASE_URL='<Neon staging branch URL>' npm run db:migrate
```

   If an earlier run stopped in the preflight, `drizzle.__drizzle_migrations` exists and is empty. That's expected. This run applies both files.

   Success ends with `migrations applied successfully!`. On staging, expect `NOTICE: migration: cleared place.google_place_id on 36 rows that shared an id` among the output. Lines that mention `check_for_column_name_collision` or `already exists, skipping` are notices from the `IF NOT EXISTS` statements, not errors.

   If it fails with `migration preflight: ...`, nothing in `public` changed and no journal row was written. Stop, run the full schema dump, and send the error and the grid back. Any other SQL error also rolls back. Send it back the same way. Do not retry with edits to the SQL.

4. Run this read-only check on `staging`:

```sql
SELECT
  (SELECT count(*) FROM drizzle.__drizzle_migrations) AS journal_rows,
  (SELECT count(*) FROM "user") AS users,
  (SELECT count(*) FROM post) AS posts,
  (SELECT count(*) FROM project) AS projects,
  (SELECT count(*) FROM place) AS places,
  (SELECT count(*) FROM project WHERE user_id IS NOT NULL) AS project_owners,
  (SELECT count(*) FROM session) AS sessions,
  (SELECT count(*) FROM agent_token) AS agent_tokens,
  (SELECT count(*) FROM project_change) AS project_changes,
  (SELECT count(*) FROM project_status) AS project_statuses,
  (SELECT count(*) FROM place WHERE google_place_id IS NULL) AS place_google_id_null,
  (SELECT count(*) FROM (SELECT google_place_id FROM place WHERE google_place_id IS NOT NULL
     GROUP BY 1 HAVING count(*) > 1) d) AS shared_google_ids,
  (SELECT count(*) FROM post WHERE ends_at IS NULL) AS posts_without_ends_at,
  (SELECT count(*) FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'project_status' AND column_name = 'pitch') AS pitch_column,
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r'
       AND c.relname IN ('rate_bucket', 'paid_cache', 'paid_spend', 'oauth_account')) AS new_tables;
```

   Expected: `journal_rows` 2, `users` 16, `posts` 12, `projects` 9, `places` 1059, `project_owners` 4, `sessions` 21, `agent_tokens` 11, `project_changes` 22, `project_statuses` 6, `place_google_id_null` = the step 2 number + 36, `shared_google_ids` 0, `posts_without_ends_at` 0, `pitch_column` 1, `new_tables` 4.

   A session or agent token whose account was deleted on staging in the meantime changes those counts. None was before this run.

5. Open `https://staging.postup.now` and test Google sign-in. Home should load. An existing project and post should still be there. Google sign-in should create a session. Session validation reads `display_name`, `avatar_url`, and `deleted_at`. The feed reads `post.status` and `ends_at`.

Production stays on the current schema until staging looks right. The same command with the production URL, and any merge of `app/foundation` into `main`, wait for Martin's go-ahead. Vercel deploys `main` and does not run this SQL.

## Rollback

Restore the Neon branch from the snapshot in Steps (`staging-before-migrate`). That returns staging to the drifted shape the second check recorded: `place` (including `photo_ref`), `place_review`, `place_tag`, `agent_token`, `project_change`, `project_status`, and the rows counted there, along with `user`, `session`, `post`, and `project`. Do not point the restore at production.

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

## Old main during the gap

Production is migrated first and `main` is merged later, minutes to hours afterwards. In between, the deployed `main` (684fb0d) runs on the migrated schema. That is safe, and the merge does not have to be immediate.

- Every column `0002` adds to `user`, `post` and `project` is nullable or has a default (`join_mode` 'open', `status` 'live', `hidden` false). `password_hash` only loses `NOT NULL`, and old main always writes a hash. Old main's queries name only its own columns. `0001` touches only `place`, which old main never reads.
- Proved on a copy of the migrated staging-shape fixture with `scripts/verify/old-main/proof.ts`, which runs 684fb0d's own `schema.ts` and the exact queries from its routes on both drivers, postgres-js and neon-http (production). All passed: the home read (`getActivePosts` and active projects), post create (JS-side `created_at`/`start_time`, `.returning()`) and delete, password register (user and session insert), session validate, renew and delete, and the login read.
- After the merge, the new app reads what old main wrote in the gap. Those posts have `ends_at` and `user_id` null. `/api/home`, `/api/nearby`, `/api/postups/:id` and `/api/projects` returned 200 and included the gap post; the live check is `coalesce(ends_at, start_time + hours)`. A gap post shows its typed name, like every legacy post.

## Local proof

Nothing here was run against Neon. Each database was a scratch database on the worktree hub's local Postgres (`127.0.0.1:25018`), and `drizzle-kit migrate` ran with `DATABASE_URL` set to it.

| Database | Shape before | Migrate | Checked after |
| --- | --- | --- | --- |
| `postup_mig_clean` | `main` `684fb0d`: `user`, `session`, `post`, `project`, 4 users, 2 posts, 5 projects. No `place`. | exit 0, journal 2 rows | Hashes kept, `password_hash` nullable, `ends_at` filled, `rate_bucket`/`paid_cache`/`paid_spend` created, `project_status.pitch` is `varchar`. |
| `postup_mig_drift` | Staging as handback 005 left it. Before migrating, its full schema dump (columns, constraints, indexes and the journal flag, 120 rows) is identical to `005-staging-migrate-3.schema-after-preflight.txt`, including the empty `drizzle.__drizzle_migrations`. Rows: a used cafe with `photo_ref`, a review and a tag; three unused pairs sharing a `google_place_id` (two different cafes per id, and one same-address duplicate); one unique unused cafe; one row in each agent table; 4 project owners. | exit 0, journal 2 rows, the clear-ids NOTICE for 6 rows | All 8 places kept. The 6 shared ids are null. The used cafe and the unique cafe keep their ids. `photo_ref` kept. `pitch` added as `varchar(60)`, null on the old row. No column has two FKs. `google_place_id` unique added. |
| `postup_mig_dup` | Two places with the same `google_place_id`, one of them used by a post, plus a `project_status` row. | exit 1, `migration preflight: place.google_place_id has duplicate values on 1 place rows that a post, review or tag uses` | Both places and ids kept, no unique constraint, no `pitch`, no `rate_bucket`, no `ends_at`, journal 0 rows. |
| `postup_mig_badtype` | `project_status.pitch` is `text`, with a row. | exit 1, `migration preflight: project_status.pitch is text, expected varchar` | Row kept, no `ends_at`, journal 0 rows. |

Playwright ran with `postup_test` created from the migrated clean and drift databases (`TEMPLATE`), seeded with `scripts/seed-fake.mjs`, Vite on `127.0.0.1:16018` with `OAUTH_MOCK=1`, `FLOW_REPLAY=1`, and the feature flags on. Clean: 51 passed. Drift (staging shape with the duplicate pattern): 51 passed. The two rejected databases are not migrated, so there is no app run against them.
