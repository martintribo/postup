# Activity alerts (ntfy)

postup.now pushes notices about activity on the site to the operator's phone through [ntfy](https://ntfy.sh).
These alerts are for the operator only. Users' own notifications are a separate system (`src/lib/server/notify.ts`, `push.ts`).

Code: `src/lib/server/alerts.ts` (sending, counting) and `src/lib/server/alerts-rules.ts` (thresholds and text).

## What arrives

| Push                        | When                                                                    | ntfy priority | On the phone                                              |
| --------------------------- | ----------------------------------------------------------------------- | ------------- | --------------------------------------------------------- |
| New signup                  | every new account                                                       | 2, low        | silent; "@sam signed up"                                  |
| New postup                  | every postup                                                            | 2, low        | silent; "@sam: Working on Kiln"                           |
| New project                 | every project                                                           | 2, low        | silent; "@sam: Kiln: A pottery timer"                     |
| Project update              | every update                                                            | 2, low        | silent; "@sam: Shipped v2"                                |
| New report                  | a user files a report                                                   | 4, high       | sound; "@vic reported a post as spam: …"                  |
| Signup surge                | more than 5 signups in the last hour                                    | 5, urgent     | buzzes; "7 signups in the last hour (alert above 5)."     |
| Posting surge               | more than 20 postups, projects and updates in the last hour             | 5, urgent     | buzzes                                                    |
| One account is writing fast | one account made 10 or more postups, projects and updates in 10 minutes | 5, urgent     | buzzes; names the account                                 |
| PostUp daily summary        | once a day, about 15:00 UTC                                             | 2, low        | silent; counts for the last 24 hours, or "Still quiet: …" |

Each push links to the page on postup.now: the profile, postup or project, `/admin/reports`, or the home page.
The text is the username plus what was posted, cut to 120 characters. It never includes an email, a Google or Apple id, an IP address, a place or coordinates.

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
| `ALERT_ORIGIN`            | `https://postup.now` | Origin for the links in pushes.                                                                                                                                                       |
| `CRON_SECRET`             | unset                | Protects `GET /api/cron/daily-summary`. Vercel cron sends it as `Authorization: Bearer`. When it is unset the route always answers 401.                                               |

A threshold that is empty, zero or not a whole number keeps its default.

The daily cron is in `vercel.json`. Vercel Hobby runs it once a day, at some point within the scheduled hour.

## Subscribing (Martin)

1. Install the ntfy app (iOS App Store or Google Play).
2. Tap **+**, then **Subscribe to topic**. Enter the topic the PM gives you privately, and leave the server as `ntfy.sh`.
3. Optional: in the topic's settings, keep "Instant delivery" on. Leave low-priority pushes silent.

The topic name works like a password: anyone who knows it can read the alerts. Don't share it or put it in the repo. To change it, set a new `NTFY_TOPIC` in Vercel and subscribe to the new one.

## Tests

- `src/lib/server/alerts-rules.spec.ts`: thresholds, text, and the ntfy request.
- `src/lib/server/alerts.spec.ts`: nothing is sent or queried without `NTFY_TOPIC`, failures don't throw, the 1.5 s timeout, and `waitUntil`.
- `src/lib/server/alerts-db.spec.ts`: the once-an-hour claim, on `postup_test`.
- `e2e/activity-alerts.test.ts`: a fake ntfy on the hub port `HUB_PG_PORT - 2000` (23018 here). The test server always runs with `NTFY_URL` pointing there and `NTFY_TOPIC=postup-e2e` (`scripts/verify/hub-env.mjs`), so e2e never reaches ntfy.sh.
