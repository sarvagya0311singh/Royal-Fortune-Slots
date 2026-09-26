# Maintenance — STOP reachability

**Not a numbered step.** It renumbers nothing and step 19 has not started. Precedent: the font
vendoring at step 03 and the frame centring after step 07 were done the same way — real work,
recorded in `docs/decisions.md`, outside `ARCHITECTURE.md` §13's numbering.

**This one gets a record document.** Debt item 15 records that the second maintenance pass never
wrote one and that its decisions survive only as twenty-three lines in `docs/decisions.md`. This
is the correction of that habit, not just of the behaviour.

**It is the first time `ARCHITECTURE.md` has been AMENDED rather than clarified.** Every previous
change to that file corrected something that was wrong, or recorded something that had been
measured. This one changes what the architecture *says the product should do*, on the owner's
ruling, and the old text is preserved in `ERRATA-design-brief.md` and quoted below.

**Closes debt item 27.** Items 26, 28, 29 and 30 stay open and were not touched.

---

## 1 · THE RULING

`STOPPING` gains a second self-transition:

```ts
STOPPING: { STOP_PRESSED: 'STOPPING' }      // legal here, changes no state
```

so STOP is available for as long as the reels are moving, instead of for the ~20 ms between the
press and the server's answer.

### Why this is an amendment and not a bug fix

§10.1's table is the authoritative definition and **the behaviour built at step 18 is faithful to
it**. What step 18 *measured* is that §11.1 lists "player presses STOP" as one of three everyday
behaviours while the table makes it a twenty-millisecond window. The owner has ruled that **§11.1
is right and the table was incomplete**.

---

## 2 · §10.1's TABLE, BEFORE AND AFTER

**Before:**

```ts
  SPINNING:   { STOP_PRESSED:   'SPINNING',       // legal here, but changes no state
                READY_TO_STOP:  'STOPPING',
                REQUEST_FAILED: 'ERROR' },
  STOPPING:   { REELS_LANDED: 'EVALUATING' },
```

**After:**

```ts
  SPINNING:   { STOP_PRESSED:   'SPINNING',       // legal here, but changes no state
                READY_TO_STOP:  'STOPPING',
                REQUEST_FAILED: 'ERROR' },
  STOPPING:   { STOP_PRESSED: 'STOPPING',          // legal here, but changes no state
                REELS_LANDED: 'EVALUATING' },
```

**Seven states. Twelve rows became thirteen.** Eleven events, unchanged — `STOP_PRESSED` already
existed.

---

## 3 · THE MEASUREMENT THAT FORCED IT

Step 18's §8 raised it; this pass measured it again, **both rules on the same spin**, so the two
numbers come from the same milliseconds rather than from two different runs. The pre-amendment
predicates are written out in the test from §10.3 and §10.4 as they read before.

"The window" is every millisecond during which the button is **enabled** *and* a tap on it would
**mean STOP**. Both conditions together — either alone would pass against a change that did
nothing.

```
BEFORE   window      0 ms      (from 9 ms to 9 ms)        states spanned: SPINNING
AFTER    window  3,397 ms      (from 9 ms to 3,406 ms)    states spanned: SPINNING, STOPPING
```

A second, independent run measured the before-window as **19 ms** — the gap between `SPIN_PRESSED`
and `READY_TO_STOP` in the overlay's ring:

```
SPIN_PRESSED@27938    READY_TO_STOP@27957    →  19 ms
```

The `0 ms` above and the `19 ms` here are the same fact sampled two ways: the sampling loop runs
every 8 ms, so on that particular spin it caught the old window in exactly one sample and reported
a zero-width span. **Both are reported rather than the flattering one.**

The trace, which is the readable version:

```
   9 ms   SPINNING    old: true    new: true
  20 ms   STOPPING    old: false   new: true
  29 ms   STOPPING    old: false   new: true
  …
2584 ms   STOPPING    old: false   new: true
3406 ms   STOPPING    old: false   new: true
```

---

## 4 · WHAT WAS CHANGED

### `ARCHITECTURE.md` — exactly three edits, and no others

The whole diff:

```diff
@@ §10.1 @@
-  STOPPING:   { REELS_LANDED: 'EVALUATING' },
+  STOPPING:   { STOP_PRESSED: 'STOPPING',          // legal here, but changes no state
+                REELS_LANDED: 'EVALUATING' },
@@ §10.3 @@
-    spin: to === 'IDLE' || to === 'SPINNING' || to === 'PRESENTING',
+    spin: to === 'IDLE' || to === 'SPINNING' || to === 'STOPPING' || to === 'PRESENTING',
@@ §10.4 @@
-| tap in `SPINNING` | `STOP_PRESSED` — button goes disabled, reels stop as soon as the result lands |
-| tap in `SPINNING` again | ignored; the button is already disabled |
+| tap in `SPINNING` or `STOPPING` | `STOP_PRESSED` — button goes disabled, reels stop as soon as the result lands |
+| tap in `SPINNING` or `STOPPING` again | ignored; the button is already disabled |
```

Nothing renumbered, nothing reworded, §13 untouched.

### Code — four sites, and **three of them had to move together**

| file | change |
|---|---|
| `client/src/core/fsm/transitions.ts` | the row. `TRANSITION_COUNT` moved 12 → 13 **by itself**, because it is counted from the table. |
| `client/src/game/SpinButtonIntents.ts` | `STOPPING: null` → `STOPPING: 'STOP_PRESSED'` in §10.4's table. |
| `client/src/game/GameScreen.ts` | `enablementFor` gained `state === 'STOPPING'`, still ANDed with `!wantsStop`. `bet` untouched. |
| `client/src/game/ReelSpin.ts` | **an unplanned correction the amendment exposed — §6.** |

### THE ROW ALONE WOULD HAVE BEEN INERT

§10.3's enablement did not list `STOPPING`, so **the button is dark there**. The button is what
sends the event and nothing else in the client can reach it. Add the table row alone and:

* the event is legal and unsendable,
* the 7 × 11 matrix reports 13 accepted and looks right,
* `acceptedMatchesTable` is true,
* every other test still passes,
* **and the amendment does nothing at all.**

That is this project's most-repeated failure shape — a change that cannot take effect and a suite
that cannot notice. It is why §5's headline is a **number in milliseconds** and not a boolean, and
why the matrix below is **printed in full** rather than counted.

### A HAZARD THE COUNTED EXPECTATION CREATES

`TRANSITION_COUNT` is derived from the table, which is normally a virtue — the expectation cannot
drift from the data. Here it cuts the other way: **a row added by mistake would update its own
expectation**, and the headline assertion `accepted === expected` would still read true. The
thirteen are therefore listed out below so a human reads them. The same is now true of
`SpinEvent`: deleting *one* of the two `STOP_PRESSED` rows would compile silently, where deleting
the only one used to be a type error. Noted in `transitions.ts`.

---

## 5 · ACCEPTANCE

### 1 · THE STOP WINDOW — §3 above. **0–19 ms → 3,397 ms.**

### 2 · THE FULL 7 × 11 MATRIX

```
FROM \ EVENT SPIN_PRES  STOP_PRES  READY_TO_  REQUEST_F  REELS_LAN  WINS_FOUN  NO_WINS    PRESENTAT  RECOVER    RESULT_FO  NO_ROUND
IDLE         SPINNING   ·          ·          ·          ·          ·          ·          ·          ·          ·          ·
SPINNING     ·          SPINNING   STOPPING   ERROR      ·          ·          ·          ·          ·          ·          ·
STOPPING     ·          STOPPING   ·          ·          EVALUATIN  ·          ·          ·          ·          ·          ·
EVALUATING   ·          ·          ·          ·          ·          PRESENTIN  IDLE       ·          ·          ·          ·
PRESENTING   SPINNING   ·          ·          ·          ·          ·          ·          IDLE       ·          ·          ·
ERROR        ·          ·          ·          ·          ·          ·          ·          ·          RECOVERIN  ·          ·
RECOVERING   ·          ·          ·          ·          ·          ·          ·          ·          ·          STOPPING   IDLE

attempts 77    accepted 13    ignored 64    expected 13    acceptedMatchesTable: true
routesReachTheirStates: true
```

**The thirteen, read rather than counted:**

```
IDLE       --SPIN_PRESSED-->      SPINNING
SPINNING   --STOP_PRESSED-->      SPINNING
SPINNING   --READY_TO_STOP-->     STOPPING
SPINNING   --REQUEST_FAILED-->    ERROR
STOPPING   --STOP_PRESSED-->      STOPPING       ← THE NEW ROW
STOPPING   --REELS_LANDED-->      EVALUATING
EVALUATING --WINS_FOUND-->        PRESENTING
EVALUATING --NO_WINS-->           IDLE
PRESENTING --SPIN_PRESSED-->      SPINNING
PRESENTING --PRESENTATION_DONE--> IDLE
ERROR      --RECOVER-->           RECOVERING
RECOVERING --RESULT_FOUND-->      STOPPING
RECOVERING --NO_ROUND-->          IDLE
```

### TEST A · §10.2's WORKED EXAMPLE SURVIVES

§10.2 reads: *"Hammer the spin button during `STOPPING` and nothing happens, because `STOPPING` has
no `SPIN_PRESSED` row."* **Still true** — only `STOP_PRESSED` was added, and the
`STOPPING`/`SPIN_PRESSED` cell above is still `·`. Confirmed by measurement, because a reader who
knows the example will assume it broke:

```
ten SPIN_PRESSED sent directly into STOPPING
  everAccepted          false
  requests              0
  ignoredByTheMachine   10
  state                 STOPPING  (unmoved)
```

### TEST B · THE SECOND-DEBIT BUG DOES NOT COME BACK IN A NEW STATE

Step 18 found that a self-transition called `#onEnterState`, which started a second **paid** spin,
and fixed it with `if (to === from) return;`. That guard is generic but had only ever been
exercised in `SPINNING`. Tested explicitly in `STOPPING`:

```
before the tap   state STOPPING   wantsStop false   enabled TRUE
after  the tap   state STOPPING   wantsStop true    enabled FALSE
  REQUESTS — must be 0:   0
  state unchanged:        true
  button dark AT the press: true

second tap       requests still 0

the ring:  STOPPING --STOP_PRESSED--> STOPPING
           STOPPING --STOP_PRESSED--> STOPPING

the slam it produced:  landings 685 × 5   spread 0 ms   grid matches payload
```

The overlay, for the record:

```
FSM  PRESENTING
  IDLE --SPIN_PRESSED--> SPINNING
  SPINNING --READY_TO_STOP--> STOPPING
  STOPPING --STOP_PRESSED--> STOPPING
  STOPPING --STOP_PRESSED--> STOPPING
  STOPPING --REELS_LANDED--> EVALUATING
  EVALUATING --WINS_FOUND--> PRESENTING
```

> Both taps appear because the harness emits straight at the sprite and bypasses Pixi's
> hit-testing. With a real finger the second could not fire — the button was already dark. Reported
> rather than filtered.

### TEST C · REELS ALREADY AT REST STAY AT REST

STOP at 2,000 ms, with reels 1 and 2 down (positions exactly 21 and 31):

```
at the stop   reel 1  pos 21    landsAt 1400   DOWN
              reel 2  pos 31    landsAt 1900   DOWN
              reel 3  pos 37.5  landsAt 2400   turning
              reel 4  pos 37.5  landsAt 2900   turning
              reel 5  pos 37.5  landsAt 3400   turning
              state STOPPING, button enabled

schedule after the stop   1400  1900  2200  2200  2200
  reels 1 and 2 kept their original landing times:  true
  reels 3-5 all rescheduled to one time:            true

PIXEL LEVEL — every one of the thirty-five sprites' y and symbol, compared:
  sprites that moved AT the reschedule (any reel):      []      ← none
  landed reels (1 and 2) that moved by end of spin:     []      ← none
  reel 1 and 2 columns identical before and after:      true

observed landings   1400  1900  2200  2200  2200
  spread of reels 3-5:  0 ms
  gridMatchesPayload:   true
```

**The per-reel design already handled it** — `#scheduleSlam` carries a landed reel's whole
schedule across untouched, `easeEnd` included, exactly as step 18's note said it would. Nothing was
widened.

### 5 · ENABLEMENT — fourteen rows, and **exactly one cell changed**

| state | wantsStop | spin (before) | spin (after) | bet | changed |
|---|---|---|---|---|---|
| IDLE | false | true | true | true | |
| IDLE | true | false | false | false | |
| SPINNING | false | true | true | false | |
| SPINNING | true | false | false | false | |
| **STOPPING** | **false** | **false** | **true** | false | **← THE ONE** |
| STOPPING | true | false | false | false | |
| EVALUATING | false | false | false | false | |
| EVALUATING | true | false | false | false | |
| PRESENTING | false | true | true | true | |
| PRESENTING | true | false | false | false | |
| ERROR | false | false | false | false | |
| ERROR | true | false | false | false | |
| RECOVERING | false | false | false | false | |
| RECOVERING | true | false | false | false | |

```
rowCount 14    allMatchAmended true    cellsChanged 1
the changed cell:  STOPPING / wantsStop=false:  spin false → true
bet unchanged everywhere:  true
```

`bet` was deliberately left alone: §10.3 enables it in `IDLE` and `PRESENTING` only, and a bet
stepper live while the reels are landing would be a bet changed after the money was spent.

### 6 · STOP STILL CHANGES NO OUTCOME — twenty spins, twenty moments, **twenty through the button**

Forced `[25,23,26,19,18]`; stop moments drawn uniformly from 0–3,300 ms, inside the 3,400 ms
profile so every spin gets one.

```
stop moments (ms):
   21   145   568   690   708   873  1006  1103  1285  1665
 1732  1749  1847  2170  2290  2721  2887  2904  3024  3245

via the BUTTON:            20        via motion.requestStop():   0
                                     (step 18 managed 8 and 12)
spins 20      requests sent 20      aborted 0
every grid matched its payload        TRUE
every payload was fresh               TRUE
every payload was the forced one      TRUE
every rescheduled set landed together TRUE

reels already DOWN at the stop:  0 → 9 spins,  1 → 4,  2 → 2,  3 → 2,  4 → 3
```

> **The measure changed and it had to.** Step 18 reported "spread across all five = 0" because STOP
> always arrived before any reel had landed. Now that STOP can arrive late, reels that are already
> down keep their original times, so the five-reel spread is *correctly* non-zero. The right
> measure is the spread of the reels the slam actually **rescheduled**, which is 0 in all twenty.
> Reporting the old measure would have looked like a regression; reporting only the new one without
> saying why would have looked like moving the goalposts.

### 7 · STILL TRUE

```
pnpm -r build        0 errors
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text within their envelopes.
git status games/    0 changes

entry chunk 33,932 bytes (step 18: 33,882 — +50, the row and one clause)
  contains "pixi":          FALSE      ← the lobby still downloads no renderer
  contains "STOP_PRESSED":  TRUE
  contains "rfs-debug-fsm": FALSE
  contains "holdFill":      FALSE
  25 chunks total

one session per page load:  window.sessionOpens() === 1 on both routes, hard-loaded
lobby regions:  7      game regions: 21

TURBO COMPOSES WITH A STOP PRESSED DURING `STOPPING`:
  at the stop   t 1200, state STOPPING, enabled true, timeScale 0.71, reels down 0
  schedule      1400 × 5 on the spin clock
  observed      995 × 5 wall  ( = 1400 × 0.71 )     spread 0 ms
  gridMatchesPayload: true
```

---

## 6 · A FINDING THE AMENDMENT EXPOSED — AND A REACHABLE CRASH IT INTRODUCED

**This is the part worth reading.** The amendment did not merely enable something; it made a
previously unreachable code path reachable, and that path was wrong.

### What happened

The first run of test B threw, out of a pointer handler, on the most ordinary sequence there is —
**press SPIN, press STOP** — against a localhost server:

```
ReelSpin.slam: reel 1 has only 6 rows left to travel and the pool is 7 deep, so it would land
still showing symbols chosen before the server answered. …
    at #assertPoolIsFed (ReelSpin.ts:479)
    at #scheduleSlam (ReelSpin.ts:454)
    at ReelSpin.requestStop (ReelSpin.ts:538)
    at Object.onGesture (GameScreen.ts:583)
```

### Why

Step 18's slam scheduled its ease to begin at `answeredAt + POOL_FILL_MS`, and `POOL_FILL_MS` is
`REEL_POOL_DEPTH / SPEED` — **seven rows' worth of milliseconds at FULL SPEED**. A STOP pressed
immediately after a fast answer schedules that ease while the reel is still in `spinUp`, where it
has not reached full speed. Measured:

```
rows actually travelled in a 350 ms window, by when the answer arrived:
  answered at    0 ms   →  4.50 rows      (needs 7)
  answered at  100 ms   →  6.10 rows      (needs 7)
  answered at  250 ms   →  7.00 rows
  answered at 1000 ms   →  7.00 rows
  answered at 3000 ms   →  7.00 rows
```

**Step 18 could not have found this**, and not for want of testing: a STOP that early was
*unreachable*. The machine had already left `SPINNING` and a tap in `STOPPING` meant nothing. Its
test D case 1 measured the same arithmetic by calling `requestStop()` directly at t = 800 ms, by
which time the reel is long past `spinUp`.

**The normal profile is not affected**, and that is provable rather than hopeful: its base is
`max(minSpin, …)` so the ease never begins before 1,050 ms, by which time **18.5 rows** have
passed.

### The fix, and what it is not

`POOL_FILL_MS` is a *time* standing in for a *distance*, and the substitution is only valid at full
speed. The ease now starts when the reel has actually **travelled** the seven rows:

```ts
const poolFedAt = freeTimeAtRow(freePosition(answeredAt) + REEL_POOL_DEPTH);
const easeFrom  = Math.max(trigger, poolFedAt);
```

`freeTimeAtRow` is the exact inverse of `freePosition` — a square root during the ramp, a line
after it. **At full speed the two expressions give the same millisecond**, so nothing about the
normal profile, or about any slam scheduled after `spinUp`, moved at all.

**THE GUARD WAS NOT WIDENED, SOFTENED OR CAUGHT.** Its tolerance is untouched and it is still
uncaught. The *schedule* was corrected to satisfy it. That is the third correction to step 18's
slam arithmetic and, like the first two, it is recorded rather than folded in silently.

> It is also the fourth time in four sessions that a guard this project was told to keep has earned
> its keep — and the first time one has caught a fault introduced by a *specification change*
> rather than by code.

---

## 7 · WHAT LOOKS BROKEN AND IS CORRECT

**The button now reads STOP for about three and a half seconds instead of about twenty
milliseconds.** That is the amendment working. Before it, the pill flicked to STOP and back so
fast that on most spins a player would never see it.

---

## 8 · WHAT WAS DELIBERATELY NOT TOUCHED

* **No step 19.** No win box content, no overlay, no `cells`, no paytable.
* **No other rows.** `transitions.ts` gained one and only one.
* **Debt items 26, 28, 29 and 30 stay open.** Autoplay still stalls in `PRESENTING` on a win (26);
  §11.1's "~0.2 s" is still sometimes 0.55 s (28); the slam reschedule still re-aims every on-screen
  symbol in one frame (29); a thrown schedule still leaves `ReelSpin` half-applied (30).
* **No refactoring** of `ReelSpin`, `SpinFsm` or the intent layer beyond the lines named in §4 and
  the correction in §6.
* **No edits** to the math JSON, the asset manifests, `docs/ART-BRIEF.md` or `CLAUDE.md`.
* `ERRATA-design-brief.md` gained **one entry**, recording the amendment and preserving the old
  table.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm -r build && pnpm platform
```
```bash
pnpm slot
```
```bash
pnpm dev
```

Open `http://localhost:5173/dragon-run?debug=fsm`. Stop everything with
`lsof -ti:4000,4100,5173 | xargs kill`.

### The one thing to do

**Press SPIN, then press STOP at any point while the reels are turning.** Before this amendment
that only worked if you caught a twenty-millisecond window; now it works for the whole spin. The
five reels slam together, the button goes dark the instant you press, and the grid is still the
one the server sent.

| try this | what should happen |
|---|---|
| Press SPIN then STOP immediately | The reels still run ~550 ms before slamming — that is §6's pool fill, and before today it threw. |
| Press STOP at ~2 s, when reels 1 and 2 are down | Those two do not move at all; 3, 4 and 5 land together 200 ms later. |
| Press STOP twice | The second does nothing; the button was already dark. |
| Hammer SPIN during `STOPPING` | Nothing. §10.2's worked example is intact — `STOPPING` still has no `SPIN_PRESSED` row. |
| `window.fsm.history()` after a STOP | `STOPPING --STOP_PRESSED--> STOPPING`, recorded as a self-transition. |
| `window.controls.enablementFor('STOPPING', false)` then `(…, true)` | `spin: true` then `spin: false` — the one cell the amendment changed, and `wantsStop` closing it again. |
| Turn turbo on, then STOP mid-spin | Composes: the slam lands at `0.71 ×` the normal figure, spread 0. |
| Check `window.fsm.transitionCount` | **13.** It counts itself from the table — which is why the matrix has to be read, not just compared. |

---

## 9 · POSTSCRIPT, SAME DAY — A DEADLOCK THIS AMENDMENT MADE EASY TO HIT

Reported from real play within minutes of the amendment landing: **press spin, press it again, and
the button goes dark and never comes back.**

`ReelSpin.#wantsStop` was cleared only by `start()` and `placeAt()`. `GameScreen`'s enablement is
§10.3's expression ANDed with `!wantsStop`, so a flag that outlived the round left the button dark
in `IDLE` and `PRESENTING` — and the only thing that could clear it was `start()`, reached by
pressing the button the flag had just disabled:

```
STOP pressed → wantsStop true → button dark → no SPIN_PRESSED → no start() → wantsStop never cleared → …
```

Measured before the fix — the user's exact sequence, with hit-testing respected:

```
after press 2 (STOP)      wantsStop true   eventMode none
after the reels landed    wantsStop true   eventMode none    ← still set
after press 3             NOT DELIVERED — "button is dark"
three rounds attempted    1 spin requested
```

**The amendment did not create the bug; it made it reachable on the first try.** Before it, STOP
was a twenty-millisecond window most players would never hit. §8's list of "what was deliberately
not touched" did not include the flag's lifetime, and it should have: widening *when* a flag can
be set is a change to *how long* it is set.

**Fixed** by clearing `#wantsStop`, `#stopAt` and `#answeredAt` in `#finish` — where the reels come
to rest — since the flag's lifetime is the round's reel motion. It must not be cleared any earlier:
§10.4's third row is what it holds true from the press until the reels are down, and that was
verified to still hold (the button stays dark for the whole slam and goes live on the landing
frame). Ten rounds, every press delivered, ten requests. Shown to be load-bearing by reverting it:
one spin, then dead from round 2.

### AND THE REASON THIS DOCUMENT'S OWN TESTS MISSED IT

§5's acceptance 6 reports **"20 of 20 through the BUTTON"**. That harness drove the sprite with
`emit('pointerdown')`, which **bypasses Pixi's hit-testing** — so it could press a button whose
`eventMode` was `'none'`. Step 18's doc called that "stricter than the game"; it is the opposite.
The number was measuring the intent table, not the affordance.

**A harness that can do what a finger cannot is not measuring the product.** Every check of the
fix goes through a `tap()` that returns `{ delivered: false }` when the button is dark, which is
what makes "the button is dark" an outcome a test can fail on.

---

**Step 19 is the next session.**
