# Step 62 — Debt 122: a redeploy no longer needs a tap

**§14 row 62**, built to the owner's rulings of 2026-12-03 (the brief in
`docs/handover-run-59-62.md`, "STEP 62", unchanged), on the owner's Windows PC with Docker Desktop.

**Branch:** `dev`, committed as "Step 62: reconnect after a redeploy". **Not pushed; `main`
untouched.** No maths and no money rule changed. **The contract gained a close code (4003), and the
release ships the platform and the client together (§7).**

**Start state, checked (2026-12-04):** on `dev`, clean; `dev` = `f696172`; `main` = `origin/main` =
`cf32591`, an ancestor. `origin/dev` was `035bae0`, not the brief's `f696172` (run 64–66 was never
pushed); the run stopped and asked, and **the owner ruled "push dev, then start"**: `git push origin
dev` (`035bae0..f696172`), `main` untouched.

---

## 1 · WHAT IT DOES NOW

**Before:** Railway stopped the old platform; the process died where it stood; every open game saw
an abnormal close, showed CONNECTION LOST, and the player tapped once to continue.

**The server** (`services/platform`), on SIGTERM (a redeploy, `docker compose restart`) or SIGINT
(Ctrl+C), in this order:
1. **stops accepting**: the HTTP server stops listening; a socket upgrade arriving now is refused 503;
2. **closes every socket with `CLOSE_SERVER_RESTART` (4003, "server restarting")**, each one as soon
   as the frames it is working on are ANSWERED, so an in-flight spin settles and its reply reaches the
   page before the close;
3. **waits** for those connections' sessions to be released, and for any HTTP request still running;
4. **closes storage** (Postgres: stops the lease renewal, ends the pool) and **exits 0**.
The whole of it is bounded by **`SHUTDOWN_LIMIT_MS` = 8 s** (`config.ts`): past that it exits 1, said
loudly. 8 s covers the slowest legitimate spin (the 5 s upstream timeout plus its settlement) and is
under the 10 s Docker allows `restart` / `stop` before SIGKILL.

**The client**, when the socket closes with **4003 or abnormally (1006: no close frame — a killed
process, an older platform, a dropped network) while READY**:
- the connection machine enters a new state, **RECONNECTING**, and **reconnects by itself**: attempts
  0.5, 1.5, 3.5, 7.5, 15.5 and 23.5 s after the close (backoff 0.5, 1, 2, 4, 8 s, capped at 8 s), for
  **30 s** in all — the numbers in one place, `core/net/reconnect.ts`, with their reasons;
- each attempt is a new connection and a new session for the same player — the path a RECONNECT
  press takes — and an in-flight round is found by step 27's `clientRoundId` recovery, unchanged;
- **not silent:** the win box says **RECONNECTING...** (live text) and SPIN is dark; **no cover, no
  popup**. On success the game carries on where it was — no notice, no remount — with the balance
  the server sends (written, never predicted or reverted);
- the window running out (`GAVE_UP`) → **step 26's CONNECTION LOST overlay and its tap, unchanged**;
- **autoplay stops** on any disconnect (step 26's rule; the player starts it again);
- **4001 (SESSION EXPIRED) and 4002 (account deleted) keep today's overlays exactly**, with no
  automatic reconnect; so does a close while CONNECTING (the page load, or the player's own RECONNECT).

**THIS REVERSES STEP 26's "NEVER SILENTLY" FOR THESE TWO CLOSES ONLY — the owner's ruling, because a
redeploy is the platform's doing, not the player's.**

## 2 · RAILWAY: SIGTERM, THEN SIGKILL AFTER 0 SECONDS (BY DEFAULT)

From Railway's docs (recorded in `docs/steps/40-railway.md`'s table, with the pages): once the new
deployment is online (Active, after its healthcheck), the old one gets SIGTERM and, **by default, 0
seconds** before SIGKILL. The wait is the service variable **`RAILWAY_DEPLOYMENT_DRAINING_SECONDS`**
(default 0); `RAILWAY_DEPLOYMENT_OVERLAP_SECONDS` (default 0) keeps the old one up longer. Whether
SIGTERM waits for the overlap is not stated.

**For the owner — a dashboard setting, NOT changed by this step:** on the **platform** service, add
the variable **`RAILWAY_DEPLOYMENT_DRAINING_SECONDS` = `15`** (more than the 8 s limit). **Without
it** the graceful shutdown never runs on Railway: the process is killed at once, the games see 1006
rather than 4003, and **they still reconnect by themselves** (§1); the only loss is that an in-flight
spin is recovered by step 27 (with its notice) instead of being answered before the close.

## 3 · THE PROOFS

### 3a · Tests (each proved able to fail)

```
PLATFORM (test/shutdown.test.ts, the BUILT attachSocket + closeSocketsForRestart, a real ws client)
  a frame in flight (a "slot service" answering after 300 ms) gets its reply BEFORE the 4003 close;
  the idle page gets 4003 "server restarting" at once; resolves only after both sessions are
  released; a connection during the shutdown is refused 503.            → 11 / 11 (1 new)
  mutation: close without waiting for the frame   → not ok 3 (the reply order)
  mutation: no refusal while restarting           → not ok 3 (expected 503, actual 101)
  FOUND WHILE PROVING IT: on a failed assertion the test left its server open and the run hung
  (killed after 400 s; HARNESS FAULT, the test's own). Fixed before trusting it: a 10 s test timeout
  and an `after` hook that terminates the clients and closes the server.
CLIENT (test/reconnect.test.ts)                                         → 16 / 16 (3 new)
  4003 and 1006 reconnect; 4001, 4002, 1000, 1001, 1005, 1009, 1011 do not
  delays 500, 1,000, 2,000, 4,000, 8,000, 8,000 ms; attempts at 0.5 … 23.5 s; the 7th outside 30 s
  DROPPED only from READY; RECONNECTING → READY / itself / LOST; CONNECTING, LOST, EXPIRED unchanged
  mutations: 4001 reconnecting → not ok 1 · cap 4 s → not ok 2 · DROPPED while CONNECTING → not ok 3
```

### 3b · Compose, the brief's five proofs

The stack from this tree (`docker compose up --build`), under a project of its own (`rfs62`) with a
scratch override moving it to platform :4400 / client :8480 — the owner's own servers held :4000 and
:5173 and were left alone. The client is the production build (no DEV handles), so the win box is
read from screenshots and the server from its log. Real clicks; autoplay started by a 900 ms hold
sent as pointer events (the tools cannot hold a button).

| # | proof | what happened |
|---|---|---|
| 1 | idle, `docker compose restart platform` | RECONNECTING..., SPIN dark, then PRESS SPIN TO PLAY — no popup, no tap. Server: `SIGTERM → shutting down gracefully` · `closing 1 connection(s) with 4003` · `RELEASED` · `exiting 0 after 14 ms`; the new process: `player 1 · RETURNING · balance 49,980,000` (unchanged) |
| 2 | **a spin in flight** (the slot container PAUSED, SPIN pressed, SIGTERM, the slot unpaused 1 s later) | the platform **waited for the spin**: `SETTLED · win 480000` → `closing with 4003` 1 ms later → `1 frame(s) were answered first · exiting 0 after 1,203 ms`. On screen: RECONNECTING... while the reels ran, then the win, 480,000; balance **49,980,000 − 20,000 + 480,000 = 50,440,000**, and the new process said `RETURNING · balance 50,440,000`. No popup |
| 2′ | (my first try at 2, kept) the slot paused PAST the platform's 5 s upstream timeout | the existing rule released the round (`nothing rolled, nothing debited`) and answered 504; then 4003; the page reconnected by itself, step 27's recovery asked, `query → UNKNOWN`, and showed its existing notice "SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT · BET NOT TAKEN · BALANCE 49,980,000" with CONTINUE. Money right. **Classified HARNESS FAULT** (my timing), not the product; it does show the recovery path working after an automatic reconnect |
| 3 | autoplay running, restart | the face went AUTO → SPIN (autoplay stopped), RECONNECTING... over the last round, then the round's own text (220,000); no spin for 16 s afterwards; balance steady |
| 4 | `docker compose stop platform`, 60 s, `start` | RECONNECTING... at ~20 s; **CONNECTION LOST at ~35 s** (step 26's overlay, unchanged); the platform back at 60 s; **one tap** → CONNECTION RESTORED · BALANCE 50,740,000 → CONTINUE |
| 5 | idle past the timeout (`IDLE_TIMEOUT_MS=20000`, an override for the proof; the real 300 s restored after) | **SESSION EXPIRED** with RECONNECT, no attempt after it: the server's `EXPIRED · closing with 4001`, and no `OPEN` since |

### 3c · Both compatibility directions

| direction | how | what happened |
|---|---|---|
| **A — the client from `main` (`cf32591`) against the NEW platform** | `main`'s client image (a worktree of `cf32591`, the Dockerfile's `client` target, built against :4400) on :8481; a spin; `restart platform` | 4003 is an unknown close to it: **today's CONNECTION LOST**; **one tap** → CONNECTION RESTORED · BALANCE 50,220,000 (its balance after a win) |
| **B — the NEW client against the OLD platform (`main`'s)** | the Compose platform rebuilt from the `cf32591` worktree (checked: its `dist` has no `closeSocketsForRestart` and no SIGTERM handler); the new client on :8480; a spin; `restart platform` | the old process has no shutdown and sends no 4003: SIGTERM at 04:27:41 UTC, **gone at 04:27:44.6** (it exits in about 3.5 s without a handler, not after Docker's 10 s), the new one listening at 04:27:45.7, and **the new client opened a connection by itself at 04:27:47.2** — `player 3 · RETURNING · balance 49,960,000` (its balance after the spin), nobody touched the page. On a first run the page showed RECONNECTING... and then played on, no tap |

**Two things met on the way, said rather than smoothed over.** (1) The session was interrupted
between direction A and B, and **Docker Desktop was found stopped** (every container exited 255);
it was started again and the stack brought back (WINDOWS environment). (2) After that restart the old
platform container **captured no log line** although it served the game; recreating it fixed the
capture, and B was measured again with the log working (the run above). Just before the interruption
the new client once showed RECONNECTING... right after loading against the old platform; its log was
lost with the container, and the likeliest cause is Docker Desktop going down at that moment — **not
proved**.

## 4 · DECIDED WITHOUT THE OWNER

| # | decision | why | to reverse |
|---|---|---|---|
| D62-1 | A connection is closed with 4003 **after** its in-flight frames are answered (not at once) | the brief's "let an in-flight round settle": answered, the page needs no recovery and shows no notice; the hard limit bounds the wait | close at once; recovery finds the round |
| D62-2 | `SHUTDOWN_LIMIT_MS` 8 s (an environment override, like the other timers) | the slowest legitimate spin (5 s upstream) plus settlement; under Docker's 10 s | `config.ts` |
| D62-3 | A page that does not answer the close frame is terminated after 2 s | one frozen tab must not hold every shutdown to its hard limit | `CLOSE_HANDSHAKE_MS` |
| D62-4 | Storage gains `close()`; Postgres stops its renewal and ends its pool, and leaves its lease row to expire | the brief's "close storage"; the row needs no delete, because every socket session was released first | delete the row |
| D62-5 | The automatic reconnect is a new state, **RECONNECTING**, entered by a new event **DROPPED** from READY only | the machine's own rule: a state for each thing the page is doing; a close while CONNECTING (the page load, a RECONNECT press) keeps step 26's path | make `RETRY` carry it |
| D62-6 | 1006 reconnects by itself too, so **a dropped network now reconnects automatically**, not only a redeploy | the brief names 1006 ("a killed process, an older platform"); a browser cannot tell those from a network drop | 4003 only |
| D62-7 | The backoff: 0.5 s, doubling, capped at 8 s, a 30 s window (six attempts) | the brief's "about 0.5 s, 1 s, 2 s, 4 s … capped, about 30 s"; 30 s is §7.2's own dead-pipe time | `reconnect.ts` |
| D62-8 | An automatic reconnect shows **no notice and does not remount** the screen | the brief's "no cover, no popup … the game continues where it was"; a remount would rebuild the scene and lose the round's text | remount, as RECONNECT does |
| D62-9 | **A round in flight keeps step 27's recovery, notice and tap included** | the brief: "recovered by the existing `clientRoundId` recovery (step 27)"; it is reached only when the round was NOT answered before the close — a killed process (Railway's default, §2), or an upstream timeout (proof 2′) | a silent resume |
| D62-10 | The win box shows **RECONNECTING...** (three full stops) | the bitmap Poppins sheets have no "…" (U+2026); adding it means a `fonts.py` run, which rebuilds every Poppins sheet | add the glyph |
| D62-11 | While RECONNECTING, the round's own writes to the win box are kept, not shown, and come back when READY | so the note is never overwritten by Stage B's cycling, and the box ends on the latest round text | — |

## 5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (contracts 7, math-engine 58, **platform 11**, **client 16**, slot service 8) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** (no maths changed) |
| no `w/mixed` · no secret | yes |

## 6 · DEBT 122

**FIXED ON `dev`; CLOSED ONLY BY THE LIVE PROOF AFTER RELEASE.** How the owner does it: set
`RAILWAY_DEPLOYMENT_DRAINING_SECONDS` = 15 on the platform (§2); open
https://client-production-d98bf824.up.railway.app/ and enter Synth Run; in the Railway dashboard,
**redeploy the platform**; watch the win box say RECONNECTING... and the game play on **without a
tap**, with the same balance. (Without the variable it still reconnects by itself, from a 1006.)

## 7 · RELEASE NOTE

One merge of `dev` into `main` redeploys the platform AND the client on Railway together; **the
order cannot be forced**, and it does not need to be: both directions were proved compatible (§3c).
For a while the old client may meet the new platform (A: one tap, as today) or the new client the old
platform (B: it reconnects by itself). The Lambda is not touched by this step (the release order of
the closes puts step 64's Lambda first).

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/core/net/reconnect.ts` | **When the page reconnects by itself, and how often**: the two close codes (4003, 1006), the backoff and the window, with their reasons. No DOM or Vite, so it is tested in Node; `connection.ts` runs the attempts. Later: the one place to tune them. |
| `client/test/reconnect.test.ts` | the rule, the numbers and the machine's new rows (§3a) |
| `services/platform/test/shutdown.test.ts` | the socket half of the shutdown on a real server and client (§3a) |
| `docs/steps/62-reconnect-after-redeploy.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/contracts/src/index.ts` | `CLOSE_SERVER_RESTART = 4003`, documented (both client generations' behaviour) | — |
| `services/platform/src/index.ts` | `shutdown()` on SIGTERM / SIGINT, the four steps and the hard limit | the process died where it stood (debt 122) |
| `services/platform/src/socket.ts` | every connection tracked; upgrades refused 503 while shutting down; `closeSocketsForRestart()`; `Connection.restart()` (4003 after the in-flight frames), `finished`; a failed release is logged and still finishes | no 4003; nothing to wait for before closing storage |
| `services/platform/src/config.ts` | `SHUTDOWN_LIMIT_MS` with its reasons and Railway's 0 s default | a hang could keep a stopping process alive |
| `services/platform/src/storage/Repository.ts`, `InMemoryRepository.ts`, `PostgresRepository.ts` | `Storage.close()` | the pool and the renewal timer outlived the shutdown |
| `client/src/core/net/connectionTransitions.ts` | `READY --DROPPED--> RECONNECTING`; `RECONNECTING`'s three rows | — |
| `client/src/core/net/connection.ts` | 4003 / 1006 while READY → `DROPPED`; the attempts, the window, `GAVE_UP`; `SessionKind` (`first` / `manual` / `automatic`) replaces the `reconnect` boolean | the page could only wait for a tap |
| `client/src/main.ts` | an automatic session: the server's balance, level, name and avatar written; no notice, no remount | a "CONNECTION RESTORED · TAP TO CONTINUE" popup after every redeploy |
| `client/src/game/GameScreen.ts` | RECONNECTING... in the win box while RECONNECTING (`RECONNECTING_NOTE`) | a silent reconnect |
| `client/src/game/GameScene.ts` | `setConnectionNote`: the note outranks the round's text and gives the latest back | Stage B would overwrite the note |
| `client/src/core/net/Socket.ts` | comments and the refusal message: no longer "reopened only by RECONNECT" | text that is now false |
| `docs/steps/40-railway.md` | Railway's SIGTERM → SIGKILL row, cited, with the setting for the owner | — |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 62 · step 62's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root, Docker Desktop running: `docker compose up --build -d`, open
http://localhost:8080/ and enter Synth Run. (If something of yours holds :4000 or :8080, stop it first.)

| # | try this | what should happen |
|---|---|---|
| 1 | `docker compose restart platform` with the game idle | RECONNECTING... in the win box for a second or two, SPIN dark, then the game as it was — no popup, same balance |
| 2 | `docker compose logs platform --tail 20` | `SIGTERM → shutting down gracefully`, `closing … with 4003`, `RELEASED`, `exiting 0` |
| 3 | spin, and run the restart while the reels turn | the spin finishes and pays as normal; the balance is right |
| 4 | hold SPIN for autoplay, then restart | autoplay stops; RECONNECTING...; the game waits for you |
| 5 | `docker compose stop platform`; wait a minute; `docker compose start platform` | RECONNECTING... for about 30 s, then CONNECTION LOST; one tap after the start continues |
| 6 | `pnpm --filter @rfs/platform test` and `pnpm --filter @rfs/client test` | 11 and 16 pass |
| 7 | **break it:** in `client\src\core\net\reconnect.ts` add `|| code === 4001` to `reconnectsAutomatically`; run #6 | the client's test 1 fails. Undo it |
| 8 | **break it:** in `services\platform\src\socket.ts` remove `this.working > 0 \|\| ` from `#closeIfRestartingAndIdle`; run #6 | the platform's shutdown test fails: the reply came after the close. Undo it |
