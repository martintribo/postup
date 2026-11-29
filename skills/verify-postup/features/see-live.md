# See live on home and map

Home shows who is working nearby. The live list names each person, and the map draws a pin at their cafe. The signed-in person's own postup is a separate row, `You're live`.

## Sub-features

- `see-other` shows a seeded live person in the list and on the map.
- `see-own` shows the signed-in person's own live postup in `live-bar` and in the pins.
- `see-api` returns the same people from `GET /api/home`.

## How to get to it (user POV)

- Open Home.
- Choose the `Live` tab. The address is `/?mode=live`.
- On a phone, the map sits above the `Live now` sheet. On a desktop, the same sheet is beside the map.

## Driving it with drive.mjs

Preconditions:

- Doctor prints `doctor ok`, including the live seed post.
- `--run` is someone other than Maya, so her row is not the viewer's own bar.
- Viewport is `phone`. Repeat with `--viewport desktop` for a layout check. The phone run is the one that must produce evidence.

- **Sign in.** Run `node scripts/verify/drive.mjs sign-in --run RUN --id verify-reader --name "Vera Reader" --viewport phone`. The page lands on `/`.
- **Open the live map.** Run `node scripts/verify/drive.mjs goto --run RUN --path "/?mode=live"`.
- **Wait for the shell.** Run `node scripts/verify/drive.mjs wait --run RUN --testid home` and `node scripts/verify/drive.mjs wait --run RUN --testid live-now`.
- **See Maya.** Run `node scripts/verify/drive.mjs wait --run RUN --role link --name "Maya Chen"`. The link text includes Maya Chen and Bean Theory.
- **See the pin.** Run `node scripts/verify/drive.mjs wait --run RUN --selector ".pu-live-pin"`. The map has mounted. A pin is visible.
- **Read the API.** Run `node scripts/verify/drive.mjs api --run RUN --path /api/home --name home.json`. Status 200. The body includes `Sketching Corneria II` and a pin named Maya Chen.
- **Proof.** Run `node scripts/verify/drive.mjs snapshot --run RUN --name home.aria.txt` and `node scripts/verify/drive.mjs screenshot --run RUN --name home.png`. The snapshot names Maya Chen. The screenshot shows the postup mark and the map.
- **Own postup.** After `post-up.md` has left this same person live, open `/?mode=live` again. Run `node scripts/verify/drive.mjs wait --run RUN --testid live-bar`. The bar reads `You're live` and the activity. `home.json` has `myLive` set, and `pins` includes that post. A `.pu-live-pin` is still visible.

## Gotchas

- The map stays unmounted while Home is still resolving a granted location. Wait for `.pu-live-pin`. Do not sleep for a fixed time, and do not treat a missing pin during `locating` as a product failure until the wait times out.
- Ask-to-join postups hide the cafe name. Maya's seed post is an open join at Bean Theory, so the cafe name is visible.
- The host's own row is `live-bar`, not a second copy of their name inside `Live now`. A missing `live-bar` after a real post is the regression `e2e/bugs/own-postup-on-home.test.ts`. Do not drop `see-own` to make a run pass.
- Other live posts can add more pins. The proof that Maya is on the map is her name in `home.json` pins plus a visible `.pu-live-pin`, not which pin is leftmost.
