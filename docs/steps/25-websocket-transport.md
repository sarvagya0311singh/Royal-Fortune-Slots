# Step 25 — WebSocket transport

**§14 row 25:** *"One site-wide socket opened at the lobby, carrying lobby and slot traffic.
`SocketSpinSource` replaces `HttpSpinSource`."* Done-when: ***"The swap touches one file and nothing
above the seam changes."***

**Met, and measured rather than asserted.** Both transports stay mounted and one line in `main.ts`
chooses (`?transport=socket`, the default, or `?transport=http`). Test A ran the whole phase-1
acceptance suite through each and printed the two columns. Every behaviour is identical. **Three
differences were found, and all three are named in §5 rather than explained away.** None of them
touches money or what the player sees in a healthy round.

**The step found that row 25's sentence needs a second clause, and built it** (ruling 4). The swap
touches **one file per seam, and there are two seams**: `SpinSource` for slot traffic (step 15) and
`LobbySource` for the session and the catalog (new here, closing debt 17). Nothing above either seam
changes when the transport does.

**Not built here:**
- no heartbeat, ping/pong, idle timeout, connection state machine or reconnect overlay (step 26);
- no round resume and **no reconnection at all**: a dropped socket stays dropped and the player
  reloads (step 27);
- no database (step 28), and no server push of any kind;
- no new rows in `transitions.ts`;
- no edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON, the golden record
  or the asset manifests.

---

## 0 · THE FOUR REPORTS, BEFORE ANY CODE

### (a) `SpinSource` as it stood — five methods, where §7.1 shows three

```ts
join(gameId): Promise<SlotConfig>                                                   // §7.1
requestSpin(betLevel, clientRoundId, abandon?: AbortSignal): Promise<SpinResult>   // §7.1; abandon: step 23
balance(): Promise<number>                                                          // step 22
roundState(clientRoundId, abandon?: AbortSignal): Promise<RoundStateResponse>      // step 23
leave(gameId): Promise<void>                                                        // §7.1
```

Who imports it:
- `game/GameScreen.ts` imports the type and `newClientRoundId`;
- `core/net/HttpSpinSource.ts` implements it;
- `main.ts` constructs the implementation.

The gap is debt 48. ARCHITECTURE.md was not edited.

**A leak the sweep found.** `GameScreen.ts:98` imports `spinSourceStats` **from
`HttpSpinSource.ts`**, by name. A file above the seam reads counters out of one implementation. Owner's
ruling: leave it, and name it (new debt 62, and §5's first difference).

### (b) Debt 17, measured — every HTTP call outside `SpinSource`

| call | asks | when | what had to change to put it on the socket |
|---|---|---|---|
| `core/session.ts` → `POST /session/open` | create a session and wallet; returns `{sessionId, balance}` | once per page load, from `main.ts`, before the router starts | It becomes the socket's first frame. The server binds the session to the connection, so no later frame carries `x-session-id`. It needed a lobby seam, and the platform's inline `openSession` had to come out of `index.ts` so both transports could call it. |
| `lobby/catalog.ts` → `GET /games` | the catalog; no session | **on every lobby mount** (step 05: no cache) | `LobbyScreen` had to be handed a source instead of importing `fetchCatalog`. `catalog.ts` was absorbed into `HttpLobbySource`, the way step 15 absorbed `slotConfig.ts`. |
| `core/assets.ts` → `fetch(manifest / atlas JSON)` | static files from the static host | at boot and on game entry | **Not socket traffic.** The platform does not serve them. Excluded. |

That was the whole list. Every other platform call already went through `HttpSpinSource`.

### (c) What the platform serves — six routes, which become six frame types

| route | request | 200 body | refusals (all `{error, hint?}`) | frame |
|---|---|---|---|---|
| `POST /session/open` | — | `{schemaVersion, sessionId, balance}` | 500 | `session.open` |
| `GET /games` | — | `{schemaVersion, games:[{id,name}]}` | — | `games` |
| `GET /slot/:gameId/config` | `x-session-id` | `SlotConfig` | 401 · 404 · 502 · 504 · 500 | `slot.config {gameId}` |
| `POST /slot/:gameId/spin` | `x-session-id`, `SpinRequest` | `SpinResult` | 400 · 401 · 402 · 404 · 409 · 413 · 502 · 504 · 500 | `slot.spin {gameId, …SpinRequest}` |
| `GET /round?clientRoundId=` | `x-session-id` | `SETTLED` / `OPEN` / `UNKNOWN` | 400 · 401 · 500 | `round {clientRoundId}` |
| `GET /balance` | `x-session-id` | `{schemaVersion, balance}` | 401 · 500 | `balance` |

The deciders already returned a transport-free `{status, body}`. The socket calls the same functions,
replies with the same body, and carries the same HTTP status number. **No new question was invented.**

### (d) The dependency — `ws`, pinned exactly to 8.21.3

- **What it is:** the WebSocket server, in `services/platform` only.
- **Size:** ~150 KB published, 196 KB installed, **zero runtime dependencies**. `bufferutil` and
  `utf-8-validate` are optional peers and are not installed.
- **Version:** 8.21.3 (August 2026) rather than 8.22.0, which was 16 days old.
- **Types:** `@types/ws@8.18.1`, dev only. 8.18.2 was 13 days old.
- **What it replaces: nothing.** Measured: Node 22 has a global WebSocket *client*
  (`typeof WebSocket === 'function'`) and no server. The alternative is hand-writing RFC 6455:
  the handshake, masking, fragmentation and close codes.
- **The browser** uses its own WebSocket and needs nothing.
- **`pnpm deploy` is not involved.** The platform is never a Lambda (§5.1), so that command's
  third-party refusal does not apply.

---

## 1 · THE FOUR RULINGS, AND HOW EACH WAS MET

**1 · Both transports stay mounted, and one line chooses.**
- **The switch:** `?transport=socket` (the default, owner's ruling) or `?transport=http`, read once
  in `main.ts`.
- **Why a query parameter:** the two transports are compared side by side, in two tabs against one
  platform, with no rebuild. A `VITE_` variable is baked in at build time.
- **Debt 2 does not matter:** the router drops the query string on navigation, but the parameter is
  read before the router runs. Only a reload after a navigation falls back to the default.
- **An unknown value** is a `log.error`, and the socket is mounted.

**2 · Request/response only; nothing is pushed.**
- Every server frame is a reply carrying the request's own `id`.
- A frame matching nothing is a `log.warn` fault, not a feature.
- Debt 45 stays open.

**3 · A closed socket looks exactly like a failed request.**
- Every request in flight rejects with an `Error`, as a failed `fetch` does, so every existing
  failure path runs unchanged.
- The 8 s watchdog and recovery's per-ask deadline still measure wall-clock time and still abort
  through step 23's signal. The socket has **no timer of its own**.
- Test D, and `git diff` empty on every file step 23 wrote.

**4 · The lobby gets its own seam, and debt 17 closes.**
- `LobbySource` has `HttpLobbySource` and `SocketLobbySource`, both real on day one.
- **§7.1's sentence becomes:** *one file per seam, two seams, and nothing above either one changes
  when the transport does.* `main.ts` names the implementations. Nothing else does.

**Owner's ruling at the start (test D's conflict).** With no reconnection allowed, a **closed**
socket can never carry recovery's round query. D was run both ways:
- (i) the frame lost on a live socket, which is §7.6(b) exactly;
- (ii) the socket really closed, where recovery asks and fails until the page is reloaded. That is
  the third difference in §5, owned by rows 26 and 27.

**Debt 51, decided: a press does not survive its screen unless its frame has already gone.**
- **How:** `SocketSpinSource.requestSpin` reads the game at the call. After the session wait (a
  microtask even when the session is open), if `leave` has run for that game, **nothing is sent**
  and the promise rejects with the reason.
- **What is not recalled:** a frame already written. It cannot be recalled, and §7.4 makes that
  safe: the round settles, and the left screen's continuation hands the server's balance to the bar
  (step 22).
- **Why not send it:** sending would charge the player for a round nobody will watch, and every
  such round is one more late reply with no ordering (debt 45).
- **HTTP** reaches the same outcome by accident (it throws "called before join"). The socket says
  why. Test F.

---

## 2 · WHAT WAS BUILT

### New files — one line each

| file | what it is |
|---|---|
| `client/src/core/net/Socket.ts` | **The site-wide connection and its pending map.** **Today:** one WebSocket, opened at page load and never reopened. `request(type, payload, abandon?)` resolves with the body on a 2xx and rejects otherwise, in `requestJson`'s terms. It handles the four pending-map cases, writes `net` and `socket` lines, and counts. **Later:** step 26's heartbeat and connection machine own its open/closed life; step 27 resumes across a reconnect. **Why its own file in `core/net/`:** it outlives both screens and sits below both seams. Only `main.ts` constructs it. |
| `client/src/core/net/SocketSpinSource.ts` | **`SpinSource` over the socket — row 25's "one file".** **Today:** the five methods as frames, every reply checked as the HTTP source checks it, and debt 51's ruling. **Later:** unchanged by step 26; step 27's resume asks through `roundState`. **Why a file:** it is the implementation the seam exists to swap. |
| `client/src/core/LobbySource.ts` | **The lobby's seam.** **Today:** `openSession()` and `catalog()`. **Later:** unchanged when a transport changes. **Why in `core/`:** the session is the site's (both screens use it), and `main.ts` mounts the seam before either screen exists. |
| `client/src/core/net/HttpLobbySource.ts` | **`LobbySource` over HTTP.** **Today:** `POST /session/open` and `GET /games`, exactly as before. **Later:** the comparison column, and §7.1's `curl`-reproducible path. **Why:** it absorbed the two requests that sat outside every seam. |
| `client/src/core/net/SocketLobbySource.ts` | **`LobbySource` over the socket.** **Today:** the `session.open` frame (the socket's first, which binds the session) and the `games` frame. **Later:** step 27 may open sessions differently, and this file learns it. **Why:** the second real implementation that justifies the interface. |
| `services/platform/src/socket.ts` | **The socket, server side.** **Today:** `ws` on the platform's own server at `/socket`. Origins are checked like CORS. Each frame is dispatched to the same answer the HTTP route gives and replied to with the request's `id`, the HTTP status and the body. A `session.open` binds its session to the connection. **Later:** step 26's heartbeat and idle timer live here. **Why not `index.ts`:** that file is HTTP. This one is a connection that lives for a page load and remembers one thing. |
| `services/platform/src/answers.ts` | **The six answers, once, for both transports.** **Today:** each asks its decider and turns the impossible exception into the route's own JSON 500, word for word. **Later:** a seventh question is a seventh function here. **Why its own file:** the socket needs the HTTP answers *including the 500s*, and copying six catch blocks would be two copies of every message. |

### Deleted

| file | why |
|---|---|
| `client/src/lobby/catalog.ts` | **Absorbed into `HttpLobbySource.catalog()`.** A catalog request reachable without the seam is one that does not change when the transport does. That was debt 17. |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/contracts/src/index.ts` | The envelope: `SOCKET_PATH`, `SocketRequestPayloads` (six types), `SocketRequest`, `SocketReply` (`id`, `type`, `status`, `payload`), `SocketError`. | Client and server would each invent the frame shape, and a disagreement would fail at runtime instead of at compile time. |
| `packages/server-log/src/index.ts` | A sixth channel, `socket`: open, bound, closed, refused. Opt-in (the owner's ruling that unset `LOG` prints what it printed before). | Connection life would have gone on `http` (it is not a request), or unlogged. |
| `services/platform/src/index.ts` | The five `serve…` functions now call `answers.ts`. `/games` and `/session/open` go through it too. `attachSocket(server, storage)`. One boot line names the socket URL. | The socket would have needed copies of every answer and 500. |
| `services/platform/package.json`, `pnpm-lock.yaml` | `ws@8.21.3` and `@types/ws@8.18.1`, exact, with the argument in `//dependencies`. | No server to accept the socket. |
| `client/src/core/log.ts` | A ninth channel, `socket`, on by default (a handful of lines per page load). | "The connection closed" would have had nowhere to go. |
| `client/src/core/netSummary.ts` | `describeNoReply` takes an optional `reason`, so a socket failure says which thing happened ("socket closed, code 1006", "NOT SENT — left in the same turn"). The header says both transports use it. | Every socket failure would print HTTP's "could not be reached". |
| `client/src/core/session.ts` | `openSession(source: LobbySource)`. The request moved into the sources; the once-per-page counter stayed. | The session would still be HTTP-only: debt 17's first half. |
| `client/src/lobby/LobbyScreen.ts` | Takes a `LobbySource` and asks it for the catalog. **The one edit above the lobby's seam**, see test B. | The catalog would still be HTTP-only: debt 17's second half. |
| `client/src/main.ts` | `?transport=` read once. The socket, the lobby source and the spin source are constructed on it. The DEV handle `window.net` (`transport`, `sourceStats()`, `socket()`). | — this IS the one line. |

---

## 3 · ACCEPTANCE — raw output

**The harness.**
- **The test stack**, on separate ports so the owner's own servers on :4000/:4100/:5173 were not
  touched during the run (they were stopped by LISTEN socket at the end, per the standing rule):
  - platform :4200, run through `tee` so settled rounds could be counted;
  - `SLOT_DEBUG=1` slot service :4300;
  - a client :5273 straight to the platform;
  - a client :5274 behind a **scratch stand-in on :4201** (not in the repo).
- **The stand-in** proxies HTTP and the socket both. Its modes apply to every matching attempt until
  changed:
  - `holdReply`, `dropReply` (for a frame: kill the connection instead of delivering), `swallow`,
    `refuse`;
  - `delay` (reply after N ms);
  - `reverse` (hold a reply until the next passes);
  - `/__kill` (terminate every client socket).
- **What it counts:** spin POSTs and `slot.spin` frames, `/round` requests and `round` frames.
- **The clock:** the Browser pane was hidden, so the spin clock was driven by `motion.step` on an
  interval (48 ms per 16 ms for the autospins, 16 otherwise). The watchdog and recovery use the
  browser's own timers.
- **Test A** is one harness script, run unchanged in a tab at `?transport=http` and then at
  `?transport=socket`.

### A · THE DONE-WHEN — the same suite, both transports, side by side

| test | HTTP | SOCKET |
|---|---|---|
| **100 autospins** — presses / on the wire / settled rounds | **100 / 100 / 100** | **100 / 100 / 100** |
| start → end (server) · client − server | 50,890,000 → 61,790,000 · **0** | 50,640,000 → 64,140,000 · **0** |
| prediction after · pill · balance asks · round queries | null · "61,790,000" · +0 · +0 | null · "64,140,000" · +0 · +0 |
| predictions equal `balanceAfterBet` | 100/100 | 100/100 |
| **settled round plays out late** (`holdReply`, forced win) | `IDLE>SPINNING · SPINNING>REQUEST_FAILED>ERROR · ERROR>RECOVER>RECOVERING · RECOVERING>RESULT_FOUND>STOPPING · STOPPING>REELS_LANDED>EVALUATING · EVALUATING>WINS_FOUND>PRESENTING` · recovery `#1→SETTLED` · landed `25,23,26,19,18` · bar = server · 1 spin on the wire | identical |
| — round queries on the wire for that one ask | **2** | **1** ← §5, difference 2 |
| **unknown round** (`swallow`, forced loss) | `…RECOVERING>NO_ROUND>IDLE` · `#1→UNKNOWN` · server before = after · offsets `5,4,7,6,2` before and after · box "YOUR BET WAS NOT TAKEN" · prediction null | identical |
| **8 s timeout**, timeScale 1.0 | failure after 8,001 ms · transition at 8,002 | 8,005 · 8,006 (see note) |
| **8 s timeout**, timeScale 0.71 | 8,001 · 8,002 | 8,005 · 8,005 (see note) |
| **7 × 11 matrix** | 77 attempts · 13 accepted · 64 ignored · 0 other · `transitionCount` 13 · every state reached | identical, the same 13 rows |
| eleven `SPIN_PRESSED` in one turn | `accepted + 10×ignored` · 1 spin on the wire · ignoredTotal +10 | identical |
| **`assertIsRow` fires / errors / rejections** | **0 / 0 / 0** | **0 / 0 / 0** |
| **step 19's fabricated payload** | Stage B line 1 frames `(222,235)(590,607)(958,421)` · unknown `levelUp` throws in DEV | identical |
| **step 20 test C** | ends `12,345,678`, model `12,345,678` immediately, box `777,777`, `endsOnPayloadBalance` true | identical |
| **step 21 A** | 10¹⁴ → 15.17 / 169.951 | identical |
| **step 21 B** | 99,999,999,999 20/164.688 (not shrunk) · 100,000,000,000 **19.08**/169.931 · … · 10¹⁵ 13.98/169.944 | identical, all ten values |
| **step 21 E** | 0 credit 0/500 ffffff · 150 56,570,000 ffdb6d · 200 jump, flash restarted · 450 68,750,000 ffd24a · 650 69,990,000 fff1c7 · 700 none | identical, all six rows |
| **STOP slam 1** (answer early, STOP at 800) | `1000 ×5`, grid == payload | identical |
| **STOP slam 2** (STOP in the answer's own turn) | spread 0, grid == payload | identical |
| **STOP slam 3** (guard) | FIRED: "…rows left to travel… pool is 7 deep" | identical |
| **hold boundaries** | release at 560 ms → a tap (STOPPING, autoplay false, 1 spin) · hold 680 ms → autoplay true before release, face `auto`, 1 spin by release | identical |
| **turbo from one source** (reel landings, wall ms) | 1.0 `1400 1900 2400 2900 3400` · 0.71 `994 1349 1704 2059 2414` · 0.5 direct `700 950 1200 1450 1700` | identical |
| **ten laps** | `everyLapIdentical` true · in game `ticker 4 shared 7/7 fsmL 2 ptr 4 live 1 canvas 1` · after `handles null · canvas 0 · live 0 · pred null · model==server` · left in `1:IDLE 2:IDLE 3:SPINNING 4:PRESENTING 5:IDLE 6:SPINNING 7:IDLE 8:PRESENTING 9:SPINNING 10:IDLE` · sessionOpens 1 | identical |

**Settled rounds are counted on the platform.** The autospins are the only unforced spins in the run,
so they are the only `SETTLED … seed` lines in `platform.log`: **100 after the HTTP column, 200
after the socket column**, so 100 each. The totals differ because the spins are unforced (random). The invariants
are N/N/N and difference 0.

**A note on the socket column's timeouts and laps, said rather than smoothed over.** The clean socket
run is the second socket run. In it, the two timeout rows first measured **8,103** and **8,994 ms**,
and `laps` stopped with "timeout waiting for spin settled (state STOPPING)".
- **What it was not:** the watchdog is a `setTimeout` that does not know the transport, and the
  first socket run measured 8,000 / 8,008 with ten clean laps.
- **What it was:** the pane had been hidden for over half an hour, rendering every 16 ms. Chrome
  limits a hidden tab's timer CPU, and the delays were exactly that shape. Idle, the same tab timed a
  2,000 ms `setTimeout` at 2,007 ms and ticked 188 of 187 expected intervals.
- **The re-run:** those three items again, in the same tab, gave 8,005 / 8,005 ms and ten identical
  laps. Those numbers are the table's.
- **The lesson for the harness:** timing rows from a long-hidden pane need a re-run before they
  count as a difference.

**The fabricated frames.** Both columns measure `(222,235)(590,607)(958,421)`, the payload's own
cells. That confirms step 24's correction of steps 22–23's record.

### B · NOTHING ABOVE THE SEAM CHANGED — shown

```
$ git diff HEAD --stat
 client/src/core/LobbySource.ts           |  38 ++++         NEW  · the lobby's seam itself
 client/src/core/log.ts                   |  19 +-           AT   · logger (a channel)
 client/src/core/net/HttpLobbySource.ts   |  38 ++++         NEW  · below the lobby seam
 client/src/core/net/Socket.ts            | 317 +++++++     NEW  · below both seams
 client/src/core/net/SocketLobbySource.ts |  36 ++++         NEW  · below the lobby seam
 client/src/core/net/SocketSpinSource.ts  | 187 ++++++      NEW  · below the spin seam
 client/src/core/netSummary.ts            |  19 +-           AT   · the net line's describer, used by both transports
 client/src/core/session.ts               |  32 ++--         AT   · now asks through LobbySource
 client/src/lobby/LobbyScreen.ts          |  29 ++-           ABOVE — the lobby seam ARRIVING (see below)
 client/src/lobby/catalog.ts              |  25 ---           DELETED · absorbed below the seam
 client/src/main.ts                       |  95 ++++++-       AT   · the one line that chooses
 packages/contracts/src/index.ts          |  87 ++++++-       BELOW · the envelope
 packages/server-log/src/index.ts         |  12 +-           BELOW · server
 pnpm-lock.yaml                           |  27 +++           BELOW · ws
 services/platform/package.json           |   8 +-           BELOW · server
 services/platform/src/answers.ts         | 146 +++++        BELOW · server
 services/platform/src/index.ts           | 144 +++---       BELOW · server
 services/platform/src/socket.ts          | 263 +++++++      BELOW · server
 18 files changed, 1353 insertions(+), 169 deletions(-)   (docs excluded)
```

**`LobbyScreen.ts` is the one file above a seam, and it is not a leak.** There was no lobby seam to
stay above. Building one means the screen receives it, exactly as step 15's `GameScreen` lost its
session and gained a `SpinSource`. After this edit the lobby's transport is `main.ts`'s choice alone,
and switching `?transport=` changes no line of it. That is ruling 4's cost and debt 17's closure.
**`GameScreen.ts` did not change**, and the slot side is the half of the claim §7.1 actually made.

**The files that must not change:**

```
$ git diff --stat -- client/src/core/fsm client/src/game/ReelSpin.ts client/src/game/ReelView.ts \
    client/src/game/WinPresentation.ts client/src/game/WinOverlay.ts client/src/core/counter.ts client/src/core/money.ts
(empty)
```

### C · ONE SOCKET, SITE-WIDE

The direct client (:5273), `?transport=socket`. The page's own counters at each step:

```
lobby (load)   path /            socket open · opens 1 · frames 2 · replies 2 · sessionOpens 1
enter game     path /dragon-run  socket open · opens 1 · frames 3 · replies 3 · sessionOpens 1
back to lobby  path /            socket open · opens 1 · frames 4 · replies 4 · sessionOpens 1
enter again    path /dragon-run  socket open · opens 1 · frames 5 · replies 5 · sessionOpens 1
lobby again    path /            socket open · opens 1 · frames 6 · replies 6 · sessionOpens 1
```

Server side (`LOG=socket,http`), for the whole journey, **one** connection from that origin:

```
[platform] socket OPEN #12 · origin http://localhost:5273 · 2 live · 12 opened since start
[platform] http   WS games #2 → 200 · 0 ms
[platform] socket BOUND #12 · session 066ca8c3 · every later frame on this connection is this session's
```

(No later `OPEN` from :5273. The other live connection is the stand-in's upstream for the :5274 tab,
which sends no `Origin`.)

**Debt 17's list, every item, over that socket:**

```
← 200 WS games #2  1 ms  GamesList  1 game(s): dragon-run                 ← GET /games, lobby mount 1
← 200 WS session.open #1  4 ms  SessionOpen  bal 50,000,000                ← POST /session/open
← 200 WS slot.config #3  3 ms  SlotConfig  dragon-run · grid 5×3 · …
← 200 WS games #4  1 ms  GamesList  1 game(s): dragon-run                 ← lobby mount 2
← 200 WS slot.config #5  2 ms  SlotConfig  …
← 200 WS games #6  1 ms  GamesList  1 game(s): dragon-run                 ← lobby mount 3
```

`performance.getEntriesByType('resource')` for that page load: **zero HTTP requests to the platform.**
Note `games #2` answered before `session.open #1`. The replies crossed on their own, and the ids
matched them.

### D · §7.6 STILL WORKS, UNTOUCHED

Every row below is through the stand-in, over the socket.

**(i) The frame lost, the socket alive — §7.6(b) exactly.**

`holdReply`, forced win: the reply is held for ever, and the round has settled.
```
IDLE>SPIN_PRESSED>SPINNING · SPINNING>REQUEST_FAILED>ERROR · ERROR>RECOVER>RECOVERING ·
RECOVERING>RESULT_FOUND>STOPPING · STOPPING>REELS_LANDED>EVALUATING · EVALUATING>WINS_FOUND>PRESENTING
recovery #1 → SETTLED · landed 25,23,26,19,18 (its real offsets) · bar 50,000,000 → 50,920,000 (the server's)
stand-in: "3: held, never delivered" · socket open, 0 rejected
```

`swallow`, forced loss: the request never reaches the server.
```
0–7,053 ms SPINNING, bar 50,000,000 · 8,063 ms IDLE
IDLE>SPINNING · SPINNING>REQUEST_FAILED>ERROR · ERROR>RECOVER>RECOVERING · RECOVERING>NO_ROUND>IDLE
recovery #1 → UNKNOWN · offsets 5,4,7,6,2 before and after (snapped back) · balance 50,000,000 before and after
box "YOUR BET WAS NOT TAKEN"
```

**(ii) The socket really closed — and no reconnection (owner's ruling: show it).**

`dropReply`: the spin is forwarded, and the connection is killed instead of delivering.
```
2,696 IDLE>SPINNING · 2,763 SPINNING>REQUEST_FAILED>ERROR · 2,764 ERROR>RECOVER>RECOVERING
recovery #1 at 0 → failed · #2 at 502 → failed · #3 at 1,504 → failed · #4 at 3,505 → failed … (state RECOVERING)
spin error: "platform: the site's socket to ws://localhost:4201/socket closed (code 1006) with WS slot.spin #3 in flight. No answer can arrive for it now."
socket: rejectedOnClose 1 · refusedClosed 4 · state closed
$ curl -s localhost:4200/balance -H "x-session-id: 293d1e7f-…"   →  {"schemaVersion":1,"balance":50920000}
```
**The round settled and the server holds the money. The client cannot learn that until a reload,**
because nothing reopens the socket. That is §5's third difference.

`swallow` with `scope=all`, three requests in flight, then `/__kill`: the round never reached the
server. The client is stuck the same way, and `curl` shows the balance untouched, `{"balance":50000000}`.

**Step 23's files have no diff:**

```
$ git diff --stat -- client/src/game/Recovery.ts client/src/core/timing.ts client/src/core/SpinSource.ts \
    client/src/core/net/HttpSpinSource.ts client/src/core/http.ts client/src/game/GameScreen.ts \
    client/src/game/ReelSpin.ts client/src/game/WinPresentation.ts client/src/game/GameScene.ts \
    client/src/ui/topbar/TopBarPixiView.ts services/platform/src/config.ts \
    services/platform/src/slot/spinProxy.ts services/platform/src/slot/configProxy.ts \
    services/platform/src/slot/roundQuery.ts services/platform/src/storage/Repository.ts \
    services/platform/src/storage/InMemoryRepository.ts
(empty)
```

### E · THE FOUR PENDING-MAP CASES

**1 · A reply for an abandoned request, and 2 · a reply that never comes in time.** `delay` with
`ms=9000`: the spin's reply comes 1 s after the watchdog.
```
spin  [32a6504b] FAILED: timeout after 8010 ms → REQUEST_FAILED (the reels keep turning)
net   ✗ WS slot.spin #3  8014 ms  [32a6504b]  ABANDONED by the caller (the request was aborted)
net   → WS round #4  [32a6504b]
net   ← 200 WS round #4  7 ms  [32a6504b]  RoundState  [32a6504b] SETTLED · bal 50,920,000
spin  [32a6504b] landing on [25,23,26,19,18] — LATE, from recovery
net   ← 200 WS slot.spin #3  9011 ms  [32a6504b]  SpinResult  round r_43879287 · … · bal 50,920,000  → DROPPED: its caller abandoned it; not delivered
socket: droppedAbandoned 1 · repliesDelivered 3 · unmatched 0
```
The 8-second timeout fired from the existing watchdog. The socket has no timer.

**3 · Out of order.** `reverse`: the spin's reply (#3) is held until the balance's (#4) passes.
```
net   → WS slot.spin #3  [6002ad5e]  level 2  FORCED [25,23,26,19,18]
net   → WS balance #4
net   ← 200 WS balance #4  3 ms  Balance  50,920,000
net   ← 200 WS slot.spin #3  49 ms  [6002ad5e]  SpinResult  … win 940,000 · events 9 · afterBet 49,980,000 · bal 50,920,000
stand-in: "3: held until the next reply passes" · "4: delivered FIRST" · "3: delivered SECOND"
balance() resolved 50,920,000 · requestSpin resolved stops [25,23,26,19,18] · landed 25,23,26,19,18
```

**4 · The socket closes with N in flight.** `swallow` with `scope=all`: spin, balance and a round
query are pending (`pending: 3`), then `/__kill`.
```
balance: REJECTED: platform: the site's socket … closed (code 1006) with WS balance #4 in flight. No answer can arrive for it now.
round:   REJECTED: … with WS round #5 in flight …
spin:    … with WS slot.spin #3 in flight … → REQUEST_FAILED at +103 ms → ERROR → RECOVERING
socket:  rejectedOnClose 3 · state closed
a later balance(): REJECTED AT ONCE: platform: WS balance #10 could not be sent — the site's socket … is closed (code 1006).
```

### F · DEBT 51's RULING, TESTED — press and leave in one turn

`window.spin.press(); window.router.navigate('/')` in one statement:

| | HTTP | SOCKET |
|---|---|---|
| spin counted by the source | 1 | 1 |
| spin on the wire | none | none: `✗ WS slot.spin  0 ms  [5551331f]  NOT SENT — 'dragon-run' was left in the same turn as the press (debt 51 …)` |
| balance asks (failed spin's left-screen ask + teardown's) | 2 | 2 |
| bar / server after | 50,000,000 / 50,000,000 | 50,000,000 / 50,000,000 |

The same outcome both ways. The socket says why; HTTP fails with "called before join" and logs no
`net` line.

### G · THE LOGGER READS THE SAME EITHER WAY — one winning round

```
HTTP    net → POST /slot/dragon-run/spin  [7e4b29b3]  level 2  FORCED [25,23,26,19,18]
HTTP    net ← 200 POST /slot/dragon-run/spin  8 ms  [7e4b29b3]  SpinResult  round r_d92f1edc · stops [25,23,26,19,18] · win 940,000 · events 9 · afterBet 49,980,000 · bal 50,920,000
SOCKET  net → WS slot.spin #4  [b3814b7f]  level 2  FORCED [25,23,26,19,18]
SOCKET  net ← 200 WS slot.spin #4  15 ms  [b3814b7f]  SpinResult  round r_42a40e60 · stops [25,23,26,19,18] · win 940,000 · events 9 · afterBet 49,980,000 · bal 50,920,000
```

The same shape, the same summary (one describer), and the same `[rid]`. Server side, the frame line
uses the same words:

```
[platform] round  [b3814b7f] OPEN r_42a40e60-… · dragon-run · level 2 · FORCED [25,23,26,19,18] · asking the slot service
[platform] wallet [b3814b7f] debit 20,000 · 50,000,000 → 49,980,000
[platform] wallet [b3814b7f] credit 940,000 · 49,980,000 → 50,920,000
[platform] round  [b3814b7f] r_42a40e60-… SETTLED · … · FORCED [25,23,26,19,18] (§8.7, no seed)
[platform] http   WS slot.spin #4 → 200 · 14 ms · [b3814b7f]
```

(Over HTTP the platform's own `http` line is `POST /slot/dragon-run/spin → 200 · 3 ms` with **no**
`[rid]`: that logger reads the id from a query string, and a spin's id is in its body. The frame
line can carry it, because it has the payload. That is pre-existing, not a regression.)

### H · STILL TRUE

```
pnpm -r build                 exit 0
pnpm lint                     exit 0
pnpm test                     # tests 58 # pass 58 # fail 0   (math-engine)
                              # tests 3  # pass 3  # fail 0   (the golden)
pnpm math:validate            31 rules checked, all pass.
the golden hash               UNCHANGED — spin 1f1cf5f8e38f… · maths 55084ce5ba35…, both equal golden.json (this step touches no maths)
verify.py                     PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/             empty
the chunk split               entry index-B1-v5ODK.js 50,139 bytes (17,588 gzip) · 25 chunks (unchanged count)
                              entry: "pixi" "holdFill" "rfs-debug-fsm" "evaluateSpin" "winOverlay.frame" "TOTAL BET" all absent
                              log strings ("WS slot", "socket opening", "describeNoReply") absent: the DEV guards hold
regions                       lobby "all 7 regions agree with their art" · game "all 21 regions agree with their art"
pnpm deploy                   PACKAGED .lambda/dragon-run/ — 19 files, 92,185 bytes
                              invoked from a copy outside the repo: config 200 · spin 200 [6,26,16,16,3] win 40,000 · forcedOffsets 400
socket origins                Origin http://evil.example → HTTP 403 Forbidden, "socket REFUSED" logged · allowed origin → OPEN
```

**The entry grew 6,581 bytes (43,558 → 50,139),** and that is ruling 1's price. The transport is
chosen at runtime, so **both** transports and both lobby sources ship in the entry, along with the
socket's production error sentences. A build that dropped HTTP would get most of it back, and so would
an env-var switch. Both were rejected: the comparison is the point. No Pixi entered the lobby's
chunk.

---

## 4 · WHAT THE `ARCHITECTURE` §7.1 TEXT NOW OWES (debts 48, 49 — evidence attached)

- **The interface block** shows three methods. The code has **five** plus an optional abandon signal,
  and **two implementations** of it now exist (`HttpSpinSource`, `SocketSpinSource`). Debt 48.
- **"The swap touches exactly one file"** is true only per seam. The accurate sentence, measured by
  test A and test B: ***one file per seam, two seams (`SpinSource`, `LobbySource`); `main.ts` names
  the implementations, and nothing above either seam changes when the transport does.***
- **"`leave` closes a subscription"** (step 15's prediction) did not come true. Nothing is pushed,
  so there is nothing to close. `leave` sends nothing on either transport.

ARCHITECTURE.md was not edited. **Debts 17 (now closed), 48 and 49 become one maintenance session**,
with this step's §3 as the evidence.

---

## 5 · THE THREE DIFFERENCES BETWEEN THE COLUMNS — named, not explained away

1. **`window.slotStats().spins` reads 0 over the socket.** `GameScreen` imports its counters from
   `HttpSpinSource.ts` by name, a leak through the seam that predates this step. The harness reads
   `window.net.sourceStats()`, which is the mounted source's. **New debt 62** (owner's ruling: leave
   it; both files are step 23's and must not change).
2. **The HTTP column sends 2 round queries for 1 recovery ask; the socket sends 1.** That is
   Chromium's silent re-send of a GET whose connection was reset, which step 23 recorded and judged
   harmless (`/round` is idempotent). A socket cannot re-send. **Not a defect**, but a real
   transport difference. It also means the HTTP stand-in counts are not the client's counts.
3. **A closed socket never heals; an HTTP outage does.** Over HTTP, a platform that comes back
   answers recovery's next ask. Over the socket, nothing reopens the connection (no reconnection,
   step 27), so recovery asks and fails until the player reloads. The money is never wrong (test
   D(ii): the server holds the settled balance), but the screen stays at CHECKING YOUR SPIN. **New
   debt 66**, owned by rows 26–27.

**Smaller, and named for completeness:**
- debt 51's rejection text differs (one says why, one says "before join");
- `GameScreen`'s recovery `spin` line reads "(GET /round)" over the socket too (**new debt 65**);
- an oversized frame closes the socket (1009) where HTTP answers 413. That is unreachable from the
  client, and noted in `socket.ts`.

---

## 6 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **17** | §7.1's "the swap touches exactly one file" held for slot traffic only; `core/session.ts` and `lobby/catalog.ts` sat behind no seam. | `LobbySource`, two implementations, every item of report (b) over the socket (test C), zero HTTP requests to the platform in a socket page load. The sentence is now "one file per seam, two seams", and §4 carries it to the maintenance edit. |
| **51** | Leaving in the same turn as the press sends no spin; the result is right by an odd route. | Decided deliberately (§1) and tested in both columns (F): a press does not survive its screen unless its frame has already gone. The HTTP source still gets there by its old route, and its message is the old one (smaller difference, §5). |

**Changed by this step:**

| # | item |
|---|---|
| **45** | Unchanged in substance. Still open: the socket pushes nothing, by ruling 2. The reasoning "the socket pushes ordered balances" is now step 26/27's, not 25's. |
| **48** | `SpinSource` has two implementations as well as five methods. §4 above is the evidence for the §7.1 edit. |
| **49** | Unchanged; it waits for the same maintenance session as 48. |

**Carried forward, unchanged:** 1, 2, 3, 4, 5, 7, 8, 9, 12, 14, 15, 16, 18, 19, 21, 24, 25, 28, 29,
30, 31, 33 (open half), 34, 35, 36, 39, 40, 41, 42, 47, 50, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61.
Their text is as in `docs/phase-1-part-1-close.md` §3 and the logging pass. **52–56 were not touched**
(rows 26–28).

**Added by this step:**

| # | item | who owns it |
|---|---|---|
| **62** | **`GameScreen` imports `spinSourceStats` from `HttpSpinSource.ts`.** A file above the seam names an implementation, so `slotStats().spins/configs/balanceAsks/roundQueries` read 0 over the socket. The fix moves the counters to a neutral module (or onto the seam) and changes one import in `GameScreen`. | maintenance (touches two of step 23's files) |
| **63** | **Reply validation is duplicated per transport.** `SocketSpinSource` repeats `HttpSpinSource`'s checks, and the two lobby sources repeat each other's version check. The checks belong at the seam, run once on whatever the transport returned. | maintenance (touches `HttpSpinSource.ts`) |
| **64** | **The default platform origin `http://localhost:4000` is written twice**: `http.ts` (not exported) and `net/Socket.ts`. One env var still moves both. | maintenance (touches `http.ts`) |
| **65** | **`GameScreen`'s recovery log line says "(GET /round)"** whichever transport carries it. A string, not behaviour. | maintenance (a step-23 file) |
| **66** | **A CLOSED SOCKET LEAVES RECOVERY ASKING UNTIL A RELOAD.** Test D(ii). The money is right on the server; the screen says CHECKING YOUR SPIN indefinitely. Over HTTP the same outage heals when the platform returns. | **step 26** (the connection machine and overlay) and **step 27** (reconnect + resume) |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm -r build && LOG=boot,round,socket,http pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm dev
```

Open `http://localhost:5173/`. Stop everything by LISTEN socket (debt 58):

```bash
lsof -ti tcp:4000,4100,5173 -sTCP:LISTEN | xargs kill
```

### 1 · One socket for the whole site
- **Lobby:** with `LOG=socket` on, the platform prints `socket OPEN #1` and `BOUND`. The Chrome
  console shows `socket opening ws://localhost:4000/socket` and `WS session.open #1` / `WS games #2`.
- **The journey:** enter the game, go back, enter again. `window.net.socket()` keeps `opens: 1`, and
  the platform prints no second `OPEN`. The DevTools Network tab shows **no** XHR/fetch to :4000;
  the frames are under the one `socket` request's **Messages** tab.

### 2 · Compare the two transports
Open a second tab at `http://localhost:5173/dragon-run?transport=http`, and play the same spin in
both. With a forced win (`spinSource.debugForceOffsets([25,23,26,19,18])`), the `net` lines differ
only in `POST /slot/dragon-run/spin` versus `WS slot.spin #N`. `window.net.transport` says which
transport is mounted.

### 3 · `curl` still works against a socket session
`window.topBar.sessionId` in the socket tab, then:

```bash
curl -s localhost:4000/balance -H "x-session-id: <that id>"
```

It is the same session the socket bound.

### Things worth trying to break

| try this | what should happen |
|---|---|
| **Restart the platform mid-session** (stop it by LISTEN socket, start it again) | The client prints `socket CLOSED · code 1006 · N in flight → rejected · NOT reopened`. The next spin fails at once → CHECKING YOUR SPIN, and recovery fails every ask (debt 66; and the session is gone anyway, debt 54). Reload: a fresh session, a fresh 50,000,000. |
| Kill the platform **during** a spin | The spin rejects at once (no 8 s wait: the close is news), then the same as above. The round may have settled. That is §7.4: the money is right, and only the screen does not know. |
| `?transport=bogus` | `[main] ?transport=bogus is not a transport…` in red, and the socket is mounted. |
| In `Socket.ts`'s `#onMessage`, look the reply up by **arrival order** (shift the oldest pending) instead of `id` | Test E3: the balance's reply resolves the spin. `requestSpin` gets `{schemaVersion, balance}`, and `SocketSpinSource` refuses it ("answered without reelStops"). |
| In `Socket.ts`'s `#onClose`, delete the loop that rejects in-flight requests | A kill mid-spin waits the full 8 s for the watchdog before anything happens. Correct, but slow: the close is information thrown away. Balance asks after a left screen hang for ever. |
| In `#abandon`, deliver instead of remembering the id (leave the entry in `#pending`) | The late `slot.spin` reply in test E1 resolves a promise whose round recovery already owns. Step 23's identity check in `GameScreen` ignores it, which is the guard you just made load-bearing. |
| In `SocketSpinSource.requestSpin`, remove the `this.#gameId !== gameId` check | Debt 51 flips: press-and-leave sends the spin, the server charges 20,000 for a round nobody sees, and the left screen hands `result.balance` to the bar. Still correct money, but a different ruling. |
| In `services/platform/src/socket.ts`, reply to `session.open` without binding (`this.session = opened` removed) | Every later frame answers 401 "no session". The game screen fails to load its config. |
| From another origin's page (`ALLOWED_ORIGINS` not covering it), open `new WebSocket('ws://localhost:4000/socket')` | Refused before a connection exists. The platform prints `socket REFUSED · origin … → 403`. |

---

## NOT DONE HERE

- **No step 26:** no heartbeat, ping, pong, 15 s / 30 s timers, idle timeout, "reset only by player
  input" rule, connection state machine, blocking reconnect overlay, or "session expired" distinct
  from "connection lost".
- **No step 27:** no reconnection and no resume. A dropped socket stays dropped.
- **No step 28, 29 or 30. No phase 2.** No server push. No new rows in `transitions.ts`.
- **Debts 45, 52, 53, 54, 55 and 56 were not touched.**
- No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md (its footer is still debt 25), the
  math JSON, the golden record or the asset manifests.

**Step 26 is a separate session, and begins only when the owner says so.**
