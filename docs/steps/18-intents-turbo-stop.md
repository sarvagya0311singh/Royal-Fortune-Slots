# Step 18 — Intents, turbo, stop

`ARCHITECTURE.md` §10.4 (button intents), §10.1.1 (`STOP_PRESSED`), §10.3 (enablement),
§10.5 (turbo is never a state), §11.1 (three stop behaviours), §13 row 18.
`slot-project-design-brief.md` §1.5 item 4 (turbo is its own button).

**Done when:** *"A long press never opens a context menu on touch; pressing STOP before the result
arrives disables the button and the reels keep turning until it lands."*

**No win presentation, no Stage A or B, no icon lighting, no payline overlay, no win box content,
no loss messages** (19, 20). No `PRESENTATION_DONE` firer (20). No rollup, counters, flash or
`fitText` (21). No bet stepper, info button or optimistic debit (22). No `spinTimeout`, no
round-state query, no automatic `RECOVER` — `ERROR` is still terminal (23). No connection machine
(26). No XState, no generic state machine, no new rows in `transitions.ts`, no turbo persistence.

---

## 0 · THE REPORT, BEFORE ANY CODE

### (a) How the spin button was built and listened to

`GameScene.ts` built one sprite and attached **one** listener:

```ts
const spinButton = await pixiSprite(shell, 'bar.spin.idle', game.spinButton);
spinButton.eventMode = 'static';
spinButton.cursor = 'pointer';
spinButton.on('pointertap', onSpin);      // ← the thing being replaced
```

**It is not a `click` listener**, so it did not break the letter of §10.4's *"Do not build this
with a `click` listener"* — `pointertap` is Pixi's federated pointer abstraction. It breaks the
**spirit** of it the moment a hold exists: `pointertap` fires once, on release, and reports
nothing about how long the finger was down. A gesture that must distinguish 599 ms from 601 ms
cannot be built on it. Step 15's own comment predicted *"step 18's intents will build on it"* —
that prediction was wrong and is corrected in the file.

> The only `addEventListener('click', …)` calls left in `client/src` are `TopBarDomView.ts:105` and
> `LobbyDomView.ts:248` — plain DOM buttons with no hold gesture. Reported rather than filtered.

### (b) The six assets, read out of `client/public/assets/manifest.json`

| id | w × h | anchor | atlas | `note` |
|---|---|---|---|---|
| `bar.spin.idle` | 180 × 56 | `[0.5, 0.5]` | **shell** | `"label baked in"` |
| `bar.spin.stop` | 180 × 56 | `[0.5, 0.5]` | **shell** | `"label baked in"` |
| `bar.spin.auto` | 180 × 56 | `[0.5, 0.5]` | **shell** | `"label baked in"` |
| `bar.spin.holdFill` | 180 × 56 | `[0.5, 0.5]` | **shell** | `"white overlay revealed left-to-right during a 600ms hold"` |
| `bar.turbo.off` | 64 × 50 | `[0.5, 0.5]` | **shell** | `null` |
| `bar.turbo.on` | 64 × 50 | `[0.5, 0.5]` | **shell** | `null` |

**All six are in the `shell` atlas**, which the game screen already loads and already borrows, so
**this step downloads nothing new** and `stats().sharedSources` stays at seven.

> **A small correction to step 15's doc**, which recorded `bar.spin.idle` as "180 × 64". The
> manifest says **56**, which is also §1.5 item 5's "pill, height 56". The comment in `GameScene.ts`
> repeated the wrong figure and has been corrected; no code used it.

### (c) `tools/assetgen/mock.py`'s bottom-bar line

```python
blit(c,S['bar.turbo.off'],860,cy); blit(c,S['bar.spin.idle'],1030,cy)
```

One line, both buttons, the same `cy` — which is `761` four lines above it. **That is the entire
provenance of the new layout number**, exactly as it was for `spinButton`'s 1030.

### (d) The reserved-region count, and why the buttons are not in it

**Twenty-one**, and `layout.ts` argues `spinButton` out of the list in its own words: that list is
the *"RESERVED-space audit — rectangles held open so that filling them later moves nothing"*, and
the spin button's space is now **filled** rather than reserved. A region for it would be built by
`rectFromArt`, which `gameRegions.ts` itself calls *"the tautology machine"*: a rectangle made out
of the art's size can never disagree with the art's size. `turboToggle` is kept out for the same
reason, so **the game screen still declares twenty-one**.

---

## 1 · What was built

### New files — one line each

| file | what it is |
|---|---|
| `client/src/game/SpinButtonIntents.ts` | **§10.4's gesture table, as a table**, plus the pointer recogniser that indexes it. **Today:** turns pointer traffic on one sprite into `tap` or `hold`, looks it up against the machine's current state, and names an intent. **Later:** unchanged — §10.4's five rows are the whole of the player's vocabulary on this button. It READS `fsm.state` and never assigns it, and it does not decide legality. |
| `client/src/game/Autoplay.ts` | **§10.4's two sentences, built literally.** One boolean, one `onChange` subscription, two rules: fire `SPIN_PRESSED` on every return to `IDLE`, cancel on `REQUEST_FAILED`. **Today and later:** the same; step 20's presentation is what lets it reach `IDLE` after a win. |

### Changed files — what changed, why, and what would have broken

| file | what changed | why |
|---|---|---|
| `client/src/core/timing.ts` | `holdToAutoplay: 600`, in its own block between §11.3's numbers and the invented three. | §10.4 states it; §11.3's object does not contain it. It is an **input** timing, not a presentation one, and it is in this file because §11.3's rule is that every timing number lives in one place. Turbo does not scale it — a gesture is not presentation. |
| `client/src/core/layout.ts` | `game.turboToggle` — x 860 from mock.py, y **derived** as the bar's centre line, the same expression `spinButton.y` uses. | §1.5 item 4. Kept out of `gameRegions.ts` for `spinButton`'s reason, so the region count is unchanged. |
| `client/src/game/ReelSpin.ts` | `requestStop()` / `wantsStop()`; `#scheduleProfile` and `#scheduleSlam` split out of `landOn`; per-reel `#easeMs` and `#easeV0`; the guard generalised to any reel and any schedule; `debugSlamByRuling()`. | §2 and §4. The per-reel ease is what lets a slam take over **mid-ease** without a jolt; the file's own header predicted this entry point at step 16. |
| `client/src/game/GameScene.ts` | Three faces (`setSpinFace`), the masked sweep (`setHoldProgress`), the turbo toggle (`setTurbo`), `spinButtonHost()`. `onSpin` **replaced** by `onTurbo`; `pointertap` on the spin button **removed**. Teardown resets the faces and destroys the three spare textures. | §3. Without resetting the faces, `root.destroy({texture:true})` would destroy whichever frame happened to be showing and leak the other two — a leak that depended on what the player last saw. |
| `client/src/game/GameScreen.ts` | `enablementFor(state, wantsStop)`; `faceFor(state)`; the intent layer and autoplay wired and torn down; the turbo boolean; **`if (to === from) return;` in the fsm subscriber**; `window.controls`. | §5, §6, and the bug in §7. |

**Not touched:** `games/**` (`git status games/` empty), `packages/**`, `services/**`,
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md`, `CLAUDE.md`, the math JSON, the
asset manifests.

**No errata line was added.** `ARCHITECTURE.md` is *silent* on the turbo control — it discusses
turbo only as a time scale (§10.5, §11.1, §11.3) and never as an affordance — so §1.5 item 4
governs unopposed. Silence is not conflict.

---

## 2 · THE SLAM RULING — AS GIVEN, AND AS BUILT

**The ruling:**

```
slam lands at  max(answeredAt + timing.slamSettle, answeredAt + POOL_FILL_MS)
```

**As built:**

```
easeFrom = max(trigger, answeredAt + POOL_FILL_MS)
slamAt   = easeFrom + timing.slamSettle
```

where `trigger` is whichever of the STOP press and the answer happened **second**. Two corrections,
both forced by arithmetic, both in the direction of the ruling's own stated intent — *"nothing can
ever show a pre-answer symbol"*. **Raised here rather than made quietly.**

### CORRECTION 1 — the settle is measured from the TRIGGER, not from the answer

With `answeredAt` on both terms, a STOP pressed at 800 ms on a spin answered at 20 ms schedules a
landing at **220 ms, which is in the past**. When STOP comes first — the case the ruling is
actually about, and the dangerous one — the trigger *is* the answer and the formula **reduces to
the ruling's exactly**.

### CORRECTION 2 — the pool term is the EASE START, so the settle applies after it

`POOL_FILL_MS` is `REEL_POOL_DEPTH / SPEED`: **seven rows at FULL SPEED**. During the settle the
reel is *decelerating*, and a velocity-matched ease covers only `v0 × easeMs / 3` rows — about 1.3
of them at 200 ms. So a slam landing at `answeredAt + POOL_FILL_MS` travels roughly four rows after
the answer instead of seven.

**This is not a hypothetical. Test D case 3 schedules the ruling's literal formula and the guard
throws**, naming the numbers:

```
ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep, so it would land
still showing symbols chosen before the server answered. …
```

Running at full speed until `answeredAt + POOL_FILL_MS` and only **then** easing is what feeds the
seven.

### THE COST, WRITTEN DOWN

§11.1's table says a STOP takes **"~0.2 s"**. It does when the answer arrived early and the pool is
long since correct. When STOP and the answer land together it is `POOL_FILL_MS + slamSettle` =
**0.55 s**. **`timing.slamSettle` is a FLOOR, not the whole truth.**

### THE REJECTED ALTERNATIVE

Accelerate the reels during a slam so seven rows fit inside 200 ms — about 35 rows/s. It loses for
one reason that outweighs a third of a second: **it puts a second speed beside
`timing.reel.speed`**, and `timing.reel.blurAbove` is a threshold in rows per second that would
then have to be re-reasoned against both of them. One speed and one blur threshold is worth 350 ms
in the rarer of two cases.

### AND NEITHER §11.3 NOR §11.4 IS AT FAULT

**§11.3's 200 and §11.4's seven-deep pool were written without reference to each other** — one is a
feel number, the other a rendering structure — and nothing in either document connects them. The
collision exists only once both are built. It is arithmetic, not a defect in either.

---

## 3 · THE THREE FACES, THE SWEEP, AND THE TOGGLE

**The labels are baked into the art** (`"note": "label baked in"` on all three), so
`setSpinFace` points the sprite at a different rectangle of the same sheet. **Nothing draws text on
the pill and nothing is scaled.** All three are 180 × 56 anchored `[0.5, 0.5]`, so the swap cannot
move the button.

**The sweep is `bar.spin.holdFill` revealed left-to-right by a MASK.** Two rules meet and point the
same way: *"nothing stretches"* rules out animating a sprite's `width` (the artist's gradient would
squash with it), and *"nothing an artist will draw is ever a `Graphics` call"* rules out drawing
the fill as a rectangle. **The mask is a `Graphics` and that is the exemption `ReelView` already
argued** — invisible geometry, no manifest id, never composited, no future asset replaces it.

**The turbo toggle uses `pointertap`, and that is right for it in a way it was not right for the
spin button:** a toggle has no hold, no second meaning and no duration to measure, so the one event
that already means "pressed and released on the same object" *is* the gesture.

### TWO BUGS IN THE SWEEP, BOTH CAUGHT BY LOOKING AT IT

**The mask was drawn 0 × 0 and the sweep never appeared**, while every flag said it was on. The
rectangle came from `holdFill.getBounds()`, and the sprite is created hidden — **Pixi gives an
invisible display object zero bounds**. Measured: `mask.getBounds()` read `0,0 0x0` with
`fill.visible: true` beside it. Fixed by deriving the rectangle the way every other rectangle in
this client is derived — a **position** from `core/layout.ts`, a **size and anchor** from the
manifest — which is immune to visibility and writes no art size into the code.

**And then the sweep did not sweep.** The recogniser reported progress `0` on press and `1` at
600 ms, with nothing in between: §10.4 asks for a fill *"sweeping across"*, and that was a jump.
Fixed with an animation frame loop measuring from the same `pressedAt` the timer uses — **two
clocks that cannot disagree about when the hold began**, because the decision must be exact (a
frame-quantised hold would make the 599/601 boundary a ±16 ms question) and the display must be
continuous.

---

## 4 · STOP — THE THIRD ENTRY POINT

§10.1.1's two halves are one branch in `requestStop`: if the answer has arrived, the schedule is
replaced with a slam now; if it has not, the flag is all there is to do and `landOn` reads it.

**"You cannot stop reels when you do not yet know where they stop."** Test C measures exactly that:
STOP at 311 ms against a 3,000 ms server, and the reels turn continuously through the whole wait
with `landsAt: null`.

**A reel that has already landed stays exactly where it is.** §11.1's "all five together" is about
the ones still turning; dragging a reel that is already at rest into a new schedule would move
symbols the player has been looking at. Its whole schedule is carried across untouched.

**§11.1's blockquote is what this step is graded on:** *pressing STOP does not change the outcome.*
Nothing in `requestStop` touches `#target`. A slam changes only **when** and **how** the reels
arrive at stops that already exist. Test E: twenty spins, twenty randomised STOP moments, every
landed grid equal to its payload.

---

## 5 · ENABLEMENT HAS TWO INPUTS — AND THIS CLOSES STEP 17's DEBT ITEM 22

§10.3 gives the first: spin is enabled in `IDLE`, `SPINNING` and `PRESENTING`. §10.1.1 gives the
second: `STOP_PRESSED` *"immediately puts the button into a disabled/pressed visual state"* — while
still in `SPINNING`, because it is a self-transition that changes no state.

```ts
enabled = (state === 'IDLE' || state === 'SPINNING' || state === 'PRESENTING') && !wantsStop
```

**One function, called by both the `onChange` subscriber and the intent layer.** The second input
is *not* applied by reaching into the view from the press handler — that would be the scattered
guard clause step 17 deleted, in a new place, with two writers of one property of which the intent
layer's would be invisible from `GameScreen`.

**Step 17's debt item 22 was "the spin button is enabled in `SPINNING` and does nothing", recorded
as expected until step 18.** It is closed: a tap in `SPINNING` is now `STOP_PRESSED`, and the
button disables itself the moment it is used.

---

## 6 · AUTOPLAY — AND THE STALL THAT IS CORRECT HERE

§10.4, verbatim, and nothing more. **It will stall in `PRESENTING` on the first win.**
`PRESENTATION_DONE` has no firer until step 20, and §11.2 is explicit that the autoplay variant —
Stage A, the total, then `PRESENTATION_DONE` — is what unsticks it.

**The controller deliberately does not fire `PRESENTATION_DONE` to paper over it.** §13 row 20's
done-when is *"autoplay never gets stuck on a win"*, and making that true from here would make row
20's test pass **before step 20 runs** — a check that cannot fail, which this project has now caught
seven times. Autoplay has to exist *and be able to get stuck* before "it no longer gets stuck"
measures anything. **Debt item 26.**

The player is not stuck: `PRESENTING` has a `SPIN_PRESSED` row, so a tap spins again. Measured.

---

## 7 · A BUG THE GESTURE MATRIX CAUGHT — EVERY STOP PRESS WAS A SECOND PAID SPIN

§10.1's table has exactly one self-transition, `SPINNING: { STOP_PRESSED: 'SPINNING' }`, annotated
in the architecture itself as *"legal here, but changes no state"*. **Until step 18 nothing could
send it**, so step 17's `onChange` subscriber had never been called with `to === from`.

It calls `#onEnterState(to, …)`, and entering `SPINNING` calls `motion().start()` and
`requestSpin(...)`. **So a tap in `SPINNING` debited the player again and left an unresolved round
on the server** — silently, because the reels were already turning and the second payload simply
overwrote the first.

Measured, in the matrix's own output before the fix:

```
gesture: "tap in SPINNING"        requests: 1     ← had to be 0
gesture: "tap in SPINNING again"  requests: 1     ← had to be 0
```

The fix is one line, `if (to === from) return;`, with the enablement deliberately left *outside* it
because a self-transition must still disable the button. It is the mirror of step 17's nested-send
fix: there, a listener was told about a state the machine had already left; here, a listener was
told to enter a state it had never left.

---

## 8 · A FINDING — `SPINNING` IS ~20 ms WIDE, SO §10.4's STOP IS UNREACHABLE AT NORMAL LATENCY

**Raised for the owner. Not worked around.**

The machine leaves `SPINNING` the instant the server answers — `READY_TO_STOP` fires on arrival
(step 17's ruling), which at localhost latency is about **20 ms** after the press. The reels then
turn for another ~3.4 s in `STOPPING`.

§10.4 gives a tap a meaning in `SPINNING` and none in `STOPPING`; §10.3 disables the button in
`STOPPING`. So on a normal spin the button reads **STOP for about twenty milliseconds** and is then
dark for three and a half seconds while the reels are visibly still turning.

This is faithfully what §10 says, and §10.1.1's discussion of STOP is entirely about the *slow*
case (*"if the player mashes STOP before the server has answered"*). But **§11.1 presents "player
presses STOP" as one of three everyday behaviours**, with a row in its table — which it cannot be
if the window is 20 ms.

Two readings, neither taken here:

1. **`STOPPING` should accept `STOP_PRESSED`** as a second self-transition, so STOP is available
   for as long as the reels are moving. That is a new row in `transitions.ts`, which this step is
   forbidden to add — and it is step 17's table, not step 18's.
2. **§11.1's STOP row means the slow case only**, and the behaviour is already correct. Then §11.1
   is fine and nothing changes except that the button is rarely useful.

Test D case 1 (*"answer early, STOP late"*) is the owner's own example, and it **cannot be reached
through §10.4's intents at all** — it was measured by calling `motion().requestStop()` directly.
That is the sharpest evidence that the reading matters. **Debt item 27.**

---

## 9 · ACCEPTANCE TESTS — raw output

> **How the gestures were driven.** A harness emits real Pixi federated events at the real sprite,
> so the recogniser's own 600 ms timer decides tap versus hold. A **synchronous** tap
> (`pointerdown` and `pointerup` in one tick) is used where the machine must not advance between
> the gesture and the reading. The clock is `window.motion.step`, as in steps 16 and 17.
>
> **The harness is stricter than the game**: it emits straight at the sprite, bypassing Pixi's
> hit-testing, so a "disabled" button still receives events. Rows that read `requests: 0` with the
> button disabled would be unreachable with a real finger.

<a name="a"></a>
### A · THE GESTURE MATRIX — §10.4's five rows

| gesture | from | wantsStop | autoplay | requests | to | face | enabled | autoplay after |
|---|---|---|---|---|---|---|---|---|
| tap in `IDLE` | IDLE | false | false | **1** | SPINNING | `stop` | true | false |
| tap in `SPINNING` | SPINNING | false | false | **0** | SPINNING | `stop` | **false** | false |
| tap in `SPINNING` again | SPINNING | **true** | false | **0** | SPINNING | `stop` | false | false |
| tap in `PRESENTING` | PRESENTING | false | false | **1** | SPINNING | `stop` | true | false |
| hold 650 ms in `IDLE` | IDLE | false | false | **1** | STOPPING | **`auto`** | false | **true** |
| tap during autoplay | STOPPING | false | **true** | **0** | STOPPING | `idle` | false | **false** |

Row 2 is §10.1.1's disabled-at-the-press, measured: the state did not move, `wantsStop` went true,
and `enabled` went false in the same tick. Row 3 is §10.4's "ignored; the button is already
disabled" — reachable only because the harness bypasses hit-testing.

**THE TWO BOUNDARIES:**

```
release at 599 ms   →  IDLE → SPINNING,  requests 1,  autoplay false        ← a TAP
release at 601 ms   →  at the 600 ms fire: autoplay TRUE, face "auto", requests 1
                       after the release:  autoplay TRUE, requests 1        ← the release sent NOTHING
                       releaseSentNothingExtra: true
```

<a name="b"></a>
### B · THE CONTEXT MENU, with an instrument shown to be able to fail

**Guard REMOVED on purpose** (`event.preventDefault()` deleted from
`SpinButtonIntents.ts`, rebuilt, reloaded):

```
guard: "REMOVED ON PURPOSE"   unpreventedContextMenus: 1   instrumentCanFail: true
```

**Guard RESTORED**, five synthesised long presses:

```
guard: "RESTORED"   longPresses: 5   unpreventedContextMenus: 0   guardHolds: true
```

A count of zero from a listener that was never going to fire measures nothing. This one fires.

<a name="c"></a>
### C · STOP BEFORE THE ANSWER — a 3,000 ms stand-in service

`SLOT_SERVICES=dragon-run=http://localhost:4096`, the env var the platform already reads.
`git status services/ games/` **empty before and after**; stand-in killed afterwards
(`0 listeners on :4096`).

```
AT THE PRESS (wall 311 ms):
  state before   SPINNING        state after    SPINNING      ← a self-transition
  enabled before true            enabled after  FALSE         ← disabled AT the press
  wantsStop      true            face           stop

THE REELS, TURNING CONTINUOUSLY THROUGH THE WAIT (landsAt null throughout):
  wall   19   pos  0.0     wall 1637  pos 30.2
  wall  311   pos  3.7     wall 1856  pos 34.6
  wall  534   pos  8.2     wall 2072  pos 38.9
  wall  767   pos 12.8     wall 2289  pos 43.3
  wall  983   pos 17.2     wall 2508  pos 47.6
  wall 1200   pos 21.5     wall 2720  pos 51.9
  wall 1419   pos 25.9     wall 2936  pos 56.2

answer arrived   3,028 ms
landings         3574  3574  3574  3574  3574      SPREAD 0 ms
scheduled        3559  3559  3559  3559  3559      = answeredAt + 350 + 200
gridMatchesPayload: true

THE RING:
  IDLE --SPIN_PRESSED--> SPINNING
  SPINNING --STOP_PRESSED--> SPINNING        ← recorded as a self-transition
  SPINNING --READY_TO_STOP--> STOPPING
  STOPPING --REELS_LANDED--> EVALUATING
  EVALUATING --WINS_FOUND--> PRESENTING
```

**"Together" is a number: 0 ms.**

<a name="d"></a>
### D · THE SLAM ARITHMETIC — three cases

**CASE 1 · answer EARLY (t = 0), STOP LATE (t = 800).** Driven at the motion — §10.4's tap cannot
reach `SPINNING` this late (§8).

```
landings BEFORE the stop (the profile)   1400  1900  2400  2900  3400
landings AFTER the stop (the slam)       1000  1000  1000  1000  1000
slamAt − stopAt                          200        = timing.slamSettle
binding term                             slamSettle (the pool is long since fed)
observed wall                            1017 × 5        SPREAD 0 ms
gridMatchesPayload                       true
guard fired                              no
```

**CASE 2 · STOP and the answer land together** (test C's run, answer at ~3,009 on the spin clock):

```
scheduled   3559 × 5     = answeredAt + POOL_FILL_MS (350) + slamSettle (200)
binding term             the POOL FLOOR
total from the answer    550 ms       ← §11.1's "~0.2 s" is 0.55 s here
spread                   0 ms         guard fired: no
```

**CASE 3 · THE GUARD STILL BITES** — the ruling's literal formula, scheduled on purpose:

```
answered at 0 ms;  ruling landing = max(0+200, 0+350) = 350
guardThrew: true

ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep, so it would land
still showing symbols chosen before the server answered. The landing schedule left too little
room: answered at 0ms, lands at 350ms (minSpin 1400, stopEase 350, slamSettle 200, pool fill
350). This is an arithmetic bug in the schedule, not a slow network — a slow network is what
the pool-fill term exists to absorb.
```

**AND WHAT THE GUARD PREVENTS, watched rather than asserted.** `debugSlamByRuling` catches the
throw and leaves the illegal schedule applied, so the wrong landing can be sampled:

```
expected reel 1 column:  K/10/PIC3

ILLEGAL slam, last 6 ms of the approach:    10/PIC2/K  at t = 344 … 349   ← WRONG
                                            then the correct column appears at the landing

LEGAL slam, last 6 ms of the approach:      K/10/PIC3  at t = 994 … 999   ← already correct
                                            approachAlreadyCorrect: true
```

The legal slam holds the landed column throughout its approach; the illegal one holds a different
column and changes at the landing. **That is the snap the guard exists to make impossible.**

<a name="e"></a>
### E · STOP CHANGES NO OUTCOME — twenty spins, twenty moments

Forced `[25,23,26,19,18]` throughout, against a 600 ms stand-in so both regimes are reachable.

```
stop moments (ms):  21  52  244  251  294  423  498  614  619  834
                   917  932  967  971  999 1019 1201 1271 1323 1369

via the BUTTON (tap in SPINNING):   8      via motion.requestStop():  12
aborted:                            0

spins                        20
requests sent                20        ← exactly twenty
every grid matched its payload   TRUE
every payload was the forced one TRUE
every spread was zero            TRUE
```

A representative slice:

```
n  stopAt  via                      at          spread  reel1   grid==payload
1     971  motion.requestStop()     STOPPING       0     1180        true
2     498  button tap in SPINNING   SPINNING       0     1169        true
3    1323  motion.requestStop()     STOPPING       0     1531        true
5      21  button tap in SPINNING   SPINNING       0     1168        true
13   1369  motion.requestStop()     STOPPING       0     1572        true
20    917  motion.requestStop()     STOPPING       0     1165        true
```

<a name="f"></a>
### F · TURBO

**The toggle, pressed:**

```
before   turbo false   timeScale 1     frame (322,330)
tap  →   turbo TRUE    timeScale 0.71  frame (388,330)     frameChanged: true
tap  →   turbo false   timeScale 1     frame (322,330)     frameReturned: true
```

**The profile, reached by the button instead of by hand:**

| reel | normal | turbo | ratio |
|---|---|---|---|
| 1 | 1400 | 995 | 0.7107 |
| 2 | 1900 | 1350 | 0.7105 |
| 3 | 2400 | 1705 | 0.7104 |
| 4 | 2900 | 2060 | 0.7103 |
| 5 | 3400 | 2415 | 0.7103 |

```
staggers      normal 500 500 500 500      turbo 355 355 355 355
stop order unchanged, left to right       true
same grid / same stops / same win         true / true / true      ← turbo changes no outcome

TURBO + STOP COMPOSE:   landings 427 × 5   spread 0   gridMatches true
```

<a name="g"></a>
### G · AUTOPLAY

```
HOLD 650 ms  →  autoplay TRUE, face "auto"

CHAINING (step 20's PRESENTATION_DONE stood in for by hand, to prove the controller
picks up from IDLE without building step 20's behaviour into it):
  lap 1  spins  4   STOPPING    lap 4  spins 10   win 160,000
  lap 2  spins  6   STOPPING    lap 5  spins 10   PRESENTING     ← the stall
  lap 3  spins  8   STOPPING    lap 6  spins 12   PRESENTING
  chained: true      (spins rising with no further presses)

A TAP STOPS IT — AFTER the current spin:
  mid-spin        state STOPPING, spinning true, autoplay true
  right after     autoplay FALSE, spinning STILL TRUE, face "idle"
  the running spin FINISHED rather than being cancelled:  true
  no further spins armed:                                 true

REQUEST_FAILED CANCELS IT (slot service killed):
  armed with the service dead → state ERROR, autoplay FALSE
  after 2 s of wall clock and 5 s of ticker: spins fired 0, autoplay false
  ring:  IDLE --SPIN_PRESSED--> SPINNING ; SPINNING --REQUEST_FAILED--> ERROR
```

**THE STALL, measured and named as expected:**

```
before   PRESENTING, autoplay true, spins 4
  … 3 s of wall clock AND 6.7 s of ticker …
after    PRESENTING, autoplay true, spins 4      stuck: true

the player is NOT stuck — PRESENTING accepts SPIN_PRESSED:  enabled true
```

<a name="h"></a>
### H · ENABLEMENT ACROSS BOTH INPUTS — fourteen rows

| state | wantsStop | spin | bet | matches §10.3 ∧ ¬wantsStop |
|---|---|---|---|---|
| IDLE | false | **true** | **true** | ✓ |
| IDLE | true | false | false | ✓ |
| SPINNING | false | **true** | false | ✓ |
| SPINNING | true | **false** | false | ✓ |
| STOPPING | false | false | false | ✓ |
| STOPPING | true | false | false | ✓ |
| EVALUATING | false | false | false | ✓ |
| EVALUATING | true | false | false | ✓ |
| PRESENTING | false | **true** | **true** | ✓ |
| PRESENTING | true | false | false | ✓ |
| ERROR | false | false | false | ✓ |
| ERROR | true | false | false | ✓ |
| RECOVERING | false | false | false | ✓ |
| RECOVERING | true | false | false | ✓ |

`allFourteenMatch: true`. Faces with autoplay off: `stop` in `SPINNING`, `idle` everywhere else;
`auto` overrides both while autoplay runs.

<a name="i"></a>
### I · TEARDOWN — ten laps

```
lap  1 | pointerLstnrs 4 | fsmSubs 3 | ticker 3 | canvas 1 | shared 7/7 | obj 73 sprites 35 tex 10 | PRESENTING | turbo false auto false | top K,K,K,K,K
lap  2 | pointerLstnrs 4 | fsmSubs 2 | ticker 3 | canvas 1 | shared 7/7 | obj 73 sprites 35 tex 10 | PRESENTING | turbo false auto false | top K,K,K,K,K
   …   (laps 3–10 identical to lap 2)
lap 10 | pointerLstnrs 4 | fsmSubs 2 | ticker 3 | canvas 1 | shared 7/7 | obj 73 sprites 35 tex 10 | PRESENTING | turbo false auto false | top K,K,K,K,K

after leaving: fsm=null controls=null motion=null canvas 0
```

**`fsmSubs` reads 3 on lap 1 and 2 thereafter, and that is debt item 2, not a leak.** Lap 1 is the
hard-loaded entry that still carries `?debug=fsm`, so the overlay is subscribed alongside the
effects subscriber and autoplay; the router drops the query on every later navigation. **A count
that FALLS is the opposite of a leak**, and every other column is flat.

`obj 73` is step 17's 70 plus `holdFill`, its mask and the turbo toggle. `ticker 3` is unchanged —
**the sweep is not on the ticker**; it runs an animation frame loop scoped to the press.

**THE HOLD TIMER — navigate away mid-hold:**

```
mid-hold        pressing true, autoplay false, state IDLE     (150 of 600 ms elapsed)
navigate away   fsm=null controls=null motion=null
  … 1,200 ms later, well past the 600 ms the timer was armed for …
requests fired by the orphaned timer      0
autoplay turned on by the orphaned timer  false
fresh recogniser on re-entry              pressing false, pointerListeners 4, state IDLE
```

<a name="j"></a>
### J · STILL TRUE

```
pnpm -r build        0 errors
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text within their envelopes.
git status games/    0 changes

THE CHUNK SPLIT:
  entry 33,882 bytes (step 17: 30,522)
    contains "pixi":          FALSE     ← the lobby still downloads no renderer
    contains "SPIN_PRESSED":  TRUE      ← the FSM and the intent table are kernel-side
    contains "STOP_PRESSED":  TRUE
    contains "AUTOPLAY":      TRUE
    contains "turbo":         TRUE
    contains "holdFill":      FALSE     ← the sweep is the SCENE's, behind the dynamic import
    contains "rfs-debug-fsm": FALSE
    contains "evaluateSpin":  FALSE
  GameScene chunk contains "holdFill":  TRUE
  any chunk contains "rfs-debug-fsm":   FALSE
  25 chunks total

one session per page load:  window.sessionOpens() === 1 on both routes, hard-loaded
lobby regions:  7      game regions: 21     ← the turbo toggle is FILLED space, not reserved
the 7 × 11 legality matrix:  77 attempts, 12 accepted, 65 ignored — unchanged
§10.4's gesture table:       14 cells, 4 named, 10 blank
window.reels.setOffsets([5,4,7,6,2])  still jumps
turbo round trip:  setTurbo(true) → timeScale 0.71 ; setTurbo(false) → 1
```

**THE SWEEP, measured** (the mask's own geometry; `getBounds()` is meaningless for a mask object,
`context.bounds` is the rectangle it clips to):

```
progress  0.001  →  left 940  width   0     (the pill is 940 … 1120, 180 wide)
progress  0.25   →  left 940  width  45
progress  0.50   →  left 940  width  90
progress  0.75   →  left 940  width 135
progress  1.00   →  left 940  width 180
progress  null   →  visible false

starts at the pill's left edge: true   grows left to right: true   height 56 throughout

ANIMATED OVER THE HOLD:
  47ms  14px    232ms  70px    416ms 125px    601ms 180px
  93ms  28px    278ms  83px    462ms 139px    648ms 180px  (held)
 139ms  42px    324ms  97px    509ms 153px
 186ms  56px    370ms 111px    555ms 166px          monotonic: true
```

Screenshots taken: the sweep at 50 % (the pill half covered, "IN" of SPIN still green) and at
100 %; the turbo toggle lit with the pill reading **AUTO**.

---

## 10 · THE DEBT LIST

**CLOSED BY THIS STEP:**

| # | item | what closed it |
|---|---|---|
| **22** | The spin button is enabled in `SPINNING` and does nothing | §10.4's intent arrived: a tap in `SPINNING` is `STOP_PRESSED`, and §5's two-input enablement disables the button at the press. |

Step 17's twenty-five, less item 22, carried forward unchanged:

| # | item |
|---|---|
| 1 | `lobby.tile.placeholder` should lose its baked text, and the placeholder symbol art its baked id labels. |
| 2 | **`?debug=` does not survive a navigation.** Re-confirmed again this step — it is why `fsmSubs` reads 3 on lap 1 and 2 after. |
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
| 19 | Three timing numbers are not §11.3's — **now four**, with `holdToAutoplay` (which IS §10.4's, so it is the architecture's number in the wrong object rather than an invented one). |
| 20 | A failed spin runs the full 3.4 s profile before the reels come back. |
| 21 | A backgrounded tab freezes a spin mid-flight. |
| 23 | `ERROR` is terminal; the only way out is to leave the game. |
| 24 | §13 row 17's done-when contradicts §10.1.1. |
| 25 | `CLAUDE.md`'s footer still reads "Current step: 09 — The math data." |

**ADDED BY THIS STEP:**

| # | item |
|---|---|
| **26** | **AUTOPLAY STALLS IN `PRESENTING` ON THE FIRST WIN.** Correct for step 18 and closed by step 20's §11.2 autoplay variant. Recorded rather than papered over, because firing `PRESENTATION_DONE` from the controller would make §13 row 20's done-when true before step 20 runs. |
| **27** | **`SPINNING` IS ~20 ms WIDE AT NORMAL LATENCY, SO §10.4's STOP IS EFFECTIVELY UNREACHABLE.** §8. Either `STOPPING` gains a `STOP_PRESSED` self-transition (a new row in step 17's table) or §11.1's STOP row means the slow case only. **The owner rules.** |
| **28** | **§11.1's "~0.2 s" FOR A STOP IS 0.55 s WHEN STOP AND THE ANSWER LAND TOGETHER.** §2. `timing.slamSettle` is a floor. Not a defect in §11.3 or §11.4 — they were written independently — but the table's figure is now known to be one of two. |
| **29** | **THE SLAM RESCHEDULE CHANGES EVERY ON-SCREEN SYMBOL IN ONE FRAME.** `#rowFor` is a pure function of `easeEnd`, so moving the landing re-aims the whole reel at once. It happens at full speed under motion blur and is invisible in practice — but it is a discontinuity, and step 16's equivalent switch was designed to avoid exactly this. Reachable only by a STOP pressed after the answer. |
| **30** | **A THROWN SCHEDULE LEAVES `ReelSpin` HALF-APPLIED.** `#assertPoolIsFed` fires after the arrays have been written, so the object holds the illegal schedule. Harmless — the guard means the program is already wrong — and it is what makes test D's "watch what the guard prevents" possible, but it is not clean. |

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

Open **`http://localhost:5173/dragon-run?debug=fsm`**. Stop everything with
`lsof -ti:4000,4100,5173 | xargs kill` when you are done.

### 1 · Tap, and watch the label

The pill reads **SPIN**. Tap it: it flicks to **STOP** and straight back as the answer arrives (that
is finding §8 — twenty milliseconds). The reels run the normal profile.

### 2 · HOLD it for a second

The white fill sweeps left to right across the pill over 600 ms, the label becomes **AUTO**, and
spins start chaining. **Tap once to stop** — the spin in flight finishes, and no next one is armed.

On a win it will sit in `PRESENTING` and stop chaining. **That is expected** — see debt item 26 —
and a tap spins again.

### 3 · Press the turbo toggle

The small lightning pill at x 860. It lights up and the whole profile shortens to 71 %: reel 1 at
0.99 s instead of 1.4, the gaps 355 ms instead of 500. **One boolean, and the reels are the only
thing reading it so far.** It resets to off every time you enter the game — see the note in
`GameScreen`.

### 4 · STOP, the way it is meant to be used

STOP is for a **slow** server. Put a delay in front of the slot service (or point `SLOT_SERVICES`
at a delaying proxy as §9C does), press SPIN, then press STOP while the reels are still turning:

```
the button goes dark AT THE PRESS, while the machine is still in SPINNING
the reels keep turning until the answer lands  ("you cannot stop reels when you do not yet
                                                 know where they stop")
all five land TOGETHER — spread 0 ms
```

### THINGS WORTH TRYING TO BREAK

| try this | what should happen |
|---|---|
| Hold for exactly half a second and let go | A tap: it spins. `599 ms` is a tap, `601 ms` is a hold — both measured. |
| Start a hold and drag your finger off the pill | The sweep vanishes and nothing fires. `pointerupoutside` cancels. |
| Long-press on a touch device | No context menu. Remove `preventDefault` and one appears — §9B. |
| Hammer the button during a spin | One request per answer. The machine refuses the rest with console lines. |
| `window.controls.gesture('tap')` in each of the seven states | §10.4's table, driven for real. Four of the fourteen cells mean anything. |
| `window.controls.enablementFor('SPINNING', true)` | `{ spin: false, bet: false }` — §10.1.1's disabled-at-the-press, as a pure function. |
| `window.motion.requestStop()` mid-spin, after the answer | The slam at `stopAt + 200`. This is the path a finger cannot reach — debt item 27. |
| `window.controls.slamByRuling()` mid-spin | The guard's message, quoted in §9D. **It is meant to throw.** |
| Turn turbo on, then STOP mid-spin | They compose: spread 0, grid matches. |
| Kill `pnpm slot` during autoplay | Autoplay cancels itself; no spins pile up into a dead connection. |
| Hold the button and navigate to the lobby mid-hold | Nothing fires. The 600 ms timer is cleared before its listeners are removed. |
| Enter and leave ten times | `pointerListeners` 4, `ticker` 3, `obj` 73, all flat. |

---

## NOT DONE HERE

**NO win presentation, NO Stage A, NO Stage B, NO icon lighting, NO payline overlay, NO win box
content beyond what was already there, NO loss messages** (19, 20). **NO `PRESENTATION_DONE`
firer** — autoplay stalls on a win and that is debt item 26 (20). NO rollup, NO counters, NO flash,
NO `fitText` (21). NO bet stepper, NO info button, NO optimistic debit — `balanceAfterBet` still
arrives and is still not read (22). NO `spinTimeout` behaviour, NO round-state query, NO automatic
`RECOVER` — `ERROR` is still terminal (23). NO connection machine (26). NO XState. NO generic state
machine. **NO new rows in `transitions.ts`** — finding §8 is raised, not acted on. NO turbo
persistence — it is per-screen, and remembering it is a profile concern (29). NO edits to
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md`, `CLAUDE.md`, the math JSON or the
asset manifests. The debt list is **twenty-nine** items and it is the owner's.
