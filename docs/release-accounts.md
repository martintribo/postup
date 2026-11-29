# Accounts before postup.now

Local review of `app/foundation`. Nothing here touches Vercel, the production database, or `main`. Martin merges.

## Sign-in

| Path | Env | Missing env | Production | Preview |
| --- | --- | --- | --- | --- |
| Google web `GET /auth/google` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Redirect is `OAUTH_REDIRECT_ORIGIN` or the request origin, plus `/auth/google/callback`. | 404. No session. | Same code. Cookies are `Secure` on https. | Same. |
| Apple web `GET /auth/apple` | `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (PEM, `\n` escapes ok). | 404. | State cookie is `SameSite=None; Secure` because Apple `form_post`s cross-site. | Same. |
| Native `POST /api/auth/native` | Google audiences: `GOOGLE_CLIENT_ID`, `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`. Apple: `APPLE_BUNDLE_ID`, `APPLE_CLIENT_ID`. | 401 `not configured` when that provider has no audience. Other failures are `Sign-in failed`. | Same. Response stays `{ ok, expiresAt }`. | Same. |
| Password `POST /api/auth/password` | Database only. | 404 when the flag is off. | Off unless `PUBLIC_FF_PASSWORD` is exactly `1`. `VERCEL_ENV=production` does not treat an unset flag as on. | On when the flag is unset, so a preview matches a hub unless Martin sets `PUBLIC_FF_PASSWORD=0`. |
| Mock `GET /auth/mock` | `OAUTH_MOCK=1` and neither `VERCEL` nor `VERCEL_ENV` set. | 404. | Impossible, even if `OAUTH_MOCK=1` is copied. | Impossible. Same for `vercel dev`. |
| Logout `POST /api/auth/signout` | Session cookie. | Clears the cookie. | Deletes the session row, then the cookie with `Secure` on https. | Same. |

OAuth does not merge two accounts that share an email. Apple relay addresses make that a takeover risk.

Password login uses one error for an unknown name, a missing hash, a deleted account, and a bad password, and it runs a dummy Argon2 verify on the miss. Register still answers "Username is already taken". That is the signup message Martin already has. Email is not a login id.

## Sessions and cookies

`auth-session` is httpOnly, `SameSite=Lax`, `Secure` when the origin is https. The token is 18 random bytes. The database stores its SHA-256. Lifetime is 30 days. Inside the last 15 days the same token's expiry slides forward 30 days. It is not rotated.

Logout deletes that row. Delete account deletes every session row, the OAuth links, and the password hash, then tombstones the user. A deleted user fails the next session check. Block inserts a block row and does not end the other person's session.

The anonymous cookie is separate, httpOnly, one year. The Capacitor bundled shell sets `CapacitorCookies` and `CapacitorHttp` so the httpOnly cookie from `POST /api/auth/native` is stored. Remote mode loads postup.now in the webview and uses that origin's cookies. There is no user-API bearer token.

## Abuse controls

Postgres table `rate_bucket` is the shared limiter (`src/lib/server/rate-limit.ts`). It is a fixed window, so it works across Vercel isolates. A store error fails closed.

Password is 20 attempts per 10 minutes per IP and 10 per username. Native and OAuth starts are limited per IP. Agent-token minting is 10 per hour per SSO user. Details and the other buckets are in `docs/release-cost.md`.

Passwords are Argon2id, memory 19456 KiB, time 2, parallelism 1, 32-byte output. Minimum length stays 6.

Agent tokens are bearer tokens for `/api/agent/*` only, scopes `projects` or `status`, stored as a hash, revoked by setting `revoked_at`. Default life is 1 hour. `AGENT_TOKEN_MAX_DAYS` can lengthen a demo hub. Any process with `VERCEL` or `VERCEL_ENV` set ignores that variable, so production cannot mint a multi-day token. Leave the variable unset in prod anyway.

`isAdmin` is an exact match on `ADMIN_USERNAMES`. Empty means nobody. On any Vercel runtime the name `adminmock` is removed, so the hub default `martin,adminmock` cannot grant the fixture. A real `martin` account would still match. Set the production list to the real usernames only.

`OAUTH_MOCK`, `ADMIN_USERNAMES=martin,adminmock`, and `FAKE_DATA` come from the hub scripts. They are not in the client bundle. `scripts/seed-fake.mjs` refuses a Neon URL. The code guards above are what stop a copied env.

Uploads stay PNG, JPEG, WebP, GIF, or AVIF, at most 8 MB, and 20 a day per SSO account. A hosted runtime (any `VERCEL` or `VERCEL_ENV`) does not write the file. The API returns 503 "Photo uploads aren't available yet" until object storage is configured. Hubs still save under `static/uploads`.

Posting, chat, project create and update, place create, image and cover uploads, and agent-token minting require a Google, Apple, or hub-mock account. A password-only session cannot do those.

## Migration

area-post owns the migration from `main` `684fb0d`, the rehearsal, and `docs/release-migrations.md`. This branch only adds the limiter table to `schema.ts`. It is additive:

```sql
CREATE TABLE rate_bucket (
  key text PRIMARY KEY,
  count integer NOT NULL,
  window_start timestamptz NOT NULL
);
```

Rollback is `DROP TABLE rate_bucket`. Nothing else references it. Hubs keep using `db:push`. Do not run `drizzle/0001_drop_place_photo_archive.sql` against production as if it were the whole diff. That file only drops place photo columns, and those columns are not on `main`.

Create `rate_bucket` before the app that reads it is serving traffic. If the table is missing, limited routes fail closed, including password login on a hub.

## Staging, then merge day

Staging is `https://staging.postup.now`, a Vercel preview of `app/foundation` on the Neon branch `staging` (a copy of production). `PUBLIC_FF_PASSWORD=0` and `ADMIN_USERNAMES=martintribo` are set. Apple is unset until there is a paid Apple developer account. Google is the only sign-in.

The Vercel build is `vite build`. It does not run migrations. Production will not migrate itself on deploy.

`npm run db:migrate` is `drizzle-kit migrate`. It applies only the SQL files already in `drizzle/` on the commit you check out. It reads `DATABASE_URL` from the environment. Martin runs it on his own machine. Agents do not get the Neon URL.

```bash
cd <checkout of the commit that contains the migration files>
DATABASE_URL='<Neon staging branch URL>' npm run db:migrate
```

Use the staging URL only. Do not point that command at production. Do not run `npm run db:push` against Neon.

The upgrade from a production-shaped database is `drizzle/0002_main_to_foundation.sql`, then the photo-column file `drizzle/0001_drop_place_photo_archive.sql`. `docs/release-migrations.md` lists the order, what the SQL keeps, and the rollback. Follow the Steps section there: snapshot the staging database, run the column check, then the per-table check. The full schema dump in that doc is one read-only query. It is optional before the command and needed when the preflight raises. The migration's first statement raises and rolls back when the shape is one it cannot handle. Run the command against the staging URL. The preview that is already built starts working after that command succeeds. Pushing another app commit does not apply the SQL.

Until that SQL is applied, a preview of this branch against the staging copy of production returns 500 on home and on most reads. Session validation selects `display_name`, `avatar_url`, and `deleted_at`. The feed selects `post.status` and `ends_at`. Those columns are not on production. Missing `rate_bucket` or `paid_cache` fails closed (429, or a skipped upstream call). A missing column on `user` or `post` does not.

Set on that preview, and later on production:

- `DATABASE_URL` for that environment's database only
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID` when native sign-in is tested
- `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_BUNDLE_ID` when Apple sign-in is available. Leave them unset until then. The Apple button stays hidden, and `/auth/apple` returns 404.
- `OAUTH_REDIRECT_ORIGIN=https://<preview-host>`
- Google redirect `https://<preview-host>/auth/google/callback`
- Apple return URL `https://<preview-host>/auth/apple/callback` (form post)
- `ADMIN_USERNAMES` set to real usernames, without `adminmock`
- `PUBLIC_FF_PASSWORD=0` so the preview matches production
- Map and Places keys from the console checklist in `docs/release-cost.md`

Do not set `OAUTH_MOCK`, `FAKE_DATA`, `AGENT_TOKEN_MAX_DAYS`, or `OPENROUTER_API_KEY`.

Merge day, after Martin has signed in with Google on that preview (and Apple, once those variables exist): he merges `app/foundation` into `main`. Vercel then deploys production. Production `DATABASE_URL` stays the production branch. The same migration has already been applied there, by the same command with the production URL, and only after the staging run looked right. This agent does not push `main` and does not run that command.

## Martin's decisions

- Production password stays off unless he sets `PUBLIC_FF_PASSWORD=1`.
- No mock sign-in on any Vercel environment, including a private preview.
- `ADMIN_USERNAMES` for production.
- Object storage before spot photos and covers work on postup.now.
- The go-ahead to merge `app/foundation` into `main`.
