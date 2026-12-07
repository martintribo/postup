---
name: verify-postup
description: Drive the PostUp web app the way a person does. Launch the hub, mock-sign-in, exercise a screen, and keep an ARIA snapshot, a screenshot, and the API response. Use when fixing a PostUp bug, proving a screen, or adding a regression under e2e/bugs.
---

# Verify PostUp

Drive the test hub, not the browsing hub Martin uses. Read the feature map in `skills/verify-postup/features/` before touching the app. Each worktree has two hubs. The browsing hub is `PORT` from `.env.local` (15018 on app/foundation) and database `postup`. This skill uses `PORT + 1000` (16018 on app/foundation) and database `postup_test` in the same Postgres. Do not drive another area's port, do not restart the browsing Vite, and do not bind `0.0.0.0`.

The helper is `scripts/verify/drive.mjs`. Run it from the repo root. It loads `.env.local` itself and never prints secret values. `npm run hub:test` is the same server.

## Launch

```bash
node scripts/verify/drive.mjs launch
```

Ready means `GET /api/session` on the test origin returns 200. A missing `.hub/vite-test.pid` is fine when Playwright is already serving that port in the foreground. Launch writes `.hub/verify/owner.json`. It does not read `.hub/vite.pid`.

If the test origin already answers, launch prints `already up` and does not restart Vite, Postgres, or the seed. If nothing is listening, launch runs `bash scripts/hub-test.sh` with `HOST=127.0.0.1`. That script creates database `postup_test` if needed, pushes the schema, seeds unless `FAKE_DATA=0`, and starts Vite on `PORT + 1000` with `OAUTH_MOCK=1`. It refuses a Neon `DATABASE_URL`. It does not start `hub:services` and it does not touch the browsing database.

Mock sign-in is `GET /auth/mock?id=<id>&name=<Name>`. The test process must have mock on. A 302 from that URL is the ready signal. A 404 means the running server was started without it.

## Doctor

```bash
node scripts/verify/drive.mjs doctor
```

Read-only. Run it before the first drive and again after anything surprising. It checks:

- `127.0.0.1:$(PORT+1000)/api/session` is 200. When `.hub/vite-test.pid` is a live process, its cwd is this worktree. A 200 with no pid file still passes
- `git rev-parse --short HEAD`
- database `postup_test` answers, and the seed post `session_id=seed-fake-live` is `live` (Maya Chen, Sketching Corneria II, Bean Theory). The check does not open database `postup`
- `MAPBOX_ACCESS_TOKEN`, `GOOGLE_PLACES_API_KEY`, and `PUBLIC_GOOGLE_MAPS_BROWSER_KEY` are non-empty in `.env.local` (names and present or missing only)
- `/auth/mock` returns 302

Doctor does not kill a pid, even when the pid file is stale. A failure names the failed check. Fix that check, then run doctor again. Do not drive a hub doctor rejected.

## Drive

Geolocation is granted at Bean Theory, `33.9765,-118.4176`, unless `--geo lat,lng` says otherwise. Viewports are `phone` (390×844) and `desktop` (1280×800). The browser profile for one `--run` keeps the cookie and the last URL. A second person needs a second `--run`. Closing the command does not sign the person out.

Prefer `data-testid` and the accessible role. Phone and desktop navigation are both in the DOM; the helper clicks the visible one.

```bash
node scripts/verify/drive.mjs sign-in --run RUN --id verify-reader --name "Vera Reader" --viewport phone
node scripts/verify/drive.mjs goto --run RUN --path "/?mode=live"
node scripts/verify/drive.mjs wait --run RUN --role link --name "Maya Chen"
node scripts/verify/drive.mjs click --run RUN --testid post-submit
node scripts/verify/drive.mjs fill --run RUN --selector "input[name=activity]" --value "Sketching the walkthrough"
node scripts/verify/drive.mjs snapshot --run RUN --name home.aria.txt
node scripts/verify/drive.mjs screenshot --run RUN --name home.png
node scripts/verify/drive.mjs api --run RUN --path /api/home --name home.json
```

`--viewport desktop` is the same commands on the wide layout. The feature files list the exact sequence for each journey. A path the map lists is not verified by a different path.

## Evidence

Proof is the action and the resulting state. For a screen, save all three under `.hub/verify/evidence/<run>/`:

- an ARIA snapshot (`snapshot`)
- a screenshot with the PostUp chrome visible (`screenshot`)
- the API response the screen reads, plus a sibling `<file>.status` (`api`)

A saved status line is not enough. Read the body. A mutation is proven by a second view: reopen the screen, or `GET` the row back. Do not call a test-only endpoint. Mock sign-in is the hub's real dev sign-in, not a bypass. Map and places keys stay in `.env.local`; this skill does not stub them.

`.hub/` is gitignored. Leave the evidence directory in place when you report the result.

## Cleanup

```bash
node scripts/verify/drive.mjs cleanup --run RUN
```

Cleanup restores the seed by running `scripts/seed-fake.mjs` against database `postup_test` only. It deletes `.hub/verify/sessions/<run>/` (the browser profile). It does not delete `.hub/verify/evidence/`. It sends `SIGTERM` only to a test Vite pid that this skill's launch started, whose cwd is still this worktree, and which is not the browsing pid in `.hub/vite.pid`. It does not stop Postgres, and it does not kill a hub that was already running. It does not reseed the browsing database.

Run cleanup after a failed attempt too, so a broken profile does not linger. Then confirm the evidence files are still on disk.

## Bug fixes

1. Reproduce the bug with this skill, on the feature file for that screen, before changing product code.
2. Add the failing test at `e2e/bugs/<name>.test.ts` and commit it before the fix.
3. Fix the cause. Run that test again. Paste the failing output and the passing output in the result.

The first entry is `e2e/bugs/own-postup-on-home.test.ts`, owned by area-home (`df5dda22`). A signed-in person posts up through the screen (`where-field`, `input[name=activity]`, `post-submit`), opens `/?mode=live`, and must see `data-testid="live-bar"` with that activity, a `.pu-live-pin` on the map, and `GET /api/home` with `myLive` set and that post in `pins`. Phone and desktop. Do not end every live row to make the test quiet. Do not rename the file.

## Hosted driver (neon-http)

Vercel runs `drizzle-orm/neon-http`. Local, the hub and plain Playwright run `postgres-js`. The two drivers differ: raw `db.execute` returns an array on postgres-js and `{ rows }` on neon-http, which took staging down in handback 007. Use `query()` from `$lib/server/db/rows` for raw SQL. ESLint refuses a direct `db.execute`.

Before a change that touches queries ships, run the suite on the hosted driver too:

```bash
npm run test:e2e:neon
```

That starts `scripts/verify/neon-http-proxy.sh`: Neon's own HTTP proxy in local mode (docker, the hub's compose network, `127.0.0.1:<PG port - 1000>` only), in front of this hub's Postgres. It runs Playwright with `E2E_DB_DRIVER=neon-http`, so the test server sets `DB_DRIVER=neon-http` and `NEON_FETCH_ENDPOINT`. It fails when no query went through the proxy. It then runs `src/lib/server/db/driver-parity.spec.ts`, which reads every table and the raw SQL shapes through both drivers and requires the same results. Stop any test server on `PORT + 1000` first, because Playwright reuses a running one on whatever driver it has. The local proxy authenticates every query. The script re-hashes this hub's throwaway local `postup` password with 1 SCRAM iteration, which cuts that to about 40 ms a query (the full suite takes about 3.5 minutes instead of 13). Neon mode still allows slightly longer test timeouts. That is the proxy, not the app.

## Keeping the map honest

When a screen changes, update the matching file under `skills/verify-postup/features/` in the same change. The upkeep loop is pstack's maintain-verification-skill (`~/.agenthub/library/pstack-ref/skills/maintain-verification-skill/SKILL.md`). Do not install the pstack plugin into this repo. A behavior the map describes and the app no longer does is either a doc fix in this directory or a product bug with a regression under `e2e/bugs/`. Do not paper over a product bug by deleting the check.
