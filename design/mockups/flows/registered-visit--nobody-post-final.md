# Flow: Registered visit → Is the first today (`registered-visit--nobody-post-final`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--nobody-post-final.html

## Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

## Starting state
- auth=in · live=none · device=phone · entry URL `/`

## Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

## Steps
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

## Connected flows [M1025]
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

## Screens
1. `#home` · auth=in live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=building&ph=projects#home)
2. `#post` · auth=in live=none — Post up with the nearest cafe prefilled. [FS] [F062] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#post)
3. `#posted` · auth=in live=none — Posted; link to copy. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#posted)

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing. M1024 = Martin, Oct 24 2026: track critical flows.
