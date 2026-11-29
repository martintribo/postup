# Chat

People in a postup share a group chat. A person who did not join cannot read it. The host sees the new message from Inbox.

## Sub-features

- `chat-send` lets a member send a message that the other member sees.
- `chat-inbox` shows the host an unread count and the same message.
- `chat-stranger` refuses a non-member with 403.

## How to get to it (user POV)

- From a joined postup, choose `Group chat`.
- From Inbox, open the conversation row.
- The address is `/postups/<id>/chat`.

## Driving it with drive.mjs

Preconditions:

- Doctor prints `doctor ok`. `PUBLIC_FF_CHAT` is on (unset means on in the app). Doctor does not print the flag. If the chat control is missing, record that instead of skipping quietly.
- The host has a live open postup from `post-up.md`. The joiner has joined it through `join.md`.
- A third `--run` is the stranger.

- **Open chat.** On the joiner `--run`, from the joined postup, run `node scripts/verify/drive.mjs click --run JOIN --testid open-chat`. `data-testid=chat` is visible, and the page says only people in this postup can see the chat.
- **Send.** Run `node scripts/verify/drive.mjs fill --run JOIN --selector "input[name=body]" --value "Hi! By the window"`, then `node scripts/verify/drive.mjs click --run JOIN --role button --name "Send" --exact`. The message text is visible in the thread.
- **Host inbox.** On the host `--run`, run `node scripts/verify/drive.mjs goto --run HOST --path /inbox`. `data-testid=chat-unread` reads `1`. Run `node scripts/verify/drive.mjs click --run HOST --testid inbox-row`. The same message is visible.
- **Reply.** Fill `input[name=body]` with `On my way over` and choose `Send`. Reload the joiner's chat. The reply is visible.
- **Confirm the messages.** Run `node scripts/verify/drive.mjs api --run HOST --path /api/postups/ID/messages --name chat.json`. Status 200 and the body includes both lines.
- **Stranger.** Sign in a third person and run `node scripts/verify/drive.mjs api --run STRANGER --path /api/postups/ID/messages --name stranger.json`. Status 403. The `.status` file is the proof. Do not expect a thread.
- **Proof.** Snapshot and screenshot the host's open thread. Both show `Hi! By the window` and `On my way over`.

## Gotchas

- The reply arrives by polling, about every few seconds. Wait for the text. Do not treat one empty reload as a lost message until the wait times out.
- `Send` is the button's accessible name. The icon has no separate test id.
- Ending the postup makes the composer `data-testid=chat-readonly` and a further send returns 409. That is a later state, not this journey's pass.
- A stranger must use their own `--run`. Reusing the joiner profile proves nothing about the refusal.
