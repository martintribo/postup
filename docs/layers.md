# Layered package graph

This is PostUp's application of the layered package-graph rule: every package belongs to one numbered layer, and dependencies may only point to the same layer or downward. Client packages may not import server packages. Server packages may not import client packages. Shared packages sit at the bottom and may be imported by both sides.

The graph is generated from real `import` / `export ... from` / `import()` statements in `src/`. It is not a hand-drawn diagram.

```bash
npm run check:layers   # fail if a layer inverts, a side is crossed, or a cycle appears
npm run graph:layers   # same command; writes docs/layers/graph.html and docs/layers/report.md
```

Open [`docs/layers/graph.html`](./layers/graph.html) to inspect the current graph. The pre-refactor snapshot is [`docs/layers/before-report.txt`](./layers/before-report.txt).

## Why this exists

A change is cheaper when the reader only has to follow edges downward. Cycles, upward imports, and grab-bag modules (`server`, `components`, `common`) hide extra paths. The checker keeps those paths from coming back.

## Layer model

Layer 0 is the bottom. Layer 7 is the app shell.

| Layer | Name                         | Packages                                                                                        | May depend on         |
| ----- | ---------------------------- | ----------------------------------------------------------------------------------------------- | --------------------- |
| 0     | Foundations & vocabulary     | `foundation`, `styles`, `lib-index`                                                             | nothing above         |
| 1     | Shared contracts             | `contracts`, `projects-rank`                                                                    | layer 0–1             |
| 2     | Platform adapters            | `db`, `deploy-guard`, `native`, `maps-sdk`, `theme`                                             | layers 0–2, same side |
| 3     | Runtime services             | `server-auth`, `server-platform`, `api-client`, `session-ui`                                    | layers 0–3, same side |
| 4     | Capabilities & UI primitives | `ui`, `server-safety`, `server-media`, `server-location`                                        | layers 0–4, same side |
| 5     | Domain                       | `server-postups`, `server-people`, `server-content`, `server-agent`                             | layers 0–5, same side |
| 6     | Composition                  | `feature-ui`, `server-views`                                                                    | layers 0–6, same side |
| 7     | App shell                    | `hooks`, `routes-api`, `routes-auth`, `routes-agent`, `routes-pages`, `routes-admin`, `stories` | layers 0–7, same side |

Sides:

- **shared** — vocabulary and contracts. No client or server imports.
- **client** — browser / SPA code. May import shared and client.
- **server** — `$lib/server`, API routes, auth routes, hooks. May import shared and server.

Same-layer edges are allowed when they do not cycle. The current graph has none.

## What lived in each package

- `foundation`: `time`, `flags`, `config`, `screens`, `share`, `browse/choose`
- `contracts`: `$lib/contracts` and the `$lib/projects/types` re-export
- `projects-rank`: `$lib/projects/rank` (shared ranking used by the project page loader)
- `db`: `$lib/server/db`
- `server-auth`: auth, oauth, sso, password, native-auth, agent token TTL
- `server-platform`: rate limit, paid APIs, geocode, mapbox, places helpers, recent-window constants
- `server-location`, `server-media`, `server-safety`: location lookup, uploads/push/notify, blocks/privacy
- `server-postups`, `server-people`, `server-content`, `server-agent`: domain services
- `server-views`: `browse-view`, `postup-page`, `project-page`
- `ui`: primitives under `$lib/components/ui`
- `feature-ui`: maps, feeds, sheets, profile, place cards
- `api-client`: `$lib/api/client` and `$lib/projects/api`
- `session-ui`: sign-in sheet state and account gates
- App packages: SvelteKit routes, hooks, Storybook leftovers

`$lib/server` stays a SvelteKit server-only folder. The graph splits it into named packages so it is no longer one grab-bag node.

## Before → after

On `main`, the same grouping already showed:

- one package cycle: `feature-ui` ↔ `ui`
- one layer inversion: `ui` imported `feature-ui` (`GCard` → `PlaceDetailsCard`, and `MapPanel` → `Map`)
- client → server type imports: map and feed UI read `$lib/server/db/schema` and `$lib/server/feed`; the home page did the same
- server → client import: `project-page` imported ranking from `$lib/components/projects/rank`

The refactor moved shared types and ranking down, and moved the two composite widgets out of `ui`. After that, `npm run check:layers` reports zero inversions, zero side violations, and zero cycles.

User-facing behavior is unchanged. The home map now types pins as `MapPin` from contracts, which is what the page already passed.
