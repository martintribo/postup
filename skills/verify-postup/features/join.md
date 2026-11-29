# Join

Join lets a second person sit in on someone's live postup. An open postup joins immediately. An ask-to-join postup hides the cafe until the host approves.

## Sub-features

- `join-open` joins immediately and shows `You're joining`.
- `join-ask` hides the cafe, requires a reason, and reveals the cafe after approval.
- `join-full` shows a full state once capacity is taken.

## How to get to it (user POV)

- From Home, open a person's live row.
- On the postup, choose `Join` or `Ask to join`.
- The host approves from the live postup, in the requests list.

## Driving it with drive.mjs

Preconditions:

- Doctor prints `doctor ok`.
- The host `--run` has just posted up through `post-up.md` and is still live. Do not join Maya's seed post.
- The joiner is a second `--run`.

- **Joiner opens the postup.** Sign in as `Sam Joiner` on `--run JOIN`. From Home `/?mode=live`, run `node scripts/verify/drive.mjs click --run JOIN --role link --name "Post Host"`. The postup page is `data-testid=postup-page`.
- **Open join.** Run `node scripts/verify/drive.mjs click --run JOIN --role button --name "Join" --exact`. `data-testid=joined` reads `You're joining`.
- **Confirm the membership.** Run `node scripts/verify/drive.mjs api --run JOIN --path /api/postups/ID --name join.json`, using the id from the address bar. Status 200, and the joiner is in the postup.
- **Ask path.** On a postup whose join mode is ask, the cafe line reads `a cafe in <neighborhood>` and the cafe name is absent. Run `node scripts/verify/drive.mjs click --run JOIN --role button --name "Ask to join"`. `Send request` stays disabled until `textarea[name=reason]` has text. After `Send request`, `data-testid=requested` reads `Request sent`.
- **Host approves.** On the host `--run`, open the same postup. `data-testid=requests` contains the reason. Run `node scripts/verify/drive.mjs click --run HOST --role button --name "Approve"`. The request row is gone.
- **Cafe revealed.** Reload the joiner. `data-testid=joined` is visible and the cafe name is now inside `data-testid=join-box`.
- **Proof.** Snapshot and screenshot the joiner's `joined` screen. The artifacts show `You're joining` and, after approval on an ask postup, the cafe name.

## Gotchas

- Joining Maya's seed post piles a member onto the shared fixture. Post a fresh postup and join that.
- `Join` must be the exact button name. `Ask to join` is a different control.
- The cafe name on an ask postup is hidden on Home as well as on the postup. Seeing `a cafe in` there is the hiding working, not a missing place.
- Cleanup restores Maya. It does not remove the join this run created. End the host postup when the journey is done.
