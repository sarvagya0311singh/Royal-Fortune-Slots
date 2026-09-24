# Step 17 — The spin FSM

`ARCHITECTURE.md` §10 (the specification), §13 row 17 (the scope).
**Done when:** *"Hammering spin produces exactly one spin; adding a 3 s artificial server delay
changes nothing the player can see."* — **and row 17's second clause conflicts with §10.1.1. It is
raised for the owner in §7 below and not resolved here.**

**No intents, no STOP button, no turbo button, no fill sweep** — step 18. No payline overlay, no
win box content, no Stage A or B, no loss messages (19, 20). No autoplay controller (20). No
rollup, no counters, no `fitText` (21). No bet stepper, no optimistic debit (22). No `spinTimeout`
behaviour, no round-state query, no automatic `RECOVER` (23). No connection machine (26). No
XState, no generic state machine.

---

## 0 · THE REPORT, BEFORE ANY CODE

### (a) `GameScreen.#spin` as step 16 left it

`#spinInFlight` appeared in **six places**: declared at :372, read by `window.spin.busy()` at :654,
the guard read-and-write at :733–734, cleared in the `finally` at :865, cleared again in `teardown`
at :1042. The sequence was:

```
guard → set flag → setSpinEnabled(false) → motion().start() → await requestSpin
  → record → await motion().landOn → balance
  → catch: log, await motion().abort()
  → finally: clear flag, setSpinEnabled(true)
```

Step 16's own doc called it *"a stopgap, and it must look like one"*.

### (b) `core/fsm/` did not exist

Checked rather than assumed: `ls client/src/core/fsm` returned *No such file or directory*;
`client/src/core` contained `net/` and nothing else.

### (c) How `?debug=` is plumbed

**One mechanism**, in `ui/debugOutline.ts`:

```ts
function requested(): boolean {
  return new URLSearchParams(window.location.search).get('debug') === 'layout';
}
```

reached by a **dynamic `import()` behind `import.meta.env.DEV`** from `LobbyScreen` and
`GameScreen`, so Rollup drops the module from production entirely. The overlay uses the same
mechanism, the same DEV-gated dynamic import, and the same `debug` parameter — `?debug=fsm`. **A
second flag was not built and debt item 2 was not fixed.** Item 2 was re-confirmed during this
step's test H, and the measurement is in §6H.

### (d) THE STEP 16 CORRECTION — the clamp is real, and it is the behaviour to want

`ReelSpin.ts` claimed *"a 400 ms hitch advances the clock by 400 ms and the reels are exactly where
they would have been."* **That is not what the code does.** From
`node_modules/.pnpm/pixi.js@8.20.1/node_modules/pixi.js/lib/ticker/Ticker.mjs`:

```js
this._maxElapsedMS = 100;                                     // line 110
…
elapsedMS = this.elapsedMS = currentTime - this.lastTime;     // raw, kept on .elapsedMS
if (elapsedMS > this._maxElapsedMS) { elapsedMS = this._maxElapsedMS; }   // lines 425–427
elapsedMS *= this.speed;
this.deltaMS = elapsedMS;                                     // line 436 — the CLAMPED value
```

So a 400 ms hitch arrives as `deltaMS = 100` and the spin clock falls 300 ms behind the wall clock.

**The clamp is right and the comment was wrong.** At full speed 400 ms is eight rows; honouring it
would teleport five reels through eight symbols in one frame, and on the last frame before a
landing it would skip most of the ease. Slot reels are better a fraction of a second late than in
the wrong place. What the closed-form position genuinely buys — and what the original line was
reaching for — is that the clock is never advanced by a *fixed amount per frame*: every millisecond
the ticker does report is integrated exactly, so a spin on a stuttering display is slightly longer
in wall clock and **identical in shape and landing**.

The comment is corrected in place. **Nothing else in `ReelSpin.ts` was touched.**

---

## 1 · What was built

### New files — one line each

| file | what it is |
|---|---|
| `client/src/core/fsm/transitions.ts` | **§10.1's table, copied verbatim**, with `SpinState` and `SpinEvent` DERIVED from it. **Today:** the round's legal moves, as data. **Later:** unchanged in shape — §10.1.1 says free spins is "adding rows", and `FREE_SPINS_INTRO`/`OUTRO`/`BONUS_PICK` arrive here and nowhere else. Kernel: no game id, no feature name, no `if`, no import of anything. |
| `client/src/core/fsm/SpinFsm.ts` | **§10.2, and nothing else.** `state` (read-only), `send`, `onChange`, a ring of ten, and `onIgnored`. **Today:** what the game screen drives. **Later:** unchanged — this file is finished in the way a table is finished. |
| `client/src/ui/FsmOverlay.ts` | **§10.6's corner overlay.** DOM, DEV-only, behind `?debug=fsm`, destroyed with the screen. **Today:** state + the last ten transitions + a live count of refusals. **Later:** unchanged; §10.6 budgets ten minutes and this is not designed beyond being legible. |

### Changed files — what changed, why, and what would have broken

| file | what changed | why |
|---|---|---|
| `client/src/game/GameScreen.ts` | `#spinInFlight` **deleted**. `#spin` **deleted**, replaced by `#onEnterState`. Three new fields (`#fsm`, `#unsubscribeFsm`, `#fsmOverlay`). §10.3's `enablementFor` + `applyEnablement`. The press callback sends one event. `window.spin.busy()` derives from the state; `window.spin.press()` sends `SPIN_PRESSED`. New `window.fsm` handle. Teardown destroys the overlay, unsubscribes, nulls the machine. | §5. Without the deletion there would be **two guards, of which only the first reached ever runs** — the second untested from the day it was written, and the one that actually held decided by ordering. |
| `client/src/game/ReelSpin.ts` | **One comment corrected.** §0(d). | It stated a falsehood about Pixi's ticker that a future reader would have relied on. Authorised explicitly, and nothing else in the file was opened. |
| `ERRATA-design-brief.md` | **One entry added**, under §8.1–§8.2: *"Both of `READY_TO_STOP`'s conditions are real; only one of them is an event."* | §2. A reader of `transitions.ts` sees one event where the specification describes two conditions, and the errata is where they find out why. |

**Not touched:** `games/**` (`git status games/` empty), `packages/**`, `services/**`,
`ARCHITECTURE.md`, `docs/ART-BRIEF.md`, `CLAUDE.md`, the math JSON, the asset manifests.

> **One observation, not acted on:** `CLAUDE.md`'s footer still reads **"Current step: 09 — The
> math data."** It is eight steps stale. It is the owner's file and this step did not edit it.

### THE TABLE IS THE SPECIFICATION; THE TYPES ARE READ OUT OF IT

```ts
export type SpinState = keyof typeof transitions;
export type SpinEvent = { [S in SpinState]: keyof (typeof transitions)[S] }[SpinState];
```

A hand-written `type SpinState = 'IDLE' | 'SPINNING' | …` would be a second statement of the same
fact, and the two would drift in the direction that is hardest to notice: **the extra name would
compile everywhere and simply never match a row.** Deriving them makes "a state or an event that
can be spelled in a type appears in the table" true by construction.

`SPIN_STATES`, `SPIN_EVENTS` and `TRANSITION_COUNT` are read out of the same object at runtime, so
the headline test below walks the real seven and the real eleven rather than a list somebody typed
twice.

**And the right-hand side is closed too.** A row reading `{ NO_WINS: 'IDEL' }` type-checks
perfectly well on its own — it is a string, and `SpinState` is built from *keys*, so it would gain
nothing. `TARGETS_ARE_STATES` makes that typo a build failure. **Verified by deliberately breaking
it**, and it turned out to be caught twice:

```
transitions.ts(107,14): error TS2322: Type 'true' is not assignable to type 'never'.
SpinFsm.ts(116,11):     error TS2322: … Type '"IDEL"' is not assignable to type
                        '"SPINNING" | … | "IDLE" | undefined'.
```

The second was not designed: `SpinFsm.send` annotates the row as
`Partial<Record<SpinEvent, SpinState>>` and therefore rejects a non-state target as a side effect
of being typed at all. Two independent failures for one typo is the right number; the first exists
because it names *the table's own file and line*, and a reader of the data should not have to
follow an error in the machine back to the data that caused it. Restored and re-checked clean.

### IT IS CONCRETE, NOT GENERIC

No `StateMachine<S, E>`, no parameterised base class, no registry. §10 names four machines, which
looks like four cases to generalise over, and it is **one**:

- **Button intents** — §10.4 is a table of *gestures*, not of states, and §10.5 files it under
  "never states — separate machines". Step 18 builds it as an input layer.
- **Autoplay** — §10.4, verbatim: *"Autoplay is not a state. It is a small controller that fires
  `SPIN_PRESSED` whenever the machine returns to `IDLE`."* A controller with a boolean.
- **Connection** — part 2, step 26. It does not exist and its states have not been written down.

CLAUDE.md: a mechanism built before two real cases exist to compare is a guess about what will
vary. **Step 26 will have two and can generalise then if it still wants to**, against two real
machines instead of one imagined one — and the change is mechanical because this file is sixty
lines.

---

## 2 · THE `READY_TO_STOP` RULING — one event, one piece of arithmetic

§10.1.1 reads as though the machine waits for the minimum spin time *and* the result and fires on
whichever is second. **It does not, and it should not.** The owner's ruling, implemented:

- `READY_TO_STOP` is sent the moment the result arrives, in `SPINNING`.
- Entering `STOPPING` calls `motion().landOn(stops)`, unchanged.
- `landOn` keeps its `Math.max(timing.minSpin, answered + stopEase + POOL_FILL_MS)`.

**`ReelSpin.ts` was not reopened for this**, beyond §0(d)'s comment.

**Why the condition cannot move into the machine.** `minSpin` is 1,400 ms and it is when reel 1
**lands** — the ease has to *end* there, not begin there. A machine-side threshold would therefore
have to fire at **1,050 ms**, which is `minSpin − stopEase`: a number §11.3 does not contain, that
appears in no document, and that nobody reading `transitions.ts` in a year could explain. It would
also be a *second* place the network budget is expressed, and the two would drift the first time
`stopEase` changed. **The budget belongs where the arithmetic that makes 1,400 true already
lives.**

The player-visible behaviour is exactly what §10.1.1 describes — a fast answer and a slow one
produce an identical spin — and test F measures it. The reason is written into `#onEnterState`'s
`SPINNING` case **and** into `ERRATA-design-brief.md`, because a reader of `transitions.ts` cannot
see any of it.

---

## 3 · WHAT REPLACED THE BOOLEAN

```ts
scene.motion().start();                               // entering SPINNING
const result = await this.#spins.requestSpin(…);      //   the work
fsm.send('READY_TO_STOP');                            //   reports back
…
await scene.motion().landOn(result.reelStops);        // entering STOPPING
fsm.send('REELS_LANDED');
…
this.#onServerBalance(result.balance);                // entering EVALUATING
fsm.send(result.events.length > 0 ? 'WINS_FOUND' : 'NO_WINS');
…
await scene.motion().abort();                         // entering ERROR, then nothing
```

§10.2's second discipline, literally: **entering a state starts the work; the work reports back
with an event. The machine never polls.**

`#onEnterState` replaced a linear method, and the reason is not tidiness. `STOPPING` is entered
from `SPINNING` when the result arrives **and** from `RECOVERING` when a recovered round is found
(§7.6, step 23); a linear method would need the second path bolted on beside the first. Here it is
one `case` that does not care how it was reached.

**Three states are listed with no entry work rather than swept into a `default:`** — `IDLE`,
`PRESENTING`, `RECOVERING` — so that adding a state to the table without deciding what entering it
does is a compile error and not a silent no-op.

### THE ONE SUBTLETY: A SYNCHRONOUS REPORTER, AND WHAT IT BROKE

Entering `EVALUATING` applies the balance and *immediately* sends `WINS_FOUND` — a **nested
`send`** from inside the listener loop, which completes before that loop resumes. With a captured
`to`, the listeners after the nested one would be handed `EVALUATING` although the machine had
already reached `PRESENTING`, and §10.3's enablement would **leave the spin button disabled in
`PRESENTING` on every winning spin.**

The fix is one expression:

```ts
for (const listener of [...this.#listeners]) listener(this.#state, from, event);
```

`this.#state` is read fresh per iteration, so every listener is told the truth **at the moment it
is called**. The consequence is stated in the file rather than discovered later: a subscriber
registered *after* a synchronous reporter may never observe the intermediate state — correct for
anything whose job is "make the world match the machine", which is every subscriber there is — and
anything that needs to *count* transitions reads `history()`, which is in causal order because the
push happens before the loop.

### THE OVERLAY'S REFUSAL COUNT WAS MEASURABLY WRONG, AND THAT IS WHY `onIgnored` EXISTS

The first run of test G caught it: the ignored count changes **without the state changing**, so a
panel that only re-rendered on `onChange` displayed a stale number between transitions — it went on
claiming the count from before six consecutive refusals. A number on screen that is sometimes right
is worse than no number.

`onIgnored` is a **separate subscription set**, and that separation is the whole point:
`onChange`'s subscribers include the one that runs §10.2's entry work, so notifying them on a
refusal would **start a second request every time the player hammered the button** — the exact bug
the table exists to prevent, reintroduced by the thing meant to observe it. One subscriber (the
overlay); nothing in the game reads it.

---

## 4 · FOUR THINGS THAT ARE CORRECT AND LOOK LIKE BUGS

**A · `PRESENTING` is entered and stays.** §10.1.1: *"the payline cycle loops until the player
spins again, so `PRESENTING` no longer ends by itself in manual play."* `PRESENTATION_DONE` has
**no firer** at this step — step 20's autoplay variant is the firer — exactly as `timing.slamSettle`
exists with no reader. Measured in test E: 4 s of wall clock **and** 3.3 s of ticker, still
`PRESENTING`. The player leaves by pressing spin, which the table allows.

**B · The spin button is enabled in `SPINNING` and does nothing.** §10.3 enables it there because
§10.4's step-18 intent turns that tap into `STOP_PRESSED`, which the table already has a row for.
There are no intents yet, so the tap sends `SPIN_PRESSED`, `SPINNING` has no row for it, and it is
ignored with a console line. **Disabling it would contradict §10.3 and step 18 would undo it.**
Debt item 22, as "expected until 18".

**C · `ERROR` is terminal, and the screen stays dead until you leave the game.** Its only row is
`RECOVER`, and what `RECOVERING` does is step 23's entire subject. `RECOVER` is **not** fired
automatically and `NO_ROUND` is **not** sent after it: `NO_ROUND` asserts *the server says there is
no round*, and sending it without having asked the server would be an event that cannot be wrong.
This project has caught seven checks that could not fail; an event that asserts something nobody
established is the same animal. Measured in §6, including the escape hatch. Debt item 23.

**D · A 3 s delay makes the reels spin longer.** §13 row 17 and §10.1.1 conflict. §7 raises it.

---

## 5 · THE THREE FILES, AND WHERE THEY SIT

```
client/src/core/fsm/transitions.ts     the table, and the types read out of it   — kernel
client/src/core/fsm/SpinFsm.ts         §10.2, sixty lines                        — kernel
client/src/ui/FsmOverlay.ts            §10.6, DOM, DEV-only                      — ui
```

`core/fsm/` imports **nothing outward** — the only two import lines in the whole directory are
`SpinFsm.ts` importing `./transitions`. Measured in test I.

---

## 6 · ACCEPTANCE TESTS — raw output

> **How the clock was driven.** As in step 16, most tests drive `ReelSpin.advance` by hand through
> `window.motion.step`; test F feeds it the **real elapsed wall time** between `setTimeout` ticks,
> because the Browser pane can be hidden and `requestAnimationFrame` is then throttled to zero.
> None of this touches the machine, which is driven by the same events either way.

<a name="a"></a>
### A · THE HEADLINE — the full 7 × 11 legality matrix

Each state is reached by driving a **detached** machine there **through the table itself** — a
machine that could be *set* to a state would be the thing this test is checking for. The routes
were verified to arrive where they claim (`routesReachTheirStates: true`) before anything was
measured.

```
FROM \ EVENT SPIN_PRES  STOP_PRES  READY_TO_  REQUEST_F  REELS_LAN  WINS_FOUN  NO_WINS    PRESENTAT  RECOVER    RESULT_FO  NO_ROUND
IDLE         SPINNING   ·          ·          ·          ·          ·          ·          ·          ·          ·          ·
SPINNING     ·          SPINNING   STOPPING   ERROR      ·          ·          ·          ·          ·          ·          ·
STOPPING     ·          ·          ·          ·          EVALUATIN  ·          ·          ·          ·          ·          ·
EVALUATING   ·          ·          ·          ·          ·          PRESENTIN  IDLE       ·          ·          ·          ·
PRESENTING   SPINNING   ·          ·          ·          ·          ·          ·          IDLE       ·          ·          ·
ERROR        ·          ·          ·          ·          ·          ·          ·          ·          RECOVERIN  ·          ·
RECOVERING   ·          ·          ·          ·          ·          ·          ·          ·          ·          STOPPING   IDLE
```

```
attempts                77        (7 states x 11 events)
accepted                12
ignored                 65
expected accepted       12        (TRANSITION_COUNT, counted from the table)
acceptedMatchesTable    true      (set equality against the table's own rows)
```

The twelve, in full:

```
IDLE       --SPIN_PRESSED-->      SPINNING     EVALUATING --NO_WINS-->           IDLE
SPINNING   --STOP_PRESSED-->      SPINNING     PRESENTING --SPIN_PRESSED-->      SPINNING
SPINNING   --READY_TO_STOP-->     STOPPING     PRESENTING --PRESENTATION_DONE--> IDLE
SPINNING   --REQUEST_FAILED-->    ERROR        ERROR      --RECOVER-->           RECOVERING
STOPPING   --REELS_LANDED-->      EVALUATING   RECOVERING --RESULT_FOUND-->      STOPPING
EVALUATING --WINS_FOUND-->        PRESENTING   RECOVERING --NO_ROUND-->          IDLE
```

**A machine whose `send` accepted everything would pass every other test in this step. It cannot
pass this one.**

<a name="b"></a>
### B · Hammering — and why the old test proves nothing now

Eleven `SPIN_PRESSED` in one turn of the event loop:

```
press  1  accepted: true    state: SPINNING
press  2  accepted: false   state: SPINNING
press  3  accepted: false   state: SPINNING
…
press 11  accepted: false   state: SPINNING

requestsSent            1
ignoredByTheMachine    10
```

**Steps 15 and 16 both passed "eleven presses → one request" with a boolean**, so the count alone
measures nothing new. What is new is that the machine is visibly the thing that refused:

```
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
[debug] [fsm] ignored SPIN_PRESSED in SPINNING
```

**And the grep, unedited:**

```
$ grep -rn "spinInFlight" --include="*.ts" --include="*.js" --include="*.md" .
client/src/game/GameScreen.ts:400:   * **IT REPLACED `#spinInFlight`, WHICH IS DELETED AND NOT KEPT AS A SAFETY
client/src/game/GameScreen.ts:407:   * for `spinInFlight` across the repository now finds only this paragraph and
```

Two matches, both inside the comment that explains the deletion, plus steps 15 and 16's own record
of having had one (filtered out of the command above and named here rather than hidden). **No code
anywhere reads or writes it.**

<a name="c"></a>
### C · Nothing outside the machine assigns `state`

```
mid-spin state                     SPINNING
window.fsm.state = "IDLE"          threw: null   (a getter with no setter; sloppy mode discards it)
state after the write              SPINNING      stateDidNotMove: true
the same on the class instance     SPINNING      didNotMove: true
```

**The greps, pasted:**

```
$ grep -rn "\.state *=[^=]" client/src
client/src/game/GameScreen.ts:815:  // machine's own property — and so that `window.fsm.state = 'IDLE'`

$ grep -rn "#state *=[^=]" client/src
client/src/core/fsm/SpinFsm.ts:127:    this.#state = next;
```

The only match in the first grep is a comment. **The only assignment to the state in the entire
client is line 127 of `SpinFsm.ts`**, inside `send`, after the table has approved the move. It is a
`#` private field, so this is structural rather than conventional: a public field could be written
from anywhere and the write would look exactly like a legitimate one in a diff.

<a name="d"></a>
### D · Button enablement is a pure function of the state

Seven states, driven by hand on a **detached** machine with **no spin running at all**, tabulated
against §10.3's expression:

| driven to | spin | bet | matches §10.3 |
|---|---|---|---|
| IDLE | **true** | **true** | ✓ |
| SPINNING | **true** | false | ✓ |
| STOPPING | false | false | ✓ |
| EVALUATING | false | false | ✓ |
| PRESENTING | **true** | **true** | ✓ |
| ERROR | false | false | ✓ |
| RECOVERING | false | false | ✓ |

`allSevenMatch: true`, `statesCovered: 7`.

**If the buttons only moved during a real spin they would still be driven by something else.** They
move here with nothing running, which is what makes it a derivation.

`spin: true` in `SPINNING` is §4B. `bet` is computed and **not applied** — there is no bet stepper
until step 22 — but it is computed so that the expression in the file is §10.3's expression rather
than half of it.

<a name="e"></a>
### E · A win ends in `PRESENTING`; a loss ends in `IDLE`

**`[5,4,7,6,2]` was not assumed to lose — it was asked.** It pays **0 across 0 lines**, measured by
forcing it and reading the payload. (A random search for a second loser found one on its first
attempt: `9,0,21,23,16 → 0 (0 lines)`.)

```
WIN   forced [25,23,26,19,18]
      IDLE → SPINNING → STOPPING → EVALUATING → PRESENTING
      totalWin 940,000   payingLines 9
      grid  K K K K K / 10 WILD WILD A Q / PIC3 PIC2 PIC1 9 PIC3
      endState PRESENTING

      DOES IT STAY?  after 4,000 ms of wall clock AND 200 further ticker frames (3.3 s):
      after4sAndTicks: PRESENTING     unchanged: true

LOSS  forced [5,4,7,6,2], pressed FROM PRESENTING (the table allows it)
      PRESENTING → SPINNING → STOPPING → EVALUATING → IDLE
      totalWin 0   payingLines 0
      grid  PIC2 9 10 K K / A PIC1 PIC3 PIC3 PIC1 / PIC3 10 9 10 PIC3
      endState IDLE
```

**An `EVALUATING` that always fell through to `IDLE` would pass a win test that only checked the
grid.** The two sequences differ at exactly one transition, and that transition is read off
`result.events.length` — no paytable, no threshold, no arithmetic on money.

<a name="f"></a>
### F · The 3-second delay — the machine sees nothing

A **stand-in slot service on :4096** forwards to the real one on :4100 and delays `/spin` by
3,000 ms; the platform is pointed at it with `SLOT_SERVICES`, the env var it already reads.
`git status services/ games/` was **empty before and after**, and the stand-in was killed
afterwards (`0 listeners on :4096`).

```
                        NORMAL (:4100)                    DELAYED (3,000 ms stand-in)
sequence                IDLE → SPINNING → STOPPING        IDLE → SPINNING → STOPPING
                             → EVALUATING → PRESENTING         → EVALUATING → PRESENTING
event order             SPIN_PRESSED, READY_TO_STOP,      SPIN_PRESSED, READY_TO_STOP,
                        REELS_LANDED, WINS_FOUND          REELS_LANDED, WINS_FOUND
transition count        4                                 4
events ignored          0                                 0
end state               PRESENTING                        PRESENTING
grid matches payload    true                              true

answer arrived at       17 ms                             3,031 ms
transitions at          SPIN_PRESSED@0                    SPIN_PRESSED@0
                        READY_TO_STOP@16                  READY_TO_STOP@3022
                        REELS_LANDED@3412                 REELS_LANDED@5729
                        WINS_FOUND@3413                   WINS_FOUND@5729
reel 1 landed at        1,400 ms                          3,713 ms
all landings            1400 1900 2400 2900 3400          3713 4213 4713 5213 5713
total                   3,462 ms                          5,777 ms
```

`3713 = max(1400, 3013 + 350 + 350)` — `answered + stopEase + poolFill`, exactly as §2's ruling
puts it. Staggers stay at 500 ms throughout.

**Which reading does this support?** §10.1.1's. The **machine** sees nothing: identical state
sequence, identical event order and count, no stutter, no extra transitions, and the grid still
matches the payload. The **player** sees 2.3 s more spinning. See §7.

<a name="g"></a>
### G · The overlay ring

Fifteen transitions driven on the live machine, then three refusals:

```
transitions accepted   15
ring length            10          ← the first five dropped, oldest first

  SPINNING --REQUEST_FAILED--> ERROR
  ERROR --RECOVER--> RECOVERING
  RECOVERING --NO_ROUND--> IDLE
  IDLE --SPIN_PRESSED--> SPINNING
  SPINNING --REQUEST_FAILED--> ERROR
  ERROR --RECOVER--> RECOVERING
  RECOVERING --NO_ROUND--> IDLE
  IDLE --SPIN_PRESSED--> SPINNING
  SPINNING --REQUEST_FAILED--> ERROR
  ERROR --RECOVER--> RECOVERING

ignoredAppearInRing    false
after three refusals, the panel re-rendered:   ignoredLineIsLive: true
  FSM  RECOVERING
    … the ten above …
    (3 event(s) ignored since)
```

**Do ignored events appear in the ring? No — and here is the defence.** §10.6 asks for *"the last
ten **transitions**"*, and an event the table refused is not a transition. The ten slots are the
scarce resource: spending nine of them on nine refused `SPIN_PRESSED`s would hide the history that
explains how the machine got where it is, which is the other half of what the overlay is for.

But §10.6's justification is that the overlay *"turns every future 'why didn't it spin?' into
something you can just look at"* — and the answer to that question is usually a refusal. So
refusals get three things instead of a slot: a `console.debug` line naming the event **and** the
state (§10.2 prescribes exactly that line), a **live count** on the panel, and
`window.fsm.ignoredTotal()`. That count is the reason `onIgnored` exists — see §3.

<a name="h"></a>
### H · Teardown — ten laps

```
lap  1 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c2/d1/live1  | spins  1 | top K,K,K,K,K
lap  2 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c3/d2/live1  | spins  2 | top K,K,K,K,K
lap  3 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c4/d3/live1  | spins  3 | top K,K,K,K,K
lap  4 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c5/d4/live1  | spins  4 | top K,K,K,K,K
lap  5 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c6/d5/live1  | spins  5 | top K,K,K,K,K
lap  6 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c7/d6/live1  | spins  6 | top K,K,K,K,K
lap  7 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c8/d7/live1  | spins  7 | top K,K,K,K,K
lap  8 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c9/d8/live1  | spins  8 | top K,K,K,K,K
lap  9 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c10/d9/live1 | spins  9 | top K,K,K,K,K
lap 10 | fsmSubs 1 | ring 4 | PRESENTING | canvas 1 | ticker 3 | shared 7/7 | obj 70 sprites 35 tex 10 | overlay 0 | c11/d10/live1| spins 10 | top K,K,K,K,K

everyLapIdentical: true
after leaving: live 0, canvas 0, overlayNodes 0,
               fsm=null motion=null spin=null reels=null slot=null game=null
```

**`fsmSubs` is COUNTED off the live `Set`, not asserted** — step 06 found a counter driven negative
by no-op removes, which reads as "nothing leaked" while measuring nothing. `ring 4` every lap is
the machine being **per-screen**: a fresh one at `IDLE`, four transitions for one spin.

**`overlay 0` on every lap, and that is debt item 2 reproducing, not a leak.** The router drops the
query string, measured directly:

```
before   http://localhost:5173/dragon-run?debug=fsm
navigate → '/' → '/dragon-run'
now at   http://localhost:5173/dragon-run      searchSurvived: false   overlayNodes: 0
```

The same thing happens to `?debug=layout`. **Not fixed here** — it is the owner's to schedule.

So the overlay's own install/destroy was measured separately, ten cycles, each with one accepted
event and one refused inside the window:

```
cycle  1 | during: nodes 1 changeSubs 1 ignoredSubs 1 | after destroy: nodes 0 changeSubs 0 ignoredSubs 0
cycle  2 | during: nodes 1 changeSubs 1 ignoredSubs 1 | after destroy: nodes 0 changeSubs 0 ignoredSubs 0
   …  (all ten identical)
cycle 10 | during: nodes 1 changeSubs 1 ignoredSubs 1 | after destroy: nodes 0 changeSubs 0 ignoredSubs 0

allCyclesIdentical: true      overlayNodesLeftInDocument: 0
```

**Both** subscriptions are removed by `destroy`, and events sent after it reach nobody. On the
production path a hard load with `?debug=fsm` shows `fsmSubs 2` and one node — the effects
subscriber plus the overlay's.

<a name="i"></a>
### I · The kernel rule and the chunk split

```
$ grep -rn "^import|from '" client/src/core/fsm/
client/src/core/fsm/SpinFsm.ts:35:import type { SpinEvent, SpinState } from './transitions';
client/src/core/fsm/SpinFsm.ts:36:import { transitions } from './transitions';
```

**Two import lines in the whole directory, both pointing at each other.** `transitions.ts` imports
nothing at all.

```
$ grep -rniE "dragon|@game|games/|turbo|autoplay|pixi" client/src/core/fsm/
(no matches)

$ grep -cE "\bif\b" client/src/core/fsm/transitions.ts
4        ← all four are the WORD "if" inside comments (lines 7, 32, 35, 78), three of
           them quoting §4's "any `if` in the kernel naming a game or a feature is a bug"
```

**THE CHUNK SPLIT:**

```
index.html loads exactly one entry: assets/index-D2mCHjjG.js
entry chunk 30,522 bytes (step 16: 28,107 — +2,415)
  contains "pixi":           FALSE
  contains "SPIN_PRESSED":   TRUE    ← correct: the FSM is kernel and statically imported
  contains "READY_TO_STOP":  TRUE
  contains "rfs-debug-fsm":  FALSE   ← correct: the overlay is DEV-only
  contains "evaluateSpin":   FALSE   ← still true; the client has no evaluator
GameScene chunk contains "SPIN_PRESSED":  FALSE
ANY chunk contains "rfs-debug-fsm":       FALSE
ANY chunk contains "rfs-debug-layout":    FALSE
25 chunks total; largest WebGLRenderer (71,386), Geometry (65,328), GraphicsContext (61,717)
```

**The FSM lands in the entry chunk and that is the right place for it.** `GameScreen` is statically
imported by `main.ts`, and the machine is imported statically *on purpose*: the round's legal moves
must be knowable without the renderer, exactly as `core/SpinSource.ts` is. It costs the lobby's
bundle ~2.4 KB and no library. **The lobby still downloads no Pixi**, which is §6.1's promise and
the form step 03's done-when was superseded by.

<a name="j"></a>
### J · Still true

```
pnpm -r build        0 errors
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text within their envelopes.
git status games/    0 changes

one session per page load:  window.sessionOpens() === 1 on both routes, hard-loaded
lobby regions:  7   ([debug] layout outlines on — 7 regions … all 7 agree with their art)
game  regions: 21   ([debug] layout outlines on — 21 regions … all 21 agree with their art)
                    grid 914×552 in a 916×554 area, slack 2/2 absorbed by centring

window.reels.setOffsets([5,4,7,6,2])  still jumps:
    PIC2 9 10 K K / A PIC1 PIC3 PIC3 PIC1 / PIC3 10 9 10 PIC3

window.motion.timeScale(0.71)  still shortens the whole profile in proportion:
    normal wall   1400  1900  2400  2900  3400     staggers  500 500 500 500
    turbo  wall    995  1350  1705  2060  2415     staggers  355 355 355 355
    ratios       0.7107 0.7105 0.7104 0.7103 0.7103
```

### The `ERROR` path, measured (§4C)

Slot service killed **after** the screen booted (killing it before means the *config* fails and the
screen never mounts at all — step 15's F2 path):

```
IDLE --SPIN_PRESSED--> SPINNING
SPINNING --REQUEST_FAILED--> ERROR

"platform: POST http://localhost:4000/slot/dragon-run/spin returned HTTP 502."

five SPIN_PRESSED in ERROR       accepted: false, false, false, false, false
every OTHER event in ERROR       SPIN_PRESSED false · STOP_PRESSED false · READY_TO_STOP false
                                 REQUEST_FAILED false · REELS_LANDED false · WINS_FOUND false
                                 NO_WINS false · PRESENTATION_DONE false · RESULT_FOUND false
                                 NO_ROUND false
state after all of that          ERROR            ignoredSinceChange 15
button in ERROR                  spin false, bet false
gridUnchanged true               balanceUnchanged true

overlay:
  FSM  ERROR
    IDLE --SPIN_PRESSED--> SPINNING
    SPINNING --REQUEST_FAILED--> ERROR
    (15 event(s) ignored since)
```

**Ten of eleven events refused; `RECOVER` is the only way onward and nothing fires it.** The escape
hatch, measured:

```
stuck in            ERROR
leave to the lobby  window.fsm === null
come back           state IDLE   ring 0   subscribers 1     ← a FRESH machine
and it spins again  PRESENTING, 940,000, top row K,K,K,K,K
```

And `RECOVERING`'s two rows, driven by hand on a detached machine — the only way to reach them at
this step:

```
SPIN_PRESSED, REQUEST_FAILED   → ERROR
RECOVER        accepted true   → RECOVERING
RESULT_FOUND   accepted true   → STOPPING
NO_ROUND       accepted true   → IDLE
```

---

## 7 · THE ROW-17 CONFLICT — RAISED, NOT RESOLVED

**Two sentences in `ARCHITECTURE.md` cannot both be true, and this step measured both.**

> **§13 row 17's done-when:** *"adding a 3 s artificial server delay changes nothing the player can
> see."*

> **§10.1.1:** *"The player only ever sees extra spin time if the server is slower than 1.4
> seconds."*

At a 3 s delay the player **does** see extra spin time: 2.3 seconds of it, measured in test F
(reel 1 at 3,713 ms instead of 1,400). Step 16's test G measured the same thing at 2.5 s. §10.1.1
not only permits this, it is the design — *"the reels keep turning until it does. They must: you
cannot stop reels when you do not yet know where they stop."*

**What this step tested is §10.1.1's reading**, and the result is in test F: the **machine** sees
nothing. Identical state sequence, identical event order and count, zero ignored events, zero extra
transitions, grid still matching the payload. Only the timings move, and they move by exactly the
arithmetic §2's ruling puts in `landOn`.

**The conflict is the owner's to rule on.** `ARCHITECTURE.md` was not edited. Two plausible
resolutions, neither taken here:

1. **Row 17's done-when is loose wording for "nothing the player can see *goes wrong*"** — the spin
   is longer but nothing stutters, nothing jumps, nothing is out of order. Then row 17 gains a
   qualifier and an errata line.
2. **Row 17 means a delay *inside the budget*** — 3 s was chosen carelessly and the sentence is
   true for any delay under 1.4 s. Then the number in row 17 changes to something like 1 s, and
   the 3 s case belongs to §10.1.1's paragraph instead.

Option 1 looks right to me because §10.1.1 argues the point at length and row 17 is a summary
line — but summary lines are exactly where a promise gets quietly widened, and it is not my call.
**Debt item 24.**

---

## 8 · THE DEBT LIST

Step 16's twenty-one, carried forward unchanged — none was touched:

| # | item |
|---|---|
| 1 | `lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text, and the placeholder symbol art its baked id labels. |
| 2 | **`?debug=` does not survive a navigation.** Re-measured this step, directly: `?debug=fsm` is dropped by `router.navigate` exactly as `?debug=layout` is, so the FSM overlay is absent on router laps (test H). |
| 3 | The ten-lap tables' canvas pixel hash measures a cleared framebuffer. |
| 4 | Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache. |
| 5 | The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does. |
| 6 | Pixi 8.20.1's `BitmapText` bounds are displaced upward. A note for step 21. |
| 7 | The grid will have two sources of truth — `config.json` and §12.5's manifest, which still does not exist. `gameId` is stated in four places. |
| 8 | `tools/math-validate` is not typechecked by `pnpm -r build`, and is not importable as a function. |
| 9 | `tools/assetgen/mock.py`'s win frames highlight three different symbols. |
| 10 | The startup gate does not survive deployment — step 24 needs a deploy-time equivalent. |
| 11 | The platform proxy has no upstream timeout, on either route. Step 23. |
| 12 | Two concurrent spins from one session with DIFFERENT `clientRoundId`s can race the wallet. **The machine is still per-screen and per-client**; two tabs or a `curl` still race. |
| 13 | A recorded seed does not pin the maths it was rolled against. |
| 14 | The placeholder paytable pays back more than it takes. |
| 15 | The maintenance pass's record is `docs/decisions.md` alone. |
| 16 | The control-character guard was not built. A tool, and a tool belongs in a maintenance pass. |
| 17 | §7.1's "the swap touches exactly one file" is true for SLOT traffic and not for the socket. |
| 18 | The blur sheet is downloaded on every game entry, including entries where nobody spins. |
| 19 | Three timing numbers are not §11.3's — `reel.speed`, `reel.overshoot`, `reel.blurAbove`. **Tuning decisions the owner has not made.** |
| 20 | A failed spin runs the full 3.4 s profile before the reels come back. Step 23 owns what a failure should look like. |
| 21 | A backgrounded tab freezes a spin mid-flight while the round has already settled on the server. |

**Four added by this step:**

| # | item |
|---|---|
| **22** | **THE SPIN BUTTON IS ENABLED IN `SPINNING` AND DOES NOTHING.** §10.3 requires it enabled; §10.4's step-18 intent is what will make the tap mean `STOP_PRESSED`. Until then the tap is ignored with a console line. **Expected until 18, not a defect** — but a live-looking button that does nothing is exactly what §10.1.1 calls bad feedback, and it is on the list so step 18 closes it rather than inherits it. |
| **23** | **`ERROR` IS TERMINAL AND THE ONLY WAY OUT IS TO LEAVE THE GAME.** `RECOVER` is not fired and `NO_ROUND` is not sent, because both would assert facts nobody established (§4C). Step 23 owns the round-state query that turns this into a real recovery. Until then a failed spin ends the session on that screen, and the escape hatch — leave and come back — is honest but is not a design. |
| **24** | **§13 ROW 17's DONE-WHEN CONTRADICTS §10.1.1.** §7 above, with both readings and the measurement. The owner rules; it becomes an errata line. |
| **25** | **`CLAUDE.md`'s footer still reads "Current step: 09 — The math data."** Eight steps stale. Not edited — it is the owner's file — and recorded so it is not mistaken for the truth by whoever reads it next. |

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

Open **`http://localhost:5173/dragon-run?debug=fsm`**. The panel in the bottom-left corner is
§10.6's overlay. **Stop everything with `lsof -ti:4000,4100,5173 | xargs kill` when you are done.**

### 1 · Press the button and watch the overlay

```
FSM  PRESENTING
  IDLE --SPIN_PRESSED--> SPINNING
  SPINNING --READY_TO_STOP--> STOPPING
  STOPPING --REELS_LANDED--> EVALUATING
  EVALUATING --WINS_FOUND--> PRESENTING
```

Four transitions per spin. On a losing spin the last one is `NO_WINS --> IDLE` instead.

### 2 · Hammer it, and watch the machine refuse

Press as fast as you can. One spin happens; the panel grows an
`(N event(s) ignored since)` line, and the console fills with
`[fsm] ignored SPIN_PRESSED in SPINNING`. **The button is deliberately still lit** — §4B.

### 3 · Read the table yourself

```js
window.fsm.table
```

```js
window.fsm.states.length * window.fsm.events.length   // 77
```

```js
window.fsm.transitionCount                            // 12
```

Seventy-seven things you could send; twelve that do anything.

### THINGS WORTH TRYING TO BREAK

| try this | what should happen |
|---|---|
| `window.fsm.state = 'IDLE'` mid-spin | Nothing. It is a getter with no setter, and the machine's state is a `#` private field. |
| `window.fsm.send('REELS_LANDED')` in `IDLE` | `false`, and a console line naming the event and the state. The reels do not move. |
| `window.fsm.send('WINS_FOUND')` in `IDLE` | Same. Try all eleven in every state — 65 of the 77 do nothing. |
| Win a spin, then wait | It stays in `PRESENTING` forever. §4A — nothing fires `PRESENTATION_DONE` until step 20. |
| From `PRESENTING`, press spin | It spins again. That is the table's `PRESENTING: SPIN_PRESSED` row, and it is the only way out in manual play. |
| `window.fsm.enablementFor('STOPPING')` | `{ spin: false, bet: false }`. Try all seven — that is §10.3, and it is a pure function. |
| Kill `pnpm slot`, then press | `SPINNING → ERROR`. The reels come back down, the grid and balance do not move, **and the screen is now dead** — §4C. |
| While stuck in `ERROR`, press spin | Nothing, forever. `window.fsm.send('RECOVER')` is the only door, and `RECOVERING` goes nowhere by itself. |
| While stuck in `ERROR`, go to the lobby and come back | A fresh machine at `IDLE`, empty ring. That is the escape hatch, and it is honest rather than designed. |
| Start `pnpm slot` with a delay in front of it (or repoint `SLOT_SERVICES` at a slow proxy) | The reels spin longer; the **event sequence is identical**. §7's conflict, felt. |
| `window.motion.timeScale(0.71)` then spin | Still one multiplier, still proportional. The machine does not know turbo exists. |
| `window.reels.setOffsets([5,4,7,6,2])` | Still jumps. Note it pays **nothing** — measured, not assumed. |
| Enter and leave ten times, spinning each time | `window.fsm.listeners()` stays at 1 (2 with the overlay), ticker stays at 3, objects at 70. |
| `grep -rn spinInFlight client/src` | Two comment lines and no code. |

---

## NOT DONE HERE

**NO button intents, NO tap/tap-again/hold, NO STOP button, NO slam, NO `slamSettle` reader, NO
turbo BUTTON** — `timeScale` is still a value you set by hand — **NO fill sweep, NO
`SPIN → STOP → AUTO` label** (step 18). NO payline overlay, NO win box content, NO Stage A, NO
Stage B, NO loss messages (19, 20). NO autoplay controller (20). NO rollup, NO counters, NO
`fitText` (21). NO bet stepper, NO optimistic debit — `balanceAfterBet` still arrives and is still
not read (22). NO `spinTimeout` behaviour, NO round-state query, NO automatic `RECOVER` (23). NO
connection machine (26). NO XState. NO generic state machine. NO `Feature` interface, NO hook list,
NO plugin lifecycle. NO edits to `ARCHITECTURE.md`, the math JSON or the asset manifests.
`ERRATA-design-brief.md` gained **exactly the one line** §2 names. `docs/ART-BRIEF.md` and
`CLAUDE.md` untouched — the debt list is now **twenty-five** items and it is the owner's.
