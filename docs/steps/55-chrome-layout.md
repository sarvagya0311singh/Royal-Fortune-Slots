# Step 55 — The approved layout

**§14 row 55** (unit 2 of the run 54–58): *the balance, MOST POPULAR, `bar.info` and four reserved
slots where the owner's approved wireframe puts them.*

**Provenance:** the owner's approved wireframe, 2026-12-03,
https://claude.ai/artifact/AtQ72dYpyyrsVDnExb3XnA (Lobby, Game screen). Every position is an @1x
anchor point, as everywhere in `core/layout.ts`. The wireframe's numbers and the brief's agree.

**Branch:** `dev`, committed as "Step 55: the approved layout". **Not pushed; `main` untouched.**
No money behaviour changed.

---

## 1 · THE BALANCE

| | was | now | arithmetic |
|---|---|---|---|
| `topbar.balancePill` centre | (261, 33) | **(269, 33)** | spans 144 … 394 |
| `topbar.coin` centre | (160, 33) | **(170, 33)** | the pill's left end is a 26 px radius about 144 + 26 = 170: concentric |
| the balance's room | 170 wide at 301 | **195 … 378: 183 wide, centred at 286.5** | the coin's right edge + 8 = 170 + 17 + 8; the pill's right end − 16 = 394 − 16 |

The room is **derived** in `core/layout.ts` from two art sizes written there (the coin's 34, the
pill's 250 × 52). `assertChromeArt` holds them to the manifest at boot. Both bars read the one
box, and the text shrinks to fit and never grows.

**Measured:** in the lobby's DOM bar the text spans 229.125 … 343.875, so its centre is 286.5. In the
game's Pixi bar it spans 225.88 … 347.13, also centred at 286.5. The pill is 144 … 394 and the coin
153 … 187 in both.

**Same geometry, not the same pixels.** The digits are drawn by two text engines: the DOM's Poppins
web font (114.75 px wide) and the Pixi bar's Poppins bitmap font with tabular digits (121.25 px), as
step 08 measured. Home is also greyer in the lobby, where it is disabled. A pixel-for-pixel
comparison of the two bars will show those differences. Removing them means one text engine for
both bars, which is not this step's job.

## 2 · MOST POPULAR, THE INFO BUTTON, THE MENU'S NAME

- `lobby.popularBadge` x **222** (was 120): 32 + 380 / 2, centred over the hero. y unchanged. Step
  54's live text moves with it.
- **`bar.info` at (40, 761)**: the bar's left end, 18 … 62, before the bet stepper (72 …). It is
  **inert**: a press logs one DEV line and nothing else. Step 58 gives it the paytable.
- `topbar.menu`'s accessible label is now **"Settings"** (the DOM bar; a canvas has no accessible
  names).
- **`lobby.playButton` stays unplaced**, as the brief rules. The tiles are empty placeholders and PLAY
  would lead nowhere; it goes on a tile when that tile has a real game.

## 3 · THE FOUR RESERVED SLOTS

| slot | size | centre | span | clear to |
|---|---|---|---|---|
| top bar 1 | 44 × 44 | (438, 33) | 416 … 460 | the pill 22 px left · the store 30 px right |
| top bar 2 | 44 × 44 | (1054, 33) | 1032 … 1076 | the level caption 41 · the menu 42 |
| game bottom bar 1 | 64 × 50 | (365, 761) | 333 … 397 | bet + 33 · the win box 33 |
| game bottom bar 2 | 64 × 50 | (789, 761) | 757 … 821 | the win box 7 · turbo 7 |

**Held, not drawn.** `CHROME_SLOTS_CLEAR` (`core/layout.ts`) refuses to load if a slot leaves its bar
or overlaps a neighbour or the other slot. The neighbours are every element on the bar at its layout
position with its art size (`CHROME_ART`), plus the level caption's line. `assertChromeArt` holds
those sizes to the manifest at boot, so a store redrawn wider cannot quietly cover a slot.
`?debug=layout` outlines all four on the game screen. The lobby lists the top bar's two in its audit,
but their outlines lie under the DOM bar, because `#lobby` is its own layer below `#top-bar`.

**Found: the brief's break test needs 40 px, not 20.** The left top-bar slot ends at 460 and the store
starts at 490, so moving the slot 20 px leaves 10 px clear, and the check rightly passes.

```
slot 1 moved   0 px: loads · "x 416…460, 22 px clear on the left, 30 on the right"
slot 1 moved  20 px: loads · "x 436…480, 42 px clear on the left, 10 on the right"
slot 1 moved  40 px: REFUSED · layout: the top bar reserved slot 1 {"x":456,…} overlaps the store {"x":490,"y":7,"width":200,"height":52}
assertChromeArt against the real manifest: PASS
the store declared 210 wide: REFUSED · topbar.store: core/layout.ts says 210×52 …, the manifest 200×52 …
build, lint, test (7, 8, 58, 3), math:validate, golden (same)
```

## DECIDED IN THE STEP

- **The neighbours' sizes are written in `layout.ts` and checked at boot**, not read from the
  manifest. `layout.ts` must stay synchronous, and a rectangle built from the art can never disagree
  with the art. This is the BAND_TOP pattern (steps 03, 06, 07).
- **The level caption's line counts as a neighbour**: x 791 … 991, 14 px tall about y 49.

## DEBTS

None added.

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `docs/steps/55-chrome-layout.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/core/layout.ts` | the pill, coin, glow and balance room; `topBar.reservedSlots`; `lobby.popularBadge` 222; `game.infoButton`; `game.reservedSlots`; `CHROME_ART`, `chromeSlotGroups`, `CHROME_SLOTS_CLEAR` | the old layout; slots nothing checks |
| `client/src/core/layoutAudit.ts` | `assertChromeArt`, called by `assertLayoutAnchors` | declared sizes that could go stale silently |
| `client/src/game/GameScene.ts` | `bar.info`, inert, logging a press | no info button |
| `client/src/game/gameRegions.ts` | the four slots in the game's audit list | slots not outlined |
| `client/src/lobby/LobbyDomView.ts` | the top bar's two slots in the lobby's audit list | — |
| `client/src/ui/topbar/TopBarDomView.ts` | the menu button's name: "Settings" | it said "Menu" |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 55 · step 55's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root: `pnpm -r build`, then `pnpm slot`, `pnpm platform`, `pnpm dev`.

| try this | what should happen |
|---|---|
| screenshot the top bar in the lobby and in the game, and compare them | every piece in the same place; the balance centred on the same point; the digits' edges differ slightly (two text engines, above) and home is greyer in the lobby |
| open `http://localhost:5173/synth-run?debug=layout` | the four reserved slots outlined, two in each bar, touching nothing |
| **break it:** in `client\src\core\layout.ts` change `{ x: 438 - 22, y: 33 - 22` to `{ x: 438 + 40 - 22, y: 33 - 22` | the page fails at load: "the top bar reserved slot 1 … overlaps the store …". With `+ 20` it still loads, because 10 px are left. Undo it |
| **break it:** in `CHROME_ART` change `'topbar.store': { width: 200` to `width: 210` | the page fails at boot: "CHROME_ART has gone stale against the manifest … topbar.store …". Undo it |
| press `i` in the game with the browser console open | one line, "[bar] info pressed — inert until the paytable (step 58)", and nothing else |
