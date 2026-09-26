# Maintenance — run-to-completion in `SpinFsm`

**Not a numbered step.** Step 19 has not started. **Closes debt item 32** — every chained autoplay
spin was two paid rounds — recorded in `docs/maintenance/stop-face-and-autoplay.md` §6.

**No edit to `ARCHITECTURE.md` or `ERRATA-design-brief.md`.** Run-to-completion is how §10.2's "the
machine never polls; entering a state starts the work" is *implemented*. It does not change what
that section says. No new rows in `transitions.ts`. Debt item 26 is still open (autoplay still stalls
on a win), and so is debt item 31.

---

## 1 · THE DEFECT, TRACED

```
send(NO_WINS): EVALUATING → IDLE
  ├─ Autoplay listener (to = IDLE) → send(SPIN_PRESSED): IDLE → SPINNING
  │     └─ effects listener (SPINNING, from IDLE)  → enters SPINNING → request A
  └─ effects listener (to = #state = SPINNING, from = EVALUATING)
        → to !== from                              → enters SPINNING → request B
```

Step 17 had listeners read `this.#state` *fresh* on each iteration of the notification loop.
Autoplay (step 18) subscribes before the effects subscriber and sends `SPIN_PRESSED` from inside the
`NO_WINS` notification. That nested send enters `SPINNING` and starts request A. Then the outer loop
resumes and hands the effects subscriber `(EVALUATING, NO_WINS, SPINNING)`. **That triple is not a
row of §10.1's table**, and a triple that is not a row is the signature of the whole bug. The
subscriber enters `SPINNING` again: request B, a second debit. Step 18's `to === from` guard cannot
see it, because `from` belongs to the outer transition.

It also happens on `PRESENTATION_DONE`. That notification reaches `IDLE` the same way, so a
`PRESENTATION_DONE` sent by hand during autoplay was also charged twice.

Nothing looked wrong on screen. The second answer arrived before the landing and overwrote
`#lastResult`, so the grid always matched *a* payload.

### THE EVIDENCE WAS ALREADY PRINTED, AND NOBODY READ IT

Step 18's test G, in `docs/steps/18-intents-turbo-stop.md`:

```
lap 1  spins  4   STOPPING
lap 2  spins  6   STOPPING
lap 3  spins  8   STOPPING
chained: true      (spins rising with no further presses)
```

**+2 per lap, one spin per lap.** The number that proved the money bug was in the report, and the
label next to it said the test passed. `chained: true` was the question being asked. `+2` was the
answer to a question nobody asked. This project's recurring lesson, sharper than it has ever been:
**a boolean that passes is not a reading of the numbers beside it.** Every count in this document
is printed next to the other counts it has to agree with.

---

## 2 · THE HEADLINE — three counts, before and after

Autoplay on forced **losing** offsets `[5,4,7,6,2]` (so the run never reaches the `PRESENTING`
stall), started with a hold. Counted three ways, because counting client requests alone would pass
against a client that deduplicated the requests while still spending the money:

| | `SPIN_PRESSED` transitions | HTTP spin POSTs | rounds SETTLED on the platform |
|---|---|---|---|
| **BEFORE** (step 17's fresh read) | **7** | **13** | **13** |
| **AFTER** (run-to-completion) | **8** | **8** | **8** |

Before is 2N − 1: one from `Autoplay.start()`, which is not nested, and two for each of the six
chained spins. After is N, N, N. Settled rounds are counted from the platform's own log lines —
`[platform] round r_… SETTLED · dragon-run · bet 20000 · win 0 · stops [5,4,7,6,2] · FORCED …` —
0 → 13 before, 33 → 41 after. (N differs between the runs because the stop condition raced one
extra spin in each; the ratio is the measurement.)

### B · Step 18's test G, re-run (unforced, `PRESENTATION_DONE` sent by hand at each stall)

**Before** — only the `spins` column, as step 18 printed it:

```
lap 1  spins  1   PRESENTING  → PRESENTATION_DONE by hand
lap 2  spins  5   STOPPING
lap 3  spins  5   PRESENTING  → PRESENTATION_DONE by hand
lap 4  spins  9   STOPPING
lap 5  spins  9   PRESENTING  → PRESENTATION_DONE by hand
lap 6  spins 13   STOPPING
lap 7  spins 13   PRESENTING  → PRESENTATION_DONE by hand
lap 8  spins 15   PRESENTING
```

Every spin after the first is +2.

**After** — the first after-run printed `spins 2, 2, 4, 4, 6, 6, 8, 9`, which *looks* like the same
+2. It isn't: a 3.7 s lap sometimes holds two 3.4 s spins. A column that can't tell the bug apart
from the fix is the trap step 18 fell into, so the run was repeated with the other two counts beside it:

```
lap 1  spins  1  SPIN_PRESSED  1  posts  1   PRESENTING → PRESENTATION_DONE by hand
lap 2  spins  3  SPIN_PRESSED  3  posts  3   STOPPING
lap 3  spins  4  SPIN_PRESSED  4  posts  4   STOPPING
lap 4  spins  4  SPIN_PRESSED  4  posts  4   PRESENTING → PRESENTATION_DONE by hand
lap 5  spins  6  SPIN_PRESSED  6  posts  6   STOPPING
lap 6  spins  6  SPIN_PRESSED  6  posts  6   PRESENTING → PRESENTATION_DONE by hand
lap 7  spins  7  SPIN_PRESSED  7  posts  7   PRESENTING → PRESENTATION_DONE by hand
lap 8  spins  8  SPIN_PRESSED  8  posts  8   PRESENTING → PRESENTATION_DONE by hand
total: spins 9, SPIN_PRESSED 9, posts 9
```

**The +2 pattern is gone:** in every lap, spins = transitions = posts.

---

## 3 · THE RULING, AS BUILT

A `send` made while listeners are being notified is **queued**. The outermost `send` drains the
queue, in order, after its own notification loop finishes. No `send` is ever nested. Listeners are
handed the captured `next`, which under RTC is always equal to `#state`, so every triple a listener
hears is a row.

```ts
send(event) {
  if (this.#disposed) return 'ignored';
  if (this.#draining) { this.#queue.push(event); return 'queued'; }
  this.#draining = true;
  try {
    const result = this.#apply(event);            // the old body, told `next`
    while (queue not empty && !disposed) {
      if (drained === DRAIN_LIMIT) throw …;       // the runaway cap
      this.#apply(queue.shift());
    }
    return result;
  } finally {
    this.#queue.length = 0;                       // nothing survives an outer send
    this.#draining = false;
  }
}
```

**Step 18's `to === from` guard stays** in `GameScreen`'s effects subscriber. `STOP_PRESSED` is a
genuine self-transition and must still not re-enter `SPINNING`. RTC gives every listener a real row,
and `SPINNING --STOP_PRESSED--> SPINNING` *is* a real row.

---

## 4 · THE FIVE DECISIONS

### 1 · Legality is evaluated at DRAIN time, not at send time

A queued event is looked up against the state the machine is in when the queue reaches it. Measured
on a detached machine, with two listeners that each give a verdict on entering `EVALUATING`:

```
A: send(NO_WINS)    returned queued
B: send(WINS_FOUND) returned queued
drain:  EVALUATING -NO_WINS-> IDLE          (accepted)
        [fsm] ignored WINS_FOUND in IDLE    (judged against IDLE, where it now is)
final state IDLE
```

Under step 17, `WINS_FOUND` would have been judged against `EVALUATING`. That is correct RTC
semantics — the table judges every event against the machine as it actually is — and it is the one
place a reader who knew step 17 will expect the old behaviour, so it is written into `send`'s doc.

### 2 · `send` returns `'accepted' | 'ignored' | 'queued'`

A queued send cannot know yet whether it will be accepted. So a boolean would lie one way or the
other. `true` for "queued" would make it mean two things. `false` would report a refusal that has
not happened. `void` on one path gives `boolean | void`, which every reader must narrow, and it still
throws away the one fact that is known. Three words, each true when returned. Nothing in the client
branches on the result (grep: every call site discards it), which is what made changing it cheap.
`window.fsm.send` passes it through.

**The hazard the new type has and the boolean did not:** all three strings are truthy, so
`if (fsm.send(e))` would always pass. Nothing writes that; the doc says compare against
`'accepted'`, and the matrix test below does.

### 3 · The drain is the outermost send's job, and it cannot recurse

One flag, `#draining`, set by whichever `send` finds it false and cleared in that send's `finally`.
Every listener — for the outer event and every drained one — runs while it is true, so any `send` a
listener makes takes the queue branch, which only pushes. The queue branch never calls `#apply`, and
`#apply` never drains. **Measured:** a listener counting its own call depth through a three-link
chain (`REELS_LANDED` → queued `NO_WINS` → queued `SPIN_PRESSED`) reported `maxListenerDepth: 1`.
Under step 17 each link was one frame deeper.

### 4 · A runaway queue fails loudly — `DRAIN_LIMIT = 32`, fired on purpose

The longest legitimate chain is two queued events, so 32 is sixteen times that. A detached machine
with a listener that sends `STOP_PRESSED` on every notification in `SPINNING`:

```
[fsm] run-to-completion drained 32 queued events from one send(SPIN_PRESSED) and the queue is still
not empty — a listener is sending on every notification. Still queued: [STOP_PRESSED]. Last drained,
as state + event: SPINNING + STOP_PRESSED ; SPINNING + STOP_PRESSED ; SPINNING + STOP_PRESSED ;
SPINNING + STOP_PRESSED ; SPINNING + STOP_PRESSED ; SPINNING + STOP_PRESSED.

listener calls before the throw   34
the next send after the throw     'accepted'   (SPINNING -READY_TO_STOP-> STOPPING)
```

The next `send` after the throw was *accepted*, not queued. That proves the `finally` really does
clear the flag and the queue, so an exception does not wedge the machine. The cap throws **in
production too**, unlike the row assertion: the alternative to throwing is not a degraded game, it
is a frozen tab.

### 5 · Teardown discards the queue — `SpinFsm.dispose()`

`GameScreen.teardown` calls `this.#fsm?.dispose()` before anything else about the machine is taken
apart. `dispose` empties the queue, stops the notification loop at the next listener, and makes
every later `send` return `'ignored'`. It is reachable because the router tears down
**synchronously**, so any listener that navigates tears the screen down from inside a notification.

**On the real screen, lap 4 of ten:** autoplay on, and a listener (subscribed through the new
`window.fsm.subscribe` debug handle) navigates to the lobby from inside the `REELS_LANDED`
notification, with the effects subscriber's `NO_WINS` already queued behind it:

```
                                   WITH dispose            WITHOUT dispose (line removed, then restored)
held handle's last transition      STOPPING → EVALUATING   EVALUATING -NO_WINS-> IDLE    ← drained after the screen was gone
dead machine's state               EVALUATING              IDLE
surviving listener told afterwards (nothing)               EVALUATING -NO_WINS-> IDLE
posts during the lap               1                       1
```

**What it protects today, stated exactly.** Without `dispose`, the queued event drains into a
machine whose screen is gone, and any listener still attached is told about it. On today's screen
that did not cost a POST, but only because teardown had already unsubscribed autoplay and the
effects subscriber. `dispose` is what makes that not depend on unsubscription order. A detached
machine measures the in-loop half: listener A disposes on `EVALUATING` → listener B, next in the
same loop, heard **nothing**, and the queued `NO_WINS` never applied.

---

## 5 · THE INSTRUMENT THAT WOULD HAVE CAUGHT THIS — `assertIsRow`

Called on every notification, before any listener is told anything. It checks
`transitions[from][event] === to`. It throws in development and `console.error`s in production,
§12.4's posture for unhandled events. (Production build checked: the DEV branch is gone and
`console.error(…)` remains.)

**Proved able to fire before it was trusted.** Step 17's nested, fresh-read loop was put back
*temporarily*, with the assertion inside it, and one autoplay chain was run:

```
Uncaught (in promise) Error: [fsm] a listener was about to be told EVALUATING --NO_WINS--> SPINNING,
which is not a row of §10.1's table (EVALUATING + NO_WINS is IDLE). Every notification must describe
one real transition; a triple that is not a row means a send was nested inside a notification or a
listener was handed a state it did not enter.
```

It fired on the **first chained spin**, naming debt 32's exact triple. Then run-to-completion was
restored, and the file was checked for the word `TEMPORARY`: 0 matches.

### C · Every triple is a row — zero fires

A counter on `error`, `unhandledrejection` and `console.error`, installed across:

| run | fires |
|---|---|
| a full autoplay run (8 chained spins, §2) and test G (9 spins) | 0 |
| a winning spin (§6 · D) | 0 |
| a failed spin — forced `[999,0,0,0,0]`, 400, `SPINNING -REQUEST_FAILED-> ERROR` | 0 |
| the 7 × 11 matrix on detached machines | 0 |
| ten laps, one torn down mid-notification | 0 |
| the slam's three cases, STOP during autoplay, the win stall, the hold boundaries | 0 |

---

## 6 · ACCEPTANCE, THE REST

### D · Step 17's bug does not come back

Forced winning stops `[25,23,26,19,18]` (9 win events). The button sampled **from inside every
notification** by a listener subscribed after the effects subscriber:

```
IDLE       --SPIN_PRESSED --> SPINNING   | button enabled=true  alpha=1    face=stop
SPINNING   --READY_TO_STOP--> STOPPING   | button enabled=true  alpha=1    face=stop
STOPPING   --REELS_LANDED --> EVALUATING | button enabled=false alpha=0.45 face=idle   ← the brief dark moment, visible
EVALUATING --WINS_FOUND   --> PRESENTING | button enabled=true  alpha=1    face=idle   ← step 17's bug: NOT back
final: PRESENTING, enabled true, face idle
```

Under step 17 this listener would have been told `PRESENTING` twice and never `EVALUATING`. Now it
hears both, in order.

### E · The queue's order is causal

A chained autoplay spin, with the ring and the notifications printed side by side (ms, mod 100,000):

```
ring                                             notifications (a listener subscribed LAST)
67854 STOPPING -REELS_LANDED-> EVALUATING        67854 notify STOPPING -REELS_LANDED-> EVALUATING
67854 EVALUATING -NO_WINS-> IDLE                 67854 notify EVALUATING -NO_WINS-> IDLE
67854 IDLE -SPIN_PRESSED-> SPINNING              67854 notify IDLE -SPIN_PRESSED-> SPINNING
67862 SPINNING -READY_TO_STOP-> STOPPING         67862 notify SPINNING -READY_TO_STOP-> STOPPING
```

The outer transition comes first, then the queued ones, all in the same millisecond. The ring and
the notifications agree line for line.

### F · Everything built on the machine

```
7 × 11 matrix         77 attempts: 13 accepted, 64 ignored, 0 other   (compared against 'accepted')
hammering             eleven send(SPIN_PRESSED) in one turn:
                      accepted ignored ignored ignored ignored ignored ignored ignored ignored ignored ignored
                      posts 1, ignoredTotal 10
STOP during autoplay  one tap → intent {event: STOP_PRESSED, autoplay: false}; autoplay after false;
                      five landings together (spread 0); grid == payload; 0 posts after the tap; rests in IDLE
autoplay on losses    chains (§2); still STALLS on a win: PRESENTING, autoplay true, 0 posts in 3 s,
                      face auto, enabled true, the [autoplay] console.info printed — debt 26 still open
face table            14 rows, all agree with the tap intent
turbo                 setTurbo(true) → 0.71 ; setTurbo(false) → 1
hold boundaries       release at 599 ms → a tap (IDLE → SPINNING, autoplay false; its POST follows a microtask later)
                      hold fired by 607 ms (timer jitter on a hidden pane) → autoplay true, 1 post;
                      release after the fire → still 1 post
slam case 1           answer at t=0, STOP at t=800 (manual clock) → landings 1000 × 5, grid == payload
slam case 2           STOP the instant the answer lands → 5 × 683, spread 0, grid == payload
                      (669 ms after the STOP: the amendment's pool fill measured in rows, during spin-up)
slam case 3           the guard still bites: "ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep, …"
teardown, ten laps    posts 1 | fsmSubs 2 | pointerLstnrs 4 | canvas 0 after leaving | fsm null controls null   — every lap
                      lap 4 torn down mid-notification (§4 · 5): fsmSubs 1 on the dead machine (the test's own
                      listener, deliberately left attached), pointerLstnrs — (read after leaving)
```

### G · Still true

```
pnpm -r build        exit 0
pnpm lint            0 problems
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/    0 changes
entry chunk          35,381 bytes (was 34,212): the queue, the cap and the assertion's message
                     "pixi" FALSE · "holdFill" FALSE · "rfs-debug-fsm" FALSE · "evaluateSpin" FALSE
                     "SPIN_PRESSED" / "STOP_PRESSED" / "AUTOPLAY" / "turbo" TRUE
                     GameScene chunk holds "holdFill"; 25 chunks
regions              lobby 7, game 21; window.sessionOpens() === 1
```

### Harness notes, so the next person does not re-hunt them

* When the Browser pane is hidden, Pixi's ticker stops. Reels then never land and pointer hit-tests
  use stale transforms. Runs that stalled were this, not the game; the teardown laps switched to
  `window.controls.gesture` (the same `intentFor` → `perform` path) for that reason.
* `debugForceOffsets` is one-shot, so the harness forced every request by rewriting the `fetch` body.
  That is also how every POST was counted.

---

## 7 · THE REWRITTEN NOTE IN `SpinFsm.ts`

Kept, not deleted (CLAUDE.md rule 4). It now lives above the notification loop in `#apply` and reads,
in four parts:

> **THE HAZARD (step 17).** Entering `EVALUATING` sends `WINS_FOUND`/`NO_WINS` synchronously. Before
> run-to-completion that was a nested `send`, and with a captured `next` the listeners after it were
> handed `EVALUATING` although the machine had reached `PRESENTING` — so the spin button was left
> disabled in `PRESENTING` on every winning spin.
>
> **THE FIRST FIX (step 17):** hand every listener `this.#state`, read fresh — "correct for anything
> whose job is 'make the world match the machine' — which is every subscriber there is".
>
> **THE BUG THE FIRST FIX CAUSED (debt 32):** the effects subscriber's job is "entering a state starts
> the work", which is not idempotent. Autoplay's nested `SPIN_PRESSED` entered `SPINNING`; the outer
> loop then told the effects subscriber `(EVALUATING, NO_WINS, SPINNING)` — not a row — and it entered
> `SPINNING` again. Two paid rounds per chained spin.
>
> **WHY RUN-TO-COMPLETION REMOVES THE HAZARD INSTEAD OF COMPENSATING FOR IT.** The fresh read corrected
> for listeners arriving late to a state that had moved on underneath them. Under RTC nothing moves
> underneath them, so `#state === next` on every iteration and there is nothing stale to correct. The
> winning spin now notifies `EVALUATING` (button dark) and then `PRESENTING` (button back), both with
> real triples — which the first fix could not offer, because it traded the intermediate state away to
> get the final one right.

---

## 8 · FILES CHANGED

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/core/fsm/SpinFsm.ts` | Run-to-completion: `#queue`, `#draining`, `#disposed`; `send` split into the drain and `#apply`; listeners told the captured `next`; `SendResult` replaces `boolean`; `DRAIN_LIMIT`; `dispose()`; exported `assertIsRow`. The step-17 note rewritten as §7. A stale count fixed ("sixty-five of seventy-seven" → sixty-four, since the amendment). | Every chained autoplay spin debited twice. |
| `client/src/game/GameScreen.ts` | `teardown` calls `this.#fsm?.dispose()` first. `window.fsm.send` typed `SendResult`. New debug handle `window.fsm.subscribe`. | Events queued at teardown could drain into a dead screen, and there was no way to measure that. |
| `docs/maintenance/stop-face-and-autoplay.md` | Debt item 32 marked closed, pointing here. | — |
| `docs/decisions.md` | Appended. | — |

`Autoplay.ts`, `ReelSpin.ts`, `transitions.ts`, the paytable, the math JSON and the manifests were
not touched. No new source files.

## 9 · WHAT WAS LEFT ALONE

* **Debt 26:** autoplay still stalls on a win (measured, §6 · F). Nothing fires `PRESENTATION_DONE`.
* **Debt 31:** `enablementFor`'s `spin` column is still its own list.
* **Autoplay was not changed to defer its send** (candidate fix (a) in the previous record). With RTC
  its send is queued, so it no longer needs to know it is inside a notification. It was one of three
  candidates, and fixing the machine makes it unnecessary.
* **No generalised queue or event-loop abstraction.** One flag, one array, one loop.

---

## DEBT

**Closed:** **32** — every chained autoplay spin sent two paid spin requests. Closed by
run-to-completion.

**Open, unchanged:** 26, 31, and everything before them.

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

Open `http://localhost:5173/dragon-run`, and keep the platform's terminal visible. Stop everything
with `lsof -ti:4000,4100,5173 | xargs kill`.

| try this | what should happen |
|---|---|
| Hold SPIN for a second and let autoplay run a few losing spins | The platform terminal prints **one** `SETTLED` line per spin, not two. |
| DevTools → Network, filter `spin` | One POST per spin during autoplay. |
| `window.fsm.history()` after a loss during autoplay | `REELS_LANDED → EVALUATING`, then `NO_WINS → IDLE`, then `SPIN_PRESSED → SPINNING`, in that order. |
| Win a spin | The button goes dark for an instant in `EVALUATING` and is live again in `PRESENTING`. |
| `window.fsm.send('SPIN_PRESSED')` from the console | Returns `'accepted'` or `'ignored'` — never `'queued'`, because the console is not inside a notification. |
| Break it: in `#apply`, change `assertIsRow(from, event, next)` to `assertIsRow(from, event, 'IDLE')` | The first SPIN throws `… IDLE --SPIN_PRESSED--> IDLE, which is not a row …`. That is the instrument able to fire. Put it back. |
| Understand it: the bug needed BOTH halves | Nesting alone (`if (this.#draining)` → `if (false as boolean)`) with listeners still told `next` does not double-debit — the outer listener is told `IDLE` and enters nothing. It took nesting AND the fresh read together; §5's deliberate fire restored both. |
| Break it: in `#apply`, change `listener(next, …)` to `listener(this.#state, …)` and do the same | Nothing fires, because under RTC the two are equal. That is the proof the fresh read is no longer doing anything. |
| Break it: comment out `this.#fsm?.dispose();` in `GameScreen.teardown` | Nothing visible today. It guards listeners that outlive their screen (§4 · 5). |

---

**Step 19 is the next session.**
