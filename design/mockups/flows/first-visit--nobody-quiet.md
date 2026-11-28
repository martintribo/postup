# Flow: First visit → Nothing recent nearby: follows a maker (`first-visit--nobody-quiet`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--nobody-quiet.html

## Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

## Starting state
- auth=out · live=none · device=phone · entry URL `/`

## Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

## Steps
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

## Connected flows [M1025]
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

## Screens
1. `#empty-area` · auth=out live=none — Nobody's posted up near Echo Park yet: what people are building around LA, then cafes to be the first. No map. [M1050] [F044] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#empty-area)
2. `#project` · auth=out live=none — The project page: maker, updates, where they post up. [M1050] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#project)
3. `#profile` · auth=out live=none — Maya's profile with Follow. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#profile)
4. `#profile` + sheet `signin` · auth=out live=none — Follow 🔒 opens the sign-in sheet. [FS] [M1025] (/mockups/?style=fresh&device=phone&auth=out&live=none&ov=signin&ph=projects#profile)
5. `#profile` · auth=in live=none — Signed in and following Maya. [FS] [M1042] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing. M1024 = Martin, Oct 24 2026: track critical flows.
