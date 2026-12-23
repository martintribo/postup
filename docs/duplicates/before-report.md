# Duplicate functions (before)

Functions described: 522 of 522.
Clustering: TF-IDF cosine similarity on the stored descriptions, threshold 0.52.
Groups with two or more copies: 88.

| Kind | Groups |
| --- | --- |
| Identical | 3 |
| Same shape | 6 |
| Edited copy | 9 |
| Same job | 70 |
| Not a duplicate | 0 |

## Build JSON handoff instructions for a projects-scoped agent token.

- Kind: Same job
- Copies: 4
- Removable lines: 165
- Suggested home: src/lib
- Keep: src/routes/agent/handoff/[token]/+server.ts:statusMarkdown:199
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `projectsJson` at `src/routes/agent/handoff/[token]/+server.ts:31` (41 lines)
- Copy: `projectsMarkdown` at `src/routes/agent/handoff/[token]/+server.ts:73` (83 lines)
- Copy: `statusJson` at `src/routes/agent/handoff/[token]/+server.ts:157` (41 lines)
- Keep this one: `statusMarkdown` at `src/routes/agent/handoff/[token]/+server.ts:199` (101 lines)

## Join update notes with an optional markdown image

- Kind: Edited copy
- Copies: 2
- Removable lines: 68
- Suggested home: src/lib/server/agent-live.ts
- Keep: src/lib/server/agent-live.ts:notesWithImage:20
- Action: consolidated
- What differs: The owner update route inlines the same join that notesWithImage already implements.
- Recommendation: Call notesWithImage from the owner update route.

- Keep this one: `notesWithImage` at `src/lib/server/agent-live.ts:20` (3 lines)
- Copy: `POST` at `src/routes/api/projects/[id]/updates/+server.ts:9` (68 lines)

## Stage a pending update to a project owned by the agent token's user.

- Kind: Same job
- Copies: 2
- Removable lines: 56
- Suggested home: src/routes/api/agent/projects/[id]/+server.ts
- Keep: src/routes/api/agent/projects/+server.ts:POST:62
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `PATCH` at `src/routes/api/agent/projects/[id]/+server.ts:9` (56 lines)
- Keep this one: `POST` at `src/routes/api/agent/projects/+server.ts:62` (103 lines)

## Create a live project for an agent, optionally saving a cover image into

- Kind: Same job
- Copies: 2
- Removable lines: 55
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/agent-live.ts:createLiveProject:26
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `createLiveProject` at `src/lib/server/agent-live.ts:26` (35 lines)
- Copy: `POST` at `src/routes/api/projects/+server.ts:23` (55 lines)

## Submit a username and password to log in or register.

- Kind: Same job
- Copies: 2
- Removable lines: 44
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:passwordAuth:103
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `passwordAuth` at `src/lib/api/client.ts:103` (6 lines)
- Copy: `POST` at `src/routes/api/auth/password/+server.ts:17` (44 lines)

## Open the native share sheet for a link, or copy the absolute URL and bri

- Kind: Same job
- Copies: 6
- Removable lines: 39
- Suggested home: src/lib
- Keep: src/lib/components/ShareButton.svelte:share:5
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `share` at `src/lib/components/ShareButton.svelte:5` (14 lines)
- Copy: `copy` at `src/lib/components/sheets/ShareSheet.svelte:10` (5 lines)
- Copy: `shareLink` at `src/lib/share.ts:2` (13 lines)
- Copy: `copy` at `src/routes/postups/[id]/+page.svelte:136` (5 lines)
- Copy: `copyMsg` at `src/routes/postups/[id]/chat/+page.svelte:65` (6 lines)
- Copy: `copyHandoff` at `src/routes/projects/agent/+page.svelte:150` (10 lines)

## Fetch the signed-in poster's live postup and projects.

- Kind: Same job
- Copies: 2
- Removable lines: 35
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getHostContext:331
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getHostContext` at `src/lib/api/client.ts:331` (3 lines)
- Copy: `GET` at `src/routes/api/postups/+server.ts:14` (35 lines)

## Fetch the signed-in person's activity notifications.

- Kind: Same job
- Copies: 2
- Removable lines: 33
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getActivity:145
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getActivity` at `src/lib/api/client.ts:145` (3 lines)
- Copy: `GET` at `src/routes/api/activity/+server.ts:10` (33 lines)

## Upload a spot photo for an existing postup.

- Kind: Same job
- Copies: 3
- Removable lines: 29
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:uploadPostupPhoto:363
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `uploadPostupPhoto` at `src/lib/api/client.ts:363` (9 lines)
- Copy: `POST` at `src/routes/api/postups/[id]/photo/+server.ts:10` (21 lines)
- Copy: `uploadSpot` at `src/routes/postups/[id]/+page.svelte:125` (8 lines)

## Ask an admin action to hide or dismiss one report.

- Kind: Same job
- Copies: 4
- Removable lines: 28
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/safety.ts:resolveReport:49
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `resolveReport` at `src/lib/api/client.ts:129` (7 lines)
- Keep this one: `resolveReport` at `src/lib/server/safety.ts:49` (11 lines)
- Copy: `act` at `src/routes/admin/reports/+page.svelte:8` (10 lines)
- Copy: `POST` at `src/routes/api/reports/[id]/+server.ts:6` (11 lines)

## Build a Postgres-backed paid cache, spend, and refresh-slot store.

- Kind: Same job
- Copies: 2
- Removable lines: 28
- Suggested home: src/lib/server
- Keep: src/lib/server/paid-db.ts:paidDbStore:31
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `paidDbStore` at `src/lib/server/paid-db.ts:31` (73 lines)
- Copy: `memoryPaidStore` at `src/lib/server/paid.ts:59` (28 lines)

## Fetch one cafe page payload.

- Kind: Same job
- Copies: 5
- Removable lines: 26
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getCafe:214
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getCafe` at `src/lib/api/client.ts:214` (3 lines)
- Copy: `getProject` at `src/lib/api/client.ts:239` (3 lines)
- Copy: `GET` at `src/routes/api/places/[id]/+server.ts:6` (5 lines)
- Copy: `GET` at `src/routes/api/projects/[id]/+server.ts:5` (7 lines)
- Copy: `load` at `src/routes/postups/[id]/+page.ts:8` (11 lines)

## Build a SQL expression for miles between a point and latitude/longitude 

- Kind: Same job
- Copies: 5
- Removable lines: 26
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/location.ts:haversineDistance:28
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `milesSql` at `src/lib/server/browse-view.ts:26` (3 lines)
- Keep this one: `haversineDistance` at `src/lib/server/location.ts:28` (9 lines)
- Copy: `milesApart` at `src/routes/+page.svelte:58` (9 lines)
- Copy: `milesTo` at `src/routes/places/[id]/+page.svelte:22` (5 lines)
- Copy: `milesBetween` at `src/routes/post/+page.svelte:112` (9 lines)

## Session payload across the HTTP boundary

- Kind: Same job
- Copies: 2
- Removable lines: 26
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getSession:75
- Action: leave
- What differs: The client wrapper calls the route. The route builds the payload.
- Recommendation: Leave layered client and server functions. They are not duplicate implementations.

- Keep this one: `getSession` at `src/lib/api/client.ts:75` (3 lines)
- Copy: `GET` at `src/routes/api/session/+server.ts:13` (26 lines)

## Upload an image into a project description placeholder.

- Kind: Same job
- Copies: 2
- Removable lines: 25
- Suggested home: src/routes/api/projects/[id]/images/+server.ts
- Keep: src/routes/api/projects/[id]/images/+server.ts:POST:38
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `POST` at `src/routes/api/projects/[id]/images/+server.ts:38` (71 lines)
- Copy: `uploadPlaceholder` at `src/routes/projects/agent/+page.svelte:68` (25 lines)

## Approve, decline, or remove a join request on a postup.

- Kind: Same job
- Copies: 4
- Removable lines: 24
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/join.ts:decide:72
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `decideJoin` at `src/lib/api/client.ts:190` (11 lines)
- Keep this one: `decide` at `src/lib/server/join.ts:72` (19 lines)
- Copy: `PATCH` at `src/routes/api/postups/[id]/requests/[rid]/+server.ts:6` (12 lines)
- Copy: `decide` at `src/routes/postups/[id]/+page.svelte:91` (1 lines)

## Ask a signed-out visitor to sign in, otherwise follow the postup host.

- Kind: Same job
- Copies: 4
- Removable lines: 24
- Suggested home: src/lib
- Keep: src/routes/p/[id]/+page.svelte:follow:23
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `follow` at `src/routes/p/[id]/+page.svelte:23` (15 lines)
- Copy: `onJoin` at `src/routes/postups/[id]/+page.svelte:96` (9 lines)
- Copy: `follow` at `src/routes/postups/[id]/+page.svelte:105` (6 lines)
- Copy: `toggleFollow` at `src/routes/projects/[id]/+page.svelte:23` (9 lines)

## Search stored cafes by name or address, optionally near a point.

- Kind: Same job
- Copies: 3
- Removable lines: 24
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/browse-view.ts:searchPlaces:263
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `searchPlaces` at `src/lib/api/client.ts:308` (12 lines)
- Keep this one: `searchPlaces` at `src/lib/server/browse-view.ts:263` (13 lines)
- Copy: `GET` at `src/routes/api/places/search/+server.ts:12` (12 lines)

## Post a live project update with a validated pitch, notes, and optional i

- Kind: Same job
- Copies: 2
- Removable lines: 23
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/agent-live.ts:postLiveUpdate:93
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `postLiveUpdate` at `src/lib/server/agent-live.ts:93` (63 lines)
- Copy: `submit` at `src/routes/projects/[id]/update/+page.svelte:16` (23 lines)

## Load a public invite page and optionally follow the host after sign-in.

- Kind: Edited copy
- Copies: 2
- Removable lines: 23
- Suggested home: src/lib
- Keep: src/routes/p/[id]/+page.ts:load:14
- Action: review
- What differs: The copies share most tokens (lowest pairwise overlap 0.60) but the source was edited.

- Keep this one: `load` at `src/routes/p/[id]/+page.ts:14` (26 lines)
- Copy: `load` at `src/routes/projects/[id]/+page.ts:14` (23 lines)

## Follow or unfollow a person or project.

- Kind: Same job
- Copies: 5
- Removable lines: 20
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/profile.ts:setFollow:52
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `setFollow` at `src/lib/api/client.ts:182` (7 lines)
- Keep this one: `setFollow` at `src/lib/server/profile.ts:52` (13 lines)
- Copy: `handle` at `src/routes/api/follows/+server.ts:5` (11 lines)
- Copy: `POST` at `src/routes/api/follows/+server.ts:16` (1 lines)
- Copy: `DELETE` at `src/routes/api/follows/+server.ts:17` (1 lines)

## Create a project, sending multipart when a cover image is attached.

- Kind: Same job
- Copies: 2
- Removable lines: 18
- Suggested home: src/lib
- Keep: src/lib/api/client.ts:createProject:251
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `createProject` at `src/lib/api/client.ts:251` (24 lines)
- Copy: `createPostup` at `src/lib/api/client.ts:344` (18 lines)

## Accept or reject a staged agent change and apply it when accepted.

- Kind: Same job
- Copies: 2
- Removable lines: 18
- Suggested home: src/routes/api/projects/changes/[id]/+server.ts
- Keep: src/routes/api/projects/changes/[id]/+server.ts:POST:15
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `POST` at `src/routes/api/projects/changes/[id]/+server.ts:15` (135 lines)
- Copy: `reviewChange` at `src/routes/projects/agent/+page.svelte:166` (18 lines)

## Turn a timestamp into a short relative label: minutes ago, hours ago, ea

- Kind: Edited copy
- Copies: 4
- Removable lines: 17
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/components/NearbyFeed.svelte:rel:28
- Action: review
- What differs: The copies share most tokens (lowest pairwise overlap 0.67) but the source was edited.

- Keep this one: `rel` at `src/lib/components/NearbyFeed.svelte:28` (8 lines)
- Copy: `relTime` at `src/lib/server/feed.ts:101` (8 lines)
- Copy: `ago` at `src/routes/activity/+page.svelte:26` (8 lines)
- Copy: `ago` at `src/routes/postups/[id]/+page.svelte:57` (1 lines)

## Fetch the agent review board of projects and pending changes.

- Kind: Same job
- Copies: 3
- Removable lines: 17
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getProjectBoard:247
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getProjectBoard` at `src/lib/api/client.ts:247` (3 lines)
- Copy: `GET` at `src/routes/api/projects/agent/+server.ts:6` (3 lines)
- Copy: `load` at `src/routes/projects/agent/+page.ts:6` (14 lines)

## Return the signed-in user's chat list when chat is enabled.

- Kind: Same job
- Copies: 3
- Removable lines: 17
- Suggested home: src/routes/api/inbox/+server.ts
- Keep: src/routes/postups/[id]/chat/+page.ts:load:9
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `GET` at `src/routes/api/inbox/+server.ts:8` (7 lines)
- Copy: `guard` at `src/routes/api/postups/[id]/messages/+server.ts:8` (10 lines)
- Keep this one: `load` at `src/routes/postups/[id]/chat/+page.ts:9` (14 lines)

## Build an error that carries an HTTP status, message, optional machine co

- Kind: Same job
- Copies: 5
- Removable lines: 16
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/api/client.ts:constructor:42
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `constructor` at `src/lib/api/client.ts:42` (7 lines)
- Copy: `constructor` at `src/lib/server/chat.ts:9` (3 lines)
- Copy: `constructor` at `src/lib/server/join.ts:9` (3 lines)
- Copy: `constructor` at `src/lib/server/postup-manage.ts:54` (3 lines)
- Copy: `constructor` at `src/lib/server/postup-page.ts:12` (7 lines)

## Format a mile distance for display

- Kind: Edited copy
- Copies: 5
- Removable lines: 15
- Suggested home: src/lib/format.ts
- Keep: src/lib/server/browse-view.ts:distLabel:30
- Action: partial
- What differs: places miles returns Here under 0.1 and rounds at 10+. miLabel always uses one decimal at 10+. distLabel returns empty for null and lowercase here. invite milesLabel never says Here.
- Recommendation: Consolidate only the identical places miles copies. Leave the other formatters: merging them would change visible text.

- Copy: `milesLabel` at `src/lib/components/profile/invite-view.ts:45` (4 lines)
- Keep this one: `distLabel` at `src/lib/server/browse-view.ts:30` (5 lines)
- Copy: `miles` at `src/routes/places/+page.svelte:8` (4 lines)
- Copy: `miles` at `src/routes/places/add/+page.svelte:16` (4 lines)
- Copy: `miLabel` at `src/routes/post/+page.svelte:121` (3 lines)

## Turn a timestamp into Today, Yesterday, a weekday, or a short month and 

- Kind: Same job
- Copies: 3
- Removable lines: 15
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/projects-view.ts:dayLabel:64
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `day` at `src/lib/components/inbox/ProfileScreen.svelte:47` (8 lines)
- Copy: `whenLabel` at `src/lib/components/profile/invite-view.ts:37` (7 lines)
- Keep this one: `dayLabel` at `src/lib/server/projects-view.ts:64` (9 lines)

## Fetch the people the signed-in user has blocked.

- Kind: Same job
- Copies: 3
- Removable lines: 14
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/safety.ts:blockedSet:11
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `listBlocked` at `src/lib/api/client.ts:110` (3 lines)
- Keep this one: `blockedSet` at `src/lib/server/safety.ts:11` (5 lines)
- Copy: `GET` at `src/routes/api/blocks/+server.ts:9` (11 lines)

## Fetch open reports for an admin.

- Kind: Same job
- Copies: 2
- Removable lines: 14
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:listReports:125
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `listReports` at `src/lib/api/client.ts:125` (3 lines)
- Copy: `GET` at `src/routes/api/reports/+server.ts:9` (14 lines)

## Remove a block on one person.

- Kind: Same job
- Copies: 3
- Removable lines: 13
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:unblockPerson:114
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `unblockPerson` at `src/lib/api/client.ts:114` (3 lines)
- Copy: `blockPerson` at `src/lib/api/client.ts:202` (3 lines)
- Copy: `POST` at `src/routes/api/blocks/+server.ts:21` (10 lines)

## Fetch a public profile page payload by username.

- Kind: Same job
- Copies: 2
- Removable lines: 13
- Suggested home: src/lib
- Keep: src/lib/api/client.ts:getProfilePage:161
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getProfilePage` at `src/lib/api/client.ts:161` (3 lines)
- Copy: `load` at `src/routes/u/[username]/+page.ts:8` (13 lines)

## Fetch chat messages for a postup after a given message id.

- Kind: Same job
- Copies: 2
- Removable lines: 12
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getChat:153
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getChat` at `src/lib/api/client.ts:153` (3 lines)
- Copy: `GET` at `src/routes/api/postups/[id]/messages/+server.ts:20` (12 lines)

## Read neighborhood, locality, and district from Mapbox v5 or v6 reverse-g

- Kind: Same job
- Copies: 2
- Removable lines: 12
- Suggested home: src/lib/server
- Keep: src/lib/server/geocode.ts:readReverseGeocode:13
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `readReverseGeocode` at `src/lib/server/geocode.ts:13` (29 lines)
- Copy: `fetchFresh` at `src/lib/server/location.ts:48` (12 lines)

## Load the home payload, optionally overriding coordinates, and fall back 

- Kind: Same job
- Copies: 2
- Removable lines: 12
- Suggested home: src/lib
- Keep: src/routes/+page.ts:load:9
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `load` at `src/routes/+page.ts:9` (21 lines)
- Copy: `load` at `src/routes/nearby/+page.ts:8` (12 lines)

## Clear the signed-in session cookie.

- Kind: Same job
- Copies: 3
- Removable lines: 11
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/auth.ts:deleteSessionTokenCookie:94
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `deleteSessionTokenCookie` at `src/lib/server/auth.ts:94` (8 lines)
- Copy: `POST` at `src/routes/api/auth/signout/+server.ts:6` (5 lines)
- Copy: `DELETE` at `src/routes/api/me/+server.ts:65` (6 lines)

## Find a cafe by Google place id, or insert one and return its id.

- Kind: Same job
- Copies: 2
- Removable lines: 11
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/postups.ts:upsertGooglePlace:13
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `upsertGooglePlace` at `src/lib/server/postups.ts:13` (12 lines)
- Copy: `fetchGoogle` at `src/routes/api/places/refresh/+server.ts:134` (11 lines)

## Save the edited display name and bio, then reload the profile.

- Kind: Same job
- Copies: 2
- Removable lines: 10
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/components/inbox/ProfileScreen.svelte:save:88
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `save` at `src/lib/components/inbox/ProfileScreen.svelte:88` (14 lines)
- Copy: `updateSettings` at `src/lib/server/profile.ts:66` (10 lines)

## Create a random URL-safe token from 18 random bytes.

- Kind: Edited copy
- Copies: 3
- Removable lines: 9
- Suggested home: src/lib/server
- Keep: src/lib/server/auth.ts:generateSessionToken:19
- Action: review
- What differs: The copies share most tokens (lowest pairwise overlap 0.73) but the source was edited.

- Keep this one: `generateSessionToken` at `src/lib/server/auth.ts:19` (5 lines)
- Copy: `generateAnonymousSessionToken` at `src/lib/server/auth.ts:104` (5 lines)
- Copy: `generateAgentToken` at `src/lib/server/auth.ts:153` (4 lines)

## Load the Google places library and mark the details card ready or failed

- Kind: Same job
- Copies: 3
- Removable lines: 8
- Suggested home: src/lib
- Keep: src/lib/components/ui/GCard.svelte:load:11
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `load` at `src/lib/components/ui/GCard.svelte:11` (8 lines)
- Copy: `watch` at `src/lib/components/ui/GCard.svelte:19` (7 lines)
- Copy: `fail` at `src/lib/components/ui/GCard.svelte:21` (1 lines)

## Fetch a person's display name by id.

- Kind: Same job
- Copies: 2
- Removable lines: 8
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getPerson:137
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getPerson` at `src/lib/api/client.ts:137` (3 lines)
- Copy: `GET` at `src/routes/api/people/[id]/+server.ts:8` (8 lines)

## Increment a daily paid-provider counter if under the cap, otherwise retu

- Kind: Same job
- Copies: 2
- Removable lines: 8
- Suggested home: src/lib/server
- Keep: src/lib/server/paid-db.ts:take:60
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `take` at `src/lib/server/paid-db.ts:60` (18 lines)
- Copy: `take` at `src/lib/server/paid.ts:72` (8 lines)

## Mint an agent token and handoff URL after SSO and rate-limit checks.

- Kind: Same job
- Copies: 2
- Removable lines: 8
- Suggested home: src/routes/api/agent/tokens/+server.ts
- Keep: src/routes/api/agent/tokens/+server.ts:POST:34
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `POST` at `src/routes/api/agent/tokens/+server.ts:34` (39 lines)
- Copy: `POST` at `src/routes/api/places/+server.ts:15` (8 lines)

## Send a host edit, extend, end, or cancel action for a postup.

- Kind: Same job
- Copies: 2
- Removable lines: 7
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/postup-manage.ts:managePostup:62
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `patchPostup` at `src/lib/api/client.ts:336` (7 lines)
- Keep this one: `managePostup` at `src/lib/server/postup-manage.ts:62` (50 lines)

## Return the anonymous session id from the cookie, or mint a one-year anon

- Kind: Same job
- Copies: 2
- Removable lines: 7
- Suggested home: src/lib/server
- Keep: src/lib/server/auth.ts:getOrCreateAnonymousSession:114
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getOrCreateAnonymousSession` at `src/lib/server/auth.ts:114` (22 lines)
- Copy: `getAnonymousSessionIdFromCookie` at `src/lib/server/auth.ts:137` (7 lines)

## Join or ask to join a postup when join is enabled.

- Kind: Edited copy
- Copies: 2
- Removable lines: 7
- Suggested home: src/routes/api/postups/[id]/join/+server.ts
- Keep: src/routes/api/postups/[id]/join/+server.ts:POST:13
- Action: review
- What differs: The copies share most tokens (lowest pairwise overlap 0.62) but the source was edited.

- Keep this one: `POST` at `src/routes/api/postups/[id]/join/+server.ts:13` (8 lines)
- Copy: `DELETE` at `src/routes/api/postups/[id]/join/+server.ts:22` (7 lines)

## Fetch nearby cafe picker rows, optionally filtered by a search string.

- Kind: Same job
- Copies: 3
- Removable lines: 6
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getCafePicks:218
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getCafePicks` at `src/lib/api/client.ts:218` (4 lines)
- Copy: `GET` at `src/routes/api/places/+server.ts:9` (5 lines)
- Copy: `load` at `src/routes/places/+page.ts:6` (1 lines)

## Fetch the nearby feed payload.

- Kind: Same job
- Copies: 2
- Removable lines: 6
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getNearby:210
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getNearby` at `src/lib/api/client.ts:210` (3 lines)
- Copy: `GET` at `src/routes/api/feed/+server.ts:6` (6 lines)

## Return cafes inside the current map bounds, optionally only those open n

- Kind: Same job
- Copies: 2
- Removable lines: 6
- Suggested home: src/lib
- Keep: src/lib/components/Map.svelte:searchThisArea:528
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `getVisibleCafes` at `src/lib/components/Map.svelte:93` (6 lines)
- Keep this one: `searchThisArea` at `src/lib/components/Map.svelte:528` (21 lines)

## Return the Stadia tile URL for the dark or light map.

- Kind: Same job
- Copies: 2
- Removable lines: 6
- Suggested home: src/lib
- Keep: src/lib/components/Map.svelte:updateTileLayer:200
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `getTileLayerUrl` at `src/lib/components/Map.svelte:193` (6 lines)
- Keep this one: `updateTileLayer` at `src/lib/components/Map.svelte:200` (8 lines)

## Read a message string from an unknown error value.

- Kind: Same job
- Copies: 2
- Removable lines: 6
- Suggested home: src/lib
- Keep: src/lib/native-signin.ts:errorMessage:64
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `errorMessage` at `src/lib/native-signin.ts:64` (6 lines)
- Copy: `errorCode` at `src/lib/native-signin.ts:71` (6 lines)

## Load the signed-in user's profile row.

- Kind: Same job
- Copies: 2
- Removable lines: 6
- Suggested home: src/routes/api/me/+server.ts
- Keep: src/routes/api/me/+server.ts:loadMe:13
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `loadMe` at `src/routes/api/me/+server.ts:13` (15 lines)
- Copy: `GET` at `src/routes/api/me/+server.ts:30` (6 lines)

## Return gone because parking scan is disabled.

- Kind: Same shape
- Copies: 2
- Removable lines: 6
- Suggested home: src/routes/api/places/parking/+server.ts
- Keep: src/routes/api/places/parking/+server.ts:POST:5
- Action: review
- What differs: The copies share the same control-flow shape; names, literals, or small expressions differ.

- Keep this one: `POST` at `src/routes/api/places/parking/+server.ts:5` (6 lines)
- Copy: `GET` at `src/routes/api/places/parking/+server.ts:12` (6 lines)

## Return a project and nearby cafes for the attach form.

- Kind: Same job
- Copies: 2
- Removable lines: 6
- Suggested home: src/routes/api/projects/[id]/postup/+server.ts
- Keep: src/routes/projects/[id]/attach/+page.ts:load:8
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `GET` at `src/routes/api/projects/[id]/postup/+server.ts:21` (6 lines)
- Keep this one: `load` at `src/routes/projects/[id]/attach/+page.ts:8` (11 lines)

## Mark all of the signed-in person's notifications as read.

- Kind: Same job
- Copies: 2
- Removable lines: 5
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:markNotificationsRead:149
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `markNotificationsRead` at `src/lib/api/client.ts:149` (3 lines)
- Copy: `POST` at `src/routes/api/notifications/read/+server.ts:7` (5 lines)

## Fetch the projects list for all, following, or mine.

- Kind: Same job
- Copies: 2
- Removable lines: 5
- Suggested home: src/lib
- Keep: src/lib/api/client.ts:getProjects:231
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getProjects` at `src/lib/api/client.ts:231` (7 lines)
- Copy: `filterHref` at `src/routes/projects/+page.svelte:32` (5 lines)

## Hold the leader-line animation loop open.

- Kind: Same job
- Copies: 2
- Removable lines: 5
- Suggested home: src/lib
- Keep: src/lib/components/Map.svelte:cancelLeaderLoop:169
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `startLeaderLoop` at `src/lib/components/Map.svelte:152` (5 lines)
- Keep this one: `cancelLeaderLoop` at `src/lib/components/Map.svelte:169` (6 lines)

## Look up a model screen by id.

- Kind: Same job
- Copies: 2
- Removable lines: 5
- Suggested home: src/lib
- Keep: src/lib/screens.ts:screenById:86
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `screenById` at `src/lib/screens.ts:86` (3 lines)
- Copy: `load` at `src/routes/s/[screen]/+page.ts:6` (5 lines)

## Read a paid cache row if it is still within TTL, or fail closed on store

- Kind: Same job
- Copies: 2
- Removable lines: 5
- Suggested home: src/lib/server
- Keep: src/lib/server/paid-db.ts:get:33
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `get` at `src/lib/server/paid-db.ts:33` (14 lines)
- Copy: `get` at `src/lib/server/paid.ts:64` (5 lines)

## Claim a global refresh slot if the gap has passed, otherwise return busy

- Kind: Same job
- Copies: 2
- Removable lines: 5
- Suggested home: src/lib/server
- Keep: src/lib/server/paid-db.ts:claimRefresh:78
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `claimRefresh` at `src/lib/server/paid-db.ts:78` (24 lines)
- Copy: `claimRefresh` at `src/lib/server/paid.ts:80` (5 lines)

## Rate-limit a request by IP for a named bucket.

- Kind: Edited copy
- Copies: 2
- Removable lines: 5
- Suggested home: src/lib/server
- Keep: src/lib/server/rate-limit.ts:rateLimitSubject:94
- Action: review
- What differs: The copies share most tokens (lowest pairwise overlap 0.63) but the source was edited.

- Copy: `rateLimit` at `src/lib/server/rate-limit.ts:87` (5 lines)
- Keep this one: `rateLimitSubject` at `src/lib/server/rate-limit.ts:94` (6 lines)

## Return static privacy page metadata.

- Kind: Same shape
- Copies: 2
- Removable lines: 5
- Suggested home: src/lib
- Keep: src/routes/privacy/+page.ts:load:4
- Action: review
- What differs: The copies share the same control-flow shape; names, literals, or small expressions differ.

- Keep this one: `load` at `src/routes/privacy/+page.ts:4` (5 lines)
- Copy: `load` at `src/routes/terms/+page.ts:4` (5 lines)

## Remember that the nearby welcome card was dismissed and hide it.

- Kind: Same shape
- Copies: 2
- Removable lines: 4
- Suggested home: src/lib
- Keep: src/lib/components/NearbyFeed.svelte:dismiss:24
- Action: review
- What differs: The copies share the same control-flow shape; names, literals, or small expressions differ.

- Keep this one: `dismiss` at `src/lib/components/NearbyFeed.svelte:24` (4 lines)
- Copy: `dismiss` at `src/lib/components/ui/Welcome.svelte:8` (4 lines)

## Format a timestamp as a lowercase clock time such as 4pm in the Los Ange

- Kind: Edited copy
- Copies: 2
- Removable lines: 4
- Suggested home: src/lib
- Keep: src/lib/components/profile/invite-view.ts:untilLabel:29
- Action: review
- What differs: The copies share most tokens (lowest pairwise overlap 0.65) but the source was edited.

- Keep this one: `untilLabel` at `src/lib/components/profile/invite-view.ts:29` (7 lines)
- Copy: `clock` at `src/lib/time.ts:2` (4 lines)

## Parse a query coordinate without turning blank into zero

- Kind: Identical
- Copies: 2
- Removable lines: 4
- Suggested home: src/lib/geo.ts
- Keep: src/lib/server/browse-view.ts:queryCoord:21
- Action: consolidated
- What differs: Same body. Number(null) would be 0, which is a real coordinate; both copies return NaN for missing or blank.
- Recommendation: Keep one shared parser.

- Keep this one: `queryCoord` at `src/lib/server/browse-view.ts:21` (4 lines)
- Copy: `coord` at `src/routes/places/add/+page.ts:5` (4 lines)

## List the poster plus approved joiners for a chat header.

- Kind: Same job
- Copies: 2
- Removable lines: 4
- Suggested home: src/lib/server
- Keep: src/lib/server/chat.ts:members:38
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `members` at `src/lib/server/chat.ts:38` (4 lines)
- Copy: `approvedCount` at `src/lib/server/join.ts:26` (4 lines)

## Create a Google OAuth client when credentials are configured.

- Kind: Same job
- Copies: 2
- Removable lines: 4
- Suggested home: src/lib/server
- Keep: src/lib/server/oauth.ts:apple:28
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `google` at `src/lib/server/oauth.ts:23` (4 lines)
- Keep this one: `apple` at `src/lib/server/oauth.ts:28` (8 lines)

## Unblock a person for the signed-in user.

- Kind: Same job
- Copies: 2
- Removable lines: 4
- Suggested home: src/routes/api/blocks/+server.ts
- Keep: src/routes/api/blocks/+server.ts:DELETE:32
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `DELETE` at `src/routes/api/blocks/+server.ts:32` (6 lines)
- Copy: `unblock` at `src/routes/settings/+page.svelte:38` (4 lines)

## Ask a signed-out visitor to sign in, otherwise block the host and go hom

- Kind: Same job
- Copies: 2
- Removable lines: 4
- Suggested home: src/lib
- Keep: src/routes/postups/[id]/+page.svelte:block:111
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `block` at `src/routes/postups/[id]/+page.svelte:111` (14 lines)
- Copy: `signOutNow` at `src/routes/settings/+page.svelte:43` (4 lines)

## Post a chat message to a postup.

- Kind: Same job
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/chat.ts:sendMessage:64
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `sendChat` at `src/lib/api/client.ts:157` (3 lines)
- Keep this one: `sendMessage` at `src/lib/server/chat.ts:64` (8 lines)

## Keep leader lines updating for a short time after a map or panel movemen

- Kind: Same job
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib
- Keep: src/lib/components/Map.svelte:bumpLeaderLoop:158
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `bumpLeaderLoop` at `src/lib/components/Map.svelte:158` (5 lines)
- Copy: `onPanelScroll` at `src/lib/components/Map.svelte:176` (3 lines)

## Add hours to a start time to get an end time

- Kind: Same shape
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib/time.ts
- Keep: src/lib/components/Map.svelte:getEndTime:224
- Action: consolidated
- Bug: Map popups compute end as start plus hours and ignore a stored endsAt. Other screens prefer endsAt when present.
- What differs: Same arithmetic. getEndTime wraps the start in new Date() again. Map popups ignore a stored endsAt and always use start plus hours.
- Recommendation: Share computeEndsAt. Map popups should keep using start plus hours unless a stored endsAt is passed in; changing that would change popup text.

- Keep this one: `getEndTime` at `src/lib/components/Map.svelte:224` (3 lines)
- Copy: `computeEndsAt` at `src/lib/server/postups.ts:8` (3 lines)

## Highlight a cafe when its panel card is hovered.

- Kind: Same job
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib
- Keep: src/lib/components/Map.svelte:onCardEnter:584
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `onCardEnter` at `src/lib/components/Map.svelte:584` (3 lines)
- Copy: `onCardLeave` at `src/lib/components/Map.svelte:588` (3 lines)

## Read a trimmed non-empty string field from an object.

- Kind: Same job
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/native-signin.ts:stringField:26
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `stringField` at `src/lib/native-signin.ts:26` (4 lines)
- Copy: `take` at `src/lib/server/geocode.ts:15` (3 lines)

## Hash a token with SHA-256 and return lowercase hex

- Kind: Identical
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib/server/auth.ts
- Keep: src/lib/server/auth.ts:getAnonymousSessionId:110
- Action: consolidated
- What differs: The two functions are identical. createSession inlines the same hash.
- Recommendation: Keep one hash helper and use it for session ids and agent token ids.

- Keep this one: `getAnonymousSessionId` at `src/lib/server/auth.ts:110` (3 lines)
- Copy: `hashToken` at `src/lib/server/auth.ts:149` (3 lines)

## Allow the mock OAuth provider only when the mock flag is on and the runt

- Kind: Same job
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib/server
- Keep: src/lib/server/deploy-guard.ts:mockAllowed:3
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `mockAllowed` at `src/lib/server/deploy-guard.ts:3` (3 lines)
- Copy: `mockEnabled` at `src/lib/server/oauth.ts:38` (3 lines)

## Return the request client address.

- Kind: Same job
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib/server
- Keep: src/lib/server/rate-limit.ts:clientAddress:77
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `getClientIP` at `src/lib/server/location.ts:19` (3 lines)
- Keep this one: `clientAddress` at `src/lib/server/rate-limit.ts:77` (8 lines)

## Return whether username and password sign-in is allowed in this runtime.

- Kind: Same job
- Copies: 2
- Removable lines: 3
- Suggested home: src/lib/server
- Keep: src/lib/server/uploads.ts:uploadsOpen:19
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Copy: `passwordAuthEnabled` at `src/lib/server/password-auth.ts:6` (3 lines)
- Keep this one: `uploadsOpen` at `src/lib/server/uploads.ts:19` (4 lines)

## Load a postup with host, cafe, and project, filling a missing end time f

- Kind: Same job
- Copies: 3
- Removable lines: 2
- Suggested home: src/lib/server
- Keep: src/lib/server/postup-manage.ts:getPostup:7
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getPostup` at `src/lib/server/postup-manage.ts:7` (39 lines)
- Copy: `end` at `src/lib/server/profile.ts:22` (1 lines)
- Copy: `end` at `src/lib/server/project-page.ts:139` (1 lines)

## Ask to join a postup, optionally with a reason.

- Kind: Same job
- Copies: 2
- Removable lines: 1
- Suggested home: src/lib
- Keep: src/lib/api/client.ts:joinPostup:170
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `joinPostup` at `src/lib/api/client.ts:170` (7 lines)
- Copy: `join` at `src/routes/postups/[id]/+page.svelte:87` (1 lines)

## Fetch the home screen payload.

- Kind: Same job
- Copies: 2
- Removable lines: 1
- Suggested home: src/lib/api/client.ts
- Keep: src/lib/api/client.ts:getHome:206
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `getHome` at `src/lib/api/client.ts:206` (3 lines)
- Copy: `GET` at `src/routes/api/home/+server.ts:6` (1 lines)

## Set an offline flag from navigator.onLine

- Kind: Identical
- Copies: 2
- Removable lines: 1
- Suggested home: leave in place
- Keep: src/lib/components/OfflineBanner.svelte:set:7
- Action: leave
- What differs: Identical one-liners in two screens.
- Recommendation: Leave them. Extracting a one-line assignment would not make the screens clearer.

- Keep this one: `set` at `src/lib/components/OfflineBanner.svelte:7` (1 lines)
- Copy: `set` at `src/routes/nearby/+page.svelte:29` (1 lines)

## Build a provider sign-in URL with a next path

- Kind: Same shape
- Copies: 2
- Removable lines: 1
- Suggested home: src/lib/signin.svelte.ts
- Keep: src/lib/components/auth/SignInSheet.svelte:href:10
- Action: consolidated
- What differs: Same URL shape. One reads next from a prop; the other reads the global sign-in store.
- Recommendation: Share the URL builder. Leave the two sheets: their layout and copy differ.

- Keep this one: `href` at `src/lib/components/auth/SignInSheet.svelte:10` (1 lines)
- Copy: `href` at `src/lib/components/ui/SignInSheet.svelte:6` (1 lines)

## Decide whether an ask-to-join postup hides its cafe

- Kind: Edited copy
- Copies: 2
- Removable lines: 1
- Suggested home: src/lib/server
- Keep: src/lib/server/feed.ts:hide:74
- Action: leave
- Bug: Profile hide ignores the askHidesCafe flag that the feed and privacy sanitizer honor.
- What differs: Feed hide also requires config.askHidesCafe. Profile hide only checks joinMode === 'ask'.
- Recommendation: Leave the code. If the hide-cafe flag is turned off, the profile can still hide ask-mode cafes while the feed does not.

- Keep this one: `hide` at `src/lib/server/feed.ts:74` (1 lines)
- Copy: `hide` at `src/lib/server/profile.ts:23` (1 lines)

## Log that a paid Mapbox geocode call was skipped.

- Kind: Same shape
- Copies: 2
- Removable lines: 1
- Suggested home: src/lib (shared; do not import server from the client)
- Keep: src/lib/server/location.ts:log:47
- Action: review
- What differs: The copies share the same control-flow shape; names, literals, or small expressions differ.

- Keep this one: `log` at `src/lib/server/location.ts:47` (1 lines)
- Copy: `log` at `src/routes/api/places/refresh/+server.ts:98` (1 lines)

## Snap a latitude and longitude to the center of a coarse grid cell.

- Kind: Same job
- Copies: 2
- Removable lines: 1
- Suggested home: src/lib/server
- Keep: src/lib/server/privacy.ts:fuzz:7
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `fuzz` at `src/lib/server/privacy.ts:7` (4 lines)
- Copy: `snap` at `src/lib/server/privacy.ts:8` (1 lines)

## Save or clear the chosen theme and notify listeners.

- Kind: Same job
- Copies: 2
- Removable lines: 1
- Suggested home: src/lib
- Keep: src/lib/theme.ts:saveTheme:17
- Action: review
- What differs: The descriptions cluster together, but the implementations are not copies of one source.

- Keep this one: `saveTheme` at `src/lib/theme.ts:17` (6 lines)
- Copy: `pick` at `src/routes/style/+page.svelte:10` (1 lines)
