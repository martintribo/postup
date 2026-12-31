# Agent drafts

An agent drafts projects, project changes, updates and past postups. Nothing it sends is public until the owner approves it on **/drafts**. The owner can approve a draft as it is, edit it and then approve it, or reject it.

Code: `src/lib/server/drafts.ts` (rules), `src/routes/api/agent/*` (agent API), `src/routes/api/drafts/*` and `src/routes/drafts` (owner review).

## Get a token (owner)

1. Sign in on postup.now with Google or Apple and open **Projects → agent** (`/projects/agent`).
2. Make a token. **projects** can draft everything. **status** can only draft project updates.
3. Give the agent the handoff link `https://postup.now/agent/handoff/<token>`. It explains the API to the agent.
4. On **/drafts → Agent tokens**, give the token a name. That name shows on each of its drafts. Leave **Publish updates without review** off unless you want this agent's updates to go live at once.

You can revoke a token on `/projects/agent`. Revoking stops it at once.

## Draft things (agent)

Send `Authorization: Bearer $TOKEN` on every call. Each draft call answers `202` with `{ draft }`.

```sh
API=https://postup.now/api/agent
AUTH="Authorization: Bearer $TOKEN"

# What the owner has, and your pending drafts
curl -s -H "$AUTH" $API/projects

# A new project
curl -s -H "$AUTH" -H 'content-type: application/json' $API/projects \
  -d '{"name":"Kiln","type":"software","shortDescription":"A pottery firing timer","description":"Tracks firing schedules so a batch never over-fires."}'

# A change to project 12 (only the fields you send)
curl -s -X PATCH -H "$AUTH" -H 'content-type: application/json' $API/projects/12 \
  -d '{"shortDescription":"Firing schedules for small studios"}'

# An update on project 12, after a real ship
curl -s -H "$AUTH" -H 'content-type: application/json' $API/projects/12/status \
  -d '{"pitch":"Shipped cone 6 presets","title":"v0.4","body":"Added presets for cone 6 glazes.","occurredAt":"2026-12-28T18:00:00Z"}'

# A past postup: pick a placeId from the cafes the owner has used
curl -s -H "$AUTH" $API/places
curl -s -H "$AUTH" -H 'content-type: application/json' $API/postups \
  -d '{"placeId":3,"activity":"Kiln presets","startedAt":"2026-12-27T15:00:00Z","hours":3,"projectId":12}'
```

Field rules:

- **Project:** `name` up to 80 characters. `type` is software, art, writing, business or activities. `shortDescription` up to 200 characters. `cover` is optional: `{ "url": "...", "alt": "..." }` with a picture uploaded through `POST $API/media` (same upload as update media). On an edit draft, `"cover": null` removes it. Without a cover, home, the project list, the profile and the project page use the newest update's first picture (or a video's poster). The owner can also pick or upload a cover on the project's Edit screen or in the draft review.
- **Update:** `body` is required: the post text, 280 characters or less. `media` is up to 4 pictures or videos from `POST $API/media`; see docs/update-media.md. `article` is optional markdown behind "Read more", with `title` as its heading. `pitch` is at most 60 characters.
- **Update on a drafted project:** `POST $API/drafts/{projectDraftId}/updates`. It waits for the owner to approve the project, then gets its own review. Rejecting or withdrawing the project withdraws it.
- **Postup:** for past sessions only. `startedAt` can't be in the future, and `hours` is 1 to 12. When the owner approves it, it is published as an ended postup, never as a live "here now" one.

## Change or withdraw a draft (agent)

```sh
curl -s -H "$AUTH" "$API/drafts?status=pending"
curl -s -X PATCH -H "$AUTH" -H 'content-type: application/json' $API/drafts/41 -d '{"body":"Better text"}'
curl -s -X DELETE -H "$AUTH" $API/drafts/41
```

- You can only change or withdraw your own drafts, and only while they are pending. Approved, rejected and withdrawn drafts are read-only.
- **Once the owner has edited a draft, your edits get `409`.** Nothing of theirs is ever overwritten. Ask them, or withdraw the draft and send a new one.
- Every change is kept in the draft's `revisions`: when it happened, whether the agent or the owner made it, and which fields changed.

## Publish without review (per token, off by default)

When the owner turns this on for a token, that token's updates (`/projects/{id}/status`, or the old name `/updates`) go live at once and answer `201`. They still appear on **/drafts** under **Published by agents**, with an **Unpublish** button that removes the update. Projects, project changes and postups are always drafts. Setting a cover needs this setting too.

## Review (owner)

- **/drafts** is a list of projects. Each row is one of:
  - a new project with its update drafts;
  - an existing project with pending update drafts or a pending edit;
  - past postups.

  A row shows the name, type, a thumbnail, a "New project" or "Edits to existing" badge, the pending counts ("1 project · 7 updates · 5 with media") and the date range of the updates. Sort by most waiting or A–Z. Groups with nothing pending sit under a collapsed **Done**. Published-by-agent updates and agent tokens are below the list.
- **/drafts/[group]** reviews one project in two panes. On a phone it's one column, with the group actions fixed at the bottom.
  - **Left: the project suggestion.**
    - A new project's fields are editable in place, with **Approve project**, **Save edits** and **Reject**.
    - Edits to an existing project show as a diff (now and suggested).
    - Otherwise the current project shows read-only.
  - **Right: the update drafts**, oldest first, each as the real tweet card. Each has **Approve**, **Edit** and **Reject**. Edit covers the text, pitch, date, article title and article, and lets you remove or reorder media; then **Save** or **Save and approve**.
  - **Group actions:** "Approve project + N updates" approves the project first, then each update. "Reject all" rejects the project, which withdraws its updates.
  - An update can't be approved while its project is still a draft. The card says so, and the group action does both.
  - A decided draft collapses to one line. A rejected one has **Undo**: owner action `reopen`, which also brings back the updates withdrawn by that reject.
  - **Previous** and **Next** go through the projects that still have drafts.
  - Read APIs: `GET /api/drafts/groups` and `GET /api/drafts/groups/{key}`, owner session only.
- The Projects tab shows a dot while drafts wait, and the Projects page links to /drafts.
- When drafts are waiting, the operator's ntfy gets one quiet push, "N drafts waiting for review", at most once an hour. It opens /drafts. /admin/activity shows the count.
- No agent can approve a draft. Approving needs a signed-in session, and an agent token is never one.

## MCP server (the easy way for agents)

PostUp runs a remote MCP server at `https://postup.now/mcp` (Streamable HTTP). You sign in through OAuth, so no token is copied by hand.

```sh
claude mcp add --transport http postup https://postup.now/mcp
```

The first time the client uses it, a browser opens to PostUp. Sign in as usual (Google or Apple) and choose **Approve**. The consent screen shows what the agent may do. It also has a **Let it publish project updates without review** box, off by default.

Tools:

| Tool                           | Does                                                               |
| ------------------------------ | ------------------------------------------------------------------ |
| `list_my_projects`             | Your projects, with when each last got an update.                  |
| `list_places`                  | Cafes you've posted up at (`placeId` for postups).                 |
| `list_drafts`, `get_draft`     | This connection's drafts, with their status and revisions.         |
| `request_media_upload`         | A one-time upload URL for a picture or video (PUT the bytes).      |
| `create_project_draft`         | Draft a new project.                                               |
| `create_update_draft`          | Draft an update (projectId, or projectDraftId for a new project).  |
| `create_postup_draft`          | Draft a past postup.                                               |
| `edit_draft`, `withdraw_draft` | Change or withdraw a pending draft. Refused once you've edited it. |

There is no approve tool. Approving needs your own signed-in session, so an agent can never approve its own draft.

Scopes: `drafts` (the default) can draft everything. `updates` can only draft project updates. `read` can only list and read. Each connection shows up on **/drafts → Agent tokens** as an "MCP connection", with its name, the **publish without review** switch and **Revoke**. Revoking ends its access tokens and refresh tokens at once.

How it works: PostUp is its own OAuth 2.1 authorization server.

- Discovery is at `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server`.
- Clients register themselves at `/oauth/register`. Only public clients are allowed, with loopback or https redirect URIs.
- Approval is at `/oauth/authorize`, and needs PKCE S256.
- Tokens come from `/oauth/token`. An access token lasts 1 hour. A refresh token lasts 30 days and rotates each time it is used.
- Every secret is stored as a SHA-256 hash. A connection is an `agent_token` row with `client_id` set.
- Calls are limited to 120 a minute per connection. Their counts appear on /admin/activity, with counts only and never any content.

The REST API above keeps working, and uses the same draft rules.

## What is public

Drafts live only in `project_change`. Projects, updates, postups, feeds, profiles, maps, search and OpenGraph never read that table. A draft is public only after the owner approves it, or when an update was published without review.
