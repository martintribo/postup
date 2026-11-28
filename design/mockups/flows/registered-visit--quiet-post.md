# Flow: Registered visit → Nothing recent nearby: is the first (`registered-visit--quiet-post`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--quiet-post.html

## Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

## Starting state
- auth=in · live=none · device=phone · entry URL `/`

## Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

## Steps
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

## Connected flows [M1025]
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

## Screens
1. `#empty-area` · auth=in live=none — Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#empty-area)
2. `#post` · auth=in live=none — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#post)
3. `#posted` · auth=in live=none — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#posted)

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing. M1024 = Martin, Oct 24 2026: track critical flows.
