# The run of steps 50–53 — the close (2026-12-03)

Four units, back to back on `dev`, each finished, proved, recorded and **committed** before the next
began (the owner's permission for this run, as in 41–44). **Nothing was pushed. `main` was not
touched.**

Every unit passed:
- `pnpm -r build`, lint (now chars, then covers, then eslint), test (7, 8, 58, 3) and math:validate;
- chars and the golden — spin `1f1cf5f8…b984` and maths `d15b7f71…476f`, unchanged throughout;
- no `w/mixed` line ending and no secret.

No unit changed money behaviour.

| unit | commit | record | what it left |
|---|---|---|---|
| **50** | `0a36284` | `docs/steps/50-one-dark-cover.md` | One shared dark cover (`ui/cover.ts`, 0.80), the only maker of an overlay root, enforced by `pnpm covers` in lint and a DEV runtime audit. A missing server value shows "—", never "undefined". The runbook: deploy the platform before the client. |
| **51** | `1d21973` | `docs/steps/51-kit-2-art.md` | Kit 2's 32 shell ids in the generator; the owner's 31 files and the 1760 × 1260 burst through `replace/`; a third shell atlas `kit2` and a loose burst. No feature code. |
| **52** | `d68b8aa` | `docs/steps/52-popups-on-the-kit.md` | CONNECTION LOST and OUT OF COINS on the kit; LEVEL UP with the burst, at the next moment a popup may open, several levels as one; the credit glow art in both top bars (the tint removed). |
| **53** | `24c380a` | `docs/steps/53-avatar-chooser.md` | Migration 008 (`players.avatar`); "set avatar" and a profile read on both transports; the right card's tabs (the chooser, four reserved); the chosen avatar in the profile ring and both top bars. |

**Read this first.**
- **No art is left to come — for the profile and popup kits.** Every id of kits 1 and 2 and the
  burst has the owner's final art.
- **Measured at this close: that is NOT true of the whole shell, so it is not claimed for it.** The
  manifest still labels **29 shell ids `placeholder-generated`**, and none has a `replace/` file:
  - the top bar's pieces (among them `topbar.avatar.default`, which a new guest sees);
  - the bottom bar's;
  - the lobby's background, play button, badge and tile placeholder;
  - `overlay.winFrame`.

  Whether they need art is the owner's call. This run's brief did not cover them.
- **Step 53 changes the database schema (migration 008, additive).** When `dev` is released, Railway's
  platform also applies 006 and 007 (steps 46 and 47 are not live either), and **a rollback to
  older code refuses to start** (the migrate rule of debt 124: fail closed).
- **Step 53 adds two questions to the contract.** Deploy the PLATFORM before the client (step 50's
  runbook line). A client that meets an older platform shows the default avatar and warns once.
- **Two things found by measuring, said rather than smoothed over:**
  - Kit 2's avatars are anchored at their corner and the default at its centre. The first swap put a
    chosen avatar half a picture off in both bars; it was fixed before commit.
  - Postgres ROUNDS `2.5` into the `smallint` (stored 2) rather than refusing it. The platform
    refuses fractions; the migration's comment says so.
- **Left on this machine:**
  - the scratch Postgres container `rfs50-pg` (:55450, databases `rfs` and `rfs_empty53`);
  - the image `rfs-assetgen:50`;
  - scratch folders in the session's temp directory.

  Both Compose stacks (`rfs53`, and step 50's) were removed with `down -v --rmi local`.

---

## 1 · DECIDED WITHOUT THE OWNER — every item, one table

Each unit's document has the reasoning; this is all of them.

| # | unit | decision | to reverse |
|---|---|---|---|
| D50-1 | 50 | The cover at `rgba(0, 0, 0, 0.80)` (the brief's default); 0.70 / 0.88 sent to pick | one line in `cover.ts` |
| D50-2 | 50 | Two checks: `pnpm covers` inside lint (the soonest) and `watchCovers` at runtime in DEV | drop either |
| D50-3 | 50 | `FsmOverlay` (a DEV corner readout, no presses) does not use the cover | give it one |
| D50-4 | 50 | An invalid `progress` is ignored and the level kept (the badge is a number in art) | show "—" |
| D50-5 | 50 | "—" (an em dash) is the missing mark | `MISSING` in `serverText.ts` |
| D51-1 | 51 | A THIRD shell atlas `kit2` (adding to `kit` would move every step-48 frame) | merge the atlases |
| D51-2 | 51 | The burst is a LOOSE plate (a quarter of the @2x sheet on its own) | pack it |
| D51-3 | 51 | Both through `apply_overrides`, as kit 1 | — |
| D52-1 | 52 | "The next IDLE moment" = `model.profileEnabled` (READY, bet live, IDLE or PRESENTING, autoplay off) | `release(fsm IDLE)` in `main.ts` |
| D52-2 | 52 | Several level-ups MERGE into one popup (final level, every rung) | queue them |
| D52-3 | 52 | The connection overlay's layout: title = copy before " · ", lines = the rest and the action; icon per mode | `viewOf` |
| D52-4 | 52 | OUT OF COINS loses SHOP and BACK TO LOBBY (one OK) | step 29's buttons back |
| D52-5 | 52 | `timing.creditGlowStill` = 600 ms under reduced motion | the number |
| D52-6 | 52 | "New bet unlocked: X" / "New bets unlocked: X · Y" | `LEVEL_UP_COPY` |
| D52-7 | 52 | No mock exists for CONNECTION LOST or OUT OF COINS: the kit's popup style | — |
| D53-1 | 53 | A profile READ, `GET /player` · `player` (a tenth question), asked on every profile open — the only way a second tab sees the change | drop it; a second tab sees it on reload |
| D53-2 | 53 | The selection follows the server's answer, not the press | optimistic select |
| D53-3 | 53 | No tab strip; the four reserved tabs are hidden (debt 135) | a strip, with its art |
| D53-4 | 53 | Pressing the avatar you already have sends nothing | — |
| D53-5 | 53 | Copy: SAVING…, AVATAR SAVED, the name's NOT SAVED lines | `PROFILE_COPY` |
| D53-6 | 53 | Every avatar is centred on the ring's point, whatever its frame's anchor | — |
| D53-7 | 53 | The chooser's geometry measured from the mock (x 6 / 96 / 186, 51 / 141; y 48 / 143 / 238; title 22 px — larger than the mock's, one number) | `core/layout.ts` |

## 2 · THE DEBTS

| | debts |
|---|---|
| **Closed** | **67** (connection overlay art), **92** (no level-up celebration), **40** (the credit glow was a tint) — step 52 · **95** (one avatar, no chooser) — step 53 |
| **Half closed** | **84**: its art half (step 52); the SHOP stays open, later |
| **Checked** | **130**: already closed at step 47 (USER ID draws the number) |
| **New** | **135** the right card's four reserved tabs cannot be reached: no tab strip until it has art |

## 3 · WHAT TO TRY BREAKING — one page

PowerShell, from the repository root: `pnpm -r build`, then `pnpm slot`, `pnpm platform`, `pnpm dev`.

| unit | try this | what should happen |
|---|---|---|
| 50 | create `client\src\ui\oops.ts` with `x.dataset.overlay = 'oops';`, then `pnpm lint` | `overlay-cover · 1 overlay(s) made WITHOUT the shared dark cover: client/src/ui/oops.ts:1`. Remove it |
| 50 | change `0.80` to `0.88` in `client\src\ui\cover.ts` | every popup's cover darker, all at once |
| 51 | save a 100 × 100 PNG as `tools\assetgen\replace\ui.icon.levelup.png`, run the generator | `!! ui.icon.levelup: expected 192x176 (@2x), got 100x100 — resizing`. `git checkout -- tools/assetgen/replace` |
| 52 | win a spin; then turn Windows' animation effects off and win again | the glow fades once around the pill; then it shows still for about half a second |
| 52 | level up during autoplay | nothing until autoplay stops; then one LEVEL UP! with the burst's rays |
| 52 | stop `pnpm platform` | CONNECTION LOST on the kit, with RECONNECT |
| 53 | choose each avatar; reload; restart `pnpm platform` | the profile and both top bars agree every time |
| 53 | choose in one tab, open the profile in another | the second shows the new avatar |
| 53 | in psql `UPDATE players SET avatar = 9 WHERE number = 1;` | `violates check constraint "players_avatar_range"` |
| 53 | move `AVATAR_CHOICE(186, 48)` to `(200, 48)` in `core\layout.ts` | the page fails at load: choice 3 leaves its tab |

## 4 · THE RELEASE — the owner's

`git log --oneline origin/main..dev` holds steps 46 to 53 and this close (`origin/dev` is at step
48). Review, then push `dev`. The `main` merge is the owner's alone (`git merge --ff-only dev`). Per
step 50's runbook, the platform must be live before the client: the client's new calls (`GET
/player`, `POST /player/avatar`) need the new platform.

**Expected on Railway (the watch paths, step 40 §2):**
- **the platform rebuilds** (`services/platform/**`) and applies migrations 006, 007 and 008;
- **the client rebuilds** (`client/**`, the new atlases).

This close touches neither.
