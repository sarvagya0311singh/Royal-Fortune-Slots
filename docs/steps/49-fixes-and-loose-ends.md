# Step 49 — Fixes and loose ends from steps 41–48

**§14 row 49** (added by this step, from the owner's brief): *"Debts 129, 128, 125, 131, 133, 132,
99 and 123, each finished and proved before the next."*

**Branch:** `dev`, committed as "Step 49: fixes and loose ends (debts 129, 128, 125, 131, 133, 132,
99, 123)", **not pushed**. `main` untouched (the owner's ruling: all work stays on `dev`).

**Start:** dev = origin/dev = `286c6b0`, tree clean (a fetch confirmed origin/dev).

**Measured on:** Windows 11, Node 22.17.1, Docker Desktop.
- **Database:** a scratch `postgres:17` on :55449 (`rfs49-pg`, removed afterwards).
- **Platforms:** :4951 and :4953, the same database.
- **Slot service:** :4952.
- **Vite:** :5474 → :4951 and :5475 → :4953.
- **Browser:** the installed Chrome, headless, over the DevTools protocol.

**The platform on :4000 and the Vite on :5173 were not touched.**

**Result: 7 of 8 debts closed.** 129, 128, 125, 131, 133, 132 and 99 are closed. **123 stays open**,
with its reason (§7). No proof failed, golden never moved, and nothing changes how money moves.

---

## 1 · DEBT 129 — NO WHOLE KEY OR SESSION ID, ANYWHERE

Since step 46 the player UUID **is** the secret key, and a session id is a bearer credential too.

**Found:** every place one could leave the platform whole:

| where | what it carried | now |
|---|---|---|
| `answers.ts` ×2 | "player `<whole key>` has no wallet / no standing" | `player 5` (the public number) |
| `configProxy.ts`, `roundQuery.ts`, `balanceQuery.ts` | the same line | `player 5` (`playerLabel`: one read; the prefix if no active player) |
| six 401 answers (config, spin, round, balance, name, delete) | `unknown session '<whole session id>'` echoed in the RESPONSE | `unknown session 'b2d5f293…'` |
| storage's thrown errors (`rounds: … for player '<key>'`) ×5 | the key, then logged by a catch-all | `'a602d50f…'` |
| the catch-alls (`answers.ts` ×7, `socket.ts`, `spinProxy.ts`) | the error object whole — `pg` puts the failing ROW in `detail` | `describeError`: stack + detail, every UUID cut |
| the client's dev console | each reply's expandable detail: the session-open payload with `playerId` and `sessionId` | `forConsole`: both cut to 8 characters |

- **The exceptions, on purpose:** the session-open answer (it hands the browser both) and the
  requests the browser sends back.
- **New file:** `services/platform/src/secrets.ts` (`shortKey`, `scrub`, `describeError`, `playerLabel`).

**PROOF.** Every path was driven, the platform ran with `LOG=all` and its output captured, and every
response and frame was kept:
- **HTTP:** the ordinary routes; made-up and ENDED sessions on all six routes.
- **Socket:** every frame type; a second tab closed with 4002.
- **Invariants broken by hand:** a wallet row deleted, then session open, config, spin, round and
  balance.
- **A catch-all:** a database trigger refusing a rename with the whole key in its DETAIL.

```
THE SEARCH: 14 whole credentials · platform output 12,937 bytes · responses and frames 9,992 bytes (34)
   whole-credential hits: 0        (8-character prefixes present for 13 of 14, as the house allows)
   [platform] player 5 has no wallet — players.create's invariant broke
   [platform] /player/name failed: error: k49 blocked
   DETAIL: row id 9af62c36… session f02b36ae…
browser console, both transports, every argument expanded: whole key false · whole session id false
```

**Broken on purpose.** The balance route's echo was put back whole in the built file:
`whole-credential hits: 3` (the made-up id, the ended HTTP session, the ended socket session).
It was then restored.

## 2 · DEBT 128 — A THROW OUT OF `landOn` NO LONGER STRANDS THE GAME

**Step 18's ruling stands:** the guard is never caught, softened or widened. `landOn` is still
awaited bare, so a throw still rejects the `STOPPING` handler and prints as an uncaught error.

**The safety net sits above it** (`GameScreen.#armLandingNet`). It is armed at the answer and
looks every 250 ms. It acts only if the round is still in `STOPPING` **and** either:
- the reels came to rest without the landing being reported (a throw after the schedule was
  written); or
- the REEL clock has run past `latestLandingAfterAnswer` (`ReelSpin.ts`: the latest any schedule
  can land, 3,400 ms) plus `timing.landingNetMargin` (1,500 ms).

When it acts, it puts the reels on the **server's** stops (`ReelSpin.snapTo`), sends `REELS_LANDED`,
and logs one loud error. **Reel clock, not wall clock:** a tab with stalled frames never trips it.

**PROOF** (`window.motion.throwOnNextLanding` plants the throw INSIDE `landOn`, DEV only, in both
shapes the guard can take):

```
BEFORE · net OFF · throw "before"   state STOPPING · busy true · reels [5,4,7,6,2] vs server [20,28,16,15,10]
                                    uncaught: Error: ReelSpin.landOn: a throw planted … · STOP pressed: still STOPPING
AFTER · net ON · throw "before"     state IDLE · reels [27,15,6,3,18] = server [27,15,6,3,18] · bar 49,960,000 = server 49,960,000
                                    uncaught: (the same throw, still surfaced) · net errors 1
AFTER · net ON · throw "after"      state IDLE · reels = server [9,19,24,13,0] · bar 49,940,000 = server · net errors 1
GET /balance → 49,940,000 · the bar → 49,940,000
normal  1,400/1,900/2,400/2,900/3,400 ms scheduled, observed +7 ms (×3)
turbo   994/1,349/1,704/2,059/2,414 (×3) · STOP (slam): all five at 731 and at 695
autoplay: hold → running → tap → stopped · the net acted 0 times · uncaught errors 0
```

**Broken on purpose:** with `window.spin.landingNet(false)`, the game is stuck in `STOPPING`, as in
the "before" run above.

## 3 · DEBT 125 — THE LOAD-FAILURE SCREEN SAYS WHAT HAPPENED

The game's "Could not load" box printed `error.message`, e.g. `platform: WS slot.config #2 to
ws://… returned HTTP 502. {"error":…,"hint":…}`. Now `game/loadFailure.ts` gives two lines, what
happened and what to do. The console line keeps the error, addresses and all (step 42's rule).

```
slot service down (socket)   The game's server is not answering right now. Nothing was charged. | Press the home button, then open the game again.
slot service down (HTTP)     (the same)
an unknown game id           Part of the game did not download, or could not be shown. | Reload the page to try again.
platform unreachable (HTTP)  The connection to the game was lost. | Check your connection, then reload the page.
raw markers on screen ({ } HTTP platform: localhost ws:// http:// "error" hint ports assets:): 0 · console keeps the detail: true
```

**Broken on purpose:** with the raw message put back, 9 markers appeared on screen (the old JSON
line). It was then restored.

## 4 · DEBTS 131 AND 133 — "THIS ACCOUNT WAS DELETED", ON EVERY PATH

**Contract.** `ACCOUNT_DELETED_REASON = 'account_deleted'` and `SessionRefusalBody { error, hint?,
reason? }`.
- **Platform:** every refused session goes through `player/sessionRefusal.ts`. A session that ended
  because its account was retired gets the reason, through any process; storage's
  `endedByRetirement` answers from the database. The settle guard's 401, and retire's own
  "already retired" 401, carry it too.
- **Client:** both transports report a 401 with the reason to `core/net/accountDeleted.ts`, and
  `main.ts` reports the socket's 4002 there too. One notice, `ui/AccountDeletedNotice.ts`, is built
  on the kit: `modal.plate`, `ui.icon.warning`, "THIS ACCOUNT WAS DELETED", START A NEW GAME. It
  sits at `LAYER.accountDeleted` (1001), above the connection overlay, because the same close that
  brings it drops the connection.

```
socket, same process   tab A deletes → tab B (overlay underneath: CONNECTION LOST) → notice shown · "RESTORED" anywhere: false · START → player 19
HTTP tab               tab A deletes → tab B nothing yet (no request) → enters a game → 401 account_deleted → notice · START → player 21
another process        tab B on :5475 → platform :4953 (same player, same database); tab A deletes through :4953's twin :4951 →
                       B's socket NOT closed (another process) → its next frame → 401 account_deleted → notice · START → player 24
```

**Screenshots sent to the owner:** the notice on each path, and the load-failure screen.

## 5 · DEBT 132 — ARCHITECTURE CATCHES UP

- **§7.1:** `LobbySource` shows `setPlayerName` and `deletePlayer`. The two-method block is kept,
  with a note.
- **§7.2:** the second close code, `CLOSE_ACCOUNT_DELETED` (4002), beside 4001.
- **§9.4:** a schema note: every table, with `players.number`, `players.status` / `deleted_at` and
  their one CHECK.
- **§12.0:** the player's own questions (name, delete) with their types, `SessionRefusalBody` and
  `account_deleted`, the close codes, and the rule that no answer carries a whole key.

## 6 · DEBT 99 — `pnpm chars` RUNS BY ITSELF

`"lint": "pnpm chars && eslint ."`.

**DECIDED WITHOUT THE OWNER:** lint, not test. Lint is the quickest whole-repository check and
needs no build; test builds and typechecks package by package. chars takes about a second and runs
first.

```
planted client/src/planted-nul.ts ("a\0b") → pnpm lint: exit 1 · client/src/planted-nul.ts:1:28  U+0000
removed → pnpm lint: exit 0 · 258 tracked text files read · no character nobody can see
```

## 7 · DEBT 123 — KEPT OPEN, WITH THE REASON

Legacy socket sessions (instance NULL, opened by pre-41 code) are never swept. The rule was to
close it only if a count of 0 holds **everywhere the code can meet**. It cannot be shown to:

- **Fresh and future databases:** 0 by construction. Pre-41 code cannot boot where 005 exists
  (`migrate.ts` refuses: debt 124, fail-closed).
- **Railway:** 0 was measured only at the moment 005 applied. A pre-41 process still serving
  during step 41's switch-over could open sessions after that. The platform has **no SIGTERM
  handler**, so a stopped process releases none of its sockets. Not measured since.
- **The owner's native PostgreSQL 15** (port 1234) holds `rfs` and `rfs_run` from steps 28–31.
  Those ran pre-41 code, including `kill -9` tests. Not measured: it is the owner's data, and this
  step has no credentials for it.

The count, read-only, for the owner to run on each:

```sql
SELECT count(*) FROM sessions WHERE released_at IS NULL AND transport = 'socket' AND instance_id IS NULL;
```

If every count is 0, debt 123 can be closed. If not, step 41's hand SQL releases them.

## THE GATES, AND THE COMPOSE SMOKE

```
after every item: pnpm -r build 0 · lint 0 · test 7/7, 8/8, 58/58, 3/3 · math:validate 0 · chars (258 files) ·
                  golden spin 1f1cf5f8…b984 same, maths d15b7f71…476f same · no w/mixed (one found at the end — package.json's
                  new //lint line was LF in a CRLF file — normalised) · no secret
Compose, fresh clone of 286c6b0 + this step's 27 files, -p rfs49: migrations 001…007 · open 200 player 1 · spin 200 ·
  delete 200 · the other session's balance → 401 "this session's account was deleted" · a made-up session → "unknown session '2b13366f…'" ·
  client serves · the platform log's only whole UUIDs are round ids (r_…) · down -v --rmi local
```

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `services/platform/src/secrets.ts` | **Keeps both credentials out of every line.** `shortKey`, `scrub`, `describeError`, `playerLabel`. One rule for every decider and both transports. |
| `services/platform/src/player/sessionRefusal.ts` | **What a refused session is told.** The account-deleted body, or the decider's own. Six deciders share it. |
| `client/src/core/net/accountDeleted.ts` | **The kernel's one listening point** for "this account was deleted", heard by either transport. No DOM. |
| `client/src/ui/AccountDeletedNotice.ts` | **The other tab's notice**, the kit's first reuse of `Modal.ts`. |
| `client/src/game/loadFailure.ts` | **What a player is told when a game cannot start.** A pure function of the error. |
| `docs/steps/49-fixes-and-loose-ends.md` | This document. |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `services/platform/src/answers.ts`, `socket.ts`, `slot/*.ts`, `wallet/balanceQuery.ts`, `player/name.ts`, `player/retire.ts` | numbers and prefixes, never whole keys; `describeError` in the catch-alls; `sessionRefusal` at every 401; the settle guard's 401 with the reason | debt 129's leak; debts 131 / 133 |
| `services/platform/src/storage/Repository.ts`, `PostgresRepository.ts`, `InMemoryRepository.ts` | `endedByRetirement`; thrown messages carry a prefix | no way to say why; keys in errors |
| `packages/contracts/src/index.ts` | `ACCOUNT_DELETED_REASON`, `SessionRefusalBody` | the two sides could not agree on the reason |
| `client/src/core/netSummary.ts`, `http.ts`, `net/Socket.ts` | `forConsole`; reporting a 401 with the reason | keys in the console; a generic failure |
| `client/src/game/GameScreen.ts`, `ReelSpin.ts`, `core/timing.ts` | the landing net, `snapTo`, `latestLandingAfterAnswer`, `landingNetMargin`, the DEV throw hook and switch; the load-failure lines | debt 128's stuck screen; debt 125's raw text |
| `client/src/ui/Panel.ts` · `client/src/main.ts` | `LAYER.accountDeleted` (1001) · one `startNewGame`, the notice, the 4002 listener, `net.accountDeleted` | — the wiring |
| `package.json` | `lint` runs `chars` first | debt 99 |
| `ARCHITECTURE.md` · `docs/decisions.md` | §7.1, §7.2, §9.4, §12.0, §14 row 49 · step 49's lines | debt 132; rule 4 |

## DECIDED WITHOUT THE OWNER

- **The number where a player can be read** (`playerLabel`, one read on error paths), the
  8-character prefix where not.
- **The prefix is marked with "…"** so a cut id never reads as a whole one.
- **`describeError` cuts EVERY UUID** in an error's text, round ids included: a safe default for
  text the platform did not write.
- **The landing net's margin:** 1,500 ms of reel time past the latest possible landing, checked
  every 250 ms, on the reel clock.
- **The load-failure wording** and its four classes.
- **The notice's warning icon** (not the success tick) and its title ACCOUNT DELETED.
- **Layer 1001,** above the connection overlay.
- **chars in `lint`, first.**
- **Debt 123 kept open.**

## THE DEBT LIST

**Closed:** 129, 128, 125, 131, 133, 132, 99.

**Open, with its reason:** 123 (§7).

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root, `pnpm -r build` first. Nothing else may be on :4000, :4100
or :5173.

```powershell
pnpm slot
```
```powershell
$env:LOG='boot,round,wallet,socket'; pnpm platform
```
```powershell
pnpm dev
```

| try this | what should happen |
|---|---|
| play a while, then search the platform window for your key: in the browser console `window.net.player()`, copy it, and Ctrl+F it in the platform window | not found — only its first 8 characters followed by "…" |
| `curl.exe -s localhost:4000/balance -H "x-session-id: 11111111-2222-3333-4444-555555555555"` | `unknown session '11111111…'` — not the whole id |
| open a game, then in the console `window.motion.throwOnNextLanding('before'); window.spin.press()` | a red uncaught error, then about 5 s later one more error ("DEBT 128's SAFETY NET …"); the reels land on the result and the balance is right |
| **break it:** `window.spin.landingNet(false)`, then the line above again | stuck in STOPPING; STOP does nothing; reload to get out. `window.spin.landingNet(true)` to restore (or reload) |
| stop `pnpm slot`, then open the game | "The game's server is not answering right now. Nothing was charged." — no `{`, no address. The console has the full error |
| two tabs; DELETE ACCOUNT in one | the other says THIS ACCOUNT WAS DELETED (not "CONNECTION RESTORED"); START A NEW GAME gives a new number |
| the same with the second tab on `?transport=http`, then open a game in it | the notice appears on that request |
| **break it:** plant a NUL with `[IO.File]::WriteAllText("$PWD\client\src\oops.ts", "const x = 'a$([char]0)b';")`, then `pnpm lint` | lint fails naming `client/src/oops.ts:1:13  U+0000`. `Remove-Item client\src\oops.ts` and lint passes |
| debt 123, read-only, on your native Postgres (port 1234) and on Railway: the `SELECT count(*)` in §7 | 0 everywhere means debt 123 can be closed |
