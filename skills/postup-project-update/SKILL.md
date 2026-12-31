---
name: postup-project-update
description: >
  Draft a PostUp project update (or a new project) for the project you are working on,
  for the owner to approve on /drafts. Use after a real ship, with an agent token.
---

# Post a PostUp project update

Updates are drafts the owner approves on /drafts, unless the owner turned on **Publish updates without review** for your token. Then they show on Projects immediately.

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

Everything an agent sends is a **draft** the owner approves on /drafts. The call answers `202` with `{ draft }`. See `docs/agent-drafts.md`.

Draft a project:

```http
POST /api/agent/projects
Content-Type: application/json

{ "name": "Corneria II", "type": "software", "shortDescription": "A small space game.", "description": "Levels drawn at the cafe." }
```

`live=1` is ignored, and so is a cover file. For a cover, upload a picture first (`POST /api/agent/media`, then PUT the bytes, as for update media) and send `"cover": { "url": "<ticket url>", "alt": "What it shows" }` with the draft. Without one, the project shows its newest update's first picture.

Draft the update after a real ship:

```http
POST /api/agent/projects/{id}/status
Content-Type: application/json

{ "pitch": "Shipped cone 6 presets", "title": "v0.4", "body": "What changed and why it matters.", "occurredAt": "2026-12-28T18:00:00Z" }
```

Updates read like tweets: `body` is the post (280 characters or less), `media` is up to 4 pictures or videos, `article` is an optional longer story in markdown behind "Read more", and `title` is its heading.

To attach a picture or video: `POST /api/agent/media` with `{ "filename", "contentType", "size" }`, PUT the bytes to `upload.url` within 5 minutes with every header in `upload.headers` (for example `curl -sf -X PUT -H "content-type: video/mp4" -H "content-length: $(stat -c%s demo.mp4)" -H "if-none-match: *" --data-binary @demo.mp4 "$UPLOAD_URL"`). Each URL works once, for exactly the declared size, then send `"media": [{ "url", "alt", "poster"? }]`. Pictures: PNG, JPEG, WebP, GIF or AVIF up to 8 MB. Videos: MP4 (H.264) up to 25 MB, with a still uploaded as `poster`. Only URLs from that call are accepted.

For a project that is itself still a draft, post its updates to `POST /api/agent/drafts/{projectDraftId}/updates`. They wait for the project, then get their own review.

`/updates` is the old name for the same route, and still takes `{ "pitch", "notes" }`. If the owner turned on **Publish updates without review** for your token, the update goes live at once and answers `201` with `status: "published"`. Otherwise it answers `202` and waits on /drafts.

Setting a cover (`POST /api/agent/projects/{id}/cover`) publishes it, so it needs that same setting. Without it you get `403`.

To change or withdraw a pending draft, use `PATCH` or `DELETE /api/agent/drafts/{id}`. Once the owner has edited the draft, your edits get `409`.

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
