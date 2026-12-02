# Step 53 — The avatar chooser (debt 95; debt 130 checked)

**§14 row 53** (unit 4 of the run 50–53, from the owner's brief): *"Migration 008 and a "set
avatar" question on both transports; the right card becomes the chooser, its other regions reserved
tabs; the chosen avatar in the profile ring and both top bars."*

**Branch:** `dev`, committed as "Step 53: the avatar chooser". **Not pushed; `main` untouched.** No
money behaviour changed: an avatar is a picture number, and nothing reads it but the screens.

**Measured on:** Windows 11, Node 22.17.1; the installed Chrome, headless, over the DevTools
protocol, at device scale 2. Scratch `postgres:17` on :55450 (database `rfs`, with data; and an empty
`rfs_empty53`), platform :5051, slot service :5052, Vite :5574; Compose `-p rfs53` from a fresh
clone.

---

## 1 · THE PLATFORM

- **Migration 008** (`008_avatars.sql`): `players.avatar smallint`, NULL = the default picture, and
  ONE CHECK, `players_avatar_range`: NULL or 1 to 8. Additive, like 005–007. A new guest starts
  NULL; a retired player keeps theirs (retiring touches only `status` and `deleted_at`).
- **Storage:** `Player.avatar` and `players.setAvatar` (Postgres and in-memory), `rename`'s twin.
- **`player/avatar.ts`** (new): `updateAvatar` behind `POST /player/avatar` · frame `player.avatar`
  (the session's player takes 1..8; anything else a 400, nothing stored) and `readProfile` behind
  `GET /player` · frame `player` (the player as stored now: name, number, avatar).
- **`session.open` carries `avatar`.**
- **Contract:** `AVATAR_COUNT = 8`, `isAvatar`, `PlayerAvatarRequest/Response`, `PlayerProfileResponse`.

## 2 · THE CLIENT

- **The seam:** `LobbySource.setPlayerAvatar` and `readPlayer`, on both transports, like step 31's
  rename.
- **One number, three pictures:** the server's avatar lives in `TopBarModel.avatar`. Both top bars
  draw `topbar.avatar.0N` (56) from it in the ring, and the profile draws `profile.avatar.0N` (136).
  `null` draws the default. `ui/avatarArt.ts` turns the number into the id, so the spelling is
  written once.
- **The right card's TABS** (`core/layout.ts`'s `tabArea`, `tabs`):
  - `avatar` is shown: "CHOOSE AVATAR" (live, RFS Display), then eight choices in rows of 3, 3, 2,
    centred. Each choice is `profile.avatar.0N.thumb` (64) under `ui.avatar.choice` (80), whose hole
    is clear, with normal / hover / selected states (`ui/AvatarChooser.ts`).
  - `stats`, `achievements`, `settings` and `history` are RESERVED tabs: built, empty and hidden,
    each with one `content` region.
  - The audit closes each tab's regions inside its tab (one group per tab, because the tabs share
    the area).
- **Pressing a choice saves it at once.** The message line shows SAVING…, then AVATAR SAVED or NOT
  SAVED (the name's copy). The selection and every picture follow only the SERVER's answer.
- **Every profile open re-reads the player** (`readPlayer`), so a choice made in another tab shows
  there. Its answer is not applied over an edit or save this tab made meanwhile.

## 3 · DEBT 130 — CHECKED, ALREADY CLOSED

Debt 130 asked whether the profile should show the player number. **Step 47 closed it:** USER ID
draws the number as plain digits (`19` in this step's screenshots). There is nothing more to do.

## 4 · THE PROOFS

```
SERVER (HTTP and socket): avatar 0, 9, "x", 2.5, null, -1 → 400 "avatar must be a whole number from 1 to 8"
  · 3 → 200 {avatar 3} · GET /player → avatar 3 · socket 7 → HTTP GET /player sees 7
DIRECT SQL: avatar = 0 / 9 / -1 → violates check constraint "players_avatar_range" · 'x' → invalid input for smallint
  · FOUND: 2.5 → UPDATE 1, stored as 2 (Postgres ROUNDS into a smallint; the CHECK sees 2). The column still
    holds only 1..8; refusing a fraction is the platform's (a 400, above). The migration's comment says so.
MIGRATION 008, on data: "17 existing player(s), every one with no avatar chosen" · on an empty database:
  001 … 008 applied, a new guest is number 1 with avatar null · in Compose: 0 players, 008 applied
BROWSER (real clicks): a new guest → NULL in the row, the default everywhere
  chose 1 … 8 → each time model = ring = chooser's selected = DOM bar = the row (e.g. 5: profile.avatar.05,
    topbar.avatar.05, row 5)
  after a RELOAD → 3, everywhere · after a PLATFORM RESTART → 5 in the game's Pixi bar and the profile
  TAB B (game) open; TAB A chooses 6 → B still shows 3 → B opens its profile → 6, and its Pixi bar too
  NOT SAVED: ?transport=http, the platform stopped, choice 8 pressed → "NOT SAVED · TRY AGAIN", 5 stays selected
COMPOSE (-p rfs53, fresh clone): avatar 9 → 400 · 6 stored · after a platform restart: 6 · after a database
  AND platform restart: 6 · direct SQL 0 / 9 refused by the CHECK, 'x' by the type · down -v --rmi local
RETIRED: player 20 chose 4, deleted the account → the row: deleted, avatar 4 · the browser's new guest 21: null
AUDIT: choice 3 moved to x 200 → load throws "'choice 3' … leaves … 272 x 372" · a reserved tab 380 tall → throws
build, lint, test, math:validate, chars, golden (unchanged) · no w/mixed · no secret
```

**A BUG FOUND BY THE SCREENSHOTS, FIXED HERE.** The kit gives the default top-bar avatar a CENTRE
anchor but kit 2's eight a CORNER anchor. The first swap kept the frame's anchor, so a chosen
avatar's corner sat on the ring's centre, half a picture off, in both bars. Both views now centre
every avatar on `topBar.avatar`. Measured in the lobby: ring centre (104, 33), avatar centre
(104, 33).

**Screenshots sent to the owner**, beside `mock.profile.avatar-chooser.over-game.png`:
- the chooser over the game and over the lobby;
- a new guest with the default;
- hover;
- NOT SAVED;
- both top bars agreeing;
- the panel after a platform restart.

**One visible difference: the chooser's title is larger than the mock's.** It is set at 22 px; the
mock looks nearer 16 px. One number: `profilePanel.chooserType.title`.

## DECIDED WITHOUT THE OWNER

- **A profile READ (`GET /player` · `player`) was added beside "set avatar".** The brief asked that "a
  second tab sees the change on its next profile open", and nothing a tab already asks carries
  another tab's change. So this is a tenth question, asked on every open. It also refreshes the name
  (a rename in another tab shows too). It is not applied over this tab's own edit or save in flight.
- **The selection follows the server's answer**, not the press (the name's rule).
- **No tab strip is drawn:** one tab can be shown, and a strip is art nobody has drawn. The four
  reserved tabs are hidden elements (debt 135).
- **Pressing the avatar you already have sends nothing.**
- **The message copy:** SAVING…, AVATAR SAVED, and the name's NOT SAVED lines.
- **An avatar is always centred on the ring's point**, whatever the frame's anchor.
- **The chooser's geometry, measured from the mock:** choices x 6 / 96 / 186 (6 / 51 / 141 in the
  third row) and y 48 / 143 / 238 in the tab; title 36 px tall.

## DEBTS

**Closed:** 95 (one avatar, no chooser). **130:** already closed at step 47 (checked above).
**Opened: 135** — the right card's four reserved tabs cannot be reached: there is no tab strip,
because it needs art; when a second tab gets content, a strip (and its art) comes with it.

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `services/platform/src/storage/migrations/008_avatars.sql` | **Migration 008**: `players.avatar` and its CHECK. The database's copy of the rule. |
| `services/platform/src/player/avatar.ts` | **The avatar's decider and the profile read**, `name.ts`'s shape: plain request in, `{status, body}` out, for both transports. |
| `client/src/ui/AvatarChooser.ts` | **The chooser**: the title and eight choices with normal / hover / selected. Its own file because a choice is not a kit button (no label, and "selected" is the server's). |
| `client/src/ui/avatarArt.ts` | **Number → manifest id** for the three sizes, and null → the default. Written once for three views. |
| `docs/steps/53-avatar-chooser.md` | This document. |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/contracts/src/index.ts` | `AVATAR_COUNT`, `isAvatar`, the avatar and profile shapes, `SessionOpenResponse.avatar`, two socket frames | the two sides disagreeing on the rule |
| `services/platform/src/storage/Repository.ts`, `PostgresRepository.ts`, `InMemoryRepository.ts` | `Player.avatar`; `setAvatar` | nowhere to keep the choice |
| `services/platform/src/answers.ts`, `index.ts`, `socket.ts` | the two answers; their route and frame; `session.open` carries the avatar | — |
| `client/src/core/LobbySource.ts`, `net/HttpLobbySource.ts`, `net/SocketLobbySource.ts` | `setPlayerAvatar`, `readPlayer` | — |
| `client/src/ui/topbar/TopBarModel.ts` | `avatar` (the server's; an invalid one keeps the default and warns once) | three views each keeping its own copy |
| `client/src/ui/topbar/TopBarDomView.ts`, `TopBarPixiView.ts` | draw the model's avatar, centred on the ring | the default forever |
| `client/src/ui/ProfilePanel.ts` | the large avatar from the model; the right card's tabs; the chooser; the read on open | — |
| `client/src/ui/profileRegions.ts` | the tab area, the chooser's regions and the reserved tabs (28 regions); the art sizes of the choices | the audit checking regions that no longer exist |
| `client/src/core/layout.ts` | `tabArea`, `tabs`, `choiceThumb`, `chooserType`, `RESERVED_TABS`; one group per tab; `reserved` removed | coordinates outside `layout.ts` |
| `client/src/main.ts` | the session's avatar into the model; the two seam calls into the panel | — |
| `ARCHITECTURE.md` · `docs/decisions.md` | the seam, the contracts, the schema note, row 53 · step 53's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root, `pnpm -r build` first. Nothing else on :4000, :4100, :5173.

```powershell
pnpm slot
```
```powershell
pnpm platform
```
```powershell
pnpm dev
```

| try this | what should happen |
|---|---|
| open the profile, press each avatar | AVATAR SAVED; the large ring, the selected ring and the top bar change together |
| reload; restart `pnpm platform` and reload | the same avatar everywhere |
| open the lobby in a second tab; choose another avatar in the first; open the profile in the second | the second shows the new one (and its top bar too) |
| **break it:** `curl.exe -X POST -H "content-type: application/json" -H "x-session-id: <your session>" -d '{\"schemaVersion\":1,\"avatar\":9}' http://localhost:4000/player/avatar` | 400 "avatar must be a whole number from 1 to 8; got 9"; nothing changes |
| **break it:** in psql, `UPDATE players SET avatar = 9 WHERE number = 1;` | `violates check constraint "players_avatar_range"`. Then try `2.5`: it is stored as 2 (Postgres rounds; the platform is what refuses fractions) |
| **break it:** stop `pnpm platform` with `?transport=http` open, press an avatar | NOT SAVED · TRY AGAIN; the old avatar stays selected |
| **break it:** in `client\src\core\layout.ts` change `AVATAR_CHOICE(186, 48)` to `AVATAR_CHOICE(200, 48)` | the page fails at load: "'choice 3' … leaves the body {…272…372}". Undo it |
| **break it:** delete your account after choosing an avatar, then look at the row | `status` deleted, the avatar still there; the new guest has the default |
