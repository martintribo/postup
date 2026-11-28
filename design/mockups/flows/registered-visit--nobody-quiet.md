# Flow: Registered visit → Nothing recent nearby: follows a maker (`registered-visit--nobody-quiet`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--nobody-quiet.html

## Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

## Starting state
- auth=in · live=none · device=phone · entry URL `/`

## Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

## Steps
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

## Connected flows [M1025]
- `registered-visit--nobody`: branch out at step 1→2, step 3→3, step 4→3; merge in at step 1 (from its step 2), step 3 (from its step 3), step 4 (from its step 3)
- `following`: branch out at step 2→2, step 3→1, step 4→1; merge in at step 2 (from its step 2)
- `registered-visit--nobody-recent`: branch out at step 3→2, step 4→2; merge in at step 3 (from its step 2), step 4 (from its step 2)
- `registered-visit--builds-project`: branch out at step 2→4; merge in at step 2 (from its step 4)
- `registered-visit--quiet-post`: branch out at step 1→1; merge in at —

## Screens
1. `#empty-area` · auth=in live=none — Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#empty-area)
2. `#project` · auth=in live=none — The project page: maker, updates, where they post up. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#project)
3. `#profile` · auth=in live=none — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)
4. `#profile` · auth=in live=none — Following Maya. [FS] [M1044] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing. M1024 = Martin, Oct 24 2026: track critical flows.
