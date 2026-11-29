# Post up

Post up lets a signed-in person say they are working at a nearby cafe. The screen then says they are posted up, and managing it shows the live postup.

## Sub-features

- `post-now` fills the nearest cafe and posts an activity.
- `post-far` refuses a cafe miles away and offers a nearby pick.
- `post-already` shows the live postup instead of opening a second one.

## How to get to it (user POV)

- Choose `Post up` in the phone tab bar or the desktop rail.
- Open `/post` while signed in.

## Driving it with drive.mjs

Preconditions:

- Doctor prints `doctor ok`.
- `--run` is a fresh person, not Maya.
- Viewport is `phone`, then repeat with `--viewport desktop`.

- **Sign in.** Run `node scripts/verify/drive.mjs sign-in --run RUN --id verify-host --name "Post Host" --viewport phone`. The page leaves `/auth/mock` and lands on `/`.
- **Open the form.** Run `node scripts/verify/drive.mjs goto --run RUN --path /post`. `data-testid=post-form` is visible.
- **Nearest cafe.** Run `node scripts/verify/drive.mjs wait --run RUN --testid where-field`. The field contains `Bean Theory`, or it contains `Pick a cafe`.
- **Pick Bean Theory when it is empty.** Run `node scripts/verify/drive.mjs click --run RUN --testid where-field`, then `node scripts/verify/drive.mjs click --run RUN --role button --name "Bean Theory"`. The sheet closes and the field reads Bean Theory.
- **Activity.** Run `node scripts/verify/drive.mjs fill --run RUN --selector "input[name=activity]" --value "Sketching the walkthrough"`.
- **Post.** Run `node scripts/verify/drive.mjs click --run RUN --testid post-submit`. `data-testid=posted` is visible and the heading reads `You're posted up`.
- **Manage.** Run `node scripts/verify/drive.mjs click --run RUN --testid manage`. `data-testid=you-are-live` is visible.
- **Confirm the row.** Run `node scripts/verify/drive.mjs api --run RUN --path /api/home --name post-up.json`. Status 200. `myLive.activity` is `Sketching the walkthrough`.
- **Too far.** Sign in as a second `--run` with `--geo 34.05,-118.25`, open `/post`, choose Bean Theory, submit activity `Too far away`. `data-testid=post-far` is visible and the heading reads `You're too far away`.
- **Already posted.** On the first `--run`, open `/post` again and submit a different activity. `data-testid=post-already` is visible and the heading reads `You're already posted up`.
- **Proof.** Run `node scripts/verify/drive.mjs snapshot --run RUN --name post-up.aria.txt` and `node scripts/verify/drive.mjs screenshot --run RUN --name post-up.png` on the posted-up screen. Both show PostUp and `You're posted up` or `You're live`.

## Gotchas

- The where field often arrives already set to Bean Theory. Open the sheet only when it says `Pick a cafe`.
- A second live postup for the same person is refused. That is `post-already`, not a failed submit.
- Home waits for a granted location before it mounts the map. This journey's proof is the posted screen and `myLive`, not the pin. The pin is in `see-live.md`.
- End the postup from the live screen (`confirm-end`) before cleanup if the next journey needs a quiet hub. Cleanup restores Maya. It does not end the post this run created.
