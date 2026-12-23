# PostUp layer graph

Generated from real source imports by `npm run check:layers`.

- Packages: 31
- Source files: 229
- Package edges: 72
- Cross-layer edges: 72
- Same-layer edges: 0
- Layer inversions: 0
- Client/server side violations: 0
- File cycles: 0
- Package cycles: 0

Open [`graph.html`](./graph.html) for the interactive view.

## Layers

### Layer 0 — Foundations & vocabulary

| Package      | Side   | Files | Fan-in | Fan-out | Blast | Cone | Depends on |
| ------------ | ------ | ----: | -----: | ------: | ----: | ---: | ---------- |
| `foundation` | shared |     9 |     11 |       0 |    15 |    0 | —          |
| `styles`     | shared |     1 |      0 |       0 |     0 |    0 | —          |
| `lib-index`  | shared |     1 |      0 |       0 |     0 |    0 | —          |

### Layer 1 — Shared contracts

| Package         | Side   | Files | Fan-in | Fan-out | Blast | Cone | Depends on |
| --------------- | ------ | ----: | -----: | ------: | ----: | ---: | ---------- |
| `contracts`     | shared |     3 |      7 |       0 |     8 |    0 | —          |
| `projects-rank` | shared |     2 |      1 |       0 |     2 |    0 | —          |

### Layer 2 — Platform adapters

| Package        | Side   | Files | Fan-in | Fan-out | Blast | Cone | Depends on   |
| -------------- | ------ | ----: | -----: | ------: | ----: | ---: | ------------ |
| `db`           | server |     5 |     10 |       0 |    14 |    0 | —            |
| `deploy-guard` | server |     2 |      2 |       0 |    13 |    0 | —            |
| `native`       | client |     5 |      1 |       0 |     1 |    0 | —            |
| `maps-sdk`     | client |     1 |      1 |       0 |     2 |    0 | —            |
| `theme`        | client |     1 |      2 |       1 |     2 |    1 | `foundation` |

### Layer 3 — Runtime services

| Package           | Side   | Files | Fan-in | Fan-out | Blast | Cone | Depends on           |
| ----------------- | ------ | ----: | -----: | ------: | ----: | ---: | -------------------- |
| `server-auth`     | server |     8 |      6 |       2 |    10 |    2 | `db`, `deploy-guard` |
| `server-platform` | server |    12 |      6 |       2 |     9 |    2 | `db`, `foundation`   |
| `api-client`      | client |     2 |      3 |       1 |     3 |    1 | `contracts`          |
| `session-ui`      | client |     2 |      1 |       0 |     1 |    0 | —                    |

### Layer 4 — Capabilities & UI primitives

| Package           | Side   | Files | Fan-in | Fan-out | Blast | Cone | Depends on                                           |
| ----------------- | ------ | ----: | -----: | ------: | ----: | ---: | ---------------------------------------------------- |
| `ui`              | client |    18 |      2 |       0 |     2 |    0 | —                                                    |
| `server-safety`   | server |     3 |      4 |       3 |     4 |    3 | `db`, `deploy-guard`, `foundation`                   |
| `server-media`    | server |     4 |      4 |       4 |     5 |    5 | `db`, `foundation`, `server-auth`, `server-platform` |
| `server-location` | server |     2 |      2 |       2 |     2 |    5 | `server-auth`, `server-platform`                     |

### Layer 5 — Domain

| Package          | Side   | Files | Fan-in | Fan-out | Blast | Cone | Depends on                                                          |
| ---------------- | ------ | ----: | -----: | ------: | ----: | ---: | ------------------------------------------------------------------- |
| `server-agent`   | server |     2 |      1 |       3 |     1 |    7 | `contracts`, `db`, `server-media`                                   |
| `server-content` | server |     4 |      2 |       5 |     2 |    6 | `contracts`, `db`, `foundation`, `server-platform`, `server-safety` |
| `server-people`  | server |     1 |      2 |       2 |     2 |    6 | `db`, `server-media`                                                |
| `server-postups` | server |     7 |      2 |       4 |     2 |    7 | `db`, `foundation`, `server-media`, `server-safety`                 |

### Layer 6 — Composition

| Package        | Side   | Files | Fan-in | Fan-out | Blast | Cone | Depends on                                                                                                                                                   |
| -------------- | ------ | ----: | -----: | ------: | ----: | ---: | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `feature-ui`   | client |    18 |      1 |       6 |     1 |    6 | `api-client`, `contracts`, `foundation`, `maps-sdk`, `theme`, `ui`                                                                                           |
| `server-views` | server |     3 |      1 |      10 |     1 |   13 | `contracts`, `db`, `foundation`, `projects-rank`, `server-content`, `server-location`, `server-people`, `server-platform`, `server-postups`, `server-safety` |

### Layer 7 — App shell

| Package        | Side   | Files | Fan-in | Fan-out | Blast | Cone | Depends on                                                                                                                                                                                                 |
| -------------- | ------ | ----: | -----: | ------: | ----: | ---: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hooks`        | server |     1 |      0 |       2 |     0 |    4 | `foundation`, `server-auth`                                                                                                                                                                                |
| `routes-api`   | server |    44 |      0 |      13 |     0 |   15 | `contracts`, `db`, `foundation`, `server-agent`, `server-auth`, `server-content`, `server-location`, `server-media`, `server-people`, `server-platform`, `server-postups`, `server-safety`, `server-views` |
| `routes-auth`  | server |     2 |      0 |       2 |     0 |    5 | `server-auth`, `server-platform`                                                                                                                                                                           |
| `routes-admin` | client |     2 |      0 |       1 |     0 |    2 | `api-client`                                                                                                                                                                                               |
| `routes-agent` | server |     1 |      0 |       1 |     0 |    3 | `server-auth`                                                                                                                                                                                              |
| `routes-pages` | client |    56 |      0 |       8 |     0 |    9 | `api-client`, `contracts`, `feature-ui`, `foundation`, `native`, `session-ui`, `theme`, `ui`                                                                                                               |
| `stories`      | client |     7 |      0 |       0 |     0 |    0 | —                                                                                                                                                                                                          |

## Cross-layer dependencies

- L2 → L0: 1
- L3 → L0: 1
- L3 → L1: 1
- L3 → L2: 3
- L4 → L0: 2
- L4 → L2: 3
- L4 → L3: 4
- L5 → L0: 2
- L5 → L1: 2
- L5 → L2: 4
- L5 → L3: 1
- L5 → L4: 5
- L6 → L0: 2
- L6 → L1: 3
- L6 → L2: 3
- L6 → L3: 2
- L6 → L4: 3
- L6 → L5: 3
- L7 → L0: 3
- L7 → L1: 2
- L7 → L2: 3
- L7 → L3: 9
- L7 → L4: 4
- L7 → L5: 4
- L7 → L6: 2

## Most depended upon (fan-in)

1. `foundation` — 11
1. `db` — 10
1. `contracts` — 7
1. `server-auth` — 6
1. `server-platform` — 6
1. `server-media` — 4
1. `server-safety` — 4
1. `api-client` — 3

## Widest blast radius

1. `foundation` — 15
1. `db` — 14
1. `deploy-guard` — 13
1. `server-auth` — 10
1. `server-platform` — 9
1. `contracts` — 8
1. `server-media` — 5
1. `server-safety` — 4

## Largest dependency cone

1. `routes-api` — 15
1. `server-views` — 13
1. `routes-pages` — 9
1. `server-agent` — 7
1. `server-postups` — 7
1. `feature-ui` — 6
1. `server-content` — 6
1. `server-people` — 6

## Check

Zero layer inversions, zero client/server side violations, and zero cycles.
