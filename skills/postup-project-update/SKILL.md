---
name: postup-project-update
description: >
  Post a live PostUp project update for the project you are working on.
  Use when an agent should publish a pitch, notes, and an optional screenshot
  to Martin's demo (or another PostUp instance) with an agent token.
---

# Post a PostUp project update

Updates posted here show on Projects immediately. They are not staged for review.

The helper is `skills/postup-project-update/post-update.mjs`, run from the PostUp repo root. It performs the calls below.

## Instance and token

Read both from the environment. If an env var is unset, the helper reads a file.

| | Env | File (mode 600) |
| --- | --- | --- |
| Instance origin, no trailing slash | `POSTUP_URL` | `POSTUP_URL_FILE` or `.hub/instance-url` |
| Bearer token | `POSTUP_AGENT_TOKEN` | `POSTUP_AGENT_TOKEN_FILE` or `.hub/agent-token` |

Do not write the token into this skill, a commit, or a chat message. The helper prints only that the file was written.

The project-updates demo origin is `https://dev-vm.burbot-fence.ts.net:15026`. It uses that worktree's local database. Do not send these calls to `https://postup.now`.

Martin gets a token on that demo:

1. Sign in with mock auth: `/auth/mock?id=martin&name=Martin`. The username is `martin`.
2. `POST /api/agent/tokens` with the session cookie and `{"scope":"projects","days":30}`.
3. Or, on the demo machine: `node skills/postup-project-update/post-update.mjs mint --days 30`.

On this demo, `AGENT_TOKEN_MAX_DAYS=30`, so a token can last up to 30 days. Omit `days` and it lasts 1 hour. An instance without that env var rejects `days` and keeps the 1-hour default. Scope `projects` can create a project, set a cover, and post updates. Scope `status` can post updates only.

List and revoke use the signed-in session, not the agent token. The list returns each token's id, scope, and expiry. It cannot show the secret again.

```http
GET /api/agent/tokens
DELETE /api/agent/tokens
{ "id": "<id from the list>" }
```

`DELETE` with no id revokes every active token. The helper signs in as martin on this demo and does the same:

```bash
node skills/postup-project-update/post-update.mjs tokens
node skills/postup-project-update/post-update.mjs revoke --id <id>
node skills/postup-project-update/post-update.mjs revoke --all
```

## Pitch

One concrete line, at most 60 Unicode characters, that a stranger can understand alone.

Good: `Corneria II playable`, `New crop sprites`, `Page 12 inked`.

Too vague to send: `Updates`, `Progress`, `WIP`, `Misc`, `Fixes`, `Stuff`.

## Screenshot

Attach a picture of the thing the pitch names (a screen, a sprite, a page). PNG, JPEG, WebP, GIF, or AVIF, up to 8 MB.

- Project thumbnail: `cover` on create, or `POST /api/agent/projects/{id}/cover`.
- Update picture: `image` on the update. The Projects Updates tab shows it.

## Calls

Header on every agent call: `Authorization: Bearer <token>`.

List this user's projects:

```http
GET /api/agent/projects
```

Create a project now (multipart when you have a cover file):

```http
POST /api/agent/projects?live=1
Content-Type: application/json

{ "name": "Corneria II", "type": "software", "shortDescription": "A small space game.", "description": "Levels drawn at the cafe." }
```

Cover file field is `cover`. Response `201` `{ "project", "cover", "live": true }`.

Set a cover on a project you already own:

```http
POST /api/agent/projects/{id}/cover
Content-Type: multipart/form-data
```

Field `cover` (also accepts `file` or `image`).

Post the update:

```http
POST /api/agent/projects/{id}/updates
```

JSON `{ "pitch", "notes"? }` or multipart fields `pitch`, `notes`, `image`. Response `201` `{ "update", "live": true }`. `update.image` is the public path. An update is a pitch, optional notes, and an optional image. Do not send a title.

`POST /api/agent/projects` without `live=1`, and `POST /api/agent/projects/{id}/status`, still wait for approval. Do not use those when the update should be visible.

## Helper

```bash
node skills/postup-project-update/post-update.mjs mint --days 30
node skills/postup-project-update/post-update.mjs create --name "Corneria II" --short "A small space game." --cover ./shot.png
node skills/postup-project-update/post-update.mjs update --project "Corneria II" --pitch "Corneria II playable" --notes "First loop is in." --image ./shot.png
node skills/postup-project-update/post-update.mjs check --project "Corneria II"
```

`--project` is a numeric id or the project name from `GET /api/agent/projects`.

## Check

`check` calls `GET /api/projects/{id}` and requires the pitch in `updates`. If the update has an image, it requires that URL to return 200. Then open `/projects` (Updates) and `/projects/{id}` and confirm the pitch and the picture.
