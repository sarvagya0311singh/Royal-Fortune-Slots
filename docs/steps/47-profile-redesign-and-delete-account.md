# Step 47 — The profile redesign and DELETE ACCOUNT (placeholder art)

**§14 row 47** (added by this step, from the owner's brief): *"Platform UI, not slot UI: the
profile panel and its popups belong to Royal Fortune Slots and open over the lobby and any game. A
SHELL asset kit at exact sizes … generated placeholders, entering through `apply_overrides` like
`replace/` … DELETE ACCOUNT is an eighth `LobbySource` question … the platform RETIRES the player
… refused 409 while a round of theirs is unfinished. START A NEW GAME forgets the key and lands in
the lobby as a new guest."*

**Branch:** `dev`, committed as "Step 47: profile redesign and delete account (placeholder art)",
**not pushed**. Nothing merged into `main`, so the live game is unchanged.
**Measured on:** Windows 11, Node 22.17.1, Docker Desktop. `postgres:17` in a scratch container on
:55447 (`rfs47-pg`); platforms on :4751 and :4755 (Postgres, the same database) and :4754 (in
memory); the slot service on :4752 behind a scratch delay proxy on :4753; Vite on :5274. The
installed Chrome, headless, driven over the DevTools protocol (every press a real
`Input.dispatchMouseEvent`). The generator in `python:3.11-slim` with the pinned Pillow and NumPy.
**A platform on :4000 and a Vite on :5173 were already running; this step did not touch them.**

---

## 1 · WHAT THE OWNER SEES

- **The profile panel** (the avatar ring, top left — in the lobby or in a game): a purple title
  band with **PROFILE** and a close **X**; a left card with the avatar in a large ring and three
  fields — **USERNAME** (editable, as before), **USER ID** (the player number, step 46) and
  **LEVEL**; an empty right card; and a red **DELETE ACCOUNT** button with a trash icon.
- **DELETE ACCOUNT** opens a popup over the panel: a warning icon, *"Are you sure? This cannot be
  undone."*, **NO** and **YES**.
- **NO** closes it. Nothing changes.
- **YES** asks the platform. If one of your spins is still landing (in this tab or another), the
  popup says *"A spin is still landing. Nothing was deleted. Try again."* Otherwise the same plate
  shows a tick, **YOUR ACCOUNT HAS BEEN DELETED** and **START A NEW GAME**.
- **START A NEW GAME** takes you to the lobby as a brand-new guest: a new, higher number, level 1,
  50,000,000 coins.
- **Every picture is a generated placeholder**, at the exact size the final art will be. The next
  step drops the final art into `tools/assetgen/replace/` and changes no code.

## 2 · THE ASSET KIT (shell pack, placeholders)

The brief's table, built exactly: **16 ids, 36 manifest entries** with their states, every one in
`client/public/assets/` and none under `games/`. Measured at both scales: *"36 kit ids · size
mismatches at @1x or @2x: 0"*.

| id | @1x | states | lives in |
|---|---|---|---|
| `profile.header` | 800 × 72 | — | loose `profile-header.png` |
| `profile.card.left` | 400 × 404 | — | loose `profile-card-left.png` |
| `profile.card.right` | 304 × 404 | — | loose `profile-card-right.png` |
| `profile.avatar.ring` | 168 × 168 (transparent centre) | — | `kit` atlas |
| `profile.avatar.default` | 136 × 136 | — | `kit` atlas |
| `ui.field` | 360 × 56 | normal, focus, error | `kit` atlas |
| `ui.button.close` | 48 × 48 | normal, hover, pressed, disabled | `kit` atlas |
| `ui.button.wide.danger` / `.wide.primary` | 320 × 64 | the same four | `kit` atlas |
| `ui.button.small.danger` / `.small.secondary` / `.small.primary` | 200 × 64 | the same four | `kit` atlas |
| `ui.icon.trash` | 28 × 28 | — | `kit` atlas |
| `modal.plate` | 560 × 400 (title band = top 72) | — | loose `modal-plate.png` |
| `ui.icon.warning` / `ui.icon.success` | 96 × 88 | — | `kit` atlas |

- **Loose plates, plus a SECOND shell atlas `kit`** (2048 × 512; @2x 2048 × 2048). Why: the plates
  would add about 1,600 px of @2x rows to an atlas the lobby downloads at boot, and adding anything
  to `shell` repacks it and moves every existing frame. With its own sheet `shell.png` is
  byte-identical, and the browser fetches `kit.png` only when the panel is first painted.
- **The states look different by colour and rim, never by a word.** Normal: the family's colours
  with a gold rim. Hover: brighter, a thick white rim. Pressed: darker, a dark rim, no highlight.
  Disabled: flat grey. A field's focus is a cyan rim, its error a red rim.
- **The sizes are written once**, in `ui.py`'s `KIT_SIZES`, which `manifest.py` reads.
- **The table and the four rules** (no text in art, @2x only, states share geometry, no slot
  imagery) are in `docs/ART-BRIEF.md`, "Shell (platform) — the popup and button kit".

**The generator reproduces:** before any change, a regeneration of HEAD was pixel-identical
(`verify.py`: every raster passes; the three font text files differ only by Windows CRLF). After the
change only the kit is new: `shell.png`, the symbols and every other image are byte-identical. Six
files the packer rewrites with the same pixels but different bytes (step 03's zlib finding) were put
back from git rather than committed.

## 3 · THE FLOW, AS BUILT

```
DELETE ACCOUNT ─▶ popup (warning)            NO ─▶ closed, nothing changes
                    │ YES (both buttons disabled, "Deleting your account…")
                    ▼
     POST /player/delete · frame player.delete   (an eighth LobbySource question)
                    │
   ┌────────────────┼──────────────────────────────┬──────────────────────┐
  200 retired      409 a round of theirs is OPEN   401 session ended      other
   │                 "A spin is still landing.      "This session has      "The server did
   ▼                  Nothing was deleted."          already ended."        not confirm it."
 tick, YOUR ACCOUNT   NO / YES work again            START A NEW GAME       NO / YES again
 HAS BEEN DELETED,
 START A NEW GAME ─▶ forget the retired key (only if still kept) ─▶ reload to / ─▶ a NEW guest
```

**On the platform, `players.retire` is ONE transaction**, the player row locked first (the order
`settle` locks in):

```sql
SELECT number FROM players WHERE id = $1 AND status = 'active' FOR UPDATE;
-- refuse if this process holds an OPEN round of this player
UPDATE players SET status = 'deleted', deleted_at = $2 WHERE id = $1;
UPDATE sessions SET released_at = $2 WHERE player_id = $1 AND released_at IS NULL RETURNING id;
DELETE FROM fences WHERE asking_session_id = ANY(<those sessions>);
```

**Migration 007** (`007_player_status.sql`), additive:

```sql
ALTER TABLE players ADD COLUMN status text NOT NULL DEFAULT 'active', ADD COLUMN deleted_at bigint;
ALTER TABLE players ADD CONSTRAINT players_status_shape CHECK (
     (status = 'active'  AND deleted_at IS NULL)
  OR (status = 'deleted' AND deleted_at IS NOT NULL));
```

- **Nothing is erased.** The name, the number, every round and every ledger row stay.
- **A retired key is unknown.** `find` reads active players only, so that browser gets a new guest.
- **Retired players are left out of the boot count**, and said apart.
- **The number is never reissued** (step 46's sequence).
- **A second line on the money path, added by this step:** `settle` refuses a retired player
  (nothing written, the round released, 401). It covers a round OPEN in another process (two
  overlapping deployments), which the first check cannot see. It only refuses.
- **The player's other sockets** (another tab, this process) are closed with the new
  `CLOSE_ACCOUNT_DELETED` (4002). That tab shows CONNECTION LOST, and one tap reconnects as a new
  guest.

**Layers** (`Panel.ts`'s new `LAYER` table): connection 1000 > popup 999 > out-of-coins 998 >
profile 997. Step 31's was 1000 / 999 (out-of-coins) / 998 (profile): the popup now sits above the
panel it opens from.

**Where the NAME SAVED / NOT SAVED message went:** the left card's only free band, 360 × 20 under
the last field. The USERNAME field also turns red (its `error` state) on a refusal.

## 4 · THE PROOFS — raw output

### (a) The panel, the states and NO (Chrome, real mouse events)

```
LOBBY after a real click on ring   {"shown":true,"name":"GUEST2","userId":"2","level":"1 · 0% TO LEVEL 2", … "reserved":[5 names]}
close hover (real mouse move)      hover
close pressed (CDP mousePressed, held) pressed
close after release OFF it         {"state":"normal","panelShown":true,"popup":"closed"}
close disabled + real click        {"panelShown":true,"popup":"closed"}
delete hover / pressed / disabled  hover / pressed / disabled     (released off it: nothing opened)
field after a real click           focus
field after "Guest" + Enter        fieldState "error" · "NOT SAVED · A NAME CANNOT START WITH GUEST"
after a real click on DELETE ACCOUNT {"title":"DELETE ACCOUNT","icon":"ui.icon.warning","message":"Are you sure? This cannot be undone.","buttons":[NO, YES]}
no / yes hover, pressed (held)     hover / pressed, released off: still "confirm"
pair disabled                      [NO disabled, YES disabled]
after a real click on NO           popup "closed" · panel still open · player id unchanged
GAME · what is under the ring      CANVAS (the Pixi ring) → a real click opens the same panel
```

### (b) `?debug=layout`

```
layout outlines on — 19 regions. profile panel: 19 regions, 5 of them RESERVED for later; every region inside its container, none overlapping
region sizes: all 19 regions agree with their art
layout outlines on — 7 regions. popup: 7 regions … region sizes: all 7 regions agree with their art
```

### (c) YES retires the account; START A NEW GAME (player 3 named "Tiger" through the panel, two spins)

```
after a real click on YES   {"title":"ACCOUNT DELETED","icon":"ui.icon.success","message":"YOUR ACCOUNT HAS BEEN DELETED","buttons":[START A NEW GAME]}
 number |    id    | name  | status  |  deleted_at   | level |  xp
      3 | 7f79701d | Tiger | deleted | 1796148972980 |     1 | 2000
 number | rounds | bet          number | kind   | amount
      3 |      2 | 2000              3 | credit |  17000   (+ debit 1000, credit 24000, debit 1000)
 sessions of player 3: 2, both released
platform log: [platform] wallet player 3 · ACCOUNT DELETED (retired: the row, its rounds and its ledger stay) · 2 session(s) ended
after START A NEW GAME      {"path":"/","number":"4","name":"GUEST4","balance":50000000,"level":1} · new number > old number: true
the retired key, sent again → {"playerNumber":10,"name":"GUEST10","balance":50000000,"sameKey":false}
over ?transport=http: player 14 → YES → START → player 15, URL "/?transport=http", sessionOpens 1
```

### (d) Refused during an unfinished round (the slot proxy holding the spin 3.5 s)

```
another session of the same player       player 7 · (HTTP) · a spin sent, held
YES while the spin is in flight (+1726 ms) "A spin is still landing. Nothing was deleted. Try again." · mode confirm
the slow spin landed (+3556 ms)          200 · balance 50021000
YES again                                YOUR ACCOUNT HAS BEEN DELETED
platform log: player 7 · DELETE REFUSED · a round of this player's is still being settled
```

**The second line (two platforms, one database).** Platform B cannot see A's open round:

```
delete on B while A's round is OPEN   200 {"deleted":true,"playerNumber":11}
A's spin settles                      401 "this player's account was deleted while the spin was in flight"
psql: player 11 · deleted · balance 50000000 · rounds 0 · ledger rows 0
```

### (e) A second open tab

```
tab A is player 8 · tab B is player 8 (one browser)
tab A: YES                        YOUR ACCOUNT HAS BEEN DELETED
platform: socket ACCOUNT DELETED #15 · session beaabdc3 ended by connection #14 · closing with 4002
tab B: connection                 LOST · overlay "CONNECTION LOST · TAP TO START A NEW SESSION"
tab B after a tap (RECONNECT)     player 9 (a new guest) · "CONNECTION RESTORED · BALANCE 50,000,000"
tab A after START A NEW GAME      player 9 — the browser's player, not a third one
```

### (f) The CHECK, direct SQL

```
SET status = 'deleted'      (no time)  → ERROR: violates check constraint "players_status_shape"
SET deleted_at = 1          (active)   → ERROR: … "players_status_shape"
SET status = 'active'       (on a deleted row, time kept) → ERROR
SET deleted_at = NULL       (on a deleted row)            → ERROR
SET status = 'gone', deleted_at = 1                       → ERROR
INSERT … status 'deleted' with no time                    → ERROR
boot line: found 3 player(s) (6 retired account(s) kept, not counted)
```

### (g) In memory (:4754)

```
delete while a round is OPEN   409 · after it landed 200 {"playerNumber":1}
the second session afterwards: balance 401 · rename 401 · delete again 401
open with the retired key      {"playerNumber":2,"name":"GUEST2","sameKey":false}
no session 401 · wrong version 400
```

### (h) The throwaway `replace/` file

```
replace/modal.plate.png (1120 × 800, teal and striped) → pack.py: "replaced with real art: … modal.plate …"
md5: modal-plate.png and @2x changed; kit.png and @2x unchanged · git diff of src: nothing
the popup showed the teal plate (screenshot 12) · file removed, repacked → md5 back to the placeholder's exactly
```

### (i) Compose from a fresh clone (`-p rfs47`, platform on :4747 by a scratch override)

```
clone at cb278f0 (step 46): migrations 001 … 006 · 3 players, "Tiger" named, 2 spins settled
this step's tree copied in, up --build on the same volume:
  migration 007 · players   3 existing player(s), every one active …
  returning player 2 Tiger balance 49998000 · delete 200 · the retired key → 4 GUEST4 · player 1 still returns
  psql: 2 | Tiger | deleted | t | 2 rounds
down -v, up: migration 007 · players 0 existing … · new player 1 → delete 200 → retired key → 2
down -v --rmi local: volume, network and three images removed
```

**Said rather than smoothed over:** the copy into the clone was taken a minute before (j)'s NUL
fix, so that build carried one raw NUL byte inside a template literal — the same JavaScript string
as `\u0000`. The migration proof stands.

### (j) The gates

```
pnpm -r build 0 · lint 0 · test: contracts 7/7, platform 8/8, math-engine 58/58, synth-run 3/3
math:validate 0 · golden: spin 1f1cf5f8…b984 same · maths d15b7f71…476f same
pnpm chars: FAILED first — services/platform/src/storage/{Postgres,InMemory}Repository.ts  U+0000
            (this step's own hasOpenRound prefix; rewritten as \u0000) → 248 files, none
git ls-files --eol: no w/mixed · no secret in the diff
```

## 5 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/ui/Button.ts` | **The kit's button.** Today: one art button, four states by sprite swap (hover, pressed, disabled), a live label that shrinks to fit, an optional icon. Later: every popup's buttons. Its own file because the panel and the popup both use it. |
| `client/src/ui/Modal.ts` | **The kit's popup.** Today: the plate, a title in its band, an icon, one line of message, one wide button or a small pair, and its seven audited regions. Later: connection lost, out of coins and level up move onto it (debts 67, 84, 92). Not more of `Panel.ts`, which is step 31's win-box scrim. |
| `client/src/ui/DeleteAccountPopup.ts` | **DELETE ACCOUNT's flow.** Today: confirm, the request, the refusal, the deleted screen. Later: unchanged by sign-in. Its own file so neither the kit nor the panel knows what deleting means. |
| `services/platform/src/player/retire.ts` | **The decider behind `POST /player/delete` and `player.delete`.** Today: 401 / 400 / 409 / 200, and the ended sessions for the socket. Later: a signed-in account is retired the same way. Beside `name.ts`, in its shape. |
| `services/platform/src/storage/migrations/007_player_status.sql` | **Migration 007.** `status` and `deleted_at`, one CHECK. Later: history. |
| `client/public/assets/v1/kit.png`, `kit@2x.png`, `kit.json`, `kit@2x.json` | The `kit` atlas, generated (32 frames). |
| `client/public/assets/v1/profile-header*.png`, `profile-card-left*.png`, `profile-card-right*.png`, `modal-plate*.png` | The four loose plates, generated, @1x and @2x. |
| `docs/steps/47-profile-redesign-and-delete-account.md` | This document. |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `tools/assetgen/ui.py` | `KIT_SIZES`, `KIT_FILES`, `kit_base` and `build_kit()`: the 36 placeholders | no kit to draw from |
| `tools/assetgen/pack.py` | `apply_overrides(…, *more)` takes the kit; writes the `kit` atlas and the four plates | `replace/` could not reach the kit; nothing packed |
| `tools/assetgen/manifest.py` | the `kit` atlas and the 36 entries, from `KIT_SIZES` | the client could not find an id |
| `client/public/assets/manifest.json` | regenerated: 29 → 65 shell entries | — |
| `tools/assetgen/README.md` · `docs/ART-BRIEF.md` | the step-47 note; the kit's table and rules | the artist would not know the sizes or rules |
| `packages/contracts/src/index.ts` | `PlayerDeleteRequest`/`Response`, `'player.delete'`, `CLOSE_ACCOUNT_DELETED` | the two sides could not agree on the question |
| `services/platform/src/storage/Repository.ts`, `index.ts` | `retire` and `RetireOutcome`; `refused: 'retired'` on `settle`; `find` = active only | — the interface |
| `services/platform/src/storage/PostgresRepository.ts` | `retire` (one transaction, row lock first), `hasOpenRound`, `find` active only, the settle guard, the boot count | the retirement and its guarantees |
| `services/platform/src/storage/InMemoryRepository.ts` | the same, in one synchronous turn | the memory column would differ |
| `services/platform/src/slot/spinProxy.ts` | answers a `retired` settlement with 401, the round released | a settle on a retired account had no answer |
| `services/platform/src/answers.ts` · `index.ts` · `socket.ts` | `answerPlayerDelete`; `POST /player/delete`; the frame, and closing the player's other connections (4002) | no way to ask; another tab left on a dead session |
| `client/src/core/LobbySource.ts`, `net/HttpLobbySource.ts`, `net/SocketLobbySource.ts` | `deletePlayer()` | no way to ask through the seam |
| `client/src/core/playerId.ts` | `forgetPlayerId(retired)` — only if still the one kept | a second tab's new key could be wiped |
| `client/src/core/assets.ts` | the shell loads `['shell', 'kit']` | kit ids unknown |
| `client/src/core/layout.ts` | the profile panel's new geometry (body-relative); `modal`; `rectsClose` per group (`profileGroups`), `within` | coordinates outside layout; groups unchecked |
| `client/src/ui/ProfilePanel.ts` | rewritten on the kit: header, cards, ring, three fields with states, DELETE ACCOUNT; `setPlayer(name, number)` | the owner's design not built |
| `client/src/ui/profileRegions.ts` | 19 regions, art-sized group checks | the audit would check the old panel |
| `client/src/ui/Panel.ts` | `LAYER`, `fitLine`, `createLine` | layer numbers scattered; no fitted line for the kit |
| `client/src/ui/ConnectionOverlay.ts`, `OutOfCoinsPopup.ts` | their z-index from `LAYER` (out-of-coins 999 → 998) | the popup could not sit between them |
| `client/src/ui/debugOutline.ts` | `installPanelOutlines` names its layer | the popup's line would say "profile panel" |
| `client/src/main.ts` | builds the popup; START A NEW GAME; `setPlayer`; closes the confirmation on navigation; `net.deleteAccount`, `net.kitButtons` | — the wiring |
| `ARCHITECTURE.md` | §14 row 47 | rule |
| `docs/decisions.md` | step 47's lines | rule 4 |

## 6 · THE DEBT LIST

**Closed:** **130** — the player number is drawn (USER ID).

**Added:**

| # | item | who owns it |
|---|---|---|
| **131** | A second tab's reconnect notice reads "CONNECTION RESTORED · BALANCE 50,000,000" for what is now a NEW guest. It does not say the account was deleted. | the owner (copy) |
| **132** | ARCHITECTURE §7.1, §12 and the schema notes do not show the eighth question, `CLOSE_ACCOUNT_DELETED` or `players.status`; only §14 row 47 was added (debt 100's family). | maintenance |
| **133** | A connection in another platform process, or an HTTP tab, learns of the deletion only when its next request is answered 401, and the client shows that as a generic failure. | a later step |

**Seen, not new:** the placeholder buttons show light corner pixels (the shell's `glassy` style,
the same as the top bar's buttons); the final art replaces them. The connection overlay and the
out-of-coins pop-up still use `bar.winBox` boxes (debts 67, 84); `Modal.ts` is ready for them.

## WHAT WAS NOT DONE

- No final art (the next step). No avatar chooser (debt 95). No email field (sign-in, later).
- The live database: nothing went to `main`, so 007 has not run on Railway.
- No client test runner (debt 127): the flow was proved in Chrome and over HTTP.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root, `pnpm -r build` first. Nothing else may be on :4000, :4100 or
:5173. This runs **in memory**; the Compose rows at the bottom use the database.

```powershell
pnpm slot
```
```powershell
$env:LOG='boot,round,wallet,socket'; pnpm platform
```
```powershell
pnpm dev
```

Open `http://localhost:5173` and press the round avatar ring, top left.

| try this | what should happen |
|---|---|
| look at the panel | PROFILE and an X; the avatar in a big ring; USERNAME, USER ID (your number), LEVEL; an empty right card; DELETE ACCOUNT with a trash can |
| hover, then hold the mouse down on DELETE ACCOUNT, then drag off and let go | it brightens with a white rim, darkens while held, goes back; nothing opens (a press is a release ON the button) |
| type `Guest` in USERNAME and press Enter | the field turns red and the line under the fields says `NOT SAVED · A NAME CANNOT START WITH GUEST` |
| open a game, press the ring | the same panel, over the reels |
| DELETE ACCOUNT, then **NO** | the popup closes; your number and coins are unchanged |
| DELETE ACCOUNT, then **YES** | a tick, YOUR ACCOUNT HAS BEEN DELETED, START A NEW GAME. The platform prints `player N · ACCOUNT DELETED …` — a number, no name |
| press **START A NEW GAME** | the lobby, a NEW number (one higher than any before), level 1, 50,000,000 |
| open two tabs, delete in one | the other shows CONNECTION LOST; tap it: a new number |
| `http://localhost:5173/?debug=layout`, open the panel and the popup | outlines; the console says `all 19 regions agree with their art` and `all 7 regions agree` |
| **break it:** in `client/src/core/layout.ts` change `close: { x: 744, y: 12, …` to `x: 760` | the page refuses to load: `the profile panel's 'close' … leaves the body` |
| **break it:** in `services/platform/src/storage/InMemoryRepository.ts`, change `find`'s line to `return Promise.resolve(this.#players.get(id));`, then `pnpm -r build` and restart `pnpm platform`. Delete your account, and instead of START A NEW GAME **reload the page** | you are the deleted player again — same number, same coins: a retired key that is still "found" is an account that was never really closed (measured: `retired key → 1 sameKey true`). Put it back with `git checkout -- services/platform/src/storage/InMemoryRepository.ts`, build, restart |
| **swap art:** draw any 1120 × 800 PNG, save it as `tools\assetgen\replace\modal.plate.png`, run the generator (below), reload | the popup's plate is your picture; no code changed. Delete the file and run the generator again to get the placeholder back |

The generator, in Docker (this machine has no Python 3.11):

```powershell
docker run --rm -v "${PWD}:/repo" -w /repo python:3.11-slim sh -c "pip install -q pillow==12.2.0 numpy==2.4.4 && python tools/assetgen/pack.py && python tools/assetgen/manifest.py"
```

Afterwards `git status` shows six background and jackpot PNGs and some JSON as changed with the
same pixels (step 03's zlib finding): `git checkout --` them.

**The database** (stop `pnpm platform` first; Compose publishes :4000 and :8080):

```powershell
docker compose -p rfs47try up --build -d
```

| try this | what should happen |
|---|---|
| `docker compose -p rfs47try logs platform` | `migration 007 · players   0 existing player(s), every one active …` |
| play at `http://localhost:8080`, delete your account, then `docker compose -p rfs47try exec db psql -U rfs -d rfs -c "SELECT number, name, status, deleted_at FROM players"` | your row: `deleted`, a time, your name still there |
| `docker compose -p rfs47try exec db psql -U rfs -d rfs -c "UPDATE players SET status = 'deleted' WHERE number = 1"` (an active player) | refused: `players_status_shape` |
| `docker compose -p rfs47try down -v --rmi local` | your try-out project, its volume and images gone; your own project untouched |
