# Release migrations

This is the SQL that takes a database shaped like `main` at `684fb0d` to the `app/foundation` schema. Staging (`https://staging.postup.now`, Neon branch `staging`) is a copy of production and is still on that old shape. The Vercel build does not run SQL.

`npm run db:migrate` is `drizzle-kit migrate`. It applies the files in `drizzle/` in journal order and reads `DATABASE_URL`. Martin runs it on his machine. Agents do not get the Neon URL.

## Files, in order

1. `drizzle/0002_main_to_foundation.sql` adds every new column and table. It keeps existing rows.
2. `drizzle/0001_drop_place_photo_archive.sql` drops four unused place photo columns if they exist. Production never had them, so this is a no-op there. A release can ship without this file. It does not delete rows.

`0002` does all of the following:

- Drops `NOT NULL` on `user.password_hash`. The column and every existing hash stay. An SSO account can have a null hash. Production password signup stays off.
- Adds `user.display_name`, `avatar_url`, `email`, `bio`, `notify_prefs`, `deleted_at`, and `created_at`.
- Adds `post.goals`, `place_id`, `user_id`, `project_id`, `ends_at`, `join_mode` (default `open`), `capacity`, `status` (default `live`), `photo_url`, and `note`.
- Fills `post.ends_at` from `start_time` plus `hours`. `hours` and `start_time` stay.
- Adds `project.hidden` (default false) and `project.user_id`.
- Creates `oauth_account`, `place`, `place_review`, `place_tag`, `agent_token`, `project_status`, `project_change`, `join_request`, `notification`, `message`, `chat_read`, `report`, `block`, `device_token`, `follow`, `rate_bucket`, `paid_cache`, and `paid_spend`.

There is no data backfill besides `ends_at`. Old posts have no `user_id` until someone edits them. That matches `main`, where a post stored a display name and not a user id.

## Merge-day order

1. Take a Neon branch or snapshot of staging. This is the rollback.
2. Check out the `app/foundation` commit that contains these files.
3. Run, with the staging URL only:

```bash
DATABASE_URL='<Neon staging branch URL>' npm run db:migrate
```

4. Do not run `npm run db:push` against Neon.
5. Open the preview. Home should load. An existing project and post should still be there. Google sign-in should create a session. `display_name`, `avatar_url`, and `deleted_at` are what session validation reads. The feed reads `post.status` and `ends_at`.
6. When that looks right, run the same command with the production URL. Then merge `app/foundation` into `main`. Vercel deploys `main` and does not migrate.

## Rollback

Restore the Neon branch from the snapshot in step 1. That puts staging back on the four tables (`user`, `session`, `post`, `project`) with the rows it had before the command. Do not point the restore at production.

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
