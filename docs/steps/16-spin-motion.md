# Step 16 — Spin motion

`ARCHITECTURE.md` §13 row 16, §11.1, §11.3, §11.4.
**Done when:** *"The landed grid always matches the result logged before the spin started."*
**Learning goal:** *"delta-time animation on the ticker — which is what lets turbo be one
multiplier."*

**There is no state machine.** No seven states, no transition table, no `READY_TO_STOP`, nothing
under `core/fsm/` — step 17 owns all of it. No STOP, no slam, no turbo button, no intents
(step 18). No win presentation, no payline overlay, no rollup (steps 19–21). No bet stepper
(step 22). No retry and no `spinTimeout` behaviour (step 23). No autoplay (step 20).

---

## 0 · THE REPORT, BEFORE ANY CODE

### (a) `ReelView.ts` as step 15 left it

Five `Container`s, one `Graphics` mask each (grid-area height × one cell width), seven sprites per
reel — `POOL_DEPTH = game.rowCentres.length + 2 * PAD_ROWS` — positioned at
`rowCentres[0] + (slot − PAD_ROWS) × pitch`, `pitch = cell.height + cell.gap = 186`. Ten
`Texture`s, one per symbol, resolved at construction through `manifestIdFor('PIC1') →
'symbol.pic1'` and **shared by all thirty-five sprites**, which is what makes `setGrid`
thirty-five assignments and no allocation.

Step 13's measured constants: **69 display objects**, **10 distinct texture uids** `[221 … 230]`,
*"a contiguous block minted once"*, constant across twenty offset changes. `readCells()` resolves
each sprite's symbol from its texture's **frame rectangle** matched against the manifest re-read at
call time, never from a label.

### (b) `loadPack`'s signature, and the guard

```ts
async function loadPack(manifestUrl: string, atlasKey: string | null): Promise<Assets>
…
if (atlas === null || asset.atlas !== atlasKey) { unloaded.set(asset.id, …); continue; }
```

`asset.atlas !== atlasKey` is step 13's fix. Both of Dragon Run's sheets declare the frame names
`PIC1 … WILD`, so without it every `symbol.blur.*` id resolved against whichever atlas was open and
returned the **sharp** frame with no error anywhere. `core/assets.ts` said, in so many words:
*"WHY `loadPack` STILL TAKES ONE ATLAS AND NOT A LIST. Two would be a guess about what varies until
something genuinely needs both, and step 16 is where that happens."* This was that step.

### (c) What coordinated a spin

`GameScreen.#spinInFlight` — one boolean, set before the request and cleared in a `finally` —
plus `scene.setSpinEnabled(false/true)` on either side, and the `bar.spin.idle` sprite at
`game.spinButton` firing an `onSpin` callback. Step 15 declared it a stopgap for debt item 12.

### (d) WHERE THE TIMING CONFIG LIVES — `client/src/core/timing.ts`

**The kernel, beside `core/layout.ts`.** §11.3 says *"every number below lives in one config
object"* and never says where. Four facts decide it, and the third is the one that actually forces
the answer:

1. **It is client-side.** It is not in §12.1's `SlotConfig`, so it does not come down the wire, and
   the server has no opinion about it — none of these numbers can change an outcome (§11.1:
   *"Pressing STOP does not change the outcome"*). A number the server does not send is not a
   contract.
2. **It is presentation feel.** §11.3: *"gets tuned by playing, not by arguing."*
3. **Its readers are in three different folders.** `spinTimeout` belongs to the spin FSM, which
   §10 puts in `core/fsm/`. The reel numbers belong to `game/`. `rollup` and `flash` are §9.6's
   money counters, which are the top bar's and belong to `ui/`. **One object with three readers in
   three folders can only live somewhere all three may import from**, and §4's inward-only rule
   makes that the kernel and nowhere else.
4. **The kernel may not name a game, and this does not.** No `if`, no game id, no feature name —
   exactly the standing `core/layout.ts` already has, which holds `game.gridArea` and
   `game.spinButton` without Dragon Run appearing in it. ("game" there and here means the game
   *screen*.)

**No per-game override mechanism was built.** CLAUDE.md: a mechanism built before two real cases
exist to compare is a guess about what will vary. One slot exists.

### TWO THINGS RAISED BEFORE BUILDING, RATHER THAN DISCOVERED AFTER

**§11.3 contains no reel speed, no overshoot size and no blur threshold**, and you cannot integrate
a speed you have not been given: `spinUp` is *"ms to reach full speed"* and full speed is written
down nowhere. Three numbers are therefore this step's, they sit in the same object below a labelled
divider, and §11.3's own numbers are copied verbatim and untouched. **None of the three can change
a landing time** — those come from §11.3's durations alone.

**`minSpin` is measured on the scaled clock, so turbo shrinks the network budget too** — 1,400 ms
of reel time is 994 ms of wall clock at 0.71. That follows from turbo being one multiplier rather
than being a separate decision, and it is the right answer: a turbo spin that waited the full
1.4 s for a slow server would not be a turbo spin.

---

## 1 · What was built

### New files — one line each

| file | what it is |
|---|---|
| `client/src/core/timing.ts` | **§11.3's one config object**, in the kernel beside `core/layout.ts` (§0d). **Today:** the reel half is read; `spinTimeout`, `slamSettle`, `stageA/B`, `autoPause`, `rollup` and `flash` are present with no readers. **Later:** unchanged — steps 17–23 read numbers that are already there, which is the point of §11.3 being one object. |
| `client/src/game/ReelSpin.ts` | **The one clock a spin runs on.** **Today:** turns elapsed scaled time into a position per reel and calls `ReelView`'s three drawing methods. **Later:** unchanged in shape — step 17's FSM calls `start`/`landOn` where `GameScreen` does now; step 18's STOP adds a third entry point. Separate from `ReelView` because the two answer different questions: `ReelView` answers *"draw this"*, this answers *"where should the reels be, this many ms after the press?"* — and that second question is the one the FSM, STOP, turbo and autoplay all end up asking. |

### Changed files — what changed, why, and what would have broken

| file | what changed | why |
|---|---|---|
| `client/src/core/assets.ts` | `loadPack`'s second parameter is now `readonly string[]`; the single `atlas` became a `Map` keyed by atlas name, fetched in parallel; the routing test is now `atlases.get(asset.atlas)`. `loadGamePack` asks for `['symbols', 'symbols-blur']`. | §4 below. Without it there is no blurred sheet, and §11.4's *"pre-render blurred symbol variants into the atlas"* has nothing to draw from. Fetched in parallel because two sequential `await`s would add a round trip to entering a game for nothing. |
| `client/src/game/ReelView.ts` | Two texture maps instead of one (twenty textures); `setScroll(reel, shift)` and `setBlurred(reel, blurred)` added; `setGrid` unchanged in signature but now records the ids it drew; `readCells` gained a `blurred` column and **its lookup key gained the sheet URL**; the anchor check now covers all twenty and also checks size. | §3 and §4. The key change was not optional — see §4's measurement: the two sheets are packed at **identical coordinates**, so `"x,y"` alone would have answered the same for a blurred sprite and a sharp one. |
| `client/src/game/SlotModel.ts` | `symbolAt(reel, row)` added; `#reelsetStrips()` memoised into a `#strips` field cleared by `destroy`. | §2. The memoisation is a measurement, not a habit: `Object.keys` allocates, and motion asks for symbols 2,100 times a second in the one path §11.4 says must allocate nothing. Clearing it on `destroy` is what stops a destroyed model answering out of a cache. |
| `client/src/game/GameScene.ts` | `ReelSetup.grid` (a rectangle) became `ReelSetup.stops` + `ReelSetup.symbolAt` (a function); `setGrid` on the interface became `motion()`; `ReelSpin` is constructed here and destroyed **before** the view it draws into; `symbol.blur.pic1` joined the borrowed-sources list (seventh). | §2 and §6. A still reel needs one rectangle; a moving one needs a new rectangle every frame, and §11.4 forbids allocating one — so the scene had to be able to *ask* rather than be *told*. The borrow line is what lets the ten-lap table say the blur sheet was never over-destroyed. |
| `client/src/game/GameScreen.ts` | `#spin` calls `motion().start()` before the request, `await motion().landOn(result.reelStops)` after it and `await motion().abort()` on failure; **the balance moved behind the landing**; `#spin` **lost its `slot` parameter**; the local `offsets` bookkeeping was deleted; the `REEL_PAD_ROWS` constant was deleted; `window.motion` added. | §5 and §6. The balance move is a real behaviour change and is argued below. The lost parameter and the deleted constant are both consequences of the model↔view join moving from once-per-spin to once-at-construction. |

**Not touched:** `games/**` (`git status games/` empty — math, assets and manifests byte-identical),
`packages/**`, `services/**`, `ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md`,
`CLAUDE.md`.

### TWO DELETIONS THE COMPILER ASKED FOR

Step 15's doc records the seam paying for itself by taking a parameter off `GameScreen`'s
constructor. The same thing happened one level down, twice, and both times the type checker
noticed first.

**`#spin` lost `slot`.** It held the model only to call `slot.gridAt(result.reelStops,
REEL_PAD_ROWS)` — it was the one place §12.3's two halves were joined, once per spin. The motion
now asks the model for symbols itself through the `symbolAt` function handed to the scene at boot,
so the join happens **once at construction**. `TS6133: 'slot' is declared but its value is never
read`.

**`REEL_PAD_ROWS` is gone from `GameScreen.ts`.** Step 13 had to restate §11.4's two buffer rows
there, because that file built the seven-row rectangle and a value import of `ReelView.ts` would
have put Pixi in the lobby's bundle; it came with a note that the duplication was *"checked at
runtime rather than trusted"*. This file no longer builds a rectangle at all, so the number is now
stated once, derived from `core/layout.ts`'s row count, and there is nothing left to check against
it. `ReelSpin` lives on the renderer's side of the dynamic import and imports `REEL_POOL_DEPTH`
for real.

---

## 2 · THE ONE DESIGN DECISION EVERYTHING ELSE FOLLOWS FROM

A spinning reel obviously has to know what symbol comes next. **The lazy way to give it that is to
hand the presentation the strip**, and that would have quietly moved §12.3's line — the rule that
*"the presentation layer never opens the paytable, the strips or the payline table"*, whose
acceptance test at step 19 is that deleting every maths import from the presentation folder breaks
nothing.

It was not handed the strip. It was handed a **function**:

```ts
symbolAt(reel: number, row: number): string      // SlotModel
```

`ReelSpin` works out which strip ROW each of the seven sprites should show, asks for the id, and
calls `ReelView.setGrid` with the same rectangle of strings step 13 already sent. **The only thing
that changed is how often** — once a spin became sixty times a second, which is why `setGrid` had
to have been allocation-free all along rather than merely tidy.

Three consequences, each checkable:

- **`% n` exists in exactly one place**, `SlotModel.symbolAt`, and §8.2's rule that an offset is
  only meaningful next to its own reel is therefore still enforced in one file. `ReelSpin` counts
  rows as plain integers, going up and down without bound, and **never learns how long a strip
  is** — the row index goes negative constantly, because a reel winds backwards through its strip
  as the symbols travel down the screen.
- **`ReelView` and `ReelSpin` both still pass step 19's test.** Neither imports anything from the
  maths; check by reading their imports.
- **It is allocation-free.** `gridAt` allocates a 5 × 7 rectangle; asking for one symbol allocates
  nothing, and `ReelSpin` fills one reused buffer in place.

---

## 3 · THE LANDING IS AN ARRIVAL — AND WHERE THE BUG WOULD HAVE HIDDEN

A reel that scrolls arbitrary symbols and then assigns the real grid at the end passes every still
screenshot and is wrong for 350 ms of every spin. Here is the mechanism that makes it impossible,
because it is the part of this step most worth understanding.

### The feed, and the one constant that changes

A reel feeds symbols in at the top. Sprite `slot` is holding the row that entered `slot` advances
ago, so `whole − slot` identifies the **feed event** rather than the sprite. Both branches of
`ReelSpin.#rowFor` are the same line — `constant − j`, a strip read backwards at one row per
advance — and they differ only in the constant:

```ts
if (target === null || j <= this.#switchRow) return this.#stops[reel] - PAD - j;   // before the answer
return target[reel] - PAD + this.#easeEnd[reel] - j;                              // after it
```

Before the server answers there is nothing to aim at, so the reel continues down the strip from
where it was resting. Once it answers, the constant changes so that the row fed `easeEnd − slot`
advances from the start of the spin is exactly the row that belongs in that sprite at the landing.

**`#switchRow` is the whole trick: the new constant applies only to rows fed AFTER it.** No symbol
already on screen changes — there is no pop, at any speed — and the reel *converges* on the
payload's window over the next seven advances instead of jumping to it.

The consequence is what the step is graded on: **the sprites are already holding the landed
symbols during the final approach, including the buffer rows the overshoot reveals.** Measured in
test F.

### The number that guarantee costs: `POOL_FILL_MS`

Seven advances have to fit between the answer and the landing, or a visible sprite would still be
holding a pre-answer symbol when the reel stops. So:

```
landBase = max(minSpin, answeredAt + stopEase + POOL_FILL_MS)
POOL_FILL_MS = REEL_POOL_DEPTH / SPEED = 7 rows ÷ 0.02 rows/ms = 350 ms
```

derived from the speed, so changing the speed cannot silently break it — and asserted at runtime
in `landOn`, which throws naming both numbers if reel 1 ever has fewer than a pool's worth of rows
left to travel. **It is unreachable at normal latency** and can only be exercised by an answer
arriving inside the last ~700 ms, which is why test G uses a deliberately slow service rather than
hoping.

### The overshoot is a separate, named term

`EASE_ROWS = SPEED × stopEase / 3` is the distance at which a velocity-matched cubic decelerates
to a stop **without overshooting of its own accord**. That is the property being bought: the ease
is monotone, so `timing.reel.overshoot × bump(u)` is the only thing that can carry the reel past
its stop, and *"did it bounce, and by how much"* is a question about one number instead of about a
curve's third derivative.

`bump(u) = u¹⁰(1−u)²` normalised to peak at 1. Both exponents earn their keep: `(1−u)²` is a double
root at the landing, so the bump **and its slope** are zero there and the reel arrives at rest
rather than having a residual velocity cut off — which would look exactly like the snap this
avoids. `u¹⁰` pushes the peak to u = 0.833, late, because the monotone part of the ease is still
~1.6% short at u = 0.75 and an early bump would be spent climbing the last of the approach.

The ease is also **velocity-matched at its start**: the cubic's coefficients are the Hermite ones
for (position, velocity) at both ends, with `m0` the free run's speed at handover. An ease that
started from rest-to-stop over the same distance would jerk visibly 350 ms before every landing,
five times a spin.

---

## 4 · BLUR — AND STEP 13's FIX EARNING ITS KEEP

`loadPack` takes a list. `loadGamePack(gameId)` asks for `['symbols', 'symbols-blur']`.
`ReelView` builds twenty textures, ten per sheet, and `setBlurred(reel, on)` swaps a reel's seven
sprites between them at `timing.reel.blurAbove`. **No filter.** §11.4: *"Do not run a blur filter
on five containers every frame."* A `BlurFilter` on the five columns would allocate render targets
and run a two-pass shader over the grid area every frame, to produce a worse blur than an artist
can draw.

### THE MEASUREMENT THAT MADE THE GUARD LOAD-BEARING

Both sheets are packed **from the same ten pictures at the same sizes**, and the packer laid them
out identically:

| symbol | sharp | blurred | same frame name | different sheet | different origin |
|---|---|---|---|---|---|
| PIC1 | `symbols@2x.png @ (0, 364)` | `symbols-blur@2x.png @ (0, 364)` | **true** | true | **false** |
| WILD | `symbols@2x.png @ (1456, 364)` | `symbols-blur@2x.png @ (1456, 364)` | **true** | true | **false** |
| K | `symbols@2x.png @ (1092, 0)` | `symbols-blur@2x.png @ (1092, 0)` | **true** | true | **false** |

**The sheet is the only discriminator — the rectangle is not.** Two things follow.

First, step 13's `asset.atlas` test is the entire reason `symbol.blur.pic1` resolves to the blurred
sheet. Without it, with both atlases open, a frame-name lookup would return whichever sheet was
inserted last — **silently, consistently, and with a real texture**. Step 13 wrote that the symptom
would be *"the motion blur does not look blurred"*, which points at the animation and not at the
loader. With one sheet loaded that bug was merely wrong; with two it would have been invisible.

Second, **`readCells`'s lookup key had to gain the sheet URL**, and it is not a defensive
flourish: keyed on `"x,y"` alone the reverse map would have answered "PIC1, sharp" for a blurred
sprite, and the `blurred` column measured in test H could not have existed. The URL is read from
the manifest, like everything else there, so the chain is still display object → source → URL →
manifest with the forward map on neither end.

### The threshold, measured

Blur comes on 40% of the way through `spinUp` and goes off partway down each reel's ease, so **the
reel is sharp before it arrives** — which is what makes the landing readable. Test H's timeline
shows it going off left to right, one reel at a time.

---

## 5 · WHAT COORDINATES A SPIN — A STOPGAP, AND IT LOOKS LIKE ONE

```ts
scene.motion().start();                              // the press
try {
  const result = await this.#spins.requestSpin(betLevel, clientRoundId);
  this.#lastResult = result;                         // logged BEFORE the reels land
  await scene.motion().landOn(result.reelStops);     // the answer
  this.#onServerBalance(result.balance);
} catch (error) { …; await scene.motion().abort(); }
finally { this.#spinInFlight = false; scene.setSpinEnabled(true); }
```

**No state was added.** `#spinInFlight` is still step 15's one boolean and there is no second one.
§10.1.1's `READY_TO_STOP` *"fires when two conditions are both true — the minimum spin time has
elapsed and the result has arrived. Whichever happens second fires it."* **Both conditions are
here and neither is a flag:** the result arriving is a line being reached, and the minimum spin
time is `Math.max(timing.minSpin, …)` inside `landOn`, which is arithmetic on a clock. Step 17
gives the pair a name and a state; this step gives them an `await`.

**`ReelSpin` is not a state machine either, and the distinction is not a word game.** There is no
`state` field, no string naming a phase, no transition table and no event names. "Spinning up",
"running", "easing" and "landed" are **four ranges of one number**, and `#positionOf` reads the
number and does the appropriate sum. A state machine remembers which phase it is in and transitions
between them; this remembers a clock and derives everything else, so there is nothing to transition
and nothing to get stuck in. Its three state-looking fields — `#t`, `#target`, `#landAt` — are data
a spin needs and discards, and none of them is consulted to decide what is *legal*, which is the
job step 17 exists to do.

**Step 17 deletes this by replacing three call sites, not by migrating anything.**

### THE BALANCE MOVED BEHIND THE LANDING — a real behaviour change

Step 15 set the balance the instant the payload arrived, which was invisible because the reels
jumped at the same moment. With motion it would not be: **the top bar would count the win up to
three seconds before the reels showed it**, telling the player the outcome ahead of the animation
whose entire job is to reveal it. Nothing in §12.2 changed — this is still one authoritative number
replacing another (§7.5) — only when it is applied. `balanceAfterBet` is still received and still
not read; step 21 is the reader.

### A FAILED SPIN NOW LANDS THE REELS BACK WHERE THEY STARTED

They started on the press and a failed request produced no stops, so there is only one grid a
failure can honestly show: the one that was there before. Step 15's `gridUnchanged: true` is still
true — it is now true *after* the reels come down rather than instantly, and the button stays
disabled until they do, because a button that comes back while five reels are still spinning
invites the second press the guard exists to prevent. It runs the full profile rather than stopping
short; stopping short is §11.1's slam and belongs to step 18, and what a failure should *look like*
is step 23's. **On the debt list as item 20.**

---

## 6 · ACCEPTANCE TESTS — raw output

> **How the clock was driven.** Tests A–F and H–J drive `ReelSpin.advance` by hand with chosen
> deltas through `window.motion.step`, which is the only way to ask *"does the same elapsed time
> chopped differently land in the same place?"*. **One spin was recorded at the browser's real
> frame rate before the Browser pane went hidden** (below), and from that point `requestAnimationFrame`
> was throttled to zero calls in 600 ms and Pixi's ticker could not run at all. Test G therefore
> feeds `advance` the **real elapsed wall time** between `setTimeout` ticks, which is exactly what
> the ticker does and differs only in who measures the delta. This is stated rather than glossed.

### The real-frame-rate spin, for the record

```
landings (observed wall):  1400   1917   2417   2917   3417
landings (scheduled):      1400   1900   2400   2900   3400
payload reelStops:         [23, 16, 22, 22, 5]
grid on screen:            matches
  t+401  blur BBBBB   top  9 PIC4 PIC1 10 9
  t+1301 blur .BBBB   top  10 WILD A A 10      ← reel 1 down, sharp; the rest still blurred
  t+2201 blur ...BB   top  10 Q 10 PIC1 PIC4
  t+3102 blur ....B   top  10 Q PIC2 Q PIC4
  t+3401 blur .....   top  10 Q PIC2 Q Q       ← all five down
```

Every observed landing is within one frame (17 ms) of its schedule.

<a name="a"></a>
### A · THE HEADLINE — fifty spins, zero mismatches

For each spin the payload's `reelStops` is recorded **when it arrives** — before the reels land —
and the grid is read off the display objects **after the animation finishes**, so the two sides of
the comparison are separated by a whole spin. The expected grid is derived **in the test**, from
§8.2 written out against the config's own reelset, so `gridAt` appears on only one side:

```js
const expect = (stops) => [0,1,2].map(row => [0,1,2,3,4].map(reel => {
  const s = strips[reel]; return s[(stops[reel] + row) % s.length];   // §8.2, independently
}));
```

```
{ spins: 50, mismatches: 0, firstMismatch: null, allOk: true }
first eight stops: 5,4,23,10,4 · 27,5,18,23,9 · 1,7,9,8,10 · 17,9,22,22,25 ·
                   28,5,16,7,3 · 11,25,9,29,19 · 29,27,8,17,22 · 23,5,23,0,22
```

**AND IT CAN FAIL.** The control compares one spin's screen against a *different* spin's stops:

```
staleStops:            [16, 8, 3, 7, 15]
current:               [16, 2, 4, 17, 18]
matchesStalePayload:   false
matchesItsOwnPayload:  true
```

<a name="b"></a>
### B · The deterministic case — `[25,23,26,19,18]`, animated, 940,000

Forced through §8.7, pressed through the real button path, run to the end of the animation:

```
reelStops        [25, 23, 26, 19, 18]
totalWin         940,000          payingLines 9
balanceAfterBet  49,980,000       balance 50,920,000

gridOnScreen (read off the sprites, after the reels landed):
  row 0   K     K      K      K   K
  row 1   10    WILD   WILD   A   Q
  row 2   PIC3  PIC2   PIC1   9   PIC3

line  1  10   x3  mult  2 =  40,000        line 14  K    x3  mult  2 =  40,000
line  2  K    x5  mult 15 = 300,000        line 34  K    x3  mult  2 =  40,000
line  8  K    x3  mult  2 =  40,000        line 38  K    x3  mult  2 =  40,000
line 12  K    x3  mult  2 =  40,000        line 49  K    x5  mult 15 = 300,000
line 13  PIC3 x3  mult  5 = 100,000

landings  1400 · 1900 · 2400 · 2900 · 3400      top bar: 50,920,000
```

Balance arithmetic: `50,000,000 − 20,000 = 49,980,000`; `+ 940,000 = 50,920,000`. That grid is
exactly step 10's hand-trace, step 11's replay, step 13's drawing, step 15's jump and the
maintenance pass's 940,000 ruling — now **arrived at over three and a half seconds of motion**.

Screenshot taken: five Ks across the top, two wilds in the middle, `50,980,000` in the bar (that
figure includes a preceding spin's 80,000 win; the payload's own pair is above).

<a name="c"></a>
### C · FRAME-RATE INDEPENDENCE — the learning goal, proved

The payload is allowed to arrive **before the clock is advanced at all**, so all three runs get an
identical landing schedule and the only variable is how the same 3,600 ms is chopped up.

```
run 1:  60 steps of  60 ms   total 3600   answered at t=0
run 2:  30 steps of 120 ms   total 3600   answered at t=0
run 3:   6 steps of 600 ms   total 3600   answered at t=0
```

Rows travelled per reel, at six shared checkpoints — **all three runs, identical to six decimals**:

```
t= 600 [ 9.500000,  9.500000,  9.500000,  9.500000,  9.500000]
t=1200 [20.465839, 21.500000, 21.500000, 21.500000, 21.500000]
t=1800 [21.000000, 31.006897, 33.500000, 33.500000, 33.500000]
t=2400 [21.000000, 31.000000, 41.000000, 45.500000, 45.500000]
t=3000 [21.000000, 31.000000, 41.000000, 51.000000, 57.500000]
t=3600 [ 0.000000,  0.000000,  0.000000,  0.000000,  0.000000]   ← at rest; the spin has ended

identicalPositions 60 vs 30 : true
identicalPositions 60 vs  6 : true
identicalGrids              : true
final stops, all three runs : [25, 23, 26, 19, 18]
gridMatchesForced           : true    (K K K K K / 10 WILD WILD A Q / PIC3 PIC2 PIC1 9 PIC3)
```

**Why a frame-count animation fails this and passes everything else in the step.** The line is

```ts
this.#t += deltaMs / this.#timeScale;
```

and `deltaMs` is how long the last frame actually took. An animation that instead advanced a fixed
amount per frame would, over these three runs, travel 60, 30 and 6 units — landing the reels in
**three different places**, off by whole symbols, while looking perfectly correct at 60fps on the
machine it was written on. The reason it lands differently and not merely at a different speed is
that the landing is a position reached by integrating a speed: a clock that disagrees about how
much time passed disagrees about where the reels stop.

<a name="d"></a>
### D · THE TURBO MULTIPLIER, BY HAND — no button anywhere

`window.motion.timeScale(0.71)`. A value, not an intent. Clock driven at 1 ms per step so the
observed landing is measured to the millisecond.

| reel | normal (wall ms) | turbo (wall ms) | ratio | normal stagger | turbo stagger |
|---|---|---|---|---|---|
| 1 | 1400 | 995 | 0.710714 | — | — |
| 2 | 1900 | 1350 | 0.710526 | 500 | **355** |
| 3 | 2400 | 1705 | 0.710417 | 500 | **355** |
| 4 | 2900 | 2060 | 0.710345 | 500 | **355** |
| 5 | 3400 | 2415 | 0.710294 | 500 | **355** |

```
spin-clock landings identical in both profiles : true   (1400,1900,2400,2900,3400)
stop order unchanged, left to right            : true
total  normal 3400 ms → turbo 2415 ms          (§11.1: ~3.5 s → ~2.5 s)
same grid landed in both profiles              : true
```

**355 is exactly 500 × 0.71**, on all four gaps. The ratios sit at 0.7103–0.7107 rather than
0.710000 purely because the observation is quantised to the 1 ms step — reel 1's exact crossing is
994.0 ms and the first integer millisecond at or past it is 995.

**The whole profile shortens, not just the total.** The spin-clock landings are byte-identical
between the two runs, which is the proof that nothing was scaled twice or missed: turbo touches one
number, the clock, and every duration in `timing` is read against it unchanged.

<a name="e"></a>
### E · The profile measured against §11.3's numbers

| quantity | §11.3 | measured | delta |
|---|---|---|---|
| `spinUp` (ms to full speed) | 250 | **250** | **0** |
| `minSpin` (reel 1 lands) | 1400 | **1400** | **0** |
| `reelStagger` (four gaps) | 500 | **500, 500, 500, 500** | **0, 0, 0, 0** |
| `stopEase` (five reels) | 350 | **350, 350, 350, 350, 350** | **0, 0, 0, 0, 0** |

```
ease starts at   1051  1551  2051  2551  3051
lands at         1400  1900  2400  2900  3400      total 3400 ms  (§11.1: ~3.5 s)
```

The `+1` on the ease starts is the 1 ms sampling: the reel is still at full speed *at* 1050 and
first below it at 1051.

> **One harness artefact, reported rather than hidden.** The first run of this test read reel 5's
> ease duration as `null`. The final `step` both lands reel 5 and ends the spin, after which the
> clock reads `null` and the search for "the first sample where speed is 0" matched the at-rest
> sample. Re-measured ignoring samples taken at rest; the figure above is the corrected one and it
> agrees with the arithmetic already visible in the same output (3400 − 3051 + 1 = 350).

<a name="f"></a>
### F · THE OVERSHOOT, SAMPLED THROUGH `stopEase` — not only after it

Reel 1, every millisecond from t = 1020 to t = 1410. `pool` is all seven sprites top to bottom,
buffer rows in brackets.

```
   t     pos      offsetPx   blur   pool (buffers in brackets)
 1020   17.9000     167.40    B     (PIC3) (9)    K   PIC3 PIC2 (A)    (10)
 1050   18.5000      93.00    B     (10)   (PIC3) 9   K    PIC3 (PIC2) (A)      ← ease begins
 1100   19.3732      69.41    B     (K)    (10)   PIC3 9   K    (PIC3) (PIC2)
 1200   20.4658      86.65    .     (PIC2) (K)    10  PIC3 9    (K)    (PIC3)   ← sharp already
 1280   20.9196     171.05    .     (PIC2) (K)    10  PIC3 9    (K)    (PIC3)
 1300   21.0069       1.28    .     (10)   (PIC2) K   10   PIC3 (9)    (K)      ← CROSSED its stop
 1320   21.0804      14.95    .     (10)   (PIC2) K   10   PIC3 (9)    (K)
 1340   21.1251      23.27    .     (10)   (PIC2) K   10   PIC3 (9)    (K)      ← peak of the bounce
 1360   21.1202      22.36    .     (10)   (PIC2) K   10   PIC3 (9)    (K)
 1380   21.0586      10.90    .     (10)   (PIC2) K   10   PIC3 (9)    (K)
 1395   21.0058       1.08    .     (10)   (PIC2) K   10   PIC3 (9)    (K)
 1400   21.0000       0.00    .     (10)   (PIC2) K   10   PIC3 (9)    (K)      ← at rest, exactly
 1405   21.0000       0.00    .     (10)   (PIC2) K   10   PIC3 (9)    (K)
```

```
landing position   21
peak position      21.1302
overshoot          0.1302 rows = 24.22 px
crossesAndComesBack: true          monotone: false
```

**It is not a pure ease-out.** A monotone ease would pass a "did it land correctly" test while
being the wrong animation; `monotone: false` is the measurement that rules it out, and the position
crosses 21 at t ≈ 1300 and returns to exactly 21 at 1400.

**And the symbols are right THROUGH the bounce, buffers included.** From t = 1300 onwards the pool
holds `(10) (PIC2) K 10 PIC3 (9) (K)` — the landed visible column `K / 10 / PIC3` *plus* the two
buffer rows above and the two below, which is exactly `gridAt([25,…], 2)`'s seven-row window. At
t = 1280 it is still one row off and sliding in: `(PIC2) (K) 10 PIC3 9 (K) (PIC3)`. **That is the
arrival.** A reel that scrolled arbitrary symbols and snapped would have shown the wrong symbols in
every one of the rows above during the bounce and the right ones only after t = 1400.

<a name="g"></a>
### G · THE SLOW RESPONSE — the reels keep spinning and land on the payload

A **stand-in slot service on :4096** forwards everything to the real one on :4100 and delays
`/spin` by 2,500 ms. The platform is pointed at it with `SLOT_SERVICES=dragon-run=http://localhost:4096`
— **the env var it already reads**. Nothing in the repository was patched: `git status
services/ games/` was empty throughout.

```
config 200 in 0.023 s        spin 200 in 2.515 s     (through the stand-in, by curl)
```

```
answer arrived after      2531 ms          minSpin 1400 ms      LATE BY 1131 ms
at t=1407 the reel had travelled 25.63 rows and had no landing scheduled yet

landings   scheduled   observed
  reel 1      3214       3215
  reel 2      3714       3728
  reel 3      4214       4227
  reel 4      4714       4723
  reel 5      5214       5218

reel 1 landed at 3214 = 2513.7 (answer) + 350 (stopEase) + 350 (poolFill)
staggers preserved at 500 ms throughout
reelStops [21, 7, 15, 2, 6]      gridMatchesPayload: TRUE
```

The trace shows the reels turning continuously through `minSpin` with `landsAt: null` — **no
stutter, no pause, nothing waiting** — and the schedule appearing the moment the answer lands. This
is the case where "the landed grid matches the payload" is genuinely at risk, and the `poolFill`
term in §3 is what makes it safe.

Restoration verified: `:4096` has 0 listeners, the platform is back on `:4100` (a spin answers in
0.013 s), `git status services/ games/` empty.

<a name="h"></a>
### H · Blur — both atlases, two sheets, the guard holding

The frame table is in §4: **identical frame names, identical origins, different sheets.** Both
lanes fetched (`symbols@2x.json`, `symbols-blur@2x.json`), `bothSheetsDeclared: ['symbols',
'symbols-blur']`, `identicalFrameNames: true`.

The behavioural half, sampled across a whole spin (205 samples, one per 16.7 ms frame):

```
t=  17  .....   0/35 sprites blurred     ← spin-up, below the threshold
t= 217  BBBBB  35/35
t=1017  BBBBB  35/35
t=1217  .BBBB  28/35                     ← reel 1 has eased below 8 rows/s
t=1817  ..BBB  21/35
t=2217  ...BB  14/35
t=2817  ....B   7/35
t=3217  .....   0/35                     ← all five sharp before the last one lands

at rest, before and after: 0/35 blurred
```

Sharp at rest, blurred at speed, and each reel sharp **before** it arrives.

<a name="i"></a>
### I · Nothing created or destroyed while spinning — §11.4

Sampled across a whole spin, not at its ends:

```
samples taken                         205
distinct display-object counts seen   [70]        ← one value
distinct sprite counts seen           [35]        ← one value
texture uid union                     222 … 242, size 20
  sharp block   222, 224, 225, 226, 227, 228, 229, 230, 231, 232
  blurred block 233, 234, 235, 236, 237, 238, 239, 240, 241, 242
ever outside the known twenty         false
at rest: 9 distinct uids (nine distinct symbols happen to be on screen), 0 blurred
```

**70, not step 13's 69**, and it is not this step's doing: `measure()`'s labels show the extra one
is `bar.spinButton`, which step 15 added. **Step 16 added no display objects at all** — twenty
textures share thirty-five sprites exactly as ten did.

**The gap at 223.** The twenty are two blocks of ten with one number missing between them. That is
`PixiAssets`' own `Texture` for the blurred sheet, minted when `frameTexture` first loaded that
file and never drawn by anything: the sharp sheet's cache texture, then sharp PIC1 (222), then the
blur sheet's cache texture (223), then blurred PIC1 (224). It is borrowed, not owned — which is the
ten-lap table's subject below.

**Allocation, measured directly.** `step` is *advance + render*, and at rest `advance` returns on
its first line — so the same number of `step` calls at rest measures Pixi's renderer alone, and the
difference is the reel path. Three alternating repetitions of 1,200 resting frames and ~1,224
spinning frames:

```
bytes/frame, renderer only           143.7   143.2   144.1
bytes/frame, renderer + reel path    -712.6  -40.1   -28.6
```

The renderer's own figure is stable to 0.5%. **Every spinning measurement is negative** — a
garbage collection ran inside each of those windows and none ran inside the resting ones, which is
itself the finding: the reel path's per-frame allocation is below the noise floor of a heap
measurement that can resolve 144 bytes. This is corroboration; the exact evidence is the constant
object count and the closed uid set above.

<a name="j"></a>
### J · Ten laps

Lobby ↔ game ten times, spinning `[25,23,26,19,18]` once per lap and running the animation to the
end each time:

```
lap  1 | canvas 1 | ticker 3 | shared 7/7 | c1/d0/live1  | configs  1 | spins  1 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap  2 | canvas 1 | ticker 3 | shared 7/7 | c2/d1/live1  | configs  2 | spins  2 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap  3 | canvas 1 | ticker 3 | shared 7/7 | c3/d2/live1  | configs  3 | spins  3 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap  4 | canvas 1 | ticker 3 | shared 7/7 | c4/d3/live1  | configs  4 | spins  4 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap  5 | canvas 1 | ticker 3 | shared 7/7 | c5/d4/live1  | configs  5 | spins  5 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap  6 | canvas 1 | ticker 3 | shared 7/7 | c6/d5/live1  | configs  6 | spins  6 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap  7 | canvas 1 | ticker 3 | shared 7/7 | c7/d6/live1  | configs  7 | spins  7 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap  8 | canvas 1 | ticker 3 | shared 7/7 | c8/d7/live1  | configs  8 | spins  8 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap  9 | canvas 1 | ticker 3 | shared 7/7 | c9/d8/live1  | configs  9 | spins  9 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K
lap 10 | canvas 1 | ticker 3 | shared 7/7 | c10/d9/live1 | configs 10 | spins 10 | obj 70 sprites 35 tex 10 | lands 1400,1900,2400,2900,3400 | top K,K,K,K,K

lap1EqualsLap10: true
after leaving: live 0, canvas 0, slot=null reels=null spin=null motion=null game=null
```

**BOTH SHEETS, BORROWED AND NEVER DESTROYED** — the over-destroy check applied to two atlases:

```
lap  1  symbols@2x.png=10/false   symbols-blur@2x.png=11/false
lap  2  symbols@2x.png=10/false   symbols-blur@2x.png=11/false
   …
lap 10  symbols@2x.png=10/false   symbols-blur@2x.png=11/false
```

Two numbers moved from step 15's table and both are accounted for: **`ticker 3`** (was 2) is
`ReelSpin`'s one listener, added once in its constructor and removed once in `destroy` — *not* added
per spin, which is precisely the leak this column exists to catch; **`shared 7/7`** (was 6) is the
blurred sheet joining the borrowed list.

<a name="k"></a>
### K · Still true

```
pnpm -r build        0 errors
pnpm lint            clean
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text within their envelopes.

git status games/    (empty — math, assets and manifests byte-identical)

THE CHUNK SPLIT:
  index.html loads exactly one entry: assets/index-IudhGIAT.js
  entry chunk 28,107 bytes (step 15: 27,261 — +846), contains "pixi": FALSE
  25 chunks total; largest WebGLRenderer (71,386), Geometry (65,328), GraphicsContext (61,717)
  entry carries "/slot/":        TRUE   ← correct: HttpSpinSource is kernel, statically imported
  entry carries "symbols-blur":  TRUE   ← correct: loadGamePack is kernel too, and it names both
  GameScene chunk carries it:    FALSE  ← correct: ReelView DERIVES `symbol.blur.<x>` at runtime
  entry carries "evaluateSpin":  FALSE  ← still true; the client has no evaluator

one session per page load:  window.sessionOpens() === 1 on both routes, hard-loaded

lobby regions:  7   ([debug] layout outlines on — 7 regions … all 7 agree with their art)
game  regions: 21   ([debug] layout outlines on — 21 regions … all 21 agree with their art)
                    grid 914×552 in a 916×554 area, slack 2/2 absorbed by centring
```

### Two more, because the behaviour around them changed

**Hammering the button while the reels turn.** Eleven presses in one turn of the event loop:

```
requests sent: 1        (the count after each of ten extra presses: 1,1,1,1,1,1,1,1,1,1)
```

**The failure path, with motion.** `:4100` killed, platform up:

```
HTTP 502  "the slot service for 'dragon-run' did not answer" … "Start it with `pnpm slot`.
           THE ROUND WAS RELEASED: nothing was rolled and nothing was debited"
reels ran the full profile and came back down: 2367, 2867, 3367, 3867, 4367
gridUnchanged: true   stopsUnchanged: true   balanceUnchanged: true   buttonUsableAgain: true
handles still alive:  slot, reels, spin, motion
```

The base is 2367 rather than 1400 because the rejection landed at t ≈ 1667 on the stepped clock:
`max(1400, 1667 + 350 + 350)` — the same arithmetic as test G, reached by a different route.

**Step 13's control is untouched.** `window.reels.setOffsets([5,4,7,6,2])` still jumps and still
returns `PIC2 9 10 K K / A PIC1 PIC3 PIC3 PIC1 / PIC3 10 9 10 PIC3`.

---

## 7 · A FINDING, AND IT IS NOT AN APP BUG

**A backgrounded tab freezes a spin mid-flight, and `#spinInFlight` stays true while it does.**
Found the expensive way: test G's first attempt read `pos: 0` and `spinning: true` for six seconds
and I assumed a bug in the scheduling. It was not:

```
document.hidden: true    visibilityState: "hidden"    requestAnimationFrame calls in 600 ms: 0
motion.clock(): { t: 0, wall: 0, timeScale: 1 }
```

The Browser pane was hidden, so `requestAnimationFrame` never fired, so Pixi's ticker never ran, so
`advance` was never called and the clock never moved. **This is correct behaviour and the least bad
option available** — the alternative, advancing by wall-clock time on return, would make the reels
jump several seconds' worth of strip the instant the tab is looked at. The spin resumes exactly
where it stopped when the tab returns, because the clock is a sum of deltas and nothing timed out.

It is on the debt list (item 21) because it is not free: the round **settled on the server** the
moment it was rolled (§7.4), so a player who backgrounds a tab mid-spin has money that has moved
and reels that have not. Step 23's `spinTimeout` is the mechanism that would notice, and step 23
owns what to do about it. Recording it now so that step is not surprised by it.

---

## 8 · THE DEBT LIST

Step 15's seventeen, unchanged and carried forward — none of them was touched:

| # | item |
|---|---|
| 1 | `lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text, and the placeholder symbol art its baked id labels. |
| 2 | `?debug=layout` does not survive a navigation. Re-confirmed this step; the 7 and 21 were read by hard-loading both URLs. |
| 3 | The ten-lap tables' canvas pixel hash measures a cleared framebuffer. |
| 4 | Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache. |
| 5 | The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does. |
| 6 | Pixi 8.20.1's `BitmapText` bounds are displaced upward. A note for step 21. |
| 7 | The grid will have two sources of truth — `config.json` and §12.5's manifest, which still does not exist. `gameId` is stated in four places. |
| 8 | `tools/math-validate` is not typechecked by `pnpm -r build`, and is not importable as a function. |
| 9 | `tools/assetgen/mock.py`'s win frames highlight three different symbols. |
| 10 | The startup gate does not survive deployment — step 24 needs a deploy-time equivalent. |
| 11 | The platform proxy has no upstream timeout, on either route. Step 23. |
| 12 | Two concurrent spins from one session with DIFFERENT `clientRoundId`s can race the wallet. The in-flight boolean is a client-side stopgap. |
| 13 | A recorded seed does not pin the maths it was rolled against. |
| 14 | The placeholder paytable pays back more than it takes. |
| 15 | The maintenance pass's record is `docs/decisions.md` alone. |
| 16 | The control-character guard was not built. A tool, and a tool belongs in a maintenance pass. |
| 17 | §7.1's "the swap touches exactly one file" is true for SLOT traffic and not for the socket — `core/session.ts` and `lobby/catalog.ts` sit behind no seam. |

**Four added by this step:**

| # | item |
|---|---|
| **18** | **THE BLUR SHEET IS DOWNLOADED ON EVERY GAME ENTRY, INCLUDING ENTRIES WHERE NOBODY PRESSES SPIN.** A second 2048px file, decoded and uploaded to the GPU at boot. It is paid at boot deliberately — a texture uploading mid-spin is a frame drop at the exact moment the player is watching the reels — but the *right* answer is §12.5's critical/deferred lanes, which still do not exist. |
| **19** | **THREE TIMING NUMBERS ARE NOT §11.3's** — `reel.speed`, `reel.overshoot`, `reel.blurAbove`. They are required (you cannot integrate a speed you have not been given), they are labelled as additions in `core/timing.ts`, and none can change a landing time. **They are tuning decisions the owner has not made.** §11.3's own instruction is that these get tuned by playing. |
| **20** | **A FAILED SPIN RUNS THE FULL 3.4 s PROFILE BEFORE THE REELS COME BACK**, even when the 502 arrives in five milliseconds. It is honest (there is nowhere else to land) but it is not a designed failure experience. Step 23 owns what a failure should look like — and whether the reels should hold for a retry rather than land at all. |
| **21** | **A BACKGROUNDED TAB FREEZES A SPIN MID-FLIGHT** while the round has already settled on the server. §7 above. Step 23's territory. |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

Three terminals:

```bash
pnpm -r build && pnpm platform
```

```bash
pnpm slot
```

```bash
pnpm dev
```

Open `http://localhost:5173/dragon-run`. **Stop everything with
`lsof -ti:4000,4100,5173 | xargs kill` when you are done.**

### 1 · Press the button and WATCH

That is the step. The reels accelerate over a quarter of a second, blur, and come down one at a
time from the left — reel 1 at 1.4 s, then one every half second — each easing for a third of a
second, crossing its stop and settling back onto it. The balance changes when the reels stop, not
before.

### 2 · Check the landed grid against the payload BY HAND

```js
window.spin.last().reelStops
```

```js
window.reels.grid()
```

Trace it yourself in `reelStrips.json`: for each reel, the strip at `(stop + row) % 30`. **That is
the step's done-when**, and it is the check worth doing before any of the automated ones.

### 3 · The canonical spin, animated

```bash
lsof -ti:4100 | xargs kill; pnpm slot:debug
```

```js
window.spinSource.debugForceOffsets([25,23,26,19,18]); window.spin.press();
```

Five Ks across the top, two wilds in the middle, **940,000** across nine lines — arriving over
three and a half seconds instead of instantly.

### 4 · TURBO, BY HAND — the learning goal, felt rather than read

```js
window.motion.timeScale(0.71); window.spin.press();
```

The whole thing shortens in proportion: reel 1 at 0.99 s instead of 1.4, the gaps 355 ms instead of
500, the ease and the bounce shorter with them. **One number. Nothing else was changed.** Put it
back with `window.motion.timeScale(1)`.

Try `0.3`, or `2.5` for a slow-motion spin, and watch that the stagger and the bounce stay in
proportion at every value. That is what "turbo is a pure time scale" means, and it is the reason
the motion is on a delta clock instead of five tweens.

### THINGS WORTH TRYING TO BREAK

| try this | what should happen |
|---|---|
| `window.motion.manual(true)` then `window.motion.step(3600)` in one go | The whole spin in one frame. It lands in **exactly** the same place — that is frame-rate independence, felt. `window.motion.manual(false)` to give the ticker back. |
| `window.motion.step(60)` sixty times vs `step(600)` six times | Identical positions at every shared checkpoint. Compare with `window.motion.sample()`. |
| Hammer the button as fast as you can | One request per answer. `window.slotStats().spins` rises by exactly one per completed spin. |
| Press, then watch `window.motion.sample()` mid-spin | Five rows: position, speed in rows/s, `blurred`, and `landsAt` — `null` until the server answers, then the scheduled landing. |
| `window.motion.landings()` after a spin | Five landings, scheduled and observed. Under `timeScale(1)` they are 1400/1900/2400/2900/3400. |
| **Start `pnpm slot` with a delay** — or point the platform at a slow stand-in as §G does | The reels keep turning past 1.4 s and land on the payload when it arrives. `landsAt` stays `null` while they wait. |
| Kill `pnpm slot`, then press | A 502. The reels run the full profile and land back **exactly** where they were; the grid and balance do not move; the button comes back. |
| `window.reels.cells().filter(c => c.blurred).length` mid-spin | 35 at full speed, falling by 7 as each reel eases, 0 at rest. |
| `window.reels.setMasked(false)` mid-spin | The four buffer rows per reel appear, scrolling. This is what the mask has been hiding since step 13. |
| `window.reels.setOffsets([5,4,7,6,2])` | Still jumps, untouched. It is the control the animated result is checked against. |
| Switch to another tab mid-spin, then come back | The reels freeze and resume exactly where they were. §7 — and the round has already settled on the server while you were away. |
| Enter and leave ten times, spinning each time | `window.slotStats()` shows configs and spins rising together; all five handles `null` after each exit. |

---

## NOT DONE HERE

**NO STATE MACHINE** — no seven states, no transitions table, no `READY_TO_STOP` as a named event,
no `GameStateMachine`, nothing under `core/fsm/` (**step 17**). NO STOP button, NO simultaneous
slam, NO `slamSettle` behaviour — the number is in the config with no reader. NO turbo BUTTON — the
`timeScale` is a value you set by hand. NO tap/tap-again/hold intents, NO `SPIN → STOP → AUTO`
label, NO fill sweep (step 18). NO win presentation, NO Stage A, NO Stage B, NO icon lighting, NO
loss messages (steps 19, 20). NO payline overlay (step 19). NO rollup, NO counters, NO flash, NO
`fitText` (step 21). NO bet stepper, NO optimistic debit — `balanceAfterBet` still arrives and is
still not read (step 22). NO retry, NO `spinTimeout` behaviour — the number is in the config and
nothing reads it (step 23). NO autoplay (step 20). NO per-game timing override. NO
`games/dragon-run/manifest.json`. NO edits to the math JSON or the asset manifests. NO
control-character guard — still debt item 16, and still a tool. `ARCHITECTURE.md`,
`ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and `CLAUDE.md` untouched — the debt list is now
**twenty-one** items and it is the owner's.
