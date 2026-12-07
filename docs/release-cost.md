# Cost controls before postup.now

The shared limiter is `rateLimit(event, bucket)` in `src/lib/server/rate-limit.ts`. It counts in Postgres table `rate_bucket`, so a new Vercel isolate sees the same window. Unknown buckets and a down store return `{ ok: false }`. area-home owns the Places and Mapbox cache and the daily caps. This branch calls the shared limiter on those routes too, and wraps auth, uploads, chat, place create and list, IP geolocation, and push.

## What costs money

| Call | Who | Upstream | Control on this branch |
| --- | --- | --- | --- |
| `GET /api/places/nearby` | Public | Mapbox Searchbox category | Cache and daily cap (area-home), plus `rateLimit(event, 'places.nearby')` |
| `GET /api/places/refresh` | SSO (contract auth is `session`) | Mapbox category, and Google `places:searchText` when `google_place_id` is missing | One refresh slot, not a fan-out. `requireSso` and `places.refresh`. |
| `POST /api/location` | Public | Mapbox reverse geocode | Cache and daily cap, plus `location.geocode` |
| `POST /api/postups` and project postup | SSO | Mapbox reverse geocode inside the handler | `location.geocode` before the call. Over the limit, the post still saves and Mapbox is skipped. |
| Cafe search in the browser | Removed from the map | Was Mapbox Searchbox with the public token | Where search is the Google place search, and it is signed in. |
| Google Maps JS and Places UI Kit | Public page | Google, browser key | Referrer restriction. Not a server call. |
| Stadia tiles | Public map | `tiles.stadiamaps.com` | Domain allowlist. Not a server call. |
| `GET /api/places` | Public | Postgres only | 600 / 10 min / IP (`places.list`) |
| `POST /api/places` | SSO account | Postgres only | 30 / 10 min / IP |
| IP guess when there is no location cookie | Public | Vercel edge geo headers only, no outside call | None needed. Without the headers it is the launch area. ip-api.com was removed. |
| Password, native, OAuth start | Public | CPU, database | See below |
| Chat poll `GET /api/postups/:id/messages` | SSO | Postgres every 3s | 90 / minute / IP. A 3s poll is about 20 a minute. A tight loop gets 429. |
| Chat send | SSO | Postgres, and FCM when configured | 30 / minute / IP. Push is 30 / day / user and a no-op without FCM env. |
| Image and cover uploads | SSO | Disk, bandwidth | 8 MB, image types only, 20 / day / user |
| Agent token mint | SSO | Database | 10 / hour / user. Life is 1 hour on Vercel. |
| OpenRouter or any LLM | Nobody. No code path reads `OPENROUTER_API_KEY`. | — | `reserveLlmCall()` is capped at 0. A future call must use it and must not call a provider when it returns `ok: false`. Leave the key unset. |
| Email webhook | Not implemented | — | — |
| Vercel invocations and Neon compute | Every request | Hosting | The limits above. Chat is the chatty one and it is capped. |

Per-IP buckets used by area-home, with the limits this module enforces: `places.nearby` 180/10 min, `places.refresh` 120/10 min, `location.geocode` 120/10 min. Their daily caps are `GOOGLE_PLACES_DAILY_CAP` default 2000 and `MAPBOX_DAILY_CAP` default 5000. Over the cap, or if their counter is missing, they serve the cache and do not call upstream.

`POST /api/postups` and `POST /api/projects/:id/postup` call `reverseGeocode` directly. Those handlers check `location.geocode` themselves. A check only on `POST /api/location` would miss them. The daily cap still lives inside `reverseGeocode`.

## Auth limits

- `auth.password`: 20 / 10 min / IP, plus 10 / 10 min / username
- `auth.native`: 20 / 10 min / IP
- `auth.oauth`: 30 / 10 min / IP (Google and Apple starts; mock is not limited because it cannot run on Vercel)
- `auth.agent-token`: 10 / hour / user

Password, native, and OAuth return 429 with `retry-after`. Password is 404 on production unless `PUBLIC_FF_PASSWORD=1`.

## Martin's console checklist

Google Cloud, browser key `PUBLIC_GOOGLE_MAPS_BROWSER_KEY`:

- HTTP referrer allowlist: `https://postup.now/*` and `https://<preview-host>/*`
- API restriction: Maps JavaScript API and Places UI Kit only
- Per-API daily quota
- Billing budget with alerts

Google Cloud, server key `GOOGLE_PLACES_API_KEY`:

- Places API (New) only, the methods the server uses (`places:searchText` for an id)
- Daily quota at or under 2000
- No browser referrer, and not shipped as a `PUBLIC_` variable

Mapbox tokens:

- URL restriction to `https://postup.now/*` and the preview host
- Usage alert

Stadia:

- Domain allowlist for postup.now and the preview host

OpenRouter:

- Leave `OPENROUTER_API_KEY` unset. A credit cap of 0 until there is a feature.

Vercel:

- Spend Management or a spend cap on the project
- Firewall rate limit in front of `/api/auth/*` and `/api/places/*` if he wants a second layer

Neon:

- Compute autosuspend and a monthly limit on the production branch
- The preview uses a separate branch, never the production database

## Tests

- `e2e/rate-limit.test.ts` posts bad passwords until the route returns 429.
- `src/lib/server/rate-limit.spec.ts` checks the password bucket, an unknown bucket, and `reserveLlmCall`, which fails closed and does not call an upstream.
- Places cache tests live with area-home, who mocks Mapbox and Google at their boundary.
