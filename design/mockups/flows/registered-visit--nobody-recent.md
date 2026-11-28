# Flow: Registered visit → Looks at this week's postups (`registered-visit--nobody-recent`)
Priority: **Phase 2: Projects** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/registered-visit--nobody-recent.html

## Persona
- Signed-in user. Arrives at / (someone live nearby or not), from a link a friend sent, or back while hosting or joined.

## Starting state
- auth=in · live=none · device=phone · entry URL `/`

## Goal
- Get to a postup, post up, or follow or post a project, from whichever way they arrive. [M1044]

## Steps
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

## Connected flows [M1025]
- `registered-visit--builds-project`: branch out at step 1→1, step 3→1; merge in at —
- `registered-visit--nobody-post-final`: branch out at step 1→1, step 3→1; merge in at —
- `registered-visit--nobody`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `registered-visit--nobody-quiet`: branch out at step 2→3; merge in at step 2 (from its step 3)
- `following`: branch out at step 2→1; merge in at —

## Screens
1. `#home` · auth=in live=none mode=building — Home in Building mode: Lately around here (this week's postups near you), then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=building&ph=projects#home)
2. `#profile` · auth=in live=none — Maya's profile: regular cafes, past postups. [FS] [M1032] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#profile)
3. `#home` · auth=in live=none mode=building — Home again: Lately around here, then What people are building. [M1050] (/mockups/?style=fresh&device=phone&auth=in&live=none&mode=building&ph=projects#home)

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing. M1024 = Martin, Oct 24 2026: track critical flows.
