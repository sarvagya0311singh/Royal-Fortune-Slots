# Maintenance — the STOP face and autoplay

**Not a numbered step.** It renumbers nothing and step 19 has not started. The same posture as
`docs/maintenance/stop-reachability.md`: real work, recorded here and in `docs/decisions.md`, outside
`ARCHITECTURE.md` §13's numbering.

**No edit to `ARCHITECTURE.md` or `ERRATA-design-brief.md`.** Defect 2 is a READING of §10.4, not an
amendment to it, and it lives in `docs/decisions.md`.

Three defects, all found by the owner playing the game. A fourth thing the owner saw — autoplay
stopping after one or two spins — is **not** a defect and was deliberately not fixed (§5). A fifth,
found while measuring defect 2, **is** a defect, involves money, and was recorded rather than fixed
on the owner's ruling (§6).

---

## 1 · DEFECT 1 — THE STOP FACE NEVER APPEARED

### Root cause: a second source of truth, not a missing state

```ts
const faceFor = (state: SpinState): SpinFace => {
  if (autoplay?.running() === true) return 'auto';
  if (state === 'SPINNING') return 'stop';
  return 'idle';
};
```

The STOP amendment moved two things together: `transitions.ts`'s `STOPPING: { STOP_PRESSED }` row
and `enablementFor`'s `|| state === 'STOPPING'` clause. Its own note said "the row and this clause
move together or neither moves". **That was true and incomplete.** `faceFor` was a third
hand-written answer to the same question, *what does a tap mean right now?*, and it did not move.

So on every ordinary spin the pill said STOP for about 20 ms (`SPINNING`), then said SPIN in green
for the ~3.4 s of `STOPPING`, while a tap meant STOP. Pressing it set `wantsStop`, which disabled the
button — `alpha 0.45` over the same green texture. The owner's words: *"it just makes the spin button
a different colour."* That is exactly what it did.

### The fix: the face asks §10.4's table

The obvious patch, `|| state === 'STOPPING'`, would have fixed the symptom and left a list to forget
the next time a state learns to take a STOP. Instead the face is read off `intentFor('tap', …)`:

```ts
const faceFor = (state: SpinState): SpinFace => {
  const tap = intentFor('tap', state, { autoplay: autoplay?.running() ?? false });
  if (tap.autoplay === false) return 'auto';        // AUTO still outranks STOP
  if (tap.event === 'STOP_PRESSED') return 'stop';
  return 'idle';
};
```

The label now **cannot** disagree with what the button does, because one table answers both. AUTO
still outranks STOP, and that now comes from the table too: during autoplay *every* tap names
`autoplay: false`, so the precedence is stated once, in `intentFor`.

### The sweep for a fourth list

Every state-name literal in `client/src` outside `transitions.ts`:

| where | what it is | same defect? |
|---|---|---|
| `GameScreen.ts` `enablementFor`, **`spin` column** | `IDLE ‖ SPINNING ‖ STOPPING ‖ PRESENTING` — §10.3's expression, copied verbatim | **No — it agrees today.** It is exactly the set of states where the tap table is non-null. But it is a second hand-written list answering an overlapping question, and it is what the amendment nearly left behind. **Named, not fixed. Debt item 31.** |
| `GameScreen.ts` `enablementFor`, `bet` column | `IDLE ‖ PRESENTING` | No. Nothing else answers "may the bet change", so it has nothing to disagree with. |
| `GameScreen.ts` `window.spin.busy` | `SPINNING ‖ STOPPING ‖ EVALUATING` | No. A debug handle answering a different question: is a round in flight. |
| `GameScreen.ts` `#onEnterState` | a `switch` over all seven | No. Exhaustive, so the compiler catches a missing state. |
| `Autoplay.ts` | `to === 'IDLE'`, `fsm.state === 'IDLE'` | No. §10.4's literal sentence, one state, one owner. |
| `Autoplay.ts` (new) | `to === 'PRESENTING'` | No. The stall diagnostic in §5; one state, named on purpose. |

---

## 2 · DEFECT 2 — STOP WAS DEAD DURING AUTOPLAY

### The reading

```ts
if (context.autoplay) {
  return { kind: 'autoplay', on: false };      // unconditional, and BEFORE the table
}
```

§10.4's two rows are about **different things**:

```
row 2  "tap in SPINNING (or STOPPING) → STOP_PRESSED"            — the spin in flight
row 5  "tap during autoplay → autoplay stops AFTER the current spin"
                                                                 — whether a NEXT spin is armed
```

"After the current spin" is about **arming**, not about the reels. So a tap during autoplay does
**both**: autoplay goes off, and if the table gives that tap `STOP_PRESSED` in the current state,
that is sent too. The old code made row 2 unreachable during autoplay. That was a third behaviour
that neither row describes.

**Rejected alternative:** the first tap cancels autoplay and a *second* tap stops the reels. That
makes the button need two presses to do the one thing the player obviously meant, which is what the
owner reported as broken.

**Only `STOP_PRESSED` passes through — the owner's ruling this session.** The table's other event is
`SPIN_PRESSED`, in `IDLE` and `PRESENTING`, and `PRESENTING` is exactly where autoplay stalls on a
win. Passing `SPIN_PRESSED` through would make "stop autoplay" start one more paid spin. Rows 1 and 5
*are* about the same thing (whether a next spin starts), so they conflict and row 5 wins. Rows 2 and
5 are not, so they don't.

### The shape: `Intent` went from a union to a record

A union can only ever say one thing. The old three variants are three corners of the new record:

```ts
export interface Intent {
  readonly event: SpinEvent | null;     // what to send the machine
  readonly autoplay: boolean | null;    // on / off / leave alone
}
```

`{event: X, autoplay: null}`, `{event: null, autoplay: on}` and `{event: null, autoplay: null}` are
the old variants. `{event: 'STOP_PRESSED', autoplay: false}` is the corner that was missing. No
tuple, because a tuple's positions have no names. No callback, because that would have this file
*doing* something; it still only names. `intentFor` is still pure, and the precedence rule is still
a rule inside it, not a row in the table, because it is indexed on something the table is not.

`GameScreen` gained one `perform(intent)` that both the finger and `window.controls.gesture` go
through. Step 18 had the three branches written out twice, and teaching both copies the new case
would have been a second copy of the fix. Autoplay goes off **before** the event is sent.

---

## 3 · DEFECT 3 — THE BUTTON COULD STRAND ITSELF. **REPRODUCED.**

### The mechanism, read in Pixi 8.20.1's source first

`EventBoundary.notifyTarget` begins `if (!e.currentTarget.isInteractive()) return;`. So once
`setSpinEnabled(false)` sets `eventMode = 'none'`, the sprite receives **neither `pointerup` nor
`pointerupoutside`** for a press whose `pointerdown` it already had. (`mapPointerUp` does try to send
`pointerupoutside` to the press target, and `notifyTarget` drops it.)

### The reproduction — on unmodified code

The harness dispatches **real DOM `PointerEvent`s at the canvas**, at the button's on-screen centre,
so Pixi's own hit-testing decides delivery. This is the rule the postscript of
`stop-reachability.md` set: a harness that can press a dark button measures nothing. The button was
disabled mid-press through the real enablement path (a STOP sent through `window.controls.gesture`,
which is the same `intentFor` → `requestStop` → `applyEnablement` a finger uses).

```
1. tap SPIN (pointer 7)                       SPINNING    enabled true   pressing false  spins 8
2. pointerdown, pointer 7, in STOPPING        STOPPING    enabled true   pressing TRUE   spins 8
3. button DISABLED mid-press                  STOPPING    enabled false  pressing true   spins 8
4. pointerup, pointer 7, while disabled       STOPPING    enabled false  pressing TRUE   spins 8   ← never delivered
5. reels landed, button re-enabled            IDLE        enabled true   pressing TRUE   spins 8   ← stranded
6. pointerdown, pointer 9 (touch)             IDLE        enabled true   pressing true   spins 8   ← refused
7. pointerup, pointer 9                       IDLE        enabled true   pressing true   spins 8
8. 300 ms later                               STOPPING    autoplay TRUE  face auto       spins 9   ← !!
```

**Step 8 is worse than the hypothesis.** The stranded press's 600 ms timer was still armed. It fired
`hold` into whatever state the machine had reached — `IDLE` — and **turned autoplay on with no finger
on the button.**

Then, with autoplay turned off from the console:

```
touch tap, pointer 10 → spins +0      pressing true
touch tap, pointer 11 → spins +0      pressing true
touch tap, pointer 12 → spins +0      pressing true     ← TOUCH: dead for the rest of the screen's life
mouse down, pointer 7 (the stranded id)                  pressing true   (down refused)
mouse up,   pointer 7 → spins +0      pressing false    ← MOUSE: one press swallowed, then it recovers
```

On a mouse the pointer id never changes, so the next release closes the stranded gesture instead of
starting a new one. On touch every contact gets a new id, so nothing ever matches again.

### The owner's specific path does NOT strand — stated plainly

*Hold in `IDLE` past 600 ms, keep holding through the landing:*

```
    1  pointerdown 20 in IDLE              IDLE      pressing true
  654  650 ms, still holding               STOPPING  autoplay true
 4008  observed SPINNING                   (the next autoplay spin)
 4859  pointerup 20 (through a landing)    STOPPING  pressing FALSE   ← delivered normally
 7574  fresh touch tap 21 → spins +1
```

Polling every 10 ms, `EVALUATING` was **never observed dark**. It is entered and left in the same JS
task: `#onEnterState('EVALUATING')` sends `WINS_FOUND`/`NO_WINS` before it awaits anything. So a
release cannot land in it. The button does go dark there, but only for zero wall-clock time.

**What this means for the owner's "sometimes stops responding".** The mechanism is real and this
session fixed it. But no ordinary player path was found that releases into a human-length dark
window today. `wantsStop` is only entered by a release, and `ERROR` is terminal. That changes at
step 23, when `ERROR → RECOVERING → IDLE` becomes real and a press held through a failure would
strand a live button. Defect 1 is at least as good an explanation for the report: a STOP press that
turned the green SPIN button dim reads as "stopped responding".

### The fix: a dark button ends the gesture

`SpinButtonRecogniser` gained `cancel()`, which is the same `end()` every other path out of a press
uses: pointer id, `held`, the timer and the sweep, all together. `GameScreen.applyEnablement` calls it
whenever `spin` comes out false, beside the one expression that decides enablement.

**Why not a second `pointerup` listener on the canvas:** that would give one gesture two owners (the
sprite while the button is live, the canvas while it is dark). Two owners of one gesture is the same
shape as the two sources of truth defect 1 was. And cancelling is what a disabled button *means*: a
release onto a dark button must not complete a tap, and a hold must not survive the button going dark.

**After:**

```
2. pointerdown, pointer 7, in STOPPING        pressing TRUE
3. button DISABLED mid-press                  pressing FALSE    ← cancelled at the disable
4. pointerup, pointer 7, while disabled       pressing false
5. reels landed, button re-enabled            pressing false
6. pointerdown, pointer 9 (touch)             pressing true
7. pointerup, pointer 9                       SPINNING   spins +1   ← delivered
8. 900 ms later (past the old timer)          autoplay false   spins +1 only
```

**A side effect, measured after only.** A press held *across a landing* is now cancelled at the
zero-width `EVALUATING` disable: `pressing` true in `STOPPING` → false on landing. No hold fires
900 ms later, the release does nothing, and the next tap works. Before the fix, that press's timer
would have gone on to fire `hold` in whatever state followed, which is the accidental autoplay above.

`pressing()` was already on `window.controls`. Its doc now says why it stays there.

---

## 4 · ACCEPTANCE

The harness throughout: real DOM pointer events at the canvas (hit-testing respected), the face read
off **the sprite's actual texture frame**, not off `faceFor`, and state from `window.fsm`.

### A · The face across a whole spin, sampled every ~100 ms

**BEFORE (unmodified code), an ordinary spin:**

```
    0  before PRESENTING  face=idle enabled=true  alpha=1
    2  press  SPINNING    face=stop enabled=true  alpha=1
  103         STOPPING    face=idle enabled=true  alpha=1
  203         STOPPING    face=idle enabled=true  alpha=1
   …  31 more rows, 305 → 3,340 ms, every one:  STOPPING  face=idle enabled=true alpha=1
 3442         IDLE        face=idle enabled=true  alpha=1
```

**BEFORE, with a STOP tapped at ~1,000 ms:**

```
 1013         STOPPING    face=idle enabled=true  alpha=1
 1014  TAP    STOPPING    face=idle enabled=false alpha=0.45  wantsStop=true   ← "a different colour"
 1115         STOPPING    face=idle enabled=false alpha=0.45
 1218         PRESENTING  face=idle enabled=true  alpha=1
```

**AFTER, an ordinary spin:**

```
    0  before IDLE        face=idle enabled=true  alpha=1
    2  press  SPINNING    face=stop enabled=true  alpha=1
  106         STOPPING    face=stop enabled=true  alpha=1
  207         STOPPING    face=stop enabled=true  alpha=1
   …  31 more rows, 309 → 3,364 ms, every one:  STOPPING  face=stop enabled=true alpha=1
 3465         IDLE        face=idle enabled=true  alpha=1
```

**AFTER, with a STOP tapped at ~1,000 ms:**

```
 1018         STOPPING    face=stop enabled=true  alpha=1
 1019  TAP    STOPPING    face=stop enabled=false alpha=0.45  wantsStop=true   ← STOP, pressed
 1122         STOPPING    face=stop enabled=false alpha=0.45
 1224         IDLE        face=idle enabled=true  alpha=1
```

Screenshot taken mid-spin: reel 1 landed, reels 2–5 still blurred, the pill red and reading **STOP**.

### B · The face cannot disagree with the button — fourteen rows

| state | autoplay | `intentFor('tap', …)` | face | |
|---|---|---|---|---|
| IDLE | off | `{event: SPIN_PRESSED, autoplay: null}` | idle | ✓ |
| SPINNING | off | `{event: STOP_PRESSED, autoplay: null}` | **stop** | ✓ |
| STOPPING | off | `{event: STOP_PRESSED, autoplay: null}` | **stop** | ✓ |
| EVALUATING | off | `{event: null, autoplay: null}` | idle | ✓ |
| PRESENTING | off | `{event: SPIN_PRESSED, autoplay: null}` | idle | ✓ |
| ERROR | off | `{event: null, autoplay: null}` | idle | ✓ |
| RECOVERING | off | `{event: null, autoplay: null}` | idle | ✓ |
| IDLE | on | `{event: null, autoplay: false}` | auto | ✓ |
| SPINNING | on | `{event: STOP_PRESSED, autoplay: false}` | auto | ✓ (autoplay outranks) |
| STOPPING | on | `{event: STOP_PRESSED, autoplay: false}` | auto | ✓ (autoplay outranks) |
| EVALUATING | on | `{event: null, autoplay: false}` | auto | ✓ |
| PRESENTING | on | `{event: null, autoplay: false}` | auto | ✓ |
| ERROR | on | `{event: null, autoplay: false}` | auto | ✓ |
| RECOVERING | on | `{event: null, autoplay: false}` | auto | ✓ |

**The check can fail** — the same checker run against the pre-fix `faceFor` logic:

```
STOPPING    tap→STOP_PRESSED  OLD face=idle ✗ reads idle where a tap means STOP
```

### C · STOP during autoplay — one tap

**BEFORE (unmodified code):**

```
mid-spin, before tap   STOPPING  face auto  autoplay true   wantsStop false
right after tap        STOPPING  face idle  autoplay false  wantsStop FALSE   ← no STOP
landed                 observed [1400, 1916, 2400, 2917, 3400]   spread 2,000 ms   ← the full profile
```

**AFTER:**

```
mid-spin, before tap   STOPPING  face auto  autoplay true   enabled true   spins 5
right after ONE tap    STOPPING  face stop  autoplay FALSE  enabled false  wantsStop TRUE   spins 5
landed                 observed [1267, 1267, 1267, 1267, 1267]   spread 0 ms   grid==payload true   spins 5
2.5 s later            IDLE      face idle  autoplay false  spins 5          ← nothing armed
ring: IDLE→SPINNING→STOPPING, STOPPING -STOP_PRESSED-> STOPPING, →EVALUATING -NO_WINS-> IDLE
```

**The negative — step 18's test E, autoplay OFF, unchanged:** forced `[25,23,26,19,18]`, twenty spins,
twenty random STOP moments from 35 ms to 3,187 ms, every one through the real button.

```
spins 20 · requests 20 · every grid matched its payload · every payload was the forced one
live at every tap · STOP took every time · every rescheduled reel set landed with spread 0
```

(All twenty STOPs landed in `STOPPING`, because at localhost latency `SPINNING` lasts about 20 ms. The
number of rescheduled reels ranged from 1 to 5 depending on how many had already landed. That is the
amendment's measure, and it is still correct.)

### D · Autoplay chains on losses — the stall is the WIN, not something random

Every request forced to the losing set `[5,4,7,6,2]`, autoplay started with a hold:

```
spin 1: IDLE -SPIN_PRESSED-> SPINNING -READY_TO_STOP-> STOPPING -REELS_LANDED-> EVALUATING -NO_WINS-> IDLE
spin 2: IDLE -SPIN_PRESSED-> SPINNING -READY_TO_STOP-> STOPPING -REELS_LANDED-> EVALUATING -NO_WINS-> IDLE
spin 3: IDLE -SPIN_PRESSED-> SPINNING -READY_TO_STOP-> STOPPING -REELS_LANDED-> EVALUATING -NO_WINS-> IDLE
spin 4: IDLE -SPIN_PRESSED-> SPINNING -READY_TO_STOP-> STOPPING -REELS_LANDED-> EVALUATING -NO_WINS-> IDLE
spin 5: IDLE -SPIN_PRESSED-> SPINNING -READY_TO_STOP-> STOPPING -REELS_LANDED-> EVALUATING -NO_WINS-> IDLE
spin 6: IDLE -SPIN_PRESSED-> SPINNING …                     (stopped by the harness)
```

Five losses, five chained spins, no stall. Then **unforced**:

```
spin 1: IDLE -SPIN_PRESSED-> SPINNING -READY_TO_STOP-> STOPPING -REELS_LANDED-> EVALUATING -WINS_FOUND-> PRESENTING
at the stall       PRESENTING  autoplay true  face auto  enabled true   (6 win events)
3 s later          PRESENTING  autoplay true  0 new transitions
console.info       [autoplay] Stopped on a win, and that is expected until step 20. …
                   To resume by hand: window.fsm.send('PRESENTATION_DONE').
after the hint     STOPPING    autoplay true                ← the run resumed
```

**This is what the owner is actually seeing.** Autoplay does not stop after "one or two random spins".
It stops on the first **win**, every time, and debt item 14's generous placeholder paytable makes the
first win arrive almost immediately. The first unforced spin above won.

### E · Defect 3 — reproduced; before and after in §3

### F · Still true

```
pnpm -r build        exit 0
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/    0 changes

THE CHUNK SPLIT:
  entry 34,212 bytes
    contains "pixi"          FALSE     contains "holdFill"       FALSE
    contains "SPIN_PRESSED"  TRUE      contains "rfs-debug-fsm"  FALSE
    contains "STOP_PRESSED"  TRUE      contains "evaluateSpin"   FALSE
    contains "AUTOPLAY"      TRUE      contains "turbo"          TRUE
  GameScene chunk contains "holdFill": TRUE    any chunk "rfs-debug-fsm": FALSE    25 chunks

lobby regions 7 · game regions 21 · window.sessionOpens() === 1

the 7 × 11 matrix:  77 attempts, 13 accepted, 64 ignored   (transitionCount 13)
§10.4's table:      14 cells, 5 named, 9 blank             (unchanged since the amendment)
enablement:         fourteen rows, identical to the amendment's table
                    spin true exactly for IDLE, SPINNING, STOPPING, PRESENTING with wantsStop false
                    bet  true exactly for IDLE, PRESENTING with wantsStop false
turbo:              setTurbo(true) → timeScale 0.71 ; setTurbo(false) → 1
hold boundaries:    release at 599 ms → IDLE → SPINNING, requests 1, autoplay false       ← a TAP
                    release at 603 ms (asked for 601; timer jitter) → autoplay TRUE at the
                    600 ms fire, face auto, requests 1; after the release still 1          ← a HOLD
pointer listeners:  4
```

The stall's `console.info` ships in the entry chunk, like every other `console.*` line in
`GameScreen` and `Autoplay`. It is a sentence, not a behaviour, and it is marked for deletion at step 20.

### What went wrong while measuring, so the next person does not re-hunt it

* **A hidden Browser pane stops Pixi rendering, and then hit-testing uses stale transforms.** DOM
  events reached the canvas but not the sprite until a screenshot woke the renderer. A run that
  "can't press the button" may be this, not the game.
* **`pnpm -r build` rebuilds `@rfs/contracts`, which makes Vite reload the page** and kills an
  in-flight in-page test. Build before a browser run, not during one.
* **One spin failed with "could not reach :4000"** right after an unprompted page reload, while the
  platform was up and logging rounds. It did not recur after a clean reload. Not investigated
  further; recorded so it is not mistaken for something this session caused.
* **The one-shot `debugForceOffsets` is consumed by the first of two overlapping requests**, which
  is how §6 was found. The harness forced every request by rewriting the `fetch` body instead.

---

## 5 · NOT A DEFECT — autoplay stopping on a win. **NOT FIXED, ON PURPOSE.**

Debt item 26. `PRESENTATION_DONE` has no firer until step 20 builds §11.2's autoplay variant. §13
row 20's done-when is *"autoplay never gets stuck on a win"*, and making that true now would make
step 20's only test pass before step 20 runs. **Nothing fires `PRESENTATION_DONE`.** What changed is
that the stall now explains itself: one `console.info` from `Autoplay.ts`, only while autoplay is
running and the machine enters `PRESENTING`, naming the stall, that it is expected, that step 20
closes it, and the console line that resumes the run by hand. It sends nothing.

---

## 6 · FOUND WHILE MEASURING D — EVERY CHAINED AUTOPLAY SPIN IS TWO PAID REQUESTS

**Not fixed, on the owner's ruling this session. Debt item 32.**

```
6 SPIN_PRESSED transitions  →  11 HTTP spin POSTs  →  11 settled rounds on the platform
                              (1 from Autoplay.start(), then 2 for each of the 5 chained spins)
```

**Cause.** `SpinFsm.send` tells each listener `this.#state`, read fresh (step 17's deliberate design,
documented in `SpinFsm.ts`). Autoplay subscribes before the effects subscriber. When a round ends in
`IDLE`:

```
send(NO_WINS): EVALUATING → IDLE
  ├─ Autoplay listener (to = IDLE) → send(SPIN_PRESSED): IDLE → SPINNING
  │     └─ effects listener (to = SPINNING, from = IDLE) → #onEnterState(SPINNING) → request A
  └─ effects listener (to = this.#state = SPINNING, from = EVALUATING) → to !== from
        → #onEnterState(SPINNING) → request B
```

Step 17's note says telling listeners the fresh state "is correct for anything whose job is 'make
the world match the machine'". The effects subscriber's job is *entering a state starts the work*,
and that is not idempotent. Step 18's `to === from` guard does not catch it, because `from` is the
outer transition's. The second payload overwrites `#lastResult`. The grid still matched its payload
in every run here, because the second answer arrived before the landing. But the platform settles
both rounds, so the player is debited twice.

**It was present at step 18.** Test G's chaining table reads "lap 1 spins 4, lap 2 spins 6, lap 3
spins 8". That's +2 per lap, and it was recorded as `chained: true`.

**Three candidate fixes, for the session that takes it:** (a) Autoplay defers its send to a
microtask, which is local but leaves the hazard for any other nested sender; (b) `SpinFsm` becomes
run-to-completion, queueing a send made during notification, which is the root fix but changes step
17's documented behaviour; (c) the effects subscriber ignores a notification whose `to` is no longer
the transition it was told about. The owner rules.

---

## 7 · WHAT WAS DELIBERATELY LEFT ALONE

* **No step 19.** No win box content, no overlay, no `cells`.
* **No `PRESENTATION_DONE` firer** (§5) and **no fix for §6** (owner's ruling).
* **No new rows in `transitions.ts`.** 13 rows, unchanged.
* **`enablementFor` was not derived from the table** even though its `spin` column could be. It
  agrees today, it is §10.3's own words, and the brief said fix a fourth list only if it has the same
  defect. Debt item 31.
* **No change to `SpinFsm`, `ReelSpin` or the paytable, math JSON or manifests.** `Autoplay.ts`
  gained only the diagnostic and two corrected comments.
* **No edit to `ARCHITECTURE.md` or `ERRATA-design-brief.md`.**

Two stale comments corrected in passing, both in files this session had to edit:
`SpinButtonIntents.ts`'s header said "a tap in `STOPPING` resolves to nothing" (false since the
amendment), and `Autoplay.ts`'s header said "a tap spins again" in `PRESENTING` (false during
autoplay, where the first tap has only ever meant "autoplay off").

---

## 8 · FILES CHANGED

No new source files.

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/game/SpinButtonIntents.ts` | `Intent` is a record of two nullable fields instead of a three-way union. `intentFor` lets `STOP_PRESSED` through during autoplay alongside `autoplay: false`. The recogniser gained `cancel()`, and its doc explains the Pixi mechanism. One stale header sentence fixed. | Defect 2: STOP unreachable during autoplay. Defect 3: the recogniser strands itself when the button goes dark mid-press. |
| `client/src/game/GameScreen.ts` | `faceFor` asks `intentFor`. `applyEnablement` cancels the gesture when `spin` is false. One `perform(intent)` shared by the finger and the console. `intents` declared early so the first `applyEnablement` can see it. | Defect 1: SPIN shown for the whole of `STOPPING`. And the console path would have been a second copy of the two-consequence handling. |
| `client/src/game/Autoplay.ts` | The stall `console.info`. Two comments corrected. | The stall stays mysterious. |
| `docs/decisions.md` | Appended. | — |
| `docs/maintenance/stop-face-and-autoplay.md` | This record. | — |

---

## 9 · DEBT

**Added:**

| # | item |
|---|---|
| **31** | **`enablementFor`'s `spin` column is a second hand-written list for the question §10.4's table answers.** It is `IDLE ‖ SPINNING ‖ STOPPING ‖ PRESENTING`, which is exactly the set of states where a tap has a non-null intent. It agrees today, so it does not have defect 1's disagreement. But it is §10.3's expression copied out, the amendment had to move it by hand, and the next state that learns to take a tap has to remember it too. Deriving it (`spin = intentFor('tap', state, …) is not NONE`) would depart from §10.3's letter. The owner rules. |
| **32** | **Every chained autoplay spin sends TWO paid spin requests.** §6. Present since step 18. The root is `SpinFsm` handing later listeners the fresh state during a nested send, which the effects subscriber treats as a second entry to `SPINNING`. Three candidate fixes recorded in §6. **CLOSED 2026-09-25 by run-to-completion in `SpinFsm` (candidate (b)) — see `docs/maintenance/run-to-completion.md`.** |

Items 26 (autoplay stalls on a win), 28, 29, 30 and all earlier open items: unchanged.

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

Open `http://localhost:5173/dragon-run`. Stop everything with `lsof -ti:4000,4100,5173 | xargs kill`.

| try this | what should happen |
|---|---|
| Press SPIN and watch the pill | Red **STOP** for the whole time the reels turn, not a flicker. |
| Press STOP mid-spin | The pill stays **STOP** and dims. The reels slam together. |
| Hold SPIN for a second, let go, then tap once mid-spin | Autoplay goes off **and** the reels slam, from one tap. No further spin. |
| Tap during autoplay while it sits on a win | Autoplay goes off. **No** new spin starts. A second tap spins. |
| Let autoplay run into a win | It stops, and the console says why and how to resume. |
| `window.fsm.send('PRESENTATION_DONE')` after that | The run resumes. (Watch the network tab: two spin requests per chained spin — debt 32.) |
| Console: `setTimeout(() => window.controls.gesture('tap'), 1500)`, then click SPIN and **press and hold** the mouse on the button until the STOP lands and the button dims | While you are still holding, `window.controls.pressing()` already reads `false`: the dark button ended your press. Release; the next click spins. |
| Break it: delete `if (!spin) intents?.cancel();` in `GameScreen.ts` and repeat the row above, releasing **while the button is still dim** | `pressing()` stays `true` after the reels land, and the next click is swallowed. On a touch screen every tap after it would be. Put the line back. |
| Break it: in `faceFor`, replace the `intentFor` call with `state === 'SPINNING'` | The pill goes back to green SPIN during `STOPPING`. |

---

**Step 19 is the next session.**
