# Project update

A project owner posts a one-line pitch. It shows on the project page and in the Updates list. The pitch is what a person reads in a list.

## Sub-features

- `update-post` saves a pitch of at most 60 characters.
- `update-on-project` shows that pitch on the project page, including when there is no title.
- `update-in-list` shows the pitch on Projects, Updates tab.

## How to get to it (user POV)

- Open Projects, create a project, then choose `Update` or `Post update` on the project.
- Open `/projects/<id>/update` as the owner.

## Driving it with drive.mjs

Preconditions:

- Doctor prints `doctor ok`.
- `--run` is a fresh person. Mock sign-in does not become Sam, so the seeded Corneria II project is not this person's to update.
- Viewport `phone`, then `desktop` if the control is in a different bar.

- **Sign in and create.** Run `node scripts/verify/drive.mjs sign-in --run RUN --id verify-builder --name "Ada Builder" --viewport phone`. Open `/projects/new`. Fill the `Name` field with a unique name and `One line` with `A tiny test project`. Run `node scripts/verify/drive.mjs click --run RUN --testid create-project`. `data-testid=project-page` shows that name.
- **Open the update form.** Run `node scripts/verify/drive.mjs click --run RUN --testid update`. `data-testid=project-update` is visible. There can be two Update controls in the DOM. The helper clicks the visible one.
- **Pitch.** Run `node scripts/verify/drive.mjs fill --run RUN --testid pitch --value "Page 12 is playable"`. Leave the title empty. Notes can stay empty.
- **Post.** Run `node scripts/verify/drive.mjs click --run RUN --testid post-update`. The project page returns and the pitch is visible.
- **List.** Run `node scripts/verify/drive.mjs goto --run RUN --path /projects`. `data-testid=projects-updates` contains `Page 12 is playable`.
- **Confirm the row.** Run `node scripts/verify/drive.mjs api --run RUN --path /api/projects/ID --name project.json` with the id from the project address. Status 200 and the body includes the pitch.
- **Proof.** Snapshot and screenshot the project page after the redirect. Both show the project name and `Page 12 is playable`.

## Gotchas

- A pitch longer than 60 characters is refused by the field (`maxlength=60`). Assert the text on the project page after the redirect, not the draft input.
- Someone who does not own the project sees `Only the owner can post an update` and the post fails. Create the project as this `--run` first.
- `Visible Seed Project` and `HIDDEN-E2E-PROJECT` belong to the seed user Sam. Do not post an update onto them from a mock sign-in.
- The Updates tab lists projects that have an update. A brand-new project is absent from that list until this pitch exists.
