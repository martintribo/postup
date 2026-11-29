# PostUp verification map

This directory is the maintained source for verifying PostUp the way a person uses it. Read this index, then the feature file. The helper is `scripts/verify/drive.mjs`, described in `skills/verify-postup/SKILL.md`.

## Baseline preconditions

- The browsing hub stays on `PORT` (15018 on app/foundation) and database `postup`. Drive this map against the test hub: `PORT + 1000` and database `postup_test`. On app/foundation that is `http://127.0.0.1:16018`. Do not point these commands at the browsing hub. Other area worktrees use the same offset on their own `PORT`.
- `node scripts/verify/drive.mjs doctor` prints `doctor ok` before the first command of a journey.
- The seed post is live: Maya Chen, Sketching Corneria II, at Bean Theory (`33.9765,-118.4176`).
- Mock sign-in is on (`/auth/mock` returns 302).
- Each person uses their own `--run`. The profile lives in `.hub/verify/sessions/<run>/`.
- Evidence goes to `.hub/verify/evidence/<run>/` and survives cleanup.

## Driving conventions

- Start from the baseline unless the feature file says otherwise.
- Treat every command as literal. Keep the quoted names and flags.
- Prefer `data-testid` and accessible roles. The helper ignores hidden copies of the navigation.
- Geolocation is granted at Bean Theory unless the command passes `--geo`.
- Phone is 390×844. Desktop is 1280×800. Run the journey once per viewport when the file says both.
- Restore the seed with `cleanup` after a mutation. Do not delete the evidence directory.

## Proof and skip reporting

- Capture the action and the state it produced.
- UI proof is an ARIA snapshot plus a screenshot that shows the PostUp chrome.
- API proof is the response body and the `.status` file beside it.
- A mutation also needs a second read of the same row, from the screen or from `GET`.
- Record the feature file and the `--run` id next to the artifacts.
- An unreachable path is reported with the command that failed and the unmet precondition. Do not mark it verified through a different path.

## Feature entry contract

Each feature file has an H1, one paragraph, then exactly these H2 sections, in order:

1. `Sub-features`
2. `How to get to it (user POV)`
3. `Driving it with drive.mjs`
4. `Gotchas`

## Features

- [Post up](./post-up.md) covers posting at the nearest cafe, the too-far refusal, and the already-live refusal.
- [See live on home and map](./see-live.md) covers another person's live row, the map pin, and the host's own live bar.
- [Join](./join.md) covers an open join and an ask-to-join that hides the cafe until approval.
- [Project update](./project-update.md) covers a one-line pitch showing on the project and in the updates list.
- [Chat](./chat.md) covers a member sending a message, and a stranger being refused.
