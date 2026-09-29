# Step 23 — Failure and recovery

**§13 row 23** (as re-scoped by the 2026-09-18 maintenance pass): *"The 8 s spin timeout, `ERROR`
and `RECOVERING`, the round-state query, autoplay cancelling itself, and the ask-don't-revert
balance rule."* Done-when: ***"A spin whose reply is lost, whose request never arrives, and one
sent while the service is refusing connections, all resolve correctly: a settled round plays out
late, an unknown round returns the balance untouched, and neither is ever charged twice."***

**Met, all three ways, with every lost-reply case dropping every attempt** (test A). The brief
quoted row 23's *older* done-when ("killing the service mid-spin and restarting it resolves
correctly both ways"), which the maintenance pass replaced when process death moved to row 28.
Both are covered: A3 kills the slot service and restarts it.

**The step found, and the owner ruled on, one defect the brief did not anticipate.** An
`UNKNOWN` answer could be made false *afterwards*: the browser silently re-sent the abandoned
request and the platform charged it. The fix is a server-side **fence** plus a client-side
**abort** (§1 · finding, and test A2).

**Not built here:** no golden test, no seeded hash, no Lambda packaging, no `pnpm deploy` (step 24).
No WebSocket, connection machine, heartbeat, idle timeout or blocking reconnect overlay (steps
25–26). No persistence (step 28). No new rows in `transitions.ts`. No `Graphics` overlay. No edits
to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON or the asset manifests.

---

## 0 · THE FOUR REPORTS, BEFORE ANY CODE

### (a) What `GET /round?clientRoundId=` returns today — from real calls

A forced `[25,23,26,19,18]` spin posted by `curl`, then asked about:

```json
{ "schemaVersion": 1, "state": "SETTLED", "clientRoundId": "report-a-1",
  "roundId": "r_31c3c757-8638-472d-9ffe-b80ef75951fc",
  "result": { "schemaVersion": 1, "roundId": "r_31c3c757-…",
              "reelStops": [25, 23, 26, 19, 18], "totalWin": 940000,
              "balanceAfterBet": 49980000, "balance": 50920000,
              "events": "[9 lineWin events, first: line 1 10×3 win 40000]" },
  "balance": 50920000 }
```
```json
{ "schemaVersion": 1, "state": "UNKNOWN", "clientRoundId": "never-sent", "balance": 50920000 }
```

`balanceAfterBet` and `balance` are **inside `result`**, the stored §12.2 payload. The top-level
`balance` is the wallet *now*. There is a **third** shape, `OPEN` (reserved, not yet settled),
which step 14's contract names and §10.1's table has no exit for. **Decided here:** `OPEN` is
"not answerable yet" and is asked again, like a failed query. `NO_ROUND` would return money for a
round that may already be paid for, and `RESULT_FOUND` has nothing to land on.

### (b) Is there overlay art? **No.**

The shell manifest has 29 ids and the game's has 24. The only id containing "overlay" is
`overlay.winFrame`, the 178 × 180 winning-cell frame. Nothing in either matches
modal / dim / scrim / panel / dialog / error / toast / banner. That decides ruling 4.

### (c) What a failed spin did before this step

`GameScreen.ts`, the `ERROR` case, and `ReelSpin.abort()`:

```ts
case 'ERROR': {
  // THE REELS COME BACK DOWN. Step 16's behaviour, unchanged: they
  // started on the press and a failure produced no stops, so the only
  // grid a failure can honestly show is the one that was there before.
  await scene.motion().abort();          // abort(): return this.landOn(this.#stops);
  // AND THEN NOTHING. `ERROR` IS TERMINAL AT STEP 17.
```

Step 16's doc: *"A FAILED SPIN NOW LANDS THE REELS BACK WHERE THEY STARTED … It runs the full
profile rather than stopping short … **On the debt list as item 20.**"* §7.6 says the opposite:
the reels keep spinning behind the overlay. This step reverses step 16.

### (d) `SpinSource`'s methods

Four: `join`, `requestSpin`, `balance` (step 22), `leave`. `HttpSpinSource` is still the only
implementation (`grep "implements SpinSource"` → one hit). This step adds a **fifth**,
`roundState(clientRoundId, abandon?)`, and an optional `abandon` signal on `requestSpin`. Debt 48
grows.

---

## 1 · THE FOUR RULINGS, AND ONE MORE

**1 · `spinTimeout` is wall-clock.** The watchdog is a `setTimeout(timing.spinTimeout)` armed at
the press, measured with `performance.now()`. **Not `ReelSpin.#wall`:** that clock is unscaled,
but the renderer's ticker advances it, so it stops whenever frames stop (a hidden tab, a stalled
renderer, a stepped debug clock), and a network timeout that paused with the picture would be
measuring the picture. The reason is written beside `spinTimeout` so nobody restores the symmetry.
Test B: **8,003 ms at timeScale 1.0 and 8,006 ms at 0.71.** A scaled implementation would give
5,680.

**2 · The reels keep spinning. Step 16 reversed; debt 20 closed.** `REQUEST_FAILED` no longer
touches the motion, and `ReelSpin.abort()` is deleted. The reels stop where recovery says:
- **`SETTLED`** → `RESULT_FOUND` → `STOPPING`, landing on the round's real offsets from the stored
  payload;
- **`UNKNOWN`** → `ReelSpin.snapBack()` puts them on the grid from before the press in one frame,
  then `NO_ROUND` → `IDLE`.

A snap, not an ease: easing onto a grid would present a result the server never produced.
**Step 16's `gridUnchanged: true` changes meaning.** It used to say "a request failed". Now it
holds only for `UNKNOWN`, and means *"the round never happened"*. A settled round whose reply was
lost ends on a **changed** grid, the round's own.

**3 · Recovery is automatic, and it retries.**
- **`ERROR`'s entry** puts the message in the win box and sends `RECOVER`. That send happens
  inside `REQUEST_FAILED`'s notification, so run-to-completion queues it. It is the second
  in-notification sender after autoplay's, and `assertIsRow` recorded 0 fires across every run.
- **`RECOVERING`'s entry** runs `game/Recovery.ts`. It asks at once, then after 500 / 1,000 /
  2,000 / 4,000 ms, then every 8,000 ms for as long as it takes. That is bounded in the
  **interval**, not the count: the question stays correct however long the answer takes.
- **Each ask has its own 8 s deadline**, so an ask that is accepted and never answered cannot
  stall recovery. **A timed-out ask is also aborted**, a fix test E forced (below).
- **Autoplay's self-cancel on `REQUEST_FAILED`** (step 18) was confirmed, not rebuilt. No row was
  added.

**4 · The message goes where there is art.** `WinPresentation.notice(text)` writes into the win
box through the box's one writer, fitted like everything else in it, and is cleared by the next
press. "CHECKING YOUR SPIN" shows through `ERROR`/`RECOVERING`; "YOUR BET WAS NOT TAKEN" follows
`NO_ROUND`. Both are placeholder copy. The spin button and stepper are dark in both states already,
because §10.3 lists neither (confirmed in test C, no guard added). **What is missing, recorded
rather than approximated:** a blocking, dimmed overlay, a "connection restored" state and any
retry countdown. All three belong to step 26's reconnect overlay (debt 56).

**Owner's ruling, mid-step · the `UNKNOWN` fence.** Test A2's first run swallowed a spin request.
Recovery was told `UNKNOWN`, and the client returned the untouched balance and said "your bet was
not taken". Then, when the swallowed socket closed, **the browser silently re-sent the abandoned
POST** (debt 46), and the platform ran it as a new spin and **charged it**. That is a real
`SETTLED` line, 20,000 taken. `UNKNOWN` was an observation, and it had to become a promise. The fix
has two halves:
- **Server:** `RoundRepository.fence(sessionId, clientRoundId)` is atomic. It returns the record if
  there is one; otherwise it marks the id. `GET /round` calls it instead of `find`, and every later
  `reserve` of a fenced id is refused with a 409, nothing rolled and nothing debited. Fencing is a
  mark, not a third `RoundState`, because a fenced id is not a round.
- **Client:** the watchdog aborts the abandoned fetch, so it cannot be re-sent at all.

**Finding, from test E · Chromium serialises identical in-flight GETs.** The first recovery
deadline stopped *waiting* for a hung ask but never *aborted* it. Chromium's HTTP-cache lock holds
a second GET for the same URL behind the first, so ask 2 left the page at 16.5 s and reached the
stand-in 10 s later. Each ask now has an `AbortController`, fired at its deadline and by `cancel()`.

---

## 2 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `client/src/game/Recovery.ts` | **§7.6's recovery question, asked until answered.** **Today:** `recoverRound(ask, {settled, unknown})` asks at once, retries on `timing.recoveryBackoff` while the answer is a failure, a timeout (its own 8 s deadline, the ask aborted) or `OPEN`, and calls back once on `SETTLED` or `UNKNOWN`. It exposes `cancel()`, `attempts()`, `pendingTimers()` and `finished()`. **Later:** unchanged at step 25; the socket supplies a different `ask`. **Why its own file:** it owns timers, and a timer outliving its screen fires into a destroyed scene. One object with one `cancel()` is what teardown calls and what test I counts, rather than a handle and a flag inside a 2,400-line `GameScreen`. Pixi-free. |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/core/timing.ts` | `spinTimeout`'s doc now says **wall-clock, not scaled, and why** (and which clock). **`recoveryBackoff: [500, 1000, 2000, 4000, 8000]`** is new (§11.3 did not have it; ruling 3 needed an interval). The header's stale "step 17 reads `spinTimeout`" is corrected. | A future tidy-up restoring the `/ timeScale` symmetry would give turbo a 5,680 ms timeout; the retry would have had no interval. |
| `client/src/core/SpinSource.ts` | **Fifth method `roundState(clientRoundId, abandon?)`**; optional **`abandon`** on `requestSpin`. Header records both against debt 48. | Recovery would have had to sit outside the seam, making step 25's swap touch two things; the abandoned request could not be cancelled. |
| `client/src/core/net/HttpSpinSource.ts` | **`roundState`** → `GET /round?clientRoundId=` (percent-encoded), checking version, state and an integer balance; **`roundQueries`** counter; the `abandon` signal passed to `fetch`. | No way to ask; no way to count that a good spin asks zero times. |
| `client/src/core/http.ts` | `requestJson` takes an optional **`signal`**, and an aborted request reports "abandoned by the caller" rather than "could not reach". | The abort had no path to `fetch`; an abandon would be mis-reported as a dead platform. |
| `client/src/game/GameScreen.ts` | **`RoundInFlight`** (id, bet, `failure`, `recovered`, an `AbortController`) set at the press, and `#lastResult` cleared there. **`#armWatchdog`/`#clearWatchdog`/`#failRound`**: 8 s wall clock → `REQUEST_FAILED`, then abort. **Late replies are ignored by identity.** **`ERROR`**: no `abort()`; `notice` + `RECOVER`. **`RECOVERING`**: `recoverRound` → `RESULT_FOUND` (sets the recovered result) or `NO_ROUND` (server balance, `snapBack`, notice). `EVALUATING` resolves the round. `SPINNING`'s catch asks only for a left screen (debt 43). **Teardown** clears the watchdog, cancels recovery, and hands out a server balance for an unresolved round (the known result's, else one ask). Debug `spin.round()`, `spin.recovery()`, `spin.watchdogArmed()`. | No timeout; `ERROR` terminal; a late reply could overwrite a recovered result; timers would fire after leaving. |
| `client/src/game/ReelSpin.ts` | **`abort()` deleted; `snapBack()` added**: `placeAt(#stops)` in one frame, settling any pending landing. | The reels would run the full 3.4 s profile on every failure and land on a grid even when the round had settled. |
| `client/src/game/WinPresentation.ts` | **`notice(text)`**, cleared by `end()` on the next press. | The failure message would need a second writer of the win box. |
| `client/src/game/GameScene.ts` | One comment ("snap back (step 23; was `abort`)"). | — |
| `client/src/ui/topbar/TopBarPixiView.ts` | **Debt 44:** tracks `lastPredicted`; an upward move that withdraws a prediction plays `rollup.debit` with the neutral pop instead of the credit's gold. | The bet coming back after `UNKNOWN` would glow like a win while the reels showed none. |
| `services/platform/src/config.ts` | **`UPSTREAM_TIMEOUT_MS = 5_000`** with the argument for the number; `isUpstreamTimeout()`. | Debt 11: a stuck slot service held every request open for ever. |
| `services/platform/src/slot/spinProxy.ts` | `AbortSignal.timeout` on the upstream fetch; a timeout (headers or body) **releases the round** and answers **504**. **A fenced reservation is refused 409.** The 502 hint no longer says "no upstream timeout (step 23)". | A hung slot service; a body-read timeout falling into the outer catch that leaves a round OPEN; a late copy of a spin charged after `UNKNOWN`. |
| `services/platform/src/slot/configProxy.ts` | The same deadline, a 504 via `configTimedOut`. | A game screen loading for ever on a stuck slot service. |
| `services/platform/src/slot/roundQuery.ts` | **`fence` instead of `find`**; header updated. | `UNKNOWN` could be made false afterwards (test A2's first run). |
| `services/platform/src/storage/Repository.ts` | **`fence()`** on `RoundRepository`, with its argument; `RoundReservation` gains the `{ created: false, fenced: true }` case. | No way to close an id; `reserve` could not report it. |
| `services/platform/src/storage/InMemoryRepository.ts` | A `#fenced` Set; `reserve` checks it in the same synchronous turn; `fence()` is a get-and-add with no `await`. | A fence and a reservation could interleave. |

---

## 3 · ACCEPTANCE — raw output, with the dropped-attempt counts

**The harness.** Four processes ran: `pnpm platform` through `tee`, so its log could be summed;
`pnpm slot:debug`; a **stand-in platform on :4001** (scratch, not in the repo); and the client with
`VITE_PLATFORM_URL=http://localhost:4001`.
- **The stand-in's modes apply to EVERY matching attempt until changed**, and it logs each attempt
  per `clientRoundId`. That is debt 46's lesson: a one-shot drop is healed by the browser before
  the client sees a failure.
  - `holdReply`: forward, wait for the platform's answer, never respond.
  - `dropReply`: forward, then destroy the socket.
  - `swallow`: never forward, hold the socket.
  - `refuse`: destroy the socket at once.
  - `scope=all` extends any of these to `/round` and `/balance`.
- **The clocks.** The Browser pane was hidden, so the spin clock was driven by a 16 ms interval
  calling `motion.step(16)`. The watchdog and recovery run on the browser's own timers, unaffected.

### A · The done-when, all three ways

**A1 · A SETTLED ROUND PLAYS OUT LATE: the reply is lost.** `holdReply`, forced win
`[25,23,26,19,18]`, bet 20,000:

```
     7 ms  IDLE --SPIN_PRESSED--> SPINNING        shown 49,980,000 (prediction)
  8011 ms  SPINNING --REQUEST_FAILED--> ERROR     shown 49,980,000 (prediction)
  8011 ms  ERROR --RECOVER--> RECOVERING          shown 49,980,000 (prediction)
  8020 ms  RECOVERING --RESULT_FOUND--> STOPPING  shown 49,980,000 (prediction)
 10711 ms  STOPPING --REELS_LANDED--> EVALUATING  shown 49,980,000
 10712 ms  EVALUATING --WINS_FOUND--> PRESENTING  shown 50,920,000

  1000 ms  SPINNING  reel1 position  17.3 speed 20.000 landsAt null   box "GOOD LUCK"
  4000 ms  SPINNING  reel1 position  77.5 speed 20.000 landsAt null
  7900 ms  SPINNING  reel1 position 155.3 speed 20.000 landsAt null
  8100 ms  STOPPING  reel1 position 159.4 speed 20.000 landsAt 8700   box "CHECKING YOUR SPIN"
  8500 ms  STOPPING  reel1 position 166.4 speed  7.595 landsAt 8700

round: failure { reason: timeout, afterMs: 8004 } · recovered { SETTLED, balance 50,920,000, afterMs 8013 } · abandoned: true
recovery attempts: #1 at 0 ms → SETTLED
landed grid [25,23,26,19,18]  ==  the round's payload reelStops [25,23,26,19,18]
balance ends 50,920,000 = recovery's balance = platform GET /balance 50,920,000 · box "940,000"
stand-in:  POST /slot/dragon-run/spin id b00e4d10 attempt 1 holdReply → HELD after platform answered 200
           GET /round id b00e4d10 attempt 1 pass → forwarded 200
```

**Attempts dropped: 1 POST (the only one sent).** The evidence the browser did not quietly
succeed is that the stand-in received no second POST: a hung request is not re-sent, and the
watchdog's abort at 8 s means it never can be. The platform log has one `SETTLED` line for the
round.

*The first A1 run, before the abort existed, is worth keeping.* After the test I destroyed the
held socket, and the browser **re-sent the POST** (stand-in: `attempt 2 pass → forwarded 200`).
The platform **replayed** the stored result: one `SETTLED` line, not two. The late reply reached
the continuation, which logged *"a reply arrived for round e8c17fa5… after it had failed;
recovery owns it"* and drove nothing.

**A1b · the same, with the reply DROPPED rather than held.** `dropReply`:

```
     7 ms  IDLE --SPIN_PRESSED--> SPINNING
    17 ms  SPINNING --REQUEST_FAILED--> ERROR        (ERR_EMPTY_RESPONSE, 11 ms after the press)
    18 ms  ERROR --RECOVER--> RECOVERING
    23 ms  RECOVERING --RESULT_FOUND--> STOPPING
  3402 ms  STOPPING --REELS_LANDED--> EVALUATING
  3402 ms  EVALUATING --WINS_FOUND--> PRESENTING
stand-in:  POST … id 68a406fb attempt 1 dropReply → DROPPED after platform answered 200
           POST … id 68a406fb attempt 2 dropReply → DROPPED after platform answered 200   ← the browser's silent re-send
           GET /round id 68a406fb attempt 1 pass → forwarded 200
landed [25,23,26,19,18] == payload · 51,820,000 = platform · platform log: ONE SETTLED line for the two POSTs
```

**Attempts dropped: 2.** The browser's own re-send was dropped too, and that is why the client
saw a failure at all.

**A2 · AN UNKNOWN ROUND RETURNS THE BALANCE UNTOUCHED: the request never arrives.** `swallow`,
forced loss:

*First run, before the fence and the abort. This is the defect that forced the ruling:*
```
  8013 ms  SPINNING --REQUEST_FAILED--> ERROR
  8014 ms  ERROR --RECOVER--> RECOVERING
  8028 ms  RECOVERING --NO_ROUND--> IDLE            shown 50,920,000 (untouched) · box "YOUR BET WAS NOT TAKEN"
  … the swallowed socket is released …
stand-in:  POST … id 86baccc7 attempt 1 swallow → swallowed
           GET /round id 86baccc7 attempt 1 pass → forwarded 200          (UNKNOWN)
           POST … id 86baccc7 attempt 2 pass → forwarded 200              ← the browser re-sent it
platform:  round r_67178f93-… SETTLED · dragon-run · bet 20000 · win 0 · stops [5,4,7,6,2]
wallet 50,900,000 while the client showed 50,920,000 — charged for a spin it was told was not taken
```

*After the fence and the abort:*
```
     9 ms  IDLE --SPIN_PRESSED--> SPINNING          shown 49,980,000 (prediction)
  8018 ms  SPINNING --REQUEST_FAILED--> ERROR
  8018 ms  ERROR --RECOVER--> RECOVERING
  8025 ms  RECOVERING --NO_ROUND--> IDLE            shown 50,000,000

round: failure { timeout, afterMs 8008 } · recovered { UNKNOWN, balance 50,000,000, afterMs 8015 } · abandoned: true
recovery attempts: #1 at 0 ms → UNKNOWN
grid [5,4,7,6,2] before and after (snapped back) · box "YOUR BET WAS NOT TAKEN"
stand-in, after releasing every held socket and waiting 2 s:
           POST … id e02233fd attempt 1 swallow → swallowed (never forwarded, socket held)
           GET /round id e02233fd attempt 1 pass → forwarded 200
platform: 50,000,000 before, 50,000,000 after · no SETTLED line for the round
```

**Attempts dropped: 1 POST, never forwarded, and no second one after release.** The
**player's money is exactly where it started**: 50,000,000 from the platform before and after,
with no settle in its log.

*The fence, proven on its own* (the abort had prevented the re-send, so the fence had nothing to
catch):
```
the A2 id re-sent straight to the platform → HTTP 409
  "round 'e02233fd-…' was declared UNKNOWN by a recovery query and is closed"
  "… nothing was rolled and nothing was debited. A new spin needs a new clientRoundId."
  balance 50,000,000 → 50,000,000
reserve FIRST, then ask (the race the other way) → state SETTLED — the query saw the round, did not fence it
ask twice about the fenced id → UNKNOWN, UNKNOWN (idempotent)
```

**A3 · ONE SENT WHILE THE SERVICE IS REFUSING CONNECTIONS: the slot service is killed, then
restarted.**

```
     3 ms  IDLE --SPIN_PRESSED--> SPINNING          shown 49,980,000 (prediction)
    12 ms  SPINNING --REQUEST_FAILED--> ERROR       (HTTP 502 at 9 ms — no 8 s wait, an answer arrived)
    12 ms  ERROR --RECOVER--> RECOVERING
    15 ms  RECOVERING --NO_ROUND--> IDLE            shown 50,020,000
stand-in:  POST … attempt 1 pass → forwarded 502 · GET /round attempt 1 → forwarded 200
restarted, an ordinary spin:  IDLE → SPINNING → STOPPING (17 ms) → EVALUATING → IDLE · round queries 0
```

Ask-don't-revert showed its worth here by accident. The client ends on the platform's
**50,020,000**, which included a probe spin I had sent behind the client's back just before. A
revert would have shown 50,000,000.

### B · The 8 seconds is 8 seconds in turbo too

```
timeScale 1.00  (normal)  failure { reason: timeout, afterMs: 8003 }   SPINNING --REQUEST_FAILED--> at 8007 ms
timeScale 0.71  (turbo)   failure { reason: timeout, afterMs: 8006 }   SPINNING --REQUEST_FAILED--> at 8011 ms
a scaled implementation would give                     5,680
```

### C · The reels do not land on failure

Every spin reply AND every `/round` reply dropped (`dropReply`, `scope=all`), forced win, released
at 16 s:

```
  1000 ms  RECOVERING  reel1 pos  17.7 speed 20.00 landsAt null   box "CHECKING YOUR SPIN"  spin dead  asks 2
  4000 ms  RECOVERING  reel1 pos  77.8 speed 20.00 landsAt null   …                         spin dead  asks 4
  8000 ms  RECOVERING  reel1 pos 157.5 speed 20.00 landsAt null                             spin dead  asks 5
 12000 ms  RECOVERING  reel1 pos 237.8 speed 20.00 landsAt null                             spin dead  asks 5
 16000 ms  RECOVERING  reel1 pos 317.5 speed 20.00 landsAt null                             spin dead  asks 6
   ---- 16,000 ms: the stand-in lets everything through ----
 23000 ms  RECOVERING  reel1 pos 457.3 speed 20.00 landsAt null                             spin dead  asks 6
 24000 ms  STOPPING    reel1 pos 477.6 speed 13.61 landsAt 24300                            spin live  asks 7
 25000 ms  STOPPING    reel1 pos 479.0 speed  0.00 landsAt 24300

   22 ms  SPINNING --REQUEST_FAILED--> ERROR · 22 ms ERROR --RECOVER--> RECOVERING
23605 ms  RECOVERING --RESULT_FOUND--> STOPPING · 26298 ms REELS_LANDED · 26299 ms WINS_FOUND
recovery asks at   0 · 506 · 1,512 · 3,526 · 7,541 · 15,556 (all failed) · 23,572 → SETTLED
landed [25,23,26,19,18] == payload · balance 52,740,000 = platform (51,820,000 − 20,000 + 940,000)
stand-in: 2 POSTs dropped · 9 GET /round dropped (6 asks — the browser re-sends GETs too) · 1 forwarded
```

The reels ran at full speed with `landsAt` null through the timeout and six failed asks, **23.6
seconds**, and landed only when recovery answered. The spin button was dead throughout
`RECOVERING`, and came live again in `STOPPING` for STOP. On `gridUnchanged`, see ruling 2: here
the grid correctly *changed*, to the round that happened.

### D · Autoplay cancels itself

Autoplay started by a hold. After spin 2 answered, the stand-in refused every spin POST:

```
     1 ms  IDLE --SPIN_PRESSED--> SPINNING            autoplay.running() true
  4898 ms  PRESENTING --PRESENTATION_DONE--> IDLE      autoplay.running() true    ← the machine reaching IDLE does not cancel it
  4899 ms  IDLE --SPIN_PRESSED--> SPINNING            autoplay.running() true
  8290 ms  EVALUATING --NO_WINS--> IDLE                autoplay.running() true    ← nor does a loss
  8290 ms  IDLE --SPIN_PRESSED--> SPINNING            autoplay.running() true
  8297 ms  SPINNING --REQUEST_FAILED--> ERROR          autoplay.running() false   ← THIS event cancelled it
  8298 ms  ERROR --RECOVER--> RECOVERING               autoplay.running() false
  8307 ms  RECOVERING --NO_ROUND--> IDLE               autoplay.running() false
posts at IDLE: 3 · three seconds later: 3 — no spin armed
stand-in: spin 3 refused twice (the browser re-sent it), never forwarded
```

The running flag is read in a subscriber registered after autoplay's own, so each line is the
value autoplay held *after* hearing that event. It flipped on `REQUEST_FAILED` and on nothing else.

### E · The query retries, and the retry is bounded

Everything swallowed (`scope=all`), so the spin times out and every ask meets its own deadline. At
28 s the stand-in switched to `pass` *without* releasing the held sockets:

```
     2 ms  IDLE --SPIN_PRESSED--> SPINNING
  8009 ms  SPINNING --REQUEST_FAILED--> ERROR · ERROR --RECOVER--> RECOVERING
 35559 ms  RECOVERING --NO_ROUND--> IDLE

 12000 ms  RECOVERING  speed 20.00 landsAt null  box "CHECKING YOUR SPIN"  spin dead  asks 0  timers 1
 20000 ms  RECOVERING  speed 20.00 landsAt null  box "CHECKING YOUR SPIN"  spin dead  asks 1  timers 1
 28000 ms  RECOVERING  speed 20.00 landsAt null  box "CHECKING YOUR SPIN"  spin dead  asks 2  timers 1

recovery attempts (ms from recovery start):  #1 0 → timed out · #2 8,509 → timed out · #3 17,527 → timed out · #4 27,531 → UNKNOWN
stand-in (ms from the press):  +0 POST swallowed · +8,010 GET swallowed · +16,523 GET swallowed · +25,541 GET swallowed · +35,551 GET forwarded 200
after: grid snapped back · 50,000,000 = platform, untouched · box "YOUR BET WAS NOT TAKEN"
```

Every ask reached the server at the moment it was sent. **The first run of E did not.** Its ask 2
left at 16.5 s and arrived only after the manual release at 26 s, because Chromium's cache lock
held it behind the un-aborted ask 1. That run's stand-in log read `GET /round attempt 1 swallow`,
then `attempt 2 mode pass` after the release. The fix is in §1.

### F · `ERROR` is no longer terminal — debt 23 closes

| failure path | test | how it ended |
|---|---|---|
| reply lost after settle, request hung | A1 | `RESULT_FOUND` → `STOPPING` → `PRESENTING` |
| reply dropped after settle | A1b | `RESULT_FOUND` → `STOPPING` → `PRESENTING` |
| request never arrived | A2 | `NO_ROUND` → `IDLE` |
| upstream refused (slot service killed) | A3 | `NO_ROUND` → `IDLE` |
| reply and queries lost for 16 s | C | live retry, then `RESULT_FOUND` |
| platform unreachable for 28 s | E | live retry, then `NO_ROUND` |
| a spin in autoplay refused | D | `NO_ROUND` → `IDLE`, autoplay off |

Every failure ends in `IDLE`, `STOPPING` or a live retry, and after every one of them the next
spin worked. No state can be left only by leaving the game.

### G · Illegal events and the matrix

```
7 × 11 matrix   13 accepted / 64 ignored · transitionCount 13 · every state reached
table (unchanged, `git diff transitions.ts` → 0 lines):
  IDLE:{SPIN_PRESSED:SPINNING} SPINNING:{STOP_PRESSED:SPINNING,READY_TO_STOP:STOPPING,REQUEST_FAILED:ERROR}
  STOPPING:{STOP_PRESSED:STOPPING,REELS_LANDED:EVALUATING} EVALUATING:{WINS_FOUND:PRESENTING,NO_WINS:IDLE}
  PRESENTING:{SPIN_PRESSED:SPINNING,PRESENTATION_DONE:IDLE} ERROR:{RECOVER:RECOVERING}
  RECOVERING:{RESULT_FOUND:STOPPING,NO_ROUND:IDLE}
assertIsRow     0 fires across every scenario above (console search "a listener was about to be told": none)
```

### H · The proxy timeout fires, on both routes

The platform ran with `SLOT_SERVICES=dragon-run=http://localhost:4097`, a stand-in that accepts
every connection and never answers:

```
GET  /slot/dragon-run/config → HTTP 504 after 5.008 s
  {"error":"the slot service for 'dragon-run' did not answer within 5000 ms", …}
POST /slot/dragon-run/spin   → HTTP 504 after 5.005 s
  {"error":"… did not answer within 5000 ms","hint":"… THE ROUND WAS RELEASED: nothing was rolled and nothing was debited."}
GET  /round?clientRoundId=H-1 → {"state":"UNKNOWN","balance":50000000}   ← released, then fenced
[platform] slot service http://localhost:4097/slot/dragon-run/config gave no answer in 5000 ms
[platform] slot service http://localhost:4097/slot/dragon-run/spin gave no answer in 5000 ms
[blackhole] GET /slot/dragon-run/config — accepted, will never answer
[blackhole] POST /slot/dragon-run/spin — accepted, will never answer
```

### I · Teardown — ten laps, four with a failure and a recovery, two left during `RECOVERING`

```
lap  1 normal                | left in IDLE | recovery: none | ticker 4 shared 7/7 fsmL 2 ptr 4 | after exit: handles null/null/null, canvases 0, round queries +0 (stand-in /round +0) | model 50,140,000 = platform
lap  2 normal                | left in IDLE | …                                                                                             | model 50,120,000 = platform
lap  3 refuse→UNKNOWN        | left in IDLE | recovery: UNKNOWN | …                                                                            | model 50,120,000 = platform
lap  4 dropReply→SETTLED     | left in PRESENTING | recovery: SETTLED | …                                                                    | model 51,040,000 = platform
lap  5 leave in RECOVERING   | left in RECOVERING after 2 asks, timers armed 1, reels spinning true | recovery: failed,failed | … | round queries +0 over 10 s (stand-in /round +0) | prediction 51,020,000 · platform 51,040,000
lap  6 normal                | left in IDLE | …                                                                                             | model 51,020,000 = platform
lap  7 refuse→UNKNOWN        | left in IDLE | recovery: UNKNOWN | …                                                                            | model 51,020,000 = platform
lap  8 leave in RECOVERING   | left in RECOVERING after 2 asks, timers armed 1, reels spinning true | recovery: failed,failed | … | round queries +0 over 10 s (stand-in /round +0) | prediction 51,000,000 · platform 51,020,000
lap  9 dropReply→SETTLED     | left in PRESENTING | recovery: SETTLED | …                                                                    | model 51,940,000 = platform
lap 10 normal                | left in IDLE | …                                                                                             | model 51,920,000 = platform
console: no TypeError, nothing mentioning "destroyed", no assertIsRow fire
```

Every count is flat. Leaving during `RECOVERING` with a retry armed and the reels spinning
cancelled everything: **no ask was sent in the ten seconds after** (the page's counter and the
stand-in agree on zero). Nothing wrote into the destroyed scene.

**What laps 5 and 8 also show.** The outage in those laps covered `/balance` too, so the
teardown's page-level ask failed, and the lobby kept the press's prediction until the next game
entry's config replaced it (lap 6: model = platform). That is the last corner of debt 43, a leave
**during** an outage, recorded as debt 53.

### J · Still true

```
pnpm -r build        exit 0
pnpm lint            exit 0
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/    (empty)
THE CHUNK SPLIT      entry 43,908 bytes · 25 chunks (step 22: 40,306 — +3,602 for recovery, the watchdog, the notices)
                     entry: "pixi" "holdFill" "rfs-debug-fsm" "evaluateSpin" "winOverlay.frame" "TOTAL BET" all FALSE
regions              lobby 7 · game 21 · sessionOpens() 1
100 autospins        settled 100 · start 50,000,000 − Σ bets 2,000,000 + Σ wins 12,440,000 = 60,440,000
                     GET :4000/balance 60,440,000 · difference 0 · client 60,440,000 · predictions = balanceAfterBet 100/100
                     presses 100 = POSTs 100 · round queries 0 · client W/L string = platform W/L string (51 wins)
the ceiling          bet level 3,602,879,701,897 → math module refuses · pnpm slot FAIL C1
                     "9" × 5 = 90,071,993       → math module refuses · pnpm slot FAIL C1   · reverted, 0 files changed
step 19's test A     box 777,777 · Stage B line 1 frames (222,235) (406,607) (590,235)
step 20's test C     model 12,345,678 immediately · pill ends "12,345,678"
step 21's test A     100,000,000,000,000 → 15.17 px, width 169.951, spans 216.02–385.97
step 21's test B     99,999,999,999 → 20 px · 100,000,000,000 → 19.08 px
step 21's test E     0 ms 50,000,000→60,000,000 credit 0/500 · 200+ jumped to 60,000,000, target 70,000,000, flash restarted · 700 ms 70,000,000 none
STOP / slam case 1   STOP_PRESSED in STOPPING at 1,000 → all five land at +200; grid == payload
slam case 2          STOP_PRESSED in SPINNING → spread 0; grid == payload
slam case 3          the guard still bites: "ReelSpin.slam: reel 1 has only 3 rows left to travel …"
hold boundaries      released at 591.2 ms → a tap, autoplay false, 1 post · hold seen at 608.5 ms, the release adds no post
debt 44, measured    UNKNOWN's returned bet → debit (250 ms), tint ffffff · a win's Stage A → credit (500 ms), tint ffd966
```

---

## 4 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **11** | The platform proxy has no upstream timeout, on either route. | `UPSTREAM_TIMEOUT_MS` = 5,000 on both; 504 with the round released (test H). |
| **20** | A failed spin runs the full 3.4 s profile before the reels come back. | Reversed: the reels keep spinning and stop where recovery says, landing late or snapping back (A, C). |
| **23** | `ERROR` is terminal; the only way out is to leave the game. | `ERROR` → `RECOVER` → `RECOVERING`, which retries until it answers (F). |
| **43** | If the ask itself fails, step 22's prediction stays on screen. | On a live screen recovery's own balance replaces it, and recovery retries until it gets one. The remaining corner (a leave during an outage) is debt 53. |
| **44** | Money coming back after a failed spin rolls up with the gold glow. | Decided and built: a prediction withdrawn upward plays the neutral change (argued in `decisions.md`; measured in J). |
| **46** | Chromium silently re-sends a POST whose reply was dropped. | Every lost-reply test drops every attempt and states the count; the watchdog aborts the abandoned fetch; the platform fences `UNKNOWN`, so a re-send is prevented or refused. |

**Changed by this step:**

| # | item |
|---|---|
| **48** | `SpinSource` now has **five** methods in code (`roundState` added), and `requestSpin`/`roundState` take an optional abandon signal, where §7.1 shows three methods. The maintenance edit of §7.1 still needs doing. |
| **49** | **Both halves of §13 row 23 are now built**: the balance half at step 22, and the round half here (the timeout, `ERROR`/`RECOVERING`, the round query and its retry, the late replay, the snap-back, and the fence). Row 23's text still lists the balance rule, and the maintenance edit still needs doing. |

**Carried forward, unchanged:** 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 21,
24, 25, 28, 29, 30, 31, 33 (its open half), 34, 35, 36, 39, 40, 41, 42, 45, 47, 50, 51. Their text
is as in steps 20, 21 and 22's §4.

**Added by this step:**

| # | item |
|---|---|
| **52** | **A RECOVERED `SETTLED` ROUND ENDS ON `result.balance`, NOT THE RECOVERY'S CURRENT `balance`.** The two are equal in part 1: one wallet, and no spin can happen while `RECOVERING` (A1, A1b, C: equal). In part 2 another device could move the wallet in between, and §7.6's "show that balance" means the current one. Writing it immediately would show the win before the reels land, so it needs a place after the presentation. |
| **53** | **A LEAVE DURING AN OUTAGE LEAVES THE PREDICTION ON THE LOBBY'S BAR.** Teardown asks once; if the platform is unreachable the ask fails and nothing retries it, so the guess stands until the next server number (the next entry's config). Test I laps 5 and 8. Step 26's connection machine is what can own "ask again when the connection is back". |
| **54** | **A PLATFORM RESTART DURING RECOVERY STRANDS IT.** Sessions are in memory, so after a restart `/round` answers 401 for ever. Recovery keeps retrying with the message up, which is honest but endless. This is process death, row 28's subject; the connection machine (step 26) is where "your session ended" becomes a designed answer. |
| **55** | **THE FENCE SET HAS NO LIFETIME.** Every `UNKNOWN` answer adds an id that is never removed. That is fine in memory for a session's life (sessions are never removed either), but step 28's database needs a rule: expire with the session, or after a window longer than any plausible network delay. |
| **56** | **THE FAILURE UI IS ONE LINE IN THE WIN BOX.** There is no blocking or dimmed overlay, no "connection restored" moment, no retry countdown, and the copy is placeholder. "CHECKING YOUR SPIN" also stays through a recovered round's `STOPPING`, until the presentation replaces it. All of it is step 26's reconnect overlay, and none of it is art that exists. |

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

Open `http://localhost:5173/dragon-run`. Stop everything with
`lsof -ti:4000,4100,5173 | xargs kill`.

### 1 · A refused connection
Stop the slot service (`lsof -ti:4100 | xargs kill`) and press SPIN. The balance drops by the bet,
the box says CHECKING YOUR SPIN, and a moment later the reels snap back, the bet returns
(neutrally, with no gold), and the box says YOUR BET WAS NOT TAKEN. Start the slot service again;
the next spin works.

### 2 · A spin that never gets an answer
Start the platform on another port behind something that never answers, or simply pause the slot
service with `kill -STOP $(lsof -ti:4100)` and press SPIN. The reels keep turning. At about 5 s the
platform gives up on the slot service (504, round released), the client fails the spin, recovery
asks, and the reels snap back. Resume it with `kill -CONT $(lsof -ti:4100)`.
`window.spin.round()` during the spin shows the round; `window.spin.recovery()` shows the asks.

### 3 · The 8 seconds, and turbo
Pausing the *platform* is the way to see the client's own timeout:
`kill -STOP $(lsof -ti:4000)`, then press SPIN. The reels turn for 8 s, the message comes up, and
recovery keeps asking (`window.spin.recovery().attempts`), staying in `RECOVERING` while the
platform is frozen. `kill -CONT $(lsof -ti:4000)` and it resolves. Turn turbo on and repeat: still
8 s.

### Things worth trying to break

| try this | what should happen |
|---|---|
| In `GameScreen.#armWatchdog`, change the delay to `timing.spinTimeout * scene.motion().timeScale()` | Turbo times out at 5,680 ms: the symmetry ruling 1 forbids, and test B's number. |
| In the `ERROR` case, restore `await scene.motion().abort()` (bring back step 16's method) | The reels land on the old grid before recovery has answered, and a settled round then "plays out" on top of a grid the player already saw. |
| In `roundQuery.ts`, change `fence` back to `find` | Test A2's first run returns: an `UNKNOWN` round can be charged by a late copy of its own request. |
| Remove `round.abandon.abort()` from the watchdog | A timed-out spin's fetch stays open; closing its socket later makes the browser re-send it (the fence then refuses it with a 409). |
| In `Recovery.ts`, remove `abandon.abort()` from the deadline | Test E's first run: retries queue behind the hung first ask and reach the server late. |
| Remove the `withdrawn` check in `TopBarPixiView` | The bet coming back after YOUR BET WAS NOT TAKEN glows gold like a win. |
| `window.fsm.send('RESULT_FOUND')` typed during `RECOVERING` | Refused: `STOPPING` has no result to land on and says so. The reels do not land on the previous round. |

---

## NOT DONE HERE

No golden test, no seeded 100k hash, no Lambda packaging, no `pnpm deploy` (step 24). No
WebSocket, connection machine, heartbeat, idle timeout or blocking reconnect overlay (steps
25–26). No persistence (step 28). No new rows in `transitions.ts`. No `Graphics` overlay. Debt
items 31, 34, 35, 36, 39, 40, 41, 42, 45, 47, 50, 51 and the open half of 33 are untouched. No
edits to ARCHITECTURE.md (debts 48 and 49 are a maintenance edit of §7.1 and §13 row 23, for a
session of their own), ERRATA-design-brief.md, CLAUDE.md, the math JSON or the asset manifests.

**Step 24 is the next session, and it is the last of phase 1 part 1.**
