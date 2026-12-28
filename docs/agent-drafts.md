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

- **Project:** `name` up to 80 characters. `type` is software, art, writing, business or activities. `shortDescription` up to 200 characters.
- **Update:** `body` is required. `pitch` is at most 60 characters.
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

- **/drafts** lists your pending drafts. Each shows the token's name, when it was made, whether it was "edited by agent" or "edited by you", and a preview. Choose **Approve**, **Edit** (then **Save** or **Save and approve**), or **Reject**.
- The Projects tab shows a dot while drafts wait, and the Projects page links to /drafts.
- When drafts are waiting, the operator's ntfy gets one quiet push, "N drafts waiting for review", at most once an hour. It opens /drafts. /admin/activity shows the count.
- No agent can approve a draft. Approving needs a signed-in session, and an agent token is never one.

## What is public

Drafts live only in `project_change`. Projects, updates, postups, feeds, profiles, maps, search and OpenGraph never read that table. A draft is public only after the owner approves it, or when an update was published without review.
