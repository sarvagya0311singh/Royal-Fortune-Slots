# Step 20 — Win presentation

**§13 row 20:** *"Stage A, Stage B looping, the autoplay variant, turbo scaling, loss messages."*
Learning goal: *how much of the feel comes from the rollup and the line cycle rather than the
maths.* Done-when: ***"Turbo shortens the whole presentation; autoplay never gets stuck on a win."***

**Written across two sessions.** The first wrote the code and stopped before measuring, because
the owner's own servers were holding the ports. The second ran the acceptance and wrote this
record, and **changed no code**: every test passed against the code as written, and the only
edits were the two deliberate breaks in test C and the debug `step` probe, both reverted.
`TEMPORARY` markers under `client/src`: **0**.

**It stayed one step.** CLAUDE.md rule 1 allowed a split after Stage A, the counter and the loss
messages. It was not needed: Stage B and the autoplay variant are two phases of the same
sequencer, not a second mechanism.

**No `fitText`, no tabular figures, no gold glow, no neutral pop, no debit count-down, no big-win
tiers, no new rows in `transitions.ts`, no `Graphics` highlight.**

---

## 0 · THE REPORT, BEFORE ANY CODE

**(a) The pool.** `WinOverlay` holds fifteen `overlay.winFrame` sprites on one Texture, built once
with the scene. `frame(cells)` positions them at `layout.game.columnCentres[reel]` /
`rowCentres[row]` and shows exactly those; `clear()` hides all fifteen. **Fifteen is exactly right
for Stage A:** the union of every `lineWin`'s `cells` is a subset of the 5 × 3 grid, so it can never
need a sixteenth.

**(b) There is no lit-symbol art.** The shell manifest has 29 ids and the game manifest 24, and
nothing among them is a glow, a dim, a lit variant or a banner. The only highlight is
`overlay.winFrame` ("drawn over a winning cell; centre is transparent"). **Stage A's "lights up"
IS the frame on the union**, and that is the design, not a shortcut. No `Graphics` highlight was
drawn.

**(c) The balance.** It was applied at `EVALUATING` as `this.#onServerBalance(result.balance)` →
`model.balance`, behind the landing (step 16's placement, which step 19 did not touch).
`balanceAfterBet` had **no reader**; the comment beside it predicted step 21.

**(d) `timing`**, quoted: `stageA: 900`, `stageB: 900`, `autoPause: 600`,
`rollup: { credit: 500, debit: 250 }`, `flash: { credit: 500, debit: 250 }`,
`timeScale: { normal: 1.0, turbo: 0.71 }`. **Turbo's boolean** is `let turbo` on `GameScreen`. The one
multiplier it sets is `ReelSpin.#timeScale`, through `scene.motion().timeScale(...)`.

### Three questions asked before any code, and the owner's rulings

1. **Row 21's done-when clashes with ruling 2.** Row 21 includes *"a second win arriving mid-rollup
   jumps to the target instead of queueing"*, which is §9.6's rule 2, and ruling 2 builds it here.
   **Ruling: build it, and record the overlap.** Step 21 must re-measure that clause against the
   counter with its flashes attached; its `fitText` clause still fails until then. Debt 37.
2. **Where `autoPause` sits.** The brief's order ("`PRESENTATION_DONE`, then `autoPause`") would put
   the wait inside `Autoplay.ts`, whose header promises it does not change for step 20. **Ruling:
   the presentation waits, then fires `PRESENTATION_DONE`.** Stage A (900) → `autoPause` (600) →
   `PRESENTATION_DONE` → `IDLE` → autoplay fires at once. Both orders satisfy "after Stage A, before
   the next spin"; this one keeps every presentation timer on one clock with one owner.
3. **When the model becomes `balance`.** **Ruling: at Stage A's start.** The model takes the
   server's `balance` immediately, while the Pixi bar's text rolls toward it through a
   display-only hold. The model only ever holds server numbers, and leaving mid-rollup cannot lose
   the win (verified, test I).

---

## 1 · WHAT WAS BUILT

### New files — one line each

| file | what it is, today, later, and why it is its own file |
|---|---|
| `client/src/core/counter.ts` | **§9.6's money counter.** A number that eases toward a TARGET (always the latest server number, never a delta) over a FIXED duration, is interruptible and never queued, and reports only when its displayed INTEGER changes. That last property is the one place its owner formats (§9.5). **Today:** the win box and the balance each have one, advanced from one clock. **Later:** step 21 hangs the glow, the pop and the debit count-down on it. **Kernel**, because it names no game, pill or box, and it has two callers now and a third scheduled. |
| `client/src/game/WinPresentation.ts` | **§11.2's sequencer.** Stage A (the union lit, both counters rolling 500 ms, a 400 ms hold), Stage B (one line per `stageB`, looping forever, manual only), the autoplay variant (`autoPause`, then `PRESENTATION_DONE`), and the deterministic loss rotation. **It owns no timer**: it is told the time by the scene, in milliseconds already divided by the reels' multiplier. **Later:** big-win tiers (§10.5, "a phase inside `PRESENTING`") would be another phase here, when art exists. **Its own file and Pixi-free** because it is decision-making, not drawing. It draws through a four-method `PresentationSurface`, reads only payload fields, and imports no maths. |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| **`client/src/core/money.ts`** (+13 lines, 1,917 → 2,400 bytes) | **A debug call counter and nothing else.** `let formatCalls = 0`, incremented on each `formatCoins` call, and `export function formatCoinsCalls()`, read through `window.slotStats()`. `formatCoins`'s behaviour is byte-for-byte unchanged. **It is not step 21's work arriving early**: no `fitText`, no tabular figures, no second formatter. It exists because §9.5's "never call the formatter inside the ticker" is otherwise a claim nobody can check, and test G counts it. It was not in the brief's list and it should have been recorded; this is that record. | Test G could only reason about how often the formatter runs, not count it. |
| `client/src/ui/topbar/TopBarPixiView.ts` (not listed in this session's brief; changed all the same) | `holdBalance(coins \| null)`: a **display-only** override of the balance text. While held, `render(state)` updates everything except the balance text; releasing shows the model's number again. | The rollup would have needed the MODEL to hold in-between numbers the server never sent, or the text would have shown the final balance before the count-up. |
| `client/src/game/GameScene.ts` | Step 19's `showWin` / `frameCells` / `clearWin` are replaced by `presentationSurface()` (frames, box text, balance hold). There is **one** new ticker listener, which calls the attached presentation with `app.ticker.deltaMS / motion.timeScale()`, reading the multiplier on every tick. `setPresentationClock(fn \| null)`, and a scene-level `step(ms)` that advances the reels AND the presentation together. The listener is removed in `destroy`. | The stages had no clock, and a manual `step` would have frozen them while the reels moved. |
| `client/src/game/GameScreen.ts` | `EVALUATING` **snaps the model to `balanceAfterBet`** (its first reader). On a loss it then writes `balance` and calls `presentation.loss()`. `PRESENTING` → `presentation.present(wins, {balanceAfterBet, balance})`. **`SPINNING` and `IDLE`** → `presentation.end()`, which lands money in flight, clears the frames and empties the box. The presentation is created with `autoplay()`, `presentationDone()` (→ `fsm.send('PRESENTATION_DONE')`) and `commitBalance` (→ `#onServerBalance`), and is **destroyed in `teardown` before the machine** because it is the one thing that sends from outside a notification. `window.motion.step` → `scene.step`. `window.win` gained `state()`, `present` accepts optional balances, and step 19's `frame(n)` was **removed** (Stage B now frames every line; a second writer would fight it). `window.slotStats()` gained `formatCoinsCalls`. | Stage A, Stage B, the autoplay variant, the snap-and-roll and the loss messages had no wiring. |
| `client/src/game/Autoplay.ts` | **No behaviour change.** Step 19's stall `console.info` was removed, as its own comment instructed ("remove this line when step 20 builds the firer; it will then be describing something false"), and the header's stall section was relabelled as the record of why it was correct for steps 18–19 (rule 4: kept, not deleted). | The console would have announced a stall that no longer happens. |

`core/timing.ts`, `transitions.ts`, `SpinFsm.ts`, `ReelSpin.ts`, `WinOverlay.ts`, `payloadEvents.ts`, the
math JSON and the manifests were not touched.

### The single turbo source

`ReelSpin.#timeScale`. `GameScreen`'s turbo boolean sets it; the reels divide by it; and the
scene's presentation tick divides by **the same field, read on every tick**, so there is no copy.
Test F sets the multiplier directly, bypassing the turbo flag, and every stage and the reels move
together.

### The Stage A split is derived, not written twice

`ROLL_MS = timing.rollup.credit` (500) and `HOLD_MS = timing.stageA − timing.rollup.credit` (400).
The file refuses to load if `stageA ≤ rollup.credit`.

---

## 2 · THE THREE RULINGS

**1 · The balance rolls from `balanceAfterBet` to `balance`, both the server's.** `EVALUATING`
snaps the model to `balanceAfterBet`. Stage A holds the text on it, writes `balance` into the model,
and rolls the text to `balance`. **Never `current + totalWin`**: it gives the same answer on every
honest payload, which is exactly why it would be a bug nobody could see. Test C hands in a payload
where it doesn't. **This is `balanceAfterBet`'s first reader**; steps 16 and 19 predicted step 21,
and §11.2 puts the rollup here.

**2 · The counter is this step's; the money display is step 21's.** §9.6's three rules, built:
toward a target, interruptible, eased over a fixed duration. Plus §9.5's format-on-change. Not
built: `fitText`, tabular figures, the glow, the pop, the debit count-down.

**3 · `PRESENTATION_DONE` fires only in autoplay.** One conditional firer inside the presentation,
at the end of `autoPause`, and only if autoplay is still running when asked. In manual play
`PRESENTING` loops Stage B forever. **This closes debt 26** (test A).

---

## 3 · ACCEPTANCE — raw output

**The harness.** The Browser pane was hidden, so Pixi's ticker was not running. Every run was
driven by `window.motion.step`, which after this step advances the reels and the presentation by
the same delta. That is the game's own clock, driven by hand, not a replacement for it.
Everything else is the real `intentFor` → `perform` path through `window.controls.gesture`, real
HTTP, and the platform's own log.

### A · Autoplay through wins — THE STEP

**First run** (the only input: one hold to start, one tap to finish):

```
SPIN_PRESSED 18 · HTTP POSTs 18 · wins 6 · losses 12 · PRESENTATION_DONE 6 · assertIsRow fires 0
per spin: WLWLWWLLLLLLLLWWLL   final IDLE, autoplay false

a WINNING spin:  IDLE -SPIN_PRESSED-> SPINNING -READY_TO_STOP-> STOPPING -REELS_LANDED-> EVALUATING
                 -WINS_FOUND-> PRESENTING -PRESENTATION_DONE-> IDLE
a LOSING spin:   IDLE -SPIN_PRESSED-> SPINNING -READY_TO_STOP-> STOPPING -REELS_LANDED-> EVALUATING
                 -NO_WINS-> IDLE
```

The platform log had **21** `SETTLED` lines for those 18. They were read and not waved through.
The platform's win/loss sequence was `WWW` + **`WLWLWWLLLLLLLLWWLL`**: the last 18 match the
client's spin for spin, and the three `W`s came **before** the run's first spin. A Chrome tab (the
owner's) was connected to the same servers, and the before-count had been taken in parallel with
the run instead of before it. So nothing was lost or doubled, but the count was not clean.

**Second run, the clean one** (before-count taken first, sequentially):

```
platform SETTLED before 21 · after 41                     → 20 rounds settled
SPIN_PRESSED 20 · HTTP POSTs 20 · wins 5 · PRESENTATION_DONE 4 · assertIsRow fires 0
client   per spin:  LLLLLLLLLLLLLWLLWWWW
platform per round: LLLLLLLLLLLLLWLLWWWW                   ← identical
```

**20 / 20 / 20.** Four wins chained through `PRESENTATION_DONE` with no hand intervention. The
fifth was the last spin, which the finishing tap turned into manual play and left in Stage B, as
it should. Run-to-completion held with the first sender from outside a notification: every
`PRESENTATION_DONE` produced exactly one next spin. **§13 row 20's "autoplay never gets stuck on a
win" is met, and debt 26 is closed.**

### B · Stage A, timed and sampled — `[25,23,26,19,18]`

```
payload  totalWin 940000   balanceAfterBet 52,720,000   balance 53,660,000
union    [0,1] [1,1] [2,1] [0,0] [1,0] [2,0] [3,0] [4,0] [0,2]   → 9 cells

    0 ms  rolling   lit  9  box 0         balance 52,720,000    ← observed start = balanceAfterBet
   50 ms  rolling   lit  9  box 254,740   balance 52,974,740
  100 ms  rolling   lit  9  box 458,720   balance 53,178,720
  150 ms  rolling   lit  9  box 617,580   balance 53,337,580
  200 ms  rolling   lit  9  box 736,960   balance 53,456,960
  250 ms  rolling   lit  9  box 822,500   balance 53,542,500
  300 ms  rolling   lit  9  box 879,840   balance 53,599,840
  350 ms  rolling   lit  9  box 914,620   balance 53,634,620
  400 ms  rolling   lit  9  box 932,480   balance 53,652,480
  450 ms  rolling   lit  9  box 939,060   balance 53,659,060
  500 ms  holding   lit  9  box 940,000   balance 53,660,000    ← observed end = balance
  550 … 850 ms  holding  lit 9  box 940,000  balance 53,660,000  (seven identical samples)
  900 ms  cycling   lit  3  box 940,000   balance 53,660,000    ← Stage B, line 1
```

The union lit at once (9 at 0 ms). The box finished at **500 ms, not 900**. Every sample's balance
minus `balanceAfterBet` equals the box (at 50 ms: 52,974,740 − 52,720,000 = 254,740), so it is
**one clock**. It holds from 500 to 900 with nothing moving.

### C · No arithmetic on money — and the instrument fails when it should

```
fabricated   totalWin 777,777 · balanceAfterBet 10,000,000 · balance 12,345,678
             (balanceAfterBet + totalWin would be 10,777,777)
start        text 10,000,000   model 12,345,678
end          text 12,345,678   model 12,345,678   box 777,777      endsOnPayloadBalance: true
```

**Broken on purpose.** `WinPresentation.present` was temporarily made to commit and roll to
`balanceAfterBet + totalWin`: text **10,777,777**, model **10,777,777**, and the check failed. It was
restored from a saved copy; `TEMPORARY` markers under `client/src`: **0**.

### D · Stage B loops, manual only

```
MANUAL   Stage B started at 900 ms; line changes (scaled ms : line):
         900:1 1800:2 2700:3 3600:4 4500:5 5400:6 6300:7 7200:8 8100:9 9000:1 9900:2 …
         order: 1 2 3 4 5 6 7 8 9 1 2 3 4 5 6 7 8 9 1 2 3 4 5 6 7 8 9 1 2 3
         30 line changes, lit cells matched each event's cells every time (mismatches 0)
         after three full cycles: still "cycling", machine still PRESENTING

AUTOPLAY the same win:   0:rolling  500:holding  900:autoPause  → PRESENTATION_DONE on the step ending at 1,500
         cycling ever ran: false      after DONE: machine SPINNING (the next spin began)

AUTOPLAY OFF DURING STAGE A (tap at 300 ms):
         tap → intent {event: null, autoplay: false}, PRESENTING → PRESENTING, autoplay false
         phases: 0:rolling  500:holding  900:cycling       PRESENTATION_DONE fired: 0
```

`hooks.autoplay()` is asked at each decision point, not remembered from when the win landed:
confirmed, not assumed.

### E · Loss messages

```
before any spin: "PRESS SPIN TO PLAY"
loss 1: "GOOD LUCK"             frames 0  totalWin 0  STOPPING→EVALUATING, EVALUATING→IDLE
loss 2: "SPIN AGAIN"            frames 0  totalWin 0  STOPPING→EVALUATING, EVALUATING→IDLE
loss 3: "KEEP GOING"            frames 0  totalWin 0  STOPPING→EVALUATING, EVALUATING→IDLE
loss 4: "GOOD LUCK NEXT SPIN"   frames 0  totalWin 0  STOPPING→EVALUATING, EVALUATING→IDLE
loss 5: "GOOD LUCK"             ← wraps
loss 6: "SPIN AGAIN"
```

The rotation is per game entry (it lives with the presentation) and deterministic: no random pick,
and no fifth message.

### F · Turbo scales it — from one source

Measured in wall ms, stepping 1 ms at a time:

| | reel 5 lands | rollup reaches total | Stage A | Stage B per line | autoPause |
|---|---|---|---|---|---|
| normal, `timeScale` 1.0 | 3,408 | 496 | 900 | 900 | 600 |
| turbo, 0.71 | 2,416 | 353 | 640 | 638 | 426 |
| ratio | **0.709** | **0.712** | **0.711** | **0.709** | **0.710** |
| **`window.motion.timeScale(0.5)`**, the one field, set directly, turbo flag untouched | 1,712 | 248 | 450 | 450 | 300 |
| ratio | **0.502** | **0.500** | **0.500** | **0.500** | **0.500** |

The last row is the proof of one source: the turbo **flag** was never touched, the **one
multiplier** was set to a number turbo never uses, and the reels and all four presentation
durations moved together. "Rollup reaches total" is 496 rather than 500 because the eased value
rounds to the final integer about 4 ms before the 500 ms phase ends; the phase itself is exact.

### G · The formatter is not called in the ticker

`formatCoins` calls counted by `window.slotStats().formatCoinsCalls`:

```
940,000 at 16 ms ticks (≈60 fps):  at start 3 · during the 500 ms roll 63 over 32 ticks · hold 0 · three Stage B lines 0
940,000 at  1 ms ticks:            at start 2 · during the roll 993 over 500 ticks      · hold 0 · Stage B 0
      5 at  1 ms ticks:            at start 3 · during the roll  11 over 500 ticks      · hold 0 · Stage B 0
```

**The 60 fps number is 63, and here is why.** Two counters (box and balance) each change their
displayed integer on 31 of the 32 ticks, since the last tick is already on the target: 31 + 31 = 62.
Plus **1** when the balance hold is released and the text is re-formatted from the model. The **3 at
the start** are the box's `0`, the hold on `balanceAfterBet`, and the hidden DOM bar re-rendering
the model change. (It is 2 when the model did not change.) **What proves "on change, not per
tick"** is the third row: 500 ticks and **11** formats, 5 + 5 + 1, because a total of 5 has only
five integers to pass through. The hold and Stage B tick hundreds of times and format **zero** times.

### H · Nothing allocated during the presentation

```
before the spin            displayObjects 90  sprites 69  pool 15/1 tex
Stage A start              displayObjects 90  sprites 69  pool 15/1 tex  lit 9  rolling
Stage A, end of roll       displayObjects 90  sprites 69  pool 15/1 tex  lit 9  holding
Stage A, end of hold       displayObjects 90  sprites 69  pool 15/1 tex  lit 3  cycling
after Stage B cycle 1/2/3  displayObjects 90  sprites 69  pool 15/1 tex  lit 3  cycling
```

(90 counts the stage itself; step 19's `measure()` reported 89 by walking its children.)

### I · Teardown — ten laps, and the two exits that matter

Each lap lands the canonical win, then leaves: laps 1–4 mid-Stage B, 5–7 mid-rollup (250 ms), and
8–10 mid-`autoPause` under autoplay. After each exit it waits a real 1.5 s and watches the dead
machine and the network.

```
lap  1 mid-Stage-B   | left in cycling   | pool 15/1 | ticker 4 | shared 7/7 | text at exit 59,880,000 | model after exit 59,880,000 = payload balance | after exit: new transitions 0, posts 0, game null
   …   (laps 2–4 identical in shape)
lap  5 mid-rollup    | left in rolling   | pool 15/1 | ticker 4 | shared 7/7 | text at exit 63,442,500 | model after exit 63,560,000 = payload balance | after exit: new transitions 0, posts 0, game null | lap 6 re-entry showed 63,560,000 (= model)
lap  6 mid-rollup    | left in rolling   | …          text at exit 64,362,500 | model after exit 64,480,000 = payload balance | …
lap  7 mid-rollup    | left in rolling   | …          text at exit 65,282,500 | model after exit 65,400,000 = payload balance | …
lap  8 mid-autoPause | left in autoPause | pool 15/1 | ticker 4 | shared 7/7 | model after exit 66,320,000 = payload balance | after exit: new transitions 0, posts 0
   …   (laps 9–10 identical in shape)
every re-entry (laps 2–10) showed exactly the model's balance
```

**The mid-rollup exit, checked as asked.** The text was still moving (63,442,500) when the player
left, but the model already held the payload's `balance` (63,560,000), because
`commitBalance(balance)` runs at the START of the roll. The next entry showed 63,560,000. Committing
at the end instead would have left the lobby showing a balance missing the win.

**Mid-`autoPause` under autoplay:** no `PRESENTATION_DONE` and no next spin after leaving. The
presentation is destroyed before the machine and its clock is detached, so nothing it owns can fire.

`ticker 4` is step 18's three plus this step's one presentation listener, flat across laps.

### J · Still true

```
pnpm -r build        exit 0
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/    0 changes

THE CHUNK SPLIT (production build): entry 39,255 bytes · 25 chunks
  entry: "pixi" FALSE · "holdFill" FALSE · "rfs-debug-fsm" FALSE · "evaluateSpin" FALSE · "winOverlay.frame" FALSE
         "SPIN_PRESSED" TRUE · "GOOD LUCK NEXT SPIN" TRUE · "run-to-completion drained" TRUE  (Pixi-free code, kernel-side)
  GameScene chunk: "holdFill" TRUE · "winOverlay.frame" TRUE

regions              lobby 7 · game 21 · window.sessionOpens() === 1
7 × 11 matrix        13 accepted / 64 ignored
assertIsRow          0 fires, across every run above
step 19's test A     the SAME payload (no balances): box 777,777 (not the 3,000 sum); in Stage B line 1 the
                     frames sit at (222,235) (590,607) (958,421) — the scatter cells. Stage A now lights the
                     union of both events first, which is step 20's design, so the frame check moves to Stage B.
STOP                 manual STOP in STOPPING → intent STOP_PRESSED; STOP during autoplay → autoplay off + slam (D)
slam case 1          answered 144, STOP at 944 → all five land at 1,144 = STOP + slamSettle 200; grid == payload
slam case 2          STOP the instant the answer lands → 688 × 5, spread 0; grid == payload
slam case 3          the guard still bites: "ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep, …"
hold boundaries      release at 599 ms → a tap (autoplay false, 1 post)
                     hold seen by 607 ms (timer jitter) → autoplay true, 1 post; the release adds none
```

### The two things to look at while measuring

**1 · `advance()`'s `while` loop and a large delta.** Pixi clamps elapsed time at
`_maxElapsedMS = 100` (`node_modules/pixi.js/lib/ticker/Ticker.mjs:110` and `:425–426`). The
presentation divides by the multiplier, so its largest real delta is 100 / 0.71 ≈ **141 ms**
(200 ms at the debug 0.5). The shortest phase is the 400 ms hold, so **at most one phase boundary
is crossed per real frame, and Stage B cannot cycle several lines in one frame in play.** Only
`window.motion.step(bigNumber)` bypasses the clamp. Tried with one 5,000 ms step 100 ms into line 1:
it moved to **line 6, 600 ms in**, exactly the carried remainder (5,100 − 800 − 4 × 900), with
display objects 90, sprites 69 and pool 15/1 unchanged. Unreachable in play, and harmless if
reached.

**2 · `commitBalance(balance)` at the start of the roll.** Verified in test I, above.

---

## 4 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **26** | Autoplay stalls in `PRESENTING` on the first win. | §11.2's autoplay variant: Stage A, `autoPause`, `PRESENTATION_DONE`. Test A: 20 / 20 / 20 through five wins with no hand intervention. |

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
| 28 | §11.1's "~0.2 s" for a STOP is 0.55 s when STOP and the answer land together. |
| 29 | The slam reschedule changes every on-screen symbol in one frame. |
| 30 | A thrown schedule leaves `ReelSpin` half-applied. |
| 31 | `enablementFor`'s `spin` column is a second hand-written list for the question §10.4's table answers. |
| 33 | The win box overflows at 10²¹; `formatCoins` accepts integers above 2⁵³. |
| 34 | The folder is not §12.3's boundary (`SlotModel.ts`'s engine import shares `client/src/game/`). |
| 35 | §1.7's `WIN` label is not shown. |
| 36 | In development, an unknown event stops the machine in `EVALUATING`. |

**Added by this step:**

| # | item |
|---|---|
| **37** | **§13 ROW 21's SECOND DONE-WHEN CLAUSE IS PRE-SATISFIED.** "A second win arriving mid-rollup jumps to the target instead of queueing" is `core/counter.ts`'s rule 2, built here on the owner's ruling. Step 21 must re-measure it against the counter WITH its flashes attached (a flash that queued would still fail it). Row 21's `fitText` clause still fails until then. |
| **38** | **`TopBarPixiView.holdBalance` IS A STOPGAP.** A display-only override of one text object, so the balance can roll without the model holding an in-between number. Step 21's pill counter (with the glow and the pop) replaces it. Until then only the Pixi bar can roll; the DOM bar is never on screen during a game, so nothing shows the gap. |
| **39** | **THE DEBUG `step` BYPASSES PIXI'S 100 ms CLAMP**, so one large step can advance Stage B several lines at once. That is correct carry, allocates nothing, and is unreachable in play (§3's first "thing to look at"). It is a property of the debug handle, recorded so nobody reads a multi-line jump in a test as a bug. |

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

### 1 · Watch Stage A and Stage B
`window.spinSource.debugForceOffsets([25,23,26,19,18])`, then SPIN. The nine winning cells light at
once, the box and the balance count up together for half a second, everything holds, and then the
lines cycle one at a time, forever, until you press SPIN.

### 2 · Autoplay through wins
Hold SPIN for a second and let go. It runs through wins now: each one plays Stage A, pauses, and
spins again. Keep the platform's terminal visible: **one** `SETTLED` line per spin.

### 3 · Lose four times
`window.spinSource.debugForceOffsets([5,4,7,6,2])` before each spin: `GOOD LUCK`, `SPIN AGAIN`,
`KEEP GOING`, `GOOD LUCK NEXT SPIN`, then around again.

### Things worth trying to break

| try this | what should happen |
|---|---|
| Turn turbo on and repeat 1 | Everything is about 0.71× as long: the reels, the count-up, the hold and each line. |
| `window.motion.timeScale(0.5)` | The reels AND the presentation run at half length. That is one multiplier, not two that agree. Put it back with `window.motion.timeScale(1)`. |
| Press SPIN during the count-up | The count lands on its target instantly and the next spin starts. It does not queue. |
| Tap during autoplay while a win is counting up | Autoplay goes off, and you get Stage B instead of the next spin. |
| Leave the game during the count-up, then come back | The balance shows the full win. The model had it before the text finished moving. |
| In `WinPresentation.present`, make the balance `balanceAfterBet + totalWin` and run test C's payload | The balance ends on the sum, not the payload's `balance`. That gap is why C exists. |
| `window.slotStats().formatCoinsCalls` before and after a win | About 60–70 for a 940,000 roll at 60 fps, and **none** during the hold or Stage B. |

---

## NOT DONE HERE

No `fitText`, no tabular figures, no gold glow, no neutral pop, no debit count-down (step 21), no
big-win tiers, no bet stepper, no optimistic debit (step 22), no `spinTimeout` (step 23), no
handler registry. No new rows in `transitions.ts`. Debt 31, 33, 34, 35 and 36 untouched. No edits to
ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON or the manifests.

**Step 21 is the next session.**
