# Maintenance — the logger

**Not a numbered step.** This is tooling, done between phase 1 part 1's close and the owner's testing
phase. It shows, in the Chrome console and in the service terminals, what is happening while the game
is played: what came back from the server, and what the code did with it. **It changes no behaviour.**
Every count this project owns was re-measured with logging off and on and did not move (test A). No
step 25, no part 2, no phase 2.

---

## 0 · THE SWEEP, BEFORE ANY CODE

The repository had **99 `console.*` calls**.

**Application code: 66**

| where | calls | levels | prefix |
|---|---|---|---|
| `client/src/core/fsm/SpinFsm.ts` | 3 | `debug` ×2 (§10.2's ignored line, the disposed line), `error` (assertIsRow, production only) | `[fsm]` |
| `client/src/game/payloadEvents.ts` | 1 | `error` (production only) | `[events]` |
| `client/src/game/GameScreen.ts` | 8 | `warn` ×5, `error` ×3 | `[game]` ×4, `[fsm]` ×3, one with none |
| `client/src/main.ts`, `core/session.ts`, `lobby/LobbyScreen.ts`, `lobby/LobbyDomView.ts` | 4 | `error` ×3, `warn` | `[main]`, `[session]`, `[lobby]` ×2 |
| `client/src/ui/topbar/TopBarController.ts` | 3 | `log` | `[topbar]` (the three inert buttons) |
| `client/src/ui/debugOutline.ts`, `ui/FsmOverlay.ts` | 5 | `info` ×4, `warn` | `[debug]` |
| `services/platform/src/**` (5 files) | 26 | `log` ×6 (banner + the SETTLED line), `warn`, `error` ×19 | `[platform]` |
| `games/dragon-run/service/src/index.ts`, `gate.ts` | 14 | `log` ×9, `warn`, `error` ×4 | `[slot:dragon-run]`, `[slot:gate]` |

**CLI programs: 38.**

- `tools/math-validate`: 9.
- `tools/slot-deploy`: 8.
- `tools/lambda-local`: 11.
- The golden's `print-golden.ts` and `golden.test.ts`: 10.

**Five findings:**

1. **There was no `[autoplay]` `console.info`.** The brief listed one, but nothing in `client/src` logs
   with that prefix. The conventions in use were `[fsm]`, `[events]`, `[game]`, `[main]`,
   `[session]`, `[lobby]`, `[topbar]`, `[debug]`, `[platform]` and `[slot:…]`. They disagreed about
   prefix, level and whether a line printed in production.
2. **Several lines printed in PRODUCTION**, unguarded:
   - §10.2's `[fsm] ignored …` (`console.debug`);
   - the inert top-bar buttons (`console.log`);
   - every client error;
   - §12.4's two "logged in production" faults (`assertIsRow`, `[events]`).

   A logger that strips everything in production would have deleted the last two, which is a behaviour
   change. So the client logger has two paths (ruling 1, below).
3. **The slot service never sees a `clientRoundId`.** `SlotSpinRequest` is
   `{schemaVersion, betLevel, forcedOffsets?}`: step 14's boundary, "no round id". The brief's "the id
   already flows through the slot service" was not true.
4. **The platform's `SETTLED` line was the only round-level server output**, and steps 22–23 summed it
   to check the money. It had to survive with the default settings.
5. **ARCHITECTURE §10.2 quotes the transport verbatim**:
   `` console.debug(`[fsm] ignored ${event} in ${this.state}`) ``. That divergence is recorded as debt
   59 (§5).

### The owner's four rulings on the sweep

| question | ruled |
|---|---|
| Where does the one server logger live? | **`packages/server-log` (`@rfs/server-log`)**, server-only, imported by both services. Still two loggers, client and server, with no package shared between those two. |
| What does a service print with no `LOG` set? | **`boot,round`: exactly today's terminal.** The banner, the gate and the SETTLED line. Everything new is opt-in. Errors always print. |
| Does the slot service learn the `clientRoundId`? | **No.** Its `rng` line prints the seed and stops, and the platform's `round` line prints the same seed and stops beside the id. They pair by eye with no new field crossing step 14's line. |
| The CLI programs? | **Left alone.** Their console output IS the program: a validator's report, a deploy listing, a test's message. It is not observation of a running system. |

---

## 1 · THE BRIEF'S THREE RULINGS, AS BUILT

### 1 · Two loggers, not a shared package

| file | lines | shape |
|---|---|---|
| `client/src/core/log.ts` | ~120 of code | CSS-styled channel tags; payloads folded behind `console.groupCollapsed`; `window.log` controls kept in `localStorage`. |
| `packages/server-log/src/index.ts` | ~70 of code | Plain `[platform] round  [b00e4d10] …` lines a terminal greps; channels from the `LOG` env var. |

Both files say why there are two: the only thing they share is the network, seen from opposite ends.
Both are longer than the brief's ~60 lines. The client's extra length is the controls (§3) and the
fail-safe described below.

**Two paths in each.**

- **Channels** are filterable. On the client they are development-only.
- **`log.error` / `log.warn`** are never filtered and survive production builds. Their text is
  unchanged, and callers keep their own prefixes (`[platform]`, `[game]` …).

So a silenced channel can never hide a fault, and §12.4's "logged in production" still holds.

**An instrument must not be able to crash what it watches.** Both loggers call the line's thunk inside
a `try`. A line that throws while it is built is reported (`[log] a reels line threw while it was being
built, and was dropped`) and goes no further. The caller carries on exactly as it would with the channel
off. Test E shows it.

### 2 · Log at the seams, not at every function; `trace` carries the hot path

**Client channels**

| channel | default | what it logs | where | reach for it when… |
|---|---|---|---|---|
| `net` | **on** | `→` every request (route, `[id]`, level, FORCED). `←` every answer: status, ms, `[id]` and a one-line **summary of the payload's shape**, with the whole object behind `groupCollapsed`. `✗` no answer, refused or ABANDONED. | `core/http.ts` (the one network seam) + `core/netSummary.ts` | …you want to know what the server actually said |
| `fsm` | **on** | Every accepted transition `FROM --EVENT--> TO`, and every ignored event (§10.2's line, byte-identical) | `core/fsm/SpinFsm.ts` | …a button did nothing, or the machine went somewhere odd |
| `spin` | **on** | The round's life: press (level, predicted debit, watchdog), result (stops, win, ms), landing, resolved, FAILED, recovering, each recovery ask and its outcome, late landing, snap-back | `game/GameScreen.ts`, `game/Recovery.ts` | …you want the story of one round |
| `scene` | **on** | Entering and leaving the lobby and the game, the three loads, teardown (with any round abandoned), and the `?debug=layout` / `?debug=fsm` reports | `GameScreen.ts`, `LobbyScreen.ts`, `ui/debugOutline.ts`, `ui/FsmOverlay.ts` | …a screen did not come up or did not go away |
| `reels` | off | `start`, `landOn` with the five scheduled landings, `requestStop` (or "the slam waits for the result"), each reel landing, `snapBack` | `game/ReelSpin.ts` | …the reels landed in the wrong place or at the wrong time |
| `present` | off | Stage A (total, lines, cells lit, the balance it commits), each phase change, every Stage B line (number, symbol × count, win, cells), loss messages, notices, autoPause → PRESENTATION_DONE, the win cleared | `game/WinPresentation.ts` | …a win showed the wrong thing |
| `money` | off | Each prediction (`balance − bet`), each server balance (and the prediction it dropped), each pill rollup (target, credit or debit, ms) | `ui/topbar/TopBarModel.ts`, `TopBarPixiView.ts` | …the number on the bar looked wrong |
| `input` | off | Each gesture on SPIN and the event it resolved to, the bet stepper (and refusals), the three inert top-bar buttons | `GameScreen.ts`, `ui/topbar/TopBarController.ts` | …a press did something you did not expect |

**`trace`** is a second level per channel, off by default.

- **`reels.trace`** prints the five positions on every frame.
- **`present.trace`** prints the phase, its age and the frame's delta on every frame.

Both are checked with `if (import.meta.env.DEV && log.reels.tracing)` BEFORE the thunk is built, so a
frame with trace off allocates nothing.

**Server channels**

| channel | default | what it logs | where |
|---|---|---|---|
| `boot` | **on** | The banner, the §9.3 ceiling, the gate, and which log channels are on | both services' `index.ts`, `gate.ts` |
| `round` | **on** | `OPEN`, `REPLAY`, `REFUSED 409` (the fence; already open), `RELEASED` with its reason (every one of the eight exits), `SETTLED` (the old line, now carrying `[id]`), and every recovery query's answer, including "the id is now FENCED" | `slot/spinProxy.ts`, `slot/roundQuery.ts` |
| `http` | off | Every request in and out: method, path, status, ms (and `[id]` for `/round`) | both services' `index.ts`, and `lambda.ts` |
| `wallet` | off | Every debit and credit, with the balance before and after | `slot/spinProxy.ts` |
| `rng` | off | The seed and the stops it produced, or `FORCED [...]` | `games/dragon-run/service/src/spin.ts` |

### 3 · Every line that belongs to a round carries its `clientRoundId`

Its first 8 characters, in brackets, appear on every `net`, `spin`, `round` and `wallet` line, on both
sides. Test B shows Chrome's `[908f8737]` beside the platform's `[908f8737]`. The slot service is
matched on the seed, as ruled.

---

## 2 · THE CONTROLS — copy and paste

**Client, in the Chrome console.** Settings survive a reload (`localStorage` key `rfs.log`).

```js
window.log.help()
```
```js
window.log.channels()
```
```js
window.log.only('net', 'fsm')
```
```js
window.log.all()
```
```js
window.log.trace('reels')
```
```js
window.log.trace('reels', false)
```
```js
window.log.off()
```
```js
window.log.defaults()
```

On a fresh browser `net`, `fsm`, `spin` and `scene` are on; everything else is off, and every trace is
off. `defaults()` is one addition to the brief's list: it is the way back.

**Server, by environment variable.** Unset means `boot,round`.

```bash
LOG=http,round,wallet pnpm platform
```
```bash
LOG=all pnpm slot:debug
```
```bash
LOG=off pnpm slot
```
```bash
LOG=all,round.trace pnpm platform
```

The banner's last `boot` line states what is on. An unknown name is listed there as IGNORED, never
silently dropped. Errors print whatever `LOG` says.

---

## 3 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `client/src/core/log.ts` | **The client logger.** *Today:* eight channels with `trace`, thunks checked before they are built, `log.error`/`log.warn` always on, `window.log` controls in development only. *Later:* every step's client lines. *Why its own file:* the kernel's one place for "how a line is printed", so no file chooses a console method again. |
| `client/src/core/netSummary.ts` | **"What kind of packet is this?"** *Today:* `describeRequest` / `describeReply` / `describeNoReply`, a one-line summary per payload shape, **detected from the payload's own fields, never from the route that was called**. Anything unrecognised is called UNRECOGNISED with its keys. *Later:* one branch per new payload shape. *Why its own file:* what a `SlotConfig` looks like belongs neither to the transport nor to the logger. |
| `packages/server-log/` (`package.json`, `tsconfig.json`, `src/index.ts`) | **The server logger.** *Today:* `createLogger(service)` → five channels with `trace`, plus `error`/`warn`; `LOG_SUMMARY` for the banners. *Later:* every step's server lines. *Why a package:* two server processes import it and cannot reach each other's files. It is server-only (it reads `process.env`). |

### Changed files

**What changed, why, and what would have broken otherwise.** Behaviour is unchanged in every row: each
adds lines or re-routes a line with its text kept.

| file | what changed |
|---|---|
| `client/src/core/http.ts` | `net` lines around the one `fetch`: request, answer (with payload), no-answer. **The success line is OUTSIDE the `try` around `JSON.parse`**, so nothing the logger does can be mistaken for a bad body. |
| `client/src/core/fsm/SpinFsm.ts` | `fsm` line per accepted transition. The ignored line and the disposed line are routed through `fsm` with **the template byte-identical**. `assertIsRow`'s production `console.error` → `log.error`, same text. |
| `client/src/game/GameScreen.ts` | `spin` lines (press, result, late reply after leaving, landing, landed, resolved, FAILED, recovering, SETTLED, UNKNOWN), `scene` (enter, all three loaded, leave), `input` (gesture → event, bet step or refusal). Its 8 `console.warn`/`error` → `log.warn`/`log.error`, same text. |
| `client/src/game/Recovery.ts` | An optional third parameter `clientRoundId` (for the log only; nothing reads it), and a `spin` line per ask and per scheduled retry. |
| `client/src/game/ReelSpin.ts` | `reels` lines at start, landOn, requestStop, snapBack and each reel's landing; the guarded per-frame `reels.trace`. |
| `client/src/game/WinPresentation.ts` | `present` lines at Stage A, every phase change, every Stage B line, loss, notice, PRESENTATION_DONE, end; the guarded `present.trace`. |
| `client/src/ui/topbar/TopBarModel.ts`, `TopBarPixiView.ts` | `money` lines at each prediction, each server balance, each pill rollup. |
| `client/src/ui/topbar/TopBarController.ts` | The three inert-button `console.log`s → the `input` channel. **They are off by default now**, and absent from production builds. |
| `client/src/ui/debugOutline.ts`, `ui/FsmOverlay.ts` | `console.info` → `scene` (on by default, so `?debug=layout` still reports); the stale-asset `console.warn` → `log.warn`. The overlay's text no longer says the ignored events go to `console.debug`. |
| `client/src/main.ts`, `core/session.ts`, `lobby/LobbyScreen.ts`, `lobby/LobbyDomView.ts`, `game/payloadEvents.ts` | `console.error`/`warn` → `log.error`/`log.warn`, same text. The lobby gains two `scene` lines. |
| `services/platform/src/index.ts` | `http` line per request (a `finish` listener: it changes nothing about the answer); the banner on `boot`, plus the `LOG_SUMMARY` line; errors through `log.error`. |
| `services/platform/src/slot/spinProxy.ts` | `round` lines (OPEN, REPLAY, both 409s, SETTLED with `[id]`). **The eight `rounds.release` calls go through one local `releaseRound(why)`**: release first, then a RELEASED line with its reason (a mechanical substitution). `wallet` lines for debit and credit. Errors through `log.error`. |
| `services/platform/src/slot/roundQuery.ts` | A `round` line for each answer: UNKNOWN ("the id is now FENCED"), SETTLED, OPEN. |
| `services/platform/src/slot/configProxy.ts`, `wallet/balanceQuery.ts` | Errors through `log.error`. |
| `games/dragon-run/service/src/index.ts`, `gate.ts` | Banner and gate pass on `boot`; `http` per request; faults (including "THE MATH IS INVALID") through `log.error`, always printed. |
| `games/dragon-run/service/src/spin.ts` | One `rng` line per spin: seed → stops, or FORCED. |
| `games/dragon-run/service/src/lambda.ts` | One `http` line per invocation. |
| `games/dragon-run/service/test/golden.test.ts` | `packages/server-log/` added to the golden's module allow-list (`spin.ts` now imports it), and "two packages" → "workspace packages". **Golden hash unchanged.** |
| `services/platform/package.json`, `games/dragon-run/service/package.json`, `pnpm-lock.yaml` | The `@rfs/server-log` workspace dependency. |

---

## 4 · ACCEPTANCE — raw output

### A · Logging costs nothing when off and changes nothing when on

**The harness.**

- Dev build, the Browser pane hidden, the clock driven with `motion.manual(true)` and `motion.step`.
- Forced offsets from `pnpm slot:debug`.
- Each mode on a fresh page, so step 21's fitter caches start empty.
- **BEFORE** is the unmodified client, measured before any file imported the logger.
- **OFF** is `window.log.off()`. **ON** is `window.log.all()`: all eight channels, no trace.

| measurement | BEFORE | OFF | ON |
|---|---|---|---|
| **step 21 I**, first 940,000 rollup | 32 ticks · formatCoins 62 · fitText 2 · hold 0/0 · 3 Stage B lines 0/0 | **same** | **same** |
| step 21 I, second rollup | 32 ticks · formatCoins 62 · fitText 0 · 0/0 · 0/0 | **same** | **same** |
| **step 16 I**, across a spin | 206 samples · display-object counts seen [94] · sprite counts seen [35] · uid union 20 · blurred max 35 · at rest 10 uids, 0 blurred, before and after · grid == payload | **same** | **same** |
| **step 20 H**, before the spin, Stage A start (lit 9 rolling), end of roll (9 holding), end of hold (3 cycling), and 3 full Stage B passes of 9 lines | objects 95 · sprites 72 · pool 15/1 at every row | **same** | **same** |
| **step 22 A**, 100 autospins | (step 23: exact) | presses 100 · POSTs 100 · settled 100 · 51,940,000 − 2,000,000 + 10,700,000 = **60,640,000** = server = client · predictions = balanceAfterBet 100/100 · round queries 0 | presses 100 · POSTs 100 · settled 100 · 51,940,000 − 2,000,000 + 10,160,000 = **60,100,000** = server = client · 100/100 · 0 |
| 7 × 11 matrix | 77 · 13 accepted · 64 ignored · transitionCount 13 | **same** | **same** |
| `assertIsRow` fires | — | **0** (20 autospins + the matrix, on a page with the watcher installed) | **0** |
| bytes/frame, 6,000-frame windows ×3 (rest · spinning) | 12.6 · 76.8 / 8.6 · 224.0 / −9.6 · −55.0 | 22.4 · 158.1 / −143.1 · −53.5 / 26.1 · 63.2 | 21.7 · −25.2 / 28.2 · 84.8 / −140.0 · 84.5 |

**No count moved**, so no line came out.

The absolute numbers are not steps 16 and 20's (94 vs 70 display objects, 72 vs 69 sprites): steps
21–23 added objects since. Each test's claim is constancy within one run, and it holds in all three
columns. The two 100-spin totals differ only because the spins are random. Both started at 51,940,000
because every measurement spin before them is forced.

**Bytes per frame cannot resolve the question here, and that is reported rather than smoothed over.**
The instrument is `performance.memory.usedJSHeapSize`, coarse without Chrome's precise-memory flag and
dominated by GC. Two 1,200-frame baseline runs swung from −136 to +560 bytes a frame, and 6,000-frame
windows still swing ±150, the same band in all three columns. Step 16's 143.7 / 143.2 / 144.1 cannot be
reproduced with it. The "costs nothing" claim therefore rests on what can be shown exactly: **test E**
(a disabled channel builds nothing) and the hot-path guard (a frame with trace off never reaches the
call).

### B · A full round, read from the console

The console mirrored as text: the `%c` styling stripped, and `▸` marking a folded payload.

**One winning spin at the default channels** (`net`, `fsm`, `spin`, `scene`):

```
  fsm     IDLE --SPIN_PRESSED--> SPINNING
  spin    [908f8737] press · level 2 · 20,000 predicted off the bar · reels started · request sent · watchdog 8000 ms
  net     → POST /slot/dragon-run/spin  [908f8737]  level 2  FORCED [25,23,26,19,18]
▸ net     ← 200 POST /slot/dragon-run/spin  43 ms  [908f8737]  SpinResult  round r_18c8255b · stops [25,23,26,19,18] · win 940,000 · events 9 · afterBet 49,980,000 · bal 50,920,000
            {"schemaVersion":1,"roundId":"r_18c8255b-01dc-406f-9ee7-523aadd84aff","reelStops":[25,23,26,19,18],"totalWin":…
  spin    [908f8737] result after 46 ms · stops [25,23,26,19,18] · win 940,000 · 9 events → READY_TO_STOP
  fsm     SPINNING --READY_TO_STOP--> STOPPING
  spin    [908f8737] landing on [25,23,26,19,18]
  spin    [908f8737] reels down → REELS_LANDED
  fsm     STOPPING --REELS_LANDED--> EVALUATING
  spin    [908f8737] resolved · win 940,000 over 9 lines · balanceAfterBet 49,980,000 → balance 50,920,000
  fsm     EVALUATING --WINS_FOUND--> PRESENTING
```

**The same spin at `window.log.all()`**, pressed from the previous win's Stage B:

```
  fsm     PRESENTING --SPIN_PRESSED--> SPINNING
  present ended in none · the win is cleared             ← a logger bug: fixed, see below
  money   prediction 50,900,000 = 50,920,000 − bet 20,000 (shown, not kept)
  money   pill rollup → 50,900,000 · debit 250 ms
  reels   start · from [25,23,26,19,18] · timeScale 1
  spin    [9a5a9ff0] press · level 2 · 20,000 predicted off the bar · reels started · request sent · watchdog 8000 ms
  net     → POST /slot/dragon-run/spin  [9a5a9ff0]  level 2  FORCED [25,23,26,19,18]
▸ net     ← 200 POST /slot/dragon-run/spin  13 ms  [9a5a9ff0]  SpinResult  round r_e43e1da5 · stops [25,23,26,19,18] · win 940,000 · events 9 · afterBet 50,900,000 · bal 51,840,000
  spin    [9a5a9ff0] result after 14 ms · stops [25,23,26,19,18] · win 940,000 · 9 events → READY_TO_STOP
  fsm     SPINNING --READY_TO_STOP--> STOPPING
  spin    [9a5a9ff0] landing on [25,23,26,19,18]
  reels   landOn [25,23,26,19,18] at t 48 · profile · lands at [1400, 1900, 2400, 2900, 3400]
  reels   reel 1 landed · wall 1408 ms
  reels   reel 2 landed · wall 1904 ms
  reels   reel 3 landed · wall 2400 ms
  reels   reel 4 landed · wall 2912 ms
  reels   reel 5 landed · wall 3408 ms
  spin    [9a5a9ff0] reels down → REELS_LANDED
  fsm     STOPPING --REELS_LANDED--> EVALUATING
  money   server balance 50,900,000 (model had 50,920,000, prediction 50,900,000 dropped)
  spin    [9a5a9ff0] resolved · win 940,000 over 9 lines · balanceAfterBet 50,900,000 → balance 51,840,000
  fsm     EVALUATING --WINS_FOUND--> PRESENTING
  money   server balance 51,840,000 (model had 50,900,000)
  money   pill rollup → 51,840,000 · credit 500 ms
  present Stage A · total 940,000 · 9 lines · 9 cells lit · rolling 500 ms · balance → 51,840,000
  present Stage A rollup done · holding 400 ms
  present Stage B 1/9 · line 1 · 10 ×3 · win 40,000 · cells [0,1] [1,1] [2,1]
  present Stage B 2/9 · line 2 · K ×5 · win 300,000 · cells [0,0] [1,0] [2,0] [3,0] [4,0]
  present Stage B 3/9 · line 8 · K ×3 · win 40,000 · cells [0,0] [1,0] [2,1]
```

**The same two rounds in the terminals** (`LOG=all pnpm platform`, `LOG=all pnpm slot:debug`). Each
Chrome `[id]` is on every platform `round` and `wallet` line:

```
[platform] round  [908f8737] OPEN r_18c8255b-01dc-406f-9ee7-523aadd84aff · dragon-run · level 2 · FORCED [25,23,26,19,18] · asking the slot service
[platform] wallet [908f8737] debit 20,000 · 50,000,000 → 49,980,000
[platform] wallet [908f8737] credit 940,000 · 49,980,000 → 50,920,000
[platform] round  [908f8737] r_18c8255b-01dc-406f-9ee7-523aadd84aff SETTLED · dragon-run · bet 20000 · win 940000 · stops [25,23,26,19,18] · FORCED [25,23,26,19,18] (§8.7, no seed)
[platform] http   POST /slot/dragon-run/spin → 200 · 12 ms
[platform] round  [9a5a9ff0] OPEN r_e43e1da5-1ca0-439f-b4dc-8a2514b1809e · dragon-run · level 2 · FORCED [25,23,26,19,18] · asking the slot service
[platform] wallet [9a5a9ff0] debit 20,000 · 50,920,000 → 50,900,000
[platform] wallet [9a5a9ff0] credit 940,000 · 50,900,000 → 51,840,000
[platform] round  [9a5a9ff0] r_e43e1da5-1ca0-439f-b4dc-8a2514b1809e SETTLED · … · win 940000 · …
[platform] http   POST /slot/dragon-run/spin → 200 · 6 ms

[slot:dragon-run] rng    FORCED [25,23,26,19,18] · §8.7, no seed · level 2
[slot:dragon-run] http   POST /slot/dragon-run/spin → 200 · 4 ms
```

**A ROLLED spin, which is how the slot service pairs, by seed:**

```
Chrome    spin    [a18ec2a6] result after 48 ms · stops [24,16,12,6,6] · win 0 · 0 events → READY_TO_STOP
platform  round  [a18ec2a6] r_e47735a8-… SETTLED · dragon-run · bet 20000 · win 0 · stops [24,16,12,6,6] · seed ffcdc0b0938303650815c8ffdc614270
slot      rng    seed ffcdc0b0938303650815c8ffdc614270 → stops [24,16,12,6,6] · level 2
```

**What this run found, and how it was handled.** The `present ended in none` line above is wrong: the
win was cycling. `end()` resets the phase before the line was built. **It was the logger's own bug, not
the game's**, so fixing it is not "fixing a bug the instrument found". `end()` now captures the phase
first and the line reads `ended in cycling`. Nothing else the logs showed was a defect.

### C · A failure, read from the console — step 23's A1

The spin's reply is held after the platform has settled it. The default channels:

```
  fsm     IDLE --SPIN_PRESSED--> SPINNING
  spin    [d050e398] press · level 2 · 20,000 predicted off the bar · reels started · request sent · watchdog 8000 ms
  net     → POST /slot/dragon-run/spin  [d050e398]  level 2  FORCED [25,23,26,19,18]
  spin    [d050e398] FAILED: timeout after 8001 ms → REQUEST_FAILED (the reels keep turning)
  fsm     SPINNING --REQUEST_FAILED--> ERROR
  fsm     ERROR --RECOVER--> RECOVERING
  spin    [d050e398] recovering — asking the platform what happened to this round (GET /round)
  net     → GET /round  [d050e398]
  net     ✗ POST /slot/dragon-run/spin  8004 ms  [d050e398]  ABANDONED by the caller (the request was aborted)
▸ net     ← 200 GET /round  8 ms  [d050e398]  RoundState  [d050e398] SETTLED · bal 50,900,000
  spin    [d050e398] recovery: ask #1 (at 0 ms) → SETTLED
  spin    [d050e398] recovery: SETTLED after 8012 ms · the round happened · stops [25,23,26,19,18] · win 940,000 → RESULT_FOUND, landing late
  fsm     RECOVERING --RESULT_FOUND--> STOPPING
  spin    [d050e398] landing on [25,23,26,19,18] — LATE, from recovery
  spin    [d050e398] reels down → REELS_LANDED
  fsm     STOPPING --REELS_LANDED--> EVALUATING
  spin    [d050e398] resolved · win 940,000 over 9 lines · balanceAfterBet 49,960,000 → balance 50,900,000
  fsm     EVALUATING --WINS_FOUND--> PRESENTING
```

```
[platform] round  [d050e398] OPEN r_a75013f4-… · dragon-run · level 2 · FORCED [25,23,26,19,18] · asking the slot service
[platform] wallet [d050e398] debit 20,000 · 49,980,000 → 49,960,000
[platform] wallet [d050e398] credit 940,000 · 49,960,000 → 50,900,000
[platform] round  [d050e398] r_a75013f4-… SETTLED · … · win 940000 · …
[platform] http   POST /slot/dragon-run/spin → 200 · 6 ms           ← the reply the client never received
[platform] http   OPTIONS /round → 204 · 0 ms · [d050e398]
[platform] round  [d050e398] query → SETTLED r_a75013f4-… · the stored result goes back · balance 50,900,000
[platform] http   GET /round → 200 · 1 ms · [d050e398]
```

**It reads as a story**, and it is the step 23 story without a debugger.

1. The press.
2. Silence.
3. The 8,001 ms timeout.
4. The abandon.
5. The question: "what happened to `d050e398`?"
6. The platform's answer, from its stored record: it SETTLED.
7. The late landing.

The `GET /round` is printed before the `✗ ABANDONED` line. That is step 23's ruled order: the watchdog
fails the round, and only then aborts the fetch. It is not a channel problem.

### D · The controls work and survive a reload

```
window.log.channels()          fresh browser → net on · fsm on · spin on · scene on · reels/present/money/input off
window.log.only('net','fsm')   → net on · fsm on · everything else off
window.log.only('nett')        → [log] no channel named nett. Channels: … — nothing changed
window.log.all()               → all eight on
window.log.trace('reels')      → reels "on  + trace"
window.log.trace('reels',false)→ reels "on "
window.log.off()               → all eight off
window.log.defaults()          → net, fsm, spin, scene
window.log.help()              → the eight-line help text (§2)

set: only('net','money') + trace('present') → localStorage "rfs.log" = {"on":["net","money"],"trace":["present"]}
HARD RELOAD (navigation type "reload", uptime 2,523 ms) →
  net on · money on · present "off + trace" · everything else off            ← held
also held across a navigation to /?debug=layout (only('net','spin') → net on, spin on, the rest off)
```

### E · A disabled channel builds nothing, and the proof can fail

The thunk counts its invocations AND throws. The payload thunk does the same.

```
reels OFF:  log.reels(bomb, bombPayload); log.reels.trace(bomb)
            → built 0 · payloadBuilt 0 · threw null · tracing false · errors reported 0
reels ON:   log.reels(bomb)
            → built 1 · threw null · reported: "[log] a reels line threw while it was being built, and was dropped: Error: this line was BUILT"
            log.reels(counting line, counting payload) → counted 2
trace:      `if (log.reels.tracing) log.reels.trace(…)` with trace off → not built; with trace('reels') on → built 1
```

**Made to fail.** `log.ts` was edited to format before checking
(`const early = line(); void early;` above the channel check). The page was reloaded and the same probe
run with `reels` OFF:

```
built 1 · threw "Error: this line was BUILT" · verdict: FAIL — the probe caught a logger that builds before it checks
```

It also shows why the order matters twice over: the sabotaged logger let the throw escape into the
caller. The edit was reverted (`grep -c SABOTAGE log.ts` → 0).

**Server, the same probe:**

```
LOG=off   {"built":0,"threw":null,"counted":0}
LOG=round [probe] [log] a round line threw while it was being built, and was dropped: Error: this line was BUILT …
          [probe] round  a counting line
          {"built":1,"threw":null,"counted":1}
```

### F · Nothing ships

`pnpm --filter @rfs/client build`, the whole production bundle grepped. **The first attempt FAILED this
test, and the failure was the useful part.**

| attempt | entry | log strings in the bundle |
|---|---|---|
| before this session | **43,908** (`index-Cg6EZWfK.js`) | — |
| 1 · the DEV check inside `emit` only | 50,412 | **all of them**: "predicted off the bar" 1, "recovery: ask" 2, "SpinResult  round" 1, "landOn [" 1, "pill rollup" 1, "window.log" 7, "rfs.log" 1 … |
| 2 · every call site `if (import.meta.env.DEV) log.x(…)` | 43,558 | 0 line strings, but the control panel shipped ("window.log" 7, "rfs.log" 1, "channels()" 1) |
| 3 · the controls inside a function called only under DEV | 43,558 | 0, except the eight channel names as dead arguments of a helper |
| 4 · `net: import.meta.env.DEV ? channel('net') : SILENT`, written out per channel | **43,558** | **0** |

**Why attempt 1 failed.**

- Vite 8 bundles with Rolldown. A channel built by `Object.defineProperties` at runtime is opaque to
  it, so it cannot prove the calls empty, and every thunk and its string stays.
- The guard has to be at the call site, where `import.meta.env.DEV` becomes the literal `false` and the
  whole statement is dead. That is step 19's guard, as the brief named.

**The final grep, before → after, whole bundle:**

```
"%cnet" 0→0 · "net.trace" 0→0 · "rfs.log" 0→0 · "window.log" 0→0 · "predicted off the bar" 0→0
"recovery: ask" 0→0 · "SpinResult  round" 0→0 · "UNRECOGNISED payload" 0→0 · "landOn [" 0→0
"Stage B " 0→0 · "pill rollup" 0→0 · "reels down" 0→0 · "a line threw" 0→0 · "entering the lobby" 0→0
`net` `fsm` `spin` `present` `money` `scene` `input` 0→0 · `reels` 1→1 (not the logger's)
"[fsm] ignored" 2→0     ← the old production console.debug, now development-only (debt 59)
"inert in v1"   3→0     ← the inert buttons' old production console.log
"could not open a session" 1→1 · "a listener was about to be told" 1→1 · "the spin result carried an event" 1→1
                        ← the always-on faults, unchanged, as they must be
entry 43,908 → 43,558 bytes · chunks 25 → 25 · all JS 636,014 → 635,878
```

**What remains in production, deliberately.** It is about 150 bytes: one silent no-op channel behind
eight object keys, plus `log.error` and `log.warn`. It is kept as a fail-safe. A future call site that
forgets the DEV guard then does nothing in production instead of throwing
`log.net is not a function`. Pixi's own `%c`, `groupCollapsed` and `font-weight` were in the bundle
before and after, with identical counts.

### G · The old calls are gone

```
grep -rnE "console\.[a-zA-Z]+" client/src services packages games tools   (comments excluded)
  10 client/src/core/log.ts                            ← the client logger
   4 packages/server-log/src/index.ts                  ← the server logger
   4 games/dragon-run/service/test/golden.test.ts      ← test output (ruled: left)
   6 games/dragon-run/service/test/print-golden.ts     ← a CLI's output (ruled: left)
  11 tools/lambda-local/index.ts · 9 tools/math-validate/index.ts · 8 tools/slot-deploy/index.ts   ← CLIs (ruled: left)
```

**§10.2's message, diffed:**

```
HEAD:  307:      console.debug(`[fsm] ignored ${event} in ${this.#state}`);
now:   311:      if (import.meta.env.DEV) log.fsm(() => `[fsm] ignored ${event} in ${this.#state}`);
=> the template is byte-identical (and non-empty on both sides)
ARCHITECTURE.md:1115:    console.debug(`[fsm] ignored ${event} in ${this.state}`)     ← unchanged; debt 59
```

### H · Still true

```
pnpm -r build        exit 0
pnpm lint            exit 0
pnpm test            # tests 58 # pass 58 # fail 0  ·  # tests 3 # pass 3 # fail 0
                     golden: 100,000 spins in 458 ms · spin 1f1cf5f8…b3b984 · maths 55084ce5…5d54c6   (UNCHANGED)
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/    only games/dragon-run/service/ (this pass's lines) · math/ and assets/: 0 changes
the chunk split      entry 43,558 bytes · 25 chunks · "pixi" "holdFill" "rfs-debug-fsm" "evaluateSpin" "winOverlay.frame" "TOTAL BET" all false
regions              lobby 7 · game 21 (now reported on `scene`) · sessionOpens() 1
a win                [25,23,26,19,18] → PRESENTING · 940,000 · shown 50,920,000 = server
a loss               [5,4,7,6,2] → IDLE · "GOOD LUCK" · 50,900,000 = server
STOP                 tap, tap → STOP_PRESSED · landsAt 675.512 ×5, spread 0 · grid == payload
turbo                timeScale 0.71 · reel 5 lands at 2,416 ms wall (step 21: 2,416)
autoplay             hold → 5 POSTs → tap → off · 51,780,000 = server
ten laps (log.all()) every lap: ticker 4 · shared 7/7 · fsmL 2 · ptr 4 · on exit all nine handles null · canvases 0 · round queries +0 · live 0 · model = platform
pnpm deploy          19 files (was 17): @rfs/server-log joined the package by the closure walk · smoke 200/200/400
```

---

## 5 · DEBT

**Added by this pass:**

| # | item | who owns it |
|---|---|---|
| **59** | **§10.2's CODE BLOCK SHOWS `console.debug`; THE LINE NOW GOES THROUGH THE LOGGER'S `fsm` CHANNEL.** The template is byte-identical (§4 G). Three things differ: (1) the transport; (2) in development it prints at `console.log` (visible at Chrome's default level), where it was Verbose-only; (3) **it no longer prints in production builds** (it shipped before: "[fsm] ignored" 2 → 0). ARCHITECTURE.md was not edited. | **maintenance: an edit of ARCHITECTURE §10.2**, beside 48 (§7.1) and 49 (§13 row 23) |
| **60** | **THE INERT TOP-BAR BUTTONS ARE SILENT BY DEFAULT.** Profile, store and menu used to print "inert in v1" on every press, in every build. They are `input` channel lines now: off by default, absent in production. A press that prints nothing is not a broken button. `window.log.only(…,'input')` shows it. | a note: nobody needs to act |
| **61** | **BYTES-PER-FRAME CANNOT BE RE-MEASURED HERE.** `performance.memory` swings ±150 bytes a frame even over 6,000-frame windows, so step 16's 143.7 / 143.2 / 144.1 cannot be reproduced, and test A's bytes column proves nothing either way. The logger's cost is shown by test E and the hot-path guard instead. A precise counter (Chrome `--enable-precise-memory-info`, or an allocation profile) would close it. | maintenance |

**Extended, not fixed (the brief: "record it, do not fix it"):**

- **58** also lives in the slot service's own `EADDRINUSE` message. It tells the reader
  `lsof -ti:4100 | xargs kill`, which can take the platform down too. That text now travels through
  `log.error`, unchanged.

**Not touched:** every other debt item.

---

## NOT DONE HERE

- No log aggregation, no file output, no remote logging, no levels beyond on and `trace`.
- No step 25, no part 2, no phase 2.
- No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON or the asset manifests.
- No game behaviour changed. Every number in test A is identical across BEFORE, OFF and ON, and the
  golden hash did not move.
