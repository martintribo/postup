# Area split

Branch `app/foundation` owns shared code. Area agents build screens on top of it. They do not edit `design/mockups`. They do not edit `android/`, `ios/`, or `capacitor.config.ts`.

## Rule for every area

The Capacitor app is a static SPA (`adapter-static`, `CAP_MODE=bundled`). No server load and no form action runs inside it.

- Read and write through `src/lib/api/client.ts` (relative `/api` paths).
- Do not add a new `+page.server.ts` or a new form action.
- Migrate the page loads you own, listed below, onto the API as you rebuild that screen.
- Shared code changes go through the foundation agent: `src/lib/contracts`, `src/lib/api`, `src/lib/screens.ts`, `src/lib/styles`, `src/lib/components/ui`, the root layout, the fake seed, and `e2e/first-visit.test.ts`.
- Auth stays the httpOnly `auth-session` cookie. Do not add bearer tokens for people. Agent tokens on `/api/agent/*` are a separate backend concern.

The root layout server load is already gone. `src/routes/+layout.ts` calls `GET /api/session`, which returns the user, the unread count, and the oauth providers. `GET /api/me` is the signed-in profile.

## Who owns which screens

Screen ids match `design/mockups/model/screens`. The catalog is `src/lib/screens.ts`. `/s/[id]` is a placeholder that names the screen.

| Area | Screens | Routes to migrate off server loads |
| --- | --- | --- |
| Home and browse | home, empty-area, loading, offline, quiet, quiet-feed, quiet-feed-b, home-overlay-alt, cafe, cafe-gfail, where, where-search | `/` (also has form actions), `/nearby`, `/places`, `/places/add` (actions), `/places/[id]` (actions) |
| Postup and join | postup, postup-ask, postup-full, postup-ended, postup-cancelled, joined, requested, ask, dirs, leave, more | `/postups/[id]` (actions) |
| Post and host | post, posted, live, post-edit, post-already, post-far, endlive | `/post` (actions) |
| Projects | projects, project, project-new, project-update, project-attach, invite-project | `/projects`, `/projects/new` (actions), `/projects/[id]`, `/projects/[id]/update` (actions), `/projects/agent` |
| Inbox and social | inbox, activity, chat, me, profile, msg | `/inbox`, `/activity`, `/postups/[id]/chat`, `/me`, `/u/[username]` |
| Profile, settings, share landings, system states | settings, report, reported, invite, invite-ended, block, delacct | `/p/[id]`, `/settings` (actions), `/report`, `/login` (actions), `/admin/reports` (actions) |
| Foundation (shared) | tabbar, rail, signin, share | root layout. Already on `/api/session`. |
| Backend | endpoints in `docs/api-contracts.md`, seed, drizzle | no screens |

`/p/[id]` is Profile's. It is the public share landing for a postup (`invite`, `invite-ended`), and it is a different route from the in-app page `/postups/[id]`, which Postup and join owns. The landing's server load also feeds link previews, so replacing it means keeping a preview response, not only the SPA.

`invite-project` is the project page with `?s=1` (`/projects/[id]`). Projects owns that page, including the landing state.

## Backend

The backend agent owns endpoint behavior that is not a screen: feed queries, join rules, chat, follows, reports, and the fake seed when it needs new rows. New response fields land in `src/lib/contracts` first, via the foundation agent, then the endpoint changes.

`project_status.pitch` is `varchar(60)`. `cleanPitch` in `src/lib/contracts` is the check. `POST /api/projects/:id/updates` is the mutation. The existing update form action still writes the same column until the Projects agent moves that page onto the client.

## Test data

Every area hub keeps two databases in its own Postgres container.

- Browsing: Vite from `npm run hub:services` on `PORT`, database `postup`. This is the site a person opens. On app/foundation that is `127.0.0.1:15018`. It should hold the seed and that person's own actions.
- Tests: Vite from `npm run hub:test` on `PORT + 1000`, database `postup_test`. On app/foundation that is `127.0.0.1:16018`. area-home's browsing port 15020 uses test port 16020. The same offset applies on every other area hub. e2e, `FLOW_REPLAY`, and `scripts/verify/drive.mjs` use this server only.

`npm run hub:services` creates the empty `postup_test` database and then leaves it alone. `npm run hub:test` pushes the schema and seeds it unless `FAKE_DATA=0`. Both bind `127.0.0.1`. Neither reads a Neon URL.

`npm run hub:clean-browsing` deletes every user except `seed-maya`, `seed-sam`, and username `martin`, deletes the posts that are not theirs and not `session_id=seed-fake-live`, then reseeds database `postup`. It refuses any other database name.

## Flow harness

`e2e/first-visit.test.ts` replays the signed-out start of model flow `first-visit`: Home, Maya's live row, her postup, Join locked.

```bash
FLOW_REPLAY=1 npx playwright test --config=playwright.hub.config.ts
```

That config starts `scripts/hub-test.sh --foreground` when the test port is down, and it sets `DATABASE_URL` to `postup_test`. `npm run test:e2e` uses the same test hub. Area agents add the next flow beside this test. Do not point either command at `npm run hub:services`.
