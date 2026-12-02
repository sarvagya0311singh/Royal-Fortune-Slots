# Step 50 — One dark cover behind every popup; never show "undefined"

**§14 row 50** (unit 1 of the run of steps 50–53, from the owner's brief): *"One shared dark cover,
defined once, behind every popup; a check that fails if an overlay appears without it; a missing
server value shows "—", never "undefined"; deploy the platform before the client."*

**Branch:** `dev`, committed as "Step 50: one dark cover behind every popup; never show undefined".
**Not pushed. `main` not touched.**

**Measured on:** Windows 11, Node 22.17.1, Docker Desktop; the installed Chrome, headless, over the
DevTools protocol.
- **Database:** a scratch `postgres:17` on :55450.
- **Platform:** :5051. **Slot service:** :5052.
- **Vite:** :5574; :5575 behind a scratch proxy on :5053 that strips `playerNumber` (an "older
  platform").

---

## 1 · ONE COVER, DEFINED ONCE

`rgba(8, 6, 20, 0.66)` was written twice (`Panel.ts`, `Modal.ts`). Now:
- **`COVER = 'rgba(0, 0, 0, 0.80)'`** is defined once, in the new `client/src/ui/cover.ts`.
- **`createCover(mount, name, zIndex)`** builds every overlay's root. It is full stage, in that
  colour, blocks every press underneath, and closes nothing.

## 2 · EVERY OVERLAY USES IT

| overlay | built by | layer |
|---|---|---|
| account-deleted notice | `Modal.ts` → `createCover` | 1001 |
| connection overlay | `Panel.ts` → `createCover` | 1000 |
| DELETE ACCOUNT popup | `Modal.ts` → `createCover` | 999 |
| out-of-coins popup | `Panel.ts` → `createCover` | 998 |
| profile panel | `Panel.ts` → `createCover` | 997 |
| `FsmOverlay` (DEV readout) | — **does NOT use the cover** | 20 |

`FsmOverlay` is §10.6's debug readout. It sits in a corner, takes no presses (`pointer-events:
none`), and must not darken the game it describes, so it is not a popup.

A popup over another overlay draws its OWN cover. Measured: the delete popup over the profile shows
`delete-account + profile`, two covers. The connection overlay stays above every popup; only the
account-deleted notice sits over it (step 49's reason).

## 3 · THE STANDING RULE, ENFORCED

*"Every popup sits on the shared dark cover; art never bakes a background behind a popup."* It is
written into ARCHITECTURE §6.5a and `docs/ART-BRIEF.md` (rule 5 of the kit's rules).

**DECIDED WITHOUT THE OWNER: two checks, the soonest first.**
- **`pnpm covers`** (`tools/overlay-cover/index.ts`) runs inside `pnpm lint`, after `pnpm chars`.
  Only `cover.ts` may give an element `data-overlay`, so an overlay built anywhere else fails before
  anything is built or run.
- **`watchCovers`** (DEV, `main.ts`) reports at runtime any element that covers the stage at a popup
  layer without the cover, the moment it appears.

```
throwaway client/src/ui/throwaway-overlay.ts (dataset.overlay, a red background) →
  pnpm lint: exit 1 · overlay-cover · 1 overlay(s) made WITHOUT the shared dark cover:
             client/src/ui/throwaway-overlay.ts:4  root.dataset.overlay = 'throwaway';
deleted → pnpm lint: exit 0 · every overlay is made by client/src/ui/cover.ts
a full-stage red div at layer 1500 added in the page → [cover] STANDING RULE BROKEN — 'throwaway-overlay'
  covers the stage at layer 1500 WITHOUT the shared cover.
```

## 4 · NEVER SHOW "undefined"

`client/src/core/serverText.ts`: `textOrDash` and `countOrDash` show `—` and log ONE warning per
field: *"… is missing or invalid (not sent) — the platform is older than this client. Showing "—".
Deploy the platform before the client …"*.

Every live text field written from server data, checked:

| field | server value | before | now |
|---|---|---|---|
| profile USER ID | `playerNumber` (session open, rename) | `"undefined"` against a pre-46 platform | **`—`** + one warning |
| profile USERNAME | `name` (session open, rename) | `"undefined"` against a pre-31 platform | **`—`** + one warning |
| profile LEVEL, top bar badge and caption | `progress` | a TypeError, or "undefined" for a missing `level` | **ignored, the level kept**, one warning (`TopBarModel.progress`) |
| lobby tile label | `GameCatalogEntry.name` | `"undefined"` | **`—`** + one warning |
| top bar balance, win box, out-of-coins and connection lines | balances and wins | — | **already safe**: `formatCoins` and `TopBarModel.balance` throw on a non-integer, loudly, and never print it |
| DELETE ACCOUNT, account-deleted notice | — | — | no server text is shown |

**Runbook** (here and in ARCHITECTURE's deployment section): **when a release changes the contract,
deploy the PLATFORM before the client.**

```
:5575 → the "older platform" proxy (no playerNumber), ?transport=http:
  USER ID = "—" · name "GUEST13" · "undefined" anywhere on the page: false
  warnings: 1 · [server] the player number (playerNumber) is missing or invalid (not sent) — the platform is older than this client.
```

## 5 · THE PROOFS

```
lobby: profile cover rgba(0, 0, 0, 0.8) · game: the same
a REAL press on the cover at (230, 600), over a lobby tile: hit "profile" · path / → / · profile still shown
delete popup over the profile (lobby, game): two covers, delete-account + profile
out of coins (game; it appears only on a spin press, so never over the lobby): shown, cover rgba(0, 0, 0, 0.8)
account-deleted notice (lobby, game): cover · covers shown: connection + account-deleted
connection lost (lobby, game; the platform stopped): CONNECTION LOST · cover rgba(0, 0, 0, 0.8)
```

**Screenshots sent to the owner:**
- the profile at **0.70 / 0.80 / 0.88** side by side, for him to pick (one line in `cover.ts`);
- each overlay over the lobby and over the game;
- the delete popup over the profile;
- the "—".

**Said, not smoothed over.** Mid-proof, real clicks on the GAME's Pixi buttons stopped working (the
canvas got the press and release, and Pixi fired no tap). A scratch worktree of step 49 worked under
the same harness, and the cause turned out to be the **development server**: a Vite left running
through many hot reloads. Restarted fresh, the same build worked. No code changed for it. The
worktree was removed.

## 6 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/ui/cover.ts` | **The shared dark cover.** `COVER`, `createCover` (the only maker of an overlay root), `auditCovers` and `watchCovers` (DEV). One rule, one place. |
| `client/src/core/serverText.ts` | **A server value made safe for a text field**: `—` and one warning when missing or invalid. Kernel: the profile and the lobby both use it. |
| `tools/overlay-cover/index.ts` | **`pnpm covers`**: fails where anything but `cover.ts` makes an overlay. Run by `pnpm lint`. |
| `docs/steps/50-one-dark-cover.md` | This document. |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/ui/Panel.ts`, `Modal.ts` | their roots are `createCover`; both scrim constants removed | two colours, free to drift; a popup without the rule |
| `client/src/ui/ProfilePanel.ts` | name and number through `textOrDash` / `countOrDash` | "undefined" on screen |
| `client/src/ui/topbar/TopBarModel.ts` | `progress` refuses an invalid value, once warned | "undefined" on the badge, or a TypeError |
| `client/src/lobby/LobbyDomView.ts` | the tile label through `textOrDash` | "undefined" as a game's name |
| `client/src/main.ts` | `watchCovers(mount)` in DEV | no runtime check |
| `package.json` | `covers`; `lint` = chars, covers, eslint | the rule unenforced |
| `ARCHITECTURE.md` | §6.5a (the rule); the deployment runbook line; §14 row 50 | — |
| `docs/ART-BRIEF.md` · `docs/decisions.md` | the kit's rule 5 · step 50's lines | — |

## DECIDED WITHOUT THE OWNER

- **The cover at 0.80** (the brief's default). 0.70 and 0.88 were shown to him to pick.
- **Two checks:** `pnpm covers` in lint (the soonest) and `watchCovers` at runtime in DEV.
- **`FsmOverlay` does not use the cover.**
- **An invalid `progress` is ignored** and the level kept (not shown as "—"), because the badge is a
  number in art.
- **`—` (an em dash)** as the missing mark.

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
| open the profile in the lobby and in a game; DELETE ACCOUNT | near-black behind each; the delete popup darkens the profile again |
| click anywhere on the dark cover | nothing: it neither closes nor reaches the lobby underneath |
| in `client\src\ui\cover.ts` change `0.80` to `0.88`, reload | every popup's cover is darker, all at once |
| **break it:** create `client\src\ui\oops.ts` with a line `x.dataset.overlay = 'oops';`, then `pnpm lint` | `overlay-cover · 1 overlay(s) made WITHOUT the shared dark cover: client/src/ui/oops.ts:1`. `Remove-Item client\src\ui\oops.ts` |
| **break it:** in the browser console (dev): `const d = document.createElement('div'); Object.assign(d.style, {position:'absolute', inset:'0', zIndex:'1500'}); document.getElementById('stage-root').append(d)` | the console: `[cover] STANDING RULE BROKEN — 'DIV' covers the stage at layer 1500 WITHOUT the shared cover` |
| **break it:** stop `pnpm platform`, and point a client at a platform from before step 46 (or edit `answers.ts` to drop `playerNumber`, build, restart) | USER ID shows `—`; the console warns once "the platform is older than this client" |
