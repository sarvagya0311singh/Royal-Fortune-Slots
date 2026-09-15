# Step 12 — The slot model

`ARCHITECTURE.md` §13 row 12, §6.6, §12.1, §7.5. **Done when:** *"Enter and leave ten times;
nothing survives, nothing leaks."*

**This step fetches data and holds it. It draws nothing.** The win box still reads
`PRESS SPIN TO PLAY`. No reels, no symbols, no mask, no sprite pool — step 13, and
`git status games/dragon-run/assets/` and `games/dragon-run/math/` are both empty.

**It stayed one step**, but only just: the proxy is four files' worth of change and the client
half is two new files. The split test in CLAUDE.md rule 1 was applied at the point where the
session plumbing appeared — see §1.2 — and the answer was that one `Promise` threaded through one
constructor is not a concern of its own. Recorded so the judgement can be disagreed with.

---

## 0 · THE OWNER'S RULING, AND WHAT IT SETTLED

Step 11 raised three options for where `balance` is added and the owner chose **the platform
proxies and injects**. Four reasons, for the record:

1. §5's diagram is `B → P → S`. The browser never talks to the slot service.
2. §6.6 says the config arrives in ONE response. A client-side merge would make it two.
3. §5.1 puts the wallet in the platform; the slot service touches no player data (§5.2).
4. **DECISIVE:** §13 row 25 replaces browser↔platform HTTP with ONE site-wide WebSocket carrying
   lobby and slot traffic. A browser that also talked to the slot service directly would force
   either a second socket or a hybrid at step 25 — which is what one socket was chosen to avoid.

**The slot service was not touched.** No CORS, no session, no new route. `git diff
games/dragon-run/service/` is empty; the only reason that folder shows as untracked is that step
11 is not committed yet.

---

## What was built

### New files — one line each

| file | what it is |
|---|---|
| `services/platform/src/catalog/slotServices.ts` | **The gameId → address map, and the thing that must not leak.** Exports a FUNCTION and a COUNT, never the record — see §1.3. **Today:** one entry from `SLOT_SERVICES`, defaulting to `dragon-run=http://localhost:4100`. **Later:** Lambda names or API Gateway URLs, same shape. **Why not two more fields on `GameCatalogEntry`:** the catalog is a PRODUCT fact (which games are offered, in what order) and this is an OPERATIONS fact (where the code serving one is running); they change for different reasons, and one of them is public. |
| `services/platform/src/slot/configProxy.ts` | **The proxy's decisions.** Takes `{gameId, sessionId}`, returns `{status, body}`. Identifies the caller, calls the slot service, adds `balance`, and has five distinct failures. **Why separate from `index.ts`:** the same seam the slot service draws — `index.ts` owns the socket, this owns the decision — so step 25 can call it from a socket frame without touching a line of it. |
| `client/src/game/slotConfig.ts` | **The client's fetch**, plus `slotConfigFetchCount()`. **Why under `game/` and not `core/`:** `lobby/catalog.ts`'s test — kernel means "more than one screen needs it", a screen folder means "exactly one does", and the lobby has no use for a paytable. **Why separate from `SlotModel.ts`:** obtaining a payload and holding one are different jobs; the model does not know where its config came from, which is what makes step 25's transport swap invisible to it. |
| `client/src/game/SlotModel.ts` | **§6.6's "the client parks it in a `SlotModel`".** Holds one `SlotConfig`, drops it on `destroy()`, and carries the accounting that makes "nothing survives" measurable. **Why a class rather than a field:** there is something to DESTROY, and a destroyed model answers loudly instead of quietly serving the previous entry's maths. |

### Changed files — what changed, why, and what would have broken

| file | what changed | why, and what breaks without it |
|---|---|---|
| `services/platform/src/index.ts` | One route (`GET /slot/:gameId/config`), one `serveSlotConfig` wrapper, `X-Session-Id` added to `Access-Control-Allow-Headers`, the 404's route list, two log lines. | Without the CORS line the browser refuses the request before the service ever sees it — **measured, §1.2**. Without the route there is no `B → P → S`. |
| `client/src/core/http.ts` | `requestJson` gained an optional third parameter, `headers`. | `GET /slot/:id/config` is the first request that must say who is asking. **It is optional and this file attaches nothing by default** — a transport that silently authenticates makes it impossible to tell by reading a caller whether a route is per-player or public, and `/games` genuinely is public. Its "could not reach" message also gained a sentence about failed preflights, because that failure lands in exactly that branch and looks identical to a dead service. |
| `client/src/game/GameScreen.ts` | A third entry in `Promise.all`; the model created after the frame guard and destroyed in `teardown`; two new constructor parameters; the error box's wording; `window.slot` / `window.slotStats`. | §4 and §5. Without the third entry the config would be a fourth serial wait; without the `teardown` line the maths survives the screen — **measured failing, §4.1**. |
| `client/src/main.ts` | `openSession()` **called** above the route table (still **awaited** at the bottom); the promise and a balance callback handed to `GameScreen`. | A hard refresh straight onto `/dragon-run` mounts the game screen before `POST /session/open` answers. A module-level "current session" lookup would report a MISSING session when the truth is "not yet". |

**Not touched:** `packages/contracts` (`SlotConfig` already existed, declared with no producer at step
11 — this step is its producer and needed no type change), `games/dragon-run/**` (service, math,
assets, all byte-identical), `client/vite.config.ts`, `eslint.config.js`, `package.json`,
`pnpm-workspace.yaml`, `pnpm-lock.yaml` — **no dependency was added; `fetch` is in Node's standard
library and the proxy needed nothing else.**

---

## 1 · THE PROXY

### 1.1 The path — `GET /slot/:gameId/config`, and why not `/games/:id/config`

**Pass-through.** The platform exposes the path the slot service already answers, so the "rewrite"
is one line that prepends an origin:

```ts
const upstream = `${origin}/slot/${request.gameId}/config`;
```

Step 11 built the slot service's path partly on this argument — *a proxy that rewrites paths is a
proxy that can rewrite them wrongly* — and this is that argument being cashed. The consequence
worth having is diagnostic: a `curl` of :4100 and a `curl` of :4000 differ by **one header and one
field**, which makes "is the platform's copy wrong?" a thirty-second question rather than an
afternoon. It is measured that way in test A.

**The alternative, `/games/:id/config`, is defensible and was rejected for two reasons.** It would
make the proxy strip a segment and build a different one — a rewrite, which can be wrong. And
`/games/…` is **already** a meaningful prefix in this system: `client/vite.config.ts` serves a
game's ART under `/games/<id>/assets/**`. Two servers using one prefix for two unrelated things is
a trap for whoever reads a URL without noticing the port.

### 1.2 How the session travels, and what it cost

**A header, `X-Session-Id`.** The cost, stated rather than glossed, and **measured rather than
assumed**:

| | query parameter `?session=…` | header `X-Session-Id` ← chosen |
|---|---|---|
| CORS | none needed — the request stays "simple" | **the platform's `Access-Control-Allow-Headers` must name it** |
| round trips | 1 | **2 on the first call: a preflight, then the GET** |
| where the credential ends up | every access log, browser history, `Referer`, every screenshot of a terminal — **permanently, and retroactively** | request headers only |

**THE PREFLIGHT IS REAL — here it is, from the browser's own network log on first entry:**

```
POST    http://localhost:4000/session/open            → 200
GET     http://localhost:4000/games                   → 200      (no preflight — simple request)
OPTIONS http://localhost:4000/slot/dragon-run/config  → 204      ← the preflight
GET     http://localhost:4000/slot/dragon-run/config  → 200
```

**AND THE `Access-Control-Allow-Headers` LINE IS LOAD-BEARING, proven by removing it.** A stub was
run on :4098 with the platform's exact CORS block minus `x-session-id`, and the same page made two
fetches at the same URL:

```
same URL, header sent      → TypeError: Failed to fetch     (the browser refused; the service never saw it)
same URL, header not sent  → 200 OK
real platform, header sent → 200 OK
```

That is also the answer to "why did `core/http.ts`'s message change": a failed preflight lands in
the `catch` that says *could not reach … is the platform running?*, and the platform **is**
running. The sentence about `Access-Control-Allow-Headers` was added for exactly that.

**What the preflight actually costs.** Measured against a stub that returns identical bytes either
way, 25 calls each, URL varied so Chrome's preflight cache cannot hide it:

```
no header, no preflight   median 0.80 ms   (p10 0.70, p90 1.90)
X-Session-Id, preflighted median 0.90 ms   (p10 0.80, p90 1.20)
                          → +0.1 ms median on loopback
```

**0.1 ms is a loopback number and must not be read as the general cost.** A preflight is one
round trip; on a 100 ms mobile connection it is 100 ms. Two things bound it: it happens **once per
game entry**, not once per request, and **the browser caches it** — three identical preflighted
GETs to one URL produced **one** `OPTIONS`:

```
GET     /cachecheck → 200
OPTIONS /cachecheck → 204     ← one, for three GETs
GET     /cachecheck → 200
GET     /cachecheck → 200
```

**Chosen: the header.** The round trip is paid once, on a boot that already waits on a code chunk
and an asset pack; the log exposure would be permanent.

**An unknown or missing session fails loudly** — no retry, no fallback balance, no anonymous
default. Test B.

### 1.3 The gameId → address mapping, and how it is kept off the wire

The platform now has to know that `dragon-run` is at :4100. **That must not reach the browser**,
and "absent from `GamesListResponse` today" is not good enough — a field nobody added yet is one
edit away from existing. Three things make it structural, in decreasing order of how much they
actually bite:

1. **THE MODULE EXPORTS A FUNCTION, NOT A RECORD.**

   ```ts
   const ADDRESSES: ReadonlyMap<string, string> = new Map(…);          // module-private
   export function slotServiceOrigin(gameId: string): string | undefined
   export function slotServiceCount(): number
   ```

   You cannot spread a function into a response body and you cannot `Object.entries` one. The
   commonest way a secret reaches a payload — `{ ...entry }` on an object that quietly grew a
   field — **is not available**. It is deliberately awkward: a later step that genuinely needs the
   whole map has to add an export and say why.

2. **THE TYPE LIVES IN THE SERVICE, NOT IN `@rfs/contracts`.** The client imports exactly one
   server-side package. Nothing in it names an address, so putting one on the wire would mean
   first moving a type into the shared package — a visible, reviewable act rather than an accident.

3. **`catalog/games.ts` DOES NOT IMPORT THIS FILE.** Confirmed by grep: the only importers are
   `slot/configProxy.ts` (the origin) and `index.ts` (the count, for one log line). Nothing that
   builds `GamesListResponse` can see an address at all.

**Proved, not asserted — test E.** And the startup banner prints the **count**, not the addresses,
because a banner is a public place:

```
[platform] slot services configured: 1 (addresses deliberately not printed)
```

### 1.4 What the proxy does when things go wrong — five outcomes, five messages

Step 06 established that an error naming the WRONG cause is worse than one naming none. The two
that get confused are *"that game does not exist"* and *"the slot service did not answer"*, and
they have completely different fixes — add a catalog entry, versus start a process. So they are
separated, and the "no address" check runs **before** the wallet read, so a fact about the request
does not depend on the caller's wallet being findable.

All five, plus two more the shape-checks catch, are in test B with raw output.

**NO RETRY, and NO TIMEOUT.** Retry is step 23. The absence of a timeout is a real gap and is
listed as debt item 15 rather than fixed here: a hung slot service holds the proxy's socket open
indefinitely. The failure that actually happens in development — connection refused — fails fast,
which is why this was not worth pre-solving against step 23.

**`schemaVersion` is NOT re-stamped** with the platform's own constant. It is forwarded as the SLOT
service's claim about the maths it just sent. Overwriting it would hide a version skew between the
two services behind a platform that always agrees with itself — and the client's check (§2) is what
makes the field worth carrying.

---

## 2 · THE SLOT MODEL

### 2.1 Where it lives, and which bundle it lands in

`client/src/game/`, and **statically imported by `GameScreen`, so it is in the LOBBY's bundle.**
That is a decision with a price, so here is the price:

```
lobby JS at HEAD (step 11) : 24,403 bytes  (19,355 entry + 5,048 money)
lobby JS at step 12        : 27,174 bytes  (22,126 entry + 5,048 money)
                             ──────────────────────────────────────────
COST                         +2,771 bytes

renderer-side chunks still NOT fetched by `/` : 20 files, 543,236 bytes
```

Both new modules are **Pixi-free** — a type from `@rfs/contracts` and `core/http` between them — so
what the lobby gains is those files' own bytes and no library. §6.1's promise is about the ENGINE
(*"a visitor who never opens a game downloads no game engine"*) and it is untouched: test D shows
`/` fetching two JS files and no renderer chunk.

**The alternative was to put them behind the dynamic import too, and it was rejected because it
would defeat the thing this step is about.** The config fetch must START WITH the chunk and the
pack; a module you cannot reach until a chunk lands is a module whose fetch waits for that chunk.
2,771 bytes buys the parallelism.

### 2.2 The three loads start together

```ts
const [module, pack, config] = await Promise.all([
  import('./GameScene'),
  loadGamePack(this.#gameId),
  this.#session.then((session) => fetchSlotConfig(this.#gameId, session.sessionId)),
]);
if (this.#host !== host) return;
```

**The `.then` in front of the third is not a serialisation.** It waits for the SESSION, not for one
of the other two loads — the request has to name a session and there is nothing to name until
`POST /session/open` answers. On a lobby → game navigation that promise is already resolved and
the wait is a microtask; on a hard refresh onto a game URL it is a real wait and it is the earliest
the request could legally be sent. Starting it inside `Promise.all` is what keeps the boot's total
the MAXIMUM of three waits rather than their sum.

**The session arrives as a promise threaded through the constructor**, not as a module-level
lookup. A lookup would find nothing on a hard refresh onto `/dragon-run` and report a MISSING
session when the truth is "not yet" — the same wrong-cause failure step 06 and step 07 both
recorded. `main.ts` therefore **calls** `openSession()` above the route table and still **awaits**
it at the bottom; those are two different acts and only the second one was ever what the ordering
argument was about. `sessionOpens()` still reads 1.

### 2.3 The model is created AFTER the frame guard, and the order was changed on purpose

The first draft built it above `assertReelFrameSize`. That worked — `teardown` destroys it either
way — but it made the two ways this screen can fail behave differently: a config that never
arrives left NO model, while a stale frame size left one alive on a screen showing an error box.
One rule is better than two, and the rule is **a screen that refuses to render holds no machine**.
Verified against the *other* failure, with the manifest's `game.frame` width changed to 999:

```
lap 1 GAME  err=true canvas=0 | slot live=0 made=0 gone=0 fetch=1 handle=null
lap 1 LOBBY err=false canvas=0 | slot live=0 made=0 gone=0 fetch=1 handle=null
…
lap 5 GAME  err=true canvas=0 | slot live=0 made=0 gone=0 fetch=5 handle=null
lap 5 LOBBY err=false canvas=0 | slot live=0 made=0 gone=0 fetch=5 handle=null
```

`fetch` rises (the request was made) and `made` stays 0 (no model was built) — identical in shape
to the dead-slot-service table in test G.

### 2.4 The error box asserts nothing now, and it had to stop

Step 07 changed this wording once already, after a stale-frame message printed underneath a
sentence confidently blaming a missing asset pack. Step 12 added **four more** causes that have
nothing to do with an asset pack (platform down, slot service down, unknown session, schema skew),
so the surviving assertion — *"Its asset pack was looked for at …"* — became wrong in four new
ways. Entering a game with the slot service stopped would have read:

> Its asset pack was looked for at /games/dragon-run/assets/manifest.json. the slot service for
> 'dragon-run' did not answer

**So the box now carries only the error's own sentence.** Every error that can reach it already
names what it was doing. The addresses that were TRIED, as opposed to the one that failed, moved to
the console line, which can afford to list all three:

```
[game] could not start 'dragon-run'. Three things were asked for:
  asset pack   /games/dragon-run/assets/manifest.json
  slot config  GET /slot/dragon-run/config (via the platform service)
  renderer     the GameScene chunk
The error below says which one did not arrive.
```

### 2.5 `SlotConfig.balance` has a reader — §7.5's second overwriting message

`POST /session/open` was the first. This is the second, and step 14's `SpinResult` is the third;
all three write the same field on purpose.

The screen holds `TopBarViewHost` — two methods and four intents, deliberately narrowed so it
**cannot** reach `TopBarModel`. Rather than widen that narrowing, the one assignment is passed in
from `main.ts`, the file that owns the model:

```ts
return new GameScreen(gameId, assets, controller, session, (coins) => { model.balance = coins; });
```

Proved two ways in test C.

---

## 3 · "THE CLIENT HOLDS NO MATHS FILES" — MEASURED

Greps of the **built** bundle (`client/dist/**/*.js`, all files, not only the entry):

```
paytable      3    reelStrips    0    reelset       3    paylines      1
betLevels     0    defaultLevel  0    WILD          0    PIC1          0    PIC2/3  0

5-symbol runs from a real strip, found in the bundle :  0 of 130
paylines found verbatim                              :  0 of 50
PIC1's row (8 / 20 / 50) in context                  :  0
```

**Every one of the seven remaining hits is a property ACCESS, never data.** In full:

```
function I(e){let t=Object.keys(e.reelset).join("+"),n=Object.keys(e.reelset)[0],
…e.reelset[n]?.[0]?.[0]??"?",i=Object.keys(e.paytable)[0]??"?",a=e.paytable[i],…
…${String(e.grid.rows)} · ${t} · ${String(e.paylines.length)} lines · ${String(e.symbols.len…
```

That is `SlotModel.ts`'s `fingerprintOf`, reading fields of a payload that only exists at runtime.

> **THE GREP CAUGHT SOMETHING, WHICH IS WHY IT IS RUN AND NOT ASSUMED.** The first draft of
> `fingerprintOf` quoted `config.paytable['PIC1']` and the bundle carried `PIC1` twice. That is one
> game's symbol id compiled into the generic game screen — the kernel's rule (*"any `if` naming a
> game is a bug"*) one folder out. It was **fixed, not explained**: the fingerprint now reports the
> FIRST paytable row, whatever that is, so it names no symbol and no game. Which row is first is
> the server's business — step 11 recorded that V8 orders integer-like keys ahead of the rest, so
> for Dragon Run it is `"9"` and this file neither knows nor cares.

**Sourcemaps are off** (Vite's production default; `ls client/dist/assets/*.map` → none), so the two
comments in `client/src/game/slotConfig.ts` that mention `:4100` in prose ship nowhere. Stated
because "the address is not in the client" is a claim about shipped bytes, and prose in a source
file is knowledge, not a leak — but only as long as the maps stay off.

**And the dist tree under a game:**

```
client/dist/games
client/dist/games/dragon-run
client/dist/games/dragon-run/assets
```

`assets/` and nothing else. `math/` has never been there — step 06's plugin is what enforces it.

---

## 4 · "NOTHING SURVIVES" — WHAT IT WAS DEFINED AS

This project has caught four checks that could not fail: the `getbbox()` identity test, the
cleared-framebuffer hash, the audit comparing art to itself, and a listener counter a no-op could
drive negative. So the definition was written down **before** it was measured, and the instrument
was broken on purpose **before** any pass was believed.

**"Nothing survives" = four things, each of which can fail:**

| # | the check | what it proves | what it does NOT prove |
|---|---|---|---|
| 1 | `live = created − destroyed` reads **0** on the lobby, **1** in a game | nothing **deliberately** holds a model after leaving | that the object was reclaimed. It is bookkeeping this code does about itself; a leak through a reference it never hears about would not move it |
| 2 | a destroyed model **throws** when read | the maths is DROPPED, not merely unreferenced — a stale handle cannot serve the previous game's paytable | nothing about memory |
| 3 | `slotConfigFetchCount()` rises by exactly **1 per entry** | the config is re-fetched per entry; **no module-level cache** | nothing about the model's lifetime |
| 4 | the **re-fetch check**: change a paytable value, restart the slot service only, re-enter **without reloading the page**, and the new value is there | the same as 3, end to end, against a real edit | — |

And one instrument that is reported but never used as a pass/fail:

| | the check | why it is asymmetric |
|---|---|---|
| 5 | `collected`, from a `FinalizationRegistry` | **A rising count is trustworthy** — the engine only calls back for an object it really did reclaim. **A zero is worth nothing**: the spec never promises a callback, GC timing is the engine's business, and "not collected" and "not collected YET" are indistinguishable from here. So it is evidence when it moves and never a failure when it does not. |

### 4.1 THE INSTRUMENT, PROVED SENSITIVE FIRST

`this.#slot?.destroy()` was commented out in `teardown` and ten laps were run:

```
baseline LOBBY canvas=0 glLive=0/0  texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=0  made=0  gone=0 fetch=0  handle=null
lap  1 GAME    canvas=1 glLive=2/3  texLive=1 winLive=1{"pointerup":1} kids=2 dom=19 sess=1 | slot live=1  made=1  gone=0 fetch=1  handle=#1
lap  1 LOBBY   canvas=0 glLive=1/3  texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=1  made=1  gone=0 fetch=1  handle=null
lap  5 GAME    canvas=1 glLive=2/7  texLive=1 winLive=1{"pointerup":1} kids=2 dom=19 sess=1 | slot live=5  made=5  gone=0 fetch=5  handle=#5
lap 10 GAME    canvas=1 glLive=2/12 texLive=1 winLive=1{"pointerup":1} kids=2 dom=19 sess=1 | slot live=10 made=10 gone=0 fetch=10 handle=#10
lap 10 LOBBY   canvas=0 glLive=1/12 texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=10 made=10 gone=0 fetch=10 handle=null

final: {"created":10,"destroyed":0,"live":10,"fetches":10,"collected":9}
lap-1 record: {"serial":1,…,"destroyedAt":null,…}
```

**`live` climbs 1 → 10 and `destroyedAt` stays null. The counter can fail.**

**And check 2, which is the one that matters to a player.** Same broken build, a reference kept
across a leave:

```
handle after leaving : null            ← window.slot was still nulled
kept.destroyed       : false
kept.config.gameId   : "dragon-run"
kept.config.paytable.PIC1  : {"3":8,"4":20,"5":50}          ← THE WHOLE PAYTABLE
kept.config.reelset.base[0].slice(0,5) : ["PIC3","PIC2","A","10","PIC1"]   ← AND THE STRIP
```

> **AN UNEXPECTED AND USEFUL RESULT: `collected` read 9 in that run.** The garbage collector
> reclaimed nine of the ten models **even though `destroy()` never ran** — because nothing held
> them. So counters 1 and 5 measure genuinely different things, and each catches what the other
> misses: **`live > 0` catches "the code forgot to let go"**, and **a `collected` that stays low
> while models pile up catches "something is holding on"**. Neither is a substitute for the other,
> and that is why both are reported.

### 4.2 The same ten laps with the teardown restored — TEST F

Dev server (`:5173`):

```
baseline LOBBY canvas=0 glLive=0/0  texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=0 made=0  gone=0  fetch=0  handle=null
lap  1 GAME    canvas=1 glLive=2/3  texLive=1 winLive=1{"pointerup":1} kids=2 dom=19 sess=1 | slot live=1 made=1  gone=0  fetch=1  handle=#1  paytable.9x5=15
lap  1 LOBBY   canvas=0 glLive=1/3  texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=0 made=1  gone=1  fetch=1  handle=null
lap  2 GAME    canvas=1 glLive=2/4  texLive=1 winLive=1{"pointerup":1} kids=2 dom=19 sess=1 | slot live=1 made=2  gone=1  fetch=2  handle=#2  paytable.9x5=15
lap  2 LOBBY   canvas=0 glLive=1/4  texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=0 made=2  gone=2  fetch=2  handle=null
…
lap 10 GAME    canvas=1 glLive=2/12 texLive=1 winLive=1{"pointerup":1} kids=2 dom=19 sess=1 | slot live=1 made=10 gone=9  fetch=10 handle=#10 paytable.9x5=15
lap 10 LOBBY   canvas=0 glLive=1/12 texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=0 made=10 gone=10 fetch=10 handle=null

final: {"created":10,"destroyed":10,"live":0,"fetches":10,"collected":9,"sessionOpens":1}
first record: {"serial":1,…,"createdAt":22241,"destroyedAt":22916,"balance":50000000,…}
last  record: {"serial":10,…,"createdAt":34905,"destroyedAt":35600,"balance":50000000,…}
```

**Built site (`vite preview` on :4173), byte for byte the same behaviour:**

```
lap  1 GAME  canvas=1 glLive=2/3  texLive=1 winLive=1{"pointerup":1} kids=2 dom=19 sess=1 | slot live=1 made=1  gone=0  fetch=1  handle=#1
…
lap 10 LOBBY canvas=0 glLive=1/12 texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=0 made=10 gone=10 fetch=10 handle=null

final: {"created":10,"destroyed":10,"live":0,"fetches":10,"collected":9,"sessionOpens":1}
```

Everything steps 06–08 counted is constant: one canvas on the game screen and zero on the lobby,
one live texture, one window listener on the game screen and zero on the lobby, two stage children
always, DOM 19/28, **one session across all twenty navigations**. `glMade` climbs 3 → 12 for the
reason step 06 recorded (the abandoned probe contexts the browser reclaims on its own schedule) and
`glLive` never exceeds 2.

**Check 2, on the restored build:**

```
while mounted  : { gameId: "dragon-run", firstStripCell: "PIC3" }
after leaving  : THREW —
  SlotModel #11 ('dragon-run') was destroyed and is being read anyway. A screen kept a
  reference past its own teardown — the config it held belongs to a game the player has
  left (§6.6).
destroyed flag : true      window.slot : null
record() still readable (that is its job): {"serial":11,…,"destroyedAt":45552,…}
```

### 4.3 THE RE-FETCH CHECK — the one the old columns cannot make

`games/dragon-run/math/paytable.json`, `"9"`'s five-of-a-kind changed `15 → 999`. **Only the slot
service restarted. The page was never reloaded.**

```
[slot:gate] math validated — 31 rules, all pass (60 ms)
[slot:dragon-run] listening on http://localhost:4100
proxy now serves: paytable["9"] = {'3': 2, '4': 5, '5': 999}
```

Then, in the browser that had been sitting on the lobby the whole time:

```
pageReloaded   : false
sessionOpens   : 1
fetchesBefore  : 11        fetchesAfter : 12
fingerprintNow : 5x3 · base · 50 lines · 10 symbols · base[0][0]=PIC3 · paytable.9x5=999
paytable["9"]  : { "3": 2, "4": 5, "5": 999 }
liveAfter      : 0         madeAfter    : 12
```

**A module-level cache would have passed every counter in §4.2 and failed this.** Restored:

```
git diff --stat games/dragon-run/math/   →  (empty)
restored: paytable["9"] = {'3': 2, '4': 5, '5': 15}
```

---

## ACCEPTANCE TESTS — raw output

### A · `curl` the platform's new route with a real session id

```
$ SID=$(curl -s -X POST http://localhost:4000/session/open | …sessionId)
$ curl -s -D - -o cfg.json -H "X-Session-Id: $SID" http://localhost:4000/slot/dragon-run/config
HTTP/1.1 200 OK
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Content-Type, x-session-id
Content-Type: application/json; charset=utf-8
Content-Length: 1929
Cache-Control: no-store

keys: ['schemaVersion','gameId','grid','reelset','paylines','paytable','symbols','betLevels','defaultLevel','balance']
balance      : 50000000
gameId       : dragon-run      schemaVersion: 1      grid: {'reels': 5, 'rows': 3}
paylines     : 50              symbols: ['PIC1','PIC2','PIC3','PIC4','A','K','Q','10','9','WILD']
betLevels    : [1000, 5000, 20000, 100000, 500000, 2000000]      defaultLevel: 2
reelset keys : ['base']        strips: 5      len each: [30,30,30,30,30]
paytable PIC1: {'3': 8, '4': 20, '5': 50}
```

**"Every other field identical to what :4100 serves"** — not eyeballed:

```
platform payload minus balance == slot service payload : True
extra keys in proxy: set()      missing: set()
sha256 of both, canonical json: ef67a45dfee1a56f  ef67a45dfee1a56f
```

The proxy adds exactly one field and edits nothing. `Content-Length` 1929 against the slot
service's 1910 — the nineteen bytes are `,"balance":50000000`.

### B · The failure paths — seven of them, seven messages

```
1 · NO SESSION HEADER                                                    HTTP 401
{"error":"no session: this request carried no x-session-id header",
 "hint":"GET /slot/:gameId/config returns a balance, which belongs to one player. Open a
 session first (POST /session/open) and send its sessionId in the x-session-id header."}

2 · BOGUS SESSION                                                        HTTP 401
{"error":"unknown session 'not-a-real-session'",
 "hint":"This platform has no record of that session. Part 1 keeps sessions in memory (§9.4),
 so restarting the platform service forgets every one of them — reload the page to open a new one."}

3 · SLOT SERVICE STOPPED  (lsof -ti:4100 → nothing)                      HTTP 502
{"error":"the slot service for 'dragon-run' did not answer",
 "hint":"Nothing answered at http://localhost:4100/slot/dragon-run/config. The game EXISTS —
 this platform has an address for it — but the process serving it is not running. Start it with
 `pnpm slot`. There is no retry (step 23) and no cached copy of the maths."}

4 · A GAME THIS PLATFORM HAS NO ADDRESS FOR                              HTTP 404
{"error":"no such game 'tiger-gold'",
 "hint":"This platform knows of no slot service for that id. Check GET /games for the ids it
 does serve. NOTE: this is NOT \"the slot service is down\" — nothing was called, because there
 was no address to call."}
```

**3 and 4 are the pair that matters** — *the process is not running* versus *nothing was called,
because there was no address to call*.

Three more, reached by misconfiguring `SLOT_SERVICES` on a second platform instance:

```
5 · ADDRESS POINTS AT ANOTHER GAME'S SERVICE (upstream refuses)          HTTP 502
{"error":"the slot service for 'tiger-gold' refused the request",
 "upstream":{"status":404,"body":"{\"error\":\"this service serves 'dragon-run', not
   'tiger-gold'\",\"hint\":\"each slot has its own service (§5.2); check which port you
   called.\",\"routes\":[\"GET /slot/dragon-run/config\"]}"},
 "hint":"Asked http://localhost:4100/slot/tiger-gold/config. That address comes from this
 platform's slot-service config."}
```

**Step 11's misroute sentence survives the proxy verbatim**, which is exactly why the upstream body
is forwarded rather than summarised: it is the sentence that diagnoses the wrong `SLOT_SERVICES`
entry.

The last two were unreachable through the real slot service (it refuses a misroute itself), so a
stub was stood up on :4199 to **prove the branches fire** rather than leaving them as untested
defence in depth:

```
6 · UPSTREAM ANSWERS 200 BUT SERVES A DIFFERENT GAME                     HTTP 502
{"error":"the slot service for 'tiger-gold' serves 'dragon-run' instead",
 "hint":"… points at a different game's service — serving its maths under this id would be
 worse than refusing, because the client would render the wrong machine and never know."}

7 · UPSTREAM ANSWERS 200 WITH NO gameId                                  HTTP 502
{"error":"the slot service for 'tiger-gold' answered with no gameId",
 "hint":"… got JSON that is not a SlotDefinition (§12.1). Something other than a slot service
 may be listening on that address."}
```

### C · The browser — fetched once, the bar comes from it, the model is inspectable

**Fetched once**, and §7.5 demonstrated by breaking the prediction on purpose:

```
balance before entering (set to 1 by hand — a deliberately WRONG prediction) : 1
balance after entering                                                       : 50000000
balance inside the config                                                    : 50000000
window.slot.record().balance                                                 : 50000000
config keys : schemaVersion, gameId, grid, reelset, paylines, paytable, symbols,
              betLevels, defaultLevel, balance
```

**And server-side, which is the version the step asked for.** `STARTING_BANKROLL` changed
50,000,000 → 777,777,777, platform rebuilt and restarted, page reloaded:

```
[platform] starting bankroll: 777,777,777 coins

after POST /session/open   (first server message)  : 777777777
DOM bar showed                                     : "777,777,777"
prediction broken by hand                          : 12
after entering the game    (second server message) : 777777777
balance inside the config                          : 777777777
```

The Pixi bar on the game screen renders it with full separators; the win box still reads
`PRESS SPIN TO PLAY`. `services/platform/src/config.ts` restored — `git diff` empty.

**Inspectable** — the debug handle, as the owner will see it:

```
> window.slot.record()
{ "serial": 1, "gameId": "dragon-run",
  "source": "dragon-run · GET /slot/dragon-run/config",
  "createdAt": 9751, "destroyedAt": null, "balance": 50000000,
  "fingerprint": "5x3 · base · 50 lines · 10 symbols · base[0][0]=PIC3 · paytable.9x5=15" }

> window.slotStats()
{ "created": 1, "destroyed": 0, "live": 1, "collected": 0, "fetches": 1 }

> window.slot.config.…
{ grid:{reels:5,rows:3}, betLevels:[1000,5000,20000,100000,500000,2000000], defaultLevel:2,
  symbols:10, paylines:50, reelsetKeys:["base"], stripLengths:[30,30,30,30,30] }

> window.slot.destroyed        false
> window.topBar.model.balance  50000000
> window.sessionOpens()        1
```

### D · The maths is not in the build

§3 in full. Zero hits for every multiplier row, every strip run, every payline, and every symbol
id; seven property-ACCESS hits, all in `fingerprintOf`. `client/dist/games/dragon-run/` contains
`assets/` and nothing else. `/` fetches two JS files:

```
GET http://localhost:4173/                      → 200
GET http://localhost:4173/assets/index-CxQW_2DX.js   → 200    (22,126 B, 'pixi' occurrences: 0)
GET http://localhost:4173/assets/money-D7-LeY0V.js   → 200
GET /assets/manifest.json, shell@2x.json, two woff2
```

…and the game route, and only the game route, fetches the renderer:

```
GET /assets/GameScene-jsYOtoec.js   GET /assets/Geometry-DoNiSHBh.js
GET /assets/WebGLRenderer-DcBYQZor.js   GET /assets/Filter-BeWrUtwb.js   … 17 more
```

### E · The port appears nowhere it could reach a browser

```
GET /games payload:
{"schemaVersion":1,"games":[{"id":"dragon-run","name":"Dragon Run"}]}
    '4100' in that payload : 0

built client bundle (client/dist, ALL files):
    4100              0 file(s)
    localhost:41      0 file(s)
    SLOT_SERVICES     0 file(s)
    slotServiceOrigin 0 file(s)
sourcemaps emitted: 0

for contrast, the PLATFORM's url IS in the bundle and must be:
    localhost:4000

importers of catalog/slotServices.ts:
    services/platform/src/slot/configProxy.ts   (slotServiceOrigin)
    services/platform/src/index.ts              (slotServiceCount — one log line)
    services/platform/src/catalog/games.ts      — NOT AN IMPORTER
```

`4100` appears twice in `client/src`, both times inside a **comment**, and comments do not ship
(zero hits in `dist`, no sourcemaps).

### F · Ten laps — §4.2 above, both servers, plus the re-fetch check in §4.3

### G · Ten laps against a config that never arrives

Slot service stopped; `lsof -ti:4100` prints nothing.

```
lap  1 GAME  canvas=0 glLive=1/14 texLive=0 winLive=0{} kids=2 dom=21 sess=1 | slot live=0 made=12 gone=12 fetch=13 handle=null ERR
lap  1 LOBBY canvas=0 glLive=1/14 texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=0 made=12 gone=12 fetch=13 handle=null
lap  2 GAME  canvas=0 glLive=1/14 texLive=0 winLive=0{} kids=2 dom=21 sess=1 | slot live=0 made=12 gone=12 fetch=14 handle=null ERR
…
lap 10 GAME  canvas=0 glLive=1/14 texLive=0 winLive=0{} kids=2 dom=21 sess=1 | slot live=0 made=12 gone=12 fetch=22 handle=null ERR
lap 10 LOBBY canvas=0 glLive=1/14 texLive=0 winLive=0{} kids=2 dom=28 sess=1 | slot live=0 made=12 gone=12 fetch=22 handle=null

before: {"made":12,"gone":12,"fetch":12}
after : {"made":12,"gone":12,"live":0,"fetch":22}
```

**Ten fetches, zero models, zero canvases, and `glMade` does not move** — `createGameScene` is never
reached because `Promise.all` rejects first, exactly as step 06's bad-id run behaved. Every counter
is constant across ten laps and the lobby is clean each time. **The failed path tears down through
the same one line as the good one.**

On screen:

> **Could not load "dragon-run"**
> platform: GET http://localhost:4000/slot/dragon-run/config returned HTTP 502.
> {"error":"the slot service for 'dragon-run' did not answer","hint":"Nothing answered at
> http://localhost:4100/slot/dragon-run/config. The game EXISTS — this platform has an address for
> it — but the process serving it is not running. Start it with `pnpm slot`. There is no retry
> (step 23) and no cached copy of the maths."}

The whole chain is on screen: the client says which URL it called and what it got, and the
platform's own sentence inside it says which process is missing and how to start it.

### H · Leaving mid-fetch

Rather than a browser throttle — which throttles the asset pack and the chunk too, and would not
say WHICH load was in flight — a stand-in slot service was put on :4096 that waits **3 seconds**
and then forwards to the real one, and the platform was pointed at it. Nothing in the repository
was modified; the delay is in the instrumentation.

```
timing a config fetch through the slow path:  took 3.049714s, HTTP 200
```

Ten laps, each leaving **400 ms into a 3 s fetch**:

```
start                        {"made":0,"gone":0,"live":0,"fetch":0} handle=null
lap  1 left 400ms in  mid={"made":0,"gone":0,"live":0,"fetch":1}  afterLeave={…"fetch":1} handle=null canvas=0 kids=2 dom=28 err=false
lap  2 left 400ms in  mid={…"fetch":2}  afterLeave={…"fetch":2} handle=null canvas=0 kids=2 dom=28 err=false
…
lap 10 left 400ms in  mid={…"fetch":10} afterLeave={…"fetch":10} handle=null canvas=0 kids=2 dom=28 err=false

after waiting 5 s for all ten abandoned fetches to resolve:
  {"made":0,"gone":0,"live":0,"fetch":10} handle=null canvas=0 kids=2 dom=28 err=false route=/ sess=1
```

**Ten configs arrived into a void and not one of them mounted anything.** No model, no canvas, no
error box, no DOM growth, and the accounting is unambiguous: `fetches(10) − models(0) = 10`
abandoned entries. That gap is what the two counters were separated to measure.

**The control, which is what makes the above mean something** — stay put through the same 3 s wait:

```
waited 5,002 ms : handle=#1  canvas=1  err=false  balance=50000000
                  fingerprint 5x3 · base · 50 lines · 10 symbols · base[0][0]=PIC3 · paytable.9x5=15
                  {"made":1,"gone":0,"live":1,"fetch":1}
after leaving   : {"made":1,"gone":1,"live":0} handle=null
```

> **A false negative worth recording.** The first control run reported no model after 4.5 s and
> looked like a defect. It was not: the platform had been restarted in the same command that set
> the slow path up, and the page's session had been opened against the process that was killed.
> The re-run above is clean. **The procedure was wrong, not the code** — the same shape of mistake
> step 11 recorded with `pkill -f`, and the same lesson: when a lap test fails, check what was
> restarted before checking what was written.

### I · Still true

```
pnpm -r build        clean, 0 errors, all 6 packages Done
pnpm lint            clean (exit 0)
pnpm test            57 tests, 57 pass, 0 fail
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text assets within their envelopes.

lobby reserved regions  : 7          (window.lobby.regions().length, and 7 outlines drawn)
game regions            : 21         (/dragon-run?debug=layout, hard load)
chunk split             : `/` fetches index + money and NO renderer chunk
one session per page load: sessionOpens() === 1 after 20 navigations, both servers
stageFit                : {scale: 0.8678, letterboxY: 73.76, …} — unchanged

git diff --stat games/   (empty — math AND assets byte-identical to HEAD)
```

> **A pre-existing defect, re-confirmed rather than introduced.** `window.router.navigate(
> '/dragon-run?debug=layout')` resolves a game id of `dragon-run?debug=layout` and fails as an
> unknown game; the outlines were read by hard-loading the URL instead. That is **debt item 2**,
> recorded at step 07 and untouched here.
>
> **Also re-confirmed:** `vite preview` runs on :4173, which the platform's `ALLOWED_ORIGINS` does
> not include by default, so the first built-site run failed at `POST /session/open` — and the game
> screen reported the SESSION failure rather than inventing a config failure, which is the
> error-propagation this step wanted. Re-run with `ALLOWED_ORIGINS=http://localhost:5173,
> http://localhost:4173`.

---

## SURVIVING DEBT — carried forward

Items 1–14 are steps 08–11's, **unchanged and untouched by this step**. Item 15 is new.

1. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
2. **`?debug=layout` does not survive a navigation.** Re-confirmed this step (test I).
3. **The ten-lap tables' canvas pixel hash measures a cleared framebuffer.** Neither remedy taken —
   and this step's tables therefore do not carry a pixel column; the model columns are the new
   evidence, and they are the kind that can fail.
4. **Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache.**
5. **The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does.**
6. **Pixi 8.20.1's `BitmapText` bounds are displaced upward.** A note for step 21.
7. **The grid will have TWO sources of truth** — `config.json` and §12.5's manifest, which does not
   exist. The `gameId` instance is now **four** places: `catalog/games.ts` states it, the slot
   service derives it, the manifest will state it, and **`catalog/slotServices.ts` keys on it**.
   The new one is a KEY rather than a statement, so a wrong id there is a 404 and not a wrong game.
8. **`tools/math-validate` is not typechecked by `pnpm -r build`**, and it is **not importable as a
   function.**
9. **Two documentation defects in the payline provenance** (the 14/15 correction, and line 50).
10. **"Twenty of the real paylines jump two rows" is twenty-two.**
11. **`ARCHITECTURE.md` §12.2's worked `lineWin` example is internally inconsistent.**
12. **`tools/assetgen/mock.py`'s `win_cells` highlights three different symbols.**
13. **`ERRATA` §6.2's 28× / 45× / 2,250× are rev 2's flat-formula figures** (really 36× / 215× /
    10,750×), and step 09's validator message repeats them.
14. **The startup gate does not survive deployment** — step 24 needs a deploy-time equivalent.
15. **NEW — the proxy has no upstream timeout.** `fetch(upstream)` with no `AbortSignal` means a
    slot service that accepts a connection and never answers holds the platform's socket open
    indefinitely, and the browser sees silence rather than a message. Connection-refused — the
    failure that actually happens in development — fails fast, which is why this was not
    pre-solved. It belongs with step 23's 8-second spin timeout, which is the step that decides
    what "too long" means and what to do about it; two independent timeout policies written two
    steps apart is the thing to avoid. **Made visible by test H**, where a deliberately slow
    upstream held a real request open for three seconds with nothing anywhere saying so.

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

**Stop the services with `lsof -ti:4000,4100 | xargs kill` when you are done.**

### 1 · The endpoint, and the one field that is new

```bash
SID=$(curl -s -X POST http://localhost:4000/session/open | python3 -c 'import sys,json;print(json.load(sys.stdin)["sessionId"])')
curl -s -H "X-Session-Id: $SID" http://localhost:4000/slot/dragon-run/config | python3 -m json.tool | head -20
```

Then the same thing without the header, with a made-up id, and with the slot service stopped.
**Three different sentences.** If any two of them are the same, the proxy has stopped being able to
tell you what is wrong.

### 2 · Break the mapping

```bash
SLOT_SERVICES='dragon-run=http://localhost:9999' pnpm platform
```

It must say **the slot service did not answer**, not *no such game*. Then:

```bash
SLOT_SERVICES='something-else=http://localhost:4100' pnpm platform
```

`/slot/dragon-run/config` must now say **no such game 'dragon-run'**, and
`/slot/something-else/config` must forward the slot service's own *"this service serves
'dragon-run'"*. Those two are the pair that is easy to confuse and expensive to confuse.

### 3 · Try to make the address leak

```bash
curl -s http://localhost:4000/games | grep 4100        # must print nothing
pnpm --filter @rfs/client build
grep -rl 4100 client/dist                              # must print nothing
```

Then try to make it leak on purpose: add the address to a `GameCatalogEntry` in
`services/platform/src/catalog/games.ts`. **You will find there is nothing to add it FROM** —
`slotServices.ts` exports a function and a count, and `games.ts` does not import it. Adding the
export is the visible act; that is the whole design.

### 4 · The re-fetch check — the important one

With the browser sitting on the lobby and **never reloaded**: edit
`games/dragon-run/math/paytable.json`, change `"9"`'s `"5"` from `15` to `999`, restart **only**
`pnpm slot`, then click into the game and read:

```js
window.slot.record().fingerprint     // …paytable.9x5=999
window.slot.config.paytable["9"]     // { "3": 2, "4": 5, "5": 999 }
```

**If it still says 15, something is caching the config and §6.6's "destroys it on exit" is a
fiction.** Put the file back and restart.

### 5 · Break the balance's claim

```js
window.topBar.model.balance = 1      // a deliberately wrong PREDICTION
// now click into the game
window.topBar.model.balance          // must snap back to the server's number
```

Then change `STARTING_BANKROLL` in `services/platform/src/config.ts`, `pnpm -r build`, restart the
platform, and reload: the bar must show the new number in **both** places it can come from.

### 6 · Break "nothing survives"

```js
window.slotStats()          // on the lobby: live 0. Inside a game: live 1.
```

Ten laps of lobby → game → lobby must leave `live: 0`, `created === destroyed`, and `fetches`
equal to the number of entries. Then break it on purpose: comment out `this.#slot?.destroy()` in
`client/src/game/GameScreen.ts`'s `teardown`. **`pnpm -r build` will refuse** — `#slot` becomes a
field nothing reads, and `noUnusedLocals` catches it, which was not designed and is a pleasant
accident. The dev server does not typecheck, so it will still run: ten laps then give `live: 10`.

Keep a reference and read it after leaving:

```js
const kept = window.slot; /* leave the game */ kept.config
```

Restored, that throws by name. Broken, it hands back the whole paytable and the reel strip — which
is the failure this step exists to make impossible to miss.

### 7 · Leave mid-fetch

Throttle the network in devtools (or stop the slot service between clicking the tile and the config
landing) and navigate away before it arrives. Nothing must mount afterwards: `window.slot` stays
`null`, `slotStats().created` does not move, and `fetches` rises anyway — **that gap is the
measurement, not a leak.**

### 8 · MUST STAY WORKING

```bash
pnpm -r build && pnpm lint && pnpm test && pnpm math:validate
```

---

## NOT BUILT — deliberately

No reels, no symbols on screen, no masked container, no sprite pool, no symbol-atlas loading —
**step 13, the next step, and the thing this step was most likely to drift into. The model HOLDS a
reelset and nothing draws from it.** No `POST /spin`, no RNG, no `Rng` interface, no round records,
no `forcedOffsets` (step 14). No `SpinSource` and no temporary spin button (step 15). **No
evaluation in the client, ever** — §12.3; this step's `SlotModel` reads none of the numbers it
holds. No bet stepper, no wallet debit or credit (step 22). No rollup, no counters, no `fitText`
(step 21). No retry, no reconnect, no error-screen design, **and no upstream timeout** (step 23,
debt item 15). No CORS and no session on the slot service — `games/dragon-run/service/` is
byte-identical. No `games/dragon-run/manifest.json`. **No edits to the math JSON or the asset
manifest** — `git diff games/` is empty. `ARCHITECTURE.md`, `ERRATA-design-brief.md`,
`docs/ART-BRIEF.md` and `CLAUDE.md` are untouched; the debt list is fifteen items and is the
owner's.
