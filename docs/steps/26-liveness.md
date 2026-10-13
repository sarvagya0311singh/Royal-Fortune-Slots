# Step 26 — Liveness

**§14 row 26:** *"Heartbeat (15 s / 30 s), idle timeout (5 min, reset only by player input),
connection state machine, blocking reconnect overlay."* Done-when: ***"A looping payline presentation
still expires the session after 5 minutes."***

**Met at the real numbers** (test A). A forced win was left cycling through Stage B with nothing
touched. The session expired 300 s after the last gesture, the close code was **4001**, and the
player read SESSION EXPIRED. The instrument could have failed: pongs flowed every 15 s and the Stage B
line changed every 900 ms through the whole wait. An idle timer reset by either would never have fired,
and the test would have hung at its 400 s limit instead of passing.

**The step raises one conflict for the owner** (§0 · the conflict). §7.2 releases the session on a dead
connection, while §7.3 says the balance survives every disconnect. Both cannot be true while §9.4 keeps
the balance on the session. Owner's ruling 1 accepts the reset. It is built as written, shown to the
player, measured (test G) and recorded as debt 68 for step 29.

**Not built here:**
- no round resume, no finding an in-flight round after a drop, no late presentation (step 27);
- no database or persistence (step 28), no player identity or persistent bankroll (step 29);
- **no silent retries**: the count is a config value and it is 0;
- no server push but the ping, and no new rows in the spin machine's `transitions.ts`;
- no `Graphics` panel or button;
- no edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON, the golden record
  or the asset manifests;
- debts 45, 52, 53, 54, 55, 62, 63, 64 and 65 untouched.

---

## 0 · THE FOUR REPORTS, BEFORE ANY CODE

### (a) Where the balance lives — §9.4 confirmed, with one correction

- **Where:** `InMemoryWalletRepository` (`services/platform/src/storage/InMemoryRepository.ts`), a
  `Map<sessionId, Coins>`.
- **Created:** by `answerSessionOpen`, with `wallets.open(session.id, STARTING_BANKROLL)` at
  50,000,000.
- **Destroyed: never.** Neither `SessionRepository` (`create`, `find`) nor `WalletRepository` (`open`,
  `balance`, `credit`, `debit`) had a way to end anything. A session and its wallet lived until the
  process died.
- **So §9.4's "a new session starts with the default bankroll" is true.** Its "'session ends' and
  'bankroll resets' are the same event" was true only because nothing ever ended. §7.2's "releases the
  session" had no implementation to call. This step adds two methods, `sessions.release(id)` and
  `wallets.close(id)`, both additive, and step 28 inherits them.

### (b) What a socket close did, at step 25

- **Platform:** `CLOSED #n` logged, the `Connection` object dropped, replies still being worked on
  dropped. The session stayed in storage, bound to nothing, for ever.
- **Client:** everything in flight rejected (1006), and every later request was refused at once. A spin
  went `REQUEST_FAILED → ERROR → RECOVERING`, and recovery asked and failed on its 500 / 1,000 / 2,000 …
  backoff indefinitely, at CHECKING YOUR SPIN, until a reload. That is debt 66, and step 25's test D(ii)
  is its record:

```
2,696 IDLE>SPINNING · 2,763 SPINNING>REQUEST_FAILED>ERROR · 2,764 ERROR>RECOVER>RECOVERING
recovery #1 at 0 → failed · #2 at 502 → failed · #3 at 1,504 → failed · #4 at 3,505 → failed … (state RECOVERING)
```

### (c) Overlay art — there is none

- **Both manifests swept (shell: 33 ids; Dragon Run: 24).** No panel, no dialog, no blank button. The
  only id containing "overlay" is still `overlay.winFrame`, the 178 × 180 win-cell frame.
- **`lobby.playButton` (140 × 48) is a button, but "PLAY" is baked into it** (`tools/assetgen/ui.py:170`,
  `label="PLAY"`).
- **Fixed-size boxes that take live text:**
  - `bar.winBox` (320 × 50, "one line of text only");
  - `bar.betValue` (140 × 46);
  - `topbar.balancePill` (250 × 52).

### (d) The spin machine's shape, for ruling 2

- **The table:** `transitions.ts`, 7 states, 11 events, 13 rows, two of them self-transitions
  (`STOP_PRESSED`).
- **The mechanism:** `SpinFsm.send`, which provides:
  - run-to-completion (a queue drained by the outermost send, `DRAIN_LIMIT` 32, leftovers discarded on
    a throw);
  - ignore-and-log on `fsm`;
  - a 10-entry history;
  - `assertIsRow` before every notification (throws in DEV, logs in production);
  - `onIgnored` for the overlay, and `dispose` for teardown.
- **The 7 × 11 matrix:** 77 attempts, 13 accepted, 64 ignored.

### The conflict — raised for the owner, not resolved quietly

> §7.2: two misses "and the server declares the connection dead, closes it and **releases the
> session**." §7.3: "The player's state — balance, round records — is not part of it. It lives on the
> server and **survives every disconnect**."

With §9.4's wallet on the session, releasing the session *is* resetting the balance. Both sentences
cannot hold until something other than the session owns the wallet, which is step 29's persistent
bankroll. **It is not in `ERRATA-design-brief.md`.**

**Test F measured how far the conflict reaches.** A round that settles while its reply is in the drop
is paid into a wallet the release then closes. The player loses the win, and the client cannot even
say how much it was. §7.3's "a dropped connection cannot cost a player a win" is false under ruling 1
for that case (debt 71). The owner may want that case, at least, to change the ruling, for example by
keeping a released session's wallet readable for step 27's resume to settle into. Nothing was built
toward it. Owner's ruling 1: accept the reset, build row 26
as written, leave §9.4 alone, and show the reset to the player. ARCHITECTURE.md was not edited.

---

## 1 · THE FIVE RULINGS, AND HOW EACH WAS MET

**1 · The wallet stays on the connection session; the reset is accepted and shown.**
- RECONNECT opens a new session at the starting bankroll.
- The overlay then stays up, blocking, with `NEW SESSION · LAST SEEN 50,920,000 · NOW 50,000,000`
  (both are server numbers, the last one this page heard and the new session's) until the player taps on.
- Test G measured it. New debt 68 (step 29).

**2 · Two machines; generalised, with the evidence** (§2 below). The mechanism moved to
`core/fsm/Machine.ts`, and the tables stayed separate. `SpinFsm` kept its API: the 7 × 11 still reads
13 / 64. The connection machine has every property the spin machine earned:
- illegal events ignored and logged;
- a private `#state`;
- run-to-completion;
- the triple assertion (zero fires in every test).

**3 · The scrim is built; the panel and button are not drawn.**
- A DOM scrim swallows every pointer event.
- Two `bar.winBox` boxes carry the copy, and the lower one is the button.
- **What is missing, plainly:** a panel, a RECONNECT button, an icon, any "connecting" animation. New
  debt 67 for the art pass.

**4 · The idle timer is reset by the gesture, not the event.**
- Only the client's `{t:"input"}` resets the server's timer.
- It is sent from the connection machine's `INPUT` self-transition, which the input layer drives on a
  tap (STOP included), a hold, a bet press, entering a slot, or tapping on past the notice.
- Autoplay's `SPIN_PRESSED` never passes through it.
- Test B: an unattended autoplay run spun five times on its own (frames #7–#11) while the countdown ran 19 → 1 s, then expired with
  4001.
- **Flagged for the owner as a feel decision.**

**5 · §10.3's third input, and debt 31 closed.**
- `enablementFor` ANDs both columns with `conn === 'READY'`.
- `spin` is derived from §10.4's tap row instead of a fourth hand-written list.
- The values are identical in all seven states × `wantsStop` (test E).

---

## 2 · RULING 2 — THE TWO MACHINES SIDE BY SIDE, THEN THE CHOICE, THEN THE REASON

| | spin machine (§10.1) | connection machine (§10, `core/net/`) |
|---|---|---|
| question | what is the round doing? | can we talk to the server? |
| states | 7 — IDLE, SPINNING, STOPPING, EVALUATING, PRESENTING, ERROR, RECOVERING | 4 — CONNECTING, READY, LOST, EXPIRED |
| events | 11 | 6 — SESSION_OPENED, CLOSED, EXPIRED, INPUT, RECONNECT, RETRY |
| rows | 13 | 8 |
| self-transitions | `STOP_PRESSED` in SPINNING and STOPPING ("legal, changes no state") | `INPUT` in READY: the same device, for the same reason (a press that must register without a state) |
| initial | IDLE | CONNECTING |
| lifetime | one per game screen, `dispose`d with it | one per page |
| who sends | the input layer, the screen's entry work, autoplay, the presentation clock | the socket's close, the session callbacks, the overlay, the input layer |
| **run-to-completion needed?** | **yes**: debt 32 was autoplay's `SPIN_PRESSED` nested in a notification (two paid rounds per chained spin) | **yes**: its listeners send. Entering LOST sends `RETRY` (when retries > 0); a session callback sends `SESSION_OPENED`, which remounts a screen, which reports `INPUT`. That is the same nesting, waiting to happen |
| **history needed?** | yes: §10.6's overlay, every test | yes: the `conn` log, tests D, E, F, G, I |
| **triple assertion needed?** | yes: it is what would have caught debt 32 | yes, for the same reason: a listener told a non-row is the signature of a nested send |
| ignored events logged | yes, §10.2 | yes, and §7.6(a) depends on it: "the state machine ignores the event" is how a press with the overlay up is refused |
| `onIgnored`, `dispose` | the overlay; teardown | unused / never |

**The choice: one mechanism, two tables.** `core/fsm/Machine.ts` holds the mechanism. It is
`SpinFsm`'s body, moved, with its comments (they still tell the spin machine's stories because that is
where each rule was paid for). Each machine is a `MachineSpec`: table, initial state, tag, section,
owner and log channel.

**The reason.** Every row of the comparison that is about *how a table is run* reads "yes, for the
same reason". Only the rows about *which table* differ. Step 17 was right to wait, because with one
case the parameters of a generic class would have been a guess. With two, they are a measurement:
table, start state, channel, words. A second copy of the drain loop would be a second place for debt
32 to come back, and the next fix of that kind would have to be found twice. Still not XState, and
still no guards, actors or services.

---

## 3 · WHAT WAS BUILT

### New files — one line each

| file | what it is |
|---|---|
| `client/src/core/fsm/Machine.ts` | **§10.2's mechanism, once, for every table.** **Today:** run-to-completion, ignore-and-log, private state, history, the triple assertion, `onIgnored`, `dispose`, parameterised by a `MachineSpec`. **Later:** a third machine is a spec. **Why its own file:** ruling 2. |
| `client/src/core/net/connectionTransitions.ts` | **The connection machine's table.** **Today:** 4 states, 6 events, 8 rows; the derived state, event and row-count lists the matrix counts from. **Later:** step 27 may add a resume row. **Why its own file:** `transitions.ts`'s reason. The table is the specification, and the test counts from it. |
| `client/src/core/net/connection.ts` | **The machine, its wiring, and the gate.** **Today:** builds the machine on `Machine`, maps the socket's close code to `EXPIRED`/`CLOSED`, does each state's entry work (CONNECTING: new connection and new session; LOST: a silent retry if configured; INPUT: tell the server), and hands out a `ConnectionGate`. `alwaysReady()` is the HTTP column's gate. `SILENT_RETRIES = 0`. **Later:** step 27 resumes the round after `SESSION_OPENED`. **Why `core/net/`:** §10's table, and it outlives both screens. |
| `client/src/ui/ConnectionOverlay.ts` | **§7.3's blocking overlay, as far as the art allows.** **Today:** a DOM scrim plus two `bar.winBox` boxes. The copy follows the state, and the after-RECONNECT notice shows the balance before and after. **Later:** the art pass draws the panel and button (debt 67). **Why DOM and site-wide:** a close can happen in the lobby as well as in the game. |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/core/fsm/SpinFsm.ts` | Now `Machine` given §10.1's table (`IDLE`, `fsm`). The public API and the exported `assertIsRow` are unchanged; the header records step 17's question answered. | Two copies of the drain loop. |
| `client/src/core/net/Socket.ts` | `connect()` (a new connection, only on RECONNECT; handlers identity-guarded); answers `{t:"ping"}` with `{t:"pong"}`; `input(kind)`; `onClose(code, reason)`; stats gain `opens` per connection, pings, pongs and `lastClose`; DEV `debugStopPonging`. | No heartbeat answer (the server would kill every connection at 30 s), no way to say "a person is here", no way to tell 4001 from 1006, and no reconnect. |
| `client/src/core/net/SocketSpinSource.ts` | Takes the session as a getter. | After a RECONNECT it would await the page load's session, or wait on a rejection for ever if the page loaded with the platform down. |
| `client/src/core/session.ts` | `reopenSession` and `sessionReopenCount`, counted apart from `openSession`. | A RECONNECT would trip "openSession() called twice" and look like the screen-mount mistake that rule exists to catch. |
| `client/src/core/log.ts` | The `conn` channel (on by default). | The machine's transitions would have nowhere to go. |
| `client/src/core/layout.ts` | `connectionOverlay`: the two boxes' centres on the stage, and the borrowed text inset. | A coordinate outside `layout.ts`. |
| `client/src/router/Router.ts` | `remount()`: tear down and mount the current path, with no history entry. | No clean screen after RECONNECT, and the released session's machine, recovery and round would live on. |
| `client/src/game/GameScreen.ts` | A seventh constructor parameter, the `ConnectionGate`. `enablementFor` gains `conn` (default: the gate's state), and `spin` is derived from the tap row (debt 31). Every gesture (finger, `window.controls.gesture`, bet press) is admitted by `connection.input(kind)` first. Subscribes to the gate (re-apply enablement; stop autoplay when not READY); unsubscribes in teardown. | No third input, so buttons stay lit with the overlay up; presses with the connection down reach the machine; nothing resets the idle timer; autoplay fires one more spin into a dead socket. |
| `client/src/main.ts` | Builds the connection (socket column) or `alwaysReady()` (HTTP). The page's session is a `let` that RECONNECT replaces. On a RECONNECT's session: read the old balance, write the new, show the notice, `router.remount()`. Entering a slot reports `input('enter')`. Builds the overlay. DEV `window.net` gains `conn`, `overlay`, `overlayNodes`, `stopPonging`, `sessionReopens`. | — this is the wiring. |
| `packages/contracts/src/index.ts` | `CLOSE_IDLE_EXPIRED = 4001`, `InputKind`, `SocketControl` (`ping` / `pong` / `input`). | Client and server would each invent the close code and the message shapes. |
| `services/platform/src/config.ts` | `PING_INTERVAL_MS` (15,000), `PING_MISSES_ALLOWED` (2), `IDLE_TIMEOUT_MS` (300,000), with env overrides validated at start. | No config for §7.2's numbers. |
| `services/platform/src/socket.ts` | Per connection: the heartbeat (ping, miss, dead → `terminate()`), the idle timer (armed at bind, reset only by `{t:"input"}`, closes 4001), control-message handling, and the session released on close once no frame is in flight. Timer counts on every OPEN / CLOSED / TIMERS line; `idle N s left` on frame and pong lines. | Row 26. |
| `services/platform/src/storage/Repository.ts`, `InMemoryRepository.ts` | `SessionRepository.release`, `WalletRepository.close` (additive). | "Releases the session" would have nothing to call. |
| `services/platform/src/index.ts` | A boot line with the three numbers as this process has them, shouting when overridden. | A shortened test config could be mistaken for the real one. |

---

## 4 · ACCEPTANCE — raw output

**The harness.**
- **The test stack**, on separate ports: platform :4200 through `tee`; the slot service (`SLOT_DEBUG=1`)
  :4300; a client :5273; the stand-in :4201 and its client :5274 for F and I.
- **Three platform configs:**

```
real   liveness: ping every 15,000 ms · dead after 2 misses (30,000 ms) · idle timeout 300,000 ms
fast   liveness: ping every 2,000 ms · dead after 2 misses (4,000 ms) · idle timeout 20,000 ms  *** OVERRIDDEN BY THE ENVIRONMENT — not the real numbers ***
hour   liveness: ping every 50 ms · dead after 2 misses (100 ms) · idle timeout 120,000 ms  *** OVERRIDDEN … ***
```

- **The clock:** the Browser pane was hidden. The reels and the presentation were stepped by
  `motion.step(16)` on an interval; the server's timers are the server's.

### A · THE DONE-WHEN, AT THE REAL FIVE MINUTES

Real config (`liveness: ping every 15,000 ms · dead after 2 misses (30,000 ms) · idle timeout 300,000 ms`).
- **The setup:** enter the game, force `[25,23,26,19,18]`, tap SPIN once.
- **Then touch nothing.** The win lands, Stage A rolls, Stage B cycles the nine lines, and keeps
  cycling.

```
[platform] socket BOUND #2 · session df70f869 · … · idle 300 s left
[platform] socket INPUT #2 · enter · idle timer reset (was 300 s left) · idle 300 s left
[platform] socket INPUT #2 · tap · idle timer reset (was 300 s left) · idle 300 s left          ← the last gesture
[platform] http   WS slot.spin #7 → 200 · 4 ms · [4b71ddfb] · idle 300 s left
[platform] socket PONG #2 · ping 1 · 1 ms · idle 288 s left (a pong does NOT reset it)
[platform] socket PONG #2 · ping 2 · 3 ms · idle 273 s left (a pong does NOT reset it)
   … one PONG every 15 s, the number falling by 15 each time …
[platform] socket PONG #2 · ping 19 · 2 ms · idle 18 s left (a pong does NOT reset it)
[platform] socket PONG #2 · ping 20 · 1 ms · idle 3 s left (a pong does NOT reset it)
[platform] socket EXPIRED #2 · session expired: no player input for 300 s · closing with 4001
[platform] socket CLOSED #2 · code 4001 (session expired: no player input for 300 s) · session df70f869 · 5 frame(s) answered · 1 live
[platform] socket RELEASED #2 · session df70f869 ended · its wallet closed (§9.4: …)

client:
  expired 300,006 ms after the tap · conn EXPIRED · close {code: 4001, reason: "session expired: no player input for 300 s"}
  overlay {mode: expired, message: "SESSION EXPIRED", action: "TAP TO START A NEW SESSION", blocking: true}
  the spin machine was still in PRESENTING at the moment it expired
```

**The proof it measured something.**

| what kept happening | how often | through the five minutes |
|---|---|---|
| pongs | every 14,928–15,075 ms (at 11,951, 26,959, 42,027, … 297,004 ms after the tap) | **20** |
| Stage B line changes | median 900 ms apart | **198** |

**Which failure each would have produced.** An idle timer reset by pongs would have been re-armed 20
times, and one reset by the presentation 198 times. Either way it never fires. `doneWhen` waits for the
connection to leave READY with a 400,000 ms limit, so the test would have **hung for 400 s and thrown
"timeout waiting for the session to expire"**: a failure, not a pass. The server's own PONG lines rule
it out independently: `idle N s left` falls by 15 on every one.

**Said rather than smoothed over:** the largest gap between two line changes was 49,104 ms, against a
median of 900. That is the harness's interval-driven clock stalling in a long-hidden pane (step 25 met
the same throttling), not the presentation. It changes nothing about the result: 198 changes still
happened, and none of them reached the server.

The same test at the fast config is test B's autoplay row (an unattended session expiring at 20 s with
4001), and test D's setup.

### B · WHAT RESETS THE TIMER AND WHAT DOES NOT — every row driven for real

Fast config (idle 20 s, ping 2 s). The client recorded the ping number around each row; the server's
own line supplies the seconds left. Raw server lines:

```
socket PONG #1 · ping 1 · 2 ms · idle 18 s left (a pong does NOT reset it)
socket INPUT #1 · enter · idle timer reset (was 18 s left) · idle 20 s left
socket PONG #1 · ping 2 · 1 ms · idle 18 s left (a pong does NOT reset it)
socket PONG #1 · ping 3 · 1 ms · idle 16 s left (a pong does NOT reset it)
socket INPUT #1 · bet · idle timer reset (was 16 s left) · idle 20 s left
socket PONG #1 · ping 4 · 1 ms · idle 18 s left (a pong does NOT reset it)
socket INPUT #1 · tap · idle timer reset (was 18 s left) · idle 20 s left
http   WS slot.spin #4 → 200 · 10 ms · [3d8761a9] · idle 20 s left
socket PONG #1 · ping 5 · 1 ms · idle 18 s left (a pong does NOT reset it)
socket PONG #1 · ping 6 · 1 ms · idle 16 s left (a pong does NOT reset it)
socket PONG #1 · ping 7 · 1 ms · idle 14 s left (a pong does NOT reset it)
socket PONG #1 · ping 8 · 1 ms · idle 12 s left (a pong does NOT reset it)
socket PONG #1 · ping 9 · 1 ms · idle 10 s left (a pong does NOT reset it)
socket INPUT #1 · tap · idle timer reset (was 10 s left) · idle 20 s left        ← the spin that STOP then stops
http   WS slot.spin #5 → 200 · 5 ms · [495fba8c] · idle 20 s left
socket PONG #1 · ping 10 · 1 ms · idle 18 s left (a pong does NOT reset it)
socket INPUT #1 · tap · idle timer reset (was 18 s left) · idle 20 s left        ← STOP
socket PONG #1 · ping 11 · 1 ms · idle 18 s left (a pong does NOT reset it)
socket INPUT #1 · hold · idle timer reset (was 17 s left) · idle 20 s left
http   WS slot.spin #6 → 200 · 6 ms · [d6a2afe5] · idle 20 s left
socket PONG #1 · ping 12 · 1 ms · idle 19 s left (a pong does NOT reset it)
socket PONG #1 · ping 13 · 1 ms · idle 17 s left (a pong does NOT reset it)
http   WS slot.spin #7 → 200 · 5 ms · [3c189bfa] · idle 17 s left               ← autoplay
socket PONG #1 · ping 14 · 1 ms · idle 15 s left (a pong does NOT reset it)
http   WS slot.spin #8 → 200 · 5 ms · [037a5771] · idle 13 s left               ← autoplay
socket PONG #1 · ping 15 · 1 ms · idle 13 s left (a pong does NOT reset it)
socket PONG #1 · ping 16 · 1 ms · idle 11 s left (a pong does NOT reset it)
http   WS slot.spin #9 → 200 · 3 ms · [1f518e21] · idle 10 s left               ← autoplay
socket PONG #1 · ping 17 · 1 ms · idle 9 s left (a pong does NOT reset it)
socket PONG #1 · ping 18 · 1 ms · idle 7 s left (a pong does NOT reset it)
http   WS slot.spin #10 → 200 · 5 ms · [fb98d149] · idle 6 s left               ← autoplay
socket PONG #1 · ping 19 · 1 ms · idle 5 s left (a pong does NOT reset it)
socket PONG #1 · ping 20 · 1 ms · idle 3 s left (a pong does NOT reset it)
http   WS slot.spin #11 → 200 · 7 ms · [c1ff0a04] · idle 1 s left               ← autoplay
socket PONG #1 · ping 21 · 2 ms · idle 1 s left (a pong does NOT reset it)
socket EXPIRED #1 · session expired: no player input for 20 s · closing with 4001
```

| row | driven by | seconds left before → after | resets? |
|---|---|---|---|
| pong | nothing touched, pings 2 → 3 | 18 → 16 | **no** |
| animation frames | untouched window 1: 89 sampled reel frames | 18 (ping 5) → 16 (ping 6) | **no** |
| the win rollup (Stage A) | untouched window 1: the same window | 18 → 16 | **no** |
| Stage B line change | untouched windows 2–4: 2, 3 and 2 line changes | 16 → 14 → 12 → 10 | **no** |
| **AUTOPLAY-generated spin** | five autoplay `slot.spin` frames (#7–#11), nothing touched | 19 → 17 → 13 → 10 → 6 → 1, **then EXPIRED, 4001** | **no** |
| tap | `pointerdown`/`pointerup` on the button | 18 → **20** | **yes** |
| hold | 680 ms press | 17 → **20** | **yes** |
| bet press | `window.bet.step(1)` | 16 → **20** | **yes** |
| entering a slot | `router.navigate('/dragon-run')` | 18 → **20** | **yes** |
| STOP | a tap during the spin | 18 → **20** | **yes** |

**The autoplay row is the one that decides whether the rule works.** The hold started autoplay, and
from then on nothing was touched. Autoplay spun on its own (5 spins after the first) while the
server's countdown fell through every spin frame. At 18,613 ms after the hold:

```
conn EXPIRED · close {code: 4001, reason: "session expired: no player input for 20 s"}
autoplay still on: false (stopped by the connection leaving READY)
overlay {mode: expired, message: "SESSION EXPIRED", action: "TAP TO START A NEW SESSION", blocking: true}
```

### C · THE HEARTBEAT KILLS A DEAD PIPE — at the real numbers

`window.net.stopPonging(true)`, then wait:

```
[platform] boot   liveness: ping every 15,000 ms · dead after 2 misses (30,000 ms) · idle timeout 300,000 ms
[platform] socket MISS #1 · ping 1 unanswered (1 of 2)
[platform] socket DEAD #1 · 2 consecutive pings unanswered · 30003 ms after the first unanswered ping · terminating, session 6cfa3838 will be released
[platform] socket CLOSED #1 · code 1006 · session 6cfa3838 · 2 frame(s) answered · 0 live
[platform] socket TIMERS #1 · cleared · was timers armed: 1 heartbeat, 1 idle · now timers armed: 0 heartbeat, 0 idle
[platform] socket RELEASED #1 · session 6cfa3838 ended · its wallet closed (§9.4: a new session starts at the starting bankroll)
client: closed 42,538 ms after it stopped answering (the first ping it ignored came 12.5 s in) · 2 pings unanswered
        conn LOST · close {code: 1006} · overlay "CONNECTION LOST" / "TAP TO START A NEW SESSION"
```

**Dead at 30,003 ms after the first unanswered ping: not 15, not 45.** The fast config gave
4,003 ms (2 × 2 s).

**A healthy socket survives an hour's worth of pings.** An hour at 15 s is 240 pings. With the
`hour` config (ping every 50 ms, idle 120 s):

```
240 pongs in 12,395 ms · conn READY · socket opens 1 (the same connection throughout)
platform: 402 PONG lines by the end · MISS lines 0 · DEAD lines 0
[platform] socket PONG #1 · ping 402 · 0 ms · idle 99 s left (a pong does NOT reset it)
```

### D · §7.6(a) — A PRESS WITH THE OVERLAY UP DOES NOTHING

The pipe was killed by the heartbeat (the server stays up: fast config, pongs stopped), then:
- `window.controls.gesture('tap')`;
- a real `pointerdown`/`pointerup` on the spin button;
- a 680 ms hold;
- `window.bet.step(1)`;
- a hit-test on the stage.

```
                 framesSent  sourceSpins  prediction  balance      connIgnored  fsm   fsmIgnored
before           13          8            null        50,000,000   0            IDLE  0
after            13          8            null        50,000,000   4            IDLE  0
console tap → intent.event null · bet step → false · hit-test under the bottom bar → the scrim ("connection")
conn: [conn] ignored INPUT in LOST   ×4 (tap, tap, hold, bet)
platform: no `round OPEN`, no `wallet debit` after the DEAD line
```

**Zero frames, zero predictions, zero deductions.** The connection machine logged each ignored press.
The spin machine was never asked (its ignored count stayed 0), because the gesture never reached it:
§7.6(a)'s "the state machine ignores the event" is the connection machine's `INPUT` row.

### E · THE CONNECTION MACHINE's OWN MATRIX — every state × every event

Driven on detached machines, each brought to its state through the table:

```
CONNECTING SESSION_OPENED→READY  CLOSED→LOST  INPUT·  EXPIRED·  RECONNECT·  RETRY·
READY      SESSION_OPENED·  CLOSED→LOST  INPUT→READY  EXPIRED→EXPIRED  RECONNECT·  RETRY·
LOST       SESSION_OPENED·  CLOSED·  INPUT·  EXPIRED·  RECONNECT→CONNECTING  RETRY→CONNECTING
EXPIRED    SESSION_OPENED·  CLOSED·  INPUT·  EXPIRED·  RECONNECT→CONNECTING  RETRY·

attempts 24 · accepted 8 · ignored 16 · other 0 · rows in the table (counted) 8 · every state reached
triple-assertion fires 0 · errors 0
```

**The spin machine, after it moved onto `Machine`:**

```
attempts 77 · accepted 13 · ignored 64 · other 0 · transitionCount 13 · every state reached
IDLE--SPIN_PRESSED SPINNING--STOP_PRESSED SPINNING--READY_TO_STOP SPINNING--REQUEST_FAILED STOPPING--STOP_PRESSED
STOPPING--REELS_LANDED EVALUATING--WINS_FOUND EVALUATING--NO_WINS PRESENTING--SPIN_PRESSED PRESENTING--PRESENTATION_DONE
ERROR--RECOVER RECOVERING--RESULT_FOUND RECOVERING--NO_ROUND
```

The same 13 rows as step 25, in both columns of J. `git diff client/src/core/fsm/transitions.ts` is
empty.

**§10.3 and debt 31: the derived `spin` column against §10.3's values**, `enablementFor(state, wantsStop)`
read as `spin (wantsStop false) / spin (wantsStop true) / bet`:

```
IDLE:true/false/true  SPINNING:true/false/false  STOPPING:true/false/false  EVALUATING:false/false/false
PRESENTING:true/false/true  ERROR:false/false/false  RECOVERING:false/false/false
enablementFor('IDLE', false, 2, 'LOST') → {spin: false, bet: false, betMinus: false, betPlus: false}
```

`spin` is live in exactly IDLE, SPINNING, STOPPING and PRESENTING, which is §10.3's list (with the
2026-09-25 STOPPING amendment). It is now read off the tap row instead of being written out a fourth
time.

### F · DEBT 66 CLOSES — a socket closed mid-spin raises the overlay

**Before (step 25, test D(ii), unchanged code then):** the stand-in's `dropReply` let the round settle
and killed the connection instead of delivering the reply. The client sat in `RECOVERING` asking and
failing (`#1 at 0 → failed · #2 at 502 → failed · #3 at 1,504 → failed · #4 at 3,505 → failed …`) at
CHECKING YOUR SPIN until a reload.

**After (step 26, the same stand-in mode, through :5274):**

```
during (4 s after the drop):
  conn LOST · overlay {mode: lost, message: "CONNECTION LOST", action: "TAP TO START A NEW SESSION", blocking: true}
  behind the scrim: spin machine RECOVERING · recovery asks failed,failed,failed,failed · spin button enabled: false
after RECONNECT:
  notice "NEW SESSION · … · NOW 50,000,000" / "TAP TO CONTINUE" (blocking), then tapped on
  conn READY · overlay hidden · spin machine IDLE (a fresh screen) · window.spin.recovery() null · window.spin.round() null
```

**Debt 66 closes:** the player is no longer left at CHECKING YOUR SPIN with nothing to do. Recovery still
asks behind the scrim until RECONNECT tears the screen down (new debt 69, harmless and step 27's).

**AND THIS TEST FOUND THE SHARPEST EDGE OF RULING 1.** The server's log for that round:

```
[platform] wallet [6670c29a] debit 20,000 · 50,000,000 → 49,980,000
[platform] wallet [6670c29a] credit 940,000 · 49,980,000 → 50,920,000
[platform] round  [6670c29a] r_08469b1f-… SETTLED · … · win 940000 · stops [25,23,26,19,18]
```

The round **settled and paid 940,000** in the old session, whose wallet the release then closed. The
client never heard: its reply was what the drop lost. So the notice's "before" was the last balance
this page had seen, 50,000,000, not the 50,920,000 the old session ended on. **The win was lost with the
session.** That is exactly what §7.3 promises cannot happen ("a dropped connection cannot cost a player
a win"). It is ruling 1's reset at its worst, recorded as **new debt 71** and added to the conflict
raised for the owner. The copy was corrected in the same test: the notice now says `LAST SEEN`, not
`WAS`, because "was" claimed a fact the client does not have.

### G · THE RESET, MEASURED AND SHOWN TO THE PLAYER

A forced win took the session to 50,920,000. The platform was then stopped and RECONNECT pressed:
first against a dead platform (CONNECTING → CLOSED → LOST, overlay back), then after a restart.

```
balance before the drop            50,920,000
balance after RECONNECT            50,000,000   (the new session's, from the server)
what the player reads              "NEW SESSION · BALANCE WAS 50,920,000 · NOW 50,000,000"   /   "TAP TO CONTINUE"   (blocking: true)
                                   (the copy at the time; test F then changed WAS to LAST SEEN — see F)
conn history                       READY>CLOSED>LOST · LOST>RECONNECT>CONNECTING · CONNECTING>CLOSED>LOST · LOST>RECONNECT>CONNECTING · CONNECTING>SESSION_OPENED>READY
socket opens 4 · session opens 1 · reopens 3 · new session id 57e75cae… · the game remounted at IDLE
```

**This is the accepted consequence of ruling 1, recorded as a measurement.** The player is told, in
the copy, with both numbers. The balance does not change unexplained.

### H · THE CONFIG WORKS BOTH WAYS

The committed file (`services/platform/src/config.ts`) holds the real numbers:

```ts
export const PING_INTERVAL_MS = msFromEnv('PING_INTERVAL_MS', 15_000);
export const PING_MISSES_ALLOWED = 2;
export const IDLE_TIMEOUT_MS = msFromEnv('IDLE_TIMEOUT_MS', 300_000);
```

- **Shortened:** for the fast tests (B, D, I) with `PING_INTERVAL_MS=2000 IDLE_TIMEOUT_MS=20000`, and
  `PING_INTERVAL_MS=50 IDLE_TIMEOUT_MS=120000` for C's hour.
- **Restored:** by starting without the variables. A and C ran restored.
- **The banner says which** (the three lines at the top of §4). Nothing was edited back, because
  nothing was edited.
- **`SILENT_RETRIES = 0`** (`client/src/core/net/connection.ts`) was never raised.

### I · TEARDOWN — ten laps, with disconnects and reconnects

Through the stand-in client (:5274), real config:
- each lap enters the game and spins a forced loss;
- laps **3, 6 and 9** lose the connection (`/__kill`), press RECONNECT and tap past the notice;
- lap **10** loses it and **leaves the game with the overlay up**.

```
every lap, in game    ticker 4 shared 7/7 fsmL 2 ptr 4 live 1 connL 3 overlayNodes 5
every lap, after exit handles null true · canvas 0 · live 0 · connL 2 · overlayNodes 5
                       (laps 3, 6, 9 also: dropped + RECONNECTed, socket opens 2 → 3 → 4)
everyLapIdentical: true · socket opens 5 · reopens 4 · sessionOpens 1

lap 10, left with the overlay up, 2.5 s later:
  overlay lost · handles null · canvases 0 · transitions on the held machine after leaving 0 ·
  frames sent after leaving 0 · connL 2 · overlayNodes 5 · live 0
```

- **`connL`** is the connection machine's subscribers: 2 for the page (the wiring and the overlay), 3
  with a game screen mounted. It is back to 2 on every exit, including the remounts RECONNECT causes.
- **`overlayNodes`** is constant: the overlay is built once and only its text changes.
- **The server's timers**, on every OPEN and TIMERS line through the laps, never climb. Each reconnect
  arms one heartbeat and clears it again, back to the other tab's `1 heartbeat, 1 idle`:

```
[platform] socket OPEN #9 · origin (none — not a browser) · 2 live · … · timers armed: 2 heartbeat, 1 idle
[platform] socket TIMERS #9 · cleared · was timers armed: 2 heartbeat, 2 idle · now timers armed: 1 heartbeat, 1 idle
[platform] socket RELEASED #9 · session a0f64961 ended · its wallet closed …
[platform] socket OPEN #10 · … · timers armed: 2 heartbeat, 1 idle
[platform] socket TIMERS #10 · cleared · was timers armed: 2 heartbeat, 2 idle · now timers armed: 1 heartbeat, 1 idle
```

One `console.error` in the run: `[lobby] could not fetch the catalog … socket … is closed`, from lap 10.
The lobby mounted while the connection was down and asked; that is correct, and the remount after
RECONNECT asked again and rendered.

### J · STILL TRUE

**Both transports, the step-25 harness unchanged**, through the stand-in client (:5274), real config:

| test | HTTP | SOCKET |
|---|---|---|
| 100 autospins: presses / on the wire / settled | 100 / 100 / 100 | 100 / 100 / 100 |
| start → end (server) · client − server | 49,900,000 → 59,320,000 · **0** | 49,900,000 → 59,660,000 · **0** |
| prediction after · pill · asks · round queries · predictions = `balanceAfterBet` | null · "59,320,000" · +0 · +0 · 100/100 | null · "59,660,000" · +0 · +0 · 100/100 |
| step 19's test A (Stage B line 1 frames) | (222,235)(590,607)(958,421) | identical |
| step 21 A / B / E | 15.17 / 169.951 · the ten B values (crossover at 100,000,000,000 → 19.08) · the six E rows | identical |
| STOP's three slam cases | `1000 ×5` · spread 0 · guard FIRED | identical |
| the hold boundaries | release at 560 ms → a tap · hold 680 ms → autoplay, face `auto`, 1 spin | identical |
| the 7 × 11 matrix | 13 / 64 | 13 / 64 |
| errors · triple-assertion fires | 0 · 0 | 0 · 0 |

(Settled rounds are counted from `platform.log`, where autospins are the only unforced spins: 100 after
HTTP and 200 after the socket.) The socket column's 100 autospins ran **unattended under the real
five-minute idle timer**: the hold that started them reset it once, and the run finished in about
2½ minutes, inside it.

**What liveness means over HTTP: nothing.** The HTTP column mounts `alwaysReady()`, a gate that is
always READY, whose `input` goes nowhere. There is no heartbeat and no idle timeout. A session lives
until the platform restarts, as it did through part 1. A failed request is §7.6(b)'s business,
unchanged. `window.net.overlay()` is `null`: nothing can raise it.

```
pnpm -r build                 exit 0
pnpm lint                     exit 0
pnpm test                     # tests 58 # pass 58 # fail 0   (math-engine)
                              # tests 3  # pass 3  # fail 0   (the golden)
pnpm math:validate            31 rules checked, all pass.
the golden hash               UNCHANGED — spin 1f1cf5f8e38f… · maths 55084ce5ba35…, both equal golden.json
verify.py                     PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/             empty
git diff transitions.ts, math-engine, ARCHITECTURE.md, ERRATA, CLAUDE.md   empty
the chunk split               entry index-Do8OW4df.js 55,268 bytes (19,370 gzip) · 25 chunks
                              no "pixi" "holdFill" "rfs-debug-fsm" "evaluateSpin" "TOTAL BET"; no log string
                              ("ignored INPUT", "socket opening")
regions                       lobby "all 7 regions agree with their art" · game "all 21 regions agree with their art"
```

**The entry grew 5,129 bytes (50,139 → 55,268).** The connection machine, the overlay and its copy
ship, because a production player needs all three. The `fsm` and `conn` tags in it are the triple
assertion's production error message (`log.error` prints in every build), not a log channel.

---

## 5 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **31** | `enablementFor`'s `spin` column was a second hand-written list of where a tap means something. | Derived from §10.4's tap row. Every value is identical (seven states × `wantsStop`), and the third input lives in the same function. |
| **66** | A closed socket left recovery asking at CHECKING YOUR SPIN until a reload. | Any close raises the blocking overlay with RECONNECT. RECONNECT gives a new connection, a new session and a clean screen, whose teardown cancels the stuck recovery (test F). |

**Changed, kept open:**

| # | item |
|---|---|
| **56** | The failure UI. A blocking overlay now exists for a *closed connection*, but on win-box art with placeholder copy, and §7.6(b)'s in-flight failure still says CHECKING YOUR SPIN in the win box. The overlay's art is new debt 67; the rest of 56 stands. |
| **53** | Unchanged in substance (not touched): a leave during an outage still leaves a prediction. Over the socket an outage now raises the overlay and RECONNECT's session writes the balance, so the corner is narrower. |

**Carried forward, unchanged:** 1, 2, 3, 4, 5, 7, 8, 9, 12, 14, 15, 16, 18, 19, 21, 24, 25, 28, 29,
30, 33 (open half), 34, 35, 36, 39, 40, 41, 42, 45, 47, 48, 49, 50, 52, 54, 55, 57, 58, 59, 60, 61,
62, 63, 64, 65.

**Added by this step:**

| # | item | who owns it |
|---|---|---|
| **67** | **The overlay has no art.** Two `bar.winBox` boxes stand in for a panel and a RECONNECT button; the button is a box whose copy says "TAP TO START A NEW SESSION". No icon, no "connecting" animation. The scrim is fine as it is (a colour, not art). | **an art pass** (a panel and a button in the shell atlas; `ConnectionOverlay.ts` swaps two ids) |
| **68** | **RECONNECT RESETS THE BALANCE TO THE STARTING BANKROLL.** Ruling 1, accepted and shown (test G: 50,920,000 → 50,000,000, with the copy). It is the §7.2 / §7.3 conflict, unresolvable while §9.4 keeps the wallet on the session. | **step 29** (a persistent bankroll: the wallet belongs to the player, not the connection) |
| **69** | **Recovery still asks, and fails, behind the overlay until RECONNECT tears the screen down.** Harmless (each ask is refused at once, on a backoff capped at 8 s), but it is work for a connection that does not exist. Step 27 is where "after a drop, ask about the round on the new connection" belongs. | **step 27** |
| **70** | **The idle timer's rule for autoplay is a feel decision** (ruling 4): an unattended autoplay run expires at five minutes. Reversible in one call. | **the owner's ruling** (flagged) |
| **71** | **A WIN SETTLED DURING THE DROP IS LOST WITH THE RELEASED SESSION** (test F: 940,000 paid into a wallet that was then closed; the client showed `LAST SEEN 50,000,000`). §7.3's "a dropped connection cannot cost a player a win" is false for this case under ruling 1. | **the owner's ruling** (raised with the §7.2/§7.3 conflict), then **step 27** (resume) or **step 29** (persistent bankroll) |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm -r build && PING_INTERVAL_MS=2000 IDLE_TIMEOUT_MS=20000 LOG=boot,round,socket pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm dev
```

Open `http://localhost:5173/`. That platform line is the **shortened** config: the banner says
*OVERRIDDEN BY THE ENVIRONMENT*. Drop the two variables for the real numbers. Stop everything by LISTEN
socket:

```bash
lsof -ti tcp:4000,4100,5173 -sTCP:LISTEN | xargs kill
```

### 1 · Watch the heartbeat and the idle timer
With `LOG=socket`, the platform prints a `PONG` every 2 s with `idle N s left`, and the number falls.
Tap SPIN: `INPUT … idle timer reset`. Leave it 20 s: `EXPIRED … closing with 4001`, and the page shows
SESSION EXPIRED.

### 2 · Lose the connection
Stop the platform by its LISTEN socket. The page shows CONNECTION LOST at once, with the spin button
dark under the scrim. Press the box: CONNECTING, then back to LOST (nothing is listening). Start the
platform and press again: `NEW SESSION · BALANCE WAS … · NOW 50,000,000`.

### 3 · Prove the rule about autoplay
Hold SPIN for autoplay and touch nothing. At 20 s (5 min at the real numbers) the session expires
mid-autoplay, and autoplay stops.

### Things worth trying to break

| try this | what should happen |
|---|---|
| In `services/platform/src/socket.ts`, call `this.#armIdle()` in the `pong` branch | The idle timer never fires: test A hangs at its limit, and a looping win keeps a session alive for ever. That is exactly what §7.2's rule forbids. |
| In `Autoplay.ts`, route autoplay's `SPIN_PRESSED` through `connection.input('tap')` | Unattended autoplay keeps the session alive for ever (ruling 4's failure "in a different coat"). |
| `window.net.stopPonging(true)` | 30 s after the first unanswered ping (4 s fast): DEAD, CONNECTION LOST, and RELEASED on the server. |
| In `connectionTransitions.ts`, add `INPUT: 'LOST'` to LOST | Presses with the overlay up are accepted. The triple assertion is fine, since it is a row, but D's counters move: a prediction and a refused frame. The table is the rule. |
| Raise `SILENT_RETRIES` to 2 and stop the platform | Two RETRYs (CONNECTING → LOST twice) before the overlay waits; `[conn] silent retry 1 of 2`. Set it back to 0. |
| In `main.ts`'s `sessionOpened`, delete `overlay?.showNewSession(…)` | RECONNECT silently changes the balance to 50,000,000: the one thing ruling 1 forbids. |
| In `GameScreen.ts`'s `enablementFor`, drop `&& ready` | The spin button stays lit under the scrim. The scrim still blocks a finger, but `window.controls.enablementFor('IDLE', false, 2, 'LOST').spin` reads `true`, and §10.3's third input is gone. |
| `PING_INTERVAL_MS=0 pnpm platform` | Refused at start: "PING_INTERVAL_MS=0 is not a whole positive number of milliseconds." |

---

## NOT DONE HERE

- **No step 27:** no round resume on reconnect, no finding an in-flight round by its `clientRoundId`
  after a drop, no late presentation, no "fresh idle screen with the balance already correct".
  RECONNECT gives a fresh session and a clean screen; what was in flight is step 27's.
- **No step 28** (database, persistence, process death). **No step 29** (identity, persistent bankroll:
  ruling 1 accepts the reset). **No step 30, no phase 2.**
- No silent retries (the number is 0). No push but the ping. No new rows in `transitions.ts`. No
  `Graphics` panel or button.
- No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON, the golden record or
  the asset manifests. Debts 45, 52, 53, 54, 55, 62, 63, 64 and 65 were not touched.

**Step 27 is a separate session, and begins only when the owner says so.**
