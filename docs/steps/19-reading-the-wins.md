# Step 19 — Reading the wins

**§13 row 19:** *"Total in the win box; one static overlay drawn from a `lineWin` event's `cells`. No
cycling."* Learning goal: *that the presentation imports nothing from the maths.* Done-when:
*"deleting every paytable import from the presentation folder breaks nothing, because there
wasn't one."*

**No cycling, no timer, no Stage A or B, no loss messages, no rollup, no `fitText`, no handler
registry, no `PRESENTATION_DONE` firer.** Autoplay still stalls on a win (debt 26), and that was
re-measured this step.

---

## 0 · THE REPORT, BEFORE ANY CODE

### (a) What the win box showed, and where

`client/src/game/GameScene.ts:81` — `const IDLE_MESSAGE = 'PRESS SPIN TO PLAY';` — drawn by
`idleMessage()` as a `BitmapText` from `bitmapfont.bold` at size 20 (`IDLE_MESSAGE_SIZE`),
centred on `bar.winBox`'s measured bounds. It is 198 of the box's 320 px (197.5 measured this step).

`layout.game.winBox` is `{ x: stage.width / 2, y: stage.height − GAME_BOTTOM_BAR_HEIGHT / 2 }` =
**(590, 761)**. It is design brief §1.5 item 3 ("320 × 50, centred in the bar"), stored at the
asset's own [0.5, 0.5] anchor, so the box's size cancels and does not appear in the layout. It was
cross-checked against `tools/assetgen/mock.py`'s `game_screen()`, which blits `bar.winBox` centred
at (590, 761).

### (b) The two assets, from `client/public/assets/manifest.json`

| id | w × h | anchor | atlas | note |
|---|---|---|---|---|
| `bar.winBox` | 320 × 50 | [0.5, 0.5] | `shell` | "FIXED SIZE - one line of text only" |
| `overlay.winFrame` | 178 × 180 | [0.5, 0.5] | `shell` | "drawn over a winning cell; centre is transparent" |

Both are in the shell atlas, which is already loaded, so **this step downloads nothing.**

### (c) The cell arithmetic, and whether §D's check is real

`core/layout.ts`: `CELL = { width: 178, height: 180 }`, `CELL_GAP = 6`. Five columns are
5 × 178 + 4 × 6 = **914**; three rows are 3 × 180 + 2 × 6 = **552**. That leaves 2 px of slack in the
916 × 554 grid area, and `GRID_CLOSES` checks it at load. Column centres are
**[222, 406, 590, 774, 958]** and row centres **[235, 421, 607]**; both lists are written out in the
layout and compared against the derivation.

**Is the layout's cell derived from the design brief, or from the art? From the BRIEF.**
`layout.ts:444` cites design brief §3, *"Symbol cell 178 × 180, 6px gap"*, and says in so many
words that there is no manifest entry to read it from. The art's 178 × 180 is a **separate literal**
in `tools/assetgen/manifest.py:62`. Neither reads the other, so comparing them is two transcriptions
of one design number meeting, **not** the tautology machine `gameRegions.ts` warns about (a
rectangle built from the art's own size). **The check is real.** It catches an artist delivering a
frame at the wrong size. It is also not new: `gameRegions.ts` has audited the fifteen cells against
`overlay.winFrame` since step 07.

### (d) `core/money.ts` as it stands

`formatCoins(coins)` only, with the locale pinned to `en-US` for §9.5's commas everywhere, no
abbreviation, and a throw on a non-integer. `fitText` is deferred to step 21. **Unchanged this step.**

### (e) The canonical spin's real payload

Forced `[25,23,26,19,18]` at bet level 2 (total bet 20,000), straight from the platform:

```
reelStops [25, 23, 26, 19, 18]  totalWin 940000  balanceAfterBet 49980000  balance 50920000
  [0] lineWin line  1  10   x3  mult  2  cells [[0,1],[1,1],[2,1]]                win  40,000
  [1] lineWin line  2  K    x5  mult 15  cells [[0,0],[1,0],[2,0],[3,0],[4,0]]    win 300,000
  [2] lineWin line  8  K    x3  mult  2  cells [[0,0],[1,0],[2,1]]                win  40,000
  [3] lineWin line 12  K    x3  mult  2  cells [[0,0],[1,1],[2,1]]                win  40,000
  [4] lineWin line 13  PIC3 x3  mult  5  cells [[0,2],[1,1],[2,1]]                win 100,000
  [5] lineWin line 14  K    x3  mult  2  cells [[0,0],[1,1],[2,0]]                win  40,000
  [6] lineWin line 34  K    x3  mult  2  cells [[0,0],[1,1],[2,0]]                win  40,000
  [7] lineWin line 38  K    x3  mult  2  cells [[0,0],[1,0],[2,1]]                win  40,000
  [8] lineWin line 49  K    x5  mult 15  cells [[0,0],[1,0],[2,1],[3,0],[4,0]]    win 300,000
  sum of win fields 940,000   events 9
```

**The sum equals the total, and that is exactly why test A cannot use this payload.** A
presentation that summed the `win` fields would print 940,000 here and pass.

### Three things found during the report, and how each was settled

1. **§1.7's `WIN` label.** The design brief says "`WIN` label above the amount", and in the same
   paragraph "one line only". The step spec and ARCHITECTURE §11.2 give only the amount. **Owner's
   ruling: amount only.** The label is recorded as debt 35.
2. **§B's grep fails as written.** `client/src/game/SlotModel.ts:85` imports `window` from
   `@rfs/math-engine`. That was deliberate at step 13: it is the MODEL turning stops into symbol
   ids, not the presentation. **Owner's ruling: run the grep unedited, show the hit, then grep the
   presentation files.** The folder is not §12.3's boundary; that is debt 34.
3. **§E's stop set.** The spec says "the stop set §18's test E established pays 0 across 0 lines",
   but step 18's test E forced `[25,23,26,19,18]`, which is the 940,000 win. The set that pays 0 on
   all fifty lines is **`[5,4,7,6,2]`**, proved by step 10's `realData.test.ts`. That set was used.

---

## 1 · WHAT WAS BUILT

### New files — one line each

| file | what it is, today and later |
|---|---|
| `client/src/game/payloadEvents.ts` | §12.4's dispatch: a `switch` on `event.type` that keeps the `lineWin`s in payload order. Its `default` branch **throws in development and logs in production**. It returns `result.totalWin` copied, never summed. Pixi-free, and it imports one contracts type. **Later:** the switch becomes §12.4's registry when a second event type exists. It is its own file because it is the one place the presentation reads the events, and §12.3's line is easiest to audit when that place can be read alone. |
| `client/src/game/WinOverlay.ts` | Fifteen `overlay.winFrame` sprites on **one** Texture, built with the scene and toggled by `visible`. `frame(cells)` positions them from `layout.game.columnCentres` / `rowCentres` and nothing else, at scale 1. `clear()` hides them. **Later:** step 20 calls the same two methods from a clock for Stage A (the union) and Stage B (one line at a time); this file never owns a clock. It is its own file for `ReelView`'s reason: it owns a pool and a shared Texture and has its own `destroy`. |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/game/GameScene.ts` | The overlay is built and inserted at **stage index 2**: above the reels, below the top bar, a sibling of the reels and outside every reel mask. The win box's `BitmapText` is kept as a handle. New `showWin(totalWin, cells)` (box ← `formatCoins(totalWin)`, frames ← cells), `clearWin()`, `frameCells(cells)` (debug), `winOverlay()` and `winBoxText()` (debug). `destroy` destroys the overlay by its own method before `root`. | Nothing could put a total or a frame on screen. |
| `client/src/game/GameScreen.ts` | **`EVALUATING`** runs `readWins(result)` on every result (so an unknown event is refused on a loss as much as a win), and `WINS_FOUND` is now decided by **`lineWins.length`** instead of `events.length`. **`PRESENTING`** got its first entry work, `#present`, which shows the total and event 0's cells. **`SPINNING`** clears the win on the press, before the reels move. New `window.win` debug handle; `teardown` nulls it. | With `events.length`, a production payload carrying only an unrecognised event would enter `PRESENTING` with nothing to frame. |

`core/money.ts`, `core/layout.ts`, `transitions.ts`, `SpinFsm.ts`, `Autoplay.ts`, `ReelSpin.ts`, the
math JSON and the manifests were not touched. **No coordinate was added anywhere**: every frame
position is a lookup into `layout.game.columnCentres[reel]` / `rowCentres[row]`.

### What the box shows, and when

| moment | box | frames |
|---|---|---|
| entry, never spun | `PRESS SPIN TO PLAY` (§1.7) | none |
| entering `PRESENTING` | `formatCoins(totalWin)`, e.g. `940,000` | event 0's cells |
| the next press (entering `SPINNING`) | **empty**, if a win was showing | none |
| a loss | **left exactly as it was** | none |

**The empty box after a win is deliberate.** Going back to `PRESS SPIN TO PLAY` would claim a game
that has never been spun. §1.7's rotating loss messages are **step 20's**, and building them here
would make row 20's loss-message test pass before step 20 runs. So after a win and then a loss, the
box stays empty until step 20. That's not an unfinished corner; step 20 is where it gets filled.

---

## 2 · THE TWO RULINGS

**1 · §12.4's handler registry is NOT built. The dev throw is.** There is exactly one event type.
CLAUDE.md: a mechanism built before two real cases exist to compare is a guess, and a registry is on
its explicit "do not" list. The valuable half of §12.4 — *"a mistyped event name must not become a
feature that silently does nothing"* — is a `default:` branch. **The registry arrives with the
second event type** (§9.7's `levelUp` is the obvious one), designed against two real events instead
of one imagined one.

**2 · The overlay frames the FIRST `lineWin` event.** `events` is §12.2's ordered list, line 1 first.
"The biggest" would mean comparing `win` values, which is arithmetic on money in the presentation.
`window.win.frame(n)` frames any other event for inspection. **It is not cycling**: nothing calls it
on a clock.

---

## 3 · ACCEPTANCE — raw output

The harness drove the real `intentFor` → `perform` path through `window.controls.gesture` and
measured frames off the sprites' own bounds. Where the Browser pane went hidden and Pixi's ticker
stopped, the spin clock was driven by `window.motion.manual` / `step`.

### A · §12.3's hard rule, the strong version — THE STEP

**The fabricated payload**, which matches no payline and has a `totalWin` that is not its events' sum:

```json
{"totalWin":777777,"events":[
  {"type":"lineWin","line":50,"symbol":"Q","count":3,"mult":1,"cells":[[0,0],[2,2],[4,1]],"win":1000},
  {"type":"lineWin","line":1,"symbol":"K","count":3,"mult":1,"cells":[[0,1],[1,1],[2,1]],"win":2000}]}
```

`[[0,0],[2,2],[4,1]]` is reels 1, 3 and 5. A real `lineWin`'s cells are always the first `count`
reels in a row, starting at reel 1, so **no winning line can have this shape.** Line 50 does not pay a Q there either. The sum
of the `win` fields is **3,000**; `totalWin` is **777,777**.

Pushed through `window.win.present`, which calls the **same `#present`** the machine's `PRESENTING`
entry calls:

```
box                         "777,777"            ← totalWin, NOT the 3,000 sum
frames (measured)           (222,235) 178x180 scale 1
                            (590,607) 178x180 scale 1
                            (958,421) 178x180 scale 1
expected (§3's centres)     (222,235)  (590,607)  (958,421)
framesExactlyAtThoseCells   true
```

Screenshot taken: frames on the top-left K, the bottom-middle PIC1 and the right-middle Q, and the
box reading **777,777**.

**Shown able to fail.** `#present` was temporarily changed to sum the events' `win` fields: the box
read **`3,000`** and the check failed. On the real canonical payload the same broken presentation
prints 940,000 and **test C would still pass**, which is exactly the point of A. The change was
reverted from a saved copy; `TEMPORARY` grep: 0.

### B · The grep, unedited

```
$ grep -rnE "@rfs/math-engine|paylines\.json|paytable\.json|reelStrips\.json" client/src/game/ client/src/ui/
client/src/game/GameScreen.ts:1628:   * else — `@rfs/math-engine`'s `Grid`, `SlotModel.gridAt`, `ReelView` — is
client/src/game/SlotModel.ts:85:import { window as windowOf } from '@rfs/math-engine';
client/src/game/SlotModel.ts:344:   * IT DOES NOT CALL `@rfs/math-engine`'s `window()` — that function returns a
client/src/game/SlotModel.ts:373:   * RETURNS `[reel][row]`, which is `@rfs/math-engine`'s own `Grid` convention
client/src/game/SlotModel.ts:389:   * IT CALLS `@rfs/math-engine`'s `window()` AND DOES NOT REIMPLEMENT §8.2.
client/src/game/SlotModel.ts:415:          `declares ${String(reels)} reels. config.json and reelStrips.json disagree, and the ` +
client/src/game/SlotModel.ts:447:   * `reelStrips.json` by set name so that a free-spins reelset later is a new
(exit 0)

$ grep -rnE "^import .*(@rfs/math-engine|paylines|paytable|reelStrips)" client/src/game/ client/src/ui/
client/src/game/SlotModel.ts:85:import { window as windowOf } from '@rfs/math-engine';
(exit 0)

$ grep -rnE "@rfs/math-engine|paylines\.json|paytable\.json|reelStrips\.json" client/src/ui/ client/src/game/{GameScene,GameScreen,ReelView,ReelSpin,WinOverlay,payloadEvents,SpinButtonIntents,Autoplay,gameRegions}.ts | grep -E ":[0-9]+:import"
(exit 1)          ← zero results
```

**Read it as it is.** The first two greps are exactly what was specified, and they hit. The one
**import** is `SlotModel.ts:85`, the model's §8.2 windowing, added at step 13 on purpose (see §0).
Every other hit is a comment or an error string. The third grep covers every presentation file and
finds **no import at all**. `evaluateSpin` is still absent from every built chunk (§J). No
presentation file opens the paytable, the payline table or the strips. `SlotModel`'s own
`window()` import is not a presentation import; that the two share a folder is debt 34.

### C · The canonical win — 940,000 across nine lines

```
state PRESENTING   box "940,000"  (before the spin: "PRESS SPIN TO PLAY")   totalWin 940000   events 9
on landing — event 0:
  (222,421) 178x180 scale 1/1 masked false
  (406,421) 178x180 scale 1/1 masked false
  (590,421) 178x180 scale 1/1 masked false          onEvent0Cells: true
```

All nine, stepped through by `window.win.frame(n)`:

| n | line | symbol | cells | frames measured on screen | |
|---|---|---|---|---|---|
| 0 | 1 | 10 | `[[0,1],[1,1],[2,1]]` | (222,421) (406,421) (590,421) | ✓ |
| 1 | 2 | K | `[[0,0],[1,0],[2,0],[3,0],[4,0]]` | (222,235) (406,235) (590,235) (774,235) (958,235) | ✓ |
| 2 | 8 | K | `[[0,0],[1,0],[2,1]]` | (222,235) (406,235) (590,421) | ✓ |
| 3 | 12 | K | `[[0,0],[1,1],[2,1]]` | (222,235) (406,421) (590,421) | ✓ |
| 4 | 13 | PIC3 | `[[0,2],[1,1],[2,1]]` | (222,607) (406,421) (590,421) | ✓ |
| 5 | 14 | K | `[[0,0],[1,1],[2,0]]` | (222,235) (406,421) (590,235) | ✓ |
| 6 | 34 | K | `[[0,0],[1,1],[2,0]]` | (222,235) (406,421) (590,235) | ✓ |
| 7 | 38 | K | `[[0,0],[1,0],[2,1]]` | (222,235) (406,235) (590,421) | ✓ |
| 8 | 49 | K | `[[0,0],[1,0],[2,1],[3,0],[4,0]]` | (222,235) (406,235) (590,421) (774,235) (958,235) | ✓ |

The box read `940,000` throughout. Screenshots taken of **event 1** (the whole top row of Ks framed)
and **event 4** (line 13: bottom-left PIC3, then the two WILDs on the middle row). Events 5 and 6 have
identical cells (lines 14 and 34 cross the same three cells), as do 2 and 7.

### D · The frame is not scaled

§0(c) found the check real, so here it is. **Art:** `overlay.winFrame` 178 × 180 (manifest, written
by `tools/assetgen/manifest.py`). **Layout:** `game.cell` 178 × 180 (design brief §3, written in
`core/layout.ts`). Two independent sources, and they agree. Every frame measured in A and C is
**178 × 180 at scale 1 / 1**, with `masked: false` (no ancestor of any frame has a mask; walked, not
assumed).

### E · A loss shows no frames and does not touch the box

`[5,4,7,6,2]` — `totalWin 0`, `events 0`:

```
from entry:          before "PRESS SPIN TO PLAY"   after "PRESS SPIN TO PLAY"   identical true   frames 0   IDLE
after a cleared win: before ""                     after ""                     identical true   frames 0
```

### F · The overflow point, measured — **10²¹**

`bitmapfont.bold` at size 20. Digits are 13.44 px each, and each comma adds about 5.6:

```
               9,007,199,254,740,991   (Number.MAX_SAFE_INTEGER)   243.13 px
         100,000,000,000,000,000,000                               315.94 px
       1,000,000,000,000,000,000,000   (10^21)                     335    px   > 320 OVERFLOWS
```

**The first total that overflows the 320 px box is 10²¹ (22 digits, 335 px).** Every amount that can
be an exact integer coin count fits, the widest at 243 px, which leaves 77 px spare. Not fixed; step 21's `fitText` owns
this, and it is debt 33 beside item 6. (Measured against the box's full 320 px; the art's usable
interior is somewhat narrower.)

### G · The unknown event throws — and the production path logs and continues

**Development:**

```
window.win.present({ totalWin: 0, events: [{ type: "levelUp", from: 4, to: 5 }] })
→ Error: [events] the spin result carried an event of type "levelUp", which nothing in the client
  handles ({"type":"levelUp","from":4,"to":5}). §12.4: a mistyped event must not become a feature
  that silently does nothing. Either the server is newer than this client, or the name is wrong. The
  handler registry that would route it arrives with the second real event type — see docs/decisions.md.
```

A **real** spin whose response had a `levelUp` appended threw at `EVALUATING` (an unhandled
rejection carrying the same message) and the machine stopped there. That's §12.4's development
posture, loud by design; leaving the game recovers.

**Production** — `vite build` served by `vite preview` (no `/@vite/client`, `window.spinSource`
absent, which is DEV-only):

```
direct present(levelUp + one lineWin):   threw null · logged "[events] … levelUp …" · box "1,234" · frames (222,421) (406,421) (590,421)
a real spin with levelUp appended:       logged once · STOPPING → EVALUATING → WINS_FOUND → PRESENTING
                                         5 line wins read (of 6 events) · box "320,000"
```

It logs, skips the unknown event, and presents everything it does understand.

### H · Clearing — on the press, not on the landing

Sampled from **inside** each notification, by a listener subscribed after the effects subscriber:

```
(landed)                               PRESENTING frames 3  box "940,000"
PRESENTING -SPIN_PRESSED-> SPINNING    frames 0   box ""    reelsSpinning true    ← cleared ON THE PRESS
SPINNING   -READY_TO_STOP-> STOPPING   frames 0   box ""    reelsSpinning true
STOPPING   -REELS_LANDED-> EVALUATING  frames 0   box ""    reelsSpinning false
EVALUATING -NO_WINS-> IDLE             frames 0   box ""    reelsSpinning false
```

### I · Teardown — ten laps, each landing the canonical win

```
lap  1 | pool 15 sprites 1 texture | frames shown 3 | displayObjs 89 → 89 across the win | shared 7/7 | ticker 3 | box 940,000 | after exit: game null win null fsm null canvas 0
   …    (laps 2–9 identical)
lap 10 | pool 15 sprites 1 texture | frames shown 3 | displayObjs 89 → 89 across the win | shared 7/7 | ticker 3 | box 940,000 | after exit: game null win null fsm null canvas 0

overlay Texture: destroyed false while mounted, destroyed TRUE after exit
```

`displayObjs 89` is step 18's 73 plus the overlay's container and fifteen frames. **The same number
before and after the win lands** means nothing was created when it landed. `shared 7/7` means the
shell atlas the frames borrow from survived every exit.

### J · Still true

```
pnpm -r build        exit 0
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/    0 changes

THE CHUNK SPLIT (production build):
  entry index-*.js 36,748 bytes   "pixi" FALSE · "holdFill" FALSE · "rfs-debug-fsm" FALSE · "evaluateSpin" FALSE
                                  "SPIN_PRESSED" TRUE · "nothing in the client handles" TRUE (the dispatch is Pixi-free)
                                  "winOverlay.frame" FALSE · "overlay.winFrame" FALSE   (only the debug method's NAME is in it)
  GameScene chunk                 "holdFill" TRUE · "winOverlay.frame" TRUE · "overlay.winFrame" TRUE
  25 chunks

regions                  lobby 7 · game 21 · window.sessionOpens() === 1
7 × 11 matrix            13 accepted / 64 ignored
assertIsRow              0 fires on this session's measurement page
autoplay on losses       6 SPIN_PRESSED → 6 POSTs → 6 rounds SETTLED (platform log)   N / N / N
autoplay on a win        still stalls in PRESENTING (debt 26 open)
STOP during autoplay     one tap → {event: STOP_PRESSED, autoplay: false}; landings 1144 × 5; grid == payload; 0 posts after
turbo                    setTurbo(true) → 0.71 ; setTurbo(false) → 1
hold boundaries          release at 599 ms → a tap (autoplay false, 1 post)
                         601 ms: the hold was seen by 607 ms (timer jitter) → autoplay true, 1 post; release adds none
```

---

## 4 · THE DEBT LIST

**Carried forward, unchanged:**

| # | item |
|---|---|
| 1 | `lobby.tile.placeholder` should lose its baked text, and the placeholder symbol art its baked id labels. |
| 2 | `?debug=` does not survive a navigation. |
| 3 | The ten-lap tables' canvas pixel hash measures a cleared framebuffer. |
| 4 | Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache. |
| 5 | The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does. |
| 6 | Pixi 8.20.1's `BitmapText` bounds are displaced upward. A note for step 21. |
| 7 | The grid will have two sources of truth — `config.json` and §12.5's manifest. |
| 8 | `tools/math-validate` is not typechecked by `pnpm -r build`. |
| 9 | `tools/assetgen/mock.py`'s win frames highlight three different symbols. |
| 10 | The startup gate does not survive deployment. |
| 11 | The platform proxy has no upstream timeout. Step 23. |
| 12 | Two concurrent spins from one session with different `clientRoundId`s can race the wallet. |
| 13 | A recorded seed does not pin the maths it was rolled against. |
| 14 | The placeholder paytable pays back more than it takes. |
| 15 | The maintenance pass's record is `docs/decisions.md` alone. |
| 16 | The control-character guard was not built. |
| 17 | §7.1's "the swap touches exactly one file" is true for slot traffic and not for the socket. |
| 18 | The blur sheet is downloaded on every game entry. |
| 19 | Four timing numbers are not §11.3's. |
| 20 | A failed spin runs the full 3.4 s profile before the reels come back. |
| 21 | A backgrounded tab freezes a spin mid-flight. |
| 23 | `ERROR` is terminal; the only way out is to leave the game. |
| 24 | §13 row 17's done-when contradicts §10.1.1. |
| 25 | `CLAUDE.md`'s footer still reads "Current step: 09 — The math data." |
| 26 | Autoplay stalls in `PRESENTING` on the first win. Step 20. **Re-measured this step: still stalls.** |
| 28 | §11.1's "~0.2 s" for a STOP is 0.55 s when STOP and the answer land together. |
| 29 | The slam reschedule changes every on-screen symbol in one frame. |
| 30 | A thrown schedule leaves `ReelSpin` half-applied. |
| 31 | `enablementFor`'s `spin` column is a second hand-written list for the question §10.4's table answers. |

Closed earlier: 22 (step 18), 27 (the STOP amendment), 32 (run-to-completion).

**Added by this step:**

| # | item |
|---|---|
| **33** | **THE WIN BOX OVERFLOWS AT 10²¹** (22 digits, 335 px at size 20). Every exact-integer coin amount fits (`MAX_SAFE_INTEGER` is 243 px), so it is unreachable with honest money, but the box does not fit its text, and nothing stops a larger integer: `formatCoins` accepts any `Number.isInteger`, including values above 2⁵³ that are not exact coin counts. Beside item 6, for step 21's `fitText`. |
| **34** | **THE FOLDER IS NOT §12.3's BOUNDARY.** `client/src/game/` holds the presentation and the model (`SlotModel.ts`, whose `window()` import from `@rfs/math-engine` is §8.2's windowing, added deliberately at step 13). A grep over the folder hits it; a grep over the presentation files does not. Moving `SlotModel` out would make the folder the rule; that is a refactor for its own session. |
| **35** | **§1.7's `WIN` LABEL IS NOT SHOWN.** The brief asks for "`WIN` label above the amount" and "one line only", and the 320 × 50 box cannot do both. Owner's ruling: amount only. It needs art (a label baked into the box) or a design change. |
| **36** | **IN DEVELOPMENT, AN UNKNOWN EVENT STOPS THE MACHINE IN `EVALUATING`.** The throw happens inside a notification, so the round never reaches `NO_WINS`/`WINS_FOUND`, and the only way out is leaving the game (like item 23). That's §12.4's dev posture working as intended, and production is unaffected (it logs and carries on), but it is a dead end in dev. |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm -r build && pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm dev
```

Open `http://localhost:5173/dragon-run`. Stop everything with `lsof -ti:4000,4100,5173 | xargs kill`.

### 1 · Win, and read the box
In the console: `window.spinSource.debugForceOffsets([25,23,26,19,18])`, then press SPIN. The box
reads **940,000** and three frames sit on the middle row's `10 10 10` (line 1).

### 2 · Walk the nine lines
`window.win.reading()` lists them. `window.win.frame(1)` frames the whole top row;
`window.win.frame(4)` frames line 13. Nothing moves on its own; that's step 20.

### 3 · Lie to the presentation (test A)
```js
window.win.present({ totalWin: 777777, events: [
  { type: 'lineWin', line: 50, symbol: 'Q', count: 3, mult: 1, cells: [[0,0],[2,2],[4,1]], win: 1000 },
  { type: 'lineWin', line: 1,  symbol: 'K', count: 3, mult: 1, cells: [[0,1],[1,1],[2,1]], win: 2000 } ] })
```
Three frames on cells no payline joins, and a box that says 777,777, which is what it was told.

### Things worth trying to break

| try this | what should happen |
|---|---|
| In `GameScreen.#present`, replace `wins.totalWin` with a sum of `wins.lineWins`' `win` fields | Test C still reads 940,000. **Test A** now reads 3,000. That gap is the whole reason A exists. |
| Press SPIN while a win is showing | The frames and the total disappear the moment you press, before the reels have moved far. |
| `window.spinSource.debugForceOffsets([5,4,7,6,2])` then SPIN | A loss: no frames, and the box does not change. |
| `window.win.present({ totalWin: 0, events: [{ type: 'levelUp', from: 4, to: 5 }] })` | Throws, naming `levelUp`. In a production build it would log instead. |
| `window.win.present({ totalWin: 1e21, events: [] })` | The total spills out of the box (debt 33). `1e20` still fits. |
| Hold SPIN for a second on a winning stop set | Autoplay stops on the win and the console says why. Debt 26, still open. |
| Leave and re-enter ten times | `window.win.counts()` is `{ sprites: 15, textures: 1 }` every time. |

---

## NOT DONE HERE

No cycling, no timer of any kind, no Stage A, no Stage B, no union of `cells`, no icon lighting, no
loss messages, no autoplay variant, no `PRESENTATION_DONE` firer, no rollup, no counters, no flash,
no `fitText`, no handler registry, no bet stepper, no optimistic debit. No new rows in
`transitions.ts`. Debt 26 and 31 untouched. No edits to ARCHITECTURE.md, ERRATA-design-brief.md,
CLAUDE.md, the math JSON or the manifests.

**Step 20 is the next session.**
