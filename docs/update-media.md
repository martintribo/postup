# Updates with pictures and videos

A project update reads like a tweet. It shows the project and date, the post text, up to 4 pictures or videos, and an optional article behind **Read more**.

Code:
- `src/lib/server/media.ts`: uploads and checks.
- `src/lib/server/media-rules.ts`: pure rules: types, magic bytes, sizes, metadata stripping, MP4.
- `src/lib/server/storage.ts`: R2 or local disk.
- `src/lib/server/update-view.ts`: a row as a card.
- `src/lib/components/ui/UpdateCard.svelte` and `MediaPick.svelte`: the card and the picker.

## Fields

`project_status` gained two columns in drizzle/0006:

| Field | Shown as |
| --- | --- |
| `body` | The tweet text. The composer and agents keep it to 280 characters. Longer old text is cut at 280 on the card, and Read more shows the rest. |
| `media` (jsonb) | Up to 4 `{ url, kind: 'image' \| 'video', width, height, alt, poster? }`. Width and height reserve space, so nothing shifts as media loads. |
| `article` (text) | Optional long form in markdown. It opens in place under Read more. `title` is its heading and appears only there. |
| `pitch` | The one line for lists: home "Building" rows, notifications, and the share text. On the card it shows as a bold lead line above the text, unless the text already starts with it. |

Older rows kept their pictures as `![](url)` inside `body`. The card turns those into media and takes them out of the text, so nothing old needs rewriting.

The card is used on:
- the project page;
- the Projects → Updates tab;
- /nearby, for update items in the feed;
- profiles, under "Recent updates";
- /drafts, as the preview of an update draft.

Home's "Building" list stays as one-line rows, using the pitch.

## Upload flow

1. The client asks for a ticket. Owners use `POST /api/media/uploads`. Agents use `POST /api/agent/media` or the MCP tool `request_media_upload`. The body is `{ filename, contentType, size }`.
   - The server checks that the user signed in with Google or Apple, then the type and the size, then the daily budgets (UTC day):
     - per user: `UPLOAD_USER_DAILY` (50), or `UPLOAD_ADMIN_DAILY` (200) for ADMIN_USERNAMES;
     - site-wide: `UPLOAD_DAILY_MAX` (1000 uploads) and `UPLOAD_DAILY_MB` (5120 declared MB). Past either, uploads answer 503 "paused" until midnight UTC, and the operator gets one ntfy push a day.
   - It answers with `{ url, upload: { method: 'PUT', url, headers } }`.
2. The client PUTs the bytes to `upload.url` with every header in `upload.headers`, within 5 minutes.
   - With R2 this is a presigned URL. The signature covers the content type, the exact content-length (any other size gets 403) and `if-none-match: *`, so the URL writes the key once (a second PUT gets 412). The bytes never pass through a Vercel function, so the 4.5 MB body limit doesn't apply.
   - On a hub the URL is `/api/media/put/{id}?ticket=…`, which works once and only for the declared size.
3. The update or draft sends `media: [{ url, alt?, poster? }]`. The first time a URL is used, `verifyMedia` checks it:
   - the URL must be under this environment's base and belong to one of this user's own uploads;
   - HEAD for the size and stored type;
   - a ranged GET of the first 64 bytes, where the magic bytes must match the declared type;
   - images: a full read that strips EXIF/GPS, XMP, IPTC, comments and PNG text chunks without re-encoding, then writes the clean bytes back to the same random key. JPEG keeps a minimal EXIF holding only the orientation, so portrait phone photos stay upright, and ICC colour profiles stay. An AVIF that carries Exif or XMP is refused. GIF has no EXIF.
   - videos: the MP4 index (`moov`) is read with ranged GETs, and the video must be H.264 (`avc1`/`avc3`).

   A file that fails is deleted, and its row is marked `rejected` with the reason. A file that passes is `ready`, and later uses read the stored result.

The composer uploads each file as soon as it is picked. For a video it also grabs a still frame in the browser and uploads it as the poster. Agents make a poster with `ffmpeg -i demo.mp4 -frames:v 1 poster.jpg`.

Cleanup runs daily in the summary cron (`src/lib/server/media-cleanup.ts`). It deletes, file and row:
- uploads never attached within 24 hours;
- files verifyMedia refused;
- ready files older than 7 days that no published update and no pending or applied draft uses (for example only rejected or withdrawn drafts).

The daily ntfy summary adds uploads today, MB stored and files cleaned up.

Limits: pictures (PNG, JPEG, WebP, GIF, AVIF) up to 8 MB. Videos (MP4, H.264) up to 25 MB. They play muted and inline, with controls.

## Storage

Each environment writes to its own bucket. Uploads are on only where a file has a home: R2 when all five R2 settings are set, or local disk on a hub that isn't on Vercel. Without either, uploads are off, the session says `uploads: false`, and the pickers hide.

| Env | Meaning |
| --- | --- |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | The bucket this environment writes to (S3 API, signed with aws4fetch) |
| `R2_PUBLIC_BASE` | Public base URL of that bucket. Stored media URLs are `<base>/media/<random>.<ext>`. |
| `R2_READ_BASES` | Optional, comma-separated: other buckets' bases that may be shown and attached again but are never written. Nonprod sets it to the prod base, because staging and dev rows are copied from prod. Prod leaves it empty, so it never accepts a nonprod URL. |

Buckets:
- `postup-media` is prod, used by Vercel Production.
- `postup-media-nonprod` is used by Preview and by hubs with R2 configured.

Both are public through r2.dev, and their CORS rules allow PUT from postup.now and the preview origins.

Form posts of a single photo (project covers, postup photos, the old update form) go through `saveImage`, which uses the same storage and the same magic-byte and metadata checks.

Real-R2 check (nonprod only, never prod keys):

```sh
set -a; . ~/.agenthub/library/postup-r2-nonprod.env; set +a
R2_SMOKE=1 npx vitest run --project server src/lib/server/storage-r2.spec.ts
```

## Drafts and agents

Update drafts carry `media` and `article`. They are checked the same way when the draft is made, and again when it is approved. On /drafts, each picture or video in a pending update has a remove button. Approving publishes the rest.

An update can be drafted for a project that is still a draft. Use MCP `create_update_draft` with `projectDraftId`, or `POST /api/agent/drafts/{projectDraftId}/updates`.
- The update waits on that project draft. The server refuses to approve it first, with 409 `project_draft_pending`.
- Approving the project gives the update its project id. It stays pending for its own review.
- Rejecting or withdrawing the project withdraws its updates, with a note in their revisions.
- Editing the project keeps them attached.
- /drafts groups the project with its updates and offers **Approve project and N updates**.
- An auto-publish token still drafts these, because there is no project to publish to yet.
