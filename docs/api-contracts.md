# API contracts

Source of truth for types: `src/lib/contracts/index.ts`.
Call them through `src/lib/api/client.ts`. Paths are relative (`/api/...`) so the native shell can rebase them. The client does not send a bearer token. Sign-in stays the httpOnly `auth-session` cookie.

The static Capacitor build has no server loads and no form actions. New screens load and mutate through these endpoints. Do not add a new `+page.server.ts` load or a new form action. Existing page loads stay until the area that owns them migrates them.

`POST /api/auth/native` and `POST /api/devices` belong to the native agent. Do not change them on this branch.

## Shell (foundation)

| Method | Path | Auth | Type | Purpose |
| --- | --- | --- | --- | --- |
| GET | `/api/session` | public | `SessionPayload` | User, unread count, oauth providers. Replaces the root layout server load. |
| GET | `/api/me` | session | `MePayload` | Signed-in profile. 401 when signed out. |
| PATCH | `/api/me` | session | `MePayload` | Save display name and bio. The handler is on the inbox branch. |
| GET | `/api/inbox` | session | `{ chats: InboxChat[] }` | 401 when signed out. The handler is on the inbox branch. |
| GET | `/api/activity` | session | `{ items: ActivityItem[] }` | 401 when signed out. The handler is on the inbox branch. |
| POST | `/api/notifications/read` | session | `{ ok: true }` | Mark notifications read. The handler is on the inbox branch. |
| GET | `/api/postups/:id/messages` | session | `ChatThread` | Optional `?after=`. The handler is on the inbox branch. |
| POST | `/api/postups/:id/messages` | session | `{ message }` | Body `{ body }`. The handler is on the inbox branch. |
| GET | `/api/profiles/:username` | public | `ProfilePage` | The handler is on the inbox branch. |
| DELETE | `/api/me` | session | `{ ok: true }` | Deletes the account and clears the session. The handler is on the profile branch. |
| POST | `/api/auth/signout` | session | `{ ok: true }` | Clears the session. The handler is on the profile branch. |
| POST | `/api/auth/password` | public | `{ ok: true }` | Body `{ username, password, mode: 'login' or 'register' }`. The handler is on the profile branch. |
| GET | `/api/blocks` | session | `{ blocked }` | People the caller has blocked. The handler is on the profile branch. |
| GET | `/api/reports` | session | `{ reports }` | Admin only. 404 otherwise. The handler is on the profile branch. |
| POST | `/api/reports/:id` | session | `{ ok: true }` | Body `{ action: 'hide' or 'dismiss' }`. Admin only. The handler is on the profile branch. |
| GET | `/api/people/:id` | public | `{ id, name }` | 404 if that person is gone. The handler is on the profile branch. |

`SessionUser` is `{ id, username, displayName, avatarUrl }`.

## Home and browse

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/home` | public | `HomePayload`. The handler is on the home-browse branch. |
| GET | `/api/nearby` | public | `NearbyPayload`. The handler is on the home-browse branch. |
| GET | `/api/places` | public | `CafePickPayload`. Optional `?q=`. The handler is on the home-browse branch. |
| POST | `/api/places` | session | `PlaceInput`. Returns `{ id }`. SSO account required. The handler is on the home-browse branch. |
| GET | `/api/places/:id` | public | `CafePayload`. The handler is on the home-browse branch. |
| POST | `/api/location` | public | Body `{ latitude, longitude }`. Sets the location cookie. Returns `{ ok: true }`. The handler is on the home-browse branch. |
| GET | `/api/feed` | public | Nearby feed when nobody is live. |
| GET | `/api/places/nearby` | public | Cafes near a point. |
| GET | `/api/places/refresh` | session | Refresh one Google place. Signed-in only. |
| POST | `/api/places/parking` | public | Parking note. |

## Postup, join, and host

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/postups?mine=1` | public | Caller's live postup and their projects. Signed out: `{ live: null, projects: [] }`. |
| POST | `/api/postups` | session | Create a postup. JSON, or multipart with an optional `photo`. `201 { postup: { id } }`. `409` `{ code: "already-live", live }` when the account is already live. |
| GET | `/api/postups/:id` | public | `PostupPage`. Ask mode hides the cafe, coordinates, and place from viewers who are not the owner and not approved. `?view=1` is the peek (`noTabs`). 404 when missing or blocked. |
| PATCH | `/api/postups/:id` | session | Host edits or ends it. |
| POST | `/api/postups/:id/photo` | session | Host spot photo. |
| POST | `/api/postups/:id/join` | session | Join, or ask to join. |
| DELETE | `/api/postups/:id/join` | session | Leave. |
| PATCH | `/api/postups/:id/requests/:rid` | session | Host approves or declines. |

## Inbox and social

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/postups/:id/messages` | session | Chat history. |
| POST | `/api/postups/:id/messages` | session | Send a message. |
| POST | `/api/follows` | session | Follow a person or a project. Body `{ targetType, targetId }`. |
| DELETE | `/api/follows` | session | Unfollow. Same body. |
| POST | `/api/notifications/read` | session | Mark notifications read. |

## Projects

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/projects` | public | `ProjectListPayload`. Optional `?filter=following` or `?filter=mine`. The handler is on the projects branch. |
| POST | `/api/projects` | session | Create a project. JSON, or multipart `name`, `type`, `short`, `cover`. |
| GET | `/api/projects/:id` | public | `ProjectPagePayload`. The handler is on the projects branch. |
| GET | `/api/projects/:id/postup` | public | `ProjectAttachPayload`. The handler is on the projects branch. |
| POST | `/api/projects/:id/postup` | session | Post up for a project. The handler is on the projects branch. |
| GET | `/api/projects/agent` | public | `ProjectBoardPayload`. The handler is on the projects branch. |
| POST | `/api/projects/:id/updates` | session | Post an update. |
| POST | `/api/projects/:id/images` | session | Upload an image. |
| POST | `/api/agent/projects?live=1` | agent `projects` | Create a project now, optional cover file. Without `live=1`, the same path still stages a review. |
| POST | `/api/agent/projects/:id/cover` | agent `projects` | Set the project cover image. Live. |
| POST | `/api/agent/projects/:id/updates` | agent `projects` or `status` | Post an update now (pitch, notes, optional image). |
| POST | `/api/agent/projects/:id/status` | agent `status` | Stage an update for review. It does not show on Projects until accepted. |

`POST /api/projects/:id/updates` body is `ProjectUpdateInput`:

- `pitch` (required): one line, at most 60 characters (`PITCH_MAX`). This is the line lists show. [M1051]
- `notes` (optional): longer text, stored as the update body.
- `title` (optional).

Response `{ update: ProjectUpdate }` with `201`. Errors are `{ error: string }`.

The column is `project_status.pitch` (`varchar(60)`, nullable for rows written before this field). Lists prefer pitch, then title, then body.

Agent writes use a bearer token from `POST /api/agent/tokens` (session). The body may include `scope` and `days`. With no `days`, the token lasts 1 hour. `days` is accepted only when `AGENT_TOKEN_MAX_DAYS` is set, and it cannot exceed that number. Scope `projects` can create and set a cover. Scope `projects` or `status` can post an update.

`GET /api/agent/tokens` lists the signed-in user's tokens (id, scope, expiry, revoked time). The secret is not returned. `DELETE /api/agent/tokens` revokes every active token. `DELETE` with `{ "id" }` revokes that one.

`POST /api/agent/projects?live=1` body matches the staged create (`name`, `type`, `shortDescription`, `description`) and may be multipart with a `cover` file. It inserts the project and returns `{ project, cover, live: true }` with `201`. Omit `live=1` and the same path still returns `202` with a pending `project_change`.

`POST /api/agent/projects/:id/cover` is multipart (`cover`, `file`, or `image`). The file is stored under `static/uploads/projects` and becomes the first markdown image in the description, which the project page uses as the thumbnail.

`POST /api/agent/projects/:id/updates` is JSON `{ pitch, notes?, title? }` or multipart with an `image` file. `pitch` uses `cleanPitch` (required, at most 60 characters). The image is stored under `static/uploads/updates` and embedded in the update body. Response `{ update, live: true }` with `201`. This is the path that shows on Projects without a review. `POST /api/agent/projects/:id/status` still stages a change.

## Profile and safety

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/blocks` | session | Block. |
| DELETE | `/api/blocks` | session | Unblock. |
| POST | `/api/reports` | session | Report a user, postup, message, or project. |

## Fake data

`npm run db:seed` fills the database in `DATABASE_URL`. It refuses a Neon URL. `npm run hub:services` runs it unless `FAKE_DATA=0`.

The seed is idempotent. It keeps Maya Chen live at Bean Theory in the launch area, a Corneria II update whose pitch is `Corneria II playable`, plus `Visible Seed Project` and hidden `HIDDEN-E2E-PROJECT`.
