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

## Flow harness

`e2e/first-visit.test.ts` replays the signed-out start of model flow `first-visit`: Home, Maya's live row, her postup, Join locked.

```bash
FLOW_REPLAY=1 npx playwright test --config=playwright.hub.config.ts
```

The hub server must be up (`npm run hub:services`, which seeds unless `FAKE_DATA=0`). Area agents add the next flow beside this test. The default `npm run test:e2e` skips it.
