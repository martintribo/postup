# PostUp mockups — implementation notes (all screens)
Source of truth for building PostUp: the v1034 mockups plus these notes. Where a note says "Overrides", the note beats the drawing.
Mockup: /mockups/?style=<fresh|cozy|night|bold>&device=<phone|desktop>&auth=<out|in>&live=<live|none>#<screen>  (overlay sheets: &ov=<sheet>)
The home page (/) is `#home`, called Home: two modes on one URL, Live and Building (`?mode=live|building`); default by whether anyone's live. `#home-overlay-alt` is an alternative, not chosen. `#quiet` is the old no-live home drawing (not /); `#quiet-feed` / `#quiet-feed-b` are Nearby (/nearby).
Screens: 43 + 9 overlay sheets.

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing.

## Global rules (every screen)
### Home page (/)
- **`/` is `#home`, called Home.** Two modes on the same URL, no redirect: **Live** (map + Live now) and **Building** (projects first). [M1018b]
- Default mode: Live when anyone's live nearby, otherwise Building. A small Live · Building switch at the top lets people flip. [M1018b]
- Someone goes live while you're in Building: show a banner ("Maya just posted up nearby · See map"); never switch under you. [M1018b]
- `#home-overlay-alt` (projects card over a dimmed map) is an **alternative, not chosen**. [M1018b]
- Building heading: **"What people are building"**, not "…nearby…". [M1018c]
- `#quiet` (recent map) is the old no-live home drawing. Not `/`. [FS] [F044]
- `#quiet-feed` and `#quiet-feed-b` are the Nearby tab (`/nearby`), photo and no-photo variants. Not `/`. [FS]

### Scenarios
- Every page has a scenario toggle: signed out / in × live nearby / none. The page renders that scenario's version; pages that don't differ say "Same in all scenarios". [M1018]
- Mockup controls (scenario, style, device, screens, sheets, notes) live in one floating menu, bottom-left; changes apply in place. [M1018]
- Signed in: 🔒 marks disappear and actions skip the sign-in sheet. [TK§1] [FS]
- Signed out: sign-in sheets open at the action; signing in from a sheet switches the toggle to Signed in. [FS] [M1018]
- None live: live pins disappear from maps. [M1018]
- Signed out: account pages (Inbox, chat, profile, settings, manage) show a sign-in sheet over themselves; the Inbox dot is hidden. [unsourced]
- Mockup default: signed out + live nearby; the mockup opens on `#home`. [M1018]
- Critical flows sit on top of scenarios: who arrives, in what situation, and the screens they step through. Each has a player at `flows/<id>.html` and notes at `flows/<id>.md` (in the menu under Flows). [M1024]
- The flow map (`flows/map.html`, source in `flows/map.md`) shows how a first-time visitor (signed out, never registered) reaches each flow's starting state; every flow is reachable from that root. [M1025]
- Mockup data model: a **site graph** of pages (screens + sheets) whose **site states** are page + auth + live (+ Home mode); edges are taps and site events derived from the mockup links (`gen/sitegraph.py`, `flows/site.html`). A **flow** is a path of steps, each = site state + user state (what they think) + action; every transition must be a site-graph edge or is reported as a design gap. The player's From here panel lists next site states and other flows enterable at that step. [M1025]

### Overrides
- The nav tab for home is always labeled **Home**, never "Map" (drawn that way since Oct 18). [F046] [R53] [M1018b]
- No live postups: home **opens in Building mode** (projects first). Live mode stays one tap away and shows the map with an invite to post up. [M1018b] [F044] [R1]
- Nothing from this week: home and Nearby fall back to **projects in general** (any age). [F043] [R3]

### Copy
- Project lists (Home Building, Nearby fallback, Projects) are sorted **closest-first** and show the closest projects available even if none are local (early launch has few nearby). Never say "nearby" about projects unless they are. Heading: "What people are building". [M1018c]
- Never empty or "quiet" copy ("No posts yet", "Nothing yet", "quiet"). Use positive invites. [F035] [R4] [TK§2]
- Short labels, 1–3 words; warm copy; little on screen at a time; drill down with Back. [F013] [TK§1]

### Behavior
- Sign-in only at the moment of action (post, join, follow, new project), as a sheet over the current screen. Apple + Google. [FS] [TK§1] [R9⚠]
- Google Places data only inside Google UI-Kit widgets. Never in the feed. Store only `place_id`. [F032] [R36] [TK§2]
- Map only on map, cafe and postup screens. Nearby and Projects never show it. [F051] [F052] [F053] [R69]
- Phone tab bar and desktop rail carry the same items. [F064] [F066] [R12]
- Everything that looks tappable goes somewhere. [F026] [TK§1]
- Photos come from users and projects. No photo: tinted tile, never a grey box. [F086] [R38]
- Desktop: map screens keep the map with a 440px right panel; everything else is a full page; create/edit flows are centered dialogs. [FS]
- Four styles, Fresh default; switcher is dev-only. Final pick (Fresh vs Bold) is open. [F036] [F076] [FS]
- Report and block, yes. No safety tips: "this site is for adults". [F059]

### Not adopted
- Safety tips, an "I'm here" hint, location-permission screens, followers-only visibility. [FS]
- "Where I'm sitting" note/photo: todo, not mocked. [F056]

### Open
- Final style, join default, cafe name before approval, launch area, chat retention, Capacitor vs Cordova. [FS] [TK§4]

### Model decisions to confirm (phase 2 draft)
- Sign-in is one sheet, `signin`, opened in the page's sheet slot. The old `#join-signin`, `#ask-signin`, `#post-signin` and `#attach-signin` pages are folded into it; their URLs redirect to the page with the sheet open, and signing in continues to the action (Join → joined, Ask → ask, Post up → posted). [M1031-draft]
- `live` means someone is live nearby (global). A postup's own status (full, cancelled, ended) is its page; ending your own postup or a postup ending does not change `live`. [M1031-draft]
- New event: someone you follow posts up. The alert lands in Activity and Nearby now has someone live. [M1031-draft]
- Activity gets a "Maya posted up at Bean Theory" row that opens the postup, as the app's alerts link to the postup. [M1031-draft]
- The More sheet's block option reads "Block"; the app can name the person in context ("Block Maya"). [M1031-draft]
- Chrome is modelled as slots: the phone tab bar is a tab slot (`tabbar`) on pages that draw it; the desktop rail is a panel slot (`rail`) on every page. Their links count only when no sheet is open. [M1031-draft]
- Two-tap flow steps are split into two steps (Back, then a tap) instead of adding shortcut links: cautious-joiner, curious-browser, stumbled, following, host-approve, invite-project, postup-states, project-builder, quick-joiner. [M1031-draft]

### Chrome: Rail (desktop) · Purpose
- Desktop left rail: Map, Nearby, Projects, Inbox, Post up. Every page has a "rail" panel slot on desktop; its links are available when no sheet is open. The right panel is the page itself on desktop (drawn beside the map). [drawn] [M1031-draft]

### Chrome: Rail (desktop) · Phase versions
- Phase 1 version hides: projects (phase-2 screens or Building mode). [M1035]

### Chrome: Rail (desktop) · Phase 0
- Phase 0 version hides: inbox (no chat, so no Inbox). [M1037]

### Chrome: Tab bar (phone) · Purpose
- Phone tab bar: Map, Post up, Projects. Pages that show it declare a "nav" tab slot; its links are available on those pages when no sheet is open. [drawn] [M1031-draft]

### Chrome: Tab bar (phone) · Phase versions
- Phase 1 version hides: projects (phase-2 screens or Building mode). [M1035]

### Chrome: Tab bar (phone) · Phase 0
- Phase 0 version hides: inbox (no chat, so no Inbox); the tab bar is Map, Nearby, Post up. [M1037]
- Post up stays in the centre: Phase 0 orders the three tabs Home, Post up, Nearby (Martin, Nov 28 2026). [M1049]


---

## Mockup index (`index`)
URL: /mockups/?style=fresh&device=phone#index  ·  desktop: /mockups/?style=fresh&device=desktop#index

### Purpose
- Mockup switcher (screens, style, device). Not a product screen. [FS]

### Scenarios
- Same in all scenarios. The 2×2 scenario matrix lives here. [M1018]

### Decisions
- No "Mockups" link in the real nav. [R14⚠]

---

## Home page (/) (`home`)
URL: /mockups/?style=fresh&device=phone#home  ·  desktop: /mockups/?style=fresh&device=desktop#home

### Purpose
- **The home page: what loads at postup.now/.** Two modes on one URL: Live and Building. [M1018b]

### Scenarios
- Live nearby: opens in Live mode: map + Live now. [M1018b] [R2] [F029]
- None live: opens in Building mode. Live mode shows the map with cafe pins and an invite to post up. [M1018b] [F044]
- Live nearby, while in Building: banner "Maya just posted up nearby · See map". [M1018b]
- Nothing this week: drop This week; projects in general. [F043] [R3]
- Signed out / in: same, except 🔒 and the header avatar (signed in only). [TK§1] [M1018]

### Behavior
- Live · Building switch at the top (phone: over the map or in the header; desktop: top of the panel or header). [M1018b]
- Live mode: live pins are avatar markers with a pulse ring and count badge; cafe pins are coffee icons. Panel: Live now, This week cafes. [FS]
- Live mode with nobody live: "Working somewhere today?" + Post up. No empty or "quiet" copy. [M1018b] [F035]
- Building mode: first-visit welcome line, "What people are building" (3 project cards, closest first) + See all projects → `#projects`, big Post up, This week cafes. A preview; it doesn't copy the Projects page. [M1018b]
- Desktop: Live mode is the map with the right panel; Building mode is a full page. [FS] [M1018b]
- Building projects: closest first; show the closest available even if none are local. Heading says "What people are building", never "nearby" unless they are. [M1018c]
- Your own live postup shows here (manage entry). [R22] [F057]
- Tiles: Stadia Maps, free plan, hard cap; prefer the map failing over surprise charges; worldwide. [F003] [F004] [F006] [F007]

### Links
- Live marker / row → `#postup`. Cafe → `#cafe`. Project card → `#project`. See all projects → `#projects`. Post up → `#post`. [FS] [M1018b]

### States
- New area → `#empty-area`. [FS]

### Decisions
- Stumblers (no idea what PostUp is): the only explainer is the Building-mode welcome line; Live mode has none. **Decision for Martin:** add a one-line explainer to Live mode too, or a fuller "How it works"? See flow `stumbled`. [M1025]
- First-time visitors split by intent: stumbled on it, curious about content, came to post up, opened a share link (flow map, Arrive box). [M1025]
- Replaces "Post up shows only when someone's live": Building mode has a big Post up. [M1018b] [FS]
- Overlay-on-map version drawn for comparison: `#home-overlay-alt`, not chosen. [M1018b]

### Unsourced
- Area label ("Near Westside, Los Angeles") and the change-area picker. [R7⚠]
- Launch area Playa Vista / Westside LA as fallback centre. [R8⚠]

### Gap fixes
- Gap fix (Oct 25): Live now includes an ask-to-join postup (Tess, marked "Ask to join") that opens `#postup-ask`; open-join rows unchanged. [M1025]

### Phase versions
- Phase 1 version hides: live, building, star-fox-64-mod, pixel-garden, see-map, see-all-projects, project, project-2, project-3 (phase-2 screens or Building mode). [M1035]

### Phase versions (ask to join)
- Phase 1 version hides the ask-to-join entry points: postup-ask, postup-ask-2; phase 2 keeps them. [M1036]

### Nobody live [M1050]
- Two cases when nobody is live (Martin, Nov 28 2026): recent activity nearby → show it; none → rely on projects. [M1050]
- Recent activity nearby (final phase): Building mode opens with "Lately around here": this week's real postups near you (who, cafe, project, how many joined, photo), See all on Nearby, then What people are building and Post up. The This week cafe row is dropped there. [M1050]
- No recent activity nearby → `#empty-area` (projects first). [M1050]
- Rows are real past postups, never filler. [TK§2]

### Project updates [M1051]
- What people are building shows the latest project updates as rows: the project's icon, the update's pitch in bold, then project · maker · when. Rows fit more real content than cover cards. (Martin, Nov 28 2026) [M1051]
- Every project has an icon (a square thumbnail, from its cover unless the maker picks one). [M1051]

---

## Recent map · old no-live home (not /) (`quiet`)
URL: /mockups/?style=fresh&device=phone#quiet  ·  desktop: /mockups/?style=fresh&device=desktop#quiet

### Purpose
- Map of this week's cafes when nobody's live (drawn as the no-live home). [FS]

### Scenarios
- Same in all scenarios (this week's cafes; nobody live by design). [M1018]

### Overrides
- No longer the no-live home: with no live postups home shows no map and focuses on projects. [F044] [R1]

### Links
- Cafe → `#cafe`. Project → `#project`. Post up → `#post` with the cafe preset. [FS]

### Open
- Whether this map stays reachable at all once home is projects-first. [unsourced]

### Phase versions
- Phase 1 version hides: project (phase-2 screens or Building mode). [M1035]

---

## Nearby (/nearby) · photos (A) (`quiet-feed`)
URL: /mockups/?style=fresh&device=phone#quiet-feed  ·  desktop: /mockups/?style=fresh&device=desktop#quiet-feed

### Purpose
- The Nearby tab (`/nearby`): photo-led feed of this week's postups and project updates. [FS] [F029]

### Scenarios
- Live nearby: postup feed, as drawn. [FS]
- None live: falls back to projects; project cards replace postup cards. Hero line "What people are building"; closest first, even if none are local; never call them nearby unless they are. [M1018] [F043] [M1018c]
- Signed out / in: same. [M1018]

### Behavior
- Hero "Good things happen at cafes" + "N postups nearby this week". [FS]
- Cards: avatar, name, when / how far, working on, project tag, cafe, "Post up here", "N joined"; project-update cards. [FS]
- First visit: one dismissable welcome line on top. [F063] [F098] [R5]
- Photos: user and project photos only. Google photos never. [F032] [F031] [R38]
- Root tab: no Back. [R13]
- Desktop: full-page grid with a sticky sidebar. No map behind it. [F051] [FS]

### Links
- Name → `#profile`. Cafe → `#cafe`. Project → `#project`. "Post up here" → `#post` with the cafe preset. [FS] [R40]

### States
- Nothing this week → projects in general. [F043] [R3]
- Loading → `#loading`. Offline → `#offline`. [FS]

### Copy
- Called "Nearby", never "Quiet right now". [F035] [FS]

### Unsourced
- Header avatar → `#me` on phone (still open in the build). [R15⚠]
- "Near …" location label. [R7⚠]

### Open
- Build still lacks the photo cards. [FS]

### Phase versions
- Phase 1 version hides: star-fox-64-mod, pixel-garden, maya-s-photo-project, project, project-2, project-3, project-4 (phase-2 screens or Building mode). [M1035]

---

## Nearby (/nearby) · no photos (B) (`quiet-feed-b`)
URL: /mockups/?style=fresh&device=phone#quiet-feed-b  ·  desktop: /mockups/?style=fresh&device=desktop#quiet-feed-b

### Purpose
- Comparison variant of Nearby with colored bands instead of photos. [FS] [F030]

### Scenarios
- None live: falls back to projects, same as `#quiet-feed`. [M1018] [F043]
- Signed out / in: same. [M1018]

### Behavior
- Same content and links as `#quiet-feed`. [FS]
- A card with no photo uses a tinted tile, never a grey box. [R38]

### Open
- Which variant ships. Photo cards are listed as missing from the build, which implies A. [FS] [unsourced]

### Phase versions
- Phase 1 version hides: star-fox-64-mod, pixel-garden, project, project-2, project-3, project-4 (phase-2 screens or Building mode). [M1035]

---

## Cafe (`cafe`)
URL: /mockups/?style=fresh&device=phone#cafe  ·  desktop: /mockups/?style=fresh&device=desktop#cafe

### Purpose
- One cafe: who's here now and the place details. [FS]

### Scenarios
- None live: no Here now section; this week's count stays. [M1018]
- Signed out / in: same, except 🔒. [TK§1]

### Behavior
- Google UI-Kit place card for photos, rating, hours. Only Google content on the page, only inside the widget; store only `place_id`. [FS] [R36] [F032]
- Google API cost is a concern; keep Google calls to the widget. [F085]
- Hero photo is a user photo ("Maya's photo"). [drawn] [F086]
- "Here now" people with Join; "Post up here"; the project that was here. [FS]
- Desktop: map + right panel. [FS] [F053]

### Links
- Join → `#postup`. "Post up here" → `#post` with the cafe preset. Share → share sheet. [FS] [R41⚠]

### States
- Place card fails → `#cafe-gfail`. [F060] [R37]

### Phase versions
- Phase 1 version hides: star-fox-64-mod (phase-2 screens or Building mode). [M1035]

---

## Post up (`post`)
URL: /mockups/?style=fresh&device=phone#post  ·  desktop: /mockups/?style=fresh&device=desktop#post

### Purpose
- Post that you're working at a cafe. [FS]

### Scenarios
- Signed out: Post up 🔒 → sign-in sheet (`#post-signin`). [FS] [R9⚠]
- Signed in: Post up goes straight to `#posted`. [FS]
- Live / none: same. [M1018]

### Behavior
- Cafe preselected (nearest) with Change → `#where`. Not a map picker. [FS] [F058] [F062] [R17]
- Working on (text), project chip / + Project, Until (1h / 2h / 3h / time). [FS] [R17]
- Who can join: "Anyone can join" / "Ask to join", set per postup by the poster. Poster gets an alert when someone joins. [F055] [F095]
- Optional photo; never slows posting down. [F033] [R20]
- Signed out: Post up opens the sign-in sheet over this screen; URL stays `/post`. [R9⚠]
- Desktop: centered dialog. No tab bar on phone. [FS]

### Decisions
- Default "Anyone can join" is our default, not Martin's. [R18]

### Unsourced
- Sign-in required to post; anonymous posting off (D3). [R16⚠]
- Signed-out draft survives sign-in. [R11⚠]

### Not adopted
- "Where I'm sitting" note/photo: todo. [F056]

### Phase versions
- Phase 1 version hides: project (phase-2 screens or Building mode). [M1035]

### Phase versions (ask to join)
- Phase 1 version hides the Who can join choice (everyone can join); phase 2 keeps Anyone can join | Ask to join. [M1036]

---

## You're posted up (`posted`)
URL: /mockups/?style=fresh&device=phone#posted  ·  desktop: /mockups/?style=fresh&device=desktop#posted

### Purpose
- Confirmation that your postup is live. [FS]

### Scenarios
- Same in all scenarios; reached only after signing in. [M1018]

### Behavior
- Share link with Copy; Invite friends → share sheet. [FS]
- "Add a photo of your spot": optional, asked here after posting. [F033] [R20]
- Manage postup → `#live`. Map → home. Close → home. [FS]
- The flow must not just stop after posting. [F110]

### Overrides
- Home is called Home; the "Map" link label wasn't decided. [F046] [unsourced]

### Phase versions
- Phase 1 version hides: star-fox-64-mod, project (phase-2 screens or Building mode). [M1035]

---

## Postup · anyone can join (`postup`)
URL: /mockups/?style=fresh&device=phone#postup  ·  desktop: /mockups/?style=fresh&device=desktop#postup

### Purpose
- Someone's live postup you can join. [FS]

### Scenarios
- Signed out: Join 🔒 → sign-in sheet (`#join-signin`). [FS]
- Signed in: Join goes straight to `#joined`. [FS]
- Live / none: no effect; this postup is live. [M1018]

### Behavior
- Person, project, cafe, time, "Anyone can join", Join 🔒. [FS] [drawn]
- Share; ⋯ → profile / share / report / block. [FS] [F059]
- Poster gets an alert when you join. [F055]
- Desktop: map + right panel. [FS] [F053]

### Links
- Person → `#profile`. Project → `#project`. Cafe → `#cafe`. Join → sign-in → `#joined`. [FS] [R40]

### States
- `#postup-ended`, `#postup-full`, `#postup-cancelled`. [F060]

### Unsourced
- Explain what Join means ("Let Maya know you're coming, then say hi at the cafe"). [R24⚠]

### Phase versions
- Phase 1 version hides: project (phase-2 screens or Building mode). [M1035]

### Trust (anti-trolling)
- Every postup shows the poster's name and avatar; there is no anonymous posting. Posting and saying you're coming need a verified account (Google, Apple, X or GitHub); browsing stays open. [M1039]
- Report and Block stay. Several reports from different people hide a postup until it's reviewed. [M1039]

---

## You're joining (`joined`)
URL: /mockups/?style=fresh&device=phone#joined  ·  desktop: /mockups/?style=fresh&device=desktop#joined

### Purpose
- Confirmation after joining. [FS]

### Scenarios
- Same in all scenarios; reached only after signing in. [M1018]

### Behavior
- Group chat → `#chat`. Directions → Apple / Google Maps sheet. Cafe, Project links. Leave → confirm sheet. [FS]
- The poster has been told you're coming. [F055]
- The flow must not just stop after joining. [F110]

### Unsourced
- Directions open Apple/Google Maps (ledger item). [R25⚠]

### Phase versions
- Phase 1 version hides: project (phase-2 screens or Building mode). [M1035]

### Phase 0
- Phase 0 version hides: group-chat (no chat) and leave (the postup ends at its set time). Joining means you're coming in person. [M1037]

---

## Project (`project`)
URL: /mockups/?style=fresh&device=phone#project  ·  desktop: /mockups/?style=fresh&device=desktop#project

### Purpose
- One project: cover, owner, updates, live postups. [FS]

### Scenarios
- None live: no Live section. [M1018]
- Signed in: 🔒 gone; Update / Post up go straight through. [TK§1] [FS]

### Behavior
- Post update, Post up (for this project), Follow; all need sign-in. [FS]
- Updates timeline with images; the owner posts updates. [R35] [F052]
- No map. Desktop: full page. [F052] [FS]

### Links
- Owner → `#profile`. Live row → `#postup`. Cafe → `#cafe`. [drawn] [R40]

### Unsourced
- Test or hidden projects never show. [R34⚠]

### Open
- Image storage for projects (Vercel Blob?). [TK§4]

### Pitch [M1051]
- Each update's heading is its pitch (one line, see project-update). [M1051]

---

## Projects (`projects`)
URL: /mockups/?style=fresh&device=phone#projects  ·  desktop: /mockups/?style=fresh&device=desktop#projects

### Purpose
- What people are building. Built first so new users don't land on an empty map. [F024] [FS] [M1018c]
- Sorted closest first; shows the closest projects available even if none are local. Never claim "nearby" unless they are. [M1018c]

### Scenarios
- Same in all scenarios (🔒 hidden when signed in). [M1018] [TK§1]

### Behavior
- Grid with Nearby / Following / Mine filters that work; "+" for a new project. [FS] [R32]
- First visit: one dismissable line ("See what people are building…"). [F067] [R6] [M1018c]
- No map. Grid on desktop, list on phone. Root tab: no Back. [F052] [TK§1] [R13]

### States
- Each filter has a friendly empty state. [R32]

### Copy
- Drawn empty heading "No projects yet" reads like the banned empty copy; check against the no-empty-copy rule. [F035] [R4]

### Updates and Browse [M1052]
- Projects opens on Updates; Browse keeps the project cards with Nearby, Following and Mine. Home's See all projects lands on Updates too. (Martin, Nov 28 2026) [M1052]
- Updates is sorted Top: a mix of interesting and recent updates this week. The first few show the update's image; the rest are rows with the project icon, the pitch, and project · maker · when · followers. [M1052] [M1051]
- Open: what counts as interesting for Top (follows, joins at the postups, recency) is not decided. [M1052]

---

## New project (`project-new`)
URL: /mockups/?style=fresh&device=phone#project-new  ·  desktop: /mockups/?style=fresh&device=desktop#project-new

### Purpose
- Create a project: cover, name, kind, one line. [FS] [drawn]

### Scenarios
- Signed out: Create → sign-in sheet. [FS]
- Signed in: Create → `#project`. [FS]

### Behavior
- Needs sign-in (sheet at Create). Desktop: centered dialog. [FS]

---

## Project update (`project-update`)
URL: /mockups/?style=fresh&device=phone#project-update  ·  desktop: /mockups/?style=fresh&device=desktop#project-update

### Purpose
- Owner posts an update: title, notes, image. [FS] [R35]

### Scenarios
- Signed out: Post update → sign-in sheet. [unsourced]
- Signed in: Post update → `#project`. [R35]

### Behavior
- Desktop: centered dialog. [FS]

### Pitch [M1051]
- The first field is the update's Pitch: one line, at most 60 characters, with a counter. Helper: "One line for lists: what's new, like you'd tell a friend." (Martin, Nov 28 2026) [M1051]
- Lists of recent updates show the pitch, so it has to read on its own: "Corneria II playable", "New crop sprites", "Page 12 inked". [M1051]
- Open: whether to suggest a pitch from the notes, and whether to nudge a too-long or vague pitch. [M1051]

---

## Post up for a project (`project-attach`)
URL: /mockups/?style=fresh&device=phone#project-attach  ·  desktop: /mockups/?style=fresh&device=desktop#project-attach

### Purpose
- Post up tied to a project, now or "I was here earlier". [FS]

### Scenarios
- Signed out: Post up 🔒 → `#attach-signin`. [FS]
- Signed in: Post up → `#posted`. [FS]

### Behavior
- "I was here earlier" adds it to the cafe's recent activity. [drawn]
- Needs sign-in → `#attach-signin`. [FS]
- Desktop: centered dialog. [FS]

### Copy
- "I was here earlier", not "Earlier today". [TK§2] [R19⚠]

---

## Where are you? (`where`)
URL: /mockups/?style=fresh&device=phone#where  ·  desktop: /mockups/?style=fresh&device=desktop#where

### Purpose
- Cafe picker for posting: nearby cafes by distance plus search. [F062] [F097] [R17]

### Scenarios
- None live: no "· 2 live" on the cafe rows. [M1018]
- Signed out / in: same. [M1018]

### Behavior
- Not a map: a map only helps with curated cafes, which we don't have yet. [F058]
- Picking a cafe returns to the form with it set. [drawn]
- Desktop: centered dialog. [FS]

### Open
- Location-permission explainer / denied fallback: the ledger has it open, the final-screens list says not adopted. [R21] [FS]

### Gap fixes
- Gap fix (Oct 25): tapping the search box opens `#where-search`. [M1025]

### Phase versions
- Phase 1 version hides: project (phase-2 screens or Building mode). [M1035]

---

## Cafe search (`where-search`)
URL: /mockups/?style=fresh&device=phone#where-search  ·  desktop: /mockups/?style=fresh&device=desktop#where-search

### Purpose
- Search results in the picker. [FS]

### Scenarios
- Same in all scenarios. [M1018]

### Behavior
- Google Places Autocomplete in our UI is fine; show "powered by Google" attribution. [F097] [FS]

### Phase versions
- Phase 1 version hides: project (phase-2 screens or Building mode). [M1035]

---

## Edit postup (`post-edit`)
URL: /mockups/?style=fresh&device=phone#post-edit  ·  desktop: /mockups/?style=fresh&device=desktop#post-edit

### Purpose
- Change your live postup; Save → `#live`. [FS] [drawn]

### Scenarios
- Signed out: sign-in sheet over it. [unsourced]
- Signed in: as drawn. [drawn]

### Decisions
- Managing your own postup is important. [F057]

### Phase versions
- Phase 1 version hides: project (phase-2 screens or Building mode). [M1035]

### Phase versions (ask to join)
- Phase 1 version hides the Who can join choice (everyone can join); phase 2 keeps Anyone can join | Ask to join. [M1036]

---

## You're live (`live`)
URL: /mockups/?style=fresh&device=phone#live  ·  desktop: /mockups/?style=fresh&device=desktop#live

### Purpose
- Manage your live postup. [FS] [F057]

### Scenarios
- Signed out: sign-in sheet over it. [unsourced]
- Signed in: as drawn. Live toggle: no effect (your own postup). [M1018]

### Behavior
- Time-left ring, cafe, project, +30 min, Edit, Who can join. [FS]
- Requests with the joiner's reason: Approve / Decline. Joined list. Group chat. Share. End postup (confirm). [FS] [F061]
- Your live state also shows on home. [R22]
- Desktop: map + right panel. [FS]

### Decisions
- Before this screen, nothing showed you were live (review gap). [F112]

### Phase versions
- Phase 1 version hides: star-fox-64-mod (phase-2 screens or Building mode). [M1035]

### Phase versions (ask to join)
- Phase 1 version hides Who can join and the Requests section (Dev's request, Approve / Decline); phase 2 keeps them. [M1036]

### Phase 0
- Phase 0 version hides: group-chat (no chat) and the +30 min extend button (the host posts again when time runs out). Edit stays. [M1037]

---

## Postup · ask to join (`postup-ask`)
URL: /mockups/?style=fresh&device=phone#postup-ask  ·  desktop: /mockups/?style=fresh&device=desktop#postup-ask

### Purpose
- A postup where the poster approves who joins. [FS] [F055]

### Scenarios
- Signed out: Ask to join 🔒 → `#ask-signin`. [FS]
- Signed in: Ask to join → `#ask`. [FS]
- Live / none: no effect. [M1018]

### Behavior
- "Tess approves who joins" → Ask to join → sign-in → `#ask` → `#requested`. [FS]

### Open
- Show the cafe name before approval? Martin never answered. Code hides it (D2); the mockup shows it. [F070] [R23]

---

## Ask to join (`ask`)
URL: /mockups/?style=fresh&device=phone#ask  ·  desktop: /mockups/?style=fresh&device=desktop#ask

### Purpose
- Write a short reason for joining. [F061] [F095]

### Scenarios
- Same in all scenarios; reached after signing in. [M1018]

### Behavior
- Poster gets an alert and approves or declines. [F095] [F055]

---

## Request sent (`requested`)
URL: /mockups/?style=fresh&device=phone#requested  ·  desktop: /mockups/?style=fresh&device=desktop#requested

### Purpose
- Confirmation after asking. [FS]

### Scenarios
- Same in all scenarios. [M1018]

### Behavior
- See who else is nearby; View postup; Cancel request. [drawn]

---

## Postup ended (`postup-ended`)
URL: /mockups/?style=fresh&device=phone#postup-ended  ·  desktop: /mockups/?style=fresh&device=desktop#postup-ended

### Purpose
- State: the postup is over. [F060] [R47]

### Scenarios
- Same in all scenarios. [M1018]

### Behavior
- See what's nearby; Follow the poster for next time. [drawn]

### Gap fixes
- Gap fix (Oct 25): "Follow Maya for next time" is a Follow button (sign-in sheet when signed out) plus a "Go to Home" link. [M1025]

---

## Postup full (`postup-full`)
URL: /mockups/?style=fresh&device=phone#postup-full  ·  desktop: /mockups/?style=fresh&device=desktop#postup-full

### Purpose
- State: the poster isn't taking more people. [F060] [R47]

### Scenarios
- Same in all scenarios. [M1018]

---

## Postup cancelled (`postup-cancelled`)
URL: /mockups/?style=fresh&device=phone#postup-cancelled  ·  desktop: /mockups/?style=fresh&device=desktop#postup-cancelled

### Purpose
- State: the poster cancelled. [F060] [R47]

### Scenarios
- Same in all scenarios. [M1018]

---

## Share link · live postup (`invite`)
URL: /mockups/?style=fresh&device=phone#invite  ·  desktop: /mockups/?style=fresh&device=desktop#invite

### Purpose
- Logged-out landing for a shared postup link. [FS] [R39] [F066]

### Scenarios
- Signed out: Join 🔒 → sign-in sheet. [FS]
- Signed in: Join → `#joined`. [FS]
- Live / none: no effect; the shared postup is live. [M1018]

### Copy
- "Maya is working at Bean Theory till 4. Join her?" plus one line on what PostUp is. [FS] [R39]

### Links
- Join → sign-in → `#joined`. Cafe → `#cafe`. [drawn]

### Phase versions
- Phase 1 version hides: star-fox-64-mod (phase-2 screens or Building mode). [M1035]

---

## Share link · ended (`invite-ended`)
URL: /mockups/?style=fresh&device=phone#invite-ended  ·  desktop: /mockups/?style=fresh&device=desktop#invite-ended

### Purpose
- Shared link to a postup that ended → what's nearby. [FS] [R39]

### Scenarios
- Same in all scenarios. [M1018]

### Gap fixes
- Gap fix (Oct 25): adds "Follow Maya for next time" (sign-in sheet when signed out; signing in returns here, Following) and "Go to Home". [M1025]

### Was the flow "Share link to an ended postup"
- Now a single screen state, not a flow: an invite link whose postup has ended lands here (see the Share link to a live postup flow's edge cases). [M1032]
- Signed-out visitor opening an old link should not hit a dead end: see what's nearby and follow the poster. [M1024]
- "This postup ended" + See what's nearby, Follow Maya for next time, Go to Home. [FS] [R39]
- Follow → sign-in sheet; back on the page signed in, Follow shows Following; Go to Home opens Home in Building mode. [FS] [M1018] [M1025]
- Cancelled instead of ended: #postup-cancelled copy. No 404; a next step is always offered. [F060] [M1024]

---

## Empty area (`empty-area`)
URL: /mockups/?style=fresh&device=phone#empty-area  ·  desktop: /mockups/?style=fresh&device=desktop#empty-area

### Purpose
- Was: an area with no postups yet, "Be the first here". [FS]

### Scenarios
- Same in all scenarios (the area has no postups by definition). [M1018]

### Behavior
- No fake activity. [TK§2]
- Recent activity is real past postups from the area (this week first, then older); if there is none at all, cafes to be the first. Projects nearby are phase 2. [M1032] [M1034]

### Overrides
- No postups means no map on home; the drawing shows one. Focus on projects. [F044] [R1]
- Nothing this week → projects in general. [F043]

### Open
- A fallback list of good cafes for empty areas. [TK§4]

### Final phase [M1050]
- Final phase: this is the no-recent-activity case (Martin, Nov 28 2026). No map. "Nobody's posted up near Echo Park yet", then What people are building around the city (closest first, labelled with area and distance), See all projects, then "Working nearby today?" and Post up. [M1050] [F044] [F043]
- No suggested cafes in the final phase: there is no good way to pick good cafes to post up at automatically (Martin, Nov 28 2026). The poster picks the place in Post. [M1053]
- Phases 0-1 keep the earlier screen: map, Recently nearby, cafes to be the first. [M1032] [M1034]
- Open: what counts as recent activity nearby (for example any postup within about a mile in the last 7 days) is not decided. [M1050]

### Project updates [M1051]
- Projects show as latest-update rows (icon, pitch, project · maker · when · area and distance). [M1051]

---

## Cafe · Google card failed (`cafe-gfail`)
URL: /mockups/?style=fresh&device=phone#cafe-gfail  ·  desktop: /mockups/?style=fresh&device=desktop#cafe-gfail

### Purpose
- Place card failed to load. [F060]

### Scenarios
- None live: no Here now section, same as `#cafe`. [M1018]

### Behavior
- "Details unavailable", Open in Maps, Retry. [FS] [R37]

### Phase versions
- Phase 1 version hides: star-fox-64-mod (phase-2 screens or Building mode). [M1035]

---

## Loading (`loading`)
URL: /mockups/?style=fresh&device=phone#loading  ·  desktop: /mockups/?style=fresh&device=desktop#loading

### Purpose
- Skeleton while the feed loads. [FS] [F060] [TK§1]

### Scenarios
- Same in all scenarios. [M1018]

---

## Offline (`offline`)
URL: /mockups/?style=fresh&device=phone#offline  ·  desktop: /mockups/?style=fresh&device=desktop#offline

### Purpose
- Last loaded Nearby feed with an offline banner and Retry. Not a blank screen. [FS]

### Scenarios
- Same in all scenarios. [M1018]

### Open
- The ledger asks for a full offline screen, not just a banner; the final mockup is the cached feed + banner. [R46⚠] [FS]

### Phase versions
- Phase 1 version hides: star-fox-64-mod, pixel-garden, maya-s-photo-project (phase-2 screens or Building mode). [M1035]

---

## Group chat (`chat`)
URL: /mockups/?style=fresh&device=phone#chat  ·  desktop: /mockups/?style=fresh&device=desktop#chat

### Purpose
- One group chat per postup: the poster and joined/approved people. Needed at launch. [F061] [F096] [FS]

### Scenarios
- Signed out: sign-in sheet over it. [unsourced]
- Signed in: as drawn. [drawn]

### Behavior
- "Only people in this postup can see this chat." [FS]
- Per-message ⋯: copy, report, block. [F096] [FS]
- Header → `#postup`. Desktop: full page. [drawn] [FS]

### Open
- Retention: code uses 24h; that's our default. [R31] [FS]

### Phase 0
- Not in phase 0: group chat is cut; phase 1 and 2 unchanged. [M1037]

---

## Inbox (`inbox`)
URL: /mockups/?style=fresh&device=phone#inbox  ·  desktop: /mockups/?style=fresh&device=desktop#inbox

### Purpose
- Inbox tab: your postup chats. [FS] [F096]

### Scenarios
- Signed out: sign-in sheet over it; no unread dot. [unsourced]
- Signed in: as drawn. [drawn]

### Behavior
- Phase 2: Chats | Activity tabs. Ended chats dimmed. Unread dot on the tab. Root tab: no Back. [FS] [R13]

### Phase 1 version
- Phase 1: ONE list, no Chats/Activity tabs (was the separate screen inbox-one; #inbox-one still opens it). [M1033] [M1035]
- Each row is a postup's chat, newest first, with an unread dot. [M1033]
- Postup alerts (someone joined, extended, ended) show as system lines in that chat and in the row preview, e.g. "Jon joined"; the preview keeps the latest message visible. [M1033] [M1034]
- Alerts not tied to a chat get their own row; none are drawn in phase 1 since following is not phase 1. [M1033] [M1034]
- Ended postups stay in the list, dimmed, and open the ended page. Root tab: no Back. [M1033]

### Phase 0
- Not in phase 0: the Inbox is cut; phase 1 and 2 unchanged. [M1037]

---

## Inbox · Activity (`activity`)
URL: /mockups/?style=fresh&device=phone#activity  ·  desktop: /mockups/?style=fresh&device=desktop#activity

### Purpose
- Requests, joins, "said yes", messages, follows. [FS]

### Scenarios
- Signed out: sign-in sheet over it. [unsourced]
- Signed in: as drawn. [drawn]

### Behavior
- Each row opens the related screen (request → `#live`, message → `#chat`, follow → `#profile`). [drawn]

### Open
- Email alerts. [TK§4]

---

## Profile (`profile`)
URL: /mockups/?style=fresh&device=phone#profile  ·  desktop: /mockups/?style=fresh&device=desktop#profile

### Purpose
- Someone's public profile. [FS] [F065]

### Scenarios
- None live: no live card. [M1018]
- Signed out: Follow → sign-in sheet. [FS]
- Signed in: Follow toggles. [FS]

### Behavior
- Live card, avatar, bio, "N postups · since Sep", Follow, regular cafes, projects, past postups. [FS] [R76]
- ⋯ → report / block. [FS] [F059]

### Phase versions
- Phase 1 version hides: project (phase-2 screens or Building mode). [M1035]

---

## My profile (`me`)
URL: /mockups/?style=fresh&device=phone#me  ·  desktop: /mockups/?style=fresh&device=desktop#me

### Purpose
- Your own profile. [FS] [F065]

### Scenarios
- Signed out: sign-in sheet over it. [unsourced]
- Signed in: as drawn. [drawn]

### Behavior
- Live card → `#live`, Edit profile, gear → `#settings`. [FS]
- Desktop rail avatar opens this. [FS]

### Phase versions
- Phase 1 version hides: tide-clock-updated-sun (phase-2 screens or Building mode). [M1035]

---

## Settings (`settings`)
URL: /mockups/?style=fresh&device=phone#settings  ·  desktop: /mockups/?style=fresh&device=desktop#settings

### Purpose
- Notification toggles; Account: Blocked people, Sign out, Delete account. [FS] [F065]

### Scenarios
- Signed out: sign-in sheet over it. [unsourced]
- Signed in: as drawn. [drawn]

### Unsourced
- Account deletion in the app (store guideline 5.1.1). [R43⚠]

### Open
- Email alerts. [TK§4]

### Gap fixes
- Gap fix (Oct 25): Sign out signs you out and lands on Home (was the share-link page); Delete account also lands on Home, signed out. [M1025]

---

## Report (`report`)
URL: /mockups/?style=fresh&device=phone#report  ·  desktop: /mockups/?style=fresh&device=desktop#report

### Purpose
- Report a person, postup or message: reason + optional details. [F059] [drawn]

### Scenarios
- Same in all scenarios. [M1018]

### Unsourced
- Admin reports page for Martin only. [R30⚠]

### Open
- No user ban system yet. [TK§4]

### Trust (anti-trolling)
- Several reports from different people hide the postup until it's reviewed. [M1039]

---

## Reported (`reported`)
URL: /mockups/?style=fresh&device=phone#reported  ·  desktop: /mockups/?style=fresh&device=desktop#reported

### Purpose
- Thanks; offer to block too. [FS]

### Scenarios
- Same in all scenarios. [M1018]

### Copy
- "They won't know you reported them." No safety tips. [FS] [F059]

---

## Share link · project (`invite-project`)
URL: /mockups/?style=fresh&device=phone#invite-project  ·  desktop: /mockups/?style=fresh&device=desktop#invite-project

### Purpose
- Logged-out landing for a shared project link. [F067] [R39]

### Scenarios
- Signed out: Follow 🔒 → sign-in sheet. [FS]
- Signed in: Follow toggles to Following. [FS]

### Copy
- "Maya is building Star Fox 64 mod" — see updates, follow, or join her next postup. [FS]

### Behavior
- Follow needs sign-in. [FS]

---

## Home overlay · alternative, not chosen (`home-overlay-alt`)
URL: /mockups/?style=fresh&device=phone#home-overlay-alt  ·  desktop: /mockups/?style=fresh&device=desktop#home-overlay-alt

### Purpose
- Comparison only: a projects card floating over a dimmed map. **Alternative, not chosen**; Home uses the Live · Building switch instead. [M1018b]

### Scenarios
- Same in all scenarios. [M1018]

### Behavior
- Card: 3 projects, See all projects, Post up, Show map (hides the card). [M1018b] [drawn]
- Heading "What people are building". [M1018c]

### Phase versions
- Phase 1 version hides: project, project-2, project-3, see-all-projects (phase-2 screens or Building mode). [M1035]

---

## Post up · already posted up (`post-already`)
URL: /mockups/?style=fresh&device=phone#post-already  ·  desktop: /mockups/?style=fresh&device=desktop#post-already

### Purpose
- Shown when you tap Post up (or finish signing in to post) while you already have a live postup: "You're already posted up at Lot 1 Coffee", with View your postup. One live postup per account, so a troll can't flood the map. [M1039]

### Scenarios
- Signed in with a live postup only (data condition has-live-postup swaps You're posted up for this) [M1040]. Same with live nearby or none. [M1039]

---

## Post up · too far away (`post-far`)
URL: /mockups/?style=fresh&device=phone#post-far  ·  desktop: /mockups/?style=fresh&device=desktop#post-far

### Purpose
- Shown instead of going live when the chosen place is not near where you are: "You're too far away", with Pick a cafe near you. Posting only works for places near your real location. [M1039]

### Behavior
- The check is best effort in the browser: it uses the browser's location, which the user can deny or fake. If location is denied, posting is blocked with this screen's message rather than allowed. [M1039]

---

## Sheet · Block (`ov-block`)
URL: /mockups/?style=fresh&device=phone&ov=block#postup  ·  desktop: /mockups/?style=fresh&device=desktop&ov=block#postup · shown over #postup

### Purpose
- Block: you won't see each other's postups or messages; they aren't told. [FS] [F059]

### Scenarios
- Same in all scenarios. [M1018]

### Gap fixes
- Gap fix (Oct 25): the sheet links to Settings (Blocked people) to manage or undo blocks. [M1025]

---

## Sheet · Delete account (`ov-delacct`)
URL: /mockups/?style=fresh&device=phone&ov=delacct#settings  ·  desktop: /mockups/?style=fresh&device=desktop&ov=delacct#settings · shown over #settings

### Purpose
- Confirm deleting profile, postups and projects; can't be undone. [FS] [drawn]

### Scenarios
- Same in all scenarios. [M1018]

### Gap fixes
- Gap fix (Oct 25): Delete account signs you out and lands on Home. [M1025]

---

## Sheet · Directions (`ov-dirs`)
URL: /mockups/?style=fresh&device=phone&ov=dirs#joined  ·  desktop: /mockups/?style=fresh&device=desktop&ov=dirs#joined · shown over #joined

### Purpose
- Open in Apple Maps / Google Maps. [FS]

### Scenarios
- Same in all scenarios. [M1018]

### Unsourced
- Ledger item for directions. [R25⚠]

---

## Sheet · End postup (`ov-endlive`)
URL: /mockups/?style=fresh&device=phone&ov=endlive#live  ·  desktop: /mockups/?style=fresh&device=desktop&ov=endlive#live · shown over #live

### Purpose
- Confirm ending; joiners and anyone waiting get an alert. [FS] [drawn]

### Scenarios
- Same in all scenarios. [M1018]

---

## Sheet · Leave (`ov-leave`)
URL: /mockups/?style=fresh&device=phone&ov=leave#joined  ·  desktop: /mockups/?style=fresh&device=desktop&ov=leave#joined · shown over #joined

### Purpose
- Confirm leaving; the poster gets an alert. [FS] [drawn]

### Scenarios
- Same in all scenarios. [M1018]

### Phase 0
- Not in phase 0: leaving early is cut; phase 1 and 2 unchanged. [M1037]

---

## Sheet · More (`ov-more`)
URL: /mockups/?style=fresh&device=phone&ov=more#postup  ·  desktop: /mockups/?style=fresh&device=desktop&ov=more#postup · shown over #postup

### Purpose
- View profile, Share, Report, Block. [FS] [F059]

### Scenarios
- Same in all scenarios. [M1018]

---

## Sheet · Message options (`ov-msg`)
URL: /mockups/?style=fresh&device=phone&ov=msg#chat  ·  desktop: /mockups/?style=fresh&device=desktop&ov=msg#chat · shown over #chat

### Purpose
- Copy, Report message, Block sender. [F096] [FS]

### Scenarios
- Same in all scenarios. [M1018]

---

## Sheet · Share (`ov-share`)
URL: /mockups/?style=fresh&device=phone&ov=share#posted  ·  desktop: /mockups/?style=fresh&device=desktop&ov=share#posted · shown over #posted

### Purpose
- Share sheet: link with Copy, then Messages / WhatsApp / Email / More. [drawn]

### Scenarios
- Same in all scenarios. [M1018]

### Unsourced
- Share opens this sheet, never the poster's success screen. [R41⚠]

---

## Sheet · Sign in (join, ask, post, follow, create, update) (`ov-signin`)
URL: /mockups/?style=fresh&device=phone&ov=signin#profile  ·  desktop: /mockups/?style=fresh&device=desktop&ov=signin#profile · shown over #profile

### Folded pages
- `#join-signin`, `#ask-signin`, `#post-signin` and `#attach-signin` are no longer pages: their button opens this sheet over the same page (`act`), and signing in continues to the action. Old links redirect here. [M1031-draft]

### Purpose
- Sign-in sheet for Follow, Create project and Post update when signed out. Signing in switches the toggle to Signed in and continues. [FS] [M1018]

### Scenarios
- Signed out only; signed in never shows it. [FS]

### Was #join-signin (over #postup): Purpose
- Sign-in sheet over the postup when you tap Join (also used by Follow on `#invite-project`). [FS] [drawn]

### Was #join-signin (over #postup): Scenarios
- Signed out: the sheet. [FS]
- Signed in: no sheet; shows `#postup`. [FS] [M1018]

### Was #join-signin (over #postup): Behavior
- Success → `#joined`. [FS]

### Was #ask-signin (over #postup-ask): Purpose
- Sign-in sheet before asking to join. Success → `#ask`. [FS] [drawn]

### Was #ask-signin (over #postup-ask): Scenarios
- Signed in: no sheet; shows `#postup-ask`. [FS] [M1018]

### Was #post-signin (over #post): Purpose
- The global sign-in sheet, shown at the moment of action. Variants: join, ask, attach. [FS]

### Was #post-signin (over #post): Scenarios
- Signed out: the sheet, as drawn. [FS]
- Signed in: no sheet; shows `#post`. [FS] [M1018]

### Was #post-signin (over #post): Behavior
- Continue with Apple / Google, "Not now". The build also adds a dev sign-in and "Use a PostUp username" (→ /login). [FS]
- Only at post, join, follow, new project. [FS]
- Success → `#posted`. [drawn]

### Was #post-signin (over #post): Unsourced
- Every "Log in" link opens this sheet, not the /login page. [R10⚠]

### Was #attach-signin (over #project-attach): Purpose
- Sign-in sheet when posting up for a project. Success → `#posted`. [FS] [drawn]

### Was #attach-signin (over #project-attach): Scenarios
- Signed in: no sheet; shows `#project-attach`. [FS] [M1018]

### Sign-in options
- Exactly four options in every phase: Continue with Apple, Google, X and GitHub. No email or password, so every account is tied to a verified identity. [M1039]

---

## Sources cited
- **F003** — Map provider must have a hard cap; prefer failing over surprise charges. (Martin, S03 t63u): “I'd like to find a map provider that has some limit cap so I don't get charged a bunch if we get lots of traffic, I'd rather the site jsut fail”
- **F004** — Tile coverage: the whole world. (Martin, S03 t70u): “the whole world”
- **F006** — Rejected paid Workers plan; go back to free tile plan. (Martin, S04 t90u): “ok let's switch back to one of those free plans”
- **F007** — Map tiles: Stadia Maps. (Martin, S04 t92u): “ok cool let's do stadia”
- **F013** — General UX rule: little on screen at a time; drill-down with back button. (Martin, S05 t119u): “In general I want to stick to there is always not much on the screen at at time”
- **F024** — Build in order of need; projects first because an empty map would greet users. (Martin, S08-mockups-1 t192u): “I want to develop features int he order that we will need them. It sounds liek the proejct section of postup is more important since an empty map woudl await users otherwise”
- **F026** — Mockups link to each other. (Martin, S08-mockups-1 t194u): “can you make the mockups link to each other?”
- **F029** — Proposal (accepted in later work): feed when no one live, map when live. (PostUp PM (assistant), S08-mockups-1): “When no one is live, I'd open on a feed instead, with recent postups, project updates and a big "Post up" button, and keep the map one tap away for picking a cafe. Once there are live postups, open on the map, since that's when it's exciting.”
- **F030** — Alternate feed-first mock; think about appeal. (Martin, S08-mockups-1 t197u): “yeah make it an alternate mock so I can compare. And think deep about what will be appeaing to people”
- **F031** — Consider images in feed. (Martin, S08-mockups-1 t198u): “(like do w eneed images, etc)”
- **F032** — Google photos never in feed. (PostUp PM (assistant), S08-mockups-1): “**Google photos stay out of the feed.** Their terms only allow them inside the Google card on a cafe's page.”
- **F033** — Optional photo ask after posting. (PostUp PM (assistant), S08-mockups-1): “after someone posts, ask "Add a photo of your spot?" as an optional step, so it doesn't slow posting down.”
- **F035** — Never say it's quiet. (Martin, S08-mockups-1 t200u): “I don't think we even need to say it's quiet right now btw”
- **F036** — Keep current style; try other fundamental styles. (Martin, S08-mockups-1 t201u): “this looks great! are there other fundamental styles we can try (keep this even if we make another style)”
- **F043** — First-visit experience required; fall back to projects in general when nothing this week. (Martin, S11 t244u): “the final site doesn't seem like it has the first experience liek we talked about? If there aren't things from this week, we should just show projects in general”
- **F044** — No map when no postups; focus on projects. (Martin, S11 t247u): “We weren't supposed to show the map when there's no post ups, we were going to focus on projects.”
- **F046** — Tab always called Home. (Martin, S11 t252u): “I think we just always call the map tab home btw”
- **F051** — Nearby feed on desktop should not show the map. (Martin, S08-mockups-2 t207u): “huh, but nearby feed with photos on desktop still shows the map?”
- **F052** — Projects must not show the map. (Martin, S08-mockups-2 t208u): “why does clicking on projects shwo the map?”
- **F053** — Map only on map, cafe and postup screens. (PostUp PM (assistant), S08-mockups-2): “The map now only shows on the map, cafe and postup screens.”
- **F055** — Join mode is a per-postup setting by the poster; poster is alerted. (Martin, S08-mockups-2 t210u): “1. That can be a setting on the postup by whoever started it. I did have in mind we'd alert the person starting it.”
- **F056** — Where-I'm-sitting note/picture: to-do. (Martin, S08-mockups-2 t210u): “2. You should be able to put a description of where you are or a picture.. let's leave this on the todo list for now”
- **F057** — Managing your own postup is important. (Martin, S08-mockups-2 t210u): “3. This is an important one, we should mock it up.”
- **F058** — Doubts the map as cafe picker. (Martin, S08-mockups-2 t210u): “idk if a map is the best way? A map is more useful when there is a list of curated good cafes to go to, but we don't have that starting out.”
- **F059** — Report and block yes; no safety tips. (Martin, S08-mockups-2 t210u): “5. Reporting and blocking woudl be good to have. Idk about safety tips, this site is for adults and they should be smart enough to understand the risks.”
- **F060** — Profile/account needed; fix wrong links; add ended/failed states. (Martin, S08-mockups-2 t210u): “8. yeah we need this, any ideas? 9. sure fix those 10. sure we can add those.”
- **F061** — Chat at launch; reason when requesting to join. (Martin, S08-mockups-2 t210u): “and yes, we need chat at launch. I think you can leave a reason why you want to join when requesting to join a postup where approval is required, and there is a chat for people in the postup”
- **F062** — Cafe picking via search sheet (agreed). (PostUp PM (assistant), S08-mockups-2): “Posting up opens a "Where are you?" sheet that lists nearby cafes by distance, with a search box.”
- **F063** — Dismissable first-visit welcome. (PostUp PM (assistant), S08-mockups-2): “A one-line welcome at the top of the feed the first time ("Post up at a cafe and see who's working nearby"), which you can dismiss.”
- **F064** — Phone and desktop menus match. (PostUp PM (assistant), S08-mockups-2): “**7. What I meant:** the phone and desktop layouts disagree. Desktop has a Nearby tab and phone doesn't, so I'll make the menus match.”
- **F065** — Profile contents. (PostUp PM (assistant), S08-mockups-2): “**8. Profile:** your photo and name, a short bio, and your regular cafes.”
- **F066** — Agreed to search picker, welcome/share pages (plus projects), menus, profile. (Martin, S08-mockups-2 t211u): “4 - ok sounds good. 6. sure that sounds good - thoguh that doesn't cover the project updates section of the site. 7. ok good yeah choose whatever you think is best. 8. Cool yeah that works”
- **F067** — Projects first-visit line and project share landing. (PostUp PM (assistant), S08-mockups-2): “The Projects page gets its own first-visit line”
- **F070** — Cafe visibility asked; no Martin answer in transcript. (PostUp PM (assistant), S08-mockups-2): “the mockups show a postup's cafe name before anyone joins, but older copy said the exact spot stays hidden until the poster approves. Which do you want?”
- **F076** — All mockup styles via dev-only setting. (Martin, S08-mockups-3 t231u): “it'd be cool if we supported all the styling choices you did in the mockups, it can be a dev only setting that I can adjust in these mockups”
- **F085** — Google Photos/Places API cost concern — easy to overcharge. (Martin, S07 t164u): “My main concern there is the Google Photos api being heavy and easy to get overcharged”
- **F086** — App will encourage users to take photos. (Martin, S07 t165u): “So my app will encourage you to take photos”
- **F095** — Builder brief: join mode per-postup; ask-to-join with reason (parent→builder brief, S08-mockups-builder-2): “Join mode is a per-postup setting chosen by the poster: 'Anyone can join' or 'Ask to join'. Ask-to-join: joiner writes a short reason; poster gets an alert and approves/declines”
- **F096** — Builder brief: chat at launch (parent→builder brief, S08-mockups-builder-2): “Chat at launch: group chat per postup for joined people + poster; inbox listing chats; chat has report/block per message”
- **F097** — Builder brief: Where are you? cafe search sheet (parent→builder brief, S08-mockups-builder-2): “Where are you?' sheet: nearby cafes list by distance + search box (Google Places Autocomplete in our UI is fine; note attribution)”
- **F098** — Builder brief: dismissable first-visit welcome (parent→builder brief, S08-mockups-builder-2): “one-line welcome atop feed ('Post up at a cafe”
- **F110** — UX review: first-time visitor not told what PostUp is (UX-review subagent, S08-mockups-ux-review): “first-time visitor isn't told what PostUp is, there's no reason to trust a stranger, and after you post up or join, the flow just stops”
- **F112** — UX review gap: manage live postup (UX-review subagent, S08-mockups-ux-review): “Managing your own postup:** once posted, nothing shows you're live”
- **R1** — requirements.md item 1: No live postups means no map on home. Home focuses on projects instead; the map appears only when postups exist.
- **R2** — requirements.md item 2: When postups are live, home is the map with "Live now" (side panel on desktop).
- **R3** — requirements.md item 3: With no activity this week, home and the feed fall back to recent projects of any age. Never empty or "quiet" copy.
- **R4** — requirements.md item 4: No empty or "quiet" copy anywhere ("No posts yet", "Nothing yet", "Nobody.", "quiet").
- **R5** — requirements.md item 5: First-visit explainer: what PostUp is (cafes, postups, join), dismissable.
- **R6** — requirements.md item 6: First-visit guidance on Projects.
- **R7** — requirements.md item 7: Location context, e.g. "Near Westside, Los Angeles".
- **R8** — requirements.md item 8: Launch area is Playa Vista / Westside LA as the fallback centre (D1).
- **R9** — requirements.md item 9: Sign-in only at the moment of action, as a sheet over the current screen (Apple + Google).
- **R10** — requirements.md item 10: Every "Log in" link opens the sheet, not the /login page.
- **R11** — requirements.md item 11: Signed-out drafts survive sign-in.
- **R12** — requirements.md item 12: Phone tab bar: Map, Nearby, Post up, Projects, Inbox. Desktop left rail with the same items. Consistent across devices.
- **R13** — requirements.md item 13: Root tabs have no Back button.
- **R14** — requirements.md item 14: No "Mockups" link in the real nav.
- **R15** — requirements.md item 15: Avatar in nav and a visible signed-in vs signed-out difference.
- **R16** — requirements.md item 16: Sign in required to post; anonymous posting is off (D3).
- **R17** — requirements.md item 17: Post form: cafe preselected, a real "Change" picker ("Where are you?" with nearby list and search), "Working on" text, project chips, Until 1h/2h/3h/time, Who can join.
- **R18** — requirements.md item 18: Default join mode is "Anyone can join" (D5).
- **R19** — requirements.md item 19: Attach-to-project requires sign-in, and the past option reads "I was here earlier".
- **R20** — requirements.md item 20: Optional "Add a photo of your spot", asked after posting on the confirmation screen; never required.
- **R21** — requirements.md item 21: Location permission explainer, plus a denied state that falls back to search/pick.
- **R22** — requirements.md item 22: Manage your live postup: time left, Extend, Edit, End, shown on home.
- **R23** — requirements.md item 23: Ask-to-join hides the cafe (neighborhood only) until approved (D2).
- **R24** — requirements.md item 24: Explain what Join means ("Let Maya know you're coming, then say hi at the cafe").
- **R25** — requirements.md item 25: Directions open Apple/Google Maps.
- **R30** — requirements.md item 30: Admin reports page for Martin only.
- **R31** — requirements.md item 31: Chat for poster and approved joiners, readable 24h after end (D6).
- **R32** — requirements.md item 32: Projects grid with Nearby / Following / Mine tabs that work, each with a friendly empty state.
- **R34** — requirements.md item 34: Test or hidden projects never show.
- **R35** — requirements.md item 35: Project page, updates timeline with images, owner posts updates.
- **R36** — requirements.md item 36: Google Places content only inside UI Kit widgets, never in the feed; we store only `place_id`.
- **R37** — requirements.md item 37: Google card failure falls back ("Details unavailable", Open in Maps, Retry).
- **R38** — requirements.md item 38: Feed photos come from users and projects only; fallback is a tinted tile, never a grey box.
- **R39** — requirements.md item 39: Share landings: live postup ("X is working at Y till Z. Join?"), ended postup (→ what's nearby), project ("X is building Y").
- **R40** — requirements.md item 40: Feed items link person → profile, cafe → cafe, project → project.
- **R41** — requirements.md item 41: Share opens a share sheet (not the poster's success screen).
- **R43** — requirements.md item 43: Account deletion in the app (store guideline 5.1.1).
- **R46** — requirements.md item 46: Offline: a full offline screen (mockup), not just a banner.
- **R47** — requirements.md item 47: Ended / full / cancelled states.
- **R53** — requirements.md item 53: Nav tab for / is always labeled "Home" (never "Map").
- **R69** — requirements.md item 69: The map shows only on map, cafe and postup screens; Projects and the Nearby feed never show it.
- **R76** — requirements.md item 76: Profile: photo, name, bio, regular cafes, projects, past postups, follow button, settings and sign out.
- **FS** — final-screens.md (final screens answer, Oct 2026)
- **M1018** — Martin, Oct 18 2026 (relayed by the PM): every page gets a scenario toggle (signed out/in × live nearby/none) and renders that scenario; pages that do not differ say "same in all scenarios"; mark the home page (/) clearly
- **M1018b** — Martin, Oct 18 2026 (relayed by the PM): Home (/) has two modes on one URL, Live (map + Live now) and Building (projects preview, See all projects, Post up, This week); default by whether anyone is live; Live · Building switch; banner when someone goes live in Building; draw the overlay-on-map version as #home-overlay-alt, alternative, not chosen
- **M1018c** — Martin, Oct 18 2026 (relayed by the PM): the Building heading is "What people are building" (not "nearby"); the list is sorted closest-first and shows the closest projects available even if none are local; never claim "nearby" unless they are
- **M1024** — Martin, Oct 24 2026 (relayed by the PM): keep tracking user types/scenarios and also track critical flows: a type of user arrives in a certain situation and goes through a scenario step by step; draft all important MVP flows
- **M1025** — Martin, Oct 25 2026 (relayed by the PM): a flow map, a state machine from a first-time visitor (not registered) showing how users reach the starting point of each flow
- **M1031-draft** — PM draft decision, Oct 31 2026 (model phase 2, approved scope; each one listed for Martin to confirm)
- **M1032** — Martin, Oct 28 2026: phase scope decisions (phase 2 = MVP; ask/approve in phase 2; merged flows; empty area shows recent activity and projects)
- **M1033** — Martin, Oct 28 2026: phase-1 Inbox is one list (no Chats/Activity tabs)
- **M1034** — Martin, Oct 28 2026: projects move to phase 2
- **M1035** — Martin, Oct 28 2026: per-phase screen versions
- **M1036** — Martin, Oct 28 2026: ask to join hidden in phase 1
- **drawn** — the mockup drawing itself
- **unsourced** — no source; confirm with Martin
- **TK§1** — mockup-takeaways.md (mockup session takeaways) §1
- **TK§2** — mockup-takeaways.md (mockup session takeaways) §2
- **TK§4** — mockup-takeaways.md (mockup session takeaways) §4

---

# Critical flows
Critical flows (Martin, Oct 24 2026 [M1024]): a type of user arrives in a certain situation and goes through a scenario step by step. Each step names the screen and the scenario params (auth, live, Home mode, sheet). Flows marked Draft were inferred from the screen notes; confirm with Martin.

## Flow: First visit (`first-visit`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.live.live** · user: Curious what this is; sees people live · action: arrives at / · edge: entry
   - Home in Live mode: map + Live now. [M1018b] [M1025]
   - next site states: **postup@out.live** (M 2), cafe@out.live (cafe), quiet@out.live (Locate), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), postup-ask@out.live (T), home@out.live.building (Building), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (cafe (Google card fails))
   - enterable flows: first-visit--browse step 1 (if Curious what this is; sees people live), first-visit--live-already-posted step 1 (if Curious what this is; sees people live), first-visit--live-post step 1 (if Curious what this is; sees people live), first-visit--live-too-far step 1 (if Curious what this is; sees people live), first-visit--not-now step 1 (if Curious what this is; sees people live), first-visit--follow-project step 1 (if Curious what this is; sees people live)
2. **postup@out.live** · user: What is she doing? · action: taps Maya's live row · edge: tap: M Maya Live Bean Theory · till 4pm
   - Her live postup: who, cafe, till when; Join shows 🔒. Projects are phase 2, so the newcomer learns by example from a live postup. [FS] [M1024] [M1034]
   - next site states: back (Back), postup+more@out.live (More), **profile@out.live** (M Maya Live · till 4pm), cafe@out.live (Bean Theory 0.4 mi · 8 min walk), postup+signin@out.live (Join), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), postup+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Adding a new Corne), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: first-visit--not-now step 2 (if What is she doing?), first-visit--ended-not-now step 4 (if Could go to this one), first-visit--link-ended step 4 (if Could go to this one)
3. **profile@out.live** · user: Who is behind it? · action: taps Maya · edge: tap: M Maya Live · till 4pm
   - Maker's profile: past postups, regular cafes, live now. [FS] [F065] [M1025]
   - next site states: back (Back), profile+more@out.live (More), **postup@out.live** (Live at Bean Theory Till 4pm · Sta), profile+signin@out.live (Follow), cafe@out.live (Bean Theory), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Updated yesterday), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit--not-now step 3 (if Who is behind it?), first-visit--ended-project step 4 (if Who makes this?), first-visit--follow-project step 4 (if Who makes this?), first-visit--link-project step 3 (if Who makes this?)
4. **postup@out.live** · user: She's live right now · action: taps Live at Bean Theory · edge: tap: Live at Bean Theory Till 4pm · Sta
   - Her live postup; Join shows 🔒. [FS] [M1024]
   - next site states: back (Back), postup+more@out.live (More), profile@out.live (M Maya Live · till 4pm), cafe@out.live (Bean Theory 0.4 mi · 8 min walk), **postup+signin@out.live** (Join), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), postup+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Adding a new Corne), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: first-visit--not-now step 2 (if What is she doing?), first-visit--ended-not-now step 4 (if Could go to this one), first-visit--link-ended step 4 (if Could go to this one)
5. **postup+signin@out.live** · user: Wants to join; asked to sign in · action: taps Join 🔒 · edge: tap: Join
   - Join → sign-in sheet (Apple / Google). [FS] [TK§1] [M1024]
   - next site states: postup@out.live (close), postup@in.live (Continue with Apple), **joined@in.live** (signs in → continues)
   - enterable flows: first-visit--not-now step 5 (if Wants to join; asked to sign in), first-visit--ended-not-now step 5 (if Wants to join; asked to sign in), first-visit--link-ended step 5 (if Wants to join; asked to sign in)
6. **joined@in.live** · user: Signed in; committed · action: signs in · edge: tap: Continue with Apple
   - Signed in and joined in one go; the join is not lost. [FS] [M1018] [M1024]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), inbox@in.live (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit step 3 (if Decides to join), registered-visit--joined step 1 (if Plans changed), registered-visit--joined-chat step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)

### Connected flows [M1025]
- `first-visit--ended-not-now`: branch out at step 2→4, step 5→5; merge in at step 2 (from its step 4), step 4 (from its step 4)
- `first-visit--follow-project`: branch out at step 1→1, step 3→4; merge in at step 3 (from its step 4)
- `first-visit--link-ended`: branch out at step 2→4; merge in at step 2 (from its step 4), step 4 (from its step 4)
- `first-visit--not-now`: branch out at step 4→2, step 5→5; merge in at step 4 (from its step 2)
- `first-visit--ended-project`: branch out at step 3→4; merge in at step 3 (from its step 4)
- `first-visit--link-project`: branch out at step 3→3; merge in at step 3 (from its step 3)
- `registered-visit`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit--browse`: branch out at step 1→1; merge in at —
- `first-visit--live-already-posted`: branch out at step 1→1; merge in at —
- `first-visit--live-post`: branch out at step 1→1; merge in at —
- `first-visit--live-too-far`: branch out at step 1→1; merge in at —
- `registered-visit--joined`: branch out at step 6→1; merge in at —
- `registered-visit--joined-chat`: branch out at step 6→1; merge in at —
- `registered-visit--joined-project`: branch out at step 6→1; merge in at —

### Screens
1. `#home` · auth=out live=live mode=live — Home in Live mode: map + Live now. [M1018b] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&mode=live&ph=post-and-join#home)
2. `#postup` · auth=out live=live — Her live postup: who, cafe, till when; Join shows 🔒. Projects are phase 2, so the newcomer learns by example from a live postup. [FS] [M1024] [M1034] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#postup)
3. `#profile` · auth=out live=live — Maker's profile: past postups, regular cafes, live now. [FS] [F065] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#profile)
4. `#postup` · auth=out live=live — Her live postup; Join shows 🔒. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#postup)
5. `#postup` + sheet `signin` · auth=out live=live — Join → sign-in sheet (Apple / Google). [FS] [TK§1] [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=post-and-join#postup)
6. `#joined` · auth=in live=live — Signed in and joined in one go; the join is not lost. [FS] [M1018] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#joined)

### Branches and edge cases
- Switches to Building mode for the welcome line and projects: phase 2, since projects are phase 2. [M1034]
- Joins straight from Live now: taps a live row, Join 🔒, sign-in sheet, joined in one go (was Curious visitor joins someone live). [FS] [M1018] [M1024]
- Follows the maker instead of joining: Follow 🔒 → sign-in sheet → signed in and following (was Curious browser). [FS] [M1025]
- No idea what PostUp is: taps the first live person, then the cafe, to understand by example (was Stumbled on it). [FS] [M1025]
- Nobody live: Home opens in Building, so the flow starts at the projects (merged from the old first-visit-none flow). [M1018b] [M1025]
- Taps Post up in the tab bar from any entry: the Post up branches (Post up is in the tab bar, so every entry can post up). [M1025] [M1043]
- Not now on the sheet: stays signed out, nothing lost. [drawn] [M1025]
- Never empty or "quiet" copy when nothing is live. [F035] [R4]
- Nobody live: Home opens in Building, where the welcome line shows first. [M1018b] [drawn] [M1025]
- Dismisses the welcome (×): it should stay dismissed. [drawn] [unsourced]
- Leaves after the first screen: the value has to be clear without scrolling. [M1025]
- Not now on the sheet: stays on the postup, still signed out. [drawn] [M1024]
- Switches to Building to look at projects first. [M1018b] [M1024]

### Success criteria
- No sign-in before an action. [FS]
- After sign-in the original action completes. [M1018] [M1024]
- Sees live and past content without signing in. [FS] [M1025]
- Sign-in asked only at an action (Follow). [FS] [TK§1]
- Knows what PostUp is from the first screen in either mode. [M1025]
- Reaches a live postup or a project in one tap, no sign-in. [FS] [M1025]

### Needs Martin's decision
- No share links in phase 0: the shared-link ways in (#invite, #invite-ended) and every Share button are phase 1+. [M1046]

---

## Flow: First visit → Already posted up (`first-visit--already-posted`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--already-posted.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.none.live** · user: Nobody around right now · action: arrives at / · edge: entry
   - Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035]
   - next site states: cafe@out.none (cafe), quiet@out.none (Locate), **post@out.none** (Post up), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), home@out.none.building (Building), projects@out.none (Projects), empty-area@out.none (no recent postups nearby), cafe-gfail@out.none (cafe (Google card fails))
   - enterable flows: first-visit--nobody step 1 (if Nobody around right now), first-visit--post step 1 (if Nobody around right now), first-visit--too-far step 1 (if Nobody around right now)
2. **post@out.none** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.none** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.none (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
3. **where@out.none** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.none (Post up), **where-search@out.none** (Search cafes), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--post step 3 (if Not at the nearest cafe), first-visit--too-far step 3 (if Not at the nearest cafe), first-visit--post-final step 3 (if Not at the nearest cafe), first-visit--quiet-post step 3 (if Not at the nearest cafe)
4. **where-search@out.none** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.none (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.none** (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
5. **where-search+signin@out.none** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.none (close), where-search@in.none (Continue with Apple), posted@in.none (signs in → continues), **post-already@in.none** (signs in → continues (you already have a live postup)), post-far@in.none (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
6. **post-already@in.none** · user: Forgot they're already live at Lot 1 · action: posts · edge: tap: Continue with Apple (you already have a live postup)
   - You're already posted up at Lot 1 Coffee, with View your postup. [M1039]
   - next site states: back (Back), **live@in.none** (View your postup), home@in.none.live (Back to map), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Back to map), projects@in.none (Projects)
   - enterable flows: first-visit--live-already-posted step 6 (if Forgot they're already live at Lot 1), registered-visit--already-posted step 3 (if Forgot they're already live at Lot 1)
7. **live@in.none** · user: Checks on the postup they have · action: taps View your postup · edge: tap: View your postup
   - Their live postup. [M1039]
   - next site states: back (Back), post-edit@in.none (Edit), profile@in.none (J Jon On the way · 10 min), live+endlive@in.none (End postup), home@in.none.live (Home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), live+share@in.none (Share), chat@in.none (Group chat), inbox@in.none (Inbox), project@in.none (Star Fox 64 mod), home@in.none.building (Home), projects@in.none (Projects)
   - enterable flows: registered-visit--post step 4 (if Managing their postup), registered-visit--hosting step 1 (if Live; wants more time), registered-visit--hosting-project step 1 (if Live; wants more time), host-approve step 2 (if Deciding on the request)

### Connected flows [M1025]
- `first-visit--live-already-posted`: branch out at step 2→2, step 4→4, step 5→5, step 6→6; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5), step 6 (from its step 6)
- `first-visit--live-post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--live-too-far`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--ended-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--link-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--post-final`: branch out at step 5→5; merge in at step 2 (from its step 2)
- `first-visit--quiet-post`: branch out at step 5→5; merge in at step 2 (from its step 2)
- `registered-visit--already-posted`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `registered-visit--post`: branch out at step 7→4; merge in at step 7 (from its step 4)
- `host-approve`: branch out at step 7→2; merge in at step 7 (from its step 2)
- `first-visit--nobody`: branch out at step 1→1; merge in at —
- `first-visit--post`: branch out at step 5→5; merge in at —
- `first-visit--too-far`: branch out at step 5→5; merge in at —
- `registered-visit--hosting`: branch out at step 7→1; merge in at —
- `registered-visit--hosting-project`: branch out at step 7→1; merge in at —

### Screens
1. `#home` · auth=out live=none mode=live — Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=live&ph=post-and-join#home)
2. `#post` · auth=out live=none — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#post)
3. `#where` · auth=out live=none — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#where)
4. `#where-search` · auth=out live=none — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#where-search)
5. `#where-search` + sheet `signin` · auth=out live=none — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=none&ov=signin&ph=post-and-join#where-search)
6. `#post-already` · auth=in live=none — You're already posted up at Lot 1 Coffee, with View your postup. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#post-already)
7. `#live` · auth=in live=none — Their live postup. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#live)

### Success criteria
- One live postup per account; they land on a way to view the one they have. [M1039]

---

## Flow: First visit → Browses Nearby (`first-visit--browse`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--browse.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.live.live** · user: Curious what this is; sees people live · action: arrives at / · edge: entry
   - Home in Live mode: map + Live now. [M1018b] [M1025]
   - next site states: postup@out.live (M 2), cafe@out.live (cafe), quiet@out.live (Locate), **quiet-feed@out.live** (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), postup-ask@out.live (T), home@out.live.building (Building), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (cafe (Google card fails))
   - enterable flows: first-visit step 1 (if Curious what this is; sees people live), first-visit--live-already-posted step 1 (if Curious what this is; sees people live), first-visit--live-post step 1 (if Curious what this is; sees people live), first-visit--live-too-far step 1 (if Curious what this is; sees people live), first-visit--not-now step 1 (if Curious what this is; sees people live), first-visit--follow-project step 1 (if Curious what this is; sees people live)
2. **quiet-feed@out.live** · user: Wants to see everyone around · action: taps Nearby · edge: tap: Nearby
   - Nearby list of postups. [FS] [M1041]
   - next site states: me@out.live (S), quiet@out.live (quiet), post@out.live (Post up), cafe@out.live (Maya's photo), home@out.live.live (Home), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Maya's photo (Google card fails))
   - enterable flows: first-visit--ended-not-now step 2 (if Who else is around?), first-visit--ended-post step 2 (if Who else is around?), first-visit--link-ended step 2 (if Who else is around?), first-visit--ended-project step 2 (if Who else is around?)

### Connected flows [M1025]
- `first-visit--ended-not-now`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `first-visit--ended-post`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `first-visit--link-ended`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `first-visit--ended-project`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `first-visit`: branch out at step 1→1; merge in at —
- `first-visit--live-already-posted`: branch out at step 1→1; merge in at —
- `first-visit--live-post`: branch out at step 1→1; merge in at —
- `first-visit--live-too-far`: branch out at step 1→1; merge in at —
- `first-visit--not-now`: branch out at step 1→1; merge in at —
- `first-visit--follow-project`: branch out at step 1→1; merge in at —

### Screens
1. `#home` · auth=out live=live mode=live — Home in Live mode: map + Live now. [M1018b] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&mode=live&ph=post-and-join#home)
2. `#quiet-feed` · auth=out live=live — Nearby list of postups. [FS] [M1041] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#quiet-feed)

---

## Flow: First visit → Already posted up (`first-visit--live-already-posted`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--live-already-posted.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.live.live** · user: Curious what this is; sees people live · action: arrives at / · edge: entry
   - Home in Live mode: map + Live now. [M1018b] [M1025]
   - next site states: postup@out.live (M 2), cafe@out.live (cafe), quiet@out.live (Locate), quiet-feed@out.live (Nearby), **post@out.live** (Post up), me@out.live (S), inbox@out.live (Inbox), postup-ask@out.live (T), home@out.live.building (Building), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (cafe (Google card fails))
   - enterable flows: first-visit step 1 (if Curious what this is; sees people live), first-visit--browse step 1 (if Curious what this is; sees people live), first-visit--live-post step 1 (if Curious what this is; sees people live), first-visit--live-too-far step 1 (if Curious what this is; sees people live), first-visit--not-now step 1 (if Curious what this is; sees people live), first-visit--follow-project step 1 (if Curious what this is; sees people live)
2. **post@out.live** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.live** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.live (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
3. **where@out.live** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.live (Post up), **where-search@out.live** (Search cafes), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--live-post step 3 (if Not at the nearest cafe), first-visit--live-too-far step 3 (if Not at the nearest cafe), first-visit--ended-post step 4 (if Not at the nearest cafe), first-visit--link-post step 4 (if Not at the nearest cafe)
4. **where-search@out.live** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.live (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.live** (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
5. **where-search+signin@out.live** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.live (close), where-search@in.live (Continue with Apple), posted@in.live (signs in → continues), **post-already@in.live** (signs in → continues (you already have a live postup)), post-far@in.live (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
6. **post-already@in.live** · user: Forgot they're already live at Lot 1 · action: posts · edge: tap: Continue with Apple (you already have a live postup)
   - You're already posted up at Lot 1 Coffee, with View your postup. [M1039]
   - next site states: back (Back), **live@in.live** (View your postup), home@in.live.live (Back to map), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: first-visit--already-posted step 6 (if Forgot they're already live at Lot 1), registered-visit--already-posted step 3 (if Forgot they're already live at Lot 1)
7. **live@in.live** · user: Checks on the postup they have · action: taps View your postup · edge: tap: View your postup
   - Their live postup. [M1039]
   - next site states: back (Back), post-edit@in.live (Edit), profile@in.live (J Jon On the way · 10 min), live+endlive@in.live (End postup), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), live+share@in.live (Share), chat@in.live (Group chat), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: registered-visit--post step 4 (if Managing their postup), registered-visit--hosting step 1 (if Live; wants more time), registered-visit--hosting-project step 1 (if Live; wants more time), host-approve step 2 (if Deciding on the request)

### Connected flows [M1025]
- `first-visit--already-posted`: branch out at step 2→2, step 4→4, step 5→5, step 6→6; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5), step 6 (from its step 6)
- `first-visit--post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--too-far`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--post-final`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--quiet-post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--ended-post`: branch out at step 5→6; merge in at step 2 (from its step 3)
- `first-visit--link-post`: branch out at step 5→6; merge in at step 2 (from its step 3)
- `registered-visit--post`: branch out at step 7→4; merge in at step 7 (from its step 4)
- `host-approve`: branch out at step 7→2; merge in at step 7 (from its step 2)
- `first-visit`: branch out at step 1→1; merge in at —
- `first-visit--browse`: branch out at step 1→1; merge in at —
- `first-visit--not-now`: branch out at step 1→1; merge in at —
- `first-visit--follow-project`: branch out at step 1→1; merge in at —
- `first-visit--live-post`: branch out at step 5→5; merge in at —
- `first-visit--live-too-far`: branch out at step 5→5; merge in at —
- `registered-visit--hosting`: branch out at step 7→1; merge in at —
- `registered-visit--hosting-project`: branch out at step 7→1; merge in at —
- `registered-visit--already-posted`: branch out at —; merge in at step 6 (from its step 3)

### Screens
1. `#home` · auth=out live=live mode=live — Home in Live mode: map + Live now. [M1018b] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&mode=live&ph=post-and-join#home)
2. `#post` · auth=out live=live — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#post)
3. `#where` · auth=out live=live — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#where)
4. `#where-search` · auth=out live=live — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#where-search)
5. `#where-search` + sheet `signin` · auth=out live=live — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=post-and-join#where-search)
6. `#post-already` · auth=in live=live — You're already posted up at Lot 1 Coffee, with View your postup. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#post-already)
7. `#live` · auth=in live=live — Their live postup. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#live)

---

## Flow: First visit → Posts up instead (`first-visit--live-post`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--live-post.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.live.live** · user: Curious what this is; sees people live · action: arrives at / · edge: entry
   - Home in Live mode: map + Live now. [M1018b] [M1025]
   - next site states: postup@out.live (M 2), cafe@out.live (cafe), quiet@out.live (Locate), quiet-feed@out.live (Nearby), **post@out.live** (Post up), me@out.live (S), inbox@out.live (Inbox), postup-ask@out.live (T), home@out.live.building (Building), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (cafe (Google card fails))
   - enterable flows: first-visit step 1 (if Curious what this is; sees people live), first-visit--browse step 1 (if Curious what this is; sees people live), first-visit--live-already-posted step 1 (if Curious what this is; sees people live), first-visit--live-too-far step 1 (if Curious what this is; sees people live), first-visit--not-now step 1 (if Curious what this is; sees people live), first-visit--follow-project step 1 (if Curious what this is; sees people live)
2. **post@out.live** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.live** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.live (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
3. **where@out.live** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.live (Post up), **where-search@out.live** (Search cafes), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--live-already-posted step 3 (if Not at the nearest cafe), first-visit--live-too-far step 3 (if Not at the nearest cafe), first-visit--ended-post step 4 (if Not at the nearest cafe), first-visit--link-post step 4 (if Not at the nearest cafe)
4. **where-search@out.live** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.live (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.live** (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
5. **where-search+signin@out.live** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.live (close), where-search@in.live (Continue with Apple), **posted@in.live** (signs in → continues), post-already@in.live (signs in → continues (you already have a live postup)), post-far@in.live (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
6. **posted@in.live** · user: Live; wants company · action: signs in · edge: tap: Continue with Apple
   - Posted; link to copy. [FS]
   - next site states: home@in.live.live (Close), live@in.live (Manage postup), cafe@in.live (Cafe), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), posted+share@in.live (Invite friends), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `first-visit--already-posted`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--too-far`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--post-final`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--quiet-post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `registered-visit--post`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit`: branch out at step 1→1; merge in at —
- `first-visit--browse`: branch out at step 1→1; merge in at —
- `first-visit--not-now`: branch out at step 1→1; merge in at —
- `first-visit--follow-project`: branch out at step 1→1; merge in at —
- `first-visit--live-already-posted`: branch out at step 5→5; merge in at —
- `first-visit--live-too-far`: branch out at step 5→5; merge in at —
- `first-visit--ended-post`: branch out at —; merge in at step 2 (from its step 3)
- `first-visit--link-post`: branch out at —; merge in at step 2 (from its step 3)

### Screens
1. `#home` · auth=out live=live mode=live — Home in Live mode: map + Live now. [M1018b] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&mode=live&ph=post-and-join#home)
2. `#post` · auth=out live=live — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#post)
3. `#where` · auth=out live=live — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#where)
4. `#where-search` · auth=out live=live — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#where-search)
5. `#where-search` + sheet `signin` · auth=out live=live — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=post-and-join#where-search)
6. `#posted` · auth=in live=live — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#posted)

---

## Flow: First visit → Too far away (`first-visit--live-too-far`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--live-too-far.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.live.live** · user: Curious what this is; sees people live · action: arrives at / · edge: entry
   - Home in Live mode: map + Live now. [M1018b] [M1025]
   - next site states: postup@out.live (M 2), cafe@out.live (cafe), quiet@out.live (Locate), quiet-feed@out.live (Nearby), **post@out.live** (Post up), me@out.live (S), inbox@out.live (Inbox), postup-ask@out.live (T), home@out.live.building (Building), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (cafe (Google card fails))
   - enterable flows: first-visit step 1 (if Curious what this is; sees people live), first-visit--browse step 1 (if Curious what this is; sees people live), first-visit--live-already-posted step 1 (if Curious what this is; sees people live), first-visit--live-post step 1 (if Curious what this is; sees people live), first-visit--not-now step 1 (if Curious what this is; sees people live), first-visit--follow-project step 1 (if Curious what this is; sees people live)
2. **post@out.live** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.live** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.live (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
3. **where@out.live** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.live (Post up), **where-search@out.live** (Search cafes), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--live-already-posted step 3 (if Not at the nearest cafe), first-visit--live-post step 3 (if Not at the nearest cafe), first-visit--ended-post step 4 (if Not at the nearest cafe), first-visit--link-post step 4 (if Not at the nearest cafe)
4. **where-search@out.live** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.live (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.live** (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
5. **where-search+signin@out.live** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.live (close), where-search@in.live (Continue with Apple), posted@in.live (signs in → continues), post-already@in.live (signs in → continues (you already have a live postup)), **post-far@in.live** (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
6. **post-far@in.live** · user: The cafe they picked is 2 mi away · action: posts · edge: tap: Continue with Apple (the place is too far from you)
   - You're too far away: you can only post up where you are. Best effort in the browser. [M1039]
   - next site states: back (Back), **where@in.live** (Pick a cafe near you), home@in.live.live (Back to map), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: first-visit--too-far step 6 (if The cafe they picked is 2 mi away), registered-visit--too-far step 3 (if The cafe they picked is 2 mi away)
7. **where@in.live** · user: Picks the cafe they're actually at · action: taps Pick a cafe near you · edge: tap: Pick a cafe near you
   - Where are you? list, nearest first. [FS] [M1039]
   - next site states: back (Back), where-search@in.live (Search cafes), posted@in.live (Post up), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects), post-already@in.live (Post up (you already have a live postup)), post-far@in.live (Post up (the place is too far from you))
   - enterable flows: none

### Connected flows [M1025]
- `first-visit--too-far`: branch out at step 2→2, step 4→4, step 5→5, step 6→6; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5), step 6 (from its step 6)
- `first-visit--already-posted`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--post-final`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--quiet-post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--ended-post`: branch out at step 5→6; merge in at step 2 (from its step 3)
- `first-visit--link-post`: branch out at step 5→6; merge in at step 2 (from its step 3)
- `first-visit`: branch out at step 1→1; merge in at —
- `first-visit--browse`: branch out at step 1→1; merge in at —
- `first-visit--not-now`: branch out at step 1→1; merge in at —
- `first-visit--follow-project`: branch out at step 1→1; merge in at —
- `first-visit--live-already-posted`: branch out at step 5→5; merge in at —
- `first-visit--live-post`: branch out at step 5→5; merge in at —
- `registered-visit--too-far`: branch out at —; merge in at step 6 (from its step 3)

### Screens
1. `#home` · auth=out live=live mode=live — Home in Live mode: map + Live now. [M1018b] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&mode=live&ph=post-and-join#home)
2. `#post` · auth=out live=live — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#post)
3. `#where` · auth=out live=live — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#where)
4. `#where-search` · auth=out live=live — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#where-search)
5. `#where-search` + sheet `signin` · auth=out live=live — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=post-and-join#where-search)
6. `#post-far` · auth=in live=live — You're too far away: you can only post up where you are. Best effort in the browser. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#post-far)
7. `#where` · auth=in live=live — Where are you? list, nearest first. [FS] [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#where)

---

## Flow: First visit → Looks at past postups (`first-visit--nobody`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--nobody.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.none.live** · user: Nobody around right now · action: arrives at / · edge: entry
   - Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035]
   - next site states: cafe@out.none (cafe), quiet@out.none (Locate), post@out.none (Post up), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), home@out.none.building (Building), projects@out.none (Projects), **empty-area@out.none** (no recent postups nearby), cafe-gfail@out.none (cafe (Google card fails))
   - enterable flows: first-visit--already-posted step 1 (if Nobody around right now), first-visit--post step 1 (if Nobody around right now), first-visit--too-far step 1 (if Nobody around right now)
2. **empty-area@out.none** · user: What happens around here? · action: no postups nearby · edge: cond: no recent postups nearby
   - Nobody's live nearby: Recently nearby (past postups), then cafes to be the first. [M1034] [M1032]
   - next site states: cafe@out.none (cafe), post@out.none (Stories Cafe 0.3 mi), **profile@out.none** (Maya posted up at Bean Theory), home@out.none.live (Home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), projects@out.none (See all projects), home@out.none.building (Home), cafe-gfail@out.none (cafe (Google card fails))
   - enterable flows: first-visit--nobody-quiet step 1 (if Is anyone using this?), first-visit--quiet-post step 1 (if Is anyone using this?)
3. **profile@out.none** · user: Who comes here? · action: taps Maya posted up at Bean Theory · edge: tap: Maya posted up at Bean Theory
   - Maya's profile: regular cafes, past postups. [FS] [M1032]
   - next site states: back (Back), profile+more@out.none (More), profile+signin@out.none (Follow), cafe@out.none (Bean Theory), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project@out.none (Star Fox 64 mod Updated yesterday), home@out.none.building (home), projects@out.none (Projects), cafe-gfail@out.none (Bean Theory (Google card fails))
   - enterable flows: first-visit--nobody-project step 4 (if Who makes this?), first-visit--nobody-quiet step 3 (if Who makes this?), first-visit--nobody-recent step 2 (if Who comes here?)
4. **empty-area@out.none** · user: Back to the area · action: taps Back · edge: back
   - The empty-area screen again. [M1032]
   - next site states: cafe@out.none (cafe), post@out.none (Stories Cafe 0.3 mi), profile@out.none (Maya posted up at Bean Theory), home@out.none.live (Home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), projects@out.none (See all projects), home@out.none.building (Home), cafe-gfail@out.none (cafe (Google card fails))
   - enterable flows: first-visit--nobody-quiet step 1 (if Is anyone using this?), first-visit--quiet-post step 1 (if Is anyone using this?)

### Connected flows [M1025]
- `first-visit--nobody-quiet`: branch out at step 2→1, step 3→3, step 4→1; merge in at step 3 (from its step 3)
- `first-visit--quiet-post`: branch out at step 2→1, step 4→1; merge in at —
- `first-visit--nobody-project`: branch out at step 3→4; merge in at step 3 (from its step 4)
- `first-visit--nobody-recent`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `first-visit--already-posted`: branch out at step 1→1; merge in at —
- `first-visit--post`: branch out at step 1→1; merge in at —
- `first-visit--too-far`: branch out at step 1→1; merge in at —

### Screens
1. `#home` · auth=out live=none mode=live — Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=live&ph=post-and-join#home)
2. `#empty-area` · auth=out live=none — Nobody's live nearby: Recently nearby (past postups), then cafes to be the first. [M1034] [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#empty-area)
3. `#profile` · auth=out live=none — Maya's profile: regular cafes, past postups. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#profile)
4. `#empty-area` · auth=out live=none — The empty-area screen again. [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#empty-area)

---

## Flow: First visit → Leaves without signing in (`first-visit--not-now`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--not-now.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.live.live** · user: Curious what this is; sees people live · action: arrives at / · edge: entry
   - Home in Live mode: map + Live now. [M1018b] [M1025]
   - next site states: **postup@out.live** (M 2), cafe@out.live (cafe), quiet@out.live (Locate), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), postup-ask@out.live (T), home@out.live.building (Building), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (cafe (Google card fails))
   - enterable flows: first-visit step 1 (if Curious what this is; sees people live), first-visit--browse step 1 (if Curious what this is; sees people live), first-visit--live-already-posted step 1 (if Curious what this is; sees people live), first-visit--live-post step 1 (if Curious what this is; sees people live), first-visit--live-too-far step 1 (if Curious what this is; sees people live), first-visit--follow-project step 1 (if Curious what this is; sees people live)
2. **postup@out.live** · user: What is she doing? · action: taps Maya's live row · edge: tap: M Maya Live Bean Theory · till 4pm
   - Her live postup: who, cafe, till when; Join shows 🔒. Projects are phase 2, so the newcomer learns by example from a live postup. [FS] [M1024] [M1034]
   - next site states: back (Back), postup+more@out.live (More), **profile@out.live** (M Maya Live · till 4pm), cafe@out.live (Bean Theory 0.4 mi · 8 min walk), postup+signin@out.live (Join), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), postup+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Adding a new Corne), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: first-visit step 2 (if What is she doing?), first-visit--ended-not-now step 4 (if Could go to this one), first-visit--link-ended step 4 (if Could go to this one)
3. **profile@out.live** · user: Who is behind it? · action: taps Maya · edge: tap: M Maya Live · till 4pm
   - Maker's profile: past postups, regular cafes, live now. [FS] [F065] [M1025]
   - next site states: back (Back), profile+more@out.live (More), **postup@out.live** (Live at Bean Theory Till 4pm · Sta), profile+signin@out.live (Follow), cafe@out.live (Bean Theory), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Updated yesterday), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit step 3 (if Who is behind it?), first-visit--ended-project step 4 (if Who makes this?), first-visit--follow-project step 4 (if Who makes this?), first-visit--link-project step 3 (if Who makes this?)
4. **postup@out.live** · user: She's live right now · action: taps Live at Bean Theory · edge: tap: Live at Bean Theory Till 4pm · Sta
   - Her live postup; Join shows 🔒. [FS] [M1024]
   - next site states: back (Back), postup+more@out.live (More), profile@out.live (M Maya Live · till 4pm), cafe@out.live (Bean Theory 0.4 mi · 8 min walk), **postup+signin@out.live** (Join), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), postup+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Adding a new Corne), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: first-visit step 2 (if What is she doing?), first-visit--ended-not-now step 4 (if Could go to this one), first-visit--link-ended step 4 (if Could go to this one)
5. **postup+signin@out.live** · user: Wants to join; asked to sign in · action: taps Join 🔒 · edge: tap: Join
   - Join → sign-in sheet (Apple / Google). [FS] [TK§1] [M1024]
   - next site states: **postup@out.live** (close), postup@in.live (Continue with Apple), joined@in.live (signs in → continues)
   - enterable flows: first-visit step 5 (if Wants to join; asked to sign in), first-visit--ended-not-now step 5 (if Wants to join; asked to sign in), first-visit--link-ended step 5 (if Wants to join; asked to sign in)
6. **postup@out.live** · user: Not ready to make an account · action: taps Not now · edge: tap: Not now
   - Back on the postup, still signed out; they can leave. [drawn] [M1025] [M1041]
   - next site states: back (Back), postup+more@out.live (More), profile@out.live (M Maya Live · till 4pm), cafe@out.live (Bean Theory 0.4 mi · 8 min walk), postup+signin@out.live (Join), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), postup+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Adding a new Corne), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: first-visit step 2 (if What is she doing?), first-visit--ended-not-now step 4 (if Could go to this one), first-visit--link-ended step 4 (if Could go to this one)

### Connected flows [M1025]
- `first-visit--link-ended`: branch out at step 2→4, step 5→5, step 6→4; merge in at step 2 (from its step 4), step 4 (from its step 4), step 6 (from its step 4)
- `first-visit--ended-not-now`: branch out at step 2→4, step 6→4; merge in at step 2 (from its step 4), step 4 (from its step 4), step 6 (from its step 4)
- `first-visit`: branch out at step 4→2, step 5→5, step 6→2; merge in at step 4 (from its step 2), step 6 (from its step 2)
- `first-visit--follow-project`: branch out at step 1→1, step 3→4; merge in at step 3 (from its step 4)
- `first-visit--ended-project`: branch out at step 3→4; merge in at step 3 (from its step 4)
- `first-visit--link-project`: branch out at step 3→3; merge in at step 3 (from its step 3)
- `first-visit--browse`: branch out at step 1→1; merge in at —
- `first-visit--live-already-posted`: branch out at step 1→1; merge in at —
- `first-visit--live-post`: branch out at step 1→1; merge in at —
- `first-visit--live-too-far`: branch out at step 1→1; merge in at —

### Screens
1. `#home` · auth=out live=live mode=live — Home in Live mode: map + Live now. [M1018b] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&mode=live&ph=post-and-join#home)
2. `#postup` · auth=out live=live — Her live postup: who, cafe, till when; Join shows 🔒. Projects are phase 2, so the newcomer learns by example from a live postup. [FS] [M1024] [M1034] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#postup)
3. `#profile` · auth=out live=live — Maker's profile: past postups, regular cafes, live now. [FS] [F065] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#profile)
4. `#postup` · auth=out live=live — Her live postup; Join shows 🔒. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#postup)
5. `#postup` + sheet `signin` · auth=out live=live — Join → sign-in sheet (Apple / Google). [FS] [TK§1] [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=post-and-join#postup)
6. `#postup` · auth=out live=live — Back on the postup, still signed out; they can leave. [drawn] [M1025] [M1041] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=post-and-join#postup)

---

## Flow: First visit → Posted up (`first-visit--post`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--post.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.none.live** · user: Nobody around right now · action: arrives at / · edge: entry
   - Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035]
   - next site states: cafe@out.none (cafe), quiet@out.none (Locate), **post@out.none** (Post up), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), home@out.none.building (Building), projects@out.none (Projects), empty-area@out.none (no recent postups nearby), cafe-gfail@out.none (cafe (Google card fails))
   - enterable flows: first-visit--already-posted step 1 (if Nobody around right now), first-visit--nobody step 1 (if Nobody around right now), first-visit--too-far step 1 (if Nobody around right now)
2. **post@out.none** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.none** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.none (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
3. **where@out.none** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.none (Post up), **where-search@out.none** (Search cafes), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 3 (if Not at the nearest cafe), first-visit--too-far step 3 (if Not at the nearest cafe), first-visit--post-final step 3 (if Not at the nearest cafe), first-visit--quiet-post step 3 (if Not at the nearest cafe)
4. **where-search@out.none** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.none (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.none** (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
5. **where-search+signin@out.none** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.none (close), where-search@in.none (Continue with Apple), **posted@in.none** (signs in → continues), post-already@in.none (signs in → continues (you already have a live postup)), post-far@in.none (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
6. **posted@in.none** · user: Live; wants company · action: signs in · edge: tap: Continue with Apple
   - Posted; link to copy. [FS]
   - next site states: home@in.none.live (Close), live@in.none (Manage postup), cafe@in.none (Cafe), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), posted+share@in.none (Invite friends), inbox@in.none (Inbox), home@in.none.building (Close), project@in.none (Star Fox 64 mod), projects@in.none (Projects), cafe-gfail@in.none (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `first-visit--live-already-posted`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--live-post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--live-too-far`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--ended-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--link-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `registered-visit--post`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit--nobody`: branch out at step 1→1; merge in at —
- `first-visit--already-posted`: branch out at step 5→5; merge in at —
- `first-visit--too-far`: branch out at step 5→5; merge in at —
- `first-visit--post-final`: branch out at —; merge in at step 2 (from its step 2)
- `first-visit--quiet-post`: branch out at —; merge in at step 2 (from its step 2)

### Screens
1. `#home` · auth=out live=none mode=live — Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=live&ph=post-and-join#home)
2. `#post` · auth=out live=none — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#post)
3. `#where` · auth=out live=none — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#where)
4. `#where-search` · auth=out live=none — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#where-search)
5. `#where-search` + sheet `signin` · auth=out live=none — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=none&ov=signin&ph=post-and-join#where-search)
6. `#posted` · auth=in live=none — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#posted)

---

## Flow: First visit → Too far away (`first-visit--too-far`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--too-far.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.none.live** · user: Nobody around right now · action: arrives at / · edge: entry
   - Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035]
   - next site states: cafe@out.none (cafe), quiet@out.none (Locate), **post@out.none** (Post up), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), home@out.none.building (Building), projects@out.none (Projects), empty-area@out.none (no recent postups nearby), cafe-gfail@out.none (cafe (Google card fails))
   - enterable flows: first-visit--already-posted step 1 (if Nobody around right now), first-visit--nobody step 1 (if Nobody around right now), first-visit--post step 1 (if Nobody around right now)
2. **post@out.none** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.none** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.none (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
3. **where@out.none** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.none (Post up), **where-search@out.none** (Search cafes), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 3 (if Not at the nearest cafe), first-visit--post step 3 (if Not at the nearest cafe), first-visit--post-final step 3 (if Not at the nearest cafe), first-visit--quiet-post step 3 (if Not at the nearest cafe)
4. **where-search@out.none** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.none (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.none** (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
5. **where-search+signin@out.none** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.none (close), where-search@in.none (Continue with Apple), posted@in.none (signs in → continues), post-already@in.none (signs in → continues (you already have a live postup)), **post-far@in.none** (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
6. **post-far@in.none** · user: The cafe they picked is 2 mi away · action: posts · edge: tap: Continue with Apple (the place is too far from you)
   - You're too far away: you can only post up where you are. Best effort in the browser. [M1039]
   - next site states: back (Back), **where@in.none** (Pick a cafe near you), home@in.none.live (Back to map), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Back to map), projects@in.none (Projects)
   - enterable flows: first-visit--live-too-far step 6 (if The cafe they picked is 2 mi away), registered-visit--too-far step 3 (if The cafe they picked is 2 mi away)
7. **where@in.none** · user: Picks the cafe they're actually at · action: taps Pick a cafe near you · edge: tap: Pick a cafe near you
   - Where are you? list, nearest first. [FS] [M1039]
   - next site states: back (Back), where-search@in.none (Search cafes), posted@in.none (Post up), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), project-new@in.none (Project), home@in.none.building (home), projects@in.none (Projects), post-already@in.none (Post up (you already have a live postup)), post-far@in.none (Post up (the place is too far from you))
   - enterable flows: none

### Connected flows [M1025]
- `first-visit--live-too-far`: branch out at step 2→2, step 4→4, step 5→5, step 6→6; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5), step 6 (from its step 6)
- `first-visit--live-already-posted`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--live-post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--ended-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--link-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--post-final`: branch out at step 5→5; merge in at step 2 (from its step 2)
- `first-visit--quiet-post`: branch out at step 5→5; merge in at step 2 (from its step 2)
- `registered-visit--too-far`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit--nobody`: branch out at step 1→1; merge in at —
- `first-visit--already-posted`: branch out at step 5→5; merge in at —
- `first-visit--post`: branch out at step 5→5; merge in at —

### Screens
1. `#home` · auth=out live=none mode=live — Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=live&ph=post-and-join#home)
2. `#post` · auth=out live=none — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#post)
3. `#where` · auth=out live=none — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#where)
4. `#where-search` · auth=out live=none — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=post-and-join#where-search)
5. `#where-search` + sheet `signin` · auth=out live=none — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=none&ov=signin&ph=post-and-join#where-search)
6. `#post-far` · auth=in live=none — You're too far away: you can only post up where you are. Best effort in the browser. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#post-far)
7. `#where` · auth=in live=none — Where are you? list, nearest first. [FS] [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#where)

### Success criteria
- They can't post up somewhere they're not, and are sent to pick a cafe near them. [M1039]

---

## Flow: Registered visit (`registered-visit`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: **postup@in.live** (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **postup@in.live** · user: Found someone · action: taps a live row · edge: tap: M 2
   - Who, project, cafe, who else is joining. [FS] [M1024]
   - next site states: back (Back), postup+more@in.live (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), **joined@in.live** (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit--cancelled step 2 (if Found someone), registered-visit--ended step 2 (if Found someone), registered-visit--report step 2 (if Found someone), registered-visit--full step 2 (if Found someone), registered-visit--link-ended step 4 (if Could go to this one), desktop-browse step 2 (if Checking one postup)
3. **joined@in.live** · user: Decides to join · action: taps Join · edge: tap: Join
   - You're joining; the poster is told. [FS] [M1024]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), **joined+dirs@in.live** (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), inbox@in.live (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--joined step 1 (if Plans changed), registered-visit--joined-chat step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)
4. **joined+dirs@in.live** · user: Needs the route · action: taps Directions · edge: tap: Directions
   - Directions sheet: Apple / Google Maps. [FS] [M1024]
   - next site states: **joined@in.live** (close)
   - enterable flows: none
5. **joined@in.live** · user: Knows the way · action: closes Directions · edge: tap: Cancel
   - Back on the joined screen. [M1031-draft]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), inbox@in.live (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--joined step 1 (if Plans changed), registered-visit--joined-chat step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)

### Connected flows [M1025]
- `registered-visit--joined`: branch out at step 3→1, step 5→1; merge in at —
- `registered-visit--joined-chat`: branch out at step 3→1, step 5→1; merge in at —
- `registered-visit--joined-project`: branch out at step 3→1, step 5→1; merge in at —
- `registered-visit--already-posted`: branch out at step 1→1; merge in at —
- `registered-visit--post`: branch out at step 1→1; merge in at —
- `registered-visit--too-far`: branch out at step 1→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `catch-up`: branch out at step 1→1; merge in at —
- `registered-visit--cancelled`: branch out at step 2→2; merge in at —
- `registered-visit--ended`: branch out at step 2→2; merge in at —
- `registered-visit--report`: branch out at step 2→2; merge in at —
- `registered-visit--full`: branch out at step 2→2; merge in at —
- `desktop-browse`: branch out at step 2→2; merge in at —
- `registered-visit--link-ended`: branch out at —; merge in at step 2 (from its step 4)

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=post-and-join#home)
2. `#postup` · auth=in live=live — Who, project, cafe, who else is joining. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#postup)
3. `#joined` · auth=in live=live — You're joining; the poster is told. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#joined)
4. `#joined` + sheet `dirs` · auth=in live=live — Directions sheet: Apple / Google Maps. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ov=dirs&ph=post-and-join#joined)
5. `#joined` · auth=in live=live — Back on the joined screen. [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#joined)

### Branches and edge cases
- Optional check first (was Cautious joiner): from the postup, the project tag → project, the owner → profile, the cafe → cafe; Back returns each time. [FS] [F065] [M1024]
- Compares with an Ask to join postup (Tess): phase 2, see Ask to join. [M1032]
- Every detail page has Back that returns to the list it came from, with the list scroll kept. [F013] [M1024]
- Desktop: details open in the right panel and the map stays. [FS] [M1024]
- Hosting: time runs out → ends automatically, chat stays 24h. [R31] [FS]
- Chat closes 24h after the postup. [R31] [FS]

### Success criteria
- Home → joined in 2 taps. [M1024]
- Home → live in 2 taps. [M1024]
- Join is one tap once decided. [TK§1] [M1024]
- No safety-tip screens; report and block quickly. [F059] [FS]

### Needs Martin's decision
- Chat retention (24h default). [R31] [FS]
- No ban system yet: who reviews reports? [TK§4]

---

## Flow: Registered visit → Already posted up (`registered-visit--already-posted`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--already-posted.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: postup@in.live (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), **post@in.live** (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **post@in.live** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.live (Bean Theory Nearest · 0.4 mi Chang), posted@in.live (Post up), home@in.live.live (home), quiet-feed@in.live (Nearby), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects), **post-already@in.live** (Post up (you already have a live postup)), post-far@in.live (Post up (the place is too far from you))
   - enterable flows: registered-visit--nobody-post step 2 (if At a cafe, wants company), registered-visit--post step 2 (if At a cafe, wants company), registered-visit--too-far step 2 (if At a cafe, wants company), registered-visit--ended-post step 3 (if At a cafe, wants company), registered-visit--link-post step 3 (if At a cafe, wants company), registered-visit--nobody-post-final step 2 (if At a cafe, wants company), registered-visit--quiet-post step 2 (if At a cafe, wants company), desktop-browse step 3 (if At a cafe, wants company)
3. **post-already@in.live** · user: Forgot they're already live at Lot 1 · action: posts · edge: tap: Post up (you already have a live postup)
   - You're already posted up at Lot 1 Coffee, with View your postup. [M1039]
   - next site states: back (Back), **live@in.live** (View your postup), home@in.live.live (Back to map), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: first-visit--already-posted step 6 (if Forgot they're already live at Lot 1), first-visit--live-already-posted step 6 (if Forgot they're already live at Lot 1)
4. **live@in.live** · user: Checks on the postup they have · action: taps View your postup · edge: tap: View your postup
   - Their live postup. [M1039]
   - next site states: back (Back), post-edit@in.live (Edit), profile@in.live (J Jon On the way · 10 min), live+endlive@in.live (End postup), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), live+share@in.live (Share), chat@in.live (Group chat), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: registered-visit--post step 4 (if Managing their postup), registered-visit--hosting step 1 (if Live; wants more time), registered-visit--hosting-project step 1 (if Live; wants more time), host-approve step 2 (if Deciding on the request)

### Connected flows [M1025]
- `desktop-browse`: branch out at step 1→1, step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--post`: branch out at step 2→2, step 4→4; merge in at step 4 (from its step 4)
- `registered-visit--nobody-post`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--ended-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--link-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--nobody-post-final`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--quiet-post`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `first-visit--already-posted`: branch out at step 3→6; merge in at step 3 (from its step 6)
- `host-approve`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit`: branch out at step 1→1; merge in at —
- `registered-visit--cancelled`: branch out at step 1→1; merge in at —
- `registered-visit--ended`: branch out at step 1→1; merge in at —
- `registered-visit--report`: branch out at step 1→1; merge in at —
- `registered-visit--full`: branch out at step 1→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `catch-up`: branch out at step 1→1; merge in at —
- `registered-visit--too-far`: branch out at step 2→2; merge in at —
- `registered-visit--hosting`: branch out at step 4→1; merge in at —
- `registered-visit--hosting-project`: branch out at step 4→1; merge in at —
- `first-visit--live-already-posted`: branch out at —; merge in at step 3 (from its step 6)

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=post-and-join#home)
2. `#post` · auth=in live=live — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#post)
3. `#post-already` · auth=in live=live — You're already posted up at Lot 1 Coffee, with View your postup. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#post-already)
4. `#live` · auth=in live=live — Their live postup. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#live)

---

## Flow: Registered visit → Postup cancelled (`registered-visit--cancelled`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--cancelled.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: **postup@in.live** (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **postup@in.live** · user: Found someone · action: taps a live row · edge: tap: M 2
   - Who, project, cafe, who else is joining. [FS] [M1024]
   - next site states: back (Back), postup+more@in.live (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), joined@in.live (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit step 2 (if Found someone), registered-visit--ended step 2 (if Found someone), registered-visit--report step 2 (if Found someone), registered-visit--full step 2 (if Found someone), registered-visit--link-ended step 4 (if Could go to this one), desktop-browse step 2 (if Checking one postup)
3. **postup-cancelled@in.live** · user: The host left · action: waits while reading · edge: event: postup is cancelled
   - Cancelled state replaces Join. [FS] [M1040]
   - next site states: back (Back), postup-cancelled+more@in.live (More), profile@in.live (M Maya Bean Theory), quiet-feed@in.live (See what's nearby), home@in.live.live (Go to Home), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: none

### Connected flows [M1025]
- `registered-visit--link-ended`: branch out at step 2→4; merge in at step 2 (from its step 4)
- `registered-visit--already-posted`: branch out at step 1→1; merge in at —
- `registered-visit--post`: branch out at step 1→1; merge in at —
- `registered-visit--too-far`: branch out at step 1→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `catch-up`: branch out at step 1→1; merge in at —
- `registered-visit`: branch out at step 2→2; merge in at —
- `registered-visit--ended`: branch out at step 2→2; merge in at —
- `registered-visit--report`: branch out at step 2→2; merge in at —
- `registered-visit--full`: branch out at step 2→2; merge in at —
- `desktop-browse`: branch out at step 2→2; merge in at —

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=post-and-join#home)
2. `#postup` · auth=in live=live — Who, project, cafe, who else is joining. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#postup)
3. `#postup-cancelled` · auth=in live=live — Cancelled state replaces Join. [FS] [M1040] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#postup-cancelled)

---

## Flow: Registered visit → Postup ended (`registered-visit--ended`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--ended.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: **postup@in.live** (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **postup@in.live** · user: Found someone · action: taps a live row · edge: tap: M 2
   - Who, project, cafe, who else is joining. [FS] [M1024]
   - next site states: back (Back), postup+more@in.live (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), joined@in.live (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit step 2 (if Found someone), registered-visit--cancelled step 2 (if Found someone), registered-visit--report step 2 (if Found someone), registered-visit--full step 2 (if Found someone), registered-visit--link-ended step 4 (if Could go to this one), desktop-browse step 2 (if Checking one postup)
3. **postup-ended@in.live** · user: Too late for this one · action: waits while reading · edge: event: postup ends
   - Ended state replaces Join; points to who's live nearby. [F060] [M1024]
   - next site states: back (Back), postup-ended+more@in.live (More), profile@in.live (M Maya Bean Theory), quiet-feed@in.live (See what's nearby), home@in.live.live (Go to Home), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: catch-up step 7 (if That one's over)

### Connected flows [M1025]
- `catch-up`: branch out at step 1→1, step 3→7; merge in at step 3 (from its step 7)
- `registered-visit--link-ended`: branch out at step 2→4; merge in at step 2 (from its step 4)
- `registered-visit--already-posted`: branch out at step 1→1; merge in at —
- `registered-visit--post`: branch out at step 1→1; merge in at —
- `registered-visit--too-far`: branch out at step 1→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `registered-visit`: branch out at step 2→2; merge in at —
- `registered-visit--cancelled`: branch out at step 2→2; merge in at —
- `registered-visit--report`: branch out at step 2→2; merge in at —
- `registered-visit--full`: branch out at step 2→2; merge in at —
- `desktop-browse`: branch out at step 2→2; merge in at —

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=post-and-join#home)
2. `#postup` · auth=in live=live — Who, project, cafe, who else is joining. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#postup)
3. `#postup-ended` · auth=in live=live — Ended state replaces Join; points to who's live nearby. [F060] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#postup-ended)

---

## Flow: Registered visit → Looks at past postups (`registered-visit--nobody`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--nobody.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=none · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.none.live** · user: Nobody around right now · action: arrives at / · edge: entry
   - Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035]
   - next site states: cafe@in.none (cafe), quiet@in.none (Locate), post@in.none (Post up), quiet-feed@in.none (Nearby), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Building), projects@in.none (Projects), **empty-area@in.none** (no recent postups nearby), cafe-gfail@in.none (cafe (Google card fails))
   - enterable flows: registered-visit--nobody-post step 1 (if Nobody around right now)
2. **empty-area@in.none** · user: What happens around here? · action: no postups nearby · edge: cond: no recent postups nearby
   - Nobody's live nearby: Recently nearby (past postups), then cafes to be the first. [M1034] [M1032]
   - next site states: cafe@in.none (cafe), me@in.none (S), post@in.none (Stories Cafe 0.3 mi), **profile@in.none** (Maya posted up at Bean Theory), home@in.none.live (Home), quiet-feed@in.none (Nearby), inbox@in.none (Inbox), project@in.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), projects@in.none (See all projects), home@in.none.building (Home), cafe-gfail@in.none (cafe (Google card fails))
   - enterable flows: registered-visit--nobody-quiet step 1 (if Is anyone using this?), registered-visit--quiet-post step 1 (if Is anyone using this?)
3. **profile@in.none** · user: Who comes here? · action: taps Maya posted up at Bean Theory · edge: tap: Maya posted up at Bean Theory
   - Maya's profile: regular cafes, past postups. [FS] [M1032]
   - next site states: back (Back), profile+more@in.none (More), cafe@in.none (Bean Theory), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), project@in.none (Star Fox 64 mod Updated yesterday), home@in.none.building (home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody-quiet step 3 (if Who makes this?), registered-visit--nobody-recent step 2 (if Who comes here?), following step 1 (if Likes someone's work)
4. **empty-area@in.none** · user: Back to the area · action: taps Back · edge: back
   - The empty-area screen again. [M1032]
   - next site states: cafe@in.none (cafe), me@in.none (S), post@in.none (Stories Cafe 0.3 mi), profile@in.none (Maya posted up at Bean Theory), home@in.none.live (Home), quiet-feed@in.none (Nearby), inbox@in.none (Inbox), project@in.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), projects@in.none (See all projects), home@in.none.building (Home), cafe-gfail@in.none (cafe (Google card fails))
   - enterable flows: registered-visit--nobody-quiet step 1 (if Is anyone using this?), registered-visit--quiet-post step 1 (if Is anyone using this?)

### Connected flows [M1025]
- `registered-visit--nobody-quiet`: branch out at step 2→1, step 3→3, step 4→1; merge in at step 3 (from its step 3)
- `registered-visit--quiet-post`: branch out at step 2→1, step 4→1; merge in at —
- `registered-visit--nobody-recent`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--nobody-post`: branch out at step 1→1; merge in at —
- `following`: branch out at step 3→1; merge in at —

### Screens
1. `#home` · auth=in live=none mode=live — Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=live&ph=post-and-join#home)
2. `#empty-area` · auth=in live=none — Nobody's live nearby: Recently nearby (past postups), then cafes to be the first. [M1034] [M1032] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#empty-area)
3. `#profile` · auth=in live=none — Maya's profile: regular cafes, past postups. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#profile)
4. `#empty-area` · auth=in live=none — The empty-area screen again. [M1032] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#empty-area)

---

## Flow: Registered visit → Is the first today (`registered-visit--nobody-post`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--nobody-post.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=none · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.none.live** · user: Nobody around right now · action: arrives at / · edge: entry
   - Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035]
   - next site states: cafe@in.none (cafe), quiet@in.none (Locate), **post@in.none** (Post up), quiet-feed@in.none (Nearby), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Building), projects@in.none (Projects), empty-area@in.none (no recent postups nearby), cafe-gfail@in.none (cafe (Google card fails))
   - enterable flows: registered-visit--nobody step 1 (if Nobody around right now)
2. **post@in.none** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.none (Bean Theory Nearest · 0.4 mi Chang), **posted@in.none** (Post up), home@in.none.live (home), quiet-feed@in.none (Nearby), me@in.none (S), inbox@in.none (Inbox), project-new@in.none (Project), home@in.none.building (home), projects@in.none (Projects), post-already@in.none (Post up (you already have a live postup)), post-far@in.none (Post up (the place is too far from you))
   - enterable flows: registered-visit--already-posted step 2 (if At a cafe, wants company), registered-visit--post step 2 (if At a cafe, wants company), registered-visit--too-far step 2 (if At a cafe, wants company), registered-visit--ended-post step 3 (if At a cafe, wants company), registered-visit--link-post step 3 (if At a cafe, wants company), registered-visit--nobody-post-final step 2 (if At a cafe, wants company), registered-visit--quiet-post step 2 (if At a cafe, wants company), desktop-browse step 3 (if At a cafe, wants company)
3. **posted@in.none** · user: Live · action: taps Post up · edge: tap: Post up
   - Posted; link to copy. [FS]
   - next site states: home@in.none.live (Close), live@in.none (Manage postup), cafe@in.none (Cafe), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), posted+share@in.none (Invite friends), inbox@in.none (Inbox), home@in.none.building (Close), project@in.none (Star Fox 64 mod), projects@in.none (Projects), cafe-gfail@in.none (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `registered-visit--post`: branch out at step 2→2, step 3→3; merge in at step 2 (from its step 2), step 3 (from its step 3)
- `registered-visit--already-posted`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--too-far`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--ended-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--link-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `desktop-browse`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--nobody`: branch out at step 1→1; merge in at —
- `registered-visit--nobody-post-final`: branch out at —; merge in at step 2 (from its step 2)
- `registered-visit--quiet-post`: branch out at —; merge in at step 2 (from its step 2)

### Screens
1. `#home` · auth=in live=none mode=live — Home with nobody live: map of cafes and a Post up invite (no Building mode before the final phase). [M1018c] [M1035] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=live&ph=post-and-join#home)
2. `#post` · auth=in live=none — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#post)
3. `#posted` · auth=in live=none — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=post-and-join#posted)

---

## Flow: Registered visit → Posts up (`registered-visit--post`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--post.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: postup@in.live (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), **post@in.live** (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **post@in.live** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.live (Bean Theory Nearest · 0.4 mi Chang), **posted@in.live** (Post up), home@in.live.live (home), quiet-feed@in.live (Nearby), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects), post-already@in.live (Post up (you already have a live postup)), post-far@in.live (Post up (the place is too far from you))
   - enterable flows: registered-visit--already-posted step 2 (if At a cafe, wants company), registered-visit--nobody-post step 2 (if At a cafe, wants company), registered-visit--too-far step 2 (if At a cafe, wants company), registered-visit--ended-post step 3 (if At a cafe, wants company), registered-visit--link-post step 3 (if At a cafe, wants company), registered-visit--nobody-post-final step 2 (if At a cafe, wants company), registered-visit--quiet-post step 2 (if At a cafe, wants company), desktop-browse step 3 (if At a cafe, wants company)
3. **posted@in.live** · user: Live · action: taps Post up · edge: tap: Post up
   - Posted; link to copy. [FS]
   - next site states: home@in.live.live (Close), **live@in.live** (Manage postup), cafe@in.live (Cafe), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), posted+share@in.live (Invite friends), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Cafe (Google card fails))
   - enterable flows: none
4. **live@in.live** · user: Managing their postup · action: opens their live postup · edge: tap: Manage postup
   - You're live: time left, requests, chat. [FS] [F057]
   - next site states: back (Back), post-edit@in.live (Edit), profile@in.live (J Jon On the way · 10 min), live+endlive@in.live (End postup), **home@in.live.live** (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), live+share@in.live (Share), chat@in.live (Group chat), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: registered-visit--hosting step 1 (if Live; wants more time), registered-visit--hosting-project step 1 (if Live; wants more time), host-approve step 2 (if Deciding on the request)
5. **home@in.live.live** · user: Checks they show up on Home · action: goes Home · edge: tap: Home
   - Your live state shows on home. [R22]
   - next site states: postup@in.live (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)

### Connected flows [M1025]
- `desktop-browse`: branch out at step 1→1, step 5→1; merge in at step 2 (from its step 3)
- `registered-visit`: branch out at step 1→1, step 5→1; merge in at —
- `registered-visit--cancelled`: branch out at step 1→1, step 5→1; merge in at —
- `registered-visit--ended`: branch out at step 1→1, step 5→1; merge in at —
- `registered-visit--report`: branch out at step 1→1, step 5→1; merge in at —
- `registered-visit--full`: branch out at step 1→1, step 5→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1, step 5→1; merge in at —
- `catch-up`: branch out at step 1→1, step 5→1; merge in at —
- `registered-visit--already-posted`: branch out at step 2→2, step 5→1; merge in at —
- `registered-visit--nobody-post`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--too-far`: branch out at step 2→2, step 5→1; merge in at —
- `registered-visit--nobody-post-final`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--quiet-post`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `host-approve`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit--hosting`: branch out at step 4→1; merge in at —
- `registered-visit--hosting-project`: branch out at step 4→1; merge in at —
- `registered-visit--ended-post`: branch out at —; merge in at step 2 (from its step 3)
- `registered-visit--link-post`: branch out at —; merge in at step 2 (from its step 3)

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=post-and-join#home)
2. `#post` · auth=in live=live — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#post)
3. `#posted` · auth=in live=live — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#posted)
4. `#live` · auth=in live=live — You're live: time left, requests, chat. [FS] [F057] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#live)
5. `#home` · auth=in live=live mode=live — Your live state shows on home. [R22] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=post-and-join#home)

---

## Flow: Registered visit → Reports and blocks (`registered-visit--report`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--report.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: **postup@in.live** (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **postup@in.live** · user: Found someone · action: taps a live row · edge: tap: M 2
   - Who, project, cafe, who else is joining. [FS] [M1024]
   - next site states: back (Back), **postup+more@in.live** (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), joined@in.live (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit step 2 (if Found someone), registered-visit--cancelled step 2 (if Found someone), registered-visit--ended step 2 (if Found someone), registered-visit--full step 2 (if Found someone), registered-visit--link-ended step 4 (if Could go to this one), desktop-browse step 2 (if Checking one postup)
3. **postup+more@in.live** · user: Uncomfortable with someone · action: taps More · edge: tap: More
   - More: profile, share, report, block. [FS] [F059]
   - next site states: postup@in.live (close), profile@in.live (View profile), **report@in.live** (Report), postup+block@in.live (Block), postup+share@in.live (Share)
   - enterable flows: none
4. **report@in.live** · user: Wants to report · action: taps Report · edge: tap: Report
   - Reason + details. [F059] [drawn]
   - next site states: back (Back), **reported@in.live** (Send report), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: none
5. **reported@in.live** · user: Reported; still uneasy · action: sends the report · edge: tap: Send report
   - Thanks; offer to block. [FS]
   - next site states: home@in.live.live (Close), **reported+block@in.live** (Block Maya too), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: none
6. **reported+block@in.live** · user: Wants them gone · action: taps Block too · edge: tap: Block Maya too
   - Block: neither sees the other; they aren't told. [FS] [F059]
   - next site states: reported@in.live (close), home@in.live.live (Block), **settings@in.live** (Blocked people (Settings))
   - enterable flows: none
7. **settings@in.live** · user: Might undo later · action: opens Settings · edge: tap: Blocked people (Settings)
   - Blocked people list to undo. [FS] [F065]
   - next site states: back (Back), home@out.live.live (Sign out), settings+delacct@in.live (Delete account), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: delete-account step 2 (if Looking for the delete option), settings-notify step 1 (if Tuning alerts)

### Connected flows [M1025]
- `registered-visit--link-ended`: branch out at step 2→4; merge in at step 2 (from its step 4)
- `delete-account`: branch out at step 7→2; merge in at step 7 (from its step 2)
- `registered-visit--already-posted`: branch out at step 1→1; merge in at —
- `registered-visit--post`: branch out at step 1→1; merge in at —
- `registered-visit--too-far`: branch out at step 1→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `catch-up`: branch out at step 1→1; merge in at —
- `registered-visit`: branch out at step 2→2; merge in at —
- `registered-visit--cancelled`: branch out at step 2→2; merge in at —
- `registered-visit--ended`: branch out at step 2→2; merge in at —
- `registered-visit--full`: branch out at step 2→2; merge in at —
- `desktop-browse`: branch out at step 2→2; merge in at —
- `settings-notify`: branch out at step 7→1; merge in at —

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=post-and-join#home)
2. `#postup` · auth=in live=live — Who, project, cafe, who else is joining. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#postup)
3. `#postup` + sheet `more` · auth=in live=live — More: profile, share, report, block. [FS] [F059] (/mockups/?style=fresh&device=phone&auth=in&live=live&ov=more&ph=post-and-join#postup)
4. `#report` · auth=in live=live — Reason + details. [F059] [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#report)
5. `#reported` · auth=in live=live — Thanks; offer to block. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#reported)
6. `#reported` + sheet `block` · auth=in live=live — Block: neither sees the other; they aren't told. [FS] [F059] (/mockups/?style=fresh&device=phone&auth=in&live=live&ov=block&ph=post-and-join#reported)
7. `#settings` · auth=in live=live — Blocked people list to undo. [FS] [F065] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#settings)

---

## Flow: Registered visit → Too far away (`registered-visit--too-far`)
Priority: **Phase 0: Post & join** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--too-far.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: postup@in.live (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), **post@in.live** (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **post@in.live** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.live (Bean Theory Nearest · 0.4 mi Chang), posted@in.live (Post up), home@in.live.live (home), quiet-feed@in.live (Nearby), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects), post-already@in.live (Post up (you already have a live postup)), **post-far@in.live** (Post up (the place is too far from you))
   - enterable flows: registered-visit--already-posted step 2 (if At a cafe, wants company), registered-visit--nobody-post step 2 (if At a cafe, wants company), registered-visit--post step 2 (if At a cafe, wants company), registered-visit--ended-post step 3 (if At a cafe, wants company), registered-visit--link-post step 3 (if At a cafe, wants company), registered-visit--nobody-post-final step 2 (if At a cafe, wants company), registered-visit--quiet-post step 2 (if At a cafe, wants company), desktop-browse step 3 (if At a cafe, wants company)
3. **post-far@in.live** · user: The cafe they picked is 2 mi away · action: posts · edge: tap: Post up (the place is too far from you)
   - You're too far away: you can only post up where you are. Best effort in the browser. [M1039]
   - next site states: back (Back), **where@in.live** (Pick a cafe near you), home@in.live.live (Back to map), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: first-visit--live-too-far step 6 (if The cafe they picked is 2 mi away), first-visit--too-far step 6 (if The cafe they picked is 2 mi away)
4. **where@in.live** · user: Picks the cafe they're actually at · action: taps Pick a cafe near you · edge: tap: Pick a cafe near you
   - Where are you? list, nearest first. [FS] [M1039]
   - next site states: back (Back), where-search@in.live (Search cafes), posted@in.live (Post up), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects), post-already@in.live (Post up (you already have a live postup)), post-far@in.live (Post up (the place is too far from you))
   - enterable flows: none

### Connected flows [M1025]
- `desktop-browse`: branch out at step 1→1, step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--nobody-post`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--ended-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--link-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--nobody-post-final`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--quiet-post`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `first-visit--too-far`: branch out at step 3→6; merge in at step 3 (from its step 6)
- `registered-visit`: branch out at step 1→1; merge in at —
- `registered-visit--cancelled`: branch out at step 1→1; merge in at —
- `registered-visit--ended`: branch out at step 1→1; merge in at —
- `registered-visit--report`: branch out at step 1→1; merge in at —
- `registered-visit--full`: branch out at step 1→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `catch-up`: branch out at step 1→1; merge in at —
- `registered-visit--already-posted`: branch out at step 2→2; merge in at —
- `registered-visit--post`: branch out at step 2→2; merge in at —
- `first-visit--live-too-far`: branch out at —; merge in at step 3 (from its step 6)

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=post-and-join#home)
2. `#post` · auth=in live=live — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#post)
3. `#post-far` · auth=in live=live — You're too far away: you can only post up where you are. Best effort in the browser. [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#post-far)
4. `#where` · auth=in live=live — Where are you? list, nearest first. [FS] [M1039] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=post-and-join#where)

---

## Flow: First visit → Ended link, leaves without signing in (`first-visit--ended-not-now`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--ended-not-now.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **invite-ended@out.live** · user: Too late for this one · action: opens the share link · edge: entry
   - This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032]
   - next site states: **quiet-feed@out.live** (See what's nearby), invite-ended+signin@out.live (Follow Maya for next time), home@out.live.live (Go to Home), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), projects@out.live (Projects)
   - enterable flows: first-visit--ended-post step 1 (if Too late for this one), first-visit--link-ended step 1 (if Too late for this one), first-visit--ended-project step 1 (if Too late for this one)
2. **quiet-feed@out.live** · user: Who else is around? · action: taps See what's nearby · edge: tap: See what's nearby
   - Nearby list of postups. [FS] [M1041]
   - next site states: me@out.live (S), quiet@out.live (quiet), post@out.live (Post up), **cafe@out.live** (Maya's photo), home@out.live.live (Home), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Maya's photo (Google card fails))
   - enterable flows: first-visit--ended-post step 2 (if Who else is around?), first-visit--link-ended step 2 (if Who else is around?), first-visit--ended-project step 2 (if Who else is around?)
3. **cafe@out.live** · user: Someone's at Bean Theory now · action: taps a live postup's photo · edge: tap: Maya's photo
   - The cafe with who's live there. [FS] [M1043]
   - next site states: back (Back), **postup@out.live** (Join), post@out.live (Post up here), home@out.live.live (Home), quiet-feed@out.live (Nearby), me@out.live (S), cafe+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit--link-ended step 3 (if Someone's at Bean Theory now), first-visit--link-post step 2 (if What's this cafe like?)
4. **postup@out.live** · user: Could go to this one · action: taps the live postup · edge: tap: Join
   - The live postup. [FS] [M1043]
   - next site states: back (Back), postup+more@out.live (More), profile@out.live (M Maya Live · till 4pm), cafe@out.live (Bean Theory 0.4 mi · 8 min walk), **postup+signin@out.live** (Join), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), postup+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Adding a new Corne), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: first-visit step 2 (if What is she doing?), first-visit--not-now step 2 (if What is she doing?), first-visit--link-ended step 4 (if Could go to this one)
5. **postup+signin@out.live** · user: Wants to join; asked to sign in · action: taps Join 🔒 · edge: tap: Join
   - Join → sign-in sheet (Apple / Google). [FS] [TK§1] [M1024]
   - next site states: **postup@out.live** (close), postup@in.live (Continue with Apple), joined@in.live (signs in → continues)
   - enterable flows: first-visit step 5 (if Wants to join; asked to sign in), first-visit--not-now step 5 (if Wants to join; asked to sign in), first-visit--link-ended step 5 (if Wants to join; asked to sign in)
6. **postup@out.live** · user: Was only going for the friend · action: taps Not now · edge: tap: Not now
   - Back on the postup, still signed out. [drawn] [M1043]
   - next site states: back (Back), postup+more@out.live (More), profile@out.live (M Maya Live · till 4pm), cafe@out.live (Bean Theory 0.4 mi · 8 min walk), postup+signin@out.live (Join), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), postup+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Adding a new Corne), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: first-visit step 2 (if What is she doing?), first-visit--not-now step 2 (if What is she doing?), first-visit--link-ended step 4 (if Could go to this one)

### Connected flows [M1025]
- `first-visit`: branch out at step 4→2, step 5→5, step 6→2; merge in at step 4 (from its step 2), step 6 (from its step 2)
- `first-visit--not-now`: branch out at step 4→2, step 6→2; merge in at step 4 (from its step 2), step 6 (from its step 2)
- `first-visit--link-ended`: branch out at step 5→5, step 6→4; merge in at step 6 (from its step 4)
- `first-visit--link-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `first-visit--ended-post`: branch out at step 2→2; merge in at —
- `first-visit--ended-project`: branch out at step 2→2; merge in at —

### Screens
1. `#invite-ended` · auth=out live=live — This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#invite-ended)
2. `#quiet-feed` · auth=out live=live — Nearby list of postups. [FS] [M1041] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#quiet-feed)
3. `#cafe` · auth=out live=live — The cafe with who's live there. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#cafe)
4. `#postup` · auth=out live=live — The live postup. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#postup)
5. `#postup` + sheet `signin` · auth=out live=live — Join → sign-in sheet (Apple / Google). [FS] [TK§1] [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=share-and-chat#postup)
6. `#postup` · auth=out live=live — Back on the postup, still signed out. [drawn] [M1043] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#postup)

---

## Flow: First visit → Posts up instead (`first-visit--ended-post`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--ended-post.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **invite-ended@out.live** · user: Too late for this one · action: opens the share link · edge: entry
   - This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032]
   - next site states: **quiet-feed@out.live** (See what's nearby), invite-ended+signin@out.live (Follow Maya for next time), home@out.live.live (Go to Home), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), projects@out.live (Projects)
   - enterable flows: first-visit--ended-not-now step 1 (if Too late for this one), first-visit--link-ended step 1 (if Too late for this one), first-visit--ended-project step 1 (if Too late for this one)
2. **quiet-feed@out.live** · user: Who else is around? · action: taps See what's nearby · edge: tap: See what's nearby
   - Nearby list of postups. [FS] [M1041]
   - next site states: me@out.live (S), quiet@out.live (quiet), **post@out.live** (Post up), cafe@out.live (Maya's photo), home@out.live.live (Home), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Maya's photo (Google card fails))
   - enterable flows: first-visit--ended-not-now step 2 (if Who else is around?), first-visit--link-ended step 2 (if Who else is around?), first-visit--ended-project step 2 (if Who else is around?)
3. **post@out.live** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.live** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.live (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
4. **where@out.live** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.live (Post up), **where-search@out.live** (Search cafes), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--live-already-posted step 3 (if Not at the nearest cafe), first-visit--live-post step 3 (if Not at the nearest cafe), first-visit--live-too-far step 3 (if Not at the nearest cafe), first-visit--link-post step 4 (if Not at the nearest cafe)
5. **where-search@out.live** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.live (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.live** (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
6. **where-search+signin@out.live** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.live (close), where-search@in.live (Continue with Apple), **posted@in.live** (signs in → continues), post-already@in.live (signs in → continues (you already have a live postup)), post-far@in.live (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
7. **posted@in.live** · user: Live; wants company · action: signs in · edge: tap: Continue with Apple
   - Posted; link to copy. [FS]
   - next site states: home@in.live.live (Close), live@in.live (Manage postup), cafe@in.live (Cafe), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), posted+share@in.live (Invite friends), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `first-visit--already-posted`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--post`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--too-far`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--post-final`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--quiet-post`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--live-already-posted`: branch out at step 6→5; merge in at step 3 (from its step 2)
- `first-visit--live-too-far`: branch out at step 6→5; merge in at step 3 (from its step 2)
- `registered-visit--post`: branch out at step 7→3; merge in at step 7 (from its step 3)
- `first-visit--ended-not-now`: branch out at step 2→2; merge in at —
- `first-visit--link-ended`: branch out at step 2→2; merge in at —
- `first-visit--ended-project`: branch out at step 2→2; merge in at —
- `first-visit--live-post`: branch out at —; merge in at step 3 (from its step 2)
- `first-visit--link-post`: branch out at —; merge in at step 3 (from its step 3)

### Screens
1. `#invite-ended` · auth=out live=live — This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#invite-ended)
2. `#quiet-feed` · auth=out live=live — Nearby list of postups. [FS] [M1041] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#quiet-feed)
3. `#post` · auth=out live=live — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#post)
4. `#where` · auth=out live=live — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#where)
5. `#where-search` · auth=out live=live — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#where-search)
6. `#where-search` + sheet `signin` · auth=out live=live — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=share-and-chat#where-search)
7. `#posted` · auth=in live=live — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#posted)

---

## Flow: First visit → Ended link, joins someone nearby (`first-visit--link-ended`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--link-ended.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **invite-ended@out.live** · user: Too late for this one · action: opens the share link · edge: entry
   - This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032]
   - next site states: **quiet-feed@out.live** (See what's nearby), invite-ended+signin@out.live (Follow Maya for next time), home@out.live.live (Go to Home), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), projects@out.live (Projects)
   - enterable flows: first-visit--ended-not-now step 1 (if Too late for this one), first-visit--ended-post step 1 (if Too late for this one), first-visit--ended-project step 1 (if Too late for this one)
2. **quiet-feed@out.live** · user: Who else is around? · action: taps See what's nearby · edge: tap: See what's nearby
   - Nearby list of postups. [FS] [M1041]
   - next site states: me@out.live (S), quiet@out.live (quiet), post@out.live (Post up), **cafe@out.live** (Maya's photo), home@out.live.live (Home), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Maya's photo (Google card fails))
   - enterable flows: first-visit--ended-not-now step 2 (if Who else is around?), first-visit--ended-post step 2 (if Who else is around?), first-visit--ended-project step 2 (if Who else is around?)
3. **cafe@out.live** · user: Someone's at Bean Theory now · action: taps a live postup's photo · edge: tap: Maya's photo
   - The cafe with who's live there. [FS] [M1043]
   - next site states: back (Back), **postup@out.live** (Join), post@out.live (Post up here), home@out.live.live (Home), quiet-feed@out.live (Nearby), me@out.live (S), cafe+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit--ended-not-now step 3 (if Someone's at Bean Theory now), first-visit--link-post step 2 (if What's this cafe like?)
4. **postup@out.live** · user: Could go to this one · action: taps the live postup · edge: tap: Join
   - The live postup. [FS] [M1043]
   - next site states: back (Back), postup+more@out.live (More), profile@out.live (M Maya Live · till 4pm), cafe@out.live (Bean Theory 0.4 mi · 8 min walk), **postup+signin@out.live** (Join), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), postup+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Adding a new Corne), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: first-visit step 2 (if What is she doing?), first-visit--not-now step 2 (if What is she doing?), first-visit--ended-not-now step 4 (if Could go to this one)
5. **postup+signin@out.live** · user: Wants to join; asked to sign in · action: taps Join 🔒 · edge: tap: Join
   - Join → sign-in sheet (Apple / Google). [FS] [TK§1] [M1024]
   - next site states: postup@out.live (close), postup@in.live (Continue with Apple), **joined@in.live** (signs in → continues)
   - enterable flows: first-visit step 5 (if Wants to join; asked to sign in), first-visit--not-now step 5 (if Wants to join; asked to sign in), first-visit--ended-not-now step 5 (if Wants to join; asked to sign in)
6. **joined@in.live** · user: Signed in; committed · action: signs in · edge: tap: Continue with Apple
   - Signed in and joined in one go; the join is not lost. [FS] [M1018] [M1024]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), inbox@in.live (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit step 3 (if Decides to join), registered-visit--joined step 1 (if Plans changed), registered-visit--joined-chat step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)

### Connected flows [M1025]
- `first-visit--not-now`: branch out at step 4→2, step 5→5; merge in at step 4 (from its step 2)
- `first-visit--link-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `first-visit`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit--ended-post`: branch out at step 2→2; merge in at —
- `first-visit--ended-project`: branch out at step 2→2; merge in at —
- `first-visit--ended-not-now`: branch out at step 5→5; merge in at —
- `registered-visit--joined`: branch out at step 6→1; merge in at —
- `registered-visit--joined-chat`: branch out at step 6→1; merge in at —
- `registered-visit--joined-project`: branch out at step 6→1; merge in at —

### Screens
1. `#invite-ended` · auth=out live=live — This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#invite-ended)
2. `#quiet-feed` · auth=out live=live — Nearby list of postups. [FS] [M1041] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#quiet-feed)
3. `#cafe` · auth=out live=live — The cafe with who's live there. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#cafe)
4. `#postup` · auth=out live=live — The live postup. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#postup)
5. `#postup` + sheet `signin` · auth=out live=live — Join → sign-in sheet (Apple / Google). [FS] [TK§1] [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=share-and-chat#postup)
6. `#joined` · auth=in live=live — Signed in and joined in one go; the join is not lost. [FS] [M1018] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#joined)

---

## Flow: First visit → Joined from a shared link (`first-visit--link-live`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--link-live.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **invite@out.live** · user: A friend sent this; knows the context · action: opens the share link · edge: entry
   - Landing for the shared postup. [FS] [R39]
   - next site states: **invite+signin@out.live** (Join Maya), cafe@out.live (Bean Theory · 0.4 mi), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory · 0.4 mi (Google card fails))
   - enterable flows: first-visit--link-post step 1 (if A friend sent this; knows the context), first-visit--link-project step 1 (if A friend sent this; knows the context)
2. **invite+signin@out.live** · user: Wants to join the friend · action: taps Join 🔒 · edge: tap: Join Maya
   - Join → sign-in sheet. [FS] [M1024]
   - next site states: invite@out.live (close), invite@in.live (Continue with Apple), **joined@in.live** (signs in → continues)
   - enterable flows: none
3. **joined@in.live** · user: Signed in; going · action: signs in · edge: tap: Continue with Apple
   - Joined. [FS] [M1024]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), inbox@in.live (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit step 3 (if Decides to join), registered-visit--joined step 1 (if Plans changed), registered-visit--joined-chat step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)

### Connected flows [M1025]
- `registered-visit`: branch out at step 3→3; merge in at step 3 (from its step 3)
- `first-visit--link-post`: branch out at step 1→1; merge in at —
- `first-visit--link-project`: branch out at step 1→1; merge in at —
- `registered-visit--joined`: branch out at step 3→1; merge in at —
- `registered-visit--joined-chat`: branch out at step 3→1; merge in at —
- `registered-visit--joined-project`: branch out at step 3→1; merge in at —

### Screens
1. `#invite` · auth=out live=live — Landing for the shared postup. [FS] [R39] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#invite)
2. `#invite` + sheet `signin` · auth=out live=live — Join → sign-in sheet. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=share-and-chat#invite)
3. `#joined` · auth=in live=live — Joined. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#joined)

---

## Flow: First visit → Posts up at that cafe (`first-visit--link-post`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--link-post.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **invite@out.live** · user: A friend sent this; knows the context · action: opens the share link · edge: entry
   - Landing for the shared postup. [FS] [R39]
   - next site states: invite+signin@out.live (Join Maya), **cafe@out.live** (Bean Theory · 0.4 mi), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory · 0.4 mi (Google card fails))
   - enterable flows: first-visit--link-live step 1 (if A friend sent this; knows the context), first-visit--link-project step 1 (if A friend sent this; knows the context)
2. **cafe@out.live** · user: What's this cafe like? · action: taps Bean Theory · edge: tap: Bean Theory · 0.4 mi
   - The cafe page, with Post up here and the tab bar. [FS] [M1043]
   - next site states: back (Back), postup@out.live (Join), **post@out.live** (Post up here), home@out.live.live (Home), quiet-feed@out.live (Nearby), me@out.live (S), cafe+share@out.live (Share), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit--ended-not-now step 3 (if Someone's at Bean Theory now), first-visit--link-ended step 3 (if Someone's at Bean Theory now)
3. **post@out.live** · user: Filling in the post · action: taps Post up · edge: tap: Post up here
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.live** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.live (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
4. **where@out.live** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.live (Post up), **where-search@out.live** (Search cafes), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--live-already-posted step 3 (if Not at the nearest cafe), first-visit--live-post step 3 (if Not at the nearest cafe), first-visit--live-too-far step 3 (if Not at the nearest cafe), first-visit--ended-post step 4 (if Not at the nearest cafe)
5. **where-search@out.live** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.live (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.live** (Post up), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project-new@out.live (Project), projects@out.live (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
6. **where-search+signin@out.live** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.live (close), where-search@in.live (Continue with Apple), **posted@in.live** (signs in → continues), post-already@in.live (signs in → continues (you already have a live postup)), post-far@in.live (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
7. **posted@in.live** · user: Live; wants company · action: signs in · edge: tap: Continue with Apple
   - Posted; link to copy. [FS]
   - next site states: home@in.live.live (Close), live@in.live (Manage postup), cafe@in.live (Cafe), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), posted+share@in.live (Invite friends), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `first-visit--already-posted`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--post`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--too-far`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--post-final`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--quiet-post`: branch out at step 3→2, step 5→4, step 6→5; merge in at step 3 (from its step 2), step 5 (from its step 4), step 6 (from its step 5)
- `first-visit--ended-not-now`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `first-visit--link-ended`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `first-visit--live-already-posted`: branch out at step 6→5; merge in at step 3 (from its step 2)
- `first-visit--live-too-far`: branch out at step 6→5; merge in at step 3 (from its step 2)
- `registered-visit--post`: branch out at step 7→3; merge in at step 7 (from its step 3)
- `first-visit--link-live`: branch out at step 1→1; merge in at —
- `first-visit--link-project`: branch out at step 1→1; merge in at —
- `first-visit--live-post`: branch out at —; merge in at step 3 (from its step 2)
- `first-visit--ended-post`: branch out at —; merge in at step 3 (from its step 3)

### Screens
1. `#invite` · auth=out live=live — Landing for the shared postup. [FS] [R39] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#invite)
2. `#cafe` · auth=out live=live — The cafe page, with Post up here and the tab bar. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#cafe)
3. `#post` · auth=out live=live — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#post)
4. `#where` · auth=out live=live — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#where)
5. `#where-search` · auth=out live=live — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=share-and-chat#where-search)
6. `#where-search` + sheet `signin` · auth=out live=live — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=share-and-chat#where-search)
7. `#posted` · auth=in live=live — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#posted)

---

## Flow: Registered visit → Posts up instead (`registered-visit--ended-post`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--ended-post.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **invite-ended@in.live** · user: Too late for this one · action: opens the share link · edge: entry
   - This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032]
   - next site states: **quiet-feed@in.live** (See what's nearby), home@in.live.live (Go to Home), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: registered-visit--link-ended step 1 (if Too late for this one), registered-visit--ended-project step 1 (if Too late for this one)
2. **quiet-feed@in.live** · user: Who else is around? · action: taps See what's nearby · edge: tap: See what's nearby
   - Nearby list of postups. [FS] [M1041]
   - next site states: me@in.live (S), quiet@in.live (quiet), **post@in.live** (Post up), cafe@in.live (Maya's photo), home@in.live.live (Home), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Maya's photo (Google card fails))
   - enterable flows: registered-visit--link-ended step 2 (if Who else is around?), registered-visit--ended-project step 2 (if Who else is around?), loading-offline step 3 (if Back online)
3. **post@in.live** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.live (Bean Theory Nearest · 0.4 mi Chang), **posted@in.live** (Post up), home@in.live.live (home), quiet-feed@in.live (Nearby), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects), post-already@in.live (Post up (you already have a live postup)), post-far@in.live (Post up (the place is too far from you))
   - enterable flows: registered-visit--already-posted step 2 (if At a cafe, wants company), registered-visit--nobody-post step 2 (if At a cafe, wants company), registered-visit--post step 2 (if At a cafe, wants company), registered-visit--too-far step 2 (if At a cafe, wants company), registered-visit--link-post step 3 (if At a cafe, wants company), registered-visit--nobody-post-final step 2 (if At a cafe, wants company), registered-visit--quiet-post step 2 (if At a cafe, wants company), desktop-browse step 3 (if At a cafe, wants company)
4. **posted@in.live** · user: Live · action: taps Post up · edge: tap: Post up
   - Posted; link to copy. [FS]
   - next site states: home@in.live.live (Close), live@in.live (Manage postup), cafe@in.live (Cafe), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), posted+share@in.live (Invite friends), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `loading-offline`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--already-posted`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--nobody-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--too-far`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--nobody-post-final`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--quiet-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--post`: branch out at step 4→3; merge in at step 3 (from its step 2)
- `registered-visit--link-ended`: branch out at step 2→2; merge in at —
- `registered-visit--ended-project`: branch out at step 2→2; merge in at —
- `registered-visit--link-post`: branch out at —; merge in at step 3 (from its step 3)
- `desktop-browse`: branch out at —; merge in at step 3 (from its step 3)

### Screens
1. `#invite-ended` · auth=in live=live — This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#invite-ended)
2. `#quiet-feed` · auth=in live=live — Nearby list of postups. [FS] [M1041] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#quiet-feed)
3. `#post` · auth=in live=live — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#post)
4. `#posted` · auth=in live=live — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#posted)

---

## Flow: Registered visit → Postup full (`registered-visit--full`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--full.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: **postup@in.live** (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **postup@in.live** · user: Found someone · action: taps a live row · edge: tap: M 2
   - Who, project, cafe, who else is joining. [FS] [M1024]
   - next site states: back (Back), postup+more@in.live (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), joined@in.live (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit step 2 (if Found someone), registered-visit--cancelled step 2 (if Found someone), registered-visit--ended step 2 (if Found someone), registered-visit--report step 2 (if Found someone), registered-visit--link-ended step 4 (if Could go to this one), desktop-browse step 2 (if Checking one postup)
3. **postup-full@in.live** · user: No room left · action: waits while reading · edge: event: postup fills
   - Full state replaces Join. [FS] [M1040]
   - next site states: back (Back), postup-full+more@in.live (More), profile@in.live (M Maya Bean Theory), quiet-feed@in.live (See what's nearby), home@in.live.live (Go to Home), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: none

### Connected flows [M1025]
- `registered-visit--link-ended`: branch out at step 2→4; merge in at step 2 (from its step 4)
- `registered-visit--already-posted`: branch out at step 1→1; merge in at —
- `registered-visit--post`: branch out at step 1→1; merge in at —
- `registered-visit--too-far`: branch out at step 1→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `catch-up`: branch out at step 1→1; merge in at —
- `registered-visit`: branch out at step 2→2; merge in at —
- `registered-visit--cancelled`: branch out at step 2→2; merge in at —
- `registered-visit--ended`: branch out at step 2→2; merge in at —
- `registered-visit--report`: branch out at step 2→2; merge in at —
- `desktop-browse`: branch out at step 2→2; merge in at —

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=share-and-chat#home)
2. `#postup` · auth=in live=live — Who, project, cafe, who else is joining. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#postup)
3. `#postup-full` · auth=in live=live — Full state replaces Join. [FS] [M1040] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#postup-full)

---

## Flow: Registered visit → Extends, then ends (`registered-visit--hosting`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--hosting.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/live`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **live@in.live** · user: Live; wants more time · action: opens their live postup · edge: entry
   - +30 min extends. [FS]
   - next site states: back (Back), **post-edit@in.live** (Edit), profile@in.live (J Jon On the way · 10 min), live+endlive@in.live (End postup), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), live+share@in.live (Share), chat@in.live (Group chat), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: registered-visit--post step 4 (if Managing their postup), registered-visit--hosting-project step 1 (if Live; wants more time), host-approve step 2 (if Deciding on the request)
2. **post-edit@in.live** · user: Staying longer · action: taps Edit · edge: tap: Edit
   - Edit the postup: extend the end time. [FS] [M1024]
   - next site states: back (Back), where@in.live (Bean Theory Nearest · 0.4 mi Chang), **live@in.live** (Save), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects)
   - enterable flows: none
3. **live@in.live** · user: Extended · action: saves · edge: back
   - Hosting page with the new end time. [FS]
   - next site states: back (Back), post-edit@in.live (Edit), profile@in.live (J Jon On the way · 10 min), **live+endlive@in.live** (End postup), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), live+share@in.live (Share), chat@in.live (Group chat), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: registered-visit--post step 4 (if Managing their postup), registered-visit--hosting-project step 1 (if Live; wants more time), host-approve step 2 (if Deciding on the request)
4. **live+endlive@in.live** · user: Heading out · action: taps End postup · edge: tap: End postup
   - End postup? confirm sheet. [FS]
   - next site states: live@in.live (close), **me@in.live** (End now)
   - enterable flows: none
5. **me@in.live** · user: Done for today · action: taps End now · edge: tap: End now
   - Ended; back on Me. [FS]
   - next site states: back (Back), settings@in.live (Settings), live@in.live (1:42 You're live at Bean Theory Ti), cafe@in.live (Lantern Tea), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), inbox@in.live (Inbox), project-new@in.live (Tide Clock Updated Sun), projects@in.live (Projects), cafe-gfail@in.live (Lantern Tea (Google card fails))
   - enterable flows: delete-account step 1 (if Leaving PostUp)

### Connected flows [M1025]
- `registered-visit--post`: branch out at step 1→4, step 3→4; merge in at step 1 (from its step 4), step 3 (from its step 4)
- `host-approve`: branch out at step 1→2, step 3→2; merge in at step 1 (from its step 2), step 3 (from its step 2)
- `registered-visit--hosting-project`: branch out at step 1→1, step 3→1; merge in at —
- `delete-account`: branch out at step 5→1; merge in at —

### Screens
1. `#live` · auth=in live=live — +30 min extends. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#live)
2. `#post-edit` · auth=in live=live — Edit the postup: extend the end time. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#post-edit)
3. `#live` · auth=in live=live — Hosting page with the new end time. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#live)
4. `#live` + sheet `endlive` · auth=in live=live — End postup? confirm sheet. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ov=endlive&ph=share-and-chat#live)
5. `#me` · auth=in live=live — Ended; back on Me. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#me)

---

## Flow: Registered visit → Leaves the postup (`registered-visit--joined`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--joined.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/…`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **joined@in.live** · user: Plans changed · action: opens their joined postup · edge: entry
   - Leave link. [drawn]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), **joined+leave@in.live** (Leave), inbox@in.live (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit step 3 (if Decides to join), registered-visit--joined-chat step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)
2. **joined+leave@in.live** · user: Backing out politely · action: taps Leave · edge: tap: Leave
   - Confirm; poster alerted. [FS] [drawn]
   - next site states: joined@in.live (close), **postup@in.live** (Leave)
   - enterable flows: none
3. **postup@in.live** · user: Out; back on the postup page · action: confirms Leave · edge: tap: Leave
   - Back on the postup. [M1024]
   - next site states: back (Back), postup+more@in.live (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), joined@in.live (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit step 2 (if Found someone), registered-visit--cancelled step 2 (if Found someone), registered-visit--ended step 2 (if Found someone), registered-visit--report step 2 (if Found someone), registered-visit--full step 2 (if Found someone), registered-visit--link-ended step 4 (if Could go to this one), desktop-browse step 2 (if Checking one postup)

### Connected flows [M1025]
- `registered-visit`: branch out at step 1→3, step 3→2; merge in at step 1 (from its step 3), step 3 (from its step 2)
- `registered-visit--cancelled`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--ended`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--report`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--full`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--link-ended`: branch out at step 3→4; merge in at step 3 (from its step 4)
- `desktop-browse`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--joined-chat`: branch out at step 1→1; merge in at —
- `registered-visit--joined-project`: branch out at step 1→1; merge in at —

### Screens
1. `#joined` · auth=in live=live — Leave link. [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#joined)
2. `#joined` + sheet `leave` · auth=in live=live — Confirm; poster alerted. [FS] [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=live&ov=leave&ph=share-and-chat#joined)
3. `#postup` · auth=in live=live — Back on the postup. [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#postup)

---

## Flow: Registered visit → Chats with the group (`registered-visit--joined-chat`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--joined-chat.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/…`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **joined@in.live** · user: Plans changed · action: opens their joined postup · edge: entry
   - Leave link. [drawn]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), **inbox@in.live** (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit step 3 (if Decides to join), registered-visit--joined step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)
2. **inbox@in.live** · user: Wants to check messages · action: opens Inbox · edge: tap: Inbox
   - Inbox: one list of postup chats, newest first, unread dots. [F096] [M1033]
   - next site states: **chat@in.live** (Maya's postup · Bean Theory), postup-ended@in.live (Tess's postup · Grindhouse), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), activity@in.live (Activity 2), projects@in.live (Projects)
   - enterable flows: catch-up step 2 (if Checks messages first)
3. **chat@in.live** · user: Wants to sort out details in chat · action: opens a chat · edge: tap: Maya's postup · Bean Theory
   - One chat per postup. [F061] [F096]
   - next site states: back (Back), chat+more@in.live (More), postup@in.live (M J S Bean Theory · till 4pm · 3 p), **chat+msg@in.live** (Message options), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: none
4. **chat+msg@in.live** · user: Something off about a message · action: long-presses a message · edge: tap: Message options
   - Long-press: copy, report, block sender. [F096] [FS]
   - next site states: chat@in.live (close), report@in.live (Report message), chat+block@in.live (Block sender)
   - enterable flows: none

### Connected flows [M1025]
- `registered-visit`: branch out at step 1→3; merge in at step 1 (from its step 3)
- `catch-up`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--joined`: branch out at step 1→1; merge in at —
- `registered-visit--joined-project`: branch out at step 1→1; merge in at —

### Screens
1. `#joined` · auth=in live=live — Leave link. [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#joined)
2. `#inbox` · auth=in live=live — Inbox: one list of postup chats, newest first, unread dots. [F096] [M1033] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#inbox)
3. `#chat` · auth=in live=live — One chat per postup. [F061] [F096] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#chat)
4. `#chat` + sheet `msg` · auth=in live=live — Long-press: copy, report, block sender. [F096] [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ov=msg&ph=share-and-chat#chat)

---

## Flow: Registered visit → Ended link, joins someone nearby (`registered-visit--link-ended`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--link-ended.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **invite-ended@in.live** · user: Too late for this one · action: opens the share link · edge: entry
   - This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032]
   - next site states: **quiet-feed@in.live** (See what's nearby), home@in.live.live (Go to Home), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: registered-visit--ended-post step 1 (if Too late for this one), registered-visit--ended-project step 1 (if Too late for this one)
2. **quiet-feed@in.live** · user: Who else is around? · action: taps See what's nearby · edge: tap: See what's nearby
   - Nearby list of postups. [FS] [M1041]
   - next site states: me@in.live (S), quiet@in.live (quiet), post@in.live (Post up), **cafe@in.live** (Maya's photo), home@in.live.live (Home), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Maya's photo (Google card fails))
   - enterable flows: registered-visit--ended-post step 2 (if Who else is around?), registered-visit--ended-project step 2 (if Who else is around?), loading-offline step 3 (if Back online)
3. **cafe@in.live** · user: Someone's at Bean Theory now · action: taps a live postup's photo · edge: tap: Maya's photo
   - The cafe with who's live there. [FS] [M1043]
   - next site states: back (Back), **postup@in.live** (Join), post@in.live (Post up here), home@in.live.live (Home), quiet-feed@in.live (Nearby), me@in.live (S), cafe+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--link-post step 2 (if What's this cafe like?)
4. **postup@in.live** · user: Could go to this one · action: taps the live postup · edge: tap: Join
   - The live postup. [FS] [M1043]
   - next site states: back (Back), postup+more@in.live (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), **joined@in.live** (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit step 2 (if Found someone), registered-visit--cancelled step 2 (if Found someone), registered-visit--ended step 2 (if Found someone), registered-visit--report step 2 (if Found someone), registered-visit--full step 2 (if Found someone), desktop-browse step 2 (if Checking one postup)
5. **joined@in.live** · user: Going to this one instead · action: taps Join · edge: tap: Join
   - You're joining. [FS] [M1024]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), inbox@in.live (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit step 3 (if Decides to join), registered-visit--joined step 1 (if Plans changed), registered-visit--joined-chat step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)

### Connected flows [M1025]
- `loading-offline`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--link-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--cancelled`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit--ended`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit--report`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit--full`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `desktop-browse`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit`: branch out at step 5→3; merge in at step 4 (from its step 2)
- `registered-visit--ended-post`: branch out at step 2→2; merge in at —
- `registered-visit--ended-project`: branch out at step 2→2; merge in at —
- `registered-visit--joined`: branch out at step 5→1; merge in at —
- `registered-visit--joined-chat`: branch out at step 5→1; merge in at —
- `registered-visit--joined-project`: branch out at step 5→1; merge in at —

### Screens
1. `#invite-ended` · auth=in live=live — This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#invite-ended)
2. `#quiet-feed` · auth=in live=live — Nearby list of postups. [FS] [M1041] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#quiet-feed)
3. `#cafe` · auth=in live=live — The cafe with who's live there. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#cafe)
4. `#postup` · auth=in live=live — The live postup. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#postup)
5. `#joined` · auth=in live=live — You're joining. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#joined)

---

## Flow: Registered visit → Joins from a shared link (`registered-visit--link-live`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--link-live.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **invite@in.live** · user: A friend sent this · action: opens the share link · edge: entry
   - Landing for the shared postup; already signed in, so Join is one tap. [FS] [R39]
   - next site states: cafe@in.live (Bean Theory · 0.4 mi), **joined@in.live** (Join Maya), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory · 0.4 mi (Google card fails))
   - enterable flows: registered-visit--link-post step 1 (if A friend sent this), registered-visit--link-project step 1 (if A friend sent this)
2. **joined@in.live** · user: Going · action: taps Join · edge: tap: Join Maya
   - Joined. [FS] [M1024]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), inbox@in.live (Inbox), project@in.live (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit step 3 (if Decides to join), registered-visit--joined step 1 (if Plans changed), registered-visit--joined-chat step 1 (if Plans changed), registered-visit--joined-project step 1 (if Plans changed)

### Connected flows [M1025]
- `registered-visit`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--link-post`: branch out at step 1→1; merge in at —
- `registered-visit--link-project`: branch out at step 1→1; merge in at —
- `registered-visit--joined`: branch out at step 2→1; merge in at —
- `registered-visit--joined-chat`: branch out at step 2→1; merge in at —
- `registered-visit--joined-project`: branch out at step 2→1; merge in at —

### Screens
1. `#invite` · auth=in live=live — Landing for the shared postup; already signed in, so Join is one tap. [FS] [R39] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#invite)
2. `#joined` · auth=in live=live — Joined. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#joined)

---

## Flow: Registered visit → Posts up at that cafe (`registered-visit--link-post`)
Priority: **Phase 1: Share & chat** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--link-post.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **invite@in.live** · user: A friend sent this · action: opens the share link · edge: entry
   - Landing for the shared postup; already signed in, so Join is one tap. [FS] [R39]
   - next site states: **cafe@in.live** (Bean Theory · 0.4 mi), joined@in.live (Join Maya), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory · 0.4 mi (Google card fails))
   - enterable flows: registered-visit--link-live step 1 (if A friend sent this), registered-visit--link-project step 1 (if A friend sent this)
2. **cafe@in.live** · user: What's this cafe like? · action: taps Bean Theory · edge: tap: Bean Theory · 0.4 mi
   - The cafe page, with Post up here and the tab bar. [FS] [M1043]
   - next site states: back (Back), postup@in.live (Join), **post@in.live** (Post up here), home@in.live.live (Home), quiet-feed@in.live (Nearby), me@in.live (S), cafe+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--link-ended step 3 (if Someone's at Bean Theory now)
3. **post@in.live** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up here
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.live (Bean Theory Nearest · 0.4 mi Chang), **posted@in.live** (Post up), home@in.live.live (home), quiet-feed@in.live (Nearby), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects), post-already@in.live (Post up (you already have a live postup)), post-far@in.live (Post up (the place is too far from you))
   - enterable flows: registered-visit--already-posted step 2 (if At a cafe, wants company), registered-visit--nobody-post step 2 (if At a cafe, wants company), registered-visit--post step 2 (if At a cafe, wants company), registered-visit--too-far step 2 (if At a cafe, wants company), registered-visit--ended-post step 3 (if At a cafe, wants company), registered-visit--nobody-post-final step 2 (if At a cafe, wants company), registered-visit--quiet-post step 2 (if At a cafe, wants company), desktop-browse step 3 (if At a cafe, wants company)
4. **posted@in.live** · user: Live · action: taps Post up · edge: tap: Post up
   - Posted; link to copy. [FS]
   - next site states: home@in.live.live (Close), live@in.live (Manage postup), cafe@in.live (Cafe), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), posted+share@in.live (Invite friends), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `registered-visit--link-ended`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--already-posted`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--nobody-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--too-far`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--nobody-post-final`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--quiet-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--post`: branch out at step 4→3; merge in at step 3 (from its step 2)
- `registered-visit--link-live`: branch out at step 1→1; merge in at —
- `registered-visit--link-project`: branch out at step 1→1; merge in at —
- `registered-visit--ended-post`: branch out at —; merge in at step 3 (from its step 3)
- `desktop-browse`: branch out at —; merge in at step 3 (from its step 3)

### Screens
1. `#invite` · auth=in live=live — Landing for the shared postup; already signed in, so Join is one tap. [FS] [R39] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#invite)
2. `#cafe` · auth=in live=live — The cafe page, with Post up here and the tab bar. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#cafe)
3. `#post` · auth=in live=live — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#post)
4. `#posted` · auth=in live=live — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=share-and-chat#posted)

---

## Flow: First visit → Follows a maker (`first-visit--ended-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--ended-project.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **invite-ended@out.live** · user: Too late for this one · action: opens the share link · edge: entry
   - This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032]
   - next site states: **quiet-feed@out.live** (See what's nearby), invite-ended+signin@out.live (Follow Maya for next time), home@out.live.live (Go to Home), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), projects@out.live (Projects)
   - enterable flows: first-visit--ended-not-now step 1 (if Too late for this one), first-visit--ended-post step 1 (if Too late for this one), first-visit--link-ended step 1 (if Too late for this one)
2. **quiet-feed@out.live** · user: Who else is around? · action: taps See what's nearby · edge: tap: See what's nearby
   - Nearby list of postups. [FS] [M1041]
   - next site states: me@out.live (S), quiet@out.live (quiet), post@out.live (Post up), cafe@out.live (Maya's photo), home@out.live.live (Home), inbox@out.live (Inbox), **project@out.live** (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Maya's photo (Google card fails))
   - enterable flows: first-visit--ended-not-now step 2 (if Who else is around?), first-visit--ended-post step 2 (if Who else is around?), first-visit--link-ended step 2 (if Who else is around?)
3. **project@out.live** · user: What's this? · action: taps Star Fox 64 mod · edge: tap: Star Fox 64 mod
   - Project page from Nearby. [FS] [M1043]
   - next site states: back (Back), project-new@out.live (New), **profile@out.live** (Maya), project-update@out.live (Update), project-attach@out.live (Post up), cafe@out.live (Bean Theory), postup@out.live (M Maya Bean Theory · till 4pm Live), home@out.live.live (Home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit--follow-project step 3 (if A Star Fox 64 mod, nice), first-visit--link-project step 2 (if So that's what Maya is working on)
4. **profile@out.live** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@out.live (More), postup@out.live (Live at Bean Theory Till 4pm · Sta), **profile+signin@out.live** (Follow), cafe@out.live (Bean Theory), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Updated yesterday), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit step 3 (if Who is behind it?), first-visit--not-now step 3 (if Who is behind it?), first-visit--follow-project step 4 (if Who makes this?), first-visit--link-project step 3 (if Who makes this?)
5. **profile+signin@out.live** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Follow 🔒 opens the sign-in sheet. [FS] [M1025]
   - next site states: profile@out.live (close), **profile@in.live** (Continue with Apple)
   - enterable flows: first-visit--follow-project step 5 (if Wants to see what Maya makes next), first-visit--link-project step 4 (if Wants to see what Maya makes next), first-visit--nobody-project step 5 (if Wants to see what Maya makes next), first-visit--nobody-quiet step 4 (if Wants to see what Maya makes next)
6. **profile@in.live** · user: Signed up; following Maya · action: signs in · edge: tap: Continue with Apple
   - Signed in and following Maya. [FS] [M1042]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)

### Connected flows [M1025]
- `first-visit`: branch out at step 4→3; merge in at step 4 (from its step 3)
- `first-visit--not-now`: branch out at step 4→3; merge in at step 4 (from its step 3)
- `first-visit--nobody-project`: branch out at step 5→5; merge in at step 5 (from its step 5)
- `first-visit--nobody-quiet`: branch out at step 5→4; merge in at step 5 (from its step 4)
- `registered-visit--ended-project`: branch out at step 6→4; merge in at step 6 (from its step 4)
- `registered-visit--follow-project`: branch out at step 6→4; merge in at step 6 (from its step 4)
- `registered-visit--hosting-project`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `registered-visit--joined-project`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `registered-visit--link-project`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `host-approve`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit--ended-not-now`: branch out at step 2→2; merge in at —
- `first-visit--ended-post`: branch out at step 2→2; merge in at —
- `first-visit--link-ended`: branch out at step 2→2; merge in at —
- `first-visit--follow-project`: branch out at —; merge in at step 3 (from its step 3)
- `first-visit--link-project`: branch out at —; merge in at step 3 (from its step 2)

### Screens
1. `#invite-ended` · auth=out live=live — This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#invite-ended)
2. `#quiet-feed` · auth=out live=live — Nearby list of postups. [FS] [M1041] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#quiet-feed)
3. `#project` · auth=out live=live — Project page from Nearby. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#project)
4. `#profile` · auth=out live=live — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#profile)
5. `#profile` + sheet `signin` · auth=out live=live — Follow 🔒 opens the sign-in sheet. [FS] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=projects#profile)
6. `#profile` · auth=in live=live — Signed in and following Maya. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)

---

## Flow: First visit → Follows a maker (`first-visit--follow-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--follow-project.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.live.live** · user: Curious what this is; sees people live · action: arrives at / · edge: entry
   - Home in Live mode: map + Live now. [M1018b] [M1025]
   - next site states: postup@out.live (M 2), cafe@out.live (cafe), quiet@out.live (Locate), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), postup-ask@out.live (T), **home@out.live.building** (Building), project@out.live (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (cafe (Google card fails))
   - enterable flows: first-visit step 1 (if Curious what this is; sees people live), first-visit--browse step 1 (if Curious what this is; sees people live), first-visit--live-already-posted step 1 (if Curious what this is; sees people live), first-visit--live-post step 1 (if Curious what this is; sees people live), first-visit--live-too-far step 1 (if Curious what this is; sees people live), first-visit--not-now step 1 (if Curious what this is; sees people live)
2. **home@out.live.building** · user: What are people making? · action: taps Building · edge: tap: Building
   - What people are building: project cards. [M1018b] [M1018c]
   - next site states: cafe@out.live (Lantern Tea A D M 3 postups), post@out.live (Post up), quiet-feed@out.live (Nearby), me@out.live (S), inbox@out.live (Inbox), home@out.live.live (Live), projects@out.live (See all projects), **project@out.live** (Corneria II playable Star Fox 64 mod · Maya · Yesterday), cafe-gfail@out.live (Lantern Tea A D M 3 postups (Google card fails))
   - enterable flows: none
3. **project@out.live** · user: A Star Fox 64 mod, nice · action: taps a project · edge: tap: Corneria II playable Star Fox 64 mod · Maya · Yesterday
   - Project page: updates and who's behind it. [FS] [M1042]
   - next site states: back (Back), project-new@out.live (New), **profile@out.live** (Maya), project-update@out.live (Update), project-attach@out.live (Post up), cafe@out.live (Bean Theory), postup@out.live (M Maya Bean Theory · till 4pm Live), home@out.live.live (Home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit--ended-project step 3 (if What's this?), first-visit--link-project step 2 (if So that's what Maya is working on)
4. **profile@out.live** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@out.live (More), postup@out.live (Live at Bean Theory Till 4pm · Sta), **profile+signin@out.live** (Follow), cafe@out.live (Bean Theory), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Updated yesterday), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit step 3 (if Who is behind it?), first-visit--not-now step 3 (if Who is behind it?), first-visit--ended-project step 4 (if Who makes this?), first-visit--link-project step 3 (if Who makes this?)
5. **profile+signin@out.live** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Follow 🔒 opens the sign-in sheet. [FS] [M1025]
   - next site states: profile@out.live (close), **profile@in.live** (Continue with Apple)
   - enterable flows: first-visit--ended-project step 5 (if Wants to see what Maya makes next), first-visit--link-project step 4 (if Wants to see what Maya makes next), first-visit--nobody-project step 5 (if Wants to see what Maya makes next), first-visit--nobody-quiet step 4 (if Wants to see what Maya makes next)
6. **profile@in.live** · user: Signed up; following Maya · action: signs in · edge: tap: Continue with Apple
   - Signed in and following Maya. [FS] [M1042]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)

### Connected flows [M1025]
- `first-visit`: branch out at step 1→1, step 4→3; merge in at step 4 (from its step 3)
- `first-visit--not-now`: branch out at step 1→1, step 4→3; merge in at step 4 (from its step 3)
- `first-visit--nobody-project`: branch out at step 5→5; merge in at step 5 (from its step 5)
- `first-visit--nobody-quiet`: branch out at step 5→4; merge in at step 5 (from its step 4)
- `registered-visit--ended-project`: branch out at step 6→4; merge in at step 6 (from its step 4)
- `registered-visit--follow-project`: branch out at step 6→4; merge in at step 6 (from its step 4)
- `registered-visit--hosting-project`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `registered-visit--joined-project`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `registered-visit--link-project`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `host-approve`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit--browse`: branch out at step 1→1; merge in at —
- `first-visit--live-already-posted`: branch out at step 1→1; merge in at —
- `first-visit--live-post`: branch out at step 1→1; merge in at —
- `first-visit--live-too-far`: branch out at step 1→1; merge in at —
- `first-visit--ended-project`: branch out at —; merge in at step 3 (from its step 3)
- `first-visit--link-project`: branch out at —; merge in at step 3 (from its step 2)

### Screens
1. `#home` · auth=out live=live mode=live — Home in Live mode: map + Live now. [M1018b] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&mode=live&ph=projects#home)
2. `#home` · auth=out live=live mode=building — What people are building: project cards. [M1018b] [M1018c] (/mockups/?style=fresh&device=phone&auth=out&live=live&mode=building&ph=projects#home)
3. `#project` · auth=out live=live — Project page: updates and who's behind it. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#project)
4. `#profile` · auth=out live=live — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#profile)
5. `#profile` + sheet `signin` · auth=out live=live — Follow 🔒 opens the sign-in sheet. [FS] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=projects#profile)
6. `#profile` · auth=in live=live — Signed in and following Maya. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)

---

## Flow: First visit → Follows the friend's project (`first-visit--link-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--link-project.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **invite@out.live** · user: A friend sent this; knows the context · action: opens the share link · edge: entry
   - Landing for the shared postup. [FS] [R39]
   - next site states: invite+signin@out.live (Join Maya), cafe@out.live (Bean Theory · 0.4 mi), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), **project@out.live** (Star Fox 64 mod), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory · 0.4 mi (Google card fails))
   - enterable flows: first-visit--link-live step 1 (if A friend sent this; knows the context), first-visit--link-post step 1 (if A friend sent this; knows the context)
2. **project@out.live** · user: So that's what Maya is working on · action: taps Star Fox 64 mod · edge: tap: Star Fox 64 mod
   - Project page from the shared postup. [FS] [M1043]
   - next site states: back (Back), project-new@out.live (New), **profile@out.live** (Maya), project-update@out.live (Update), project-attach@out.live (Post up), cafe@out.live (Bean Theory), postup@out.live (M Maya Bean Theory · till 4pm Live), home@out.live.live (Home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit--ended-project step 3 (if What's this?), first-visit--follow-project step 3 (if A Star Fox 64 mod, nice)
3. **profile@out.live** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@out.live (More), postup@out.live (Live at Bean Theory Till 4pm · Sta), **profile+signin@out.live** (Follow), cafe@out.live (Bean Theory), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), project@out.live (Star Fox 64 mod Updated yesterday), projects@out.live (Projects), cafe-gfail@out.live (Bean Theory (Google card fails))
   - enterable flows: first-visit step 3 (if Who is behind it?), first-visit--not-now step 3 (if Who is behind it?), first-visit--ended-project step 4 (if Who makes this?), first-visit--follow-project step 4 (if Who makes this?)
4. **profile+signin@out.live** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Follow 🔒 opens the sign-in sheet. [FS] [M1025]
   - next site states: profile@out.live (close), **profile@in.live** (Continue with Apple)
   - enterable flows: first-visit--ended-project step 5 (if Wants to see what Maya makes next), first-visit--follow-project step 5 (if Wants to see what Maya makes next), first-visit--nobody-project step 5 (if Wants to see what Maya makes next), first-visit--nobody-quiet step 4 (if Wants to see what Maya makes next)
5. **profile@in.live** · user: Signed up; following Maya · action: signs in · edge: tap: Continue with Apple
   - Signed in and following Maya. [FS] [M1042]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)

### Connected flows [M1025]
- `first-visit`: branch out at step 3→3; merge in at step 3 (from its step 3)
- `first-visit--not-now`: branch out at step 3→3; merge in at step 3 (from its step 3)
- `first-visit--nobody-project`: branch out at step 4→5; merge in at step 4 (from its step 5)
- `first-visit--nobody-quiet`: branch out at step 4→4; merge in at step 4 (from its step 4)
- `registered-visit--ended-project`: branch out at step 5→4; merge in at step 5 (from its step 4)
- `registered-visit--follow-project`: branch out at step 5→4; merge in at step 5 (from its step 4)
- `registered-visit--hosting-project`: branch out at step 5→3; merge in at step 5 (from its step 3)
- `registered-visit--joined-project`: branch out at step 5→3; merge in at step 5 (from its step 3)
- `registered-visit--link-project`: branch out at step 5→3; merge in at step 5 (from its step 3)
- `host-approve`: branch out at step 5→3; merge in at step 5 (from its step 3)
- `first-visit--link-live`: branch out at step 1→1; merge in at —
- `first-visit--link-post`: branch out at step 1→1; merge in at —
- `first-visit--ended-project`: branch out at —; merge in at step 2 (from its step 3)
- `first-visit--follow-project`: branch out at —; merge in at step 2 (from its step 3)

### Screens
1. `#invite` · auth=out live=live — Landing for the shared postup. [FS] [R39] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#invite)
2. `#project` · auth=out live=live — Project page from the shared postup. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#project)
3. `#profile` · auth=out live=live — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#profile)
4. `#profile` + sheet `signin` · auth=out live=live — Follow 🔒 opens the sign-in sheet. [FS] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=projects#profile)
5. `#profile` · auth=in live=live — Signed in and following Maya. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)

---

## Flow: First visit → Follows a maker (`first-visit--nobody-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--nobody-project.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.none.building** · user: Nobody around right now, but people were here this week · action: arrives at / · edge: entry
   - Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050]
   - next site states: profile@out.none (Maya posted up at Bean Theory), quiet-feed@out.none (See all on Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.live (Live), projects@out.none (See all projects), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@out.none (no recent postups nearby)
   - enterable flows: first-visit--nobody-recent step 1 (if Nobody around right now, but people were here this week), first-visit--post-final step 1 (if Nobody around right now, but people were here this week)
2. **home@out.none.building** · user: What are people making? · action: taps Building · edge: tap: Building
   - What people are building: project cards. [M1018b] [M1018c]
   - next site states: profile@out.none (Maya posted up at Bean Theory), quiet-feed@out.none (See all on Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.live (Live), projects@out.none (See all projects), **project@out.none** (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@out.none (no recent postups nearby)
   - enterable flows: first-visit--nobody-recent step 1 (if Nobody around right now, but people were here this week), first-visit--post-final step 1 (if Nobody around right now, but people were here this week)
3. **project@out.none** · user: A Star Fox 64 mod, nice · action: taps a project · edge: tap: Corneria II playable Star Fox 64 mod · Maya · Yesterday
   - Project page: updates and who's behind it. [FS] [M1042]
   - next site states: back (Back), project-new@out.none (New), **profile@out.none** (Maya), project-update@out.none (Update), project-attach@out.none (Post up), cafe@out.none (Bean Theory), home@out.none.live (Home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.building (Home), projects@out.none (Projects), cafe-gfail@out.none (Bean Theory (Google card fails))
   - enterable flows: first-visit--nobody-quiet step 2 (if People do use this)
4. **profile@out.none** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@out.none (More), **profile+signin@out.none** (Follow), cafe@out.none (Bean Theory), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project@out.none (Star Fox 64 mod Updated yesterday), home@out.none.building (home), projects@out.none (Projects), cafe-gfail@out.none (Bean Theory (Google card fails))
   - enterable flows: first-visit--nobody step 3 (if Who comes here?), first-visit--nobody-quiet step 3 (if Who makes this?), first-visit--nobody-recent step 2 (if Who comes here?)
5. **profile+signin@out.none** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Follow 🔒 opens the sign-in sheet. [FS] [M1025]
   - next site states: profile@out.none (close), **profile@in.none** (Continue with Apple)
   - enterable flows: first-visit--ended-project step 5 (if Wants to see what Maya makes next), first-visit--follow-project step 5 (if Wants to see what Maya makes next), first-visit--link-project step 4 (if Wants to see what Maya makes next), first-visit--nobody-quiet step 4 (if Wants to see what Maya makes next)
6. **profile@in.none** · user: Signed up; following Maya · action: signs in · edge: tap: Continue with Apple
   - Signed in and following Maya. [FS] [M1042]
   - next site states: back (Back), profile+more@in.none (More), cafe@in.none (Bean Theory), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), project@in.none (Star Fox 64 mod Updated yesterday), home@in.none.building (home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody step 3 (if Who comes here?), registered-visit--nobody-quiet step 3 (if Who makes this?), registered-visit--nobody-recent step 2 (if Who comes here?), following step 1 (if Likes someone's work)

### Connected flows [M1025]
- `first-visit--nobody-recent`: branch out at step 1→1, step 2→1, step 4→2; merge in at step 4 (from its step 2)
- `first-visit--post-final`: branch out at step 1→1, step 2→1; merge in at —
- `first-visit--nobody`: branch out at step 4→3; merge in at step 4 (from its step 3)
- `first-visit--ended-project`: branch out at step 5→5; merge in at step 5 (from its step 5)
- `first-visit--follow-project`: branch out at step 5→5; merge in at step 5 (from its step 5)
- `first-visit--link-project`: branch out at step 5→4; merge in at step 5 (from its step 4)
- `registered-visit--nobody`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `registered-visit--nobody-quiet`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `registered-visit--nobody-recent`: branch out at step 6→2; merge in at step 6 (from its step 2)
- `following`: branch out at step 6→1; merge in at —
- `first-visit--nobody-quiet`: branch out at —; merge in at step 3 (from its step 2)

### Screens
1. `#home` · auth=out live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)
2. `#home` · auth=out live=none mode=building — What people are building: project cards. [M1018b] [M1018c] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)
3. `#project` · auth=out live=none — Project page: updates and who's behind it. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#project)
4. `#profile` · auth=out live=none — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#profile)
5. `#profile` + sheet `signin` · auth=out live=none — Follow 🔒 opens the sign-in sheet. [FS] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=none&ov=signin&ph=projects#profile)
6. `#profile` · auth=in live=none — Signed in and following Maya. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)

---

## Flow: First visit → Nothing recent nearby: follows a maker (`first-visit--nobody-quiet`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--nobody-quiet.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **empty-area@out.none** · user: Is anyone using this? · action: arrives at / · edge: entry
   - Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044]
   - next site states: cafe@out.none (cafe), post@out.none (Stories Cafe 0.3 mi), profile@out.none (Maya posted up at Bean Theory), home@out.none.live (Home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), **project@out.none** (Corneria II playable Star Fox 64 mod · Maya · Yesterday), projects@out.none (See all projects), home@out.none.building (Home), cafe-gfail@out.none (cafe (Google card fails))
   - enterable flows: first-visit--nobody step 2 (if What happens around here?), first-visit--quiet-post step 1 (if Is anyone using this?)
2. **project@out.none** · user: People do use this · action: taps Star Fox 64 mod · edge: tap: Corneria II playable Star Fox 64 mod · Maya · Yesterday
   - The project page: maker, updates, where they post up. [M1050]
   - next site states: back (Back), project-new@out.none (New), **profile@out.none** (Maya), project-update@out.none (Update), project-attach@out.none (Post up), cafe@out.none (Bean Theory), home@out.none.live (Home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.building (Home), projects@out.none (Projects), cafe-gfail@out.none (Bean Theory (Google card fails))
   - enterable flows: first-visit--nobody-project step 3 (if A Star Fox 64 mod, nice)
3. **profile@out.none** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@out.none (More), **profile+signin@out.none** (Follow), cafe@out.none (Bean Theory), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project@out.none (Star Fox 64 mod Updated yesterday), home@out.none.building (home), projects@out.none (Projects), cafe-gfail@out.none (Bean Theory (Google card fails))
   - enterable flows: first-visit--nobody step 3 (if Who comes here?), first-visit--nobody-project step 4 (if Who makes this?), first-visit--nobody-recent step 2 (if Who comes here?)
4. **profile+signin@out.none** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Follow 🔒 opens the sign-in sheet. [FS] [M1025]
   - next site states: profile@out.none (close), **profile@in.none** (Continue with Apple)
   - enterable flows: first-visit--ended-project step 5 (if Wants to see what Maya makes next), first-visit--follow-project step 5 (if Wants to see what Maya makes next), first-visit--link-project step 4 (if Wants to see what Maya makes next), first-visit--nobody-project step 5 (if Wants to see what Maya makes next)
5. **profile@in.none** · user: Signed up; following Maya · action: signs in · edge: tap: Continue with Apple
   - Signed in and following Maya. [FS] [M1042]
   - next site states: back (Back), profile+more@in.none (More), cafe@in.none (Bean Theory), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), project@in.none (Star Fox 64 mod Updated yesterday), home@in.none.building (home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody step 3 (if Who comes here?), registered-visit--nobody-quiet step 3 (if Who makes this?), registered-visit--nobody-recent step 2 (if Who comes here?), following step 1 (if Likes someone's work)

### Connected flows [M1025]
- `first-visit--nobody`: branch out at step 1→2, step 3→3; merge in at step 1 (from its step 2), step 3 (from its step 3)
- `first-visit--nobody-recent`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `first-visit--ended-project`: branch out at step 4→5; merge in at step 4 (from its step 5)
- `first-visit--follow-project`: branch out at step 4→5; merge in at step 4 (from its step 5)
- `first-visit--link-project`: branch out at step 4→4; merge in at step 4 (from its step 4)
- `registered-visit--nobody`: branch out at step 5→3; merge in at step 5 (from its step 3)
- `registered-visit--nobody-quiet`: branch out at step 5→3; merge in at step 5 (from its step 3)
- `registered-visit--nobody-recent`: branch out at step 5→2; merge in at step 5 (from its step 2)
- `first-visit--quiet-post`: branch out at step 1→1; merge in at —
- `following`: branch out at step 5→1; merge in at —
- `first-visit--nobody-project`: branch out at —; merge in at step 2 (from its step 3)

### Screens
1. `#empty-area` · auth=out live=none — Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#empty-area)
2. `#project` · auth=out live=none — The project page: maker, updates, where they post up. [M1050] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#project)
3. `#profile` · auth=out live=none — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#profile)
4. `#profile` + sheet `signin` · auth=out live=none — Follow 🔒 opens the sign-in sheet. [FS] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=none&ov=signin&ph=projects#profile)
5. `#profile` · auth=in live=none — Signed in and following Maya. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)

---

## Flow: First visit → Looks at this week's postups (`first-visit--nobody-recent`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--nobody-recent.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.none.building** · user: Nobody around right now, but people were here this week · action: arrives at / · edge: entry
   - Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050]
   - next site states: **profile@out.none** (Maya posted up at Bean Theory), quiet-feed@out.none (See all on Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.live (Live), projects@out.none (See all projects), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@out.none (no recent postups nearby)
   - enterable flows: first-visit--nobody-project step 1 (if Nobody around right now, but people were here this week), first-visit--post-final step 1 (if Nobody around right now, but people were here this week)
2. **profile@out.none** · user: Who comes here? · action: taps Maya posted up at Bean Theory · edge: tap: Maya posted up at Bean Theory
   - Maya's profile: regular cafes, past postups. [FS] [M1032]
   - next site states: back (Back), profile+more@out.none (More), profile+signin@out.none (Follow), cafe@out.none (Bean Theory), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project@out.none (Star Fox 64 mod Updated yesterday), **home@out.none.building** (home), projects@out.none (Projects), cafe-gfail@out.none (Bean Theory (Google card fails))
   - enterable flows: first-visit--nobody step 3 (if Who comes here?), first-visit--nobody-project step 4 (if Who makes this?), first-visit--nobody-quiet step 3 (if Who makes this?)
3. **home@out.none.building** · user: Back to Home · action: taps Back · edge: back
   - Home again: Lately around here, then What people are building. [M1050]
   - next site states: profile@out.none (Maya posted up at Bean Theory), quiet-feed@out.none (See all on Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.live (Live), projects@out.none (See all projects), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@out.none (no recent postups nearby)
   - enterable flows: first-visit--nobody-project step 1 (if Nobody around right now, but people were here this week), first-visit--post-final step 1 (if Nobody around right now, but people were here this week)

### Connected flows [M1025]
- `first-visit--nobody-project`: branch out at step 1→1, step 2→4, step 3→1; merge in at step 2 (from its step 4)
- `first-visit--post-final`: branch out at step 1→1, step 3→1; merge in at —
- `first-visit--nobody`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `first-visit--nobody-quiet`: branch out at step 2→3; merge in at step 2 (from its step 3)

### Screens
1. `#home` · auth=out live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)
2. `#profile` · auth=out live=none — Maya's profile: regular cafes, past postups. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#profile)
3. `#home` · auth=out live=none mode=building — Home again: Lately around here, then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)

---

## Flow: First visit → Posted up (`first-visit--post-final`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--post-final.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **home@out.none.building** · user: Nobody around right now, but people were here this week · action: arrives at / · edge: entry
   - Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050]
   - next site states: profile@out.none (Maya posted up at Bean Theory), quiet-feed@out.none (See all on Nearby), **post@out.none** (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.live (Live), projects@out.none (See all projects), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@out.none (no recent postups nearby)
   - enterable flows: first-visit--nobody-project step 1 (if Nobody around right now, but people were here this week), first-visit--nobody-recent step 1 (if Nobody around right now, but people were here this week)
2. **post@out.none** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.none** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.none (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--quiet-post step 2 (if Filling in the post)
3. **where@out.none** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.none (Post up), **where-search@out.none** (Search cafes), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 3 (if Not at the nearest cafe), first-visit--post step 3 (if Not at the nearest cafe), first-visit--too-far step 3 (if Not at the nearest cafe), first-visit--quiet-post step 3 (if Not at the nearest cafe)
4. **where-search@out.none** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.none (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.none** (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--quiet-post step 4 (if Looking for the right cafe)
5. **where-search+signin@out.none** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.none (close), where-search@in.none (Continue with Apple), **posted@in.none** (signs in → continues), post-already@in.none (signs in → continues (you already have a live postup)), post-far@in.none (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--quiet-post step 5 (if Ready; asked to sign in)
6. **posted@in.none** · user: Live; wants company · action: signs in · edge: tap: Continue with Apple
   - Posted; link to copy. [FS]
   - next site states: home@in.none.live (Close), live@in.none (Manage postup), cafe@in.none (Cafe), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), posted+share@in.none (Invite friends), inbox@in.none (Inbox), home@in.none.building (Close), project@in.none (Star Fox 64 mod), projects@in.none (Projects), cafe-gfail@in.none (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `first-visit--live-already-posted`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--live-post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--live-too-far`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--ended-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--link-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--already-posted`: branch out at step 5→5; merge in at step 2 (from its step 2)
- `first-visit--too-far`: branch out at step 5→5; merge in at step 2 (from its step 2)
- `registered-visit--post`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit--nobody-project`: branch out at step 1→1; merge in at —
- `first-visit--nobody-recent`: branch out at step 1→1; merge in at —
- `first-visit--post`: branch out at —; merge in at step 2 (from its step 2)
- `first-visit--quiet-post`: branch out at —; merge in at step 2 (from its step 2)

### Screens
1. `#home` · auth=out live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)
2. `#post` · auth=out live=none — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#post)
3. `#where` · auth=out live=none — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#where)
4. `#where-search` · auth=out live=none — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#where-search)
5. `#where-search` + sheet `signin` · auth=out live=none — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=none&ov=signin&ph=projects#where-search)
6. `#posted` · auth=in live=none — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#posted)

---

## Flow: First visit → Nothing recent nearby: is the first (`first-visit--quiet-post`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--quiet-post.html

### Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

### Starting state
- auth=out · live=none · device=phone · entry URL `/`

### Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

### Steps
1. **empty-area@out.none** · user: Is anyone using this? · action: arrives at / · edge: entry
   - Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044]
   - next site states: cafe@out.none (cafe), **post@out.none** (Stories Cafe 0.3 mi), profile@out.none (Maya posted up at Bean Theory), home@out.none.live (Home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), projects@out.none (See all projects), home@out.none.building (Home), cafe-gfail@out.none (cafe (Google card fails))
   - enterable flows: first-visit--nobody step 2 (if What happens around here?), first-visit--nobody-quiet step 1 (if Is anyone using this?)
2. **post@out.none** · user: Filling in the post · action: taps Post up · edge: tap: Post up
   - Nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), **where@out.none** (Bean Theory Nearest · 0.4 mi Chang), post+signin@out.none (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 2 (if Filling in the post), first-visit--live-already-posted step 2 (if Filling in the post), first-visit--live-post step 2 (if Filling in the post), first-visit--live-too-far step 2 (if Filling in the post), first-visit--post step 2 (if Filling in the post), first-visit--too-far step 2 (if Filling in the post), first-visit--ended-post step 3 (if Filling in the post), first-visit--link-post step 3 (if Filling in the post), first-visit--post-final step 2 (if Filling in the post)
3. **where@out.none** · user: Not at the nearest cafe · action: taps Change · edge: tap: Bean Theory Nearest · 0.4 mi Chang
   - Change → cafe picker by distance. [F062] [R17]
   - next site states: back (Back), where+signin@out.none (Post up), **where-search@out.none** (Search cafes), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 3 (if Not at the nearest cafe), first-visit--post step 3 (if Not at the nearest cafe), first-visit--too-far step 3 (if Not at the nearest cafe), first-visit--post-final step 3 (if Not at the nearest cafe)
4. **where-search@out.none** · user: Looking for the right cafe · action: searches · edge: tap: Search cafes
   - Searches a cafe. [FS]
   - next site states: back (Back), where@out.none (Bean Theory Nearest · 0.4 mi Chang), **where-search+signin@out.none** (Post up), home@out.none.live (home), quiet-feed@out.none (Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), project-new@out.none (Project), home@out.none.building (home), projects@out.none (Projects)
   - enterable flows: first-visit--already-posted step 4 (if Looking for the right cafe), first-visit--live-already-posted step 4 (if Looking for the right cafe), first-visit--live-post step 4 (if Looking for the right cafe), first-visit--live-too-far step 4 (if Looking for the right cafe), first-visit--post step 4 (if Looking for the right cafe), first-visit--too-far step 4 (if Looking for the right cafe), first-visit--ended-post step 5 (if Looking for the right cafe), first-visit--link-post step 5 (if Looking for the right cafe), first-visit--post-final step 4 (if Looking for the right cafe)
5. **where-search+signin@out.none** · user: Ready; asked to sign in · action: taps Post up 🔒 · edge: tap: Post up
   - Post up 🔒 → sign-in. [FS] [TK§1]
   - next site states: where-search@out.none (close), where-search@in.none (Continue with Apple), **posted@in.none** (signs in → continues), post-already@in.none (signs in → continues (you already have a live postup)), post-far@in.none (signs in → continues (the place is too far from you))
   - enterable flows: first-visit--already-posted step 5 (if Ready; asked to sign in), first-visit--live-already-posted step 5 (if Ready; asked to sign in), first-visit--live-post step 5 (if Ready; asked to sign in), first-visit--live-too-far step 5 (if Ready; asked to sign in), first-visit--post step 5 (if Ready; asked to sign in), first-visit--too-far step 5 (if Ready; asked to sign in), first-visit--ended-post step 6 (if Ready; asked to sign in), first-visit--link-post step 6 (if Ready; asked to sign in), first-visit--post-final step 5 (if Ready; asked to sign in)
6. **posted@in.none** · user: Live; wants company · action: signs in · edge: tap: Continue with Apple
   - Posted; link to copy. [FS]
   - next site states: home@in.none.live (Close), live@in.none (Manage postup), cafe@in.none (Cafe), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), posted+share@in.none (Invite friends), inbox@in.none (Inbox), home@in.none.building (Close), project@in.none (Star Fox 64 mod), projects@in.none (Projects), cafe-gfail@in.none (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `first-visit--live-already-posted`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--live-post`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--live-too-far`: branch out at step 2→2, step 4→4, step 5→5; merge in at step 2 (from its step 2), step 4 (from its step 4), step 5 (from its step 5)
- `first-visit--ended-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--link-post`: branch out at step 2→3, step 4→5, step 5→6; merge in at step 2 (from its step 3), step 4 (from its step 5), step 5 (from its step 6)
- `first-visit--nobody`: branch out at step 1→2; merge in at step 1 (from its step 2)
- `first-visit--already-posted`: branch out at step 5→5; merge in at step 2 (from its step 2)
- `first-visit--too-far`: branch out at step 5→5; merge in at step 2 (from its step 2)
- `registered-visit--post`: branch out at step 6→3; merge in at step 6 (from its step 3)
- `first-visit--nobody-quiet`: branch out at step 1→1; merge in at —
- `first-visit--post`: branch out at —; merge in at step 2 (from its step 2)
- `first-visit--post-final`: branch out at —; merge in at step 2 (from its step 2)

### Screens
1. `#empty-area` · auth=out live=none — Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#empty-area)
2. `#post` · auth=out live=none — Nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#post)
3. `#where` · auth=out live=none — Change → cafe picker by distance. [F062] [R17] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#where)
4. `#where-search` · auth=out live=none — Searches a cafe. [FS] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#where-search)
5. `#where-search` + sheet `signin` · auth=out live=none — Post up 🔒 → sign-in. [FS] [TK§1] (/mockups/?style=fresh&device=phone&auth=out&live=none&ov=signin&ph=projects#where-search)
6. `#posted` · auth=in live=none — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#posted)

---

## Flow: Registered visit → Starts a project (`registered-visit--builds-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--builds-project.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=none · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.none.building** · user: Nobody around right now, but people were here this week · action: arrives at / · edge: entry
   - Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050]
   - next site states: profile@in.none (Maya posted up at Bean Theory), quiet-feed@in.none (See all on Nearby), me@in.none (S), post@in.none (Post up), inbox@in.none (Inbox), home@in.none.live (Live), **projects@in.none** (See all projects), project@in.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@in.none (no recent postups nearby)
   - enterable flows: registered-visit--nobody-post-final step 1 (if Nobody around right now, but people were here this week), registered-visit--nobody-recent step 1 (if Nobody around right now, but people were here this week)
2. **projects@in.none** · user: Wants a home for their project · action: opens Projects · edge: tap: Projects
   - Projects, "+". [FS]
   - next site states: **project-new@in.none** (New project), project@in.none (Star Fox 64 mod M Maya · Yesterday), home@in.none.live (Home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Home)
   - enterable flows: following step 3 (if Wants to see who they follow)
3. **project-new@in.none** · user: Starts a new project page · action: taps New project · edge: tap: New project
   - Cover, name, kind, one line. [FS] [drawn]
   - next site states: back (Back), **project@in.none** (Create), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (home), projects@in.none (Projects)
   - enterable flows: none
4. **project@in.none** · user: Project exists · action: taps Create · edge: tap: Create
   - New project page. [FS]
   - next site states: back (Back), project-new@in.none (New), profile@in.none (Maya), **project-update@in.none** (Update), project-attach@in.none (Post up), cafe@in.none (Bean Theory), home@in.none.live (Home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody-quiet step 2 (if People do use this), following step 2 (if Wants to see what else is being built)
5. **project-update@in.none** · user: Sharing progress · action: taps Update · edge: tap: Update
   - Post an update with image. [FS] [R35]
   - next site states: back (Back), **project@in.none** (Post update), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (home), projects@in.none (Projects)
   - enterable flows: none
6. **project@in.none** · user: Update can wait; post up first · action: taps Back · edge: back
   - Back on the project (Update has no Post up link, as in the app). [M1031-draft]
   - next site states: back (Back), project-new@in.none (New), profile@in.none (Maya), project-update@in.none (Update), **project-attach@in.none** (Post up), cafe@in.none (Bean Theory), home@in.none.live (Home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody-quiet step 2 (if People do use this), following step 2 (if Wants to see what else is being built)
7. **project-attach@in.none** · user: Working on it at a cafe · action: taps Post up for this · edge: tap: Post up for this
   - Post up for this project, now or earlier today. [FS]
   - next site states: back (Back), **posted@in.none** (Post up), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (home), projects@in.none (Projects), post-already@in.none (Post up (you already have a live postup)), post-far@in.none (Post up (the place is too far from you))
   - enterable flows: none
8. **posted@in.none** · user: Live for the project · action: taps Post up · edge: tap: Post up
   - Posted, tied to the project. [FS]
   - next site states: home@in.none.live (Close), live@in.none (Manage postup), cafe@in.none (Cafe), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), posted+share@in.none (Invite friends), inbox@in.none (Inbox), home@in.none.building (Close), project@in.none (Star Fox 64 mod), projects@in.none (Projects), cafe-gfail@in.none (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `following`: branch out at step 2→3, step 4→2, step 6→2; merge in at step 2 (from its step 3), step 4 (from its step 2), step 6 (from its step 2)
- `registered-visit--nobody-quiet`: branch out at step 4→2, step 6→2; merge in at step 4 (from its step 2), step 6 (from its step 2)
- `registered-visit--post`: branch out at step 8→3; merge in at step 8 (from its step 3)
- `registered-visit--nobody-post-final`: branch out at step 1→1; merge in at —
- `registered-visit--nobody-recent`: branch out at step 1→1; merge in at —

### Screens
1. `#home` · auth=in live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=building&ph=projects#home)
2. `#projects` · auth=in live=none — Projects, "+". [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#projects)
3. `#project-new` · auth=in live=none — Cover, name, kind, one line. [FS] [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#project-new)
4. `#project` · auth=in live=none — New project page. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#project)
5. `#project-update` · auth=in live=none — Post an update with image. [FS] [R35] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#project-update)
6. `#project` · auth=in live=none — Back on the project (Update has no Post up link, as in the app). [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#project)
7. `#project-attach` · auth=in live=none — Post up for this project, now or earlier today. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#project-attach)
8. `#posted` · auth=in live=none — Posted, tied to the project. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#posted)

---

## Flow: Registered visit → Follows a maker (`registered-visit--ended-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--ended-project.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **invite-ended@in.live** · user: Too late for this one · action: opens the share link · edge: entry
   - This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032]
   - next site states: **quiet-feed@in.live** (See what's nearby), home@in.live.live (Go to Home), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: registered-visit--ended-post step 1 (if Too late for this one), registered-visit--link-ended step 1 (if Too late for this one)
2. **quiet-feed@in.live** · user: Who else is around? · action: taps See what's nearby · edge: tap: See what's nearby
   - Nearby list of postups. [FS] [M1041]
   - next site states: me@in.live (S), quiet@in.live (quiet), post@in.live (Post up), cafe@in.live (Maya's photo), home@in.live.live (Home), inbox@in.live (Inbox), **project@in.live** (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Maya's photo (Google card fails))
   - enterable flows: registered-visit--ended-post step 2 (if Who else is around?), registered-visit--link-ended step 2 (if Who else is around?), loading-offline step 3 (if Back online)
3. **project@in.live** · user: What's this? · action: taps Star Fox 64 mod · edge: tap: Star Fox 64 mod
   - Project page from Nearby. [FS] [M1043]
   - next site states: back (Back), project-new@in.live (New), **profile@in.live** (Maya), project-update@in.live (Update), project-attach@in.live (Post up), cafe@in.live (Bean Theory), postup@in.live (M Maya Bean Theory · till 4pm Live), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--follow-project step 3 (if A Star Fox 64 mod, nice), registered-visit--hosting-project step 2 (if What's Maya making?), registered-visit--joined-project step 2 (if What are they working on?), registered-visit--link-project step 2 (if So that's what Maya is working on)
4. **profile@in.live** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)
5. **profile@in.live** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Following Maya. [FS] [M1044]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)

### Connected flows [M1025]
- `host-approve`: branch out at step 4→3, step 5→3; merge in at step 4 (from its step 3), step 5 (from its step 3)
- `registered-visit--follow-project`: branch out at step 5→4; merge in at step 3 (from its step 3), step 5 (from its step 4)
- `registered-visit--hosting-project`: branch out at step 5→3; merge in at step 3 (from its step 2), step 5 (from its step 3)
- `registered-visit--joined-project`: branch out at step 5→3; merge in at step 3 (from its step 2), step 5 (from its step 3)
- `registered-visit--link-project`: branch out at step 5→3; merge in at step 3 (from its step 2), step 5 (from its step 3)
- `loading-offline`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--ended-post`: branch out at step 2→2; merge in at —
- `registered-visit--link-ended`: branch out at step 2→2; merge in at —

### Screens
1. `#invite-ended` · auth=in live=live — This postup ended; See what's nearby, Follow Maya for next time, Go to Home. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#invite-ended)
2. `#quiet-feed` · auth=in live=live — Nearby list of postups. [FS] [M1041] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#quiet-feed)
3. `#project` · auth=in live=live — Project page from Nearby. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#project)
4. `#profile` · auth=in live=live — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)
5. `#profile` · auth=in live=live — Following Maya. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)

---

## Flow: Registered visit → Follows a maker (`registered-visit--follow-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--follow-project.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.live.live** · user: Wants company now · action: arrives at / · edge: entry
   - Live now list. [M1018b] [M1024]
   - next site states: postup@in.live (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), **home@in.live.building** (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing), catch-up step 1 (if What did I miss?)
2. **home@in.live.building** · user: What are people making? · action: taps Building · edge: tap: Building
   - What people are building: project cards. [M1018b] [M1018c]
   - next site states: cafe@in.live (Lantern Tea A D M 3 postups), me@in.live (S), post@in.live (Post up), quiet-feed@in.live (Nearby), inbox@in.live (Inbox), home@in.live.live (Live), projects@in.live (See all projects), **project@in.live** (Corneria II playable Star Fox 64 mod · Maya · Yesterday), cafe-gfail@in.live (Lantern Tea A D M 3 postups (Google card fails))
   - enterable flows: none
3. **project@in.live** · user: A Star Fox 64 mod, nice · action: taps a project · edge: tap: Corneria II playable Star Fox 64 mod · Maya · Yesterday
   - Project page: updates and who's behind it. [FS] [M1042]
   - next site states: back (Back), project-new@in.live (New), **profile@in.live** (Maya), project-update@in.live (Update), project-attach@in.live (Post up), cafe@in.live (Bean Theory), postup@in.live (M Maya Bean Theory · till 4pm Live), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 3 (if What's this?), registered-visit--hosting-project step 2 (if What's Maya making?), registered-visit--joined-project step 2 (if What are they working on?), registered-visit--link-project step 2 (if So that's what Maya is working on)
4. **profile@in.live** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)
5. **profile@in.live** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Following Maya. [FS] [M1044]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)

### Connected flows [M1025]
- `host-approve`: branch out at step 4→3, step 5→3; merge in at step 4 (from its step 3), step 5 (from its step 3)
- `registered-visit--ended-project`: branch out at step 5→4; merge in at step 3 (from its step 3), step 5 (from its step 4)
- `registered-visit--hosting-project`: branch out at step 5→3; merge in at step 3 (from its step 2), step 5 (from its step 3)
- `registered-visit--joined-project`: branch out at step 5→3; merge in at step 3 (from its step 2), step 5 (from its step 3)
- `registered-visit--link-project`: branch out at step 5→3; merge in at step 3 (from its step 2), step 5 (from its step 3)
- `registered-visit`: branch out at step 1→1; merge in at —
- `registered-visit--already-posted`: branch out at step 1→1; merge in at —
- `registered-visit--cancelled`: branch out at step 1→1; merge in at —
- `registered-visit--ended`: branch out at step 1→1; merge in at —
- `registered-visit--post`: branch out at step 1→1; merge in at —
- `registered-visit--report`: branch out at step 1→1; merge in at —
- `registered-visit--too-far`: branch out at step 1→1; merge in at —
- `registered-visit--full`: branch out at step 1→1; merge in at —
- `desktop-browse`: branch out at step 1→1; merge in at —
- `catch-up`: branch out at step 1→1; merge in at —

### Screens
1. `#home` · auth=in live=live mode=live — Live now list. [M1018b] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=projects#home)
2. `#home` · auth=in live=live mode=building — What people are building: project cards. [M1018b] [M1018c] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=building&ph=projects#home)
3. `#project` · auth=in live=live — Project page: updates and who's behind it. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#project)
4. `#profile` · auth=in live=live — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)
5. `#profile` · auth=in live=live — Following Maya. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)

---

## Flow: Registered visit → Follows a maker while hosting (`registered-visit--hosting-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--hosting-project.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/live`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **live@in.live** · user: Live; wants more time · action: opens their live postup · edge: entry
   - +30 min extends. [FS]
   - next site states: back (Back), post-edit@in.live (Edit), profile@in.live (J Jon On the way · 10 min), live+endlive@in.live (End postup), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), live+share@in.live (Share), chat@in.live (Group chat), inbox@in.live (Inbox), **project@in.live** (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: registered-visit--post step 4 (if Managing their postup), registered-visit--hosting step 1 (if Live; wants more time), host-approve step 2 (if Deciding on the request)
2. **project@in.live** · user: What's Maya making? · action: taps Star Fox 64 mod · edge: tap: Star Fox 64 mod
   - Project page. [FS] [M1044]
   - next site states: back (Back), project-new@in.live (New), **profile@in.live** (Maya), project-update@in.live (Update), project-attach@in.live (Post up), cafe@in.live (Bean Theory), postup@in.live (M Maya Bean Theory · till 4pm Live), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 3 (if What's this?), registered-visit--follow-project step 3 (if A Star Fox 64 mod, nice), registered-visit--joined-project step 2 (if What are they working on?), registered-visit--link-project step 2 (if So that's what Maya is working on)
3. **profile@in.live** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)
4. **profile@in.live** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Following Maya. [FS] [M1044]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)

### Connected flows [M1025]
- `host-approve`: branch out at step 1→2, step 3→3, step 4→3; merge in at step 1 (from its step 2), step 3 (from its step 3), step 4 (from its step 3)
- `registered-visit--ended-project`: branch out at step 4→4; merge in at step 2 (from its step 3), step 4 (from its step 4)
- `registered-visit--follow-project`: branch out at step 4→4; merge in at step 2 (from its step 3), step 4 (from its step 4)
- `registered-visit--joined-project`: branch out at step 4→3; merge in at step 2 (from its step 2), step 4 (from its step 3)
- `registered-visit--link-project`: branch out at step 4→3; merge in at step 2 (from its step 2), step 4 (from its step 3)
- `registered-visit--post`: branch out at step 1→4; merge in at step 1 (from its step 4)
- `registered-visit--hosting`: branch out at step 1→1; merge in at —

### Screens
1. `#live` · auth=in live=live — +30 min extends. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#live)
2. `#project` · auth=in live=live — Project page. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#project)
3. `#profile` · auth=in live=live — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)
4. `#profile` · auth=in live=live — Following Maya. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)

---

## Flow: Registered visit → Follows the host's project (`registered-visit--joined-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--joined-project.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/…`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **joined@in.live** · user: Plans changed · action: opens their joined postup · edge: entry
   - Leave link. [drawn]
   - next site states: home@in.live.live (Close), cafe@in.live (Bean Theory), joined+dirs@in.live (Directions), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), chat@in.live (Group chat), joined+leave@in.live (Leave), inbox@in.live (Inbox), **project@in.live** (Project), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit step 3 (if Decides to join), registered-visit--joined step 1 (if Plans changed), registered-visit--joined-chat step 1 (if Plans changed)
2. **project@in.live** · user: What are they working on? · action: taps the project · edge: tap: Project
   - Project page. [FS] [M1044]
   - next site states: back (Back), project-new@in.live (New), **profile@in.live** (Maya), project-update@in.live (Update), project-attach@in.live (Post up), cafe@in.live (Bean Theory), postup@in.live (M Maya Bean Theory · till 4pm Live), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 3 (if What's this?), registered-visit--follow-project step 3 (if A Star Fox 64 mod, nice), registered-visit--hosting-project step 2 (if What's Maya making?), registered-visit--link-project step 2 (if So that's what Maya is working on)
3. **profile@in.live** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)
4. **profile@in.live** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Following Maya. [FS] [M1044]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)

### Connected flows [M1025]
- `host-approve`: branch out at step 3→3, step 4→3; merge in at step 3 (from its step 3), step 4 (from its step 3)
- `registered-visit--ended-project`: branch out at step 4→4; merge in at step 2 (from its step 3), step 4 (from its step 4)
- `registered-visit--follow-project`: branch out at step 4→4; merge in at step 2 (from its step 3), step 4 (from its step 4)
- `registered-visit--hosting-project`: branch out at step 4→3; merge in at step 2 (from its step 2), step 4 (from its step 3)
- `registered-visit--link-project`: branch out at step 4→3; merge in at step 2 (from its step 2), step 4 (from its step 3)
- `registered-visit`: branch out at step 1→3; merge in at step 1 (from its step 3)
- `registered-visit--joined`: branch out at step 1→1; merge in at —
- `registered-visit--joined-chat`: branch out at step 1→1; merge in at —

### Screens
1. `#joined` · auth=in live=live — Leave link. [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#joined)
2. `#project` · auth=in live=live — Project page. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#project)
3. `#profile` · auth=in live=live — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)
4. `#profile` · auth=in live=live — Following Maya. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)

---

## Flow: Registered visit → Follows the friend's project (`registered-visit--link-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--link-project.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=live · device=phone · entry URL `/p/7xk2`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **invite@in.live** · user: A friend sent this · action: opens the share link · edge: entry
   - Landing for the shared postup; already signed in, so Join is one tap. [FS] [R39]
   - next site states: cafe@in.live (Bean Theory · 0.4 mi), joined@in.live (Join Maya), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), **project@in.live** (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory · 0.4 mi (Google card fails))
   - enterable flows: registered-visit--link-live step 1 (if A friend sent this), registered-visit--link-post step 1 (if A friend sent this)
2. **project@in.live** · user: So that's what Maya is working on · action: taps Star Fox 64 mod · edge: tap: Star Fox 64 mod
   - Project page from the shared postup. [FS] [M1043]
   - next site states: back (Back), project-new@in.live (New), **profile@in.live** (Maya), project-update@in.live (Update), project-attach@in.live (Post up), cafe@in.live (Bean Theory), postup@in.live (M Maya Bean Theory · till 4pm Live), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 3 (if What's this?), registered-visit--follow-project step 3 (if A Star Fox 64 mod, nice), registered-visit--hosting-project step 2 (if What's Maya making?), registered-visit--joined-project step 2 (if What are they working on?)
3. **profile@in.live** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)
4. **profile@in.live** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Following Maya. [FS] [M1044]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), host-approve step 3 (if Wants to check the asker first)

### Connected flows [M1025]
- `host-approve`: branch out at step 3→3, step 4→3; merge in at step 3 (from its step 3), step 4 (from its step 3)
- `registered-visit--ended-project`: branch out at step 4→4; merge in at step 2 (from its step 3), step 4 (from its step 4)
- `registered-visit--follow-project`: branch out at step 4→4; merge in at step 2 (from its step 3), step 4 (from its step 4)
- `registered-visit--hosting-project`: branch out at step 4→3; merge in at step 2 (from its step 2), step 4 (from its step 3)
- `registered-visit--joined-project`: branch out at step 4→3; merge in at step 2 (from its step 2), step 4 (from its step 3)
- `registered-visit--link-live`: branch out at step 1→1; merge in at —
- `registered-visit--link-post`: branch out at step 1→1; merge in at —

### Screens
1. `#invite` · auth=in live=live — Landing for the shared postup; already signed in, so Join is one tap. [FS] [R39] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#invite)
2. `#project` · auth=in live=live — Project page from the shared postup. [FS] [M1043] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#project)
3. `#profile` · auth=in live=live — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)
4. `#profile` · auth=in live=live — Following Maya. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)

---

## Flow: Registered visit → Is the first today (`registered-visit--nobody-post-final`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--nobody-post-final.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=none · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.none.building** · user: Nobody around right now, but people were here this week · action: arrives at / · edge: entry
   - Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050]
   - next site states: profile@in.none (Maya posted up at Bean Theory), quiet-feed@in.none (See all on Nearby), me@in.none (S), **post@in.none** (Post up), inbox@in.none (Inbox), home@in.none.live (Live), projects@in.none (See all projects), project@in.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@in.none (no recent postups nearby)
   - enterable flows: registered-visit--builds-project step 1 (if Nobody around right now, but people were here this week), registered-visit--nobody-recent step 1 (if Nobody around right now, but people were here this week)
2. **post@in.none** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.none (Bean Theory Nearest · 0.4 mi Chang), **posted@in.none** (Post up), home@in.none.live (home), quiet-feed@in.none (Nearby), me@in.none (S), inbox@in.none (Inbox), project-new@in.none (Project), home@in.none.building (home), projects@in.none (Projects), post-already@in.none (Post up (you already have a live postup)), post-far@in.none (Post up (the place is too far from you))
   - enterable flows: registered-visit--already-posted step 2 (if At a cafe, wants company), registered-visit--nobody-post step 2 (if At a cafe, wants company), registered-visit--post step 2 (if At a cafe, wants company), registered-visit--too-far step 2 (if At a cafe, wants company), registered-visit--ended-post step 3 (if At a cafe, wants company), registered-visit--link-post step 3 (if At a cafe, wants company), registered-visit--quiet-post step 2 (if At a cafe, wants company), desktop-browse step 3 (if At a cafe, wants company)
3. **posted@in.none** · user: Live · action: taps Post up · edge: tap: Post up
   - Posted; link to copy. [FS]
   - next site states: home@in.none.live (Close), live@in.none (Manage postup), cafe@in.none (Cafe), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), posted+share@in.none (Invite friends), inbox@in.none (Inbox), home@in.none.building (Close), project@in.none (Star Fox 64 mod), projects@in.none (Projects), cafe-gfail@in.none (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `registered-visit--post`: branch out at step 2→2, step 3→3; merge in at step 2 (from its step 2), step 3 (from its step 3)
- `registered-visit--already-posted`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--too-far`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--ended-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--link-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `desktop-browse`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--builds-project`: branch out at step 1→1; merge in at —
- `registered-visit--nobody-recent`: branch out at step 1→1; merge in at —
- `registered-visit--nobody-post`: branch out at —; merge in at step 2 (from its step 2)
- `registered-visit--quiet-post`: branch out at —; merge in at step 2 (from its step 2)

### Screens
1. `#home` · auth=in live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=building&ph=projects#home)
2. `#post` · auth=in live=none — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#post)
3. `#posted` · auth=in live=none — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#posted)

---

## Flow: Registered visit → Nothing recent nearby: follows a maker (`registered-visit--nobody-quiet`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--nobody-quiet.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=none · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **empty-area@in.none** · user: Is anyone using this? · action: arrives at / · edge: entry
   - Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044]
   - next site states: cafe@in.none (cafe), me@in.none (S), post@in.none (Stories Cafe 0.3 mi), profile@in.none (Maya posted up at Bean Theory), home@in.none.live (Home), quiet-feed@in.none (Nearby), inbox@in.none (Inbox), **project@in.none** (Corneria II playable Star Fox 64 mod · Maya · Yesterday), projects@in.none (See all projects), home@in.none.building (Home), cafe-gfail@in.none (cafe (Google card fails))
   - enterable flows: registered-visit--nobody step 2 (if What happens around here?), registered-visit--quiet-post step 1 (if Is anyone using this?)
2. **project@in.none** · user: People do use this · action: taps Star Fox 64 mod · edge: tap: Corneria II playable Star Fox 64 mod · Maya · Yesterday
   - The project page: maker, updates, where they post up. [M1050]
   - next site states: back (Back), project-new@in.none (New), **profile@in.none** (Maya), project-update@in.none (Update), project-attach@in.none (Post up), cafe@in.none (Bean Theory), home@in.none.live (Home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--builds-project step 4 (if Project exists), following step 2 (if Wants to see what else is being built)
3. **profile@in.none** · user: Who makes this? · action: taps Maya · edge: tap: Maya
   - Maya's profile with Follow. [FS] [M1042]
   - next site states: back (Back), profile+more@in.none (More), cafe@in.none (Bean Theory), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), project@in.none (Star Fox 64 mod Updated yesterday), home@in.none.building (home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody step 3 (if Who comes here?), registered-visit--nobody-recent step 2 (if Who comes here?), following step 1 (if Likes someone's work)
4. **profile@in.none** · user: Wants to see what Maya makes next · action: taps Follow · edge: tap: Follow
   - Following Maya. [FS] [M1044]
   - next site states: back (Back), profile+more@in.none (More), cafe@in.none (Bean Theory), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), project@in.none (Star Fox 64 mod Updated yesterday), home@in.none.building (home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody step 3 (if Who comes here?), registered-visit--nobody-recent step 2 (if Who comes here?), following step 1 (if Likes someone's work)

### Connected flows [M1025]
- `registered-visit--nobody`: branch out at step 1→2, step 3→3, step 4→3; merge in at step 1 (from its step 2), step 3 (from its step 3), step 4 (from its step 3)
- `following`: branch out at step 2→2, step 3→1, step 4→1; merge in at step 2 (from its step 2)
- `registered-visit--nobody-recent`: branch out at step 3→2, step 4→2; merge in at step 3 (from its step 2), step 4 (from its step 2)
- `registered-visit--builds-project`: branch out at step 2→4; merge in at step 2 (from its step 4)
- `registered-visit--quiet-post`: branch out at step 1→1; merge in at —

### Screens
1. `#empty-area` · auth=in live=none — Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#empty-area)
2. `#project` · auth=in live=none — The project page: maker, updates, where they post up. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#project)
3. `#profile` · auth=in live=none — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)
4. `#profile` · auth=in live=none — Following Maya. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)

---

## Flow: Registered visit → Looks at this week's postups (`registered-visit--nobody-recent`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--nobody-recent.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=none · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **home@in.none.building** · user: Nobody around right now, but people were here this week · action: arrives at / · edge: entry
   - Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050]
   - next site states: **profile@in.none** (Maya posted up at Bean Theory), quiet-feed@in.none (See all on Nearby), me@in.none (S), post@in.none (Post up), inbox@in.none (Inbox), home@in.none.live (Live), projects@in.none (See all projects), project@in.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@in.none (no recent postups nearby)
   - enterable flows: registered-visit--builds-project step 1 (if Nobody around right now, but people were here this week), registered-visit--nobody-post-final step 1 (if Nobody around right now, but people were here this week)
2. **profile@in.none** · user: Who comes here? · action: taps Maya posted up at Bean Theory · edge: tap: Maya posted up at Bean Theory
   - Maya's profile: regular cafes, past postups. [FS] [M1032]
   - next site states: back (Back), profile+more@in.none (More), cafe@in.none (Bean Theory), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), project@in.none (Star Fox 64 mod Updated yesterday), **home@in.none.building** (home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody step 3 (if Who comes here?), registered-visit--nobody-quiet step 3 (if Who makes this?), following step 1 (if Likes someone's work)
3. **home@in.none.building** · user: Back to Home · action: taps Back · edge: back
   - Home again: Lately around here, then What people are building. [M1050]
   - next site states: profile@in.none (Maya posted up at Bean Theory), quiet-feed@in.none (See all on Nearby), me@in.none (S), post@in.none (Post up), inbox@in.none (Inbox), home@in.none.live (Live), projects@in.none (See all projects), project@in.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@in.none (no recent postups nearby)
   - enterable flows: registered-visit--builds-project step 1 (if Nobody around right now, but people were here this week), registered-visit--nobody-post-final step 1 (if Nobody around right now, but people were here this week)

### Connected flows [M1025]
- `registered-visit--builds-project`: branch out at step 1→1, step 3→1; merge in at —
- `registered-visit--nobody-post-final`: branch out at step 1→1, step 3→1; merge in at —
- `registered-visit--nobody`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--nobody-quiet`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `following`: branch out at step 2→1; merge in at —

### Screens
1. `#home` · auth=in live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=building&ph=projects#home)
2. `#profile` · auth=in live=none — Maya's profile: regular cafes, past postups. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)
3. `#home` · auth=in live=none mode=building — Home again: Lately around here, then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=building&ph=projects#home)

---

## Flow: Registered visit → Nothing recent nearby: is the first (`registered-visit--quiet-post`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--quiet-post.html

### Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

### Starting state
- auth=in · live=none · device=phone · entry URL `/`

### Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

### Steps
1. **empty-area@in.none** · user: Is anyone using this? · action: arrives at / · edge: entry
   - Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044]
   - next site states: cafe@in.none (cafe), me@in.none (S), **post@in.none** (Stories Cafe 0.3 mi), profile@in.none (Maya posted up at Bean Theory), home@in.none.live (Home), quiet-feed@in.none (Nearby), inbox@in.none (Inbox), project@in.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), projects@in.none (See all projects), home@in.none.building (Home), cafe-gfail@in.none (cafe (Google card fails))
   - enterable flows: registered-visit--nobody step 2 (if What happens around here?), registered-visit--nobody-quiet step 1 (if Is anyone using this?)
2. **post@in.none** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.none (Bean Theory Nearest · 0.4 mi Chang), **posted@in.none** (Post up), home@in.none.live (home), quiet-feed@in.none (Nearby), me@in.none (S), inbox@in.none (Inbox), project-new@in.none (Project), home@in.none.building (home), projects@in.none (Projects), post-already@in.none (Post up (you already have a live postup)), post-far@in.none (Post up (the place is too far from you))
   - enterable flows: registered-visit--already-posted step 2 (if At a cafe, wants company), registered-visit--nobody-post step 2 (if At a cafe, wants company), registered-visit--post step 2 (if At a cafe, wants company), registered-visit--too-far step 2 (if At a cafe, wants company), registered-visit--ended-post step 3 (if At a cafe, wants company), registered-visit--link-post step 3 (if At a cafe, wants company), registered-visit--nobody-post-final step 2 (if At a cafe, wants company), desktop-browse step 3 (if At a cafe, wants company)
3. **posted@in.none** · user: Live · action: taps Post up · edge: tap: Post up
   - Posted; link to copy. [FS]
   - next site states: home@in.none.live (Close), live@in.none (Manage postup), cafe@in.none (Cafe), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), posted+share@in.none (Invite friends), inbox@in.none (Inbox), home@in.none.building (Close), project@in.none (Star Fox 64 mod), projects@in.none (Projects), cafe-gfail@in.none (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `registered-visit--post`: branch out at step 2→2, step 3→3; merge in at step 2 (from its step 2), step 3 (from its step 3)
- `registered-visit--nobody`: branch out at step 1→2; merge in at step 1 (from its step 2)
- `registered-visit--already-posted`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--too-far`: branch out at step 2→2; merge in at step 2 (from its step 2)
- `registered-visit--ended-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--link-post`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `desktop-browse`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--nobody-quiet`: branch out at step 1→1; merge in at —
- `registered-visit--nobody-post`: branch out at —; merge in at step 2 (from its step 2)
- `registered-visit--nobody-post-final`: branch out at —; merge in at step 2 (from its step 2)

### Screens
1. `#empty-area` · auth=in live=none — Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#empty-area)
2. `#post` · auth=in live=none — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#post)
3. `#posted` · auth=in live=none — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#posted)

---

## Flow: Share link to a project (`invite-project`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/invite-project.html

### Persona
- Signed-out visitor opening postup.now/project/… .

### Starting state
- auth=out · live=live · device=phone · entry URL `/project/…`

### Goal
- Follow the project to hear about the next postup. [M1024]

### Steps
1. **invite-project@out.live** · user: Friend's project link; curious about it · action: opens the project link · edge: entry
   - "Maya is building Star Fox 64 mod". [FS] [F067]
   - next site states: project@out.live (See updates), **invite-project+signin@out.live** (Follow), profile@out.live (Next postup: weekdays at Bean Theo), home@out.live.live (home), quiet-feed@out.live (Nearby), post@out.live (Post up), me@out.live (S), inbox@out.live (Inbox), projects@out.live (Projects)
   - enterable flows: none
2. **invite-project+signin@out.live** · user: Wants updates · action: taps Follow 🔒 · edge: tap: Follow
   - Follow 🔒 → sign-in sheet. [FS] [M1024]
   - next site states: invite-project@out.live (close), **invite-project@in.live** (Continue with Apple)
   - enterable flows: none
3. **invite-project@in.live** · user: Signed in; following · action: signs in · edge: tap: Continue with Apple
   - Sign-in returns to the same page, now following (Follow has no continuation). [M1031-draft]
   - next site states: **project@in.live** (See updates), profile@in.live (Next postup: weekdays at Bean Theo), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: none
4. **project@in.live** · user: Following · action: taps See updates · edge: tap: See updates
   - Following; live postups for the project shown. [FS] [M1024]
   - next site states: back (Back), project-new@in.live (New), profile@in.live (Maya), project-update@in.live (Update), project-attach@in.live (Post up), cafe@in.live (Bean Theory), postup@in.live (M Maya Bean Theory · till 4pm Live), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 3 (if What's this?), registered-visit--follow-project step 3 (if A Star Fox 64 mod, nice), registered-visit--hosting-project step 2 (if What's Maya making?), registered-visit--joined-project step 2 (if What are they working on?), registered-visit--link-project step 2 (if So that's what Maya is working on)

### Connected flows [M1025]
- `registered-visit--ended-project`: branch out at step 4→3; merge in at step 4 (from its step 3)
- `registered-visit--follow-project`: branch out at step 4→3; merge in at step 4 (from its step 3)
- `registered-visit--hosting-project`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit--joined-project`: branch out at step 4→2; merge in at step 4 (from its step 2)
- `registered-visit--link-project`: branch out at step 4→2; merge in at step 4 (from its step 2)

### Screens
1. `#invite-project` · auth=out live=live — "Maya is building Star Fox 64 mod". [FS] [F067] (/mockups/?style=fresh&device=phone&auth=out&live=live&ph=projects#invite-project)
2. `#invite-project` + sheet `signin` · auth=out live=live — Follow 🔒 → sign-in sheet. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=live&ov=signin&ph=projects#invite-project)
3. `#invite-project` · auth=in live=live — Sign-in returns to the same page, now following (Follow has no continuation). [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#invite-project)
4. `#project` · auth=in live=live — Following; live postups for the project shown. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#project)

### Branches and edge cases
- Project owner is live now: join from the project. [FS] [M1024]

### Success criteria
- Follow survives sign-in. [M1018] [M1024]

---

## Flow: Ask to join, then get approved (joiner side) (`ask-join`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/ask-join.html

### Persona
- Signed-in user; poster approves who joins.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- Send a reason, get a yes, meet up. [M1024]

### Steps
1. **postup-ask@in.live** · user: Interested, but the host screens people · action: opens an ask-to-join postup · edge: entry
   - "Tess approves who joins". [FS] [F055]
   - next site states: back (Back), postup-ask+more@in.live (More), profile@in.live (T Tess Live · till 3pm), project@in.live (Pixel Garden Drawing crop sprites.), cafe@in.live (Grindhouse 1.1 mi · 22 min walk), **ask@in.live** (Ask to join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup-ask+share@in.live (Share), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Grindhouse 1.1 mi · 22 min walk (Google card fails))
   - enterable flows: catch-up step 4 (if My request was approved)
2. **ask@in.live** · user: Explaining why they want to join · action: taps Ask to join · edge: tap: Ask to join
   - Short reason. [F061] [F095]
   - next site states: back (Back), ask+more@in.live (More), profile@in.live (T Tess Live · till 3pm), project@in.live (Pixel Garden Drawing crop sprites.), cafe@in.live (Grindhouse 1.1 mi · 22 min walk), **requested@in.live** (Send request), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), ask+share@in.live (Share), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Grindhouse 1.1 mi · 22 min walk (Google card fails))
   - enterable flows: none
3. **requested@in.live** · user: Waiting for an answer · action: sends the request · edge: tap: Send request
   - Request sent; can cancel. [FS] [drawn]
   - next site states: home@in.live.live (Close), quiet-feed@in.live (See who else is nearby), postup-ask@in.live (View postup), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: none
4. **activity@in.live** · user: Gets the yes · action: later: alert arrives · edge: event: alert arrives
   - Activity: "Tess said yes". [FS] [M1024]
   - next site states: inbox@in.live (Chats), postup@in.live (Maya posted up at Bean Theory), live@in.live (D Dev asked to join your postup 2), **chat@in.live** (M Maya: Hey! Here till 4 — come sa), postup-ask@in.live (T Tess said yes to your request Ye), profile@in.live (A Ari followed you Mon), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), projects@in.live (Projects)
   - enterable flows: host-approve step 1 (if Hosting; someone wants in), following step 4 (if Hears that someone posted up), catch-up step 3 (if What else happened?)
5. **chat@in.live** · user: Now part of the group · action: opens the chat · edge: tap: M Maya: Hey! Here till 4 — come sa
   - Now in the postup chat. [F061] [F096]
   - next site states: back (Back), chat+more@in.live (More), postup@in.live (M J S Bean Theory · till 4pm · 3 p), chat+msg@in.live (Message options), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: registered-visit--joined-chat step 3 (if Wants to sort out details in chat)

### Connected flows [M1025]
- `catch-up`: branch out at step 1→4, step 4→3; merge in at step 1 (from its step 4), step 4 (from its step 3)
- `following`: branch out at step 4→4; merge in at step 4 (from its step 4)
- `registered-visit--joined-chat`: branch out at step 5→3; merge in at step 5 (from its step 3)
- `host-approve`: branch out at step 4→1; merge in at —

### Screens
1. `#postup-ask` · auth=in live=live — "Tess approves who joins". [FS] [F055] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#postup-ask)
2. `#ask` · auth=in live=live — Short reason. [F061] [F095] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#ask)
3. `#requested` · auth=in live=live — Request sent; can cancel. [FS] [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#requested)
4. `#activity` · auth=in live=live — Activity: "Tess said yes". [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#activity)
5. `#chat` · auth=in live=live — Now in the postup chat. [F061] [F096] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#chat)

### Branches and edge cases
- Signed out: Ask to join → #ask-signin → #ask. [FS]
- Declined or no answer before the postup ends: shown in Activity, no chat. [unsourced] [M1024]
- Cafe name before approval: hidden or shown? [F070] [R23]

### Success criteria
- Joiner learns the outcome without refreshing. [F095] [M1024]

### Needs Martin's decision
- Show the cafe name before approval? (drawing shows it, code hides it) [F070] [R23]
- What the joiner sees if never answered. [unsourced]

---

## Flow: Host approves a request (`host-approve`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/host-approve.html

### Persona
- Signed-in poster with an ask-to-join postup.

### Starting state
- auth=in · live=live · device=phone · entry URL `/live`

### Goal
- Approve or decline with the joiner's reason in view. [M1024]

### Steps
1. **activity@in.live** · user: Hosting; someone wants in · action: later: alert arrives · edge: entry
   - Alert: "Ari asked to join". [FS]
   - next site states: inbox@in.live (Chats), postup@in.live (Maya posted up at Bean Theory), **live@in.live** (D Dev asked to join your postup 2), chat@in.live (M Maya: Hey! Here till 4 — come sa), postup-ask@in.live (T Tess said yes to your request Ye), profile@in.live (A Ari followed you Mon), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), projects@in.live (Projects)
   - enterable flows: ask-join step 4 (if Gets the yes), following step 4 (if Hears that someone posted up), catch-up step 3 (if What else happened?)
2. **live@in.live** · user: Deciding on the request · action: opens the request · edge: tap: D Dev asked to join your postup 2
   - Requests with reason: Approve / Decline. [FS] [F061]
   - next site states: back (Back), post-edit@in.live (Edit), **profile@in.live** (J Jon On the way · 10 min), live+endlive@in.live (End postup), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), live+share@in.live (Share), chat@in.live (Group chat), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: registered-visit--post step 4 (if Managing their postup), registered-visit--hosting step 1 (if Live; wants more time), registered-visit--hosting-project step 1 (if Live; wants more time)
3. **profile@in.live** · user: Wants to check the asker first · action: taps the asker · edge: tap: D Dev · 2 min ago
   - Optionally checks the asker's profile first. [FS] [M1024]
   - next site states: back (Back), profile+more@in.live (More), postup@in.live (Live at Bean Theory Till 4pm · Sta), cafe@in.live (Bean Theory), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Updated yesterday), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory (Google card fails))
   - enterable flows: registered-visit--ended-project step 4 (if Who makes this?), registered-visit--follow-project step 4 (if Who makes this?), registered-visit--hosting-project step 3 (if Who makes this?), registered-visit--joined-project step 3 (if Who makes this?), registered-visit--link-project step 3 (if Who makes this?)
4. **live@in.live** · user: Asker looks fine; back to my postup · action: taps Back · edge: back
   - Back on your live postup; the profile has no chat link (as in the app). [M1031-draft]
   - next site states: back (Back), post-edit@in.live (Edit), profile@in.live (J Jon On the way · 10 min), live+endlive@in.live (End postup), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), live+share@in.live (Share), **chat@in.live** (Group chat), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: registered-visit--post step 4 (if Managing their postup), registered-visit--hosting step 1 (if Live; wants more time), registered-visit--hosting-project step 1 (if Live; wants more time)
5. **chat@in.live** · user: Approved; welcoming them · action: opens the group chat · edge: tap: Group chat
   - Approved people are in the chat. [F061] [F096]
   - next site states: back (Back), chat+more@in.live (More), postup@in.live (M J S Bean Theory · till 4pm · 3 p), chat+msg@in.live (Message options), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: registered-visit--joined-chat step 3 (if Wants to sort out details in chat)

### Connected flows [M1025]
- `registered-visit--post`: branch out at step 2→4, step 4→4; merge in at step 2 (from its step 4), step 4 (from its step 4)
- `registered-visit--hosting-project`: branch out at step 2→1, step 3→3, step 4→1; merge in at step 3 (from its step 3)
- `ask-join`: branch out at step 1→4; merge in at step 1 (from its step 4)
- `following`: branch out at step 1→4; merge in at step 1 (from its step 4)
- `catch-up`: branch out at step 1→3; merge in at step 1 (from its step 3)
- `registered-visit--hosting`: branch out at step 2→1, step 4→1; merge in at —
- `registered-visit--ended-project`: branch out at step 3→4; merge in at step 3 (from its step 4)
- `registered-visit--follow-project`: branch out at step 3→4; merge in at step 3 (from its step 4)
- `registered-visit--joined-project`: branch out at step 3→3; merge in at step 3 (from its step 3)
- `registered-visit--link-project`: branch out at step 3→3; merge in at step 3 (from its step 3)
- `registered-visit--joined-chat`: branch out at step 5→3; merge in at step 5 (from its step 3)

### Screens
1. `#activity` · auth=in live=live — Alert: "Ari asked to join". [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#activity)
2. `#live` · auth=in live=live — Requests with reason: Approve / Decline. [FS] [F061] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#live)
3. `#profile` · auth=in live=live — Optionally checks the asker's profile first. [FS] [M1024] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#profile)
4. `#live` · auth=in live=live — Back on your live postup; the profile has no chat link (as in the app). [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#live)
5. `#chat` · auth=in live=live — Approved people are in the chat. [F061] [F096] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#chat)

### Branches and edge cases
- Decline: joiner is told politely. [F095] [unsourced]
- Block from the request via More. [F059] [M1024]

### Success criteria
- Approve in one tap from #live. [FS] [M1024]

---

## Flow: Follow a person or project (`following`)
Priority: **All phases** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/following.html

### Persona
- Signed-in user who liked someone's work.

### Starting state
- auth=in · live=none · device=phone · entry URL `/u/maya`

### Goal
- Hear when they post up next. [M1024]

### Steps
1. **profile@in.none** · user: Likes someone's work · action: opens a profile · edge: entry
   - Follow → Following. [FS]
   - next site states: back (Back), profile+more@in.none (More), cafe@in.none (Bean Theory), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), **project@in.none** (Star Fox 64 mod Updated yesterday), home@in.none.building (home), projects@in.none (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--nobody step 3 (if Who comes here?), registered-visit--nobody-quiet step 3 (if Who makes this?), registered-visit--nobody-recent step 2 (if Who comes here?)
2. **project@in.none** · user: Wants to see what else is being built · action: taps Maya's project · edge: tap: Star Fox 64 mod Updated yesterday
   - Profile has no tab bar (as in the app), so: project first, then the Projects tab. [M1031-draft]
   - next site states: back (Back), project-new@in.none (New), profile@in.none (Maya), project-update@in.none (Update), project-attach@in.none (Post up), cafe@in.none (Bean Theory), home@in.none.live (Home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Home), **projects@in.none** (Projects), cafe-gfail@in.none (Bean Theory (Google card fails))
   - enterable flows: registered-visit--builds-project step 4 (if Project exists), registered-visit--nobody-quiet step 2 (if People do use this)
3. **projects@in.none** · user: Wants to see who they follow · action: taps Projects · edge: tap: Projects
   - Projects → Following filter. [FS] [R32]
   - next site states: project-new@in.none (New project), project@in.none (Star Fox 64 mod M Maya · Yesterday), home@in.none.live (Home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@in.none.building (Home)
   - enterable flows: registered-visit--builds-project step 2 (if Wants a home for their project)
4. **activity@in.live** · user: Hears that someone posted up · action: later: someone they follow posts up · edge: event: someone you follow posts up
   - Later: "Maya posted up" alert. [FS] [M1024] Event "someone you follow posts up": the alert lands in Activity and Nearby now has someone live. [M1031-draft]
   - next site states: inbox@in.live (Chats), **postup@in.live** (Maya posted up at Bean Theory), live@in.live (D Dev asked to join your postup 2), chat@in.live (M Maya: Hey! Here till 4 — come sa), postup-ask@in.live (T Tess said yes to your request Ye), profile@in.live (A Ari followed you Mon), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), projects@in.live (Projects)
   - enterable flows: ask-join step 4 (if Gets the yes), host-approve step 1 (if Hosting; someone wants in), catch-up step 3 (if What else happened?)
5. **postup@in.live** · user: Wants to go · action: taps the alert · edge: tap: Maya posted up at Bean Theory
   - Opens and joins. [FS]
   - next site states: back (Back), postup+more@in.live (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), joined@in.live (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit step 2 (if Found someone), registered-visit--cancelled step 2 (if Found someone), registered-visit--ended step 2 (if Found someone), registered-visit--report step 2 (if Found someone), registered-visit--full step 2 (if Found someone), registered-visit--link-ended step 4 (if Could go to this one), desktop-browse step 2 (if Checking one postup)

### Connected flows [M1025]
- `registered-visit--nobody-quiet`: branch out at step 1→3, step 2→2; merge in at step 1 (from its step 3), step 2 (from its step 2)
- `registered-visit--builds-project`: branch out at step 2→4, step 3→2; merge in at step 2 (from its step 4), step 3 (from its step 2)
- `registered-visit--nobody`: branch out at step 1→3; merge in at step 1 (from its step 3)
- `registered-visit--nobody-recent`: branch out at step 1→2; merge in at step 1 (from its step 2)
- `ask-join`: branch out at step 4→4; merge in at step 4 (from its step 4)
- `catch-up`: branch out at step 4→3; merge in at step 4 (from its step 3)
- `registered-visit`: branch out at step 5→2; merge in at step 5 (from its step 2)
- `registered-visit--cancelled`: branch out at step 5→2; merge in at step 5 (from its step 2)
- `registered-visit--ended`: branch out at step 5→2; merge in at step 5 (from its step 2)
- `registered-visit--report`: branch out at step 5→2; merge in at step 5 (from its step 2)
- `registered-visit--full`: branch out at step 5→2; merge in at step 5 (from its step 2)
- `registered-visit--link-ended`: branch out at step 5→4; merge in at step 5 (from its step 4)
- `desktop-browse`: branch out at step 5→2; merge in at step 5 (from its step 2)
- `host-approve`: branch out at step 4→1; merge in at —

### Screens
1. `#profile` · auth=in live=none — Follow → Following. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)
2. `#project` · auth=in live=none — Profile has no tab bar (as in the app), so: project first, then the Projects tab. [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#project)
3. `#projects` · auth=in live=none — Projects → Following filter. [FS] [R32] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#projects)
4. `#activity` · auth=in live=live — Later: "Maya posted up" alert. [FS] [M1024] Event "someone you follow posts up": the alert lands in Activity and Nearby now has someone live. [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#activity)
5. `#postup` · auth=in live=live — Opens and joins. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#postup)

### Branches and edge cases
- Signed out: Follow → sign-in sheet. [FS]

### Success criteria
- Follow alerts arrive. [M1024]

### Needs Martin's decision
- Alert for "people you follow post up" is saved but not sent yet in the build. [unsourced]

---

## Flow: Slow network and offline (`loading-offline`)
Priority: **All phases** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/loading-offline.html

### Persona
- Anyone on bad wifi.

### Starting state
- auth=in · live=live · device=phone · entry URL `/nearby`

### Goal
- Keep showing something useful. [M1024]

### Steps
1. **loading@in.live** · user: Opened the feed on bad wifi · action: opens Nearby · edge: entry
   - Skeleton. [FS] [F060]
   - next site states: home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: none
2. **offline@in.live** · user: Connection dropped · action: later: network drops · edge: event: network drops
   - Cached feed + offline banner + Retry. [FS]
   - next site states: me@in.live (S), quiet@in.live (quiet), **quiet-feed@in.live** (Retry), post@in.live (Post up), cafe@in.live (Maya's photo), home@in.live.live (Home), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Maya's photo (Google card fails))
   - enterable flows: none
3. **quiet-feed@in.live** · user: Back online · action: taps Retry · edge: tap: Retry
   - Retry succeeds. [FS]
   - next site states: me@in.live (S), quiet@in.live (quiet), post@in.live (Post up), cafe@in.live (Maya's photo), home@in.live.live (Home), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), **cafe-gfail@in.live** (Maya's photo (Google card fails))
   - enterable flows: registered-visit--ended-post step 2 (if Who else is around?), registered-visit--link-ended step 2 (if Who else is around?), registered-visit--ended-project step 2 (if Who else is around?)
4. **cafe-gfail@in.live** · user: Checking a cafe; Google is down · action: taps a cafe · edge: tap: Maya's photo (Google card fails)
   - Google card failed: rest of cafe still works. [F060]
   - next site states: back (Back), cafe@in.live (Bean Theory), postup@in.live (Join), cafe-gfail+dirs@in.live (Open in Maps), post@in.live (Post up here), home@in.live.live (Home), quiet-feed@in.live (Nearby), me@in.live (S), cafe-gfail+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects)
   - enterable flows: none

### Connected flows [M1025]
- `registered-visit--ended-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--link-ended`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--ended-project`: branch out at step 3→2; merge in at step 3 (from its step 2)

### Screens
1. `#loading` · auth=in live=live — Skeleton. [FS] [F060] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#loading)
2. `#offline` · auth=in live=live — Cached feed + offline banner + Retry. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#offline)
3. `#quiet-feed` · auth=in live=live — Retry succeeds. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#quiet-feed)
4. `#cafe-gfail` · auth=in live=live — Google card failed: rest of cafe still works. [F060] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#cafe-gfail)

### Branches and edge cases
- First visit while offline: nothing cached (fails in the build today). [unsourced]

### Success criteria
- No blank screens. [FS]

### Needs Martin's decision
- Full offline screen vs banner only. [R46⚠] [FS]

---

## Flow: Delete account (`delete-account`)
Priority: **All phases** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/delete-account.html

### Persona
- Signed-in user leaving.

### Starting state
- auth=in · live=none · device=phone · entry URL `/me`

### Goal
- Remove profile, postups and projects. [M1024]

### Steps
1. **me@in.none** · user: Leaving PostUp · action: opens My profile · edge: entry
   - My profile → Settings. [FS]
   - next site states: back (Back), **settings@in.none** (Settings), live@in.none (1:42 You're live at Bean Theory Ti), cafe@in.none (Lantern Tea), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), inbox@in.none (Inbox), project-new@in.none (Tide Clock Updated Sun), home@in.none.building (home), projects@in.none (Projects), cafe-gfail@in.none (Lantern Tea (Google card fails))
   - enterable flows: none
2. **settings@in.none** · user: Looking for the delete option · action: taps Settings · edge: tap: Settings
   - Account section. [FS] [F065]
   - next site states: back (Back), home@out.none.live (Sign out), **settings+delacct@in.none** (Delete account), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), home@out.none.building (Sign out), home@in.none.building (home), projects@in.none (Projects)
   - enterable flows: settings-notify step 1 (if Tuning alerts)
3. **settings+delacct@in.none** · user: Sure about it · action: taps Delete account · edge: tap: Delete account
   - Confirm; can't be undone. [FS] [drawn]
   - next site states: settings@in.none (close), home@out.none.live (Delete account), **home@out.none.building** (Delete account)
   - enterable flows: none
4. **home@out.none.building** · user: Gone · action: confirms · edge: tap: Delete account
   - Signed out at Home. [M1024]
   - next site states: profile@out.none (Maya posted up at Bean Theory), quiet-feed@out.none (See all on Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.live (Live), projects@out.none (See all projects), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@out.none (no recent postups nearby)
   - enterable flows: first-visit--nobody-project step 1 (if Nobody around right now, but people were here this week), first-visit--nobody-recent step 1 (if Nobody around right now, but people were here this week), first-visit--post-final step 1 (if Nobody around right now, but people were here this week)

### Connected flows [M1025]
- `settings-notify`: branch out at step 2→1; merge in at —
- `first-visit--nobody-project`: branch out at step 4→1; merge in at —
- `first-visit--nobody-recent`: branch out at step 4→1; merge in at —
- `first-visit--post-final`: branch out at step 4→1; merge in at —

### Screens
1. `#me` · auth=in live=none — My profile → Settings. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#me)
2. `#settings` · auth=in live=none — Account section. [FS] [F065] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#settings)
3. `#settings` + sheet `delacct` · auth=in live=none — Confirm; can't be undone. [FS] [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=none&ov=delacct&ph=projects#settings)
4. `#home` · auth=out live=none mode=building — Signed out at Home. [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)

### Branches and edge cases
- Deleting while live: postup ends and joiners are alerted? [unsourced]

### Success criteria
- All their content gone. [FS]

### Needs Martin's decision
- What happens to a live postup and chats on delete. [unsourced]

---

## Flow: Desktop browse and post (`desktop-browse`)
Priority: **All phases** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/desktop-browse.html

### Persona
- Signed-in user at a laptop.

### Starting state
- auth=in · live=live · device=desktop · entry URL `/`

### Goal
- Same flows with map + right panel. [FS] [M1024]

### Steps
1. **home@in.live.live** · user: At a laptop; browsing · action: arrives at / · edge: entry
   - Map with 440px panel. [FS]
   - next site states: **postup@in.live** (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), catch-up step 1 (if What did I miss?)
2. **postup@in.live** · user: Checking one postup · action: taps a live pin · edge: tap: M 2
   - Postup in the panel. [FS]
   - next site states: back (Back), postup+more@in.live (More), profile@in.live (M Maya Live · till 4pm), cafe@in.live (Bean Theory 0.4 mi · 8 min walk), joined@in.live (Join), home@in.live.live (home), quiet-feed@in.live (Nearby), **post@in.live** (Post up), me@in.live (S), postup+share@in.live (Share), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod Adding a new Corne), projects@in.live (Projects), cafe-gfail@in.live (Bean Theory 0.4 mi · 8 min walk (Google card fails))
   - enterable flows: registered-visit step 2 (if Found someone), registered-visit--cancelled step 2 (if Found someone), registered-visit--ended step 2 (if Found someone), registered-visit--report step 2 (if Found someone), registered-visit--full step 2 (if Found someone), registered-visit--link-ended step 4 (if Could go to this one)
3. **post@in.live** · user: At a cafe, wants company · action: taps Post up · edge: tap: Post up
   - Post up with the nearest cafe prefilled. [FS] [F062]
   - next site states: back (Back), where@in.live (Bean Theory Nearest · 0.4 mi Chang), **posted@in.live** (Post up), home@in.live.live (home), quiet-feed@in.live (Nearby), me@in.live (S), inbox@in.live (Inbox), project-new@in.live (Project), projects@in.live (Projects), post-already@in.live (Post up (you already have a live postup)), post-far@in.live (Post up (the place is too far from you))
   - enterable flows: registered-visit--already-posted step 2 (if At a cafe, wants company), registered-visit--nobody-post step 2 (if At a cafe, wants company), registered-visit--post step 2 (if At a cafe, wants company), registered-visit--too-far step 2 (if At a cafe, wants company), registered-visit--ended-post step 3 (if At a cafe, wants company), registered-visit--link-post step 3 (if At a cafe, wants company), registered-visit--nobody-post-final step 2 (if At a cafe, wants company), registered-visit--quiet-post step 2 (if At a cafe, wants company)
4. **posted@in.live** · user: Live · action: taps Post up · edge: tap: Post up
   - Posted; link to copy. [FS]
   - next site states: home@in.live.live (Close), live@in.live (Manage postup), cafe@in.live (Cafe), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), posted+share@in.live (Invite friends), inbox@in.live (Inbox), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (Cafe (Google card fails))
   - enterable flows: registered-visit--post step 3 (if Live)

### Connected flows [M1025]
- `registered-visit--already-posted`: branch out at step 1→1, step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--post`: branch out at step 1→1, step 4→3; merge in at step 3 (from its step 2)
- `registered-visit--too-far`: branch out at step 1→1, step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--link-ended`: branch out at step 2→4; merge in at step 2 (from its step 4)
- `registered-visit--nobody-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--nobody-post-final`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--quiet-post`: branch out at step 3→2; merge in at step 3 (from its step 2)
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `catch-up`: branch out at step 1→1; merge in at —
- `registered-visit`: branch out at step 2→2; merge in at —
- `registered-visit--cancelled`: branch out at step 2→2; merge in at —
- `registered-visit--ended`: branch out at step 2→2; merge in at —
- `registered-visit--report`: branch out at step 2→2; merge in at —
- `registered-visit--full`: branch out at step 2→2; merge in at —
- `registered-visit--ended-post`: branch out at —; merge in at step 3 (from its step 3)
- `registered-visit--link-post`: branch out at —; merge in at step 3 (from its step 3)

### Screens
1. `#home` · auth=in live=live mode=live — Map with 440px panel. [FS] (/mockups/?style=fresh&device=desktop&auth=in&live=live&mode=live&ph=projects#home)
2. `#postup` · auth=in live=live — Postup in the panel. [FS] (/mockups/?style=fresh&device=desktop&auth=in&live=live&ph=projects#postup)
3. `#post` · auth=in live=live — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=desktop&auth=in&live=live&ph=projects#post)
4. `#posted` · auth=in live=live — Posted; link to copy. [FS] (/mockups/?style=fresh&device=desktop&auth=in&live=live&ph=projects#posted)

### Success criteria
- Rail and tab bar have the same items. [F064] [R12]

---

## Flow: Notification settings and sign out (`settings-notify`)
Priority: **All phases** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/settings-notify.html

### Persona
- Signed-in user.

### Starting state
- auth=in · live=none · device=phone · entry URL `/settings`

### Goal
- Tune alerts, sign out. [M1024]

### Steps
1. **settings@in.none** · user: Tuning alerts · action: opens Settings · edge: entry
   - Toggles; Sign out. [FS] [F065]
   - next site states: back (Back), home@out.none.live (Sign out), settings+delacct@in.none (Delete account), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), **home@out.none.building** (Sign out), home@in.none.building (home), projects@in.none (Projects)
   - enterable flows: delete-account step 2 (if Looking for the delete option)
2. **home@out.none.building** · user: Done for now · action: taps Sign out · edge: tap: Sign out
   - Signed out. [M1024]
   - next site states: profile@out.none (Maya posted up at Bean Theory), quiet-feed@out.none (See all on Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.live (Live), projects@out.none (See all projects), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@out.none (no recent postups nearby)
   - enterable flows: first-visit--nobody-project step 1 (if Nobody around right now, but people were here this week), first-visit--nobody-recent step 1 (if Nobody around right now, but people were here this week), first-visit--post-final step 1 (if Nobody around right now, but people were here this week)

### Connected flows [M1025]
- `delete-account`: branch out at step 1→2; merge in at step 1 (from its step 2)
- `first-visit--nobody-project`: branch out at step 2→1; merge in at —
- `first-visit--nobody-recent`: branch out at step 2→1; merge in at —
- `first-visit--post-final`: branch out at step 2→1; merge in at —

### Screens
1. `#settings` · auth=in live=none — Toggles; Sign out. [FS] [F065] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#settings)
2. `#home` · auth=out live=none mode=building — Signed out. [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)

### Success criteria
- Toggles actually change alerts. [M1024]

### Needs Martin's decision
- Email alerts at launch? [TK§4]

---

## Flow: Catch up on what happened (`catch-up`)
Priority: **All phases** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/catch-up.html

### Persona
- Registered user coming back after a while away.

### Starting state
- auth=in · live=live · device=phone · entry URL `/`

### Goal
- See what happened since last time: replies, approvals, ended postups. [M1031-draft]

### Steps
1. **home@in.live.live** · user: What did I miss? · action: comes back and opens / · edge: entry
   - Home in Live mode; Inbox tab shows an unread dot. [drawn] [M1031-draft]
   - next site states: postup@in.live (M 2), cafe@in.live (cafe), quiet@in.live (Locate), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), **inbox@in.live** (Inbox), postup-ask@in.live (T), home@in.live.building (Building), project@in.live (Star Fox 64 mod), projects@in.live (Projects), cafe-gfail@in.live (cafe (Google card fails))
   - enterable flows: registered-visit step 1 (if Wants company now), registered-visit--already-posted step 1 (if Wants company now), registered-visit--cancelled step 1 (if Wants company now), registered-visit--ended step 1 (if Wants company now), registered-visit--post step 1 (if Wants company now), registered-visit--report step 1 (if Wants company now), registered-visit--too-far step 1 (if Wants company now), registered-visit--full step 1 (if Wants company now), registered-visit--follow-project step 1 (if Wants company now), desktop-browse step 1 (if At a laptop; browsing)
2. **inbox@in.live** · user: Checks messages first · action: taps Inbox · edge: tap: Inbox
   - Chats: group chats, newest first, including an ended postup. [drawn] [M1031-draft]
   - next site states: chat@in.live (Maya's postup · Bean Theory), postup-ended@in.live (Tess's postup · Grindhouse), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), **activity@in.live** (Activity 2), projects@in.live (Projects)
   - enterable flows: registered-visit--joined-chat step 2 (if Wants to check messages)
3. **activity@in.live** · user: What else happened? · action: taps Activity · edge: tap: Activity 2
   - Activity: joins, requests, approvals, follows, messages. [drawn] [M1031-draft]
   - next site states: inbox@in.live (Chats), postup@in.live (Maya posted up at Bean Theory), live@in.live (D Dev asked to join your postup 2), chat@in.live (M Maya: Hey! Here till 4 — come sa), **postup-ask@in.live** (T Tess said yes to your request Ye), profile@in.live (A Ari followed you Mon), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), projects@in.live (Projects)
   - enterable flows: ask-join step 4 (if Gets the yes), host-approve step 1 (if Hosting; someone wants in), following step 4 (if Hears that someone posted up)
4. **postup-ask@in.live** · user: My request was approved · action: taps "Tess said yes to your request" · edge: tap: T Tess said yes to your request Ye
   - Tess's postup. [drawn] [M1031-draft]
   - next site states: back (Back), postup-ask+more@in.live (More), profile@in.live (T Tess Live · till 3pm), project@in.live (Pixel Garden Drawing crop sprites.), cafe@in.live (Grindhouse 1.1 mi · 22 min walk), ask@in.live (Ask to join), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), postup-ask+share@in.live (Share), inbox@in.live (Inbox), projects@in.live (Projects), cafe-gfail@in.live (Grindhouse 1.1 mi · 22 min walk (Google card fails))
   - enterable flows: ask-join step 1 (if Interested, but the host screens people)
5. **activity@in.live** · user: Back to the list · action: taps Back · edge: back
   - Activity again. [drawn] [M1031-draft]
   - next site states: **inbox@in.live** (Chats), postup@in.live (Maya posted up at Bean Theory), live@in.live (D Dev asked to join your postup 2), chat@in.live (M Maya: Hey! Here till 4 — come sa), postup-ask@in.live (T Tess said yes to your request Ye), profile@in.live (A Ari followed you Mon), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), projects@in.live (Projects)
   - enterable flows: ask-join step 4 (if Gets the yes), host-approve step 1 (if Hosting; someone wants in), following step 4 (if Hears that someone posted up)
6. **inbox@in.live** · user: Any replies? · action: taps Chats · edge: tap: Chats
   - Chats list. [drawn] [M1031-draft]
   - next site states: chat@in.live (Maya's postup · Bean Theory), **postup-ended@in.live** (Tess's postup · Grindhouse), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), activity@in.live (Activity 2), projects@in.live (Projects)
   - enterable flows: registered-visit--joined-chat step 2 (if Wants to check messages)
7. **postup-ended@in.live** · user: That one's over · action: taps Tess's ended postup · edge: tap: T Tess's postup Ended · Tue Tue
   - Ended postup: see what's nearby, follow. [drawn] [M1031-draft]
   - next site states: back (Back), postup-ended+more@in.live (More), profile@in.live (M Maya Bean Theory), quiet-feed@in.live (See what's nearby), home@in.live.live (Go to Home), post@in.live (Post up), me@in.live (S), **inbox@in.live** (Inbox), projects@in.live (Projects)
   - enterable flows: none
8. **inbox@in.live** · user: Back to chats · action: taps Back · edge: back
   - Chats list. [drawn] [M1031-draft]
   - next site states: **chat@in.live** (Maya's postup · Bean Theory), postup-ended@in.live (Tess's postup · Grindhouse), home@in.live.live (Home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), activity@in.live (Activity 2), projects@in.live (Projects)
   - enterable flows: registered-visit--joined-chat step 2 (if Wants to check messages)
9. **chat@in.live** · user: Reads the replies · action: opens Maya's postup chat · edge: tap: M Maya's postup Maya: Grabbing ano
   - Group chat with the latest replies. [drawn] [M1031-draft]
   - next site states: back (Back), chat+more@in.live (More), postup@in.live (M J S Bean Theory · till 4pm · 3 p), chat+msg@in.live (Message options), home@in.live.live (home), quiet-feed@in.live (Nearby), post@in.live (Post up), me@in.live (S), inbox@in.live (Inbox), projects@in.live (Projects)
   - enterable flows: registered-visit--joined-chat step 3 (if Wants to sort out details in chat)

### Connected flows [M1025]
- `registered-visit--joined-chat`: branch out at step 2→2, step 6→2, step 9→3; merge in at step 2 (from its step 2), step 6 (from its step 2), step 8 (from its step 2)
- `ask-join`: branch out at step 3→4, step 4→1, step 5→4; merge in at step 3 (from its step 4), step 5 (from its step 4)
- `following`: branch out at step 3→4, step 5→4; merge in at step 3 (from its step 4), step 5 (from its step 4)
- `host-approve`: branch out at step 3→1, step 5→1; merge in at —
- `registered-visit`: branch out at step 1→1; merge in at —
- `registered-visit--already-posted`: branch out at step 1→1; merge in at —
- `registered-visit--cancelled`: branch out at step 1→1; merge in at —
- `registered-visit--ended`: branch out at step 1→1; merge in at —
- `registered-visit--post`: branch out at step 1→1; merge in at —
- `registered-visit--report`: branch out at step 1→1; merge in at —
- `registered-visit--too-far`: branch out at step 1→1; merge in at —
- `registered-visit--full`: branch out at step 1→1; merge in at —
- `registered-visit--follow-project`: branch out at step 1→1; merge in at —
- `desktop-browse`: branch out at step 1→1; merge in at —

### Screens
1. `#home` · auth=in live=live mode=live — Home in Live mode; Inbox tab shows an unread dot. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&mode=live&ph=projects#home)
2. `#inbox` · auth=in live=live — Chats: group chats, newest first, including an ended postup. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#inbox)
3. `#activity` · auth=in live=live — Activity: joins, requests, approvals, follows, messages. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#activity)
4. `#postup-ask` · auth=in live=live — Tess's postup. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#postup-ask)
5. `#activity` · auth=in live=live — Activity again. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#activity)
6. `#inbox` · auth=in live=live — Chats list. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#inbox)
7. `#postup-ended` · auth=in live=live — Ended postup: see what's nearby, follow. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#postup-ended)
8. `#inbox` · auth=in live=live — Chats list. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#inbox)
9. `#chat` · auth=in live=live — Group chat with the latest replies. [drawn] [M1031-draft] (/mockups/?style=fresh&device=phone&auth=in&live=live&ph=projects#chat)

### Branches and edge cases
- Nothing happened while away: Activity and Chats need a positive empty state, never "quiet". [F035] [M1031-draft]

### Success criteria
- From Home, the user reaches replies, an approval and an ended postup through the Inbox. [M1031-draft]

### Needs Martin's decision
- No "since you were away" summary exists; catching up means opening Inbox, then each item. [M1031-draft]
- No unread or new markers per item beyond the Activity count badge; there is no way to tell what is new since last visit. [M1031-draft]
- An approval ("Tess said yes") opens Tess's postup as Ask to join, not a joined/approved state. [M1031-draft]
- Ended postups appear only in Chats ("Tess's postup · Ended"), not as an Activity alert. [M1031-draft]
- Replies show as one Activity row per message linking to the group chat; there is no reply thread view. [M1031-draft]
