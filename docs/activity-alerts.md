# Activity alerts (ntfy)

postup.now pushes notices about activity on the site to the operator's phone through [ntfy](https://ntfy.sh).
These alerts are for the operator only. Users' own notifications are a separate system (`src/lib/server/notify.ts`, `push.ts`).

Code: `src/lib/server/alerts.ts` (sending, counting) and `src/lib/server/alerts-rules.ts` (thresholds and text).

## What arrives

A push says only what kind of thing happened and how many. It never has a username, anything a user wrote, an id, an email, a place or coordinates: ntfy.sh is a third party. Every push opens the admin-only page `/admin/activity`, which has the details.

| Title                       | Text                                                                                 | ntfy priority     | Opens      |
| --------------------------- | ------------------------------------------------------------------------------------ | ----------------- | ---------- |
| New signup                  | "4 signups in the last 24 hours."                                                    | 2, low: silent    | `#recent`  |
| New postup                  | "1 postup in the last 24 hours."                                                     | 2, low: silent    | `#recent`  |
| New project                 | "2 projects in the last 24 hours."                                                   | 2, low: silent    | `#recent`  |
| Project update              | "3 updates in the last 24 hours."                                                    | 2, low: silent    | `#recent`  |
| New report                  | "2 open reports to review."                                                          | 4, high: sound    | `#reports` |
| Signup surge                | "Signup surge: 7 in the last hour (alert above 5)."                                  | 5, urgent: buzzes | `#counts`  |
| Posting surge               | "Posting surge: 23 postups, projects and updates in the last hour (alert above 20)." | 5, urgent: buzzes | `#counts`  |
| One account is writing fast | "One account made 12 posts in 10 minutes (alert at 10)."                             | 5, urgent: buzzes | `#fast`    |
| PostUp daily summary        | "Last 24 hours: 1 signup, 3 postups, 0 projects, 2 updates." or "Still quiet: …"     | 2, low: silent    | `#counts`  |

"Posts" means postups, projects and project updates together.

## The admin page: /admin/activity

Only accounts in `ADMIN_USERNAMES` can open it. The check runs on the server (`/api/admin/activity`), and everyone else gets a 404. It is built for a phone, since you open it from a notification. It shows:

- counts of signups, postups, projects, updates and reports for the last hour, 24 hours and 7 days (`#counts`);
- open reports, with a link to `/admin/reports` (`#reports`);
- when each urgent alert last went out, and the thresholds (`#surges`);
- accounts that made at least `ALERT_USER_WRITES_10MIN` posts within 10 minutes in the last 7 days (`#fast`);
- the latest 50 events of the last 7 days, with username, text and a link (`#recent`).

Each urgent kind goes out at most once an hour. The time it last went out is a `rate_bucket` row keyed `alert:surge:<kind>`, so every serverless instance shares it.

Sending never holds up or fails a request. Each push has a 1.5 second timeout and runs after the response, in Vercel's `waitUntil`. A failed push is logged without its URL and then dropped.

## Environment variables

| Variable                  | Default              | Meaning                                                                                                                                                                               |
| ------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NTFY_TOPIC`              | unset                | The private topic. **Unset means no alerts at all**: no requests to ntfy and no extra queries. Dev and preview deployments leave it unset; e2e points it at a local fake (see Tests). |
| `NTFY_URL`                | `https://ntfy.sh`    | The ntfy server.                                                                                                                                                                      |
| `NTFY_TOKEN`              | unset                | Optional access token, sent as `Authorization: Bearer`.                                                                                                                               |
| `ALERT_SIGNUPS_PER_HOUR`  | `5`                  | Signup surge fires above this.                                                                                                                                                        |
| `ALERT_POSTS_PER_HOUR`    | `20`                 | Posting surge fires above this.                                                                                                                                                       |
| `ALERT_USER_WRITES_10MIN` | `10`                 | One-account alert fires at this many in 10 minutes.                                                                                                                                   |
| `ALERT_VIEWS_PER_HOUR`    | unset                | Views spike alert fires above this many page views in an hour. Unset means off.                                                                                                       |
| `ALERT_ORIGIN`            | `https://postup.now` | Origin for the links in pushes.                                                                                                                                                       |
| `CRON_SECRET`             | unset                | Protects `GET /api/cron/daily-summary`. Vercel cron sends it as `Authorization: Bearer`. When it is unset the route always answers 401.                                               |

A threshold that is empty, zero or not a whole number keeps its default.

The daily cron is in `vercel.json`. Vercel Hobby runs it once a day, at some point within the scheduled hour.

## Page views

`src/lib/server/views.ts` counts page views without storing anything about the visitor: no cookie, IP address, user id, referrer or user agent. Two tables, from `drizzle/0003_page_view.sql`:

- `page_view (day, path, count)`: one row per UTC day and path. Ids stay in the path (`/projects/12`); the query string and hash are dropped. A day stores at most 500 paths, and later new paths count under `other`.
- `page_view_recent (bucket, count)`: all pages together per 10-minute bucket, for the 1 hour, 24 hour and 7 day totals. The daily cron deletes buckets older than 8 days.

What counts:

- A full page load: GET, wants HTML, answered 200 with HTML, not a prefetch and not SvelteKit's `__data.json`. `hooks.server.ts` counts it after the response.
- An in-app navigation: the layout sends `POST /api/views {path}`. In the native app the first screen counts too, because it never loads a page from the server. The beacon is limited to 60 a minute per IP address (the usual `rate_bucket`, kept 1 minute).
- Never counted: `/api`, `/admin`, `/auth`, `/agent`, `/_app`, `/uploads`, `/.well-known`, files such as `/favicon.ico`, and any user agent that looks like a bot, a link preview, a script or a headless browser. A missing user agent counts as a bot. Playwright's browser is HeadlessChrome, so e2e adds nothing unless a test sends a real browser user agent.

Counting runs after the response (Vercel `waitUntil`) and never throws, on both database drivers.

`/admin/activity#views` shows the totals, a 14-day daily trend and the top 10 pages over 7 days.

Optional spike alert: set `ALERT_VIEWS_PER_HOUR`. Unset means off. When page views in the last hour go above it, a priority-4 push says "Views spike: N page views in the last hour (alert above X)." and opens `#views`. It goes out at most once an hour.

## Subscribing (Martin)

1. Install the ntfy app (iOS App Store or Google Play).
2. Tap **+**, then **Subscribe to topic**. Enter the topic the PM gives you privately, and leave the server as `ntfy.sh`.
3. Optional: in the topic's settings, keep "Instant delivery" on. Leave low-priority pushes silent.

The topic name works like a password: anyone who knows it can read the alerts. Don't share it or put it in the repo. To change it, set a new `NTFY_TOPIC` in Vercel and subscribe to the new one.

## Tests

- `src/lib/server/alerts-rules.spec.ts`: thresholds, the exact push texts (no `@`, quotes or URLs in any of them), and the ntfy request.
- `src/lib/server/alerts.spec.ts`: nothing is sent or queried without `NTFY_TOPIC`, failures don't throw, the 1.5 s timeout, and `waitUntil`.
- `src/lib/server/alerts-db.spec.ts`: the once-an-hour claim, on `postup_test`.
- `e2e/activity-alerts.test.ts`: no push contains a username or what was posted; `/admin/activity` is 404 for visitors and non-admins and works for an admin at phone width. It runs against a fake ntfy on the hub port `HUB_PG_PORT - 2000` (23018 here). The test server always runs with `NTFY_URL` pointing there and `NTFY_TOPIC=postup-e2e` (`scripts/verify/hub-env.mjs`), so e2e never reaches ntfy.sh.
