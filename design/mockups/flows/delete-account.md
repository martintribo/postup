# Flow: Delete account (`delete-account`)
Priority: **All phases** · Status: Draft, inferred from the notes; confirm with Martin [M1024]
Player: /mockups/flows/delete-account.html

## Persona
- Signed-in user leaving.

## Starting state
- auth=in · live=none · device=phone · entry URL `/me`

## Goal
- Remove profile, postups and projects. [M1024]

## Steps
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

## Connected flows [M1025]
- `settings-notify`: branch out at step 2→1; merge in at —
- `first-visit--nobody-project`: branch out at step 4→1; merge in at —
- `first-visit--nobody-recent`: branch out at step 4→1; merge in at —
- `first-visit--post-final`: branch out at step 4→1; merge in at —

## Screens
1. `#me` · auth=in live=none — My profile → Settings. [FS] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#me)
2. `#settings` · auth=in live=none — Account section. [FS] [F065] (/mockups/?style=fresh&device=phone&auth=in&live=none&ph=projects#settings)
3. `#settings` + sheet `delacct` · auth=in live=none — Confirm; can't be undone. [FS] [drawn] (/mockups/?style=fresh&device=phone&auth=in&live=none&ov=delacct&ph=projects#settings)
4. `#home` · auth=out live=none mode=building — Signed out at Home. [M1024] (/mockups/?style=fresh&device=phone&auth=out&live=none&mode=building&ph=projects#home)

## Branches and edge cases
- Deleting while live: postup ends and joiners are alerted? [unsourced]

## Success criteria
- All their content gone. [FS]

## Needs Martin's decision
- What happens to a live postup and chats on delete. [unsourced]

Tags: F### = fact (Martin's words or an agreed answer), FS = final-screens.md, TK§n = mockup takeaways section, R# = requirements ledger item (⚠ = ledger marks it unsourced), drawn = shown in the mockup, unsourced = confirm with Martin. "Overrides" beat the drawing. M1024 = Martin, Oct 24 2026: track critical flows.
