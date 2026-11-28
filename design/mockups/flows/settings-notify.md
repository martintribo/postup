# Flow: Notification settings and sign out (`settings-notify`)
Priority: **All phases** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/settings-notify.html

## Persona
- Signed-in user.

## Starting state
- auth=in · live=none · device=phone · entry URL `/settings`

## Goal
- Tune alerts, sign out. [M1024]

## Steps
1. **settings@in.none** · user: Tuning alerts · action: opens Settings · edge: entry
   - Toggles; Sign out. [FS] [F065]
   - next site states: back (Back), home@out.none.live (Sign out), settings+delacct@in.none (Delete account), home@in.none.live (home), quiet-feed@in.none (Nearby), post@in.none (Post up), me@in.none (S), inbox@in.none (Inbox), **home@out.none.building** (Sign out), home@in.none.building (home), projects@in.none (Projects)
   - enterable flows: delete-account step 2 (if Looking for the delete option)
2. **home@out.none.building** · user: Done for now · action: taps Sign out · edge: tap: Sign out
   - Signed out. [M1024]
   - next site states: profile@out.none (Maya posted up at Bean Theory), quiet-feed@out.none (See all on Nearby), post@out.none (Post up), me@out.none (S), inbox@out.none (Inbox), home@out.none.live (Live), projects@out.none (See all projects), project@out.none (Corneria II playable Star Fox 64 mod · Maya · Yesterday), empty-area@out.none (no recent postups nearby)
   - enterable flows: first-visit--nobody-project step 1 (if Nobody around right now, but people were here this week), first-visit--nobody-recent step 1 (if Nobody around right now, but people were here this week), first-visit--post-final step 1 (if Nobody around right now, but people were here this week)

## Connected flows [M1025]
- `delete-account`: branch out at step 1→2; merge in at step 1 (from its step 2)
- `first-visit--nobody-project`: branch out at step 2→1; merge in at —
- `first-visit--nobody-recent`: branch out at step 2→1; merge in at —
- `first-visit--post-final`: branch out at step 2→1; merge in at —

## Screens
1. `#settings` · auth=in live=none — Toggles; Sign out. [FS] [F065] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#settings)
2. `#home` · auth=out live=none mode=building — Signed out. [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)

## Success criteria
- Toggles actually change alerts. [M1024]

## Needs Martin's decision
- Email alerts at launch? [TK§4]

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing. M1024 = Martin, Oct 24 2026: track critical flows.
