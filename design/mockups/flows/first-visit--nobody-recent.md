# Flow: First visit → Looks at this week's postups (`first-visit--nobody-recent`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/first-visit--nobody-recent.html

## Persona
- First-time visitor, signed out. Arrives at / (someone live nearby or not) or from a link a friend sent.

## Starting state
- auth=out · live=none · device=phone · entry URL `/`

## Goal
- Understand PostUp from the first screen, whatever the area looks like, then join someone, post up, or leave. [M1024] [M1032] [M1041]

## Steps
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

## Connected flows [M1025]
- `first-visit--nobody-project`: branch out at step 1→1, step 2→4, step 3→1; merge in at step 2 (from its step 4)
- `first-visit--post-final`: branch out at step 1→1, step 3→1; merge in at —
- `first-visit--nobody`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `first-visit--nobody-quiet`: branch out at step 2→3; merge in at step 2 (from its step 3)

## Screens
1. `#home` · auth=out live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)
2. `#profile` · auth=out live=none — Maya's profile: regular cafes, past postups. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=out&live=none&ph=projects#profile)
3. `#home` · auth=out live=none mode=building — Home again: Lately around here, then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing. M1024 = Martin, Oct 24 2026: track critical flows.
