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
| Google Maps JS, Place Autocomplete widget, Places UI Kit | Public page | Google, browser key | Referrer restriction and the per-day Cloud quotas below. Not a server call, so only Google can cap it. |
| Stadia tiles | Public map | `tiles.stadiamaps.com` | Domain allowlist. Not a server call. |
| `GET /api/places` | Public | Postgres only | 600 / 10 min / IP (`places.list`) |
| `POST /api/places` | SSO account | Postgres only | 30 / 10 min / IP |
| IP guess when there is no location cookie | Public | Vercel edge geo headers only, no outside call | None needed. Without the headers it is the launch area. ip-api.com was removed. |
| Password, native, OAuth start | Public | CPU, database | See below |
| Chat poll `GET /api/postups/:id/messages` | SSO | Postgres every 3s | 90 / minute / IP. A 3s poll is about 20 a minute. A tight loop gets 429. |
| Chat send | SSO | Postgres, and FCM when configured | 30 / minute / IP. Push is 30 / day / user and a no-op without FCM env. |
| Image and cover uploads | SSO | Disk, bandwidth | Off on Vercel at launch: `uploads: false` in `/api/session` hides every upload control, and the routes answer 503 as a backstop. On a hub: 8 MB, image types only, 20 / day / user. |
| Agent token mint | SSO | Database | 10 / hour / user. Life is 1 hour on Vercel. |
| OpenRouter or any LLM | Nobody. No code path reads `OPENROUTER_API_KEY`. | — | `reserveLlmCall()` is capped at 0. A future call must use it and must not call a provider when it returns `ok: false`. Leave the key unset. |
| Email webhook | Not implemented | — | — |
| Vercel invocations and Neon compute | Every request | Hosting | The limits above. Chat is the chatty one and it is capped. |

Per-IP buckets used by area-home, with the limits this module enforces: `places.nearby` 180/10 min, `places.refresh` 120/10 min, `location.geocode` 120/10 min. Their daily caps are `GOOGLE_PLACES_DAILY_CAP` default 1000 and `MAPBOX_DAILY_CAP` default 5000. Over the cap, or if their counter is missing, they serve the cache and do not call upstream.

`POST /api/postups` and `POST /api/projects/:id/postup` call `reverseGeocode` directly. Those handlers check `location.geocode` themselves. A check only on `POST /api/location` would miss them. The daily cap still lives inside `reverseGeocode`.

## Google spend cap: $5 a day

Decision 2026-12-07: Google stays at or under $5 a day even if the site is flooded. Prices are Places API (New) and Maps JavaScript API list prices, first paid tier, from developers.google.com/maps/billing-and-pricing/pricing and .../session-pricing, read 2026-12-07. Free usage is per SKU per month, so the daily worst case below ignores it.

What the code calls, and how often:

- Server, `GET /api/places/refresh`: `places:searchText` with field mask `places.id` only and `maxResultCount: 1`. At most one call when a cafe is opened and has no Google id. That is **Text Search Essentials (IDs Only)**, which has no charge and no cap. It also runs only behind `places.refresh` and `GOOGLE_PLACES_DAILY_CAP`. The mask is already the cheapest tier.
- Browser, post sheet "Where are you?": `PlaceAutocompleteElement`. Each keystroke is an autocomplete request. On selection, `fetchFields(['id', 'displayName', 'location', 'formattedAddress'])` ends the session. A session that ends in a Place Details call above Essentials is billed as **Place Details Enterprise + Atmosphere**, whatever fields are asked for, and its keystrokes are free (Autocomplete Session Usage, $0). An abandoned session bills every keystroke as **Autocomplete Requests**.
- Browser, cafe page and map card: one `<gmp-place-details-compact>` per cafe shown with a Google id. That is **Places UI Kit Query**, per element load.
- Browser, Maps JS: loaded only for the `places` library. No `google.maps.Map` is created (the map is Leaflet on Stadia tiles), so **Dynamic Maps** is not triggered. Google publishes no charge for loading the script alone. Confirm in the first day's billing report.

Trimming the selection to Essentials fields (`location` and `formattedAddress`, with the name from `placePrediction.mainText`) was checked and not done. It turns the selection into Place Details Essentials ($5/1000), but the session's first 12 keystrokes then bill as Autocomplete Requests ($2.83/1000). At 8 or more keystrokes that costs more than the Enterprise + Atmosphere selection, and it is less predictable.

| SKU | Unit price | Free / month | Cap per day | Worst case / day |
| --- | --- | --- | --- | --- |
| Text Search Essentials (IDs Only), server | $0 | unlimited | 1000 (Cloud quota and `GOOGLE_PLACES_DAILY_CAP`) | $0.00 |
| Place Details Enterprise + Atmosphere, widget selection | $25.00 / 1000 | 1,000 | 80 | $2.00 |
| Autocomplete Requests, widget keystrokes in abandoned sessions | $2.83 / 1000 | 10,000 | 700 | $1.98 |
| Autocomplete Session Usage, keystrokes in completed sessions | $0 | unlimited | (counts against the same 700) | $0.00 |
| Places UI Kit Query, compact Place Details | $1.00 / 1000 | 10,000 | 1000 | $1.00 |
| Dynamic Maps | $7.00 / 1000 | 10,000 | not triggered | $0.00 |
| **Total** | | | | **$4.98** |

What happens at a cap: Google refuses the call for the rest of the day (Pacific time). The post sheet still works, because our own cafe search (`/api/places/search`) needs no Google. The cafe card shows its "Google details unavailable" state. 80 Google picks a day is about 10 keystrokes each within the 700.

A month at the caps every day, after the free usage, is about $35 + $31 + $20 = **$86**. The budget alert below sits above that.

### Google Cloud settings (Martin's browser agent)

Project: the one that owns `GOOGLE_PLACES_API_KEY` and `PUBLIC_GOOGLE_MAPS_BROWSER_KEY`. Path: Google Maps Platform > Quotas (or APIs & Services > the API > Quotas & system limits). Google does not publish exact quota row names, so pick the per-day row for each method below. Quotas are per project, so the server and browser keys share them.

| API | Method / quota row | Per-day value |
| --- | --- | --- |
| Places API (New) | Text Search (`SearchText`) requests per day | 1000 |
| Places API (New) | Place Details (`GetPlace`) requests per day | 80 |
| Places API (New) | Autocomplete (`AutocompletePlaces`) requests per day | 700 |
| Places UI Kit | element loads (queries) per day | 1000 |
| Maps JavaScript API | map loads per day | leave as is (we create no map). If the billing report ever shows Dynamic Maps, set 100. |

Budget: Billing > Budgets & alerts > Create budget. Scope: this project, all services. Amount: **$150 per month**. Alert thresholds: 50%, 90% and 100% of actual spend, emailed to Martin. A budget only alerts; the per-day quotas above are what cap spend.

## Auth limits

- `auth.password`: 20 / 10 min / IP, plus 10 / 10 min / username
- `auth.native`: 20 / 10 min / IP
- `auth.oauth`: 30 / 10 min / IP (Google and Apple starts; mock is not limited because it cannot run on Vercel)
- `auth.agent-token`: 10 / hour / user

Password, native, and OAuth return 429 with `retry-after`. Password is 404 on production unless `PUBLIC_FF_PASSWORD=1`.

## Martin's console checklist

Google Cloud, browser key `PUBLIC_GOOGLE_MAPS_BROWSER_KEY`:

- HTTP referrer allowlist: `https://postup.now/*` and `https://<preview-host>/*`
- API restriction: Maps JavaScript API, Places API (New) and Places UI Kit only. The autocomplete widget and its selection call go through Places API (New).
- Per-day quotas and the $150 monthly budget from "Google spend cap" above

Google Cloud, server key `GOOGLE_PLACES_API_KEY`:

- Places API (New) only, the methods the server uses (`places:searchText` for an id)
- Text Search quota 1000 per day (see the table above)
- No browser referrer, and not shipped as a `PUBLIC_` variable

Mapbox:

- The server reads only the secret `MAPBOX_ACCESS_TOKEN`. There is no `PUBLIC_` fallback, and nothing in the browser calls Mapbox (tiles are Stadia; search is our own and Google).
- After the merge: **delete `PUBLIC_MAPBOX_ACCESS_TOKEN` from Vercel and rotate (revoke) that token in Mapbox.** SvelteKit sends every `PUBLIC_*` variable in the environment to the browser, whether or not code uses it, so removing the code reference is not enough. Old main (684fb0d) still uses that token in the browser until the merge.
- `MAPBOX_ACCESS_TOKEN`: a new secret token with only the geocoding and Searchbox scopes, set in Vercel as a server variable (no `PUBLIC_` prefix).
- Usage alert in the Mapbox account. `MAPBOX_DAILY_CAP` (default 5000) and the per-IP buckets cap the server's calls.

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
