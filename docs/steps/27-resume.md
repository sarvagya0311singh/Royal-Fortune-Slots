# Step 27 — Resume (connection-level)

**§14 row 27:** *"Round resume on reconnect, the step-23 recovery path carried onto the socket, fresh
slot idle screen with the balance already correct."* Done-when: ***"A socket dropped mid-spin on a live
server resumes correctly: the round is found by its `clientRoundId`, the presentation plays out late,
and the balance shown is the server's — not one the client computed."***

**The owner's re-scope, taken before the step: the balance clause moves to step 29.** Step 26 measured
that it cannot fail here: a session release closes its wallet, so a win settled during the drop is gone,
and the balance the new session reports is the fresh bankroll (debt 71: 940,000 lost, measured). Step 29's
persistent bankroll is where "the balance shown is the server's" can be wrong, so that is where it
gets tested. **Step 27 owns the round half: found, and played out late.**

**Met at the re-scoped done-when, on a live server with a dropped socket** (test A):
- **Found by its `clientRoundId`:** the query on the new connection, and the platform's answer
  `found in ANOTHER session … by its clientRoundId`.
- **Played out late:** the reels landed on that round's offsets `[25,23,26,19,18]`, then Stage A, then
  Stage B.
- **The money:** the win box counted the round's `totalWin` (940,000), and the bar held the server's
  current 50,000,000 with no rollup and no glow. The notice before it said the previous session had
  ended and the win is not in the balance.

**The instrument can fail** (test B). With the payload's balances let through, the bar rose to
50,920,000 while the server's wallet held 50,000,000.

**Row 27's balance clause is NOT met here, and not claimed.** The balance still resets on reconnect.
That is step 26's accepted ruling 1, re-stated, not hidden: debts 68 and 71 stay open for step 29.
**ARCHITECTURE.md was not edited.** §14 row 27 is the third item owed to the maintenance session (§5).

**Not built here:**
- no database or `Repository` implementation beyond the in-memory one, no process-death handling, no
  killing the platform in any test (step 28);
- no player identity, persistent bankroll or real bet ladder (step 29);
- no step 30, no phase 2;
- no silent reconnect retries (`SILENT_RETRIES` is still 0);
- no half-played presentation restored;
- no wallet inheritance across sessions;
- no new rows in either machine's table;
- no `Graphics` panel or button (debt 67 still waits for art);
- no edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON, the golden record or
  the asset manifests;
- debts 45, 52, 53, 54, 55, 62, 63, 64, 65, 67 and 70 untouched.

---

## 0 · THE FOUR REPORTS, BEFORE ANY CODE

All four were measured on unchanged code (commit `586cacd`), with the platform live. A scratch
**stand-in** sat between the browser and the platform: a WebSocket proxy that can swallow a chosen
reply and kill the connection, swallow a frame before it is forwarded, or kill on demand. The platform
was never stopped.

### (a) Can a round be found from a different session? **No. And the answer it gave was false.**

- **How records were keyed:** `InMemoryRoundRepository` keyed every round on
  `sessionId\0clientRoundId`, and every `RoundRepository` method took both. The step-23 fence used
  the same key.
- **How the query was scoped:** `queryRound` (HTTP `GET /round` and the socket's `round` frame, one
  decider) answered **401** for a missing or unknown session. A released session is unknown, so its
  id answers 401 for good, which is debt 54's shape reached by a release instead of a restart.
  Otherwise it called `rounds.fence(session.id, id)`.
- **Measured.** Round `[4988e881]` settled in session `f42ab008`, and its reply was swallowed:

```
[platform] wallet [4988e881] debit 20,000 · 50,000,000 → 49,980,000
[platform] wallet [4988e881] credit 940,000 · 49,980,000 → 50,920,000
[platform] round  [4988e881] r_6bb5d71a-… SETTLED · … · win 940000 · stops [25,23,26,19,18]
[platform] socket RELEASED #2 · session f42ab008 ended · its wallet closed
```

Asked from the RECONNECT's session `be1e3667`:

```
{ state: "UNKNOWN", clientRoundId: "4988e881-f176-488e-b236-00a92388c0ab", balance: 50,000,000 }
```

**This is the step's first problem, stated plainly.** §7.6's `UNKNOWN` means "it never reached the
server". Here it was false, and the query also **fenced** the id. Moving recovery's question onto the
new connection (debt 69) without widening the query would have made the screen snap the reels back
and say **YOUR BET WAS NOT TAKEN** about a round that was taken and paid. Fixing 69 alone would have
made things worse.

### (b) What recovery did after a drop (debt 69), reproduced

A forced win, its reply swallowed by the stand-in:

```
3 IDLE>SPIN_PRESSED>SPINNING · 22 SPINNING>REQUEST_FAILED>ERROR · 22 ERROR>RECOVER>RECOVERING
recovery #1 at 0      → failed · "WS round #4 could not be sent — the site's socket … is closed (code 1006)"
recovery #2 at 502    → failed · (the same)
recovery #3 at 1,510  → failed
recovery #4 at 3,511  → failed
recovery #5 at 7,514  → failed
(#6 by 17,298 ms, when RECONNECT was pressed)
stand-in: no `round` frame on any connection — 0 of the 6 asks reached the platform
after RECONNECT: fsm IDLE (a remounted screen) · spin.round() null · recovery null
                 notice "NEW SESSION · LAST SEEN 50,000,000 · NOW 50,000,000"
```

The round and its 940,000 were forgotten by the client at the remount. The server still held the
record, unreachable (see (a)).

### (c) What the client still knew after a drop

| what | where it lived | survived the overlay? | survived RECONNECT? |
|---|---|---|---|
| the `clientRoundId` | `GameScreen.#round` (`RoundInFlight`), and recovery's closure | yes | **no**: the remount's teardown nulled `#round` and cancelled recovery |
| the game | the URL; `GameScreen.#gameId`; `SocketSpinSource.#gameId` | yes | the URL yes (the remount mounts the same path) |
| the bet level and coins | `#round.level` / `.coins`; the stepper's level | yes | **no**: a new screen starts at `defaultLevel` (step 22: no persistence) |
| the prediction | `TopBarModel.#prediction` (page-level) | yes | dropped when `main.ts` writes the new session's balance |
| the spin machine's state | `#fsm`, which **keeps running behind the scrim** | yes | **no**: disposed; the new machine starts at IDLE |
| the result, if it had arrived | `#lastResult` | yes | no, but teardown read it first (see (d)) |
| the reels | the scene's motion, still spinning | yes | no |
| the server's round record | stored under the old session | — | yes (never deleted, debt 55), but unreachable (see (a)) |

Everything the resume needs lived in the game screen. It survived the overlay, because the screen
stays mounted behind the scrim, and died at the remount.

### (d) What Stage A did with the balance, and which lines would use a closed wallet's numbers

Step 20's ruling: snap to `balanceAfterBet`, then roll to `balance`, both from the payload. For a
round found in another session both numbers belong to a wallet that no longer exists. The lines:

1. `GameScreen` `EVALUATING`: `this.#onServerBalance(result.balanceAfterBet)`.
2. `GameScreen` `EVALUATING`, loss branch: `this.#onServerBalance(result.balance)`.
3. `GameScreen` `PRESENTING` → `#present(wins, { balanceAfterBet, balance })` →
   `WinPresentation.present` → `hooks.commitBalance(balances.balance)`: the pill's credit rollup and
   its glow.
4. **`GameScreen.teardown`: `if (known !== null) this.#onServerBalance(known.balance)`. This one
   was already misfiring.** I dropped the connection mid-`STOPPING` (result in hand) and pressed
   RECONNECT:

```
money  server balance 50,000,000 (model had 50,000,000, prediction 49,980,000 dropped)   ← main.ts, the new session
scene  leaving dragon-run in STOPPING · round [90feb6a7] still in flight
money  server balance 50,920,000 (model had 50,000,000)                                    ← teardown: a CLOSED wallet's
money  pill rollup → 50,920,000 · credit 500 ms
money  server balance 50,000,000 (model had 50,920,000)                                    ← the new screen's config
pill values seen: 50,000,000 → 50,920,000 → 50,000,000
```

For a moment the bar claimed money the server does not hold, and only the new screen's config put it
right. If that config fetch had failed too, the false number would have stayed. Fixed here (§2).

**The honest number was already on the wire:** the `balance` field in `RoundStateSettled` has always
been the asking session's own wallet.

---

## 1 · THE FOUR RULINGS, AND THE OWNER's FOUR ANSWERS

After the reports, four decisions were the owner's to make. All four took the recommended option:

| # | question | the answer |
|---|---|---|
| Q1 | A drop leaves the game screen in RECOVERING. What does RECONNECT do with it? | **Keep it and resume in place.** A screen holding an unresolved round is not remounted; everything else is, as at step 26. |
| Q2 | When does the found round play, relative to the NEW SESSION notice? | **Ask at once, play after the tap.** |
| Q3 | The copy. | **Say the win is not in the balance** (§3 has the strings). |
| Q4 | Who says a found round's balances belong to an ended session? | **The server**, as `RoundStateSettled.sameSession`. |

### Ruling 1 · the `clientRoundId` is the key, and answering it across sessions is not a leak

**What was built.** `RoundRepository.fence(askingSessionId, id)` now looks in three places, in one
atomic step:
1. the asker's own round;
2. otherwise the round of exactly ONE other session;
3. otherwise nowhere, and only then does it fence.

The asker's balance is in every answer, as before.

**The argument.**
- **The id is the client's own.** It is a fresh `crypto.randomUUID()` per press (122 random bits),
  minted by the client, sent only to the platform, and echoed back only to the connection that asked.
  Logs print 8 characters. Nobody else has ever held it, so holding it is what holding an idempotency
  key looks like. Step 14 built it as one.
- **What made "exists but not yours" a leak was guessing**, and a UUID cannot be guessed. A client
  that mints guessable ids exposes only its own rounds.
- **The spend is not widened.** `reserve`, `settle` and `release` keep the (session, id) key, so the
  contract's argument still holds: a replay of another session's id must spin, not be handed that
  session's result.

**Where it is weaker than the textbook, said rather than smoothed over.** A production idempotency
key is scoped to an *account*. There is no account until step 29: the connection session is the only
principal, and scoping to it made the round unreachable exactly when §7.6 needed it. **Step 29 should
re-scope this read to the player** (new debt 73).

**Identification, not inheritance.** The old session's id is never handed over: the client never
learns it, and the query never takes it. Nothing of the old session reaches the asker except the round
record itself: no wallet, no balance credited, no session state. The step doc and the platform's log
line both use those words:

```
[platform] round [88aa2265] query → SETTLED r_258bcd18-… · found in ANOTHER session (74cc29d4) by its clientRoundId
           — identification, not inheritance · the stored result goes back · its balances are that session's
           (afterBet 49,980,000 → 50,920,000), sameSession false · this session's balance 50,000,000
```

**Two consequences, decided and measured:**
- **The fence became the id's, not the pair's.** An `UNKNOWN` answered to a new session must also
  close the id in the session that minted it, which is the only place a late copy of the spin could
  still arrive. The platform cannot know which session that was, because there is no record. So a
  fenced id is refused by `reserve` in every session.
- **An id held by more than one other session is refused 409**, not answered. That only happens when
  a client reuses ids, and picking one would be a guess.

### Ruling 2 · a resumed round plays its reels and its win box; it does not invent a balance

- **Played from the beginning.** The found round goes `RESULT_FOUND → STOPPING`: the reels, which have
  been spinning since the press (behind the scrim through the whole drop), land on its offsets. Then
  `EVALUATING`, then Stage A, then Stage B. Nothing is restored mid-cycle (Q2: it plays only after the
  player taps past the notice).
- **The money.** For `sameSession: false`:
  - `EVALUATING` writes the recovery answer's `balance`, the server's current number, instead of
    `balanceAfterBet`;
  - `PRESENTING` passes **no** balances, which is `WinPresentation.present`'s documented `null` case.
  - So Stage A rolls the win box to `totalWin` and the pill neither rolls nor glows.
- **The copy** (§3) is what keeps that screen honest. **Step 29 removes the special case**: once the
  wallet is the player's, `sameSession` stops mattering and the normal rollup applies.

### Ruling 3 · recovery moves to the new connection — debt 69

`recoverRound` is handed the connection's gate.
- **While the gate is not READY:** it does not ask and arms no retry. It waits, and records the wait
  (`pauses`).
- **When READY returns:** it asks once, at once, through the same `SpinSource.roundState`. Its
  `Socket` is the same object holding a new connection, so "which transport the question goes down"
  changed without a line in `Socket.ts`.
- **An ask in flight at the drop** fails when the socket closes. An epoch counter keeps it from
  scheduling a retry: the wait owns what happens next.

**Not rebuilt:** `ERROR`, `RECOVERING`, `RESULT_FOUND`, `NO_ROUND`, the backoff on a live connection,
each ask's deadline, the abandon signal and the fence are all step 23's.

### Ruling 4 · nothing in flight means a clean idle screen

When no round is unresolved, `holdsUnresolvedRound()` is false and RECONNECT remounts, as at step 26.
No query is sent (test C: 0 `round` frames). The mid-`STOPPING`, mid-Stage A and mid-Stage B rows of
test F are this path too.

---

## 2 · WHAT WAS BUILT

### New files — one, and it is a test instrument

| file | what it is |
|---|---|
| `tools/drop-proxy/index.ts` | **The stand-in this step was tested with, committed so the owner can run it** (`pnpm drop-proxy`). **Today:** a WebSocket proxy on :4201 in front of the platform's socket. Armed by `GET /__mode?m=…`, it drops the connection ONCE at a chosen moment: after the platform settles a spin and before its reply arrives (`dropSpinReply`), before a spin is forwarded (`dropSpinBefore`), or during the resume's own question (`dropRoundReply`). `GET /__kill` drops every connection now. The platform's 4001 is passed through. **Later:** nothing; phase 2's tooling may replace it. **Why it exists:** every row-27 test needs a live platform and a dropped socket, killing the platform is row 28's, and nothing in a browser can lose ONE reply after the server settled. **Why in `tools/`:** a "drop the next reply" switch inside `Socket.ts` would ship test machinery in the transport under test. It borrows `ws` from the platform; nothing new is installed. |

`package.json` gains the `drop-proxy` script and its `//drop-proxy` note.

**No application file is new.** Every change landed in a file that already owned the question:
- the round query and the repository, for the read;
- `Recovery.ts`, for when it may ask;
- `GameScreen.ts`, for what a found round does;
- the overlay, for what the player is told.

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `services/platform/src/storage/Repository.ts` | `fence(askingSessionId, id)` now returns a `RoundFinding` (`own` / `another-session` / `ambiguous` / `nowhere`), and on `nowhere` the fence is the id's. The comments record that the spend keeps the pair. **Changed, not additive**: `fence` had one caller, and "look everywhere, then fence" as two calls would leave a gap for a `reserve`. | Report (a): a round settled in a released session is answered `UNKNOWN`, which is false, and fenced. |
| `services/platform/src/storage/InMemoryRepository.ts` | A `#sessionsById` index (kept by `reserve` and `release`), `#fenced` keyed by the id alone, and the widened `fence`. | No way to find a round by its id across sessions; a fence that does not cover the minting session. |
| `services/platform/src/slot/roundQuery.ts` | Uses the widened `fence`. 409 for an ambiguous id; `sameSession` on SETTLED; a log line naming WHERE the round was found. The header's "why another session's round is UNKNOWN" section is replaced by the argument for finding it (the old reasoning is summarised there, not deleted). | The same as above. |
| `packages/contracts/src/index.ts` | `RoundStateSettled.sameSession: boolean`. The `SpinRequest.clientRoundId` and `RoundStateResponse` comments now say that spending is scoped and the read is not. | The client could not tell a found round's closed-wallet balances from its own (Q4). |
| `client/src/core/net/SocketSpinSource.ts`, `HttpSpinSource.ts` | Each refuses a SETTLED answer without `sameSession`. | A server that forgot the field would make the client roll up to a closed wallet's number. |
| `client/src/game/Recovery.ts` | Optional `gate`: asks only while READY, waits otherwise, asks once on return. `pauses()` records the waits; an epoch orphans an ask from the dead connection. The subscription is removed by `cancel` and by the answer that ends recovery. | Debt 69: asks every 0.5–8 s into a closed socket, each refused at once. |
| `client/src/game/GameScreen.ts` | `holdsUnresolvedRound()`. `RoundInFlight.dropped` (set when the connection leaves READY with the round unresolved) and `recovered.sameSession`. `RECOVERING`'s entry work is now `#startRecovery` (gated, restartable), and `#afterNotice` holds a dropped round's answer until the player taps past its notice. `EVALUATING` / `PRESENTING` withhold a foreign round's balances (`#resultIsForeign`). Teardown withdraws a pending notice and writes no payload balance for a dropped round. An 8th constructor parameter, `ResumeNotice`. Debug: `spin.announcing()`, `spin.resultIsForeign()`, `recovery().pauses`. | No resume; a foreign round's balances rolling the pill up (test B); report (d)'s lie at teardown; a notice left over the lobby after the player leaves. |
| `client/src/ui/ConnectionOverlay.ts` | `OVERLAY_COPY.resume` (three variants), `ResumeFinding`, `ResumeNotice` with `announce` and `withdraw`. `announce` replaces the notice and resolves `true` on the tap, or `false` if the connection drops first. | The player would watch a win count up beside a balance that does not move, with no explanation. |
| `client/src/router/Screen.ts` | One OPTIONAL method, `holdsUnresolvedRound?()`. A question, not a lifecycle; the lobby leaves it out. | `main.ts` could not tell a screen to keep from a screen to remount. |
| `client/src/router/Router.ts` | `screen()`: the mounted screen, read-only. | The question above would have nobody to ask. |
| `client/src/main.ts` | On a RECONNECT's session, remount UNLESS the screen holds an unresolved round. `NO_RESUME_NOTICE` for HTTP, declared above `resolve`: a top-level `await` sits between `router.start()` and the file's bottom, so a `const` declared at the bottom would be uninitialised when `resolve` runs. The overlay is passed to `GameScreen`. | The remount would cancel the very recovery that is the resume. |
| `client/src/core/net/connection.ts`, `connectionTransitions.ts`, `Socket.ts` | **Comments only:** the step-26 headers predicted "step 27 resumes …" / "may add a resume row". It needed nothing from these files and no row. | — |

---

## 3 · THE COPY, ARGUED

| the round | upper box | lower box (the button) |
|---|---|---|
| settled in the ended session, won | `SESSION ENDED · ITS LAST SPIN WON 940,000` | `TAP TO WATCH IT · NOT IN BALANCE 50,000,000` |
| settled there, lost | `SESSION ENDED · ITS LAST SPIN DID NOT WIN` | `TAP TO WATCH IT · BALANCE NOW 50,000,000` |
| never reached the server | `SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT` | `TAP TO CONTINUE · BET NOT TAKEN · BALANCE 50,000,000` |

**Why these words.**
- **The problem.** After the tap, the screen shows something no other screen in the game shows: the
  win box counts 0 → 940,000 while the balance does not move. With no words that looks like a bug, or
  worse, like a credit still to come.
- **What each line does:**
  - **"SESSION ENDED"** names the cause, the one thing the player could not have known.
  - **"ITS LAST SPIN"** ("its", not "your") says whose round it was: the ended session's.
  - **"NOT IN BALANCE 50,000,000"** puts the claim next to the number it is about, the same number the
    pill shows.
- **Every number is the server's:** the round's `totalWin` and the asking session's current balance.
  Nothing is added, subtracted or compared.
- **"TAP TO WATCH IT"** says what the tap does: it plays the round from the start.

**What it does not say:** where the 940,000 went. It was credited to a wallet that then closed (debt
71). Saying "lost" would be true and is step 29's to fix; saying nothing more is the honest minimum the
owner chose.

---

## 4 · ACCEPTANCE — raw output

**The harness.**
- **The stack:** platform :4000 (`LOG=boot,round,socket,http,wallet`, through `tee`), slot service
  `:4100` (`slot:debug`), the scratch stand-in `:4201` in front of the platform, and the client
  `:5173` built with `VITE_PLATFORM_URL=http://localhost:4201` for A–I. For J, a second client at
  `:5173` talked to the platform directly.
- **The platform config** was the real one throughout:
  `liveness: ping every 15,000 ms · dead after 2 misses (30,000 ms) · idle timeout 300,000 ms`.
- **The clock:** the Browser pane was hidden, so the reels and the presentation were stepped by
  `motion.step(16)` on an interval (48 for the autospins). Recovery, the watchdog and the hold timer
  use the browser's own timers.
- **What a press is:** "tap" means `window.controls.gesture('tap')`, which goes through
  `connection.input` exactly as a finger does. "RECONNECT" and "tap past the notice" are real
  `click()`s on the overlay's button element.

### A · THE RE-SCOPED DONE-WHEN — dropped mid-spin, round settled, RECONNECT

The stand-in's `dropSpinReply`. A forced win `[25,23,26,19,18]`, the reply swallowed after the
platform settled it, and the connection killed.

**State sequence** (ms from the tap; `[88aa2265]`):

```
conn   23 READY>INPUT>READY · 58 READY>CLOSED>LOST · 2533 LOST>RECONNECT>CONNECTING · 2551 CONNECTING>SESSION_OPENED>READY · 10612 READY>INPUT>READY
fsm    20 IDLE>SPIN_PRESSED>SPINNING · 57 SPINNING>REQUEST_FAILED>ERROR · 58 ERROR>RECOVER>RECOVERING
       10612 RECOVERING>RESULT_FOUND>STOPPING · 13314 STOPPING>REELS_LANDED>EVALUATING · 13315 EVALUATING>WINS_FOUND>PRESENTING
marks  16 tap SPIN · 2530 press RECONNECT · 10610 tap past the notice
during the drop (2.5 s):  conn LOST · fsm RECOVERING · round.dropped true · recovery asks 0 · pauses [{atMs 0, resumedAtMs null}]
after RECONNECT:          same screen (kept) · recovery asks [#1 at 2,481 → SETTLED] · pauses [{0 → 2,481}] · announcing true
```

**The query and the answer** — the client/server log pair, correlated by `[88aa2265]`:

```
client spin   [88aa2265] press · level 2 · 20,000 predicted off the bar · reels started · request sent
client net    → WS slot.spin #3  [88aa2265]  level 2  FORCED [25,23,26,19,18]
server        [platform] round  [88aa2265] OPEN r_258bcd18-… · dragon-run · level 2 · FORCED [25,23,26,19,18]
server        [platform] wallet [88aa2265] debit 20,000 · 50,000,000 → 49,980,000
server        [platform] wallet [88aa2265] credit 940,000 · 49,980,000 → 50,920,000
server        [platform] round  [88aa2265] r_258bcd18-… SETTLED · bet 20000 · win 940000 · stops [25,23,26,19,18]
server        [platform] http   WS slot.spin #3 → 200 · 23 ms · [88aa2265]
stand-in      #1 ← slot.spin #3 200 SWALLOWED (win 940000, balance 50920000) · DROP · browser terminated (1006)
client net    ✗ WS slot.spin #3  32 ms  [88aa2265]  SOCKET CLOSED with this request in flight (code 1006) → rejected
client conn   READY --CLOSED--> LOST
client spin   [88aa2265] the connection dropped with this round unresolved (SPINNING) — its session will be released
client spin   [88aa2265] FAILED: request failed after 37 ms → REQUEST_FAILED (the reels keep turning)
client spin   [88aa2265] recovery: connection LOST — NOT asking; waiting for it to be READY (after 0 ask(s))
server        [platform] socket CLOSED #1 · session 74cc29d4 … · RELEASED #1 · session 74cc29d4 ended · its wallet closed
client conn   LOST --RECONNECT--> CONNECTING · CONNECTING --SESSION_OPENED--> READY
server        [platform] socket BOUND #2 · session 562a14d9
client spin   [88aa2265] recovery: connection READY again after 2481 ms of waiting — asking once, on the new connection
client conn   RECONNECT: the screen holds an unresolved round — KEPT, not remounted
client net    → WS round #5  [88aa2265]
server        [platform] round  [88aa2265] query → SETTLED r_258bcd18-… · found in ANOTHER session (74cc29d4) by its
              clientRoundId — identification, not inheritance · … its balances are that session's (afterBet 49,980,000 →
              50,920,000), sameSession false · this session's balance 50,000,000
client net    ← 200 WS round #5  2 ms  [88aa2265]  RoundState  SETTLED · bal 50,000,000
client spin   [88aa2265] recovery: SETTLED after 2532 ms · in ANOTHER session (sameSession false) · stops [25,23,26,19,18] · win 940,000
client spin   [88aa2265] found after the drop · notice "won" up · the round plays when the player taps past it
client spin   [88aa2265] tapped past the notice · playing the round from its beginning
client spin   [88aa2265] landing on [25,23,26,19,18] — LATE, from recovery
client spin   [88aa2265] a round from an ENDED session: its balances (afterBet 49,980,000 → 50,920,000) are NOT shown ·
              the bar takes the server's current 50,000,000, no rollup
client money  server balance 50,000,000 (model had 50,000,000)
client present Stage A · total 940,000 · 9 lines · 9 cells lit · rolling 500 ms          ← no "· balance →"
client present Stage A rollup done · holding 400 ms
client present Stage B 1/9 · line 1 · 10 ×3 · win 40,000 … Stage B 9/9 · line 49 · K ×5 · win 300,000 · (cycling)
```

**Against the done-when:**

| clause | measured |
|---|---|
| found by its `clientRoundId` | `→ WS round #5 [88aa2265]` · `query → SETTLED … found in ANOTHER session (74cc29d4) by its clientRoundId` |
| the reels land on THAT round's offsets | payload `reelStops` `[25,23,26,19,18]` = the record's `stops [25,23,26,19,18]` = the reels at rest, `topRow` `25,23,26,19,18`. The grid reads row 0 `K K K K K`, row 1 `10 WILD WILD A Q`, row 2 `PIC3 PIC2 PIC1 9 PIC3`. Landings scheduled 11,308 / 11,808 / 12,308 / 12,808 / 13,308 ms, observed within 12 ms of each. |
| from the beginning: Stage A, then Stage B | win box `CHECKING YOUR SPIN` (landing) → `169,176` → `720,280` → `906,830` → `940,000` (rolling) → holding → cycling line 0, 1, 2 … |
| the win box shows the round's `totalWin` | `940,000` |
| the balance is the server's current number, without a credit rollup | pill values over the whole round: `49,980,000 (prediction)` at the press, `50,000,000` at RECONNECT (the prediction withdrawn: "neutral, no glow"), **then nothing**: no pill value after the tap, no `pill rollup` line, Stage A's line carries no `· balance →`. Model 50,000,000 = the server's. |
| the copy says the previous session ended | `SESSION ENDED · ITS LAST SPIN WON 940,000` / `TAP TO WATCH IT · NOT IN BALANCE 50,000,000` |

**Re-run through the committed `pnpm drop-proxy`**, following §WHAT TO RUN word for word, with the
pill's flash sampled every 30 ms from the tap to Stage B:

```
reels 25,23,26,19,18 · box 940,000 · pill 50,000,000 · GET balance 50,000,000
pill flash over 131 samples: "debit" (the first few) then none — NO "credit" sample at all
```

That `debit` is step 26's neutral 250 ms withdrawal of the press's prediction, started by RECONNECT
(`pill rollup → 50,000,000 · debit 250 ms (a prediction withdrawn upward: neutral, no glow)`) and
still finishing as sampling began. The resume itself started no rollup and no glow.

### B · THE INSTRUMENT CAN FAIL — the payload's balance let through

In `GameScreen` `EVALUATING`, `this.#resultIsForeign = …` was temporarily replaced with
`this.#resultIsForeign = false; // TEST B — BROKEN ON PURPOSE`. A rebuild, then the same scenario:

```
notice        SESSION ENDED · ITS LAST SPIN WON 940,000 / TAP TO WATCH IT · NOT IN BALANCE 50,000,000
money         server balance 49,980,000 (model had 50,000,000) · pill rollup → 49,980,000 · debit 250 ms
money         server balance 50,920,000 (model had 49,980,000) · pill rollup → 50,920,000 · credit 500 ms
present       Stage A · total 940,000 · 9 lines · 9 cells lit · rolling 500 ms · balance → 50,920,000
pill values   49,980,000 (prediction) → 50,000,000 → 49,980,000 → 50,920,000
the bar shows 50,920,000
the server    GET balance (window.spinSource.balance(), this session's wallet) → 50,000,000
```

**The bar claimed 920,000 the server does not hold, with a credit glow, directly under a notice
saying "NOT IN BALANCE 50,000,000".** Reverted with `sed`. `grep -c "TEST B" GameScreen.ts` → 0, and the
line is back to `recovered?.state === 'SETTLED' && recovered.sameSession === false`. **Row 27's balance
clause has no teeth until step 29; this test is what keeps the lie out until then.**

### C · NOTHING IN FLIGHT — a drop in IDLE

```
drop (/__kill) in IDLE · conn LOST · overlay CONNECTION LOST / TAP TO START A NEW SESSION · spin.round() null
RECONNECT → notice "NEW SESSION · LAST SEEN 50,000,000 · NOW 50,000,000" / "TAP TO CONTINUE" → tapped
remounted true · fsm IDLE (a new machine: "909 (screen mounted, IDLE)") · round null · recovery null
round queries sent 0 · `round` frames at the stand-in 0
stand-in: #9 DROP · #10 OPEN · → session.open · → slot.config — and nothing else
```

**Frame count: zero.** The common case is untouched.

### D · DEBT 69 CLOSES — the attempt times, across the drop, the overlay and the reconnect

The same scenario as report (b) (an unforced spin, reply swallowed), left at the overlay for **16 s**:

```
before (report (b), step 26's code):  #1 at 0 · #2 at 502 · #3 at 1,510 · #4 at 3,511 · #5 at 7,514 · #6 by 17,298
                                      every one "could not be sent — the socket is closed" · 0 reached the platform

after (step 27):
  30      connection LOST, overlay up
  16,000  at the overlay:  asks []                     pauses [{atMs 0, resumedAtMs null}]
  16,039  press RECONNECT
  after:                   asks [#1 at 16,029 → SETTLED]  pauses [{atMs 0, resumedAtMs 16,029}]
stand-in round frames:  → round #7 [5d8dbabe] · ← round #7 200 SETTLED       (one, on the new connection)
then: notice "SESSION ENDED · ITS LAST SPIN WON 320,000" · tapped · RESULT_FOUND at 16,070 · REELS_LANDED 18,760 · PRESENTING
```

Recovery's clock starts when it does: 24 ms after the press, which is why the ask's 16,029 sits just
before the press-relative 16,039.

**Six failed asks in 17 s became zero in 16 s, then one, on the connection that exists.**

### E · A ROUND THAT NEVER REACHED THE SERVER — dropped before the frame went

The stand-in's `dropSpinBefore`: the `slot.spin` frame is never forwarded and the connection is killed.
Run from a clean session at 50,000,000:

```
fsm     22 IDLE>SPIN_PRESSED>SPINNING · 26 SPINNING>REQUEST_FAILED>ERROR · 27 ERROR>RECOVER>RECOVERING · 566 RECOVERING>NO_ROUND>IDLE
during  RECOVERING · asks 0 · the pill shows 49,980,000 (the prediction)
stand-in   #12 → slot.spin #12 [cc79b979] · DROP (slot.spin frame never forwarded)
           #13 OPEN · → session.open · → round #14 [cc79b979] · ← round #14 200 UNKNOWN
server     [platform] round [cc79b979] query → UNKNOWN · found in no session · the id is now FENCED in every session:
           a late copy of the spin will be refused 409 · balance 50,000,000
notice     SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT / TAP TO CONTINUE · BET NOT TAKEN · BALANCE 50,000,000
recovery   [#1 at 525 → UNKNOWN] · pauses [{0 → 525}]
reels      before [14,12,0,5,12] · after [14,12,0,5,12]   (snapped back)
balance    50,000,000 before · 50,000,000 after · pill 49,980,000 (prediction) → 50,000,000
win box    YOUR BET WAS NOT TAKEN
```

**The fence is the id's** — a brand-new session, over HTTP, tries the id:

```
POST /slot/dragon-run/spin  clientRoundId cc79b979-…  (session 159cba15)  → HTTP 409
  "round 'cc79b979-…' was declared UNKNOWN by a recovery query and is closed"
[platform] round [cc79b979] REFUSED 409 · a recovery query already answered UNKNOWN for this id (the fence) · nothing rolled, nothing debited
```

**And the ambiguous id**, which the ruling-1 change made possible to ask about:

```
spin "reused-id-0000-test" in 14adbdba → 200 · in 60ea035d → 200
query from c44d3aad (neither) → 409 "… is not this session's, and 2 other sessions used that id"
query from 14adbdba (its own) → 200 SETTLED
sameSession, one fresh UUID round:  asked from its own session → SETTLED sameSession true · result.balance 50,016,000 · balance 50,016,000
                                    asked from another          → SETTLED sameSession false · result.balance 50,016,000 · balance 50,000,000
```

An earlier E run started from a session with a prior win (50,020,000) and is not the table's row: its
"before" mixed debt 68's reset into the round. It was re-run from a clean 50,000,000.

### F · THE DROP DURING EACH PHASE

Each row was forced `[25,23,26,19,18]`, dropped by `/__kill` at the named moment, then RECONNECT
250 ms later and tapped past the notice.

| # | dropped in | what was in flight | what the resume did | what the player saw |
|---|---|---|---|---|
| 1 | **SPINNING** | the request: the reply never arrived | **kept the screen** (RECOVERING). Asked once on the new connection: SETTLED in another session. Notice, tap, landed, Stage A, Stage B (test A) | the reels spinning behind the scrim; `SESSION ENDED · ITS LAST SPIN WON 940,000`; then the whole round from the landing on, the bar at 50,000,000 |
| 2 | **STOPPING** | the landing: the result was **in hand** (win 940,000) | **nothing to ask**: not holding an unresolved round, so remounted. Round queries 0; teardown wrote **no** payload balance (`dropped` true) | the landing behind the scrim, then `NEW SESSION · LAST SEEN 50,000,000 · NOW 50,000,000`, then a clean IDLE. Pill: `49,980,000 (prediction)` → `50,000,000`, never 50,920,000. **The round was never shown** (new debt 72). |
| 3 | **Stage A** (`rolling`) | nothing: the round resolved at EVALUATING (`round` null) | remounted · round queries 0 | Stage A behind the scrim (the bar had reached the payload's 50,920,000: the old session's number, true when it was sent), then `NEW SESSION · LAST SEEN 50,920,000 · NOW 50,000,000`, then a clean IDLE. **Not a half-played presentation:** after the tap, presentation `none`, box `PRESS SPIN TO PLAY` |
| 4 | **Stage B** (`cycling`, line 0) | nothing | remounted · round queries 0 | the same as 3: `LAST SEEN 50,920,000 · NOW 50,000,000`, IDLE, presentation `none`. Stage B is **not** resumed mid-cycle |
| 5 | **IDLE** | nothing | remounted · round queries 0 | `LAST SEEN 50,000,000 · NOW 50,000,000`, IDLE (test C) |

Raw, rows 2–5:

```
STOPPING  atDrop {fsm STOPPING, round e4775f4e, resultInHand 940000, pill 49,980,000} · lostAt {fsm STOPPING, dropped true}
          kept false · fsmAfter IDLE · roundQueries 0 · roundFrames 0 · pill [25 49,980,000 (prediction), 328 50,000,000] · model 50,000,000
rolling   atDrop {fsm PRESENTING, phase rolling, round null, pill 50,920,000} · kept false · fsmAfter IDLE · roundQueries 0
          pill [49,980,000 (prediction), 49,980,000, 50,920,000, 50,000,000] · notice LAST SEEN 50,920,000 · NOW 50,000,000
cycling   atDrop {fsm PRESENTING, phase cycling, line 0, round null} · kept false · fsmAfter IDLE · roundQueries 0
          pill [49,980,000 (prediction), 49,980,000, 50,920,000, 50,000,000] · presentation none · box PRESS SPIN TO PLAY
IDLE      atDrop {fsm IDLE, round null} · kept false · fsmAfter IDLE · roundQueries 0 · pill []
```

**Row 2 is a consequence of Q1, said rather than hidden.** "Holds an unresolved round" is `ERROR` /
`RECOVERING`, where the result never arrived. In `STOPPING` it did arrive, so the screen is remounted
and the round is never presented. If the player waits at the overlay, the landing and Stage A play
behind the scrim; tap RECONNECT inside the ~3 s landing and they see nothing of it. The money is debt
71 either way. It is recorded as **debt 72**, a feel decision for the owner, not changed here.

### G · TWO DROPS IN ONE ROUND

**G1: the second drop swallows the resume's own answer.** `dropRoundReply` armed before RECONNECT #1:

```
marks     15 tap SPIN · 346 RECONNECT #1 · 771 RECONNECT #2 · 793 tap past the notice
stand-in  #18 → round #28 [5c039f11] · ← round #28 200 SWALLOWED (SETTLED, sameSession false) · DROP
          #19 → round #30 [5c039f11] · ← round #30 200 SETTLED
recovery  [#1 at 318 → failed "… closed (code 1006) with WS round #28 in flight", #2 at 742 → SETTLED]
          pauses [{0 → 318}, {321 → 742}]
fsm       … ERROR>RECOVER>RECOVERING · 793 RECOVERING>RESULT_FOUND>STOPPING · 3491 STOPPING>REELS_LANDED>EVALUATING · 3491 EVALUATING>WINS_FOUND>PRESENTING
          landings 1 · presentations 1 · the same screen throughout
```

(The `7021 (screen mounted, IDLE)` that follows in the raw trace is the clean-up RECONNECT between G1
and G2, not part of G1.)

**G2: the second drop arrives while the notice waits for the tap:**

```
marks     6 tap SPIN · 336 RECONNECT #1 · 357 notice up: SESSION ENDED · ITS LAST SPIN WON 940,000 — drop #2 before the tap
          768 RECONNECT #2 · 790 tap past the notice
between   fsm RECOVERING · announcing false (the notice settled false by the drop) · a NEW recovery, waiting: asks [] · pauses [{0, null}]
stand-in  #20 → slot.spin #33 [d9bcf005] · DROP (reply swallowed)
          #21 → round #35 [d9bcf005] · ← SETTLED · DROP (/__kill, before the tap)
          #22 → round #37 [d9bcf005] · ← SETTLED
fsm       … 791 RECOVERING>RESULT_FOUND>STOPPING · 3489 STOPPING>REELS_LANDED>EVALUATING · 3489 EVALUATING>WINS_FOUND>PRESENTING
          landings 1 · presentations 1 · the same screen throughout
```

**The platform's count, for both ids:**

```
5c039f11   OPEN 1 · debit 1 · credit 1 · SETTLED 1 · query → SETTLED ×2 (found in ANOTHER session 3c8b0421)
d9bcf005   OPEN 1 · debit 1 · credit 1 · SETTLED 1 · query → SETTLED ×2 (found in ANOTHER session b99329f0)
stand-in   one `→ slot.spin` frame for d9bcf005 · two `→ round` frames
```

**Found by two queries, played once, settled once.** The fence's promise is unchanged (E shows it
holding across sessions). The spin frame went once and was never re-sent: a socket request is never
retried, and recovery only ever asks.

### H · THE MACHINES

```
spin machine        attempts 77 · accepted 13 · ignored 64 · other 0 · transitionCount 13 · every state reached
                    IDLE--SPIN_PRESSED SPINNING--STOP_PRESSED SPINNING--READY_TO_STOP SPINNING--REQUEST_FAILED
                    STOPPING--STOP_PRESSED STOPPING--REELS_LANDED EVALUATING--WINS_FOUND EVALUATING--NO_WINS
                    PRESENTING--SPIN_PRESSED PRESENTING--PRESENTATION_DONE ERROR--RECOVER RECOVERING--RESULT_FOUND RECOVERING--NO_ROUND
connection machine  attempts 24 · accepted 8 · ignored 16 · other 0 · transitionCount 8 · every state reached
                    CONNECTING--SESSION_OPENED CONNECTING--CLOSED READY--CLOSED READY--INPUT READY--EXPIRED
                    LOST--RECONNECT LOST--RETRY EXPIRED--RECONNECT
git diff client/src/core/fsm/   empty
git diff connectionTransitions.ts   comments only (the header's "step 27 may add a resume row" → "did not")
triple-assertion fires   0 across A–I ("which is not a row" never printed; the only console errors are the six
                         deliberate drops' "[game] spin failed: … socket … closed (code 1006)")
```

**Run-to-completion with the resume as a new sender.** The resume sends `RESULT_FOUND` / `NO_ROUND`
from `#afterNotice`'s promise continuation, after the overlay's click handler has returned: outside
every machine's notification, so nothing is queued. Two cross-machine paths, inspected:
- **The connection machine's `SESSION_OPENED` notification starts recovery's ask.** `attempt()` sends
  nothing to either machine synchronously; the answer arrives on a later task.
- **The overlay's tap sends the connection machine's `INPUT`, then settles the notice.** The spin
  machine hears about it a microtask later.

### I · TEARDOWN — ten laps, four with a drop and a resume, two leaving during one

Each lap enters the game, spins, and leaves (`router.navigate`). Laps **2, 4, 6, 8**: drop mid-spin,
RECONNECT, tap past the notice, the resume plays, leave. Lap **9**: drop and **leave while LOST**
(recovery waiting; the scrim blocks the home button, so this is the browser's back button). Lap
**10**: drop, RECONNECT, and **leave while the notice is up** (answer held).

```
lap 1  spin                                                        in game {fsmL 3, connL 3, overlayNodes 5, canvas 1, gameRoot 1}
                                                                   after   {game null, fsm null, connL 2, overlayNodes 5, canvas 0, gameRoot 0, overlay hidden}
lap 2  drop+resume (kept in RECOVERING) → PRESENTING, asks 1       in game identical · after identical
lap 3  spin                                                        identical · identical
lap 4  drop+resume (kept in RECOVERING) → PRESENTING, asks 1       identical · identical
lap 5  spin                                                        identical · identical
lap 6  drop+resume (kept in RECOVERING) → IDLE, asks 1             identical · identical       (a loss: NO_WINS)
lap 7  spin                                                        identical · identical
lap 8  drop+resume (kept in RECOVERING) → PRESENTING, asks 1       identical · identical
lap 9  drop, then LEFT while LOST (recovery waiting)               identical · identical       (connL back to 2: recovery's gate subscription removed)
lap 10 drop, RECONNECT, LEFT WITH THE NOTICE UP:
       notice before  SESSION ENDED · ITS LAST SPIN WON 200,000 / TAP TO WATCH IT · NOT IN BALANCE 50,000,000 (blocking)
       on leaving     overlay hidden (the notice withdrawn) · held machine still RECOVERING
       2.5 s later    transitions on the held machine 0 · round queries +0 · canvas 0 · gameRoot 0 · connL 2 · overlayNodes 5
                      frames after leaving: games (the lobby) and one balance (teardown's ask for an unresolved round: 50,000,000)
server timers          every OPEN "timers armed: 1 heartbeat, 0 idle"; every TIMERS "now 0 heartbeat, 0 idle"
                       (OPEN #21 … #28 identical) · 27 sessions RELEASED over the run
```

- `fsmL 3` is the machine's two subscribers plus the harness's own (step 26 measured 2 without it).
- `connL` is 2 for the page (the wiring and the overlay) and 3 with a game screen mounted. It is back to
  2 after every exit, including lap 9, where recovery was still waiting on the gate.
- **Nothing wrote into a destroyed scene:** the held machine took no transition, and no continuation
  passed its `mine()` guard.

### J · STILL TRUE

**What "resume" means over HTTP: step 23's recovery, unchanged.** HTTP has no connection to lose. The
gate is `alwaysReady()`, so:
- recovery's `pauses` is always empty;
- a round is never `dropped`;
- no notice is ever announced;
- the overlay is `null`;
- `sameSession` is always `true`, because the page's one session never changes.

The widened query is the same decider for both transports, so HTTP gains the cross-session read too,
with no HTTP client to use it.

| test | HTTP | SOCKET |
|---|---|---|
| 100 autospins: presses / on the wire / settled | **100 / 100 / 100** | **100 / 100 / 100** |
| start → end (server) · client − server | 50,000,000 − 2,000,000 + 15,300,000 = **63,300,000** (58 winning) · client 63,300,000 · **0** | 50,000,000 − 2,000,000 + 9,140,000 = **57,140,000** (34 winning) · client 57,140,000 · **0** |
| prediction after · round queries · predictions at the press | null · +0 · 100/100 · overlay `null` · recovery `null` | null · +0 · 100/100 |
| step 19 A (fabricated payload, Stage B line 1) | — | box `777,777` · `(222,235)(590,607)(958,421)` 178 × 180 · phase cycling, line 0, lit 3 |
| step 21 A / B | — | the ten values: 99,999,999 20/118.750 · … · 99,999,999,999 20/164.688 · **100,000,000,000 19.08/169.931** · … · 10¹⁴ **15.17/169.951** · 10¹⁵ 13.98/169.944 |
| step 21 E | — | 0 credit 0/500 ffffff · 150 56,570,000 150/500 ffdb6d · 200 jump to 60,000,000, flash 0/500 · 450 68,750,000 250/500 ffd24a · 650 69,990,000 450/500 fff1c7 · 700 70,000,000 none |
| STOP slam 1 (answer early, STOP at 1,000 in STOPPING) | — | landsAt `1200 ×5` · grid 5,4,7,6,2 == payload |
| STOP slam 2 (STOP in SPINNING, the press's own turn) | — | landsAt `675 ×5` · spread 0 · grid == payload |
| STOP slam 3 (the guard) | — | FIRED: "ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep …" |
| hold boundaries | — | released at 571 ms → a tap (STOPPING, autoplay false, 1 spin) · from IDLE, held 689 ms → autoplay true before release, face `auto`, 1 spin by release |
| the 7 × 11 matrix | (same code) | 13 / 64 (H) |
| the five-minute idle expiry (real config) | — | a forced win left in Stage B, nothing touched: **expired 300,235 ms after the tap**, close **4001** `session expired: no player input for 300 s`, overlay `SESSION EXPIRED`, the machine still `PRESENTING` (phase `cycling`) · 65 Stage B line changes and 20 pongs in the wait, and none of them reset it |
| the heartbeat | — | `MISS #40 · ping 1 unanswered` → `DEAD #40 · 2 consecutive pings unanswered · 30002 ms after the first unanswered ping`; client LOST at 36,052 ms after it stopped answering, close 1006, `CONNECTION LOST` |
| regions | — | lobby "all 7 regions agree with their art" · game "all 21 regions agree with their art" · `sessionOpens()` 1 |

Settled rounds are counted from `platform.log` lines after a marker taken before each column. The
autospins are the only unforced spins in each window. The HTTP column ran in a background tab at
first (~7 s per spin, Chrome's hidden-tab timer limits), then ~1.6 s once fronted; the count and the
arithmetic do not depend on the pace.

The first hold attempt started from `PRESENTING`, where §10.4's hold row is `null`, so it did nothing,
correctly. The row is the run from `IDLE`.

```
pnpm -r build              exit 0
pnpm lint                  exit 0
pnpm test                  # tests 58 # pass 58 # fail 0   (math-engine)
                           # tests 3  # pass 3  # fail 0   (the golden)
pnpm math:validate         31 rules checked, all pass.
the golden hash            UNCHANGED — spin 1f1cf5f8e38f… same · maths 55084ce5ba35… same
verify.py                  PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/          empty
the chunk split            entry index-w3zREAT-.js 57,951 bytes (20,220 gzip) · 25 chunks
                           no "pixi" "holdFill" "rfs-debug-fsm" "evaluateSpin" "TOTAL BET"; no log string
                           ("ignored INPUT", "socket opening", "recovery: connection", "found after the drop")
```

**The entry grew 2,683 bytes (55,268 → 57,951).** The recovery gate, the resume notice and its copy
ship, because a production player needs all three. "SESSION ENDED" is in the entry; no log line is.

---

## 5 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **69** | Recovery asked, and failed, behind the overlay until RECONNECT tore the screen down. | Recovery is gated on the connection: no ask while it is not READY, one ask on the new connection (test D: 6 failed asks in 17 s became 0 in 16 s, then 1). |

**Changed, kept open:**

| # | item |
|---|---|
| **71** | A win settled during the drop is lost with the released session. **Half addressed:** the round is now FOUND and SHOWN (its reels, its win box, the copy saying whose it was), but its money is still the closed wallet's. Owned by step 29. |
| **68** | RECONNECT resets the balance to the starting bankroll. Unchanged, and re-stated rather than let pass: every test above ends at 50,000,000. Step 29. |
| **55** | Rounds and fences are never deleted. Still true. The fence is now keyed by id (one entry per `UNKNOWN`) and there is one index entry per round, so the growth is the same shape. |

**The maintenance session now owes three edits to ARCHITECTURE.md**, to be done together with this
step's evidence:
- **48:** §7.1's interface block (five methods in code; `abandon` on two of them).
- **49:** §13 row 23's text.
- **NEW, the third item: §14 row 27.** The owner's re-scope: the balance clause moves to row 29, and
  row 27's done-when becomes "found by its `clientRoundId`, and played out late". Also §7.3's "returned
  to the slot's idle screen with a fresh session", which a round in flight now qualifies: the screen is
  kept and the round plays from its beginning, then idles.

**Carried forward, unchanged:** 1, 2, 3, 4, 5, 7, 8, 9, 12, 14, 15, 16, 18, 19, 21, 24, 25, 28, 29,
30, 33 (open half), 34, 35, 36, 39, 40, 41, 42, 45, 47, 50, 52, 53, 54, 56, 57, 58, 59, 60, 61, 62,
63, 64, 65, 67, 70.

**Added by this step:**

| # | item | who owns it |
|---|---|---|
| **72** | **A drop mid-`STOPPING` followed by a quick RECONNECT: the round is never shown.** Its result was in hand, so the screen is remounted (Q1 as chosen). The landing and Stage A play behind the scrim only if the player waits. Its money is debt 71's. | **the owner's ruling** (a feel decision): keep, or treat "result in hand, not yet presented" as unresolved too |
| **73** | **The round read is scoped to "whoever holds the id".** That is right for an idempotency key with no account behind it, and weaker than one scoped to an account. | **step 29** (re-scope the read to the player and the id) |
| **74** | **The resume copy is long for a 320 × 50 box.** It fits only by shrinking (`fitText`, from 20 px). Measured: `SESSION ENDED · ITS LAST SPIN WON 940,000` 12.32 px · `TAP TO WATCH IT · NOT IN BALANCE 50,000,000` 11.55 px · `SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT` 10.59 px · `TAP TO CONTINUE · BET NOT TAKEN · BALANCE 50,000,000` **9.5 px**. Legible, but the smallest type in the game. | **the art pass** (with debt 67's panel, which will have more room) |
| **75** | **The page-side harness is scratch.** The stand-in is committed (`tools/drop-proxy`). The in-page script that stepped the clock and printed the traces is not, as at steps 25 and 26. Neither is the HTTP column's stand-in, because there is no HTTP connection to drop. | **phase 2's test tooling**, if it is wanted |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

Four terminals. The client points at the drop-proxy, not at the platform:

```bash
pnpm -r build && LOG=boot,round,socket,wallet pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm drop-proxy
```
```bash
VITE_PLATFORM_URL=http://localhost:4201 pnpm dev
```

Open `http://localhost:5173/dragon-run`. Stop everything by LISTEN socket when done:

```bash
lsof -ti tcp:4000,4100,4201,5173 -sTCP:LISTEN | xargs kill
```

### 1 · The headline (test A): the reply is lost after the platform has paid

In the page's console:

```js
await fetch('http://localhost:4201/__mode?m=dropSpinReply'); window.spinSource.debugForceOffsets([25,23,26,19,18])
```

Then press SPIN.
- **The platform's terminal:** `debit 20,000`, `credit 940,000`, `SETTLED`, then `CLOSED` and `RELEASED`.
  The drop-proxy says `SWALLOWED`.
- **The page:** CONNECTION LOST, with the reels still spinning behind it. Leave it as long as you like.
  The console's `spin` line says `recovery: connection LOST — NOT asking`, and nothing else appears
  (that is debt 69, closed).
- **Press the box (RECONNECT).** The platform logs
  `query → SETTLED … found in ANOTHER session … identification, not inheritance`, and the overlay
  says `SESSION ENDED · ITS LAST SPIN WON 940,000` / `TAP TO WATCH IT · NOT IN BALANCE 50,000,000`.
- **Tap it.** The reels land on the round's stops, the win box counts to 940,000, Stage B cycles, and
  **the balance does not move**.

### 2 · The round that never arrived (test E)

```js
await fetch('http://localhost:4201/__mode?m=dropSpinBefore')
```

Press SPIN, then RECONNECT. The notice reads
`SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT` / `TAP TO CONTINUE · BET NOT TAKEN · BALANCE 50,000,000`.
Tap it: the reels snap back and the win box says YOUR BET WAS NOT TAKEN.

### 3 · Nothing in flight (test C)

`curl localhost:4201/__kill` while the game is idle, then RECONNECT. You get a fresh idle screen, and
the drop-proxy shows no `round` frame.

### Things worth trying to break

| try this | what should happen |
|---|---|
| In `GameScreen.ts` `EVALUATING`, set `this.#resultIsForeign = false` | Test B: the bar rolls up to 50,920,000 with a credit glow under a notice saying "NOT IN BALANCE 50,000,000". `window.spinSource.balance()` says 50,000,000. |
| In `Recovery.ts`, make `ready()` return `true` | Debt 69 is back: `recovery: ask #… → failed · … socket … closed` every 0.5–8 s behind the overlay. |
| In `main.ts`'s `sessionOpened`, delete the `holdsUnresolvedRound` check | RECONNECT remounts the RECOVERING screen: no resume, the round forgotten, as at step 26. |
| In `InMemoryRepository.ts` `fence`, return `{ found: 'nowhere' }` before the cross-session lookup | Report (a) again: a round that settled and paid is answered `UNKNOWN`, its reels snap back, and the box says YOUR BET WAS NOT TAKEN. |
| In `InMemoryRepository.ts` `reserve`, check `#fenced` with the old `key` | An id answered `UNKNOWN` to a new session could still be spent in another one: the `curl` in test E answers 200 instead of 409. |
| In `ConnectionOverlay.ts`'s click handler, move `settle(true)` above `render(...)` | The round still plays after the tap; nothing visible changes, because the send is a microtask later anyway. The order is kept so the scrim is down first. |
| Leave the game (browser back) while the `SESSION ENDED` notice is up | The notice disappears with the screen (`withdraw`); the lobby is usable at once. |

---

## NOT DONE HERE

- **No step 28:** no database, no `Repository` implementation beyond the in-memory one, no
  process-death handling, and no test kills the platform. Row 28 owns that; the process-death rule
  put it there.
- **No step 29:** no player identity, no persistent bankroll, no real bet ladder. Debts 68 and 71 stay
  open, and **the balance still resets on reconnect**. That is the accepted ruling, re-stated here.
- **No step 30, no phase 2.**
- `SILENT_RETRIES` is still 0. No half-played presentation is restored. No wallet is inherited.
- No new rows in either machine's table. No `Graphics` panel or button.
- No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON, the golden record or
  the asset manifests. Debts 45, 52, 53, 54, 55, 62, 63, 64, 65, 67 and 70 were not touched.

**Step 28 is a separate session, and begins only when the owner says so.**
