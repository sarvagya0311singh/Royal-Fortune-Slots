# Step 11 — Slot service · config

`ARCHITECTURE.md` §13 row 11, §5.2, §12.1. **Done when:** *"Editing a JSON file and restarting
changes what the endpoint returns."*

**Both halves of that sentence were measured**, because only one of them is about the endpoint
and the other is about the architecture: editing and restarting changes it, and editing **without**
restarting does **not**. §5's diagram reads `M -.->|read at load| S`, so a service that re-read the
files per request would satisfy the done-when by accident while describing a different system.

**This step builds a service and a curl.** No client file was touched — `git status` on `client/`
is empty. Step 12 is not started.

---

## 0 · REPORT BEFORE BUILDING

### 0a · `games/dragon-run/` as it stood

```
games/dragon-run/
├─ math/            six JSON files (step 09, byte-identical to HEAD)
├─ assets/          the placeholder art pack
├─ package.json     @game/dragon-run — Tier 3, `build: tsc`, NO dependencies at all
├─ src/index.ts     step 00's placeholder: `export {}`
└─ tsconfig.json    rootDir src, outDir dist
```

**`service/` did not exist.** Neither did `client/`. §3's tree names both as folders of the
vertical slice, and §3's own note anticipates that `games/dragon-run/` "legitimately contains four
different owners' work" — the ownership map gives `games/*/service/**` to the backend and
`games/*/client/**` to the frontend.

`@game/dragon-run` depends on nothing. It was **not touched by this step**: no change to its
`package.json`, its `tsconfig.json`, its `rootDir`, or step 00's `src/index.ts`.

### 0b · `packages/contracts` as it stood, and what §12.1 adds

119 lines before step 10, 214 after it. It held:

| existing | from |
|---|---|
| `SCHEMA_VERSION` | step 04 |
| `SessionOpenResponse` | step 04 |
| `GameCatalogEntry`, `GamesListResponse` | step 04 |
| `LineWinEvent` | step 10 |

§12.1 adds nine fields, of which **eight can come from this service and one cannot** — see §2.
Nothing that already existed was changed; the file only grew.

### 0c · `services/platform`'s HTTP wrapper

Read so the second service would not diverge in shape for no reason:

- **Routing:** `const path = (request.url ?? '/').split('?')[0]`, then `if (method && path)`
  branches, then a named 404 listing the routes it does have.
- **CORS:** an allowlist from `ALLOWED_ORIGINS`, plus `Vary: Origin`, plus an `OPTIONS` preflight
  returning 204. The reasoning is recorded at step 04: the browser genuinely calls it, and fixing
  it at the service means dev and production take the same path.
- **Port:** 4000, `Number(process.env.PORT ?? 4000)`.
- **Start:** `pnpm platform` → `pnpm --filter @rfs/platform start` → `node dist/index.js`. Runs
  **compiled** output, deliberately, so that "restart the service" and "rebuild" are separate acts.
- **No framework**, with the Express-would-replace-twenty-lines reasoning written in the file.

**What this step copied:** the path-splitting line, the named 404, the `sendJson` shape, the
compiled-output start script, and the no-framework position. **What it deliberately did not copy:**
CORS (§1), and `config.ts`'s hand-written constants — this service derives its game id instead.

### 0d · How `tools/math-validate` exposes itself — and what that costs

**It is a top-level SCRIPT, not a module.** It does all its work at module scope, prints, and calls
`process.exit(0)` or `process.exit(1)`. **It exports nothing.** Importing it would run it and kill
the importing process on the way past.

So the choice was: refactor it, promote it, or spawn it.

| option | cost |
|---|---|
| **Refactor to export a function** | Edits step 09's deliverable — and is *not enough on its own*: `tools/` is not a workspace package, so this service could only reach it by a relative import across four directory levels, which `rootDir: src` forbids and which no Lambda bundler would follow either. |
| **Promote `tools/math-validate` to a workspace package** | A structural change nobody asked for, and the live half of surviving debt item 8. |
| **Spawn it and check the exit code** ← chosen | ~60–70 ms once at startup (measured, three cold starts: 60, 60, 70 ms). The six files are read twice at boot. Needs `tools/` on disk and a Node that understands `--experimental-strip-types`, so **the gate is repo-local and not deployable**. |

**That last cost is the seam being honest rather than a compromise. A Lambda has no "start".** Its
equivalent is a *deploy-time* check, which belongs to step 24 — and the gate lives in the file that
gets deleted for Lambda precisely because it is about starting. Raised below so step 24 inherits
the requirement instead of rediscovering it.

The chosen option also has a benefit the others do not: **step 09's file is untouched**, and the
operator sees the validator's own 31 rules with their own messages, which was the entire argument
for hand-writing it.

---

## What was built

### New files — one line each

| file | what it is |
|---|---|
| `games/dragon-run/service/package.json` | **`@game/dragon-run-service`** — its own workspace package, `@rfs/contracts` its only dependency. **Why a package and not a folder in `@game/dragon-run`:** §5.2 deploys the slot service *per game* as a Lambda while the platform deploys once, and §5.3 calls that "one service per thing that has its own lifecycle". A deployable unit needs its own dependencies and its own start script. |
| `games/dragon-run/service/tsconfig.json` | Emits to `dist/`, `types: ["node"]` named explicitly. **Why:** the same reason `services/platform` does it — a game's *client* half must never inherit Node globals, and this config covers only `service/`. |
| `games/dragon-run/service/src/config.ts` | Port, and `GAME_ID` / `MATH_DIR` **derived from the folder name** rather than typed out. **Today:** three constants. **Later:** whatever a stateless service genuinely needs. **Why derived:** one derivation gives both the id and the path to the maths, so they cannot drift, and copying the folder to start a second game needs no constant edited. |
| `games/dragon-run/service/src/math.ts` | **Reads the six JSON files ONCE at module scope** and projects them into `SlotDefinition`. **Today:** a frozen constant the handler returns. **Later:** step 14's evaluator reads the same constant. **Why a separate file from the handler:** the handler is what ships to Lambda and must be readable as "request in, response out"; the loading is a different concern with a different lifetime. |
| `games/dragon-run/service/src/handler.ts` | **THE PURE HANDLER.** `handle(request) → response`, importing nothing from `node:http`. **This is what ships to Lambda** (§5.2's "the function *is* the handler"). |
| `games/dragon-run/service/src/gate.ts` | Spawns step 09's validator at startup and **refuses to start** on a non-zero exit, printing the validator's output verbatim. **Why verbatim:** step 09's whole argument was that the deliverable IS the error message; reducing it to "math validation failed" would throw that away. |
| `games/dragon-run/service/src/index.ts` | **THE THIN HTTP WRAPPER.** Port, socket, headers, the startup gate, the log lines. **This is the file that gets deleted for Lambda.** |

### Changed files — what changed and why

| file | what changed | why, and what breaks without it |
|---|---|---|
| `packages/contracts/src/index.ts` | Gained `GridSize`, `ReelSets`, `PaytableWire`, **`SlotDefinition`** and **`SlotConfig`**. | §2. Without the split, the service's return type would be §12.1's name with a hole in it, and the next reader would have to rediscover why. |
| `pnpm-workspace.yaml` | Gained `games/*/service`. | pnpm only links packages it is told about; without it the service cannot resolve `@rfs/contracts` and `pnpm slot` does not exist. The comment explains why a game's service is its own package. |
| `package.json` (root) | Gained `slot` and `//slot`. | A **third** command beside `dev` and `platform`, not a flag on either — §5 has two services with opposite lifecycles, and this step's done-when only means something if restarting *this* one is a thing you can do on its own. |
| `pnpm-lock.yaml` | Records the new package and its two edges. | Regenerated by `pnpm install`. **No new third-party package entered the tree** — `@types/node@22.20.1` was already there. |

**Not touched:** `client/` (nothing), `services/` (nothing), `games/dragon-run/math/` (byte-identical
to HEAD), `@game/dragon-run`'s own `package.json` / `tsconfig.json` / `src/`, and
`packages/math-engine` (this service does not depend on it).

---

## 1 · THE SERVICE

### The handler / wrapper seam — what step 24 packages

```
handler.ts   PURE. Request in, response out. Imports nothing from `node:http`,
             knows no port, no socket, no headers, no CORS, no process.
             ────────── THIS IS WHAT SHIPS TO LAMBDA ──────────

index.ts     Binds a port, maps `IncomingMessage` → `ServiceRequest`, writes
             headers, runs the startup gate, prints the log lines.
             ────────── THIS IS WHAT GETS DELETED ──────────

math.ts      Read once at module scope. Ships (a Lambda cold start runs it once).
gate.ts      Repo-local, start-time only. Does NOT ship — step 24 needs a
             deploy-time equivalent.
config.ts    Ships, except `PORT`, which a Lambda has no use for.
```

The types at the seam:

```ts
interface ServiceRequest  { readonly method: string; readonly path: string }
interface ServiceResponse { readonly status: number; readonly body: unknown }
```

Deliberately not a full HTTP request or response. **No `headers` on the request** because nothing
reads one; **no `body`** because a GET has none — step 14 adds `body` when `POST /spin` needs it,
and adding it now would be a field with no reader. **No `headers` on the response** because
`Content-Type`, `Content-Length` and `Cache-Control` are identical for every response this service
can produce: *the handler decides WHAT, the wrapper decides how it travels.*

**The test for whether the seam is in the right place:** if a change to how the response *travels*
forces an edit in `handler.ts`, the seam has moved and should be moved back.

### Read at load, once — and how the dynamic import makes that safe

`math.ts` reads and projects at **module scope**. `PROJECTION` is a frozen constant; the handler
returns it without rebuilding, re-reading or copying.

A subtlety that had to be built around: **ES module initialisation completes every dependency
before the importing module's body runs.** A static `import { handle } from './handler.js'` at the
top of `index.ts` would therefore have run the projection *before* the gate, and the gate would
have been checking maths that was already loaded and about to be served. So:

```ts
gateOrExit();                                  // 1. VALIDATE
const { handle } = await import('./handler.js'); // 2. LOAD  (dynamic, on purpose)
server.listen(PORT, …);                        // 3. LISTEN
```

It also reads files rather than importing them, for the usual tier reason **and** a second one
specific to this step: `import … with { type: 'json' }` is resolved and **cached by the module
loader**, which would make "restart to pick up an edit" depend on a loader's caching rules rather
than on the process lifetime. `readFileSync` at module scope says exactly what it does.

### NO CORS, and that is a decision rather than an omission

§5's diagram is `B → P → S`. The browser talks to the **platform**; the platform talks to this.
Nothing in a browser calls this service, so there is no origin to allow — and adding the headers
anyway would be **permission for an architecture nobody has chosen**.

Measured side by side, both services running:

```
platform :4000, Origin: http://localhost:5173
  Access-Control-Allow-Origin: http://localhost:5173
  Access-Control-Allow-Methods: GET, POST, OPTIONS
  Access-Control-Allow-Headers: Content-Type

slot :4100, same Origin
  (none)
```

If the client ends up calling this service directly, that is a change to §5's diagram and a
decision to **raise**, not a header to add quietly. It is the same question as "who adds
`balance`" — see §4.

### No framework

Express would replace about fifteen lines here: a `switch` on method-and-path (which already lives
in the handler, where it belongs), a JSON writer and a 404. It would add a middleware model, a
router, a body parser and a plugin ecosystem — and, worse for this service specifically, **it would
put a framework's request object at the seam.** §5.2's Lambda shape depends on the handler taking a
plain object; a framework at the boundary is a framework the Lambda adapter has to fake.

---

## 2 · THE PAYLOAD — and the field that cannot come from here

### `SlotDefinition`, not `SlotConfig`

§12.1 lists ten fields. **`balance` is player data, and §5.2 says this service touches none** — it
has no session, no wallet and no way to know who is asking. Returning a zero or a placeholder would
be worse than the honest shape, because **a zero balance is a value the client can render**.

So `packages/contracts` now declares two types:

```ts
interface SlotDefinition { schemaVersion, gameId, grid, reelset, paylines,
                           paytable, symbols, betLevels, defaultLevel }

interface SlotConfig extends SlotDefinition { balance: number }
```

`SlotConfig` is declared **with no producer**, deliberately: a named type whose only difference is
one documented field makes the gap *nameable*. Leaving it out would mean the gap existed only in
prose.

### Every field, traced to its source

| wire field | value | comes from |
|---|---|---|
| `schemaVersion` | `1` | **`@rfs/contracts`'s `SCHEMA_VERSION`, not from a file.** The files each carry their own `schemaVersion` — that is the *file's* version; this is the *contract's*. Step 09's validator already enforces that all six files say 1. |
| `gameId` | `"dragon-run"` | **Derived** — `basename` of the service's own grandparent directory. |
| `grid` | `{reels:5, rows:3}` | `config.json` → `.grid` |
| `reelset` | `{base:[…5 strips…]}` | `reelStrips.json` → every key whose value is an **array** |
| `paylines` | 50 × 5 | `paylines.json` → `.paylines` |
| `paytable` | 27 entries, 9 symbols | `paytable.json` → `.paytable` |
| `symbols` | 10 ids | `symbols.json` → `.symbols`, **projected to `.id`** |
| `betLevels` | `[1000 … 2000000]` | `betLevels.json` → `.betLevels` |
| `defaultLevel` | `2` | `betLevels.json` → `.defaultLevel` |
| `balance` | **absent** | nothing here can know it — §4 |

**Two things the projection deliberately does.**

*A reelset is a key whose value is an array* — the same rule step 09's validator uses, restated in
the same words rather than hardcoding `'base'`. That is what lets a free-spins reelset arrive as a
new key and reach the client with no code change (§8.1), and it is what stops a `note` string
becoming a reelset.

*Every field is named explicitly rather than spreading the parsed object.* The math files carry
`note`, `provenance` and `checkThatMustNotBeHere` strings that step 09 put there on purpose. **None
of them crosses the wire**, and naming each field is what keeps that true: a new note added to a
JSON file cannot accidentally become part of a contract. Confirmed in test A — the payload has no
prose in it.

### The `symbols` projection — what is dropped

`symbols.json` holds objects; §12.1's `symbols` is a flat array of ids. **`pays` and `substitutes`
are dropped, and no known consumer needs them:**

- The **client** does not evaluate. §12.3, and step 19's acceptance test is that deleting every
  paytable import from the presentation folder breaks nothing.
- The **evaluator** that does need `substitutes` runs server-side at step 14 and reads
  `symbols.json` directly, on this side of the boundary.

Sending them anyway would be building ahead — and it would hand the browser the one fact from which
a client-side evaluator could be written, which is precisely what §9.1–§9.2 removed from the
design.

### One cosmetic thing worth naming

The served `paytable` object lists `"9"` and `"10"` **first**, before `PIC1`. That is not the
file's order: V8 orders integer-like string keys ahead of the rest. It is invisible to any consumer
(an object has no meaningful order) and it is a small piece of evidence that the payload is
*projected* rather than passed through.

---

## 3 · THE ENDPOINT — `GET /slot/dragon-run/config`

**The game id stays in the path**, as §13 names it, and it earns the redundancy twice:

1. **The platform proxies this** (§5's `P → S`). If the platform exposes `/slot/:id/config` and
   this service answers the same path, the proxy is a pass-through with nothing to rewrite — and a
   proxy that rewrites paths is a proxy that can rewrite them wrongly.
2. **A misrouted request fails loudly instead of serving the wrong game's maths.** Without the id
   there is no way to tell a misroute from a hit — the same failure shape as step 01's SPA-fallback
   trap, where a missing asset and a real one were indistinguishable to a loader.

The handler answers a misroute *separately* from a plain 404, because the two mean different
things:

```
GET /slot/tiger-gold/config  →  404
{ "error": "this service serves 'dragon-run', not 'tiger-gold'",
  "hint":  "each slot has its own service (§5.2); check which port you called.",
  "routes": ["GET /slot/dragon-run/config"] }
```

**Step 14's neighbour is `POST /slot/dragon-run/spin`** — same prefix, second branch in the same
switch, and the request type grows a `body` field at that point.

---

## ACCEPTANCE TESTS — raw output

### A · The endpoint

```
$ curl -s -D - -o /dev/null http://localhost:4100/slot/dragon-run/config
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Content-Length: 1910
Cache-Control: no-store
```

`no-store` because the payload changes when the maths changes and the URL carries no version to
bust a cache with. **A cached config is a client playing a machine that no longer exists** — exactly
the failure the restart-to-change model is supposed to make visible.

The payload (abbreviated in the middle; the full 1,910 bytes were inspected):

```json
{
  "schemaVersion": 1,
  "gameId": "dragon-run",
  "grid": { "reels": 5, "rows": 3 },
  "reelset": { "base": [ ["PIC3","PIC2","A","10","PIC1", … 30 each … ], ×5 ] },
  "paylines": [ [1,1,1,1,1], [0,0,0,0,0], [2,2,2,2,2], … 50 … ],
  "paytable": { "9":{"3":2,"4":5,"5":15}, "10":{…}, "PIC1":{"3":8,"4":20,"5":50}, … },
  "symbols": ["PIC1","PIC2","PIC3","PIC4","A","K","Q","10","9","WILD"],
  "betLevels": [1000,5000,20000,100000,500000,2000000],
  "defaultLevel": 2
}
```

No `balance`. No `note`, `provenance` or `checkThatMustNotBeHere`.

The startup log, which is the other half of "what did it load":

```
[slot:gate] math validated — 31 rules, all pass (65 ms)
[slot:dragon-run] listening on http://localhost:4100
[slot:dragon-run] game dragon-run · grid 5×3 · reelsets base · 50 paylines · 10 symbols · 6 bet levels
[slot:dragon-run] GET /slot/dragon-run/config
[slot:dragon-run] maths read ONCE at load — edit games/dragon-run/math/*.json then RESTART
```

### B · THE DONE-WHEN, BOTH HALVES

```
0. before any edit
   served PIC1: {'3': 8, '4': 20, '5': 50}

1. EDIT paytable.json — PIC1 five-of-a-kind 50 → 999
   on disk now:   {'3': 8, '4': 20, '5': 999}

2. curl WITHOUT restarting
   served PIC1: {'3': 8, '4': 20, '5': 50}      ← UNCHANGED. Read at load.

3. 200 more requests, still no restart
   served PIC1: {'3': 8, '4': 20, '5': 50}      ← still unchanged: not a TTL cache

4. RESTART
   [slot:gate] math validated — 31 rules, all pass (58 ms)
   on disk:    {'3': 8, '4': 20, '5': 999}
   served now: {'3': 8, '4': 20, '5': 999}      ← the edit is live

5. restore + restart
   served PIC1: {'3': 8, '4': 20, '5': 50}
   git diff --stat games/dragon-run/math/  →  (empty)
```

**Step 3 is the one that matters and is not in the done-when's wording.** "It changed after a
restart" is also true of a one-second cache; two hundred requests over the stale value is what
separates *read at load* from *read often*.

**A mistake worth recording, because it produced a false negative.** The first attempt at step 4
used `pkill -f "dragon-run/service/dist/index.js"`, which matched nothing — the process's command
line is `node dist/index.js`, with the path in its *working directory*, not its arguments. The old
process survived, the new one hit `EADDRINUSE` after the gate had already printed its success line,
and the curl returned the OLD value — which looks exactly like "restarting does not work". **The
procedure was wrong, not the service.** See §"one fix this caused" below.

### C · THE VALIDATOR GATE

`WILD` planted at reel 1 position 8, then `pnpm slot`:

```
[slot:gate] THE MATH IS INVALID. This service will not start.

math-validate · games/dragon-run/math

  FAIL  R6 · WILD NEVER APPEARS IN REEL 1's STRIP
        in reelStrips.json · base · reel 1
        `WILD` appears in reel 1 of "base" at position 8.

        THIS IS THE RULE THE WHOLE EVALUATOR RESTS ON, so here is why, not just what.

        Scoring reads the symbol under the payline on reel 1 and counts how far that
        symbol (or a wild standing in for it) runs rightwards — §8.3. Because reel 1
        holds no wild, that first symbol ALONE decides what the line is a run of, and
        there is EXACTLY ONE candidate combination per line.
        […the full R6 message, printed verbatim…]
        Reels 2–5 are where wilds belong. Move it there.

  1 failure across 1 rule. The math folder is NOT valid and the slot service must not serve it.

[slot:gate] Nothing is being served. Fix the data, or run `pnpm math:validate` to see
            this again without starting the service.

Exit status 1
listeners on 4100: 0
```

**Nothing bound to the port.** Restored, restarted:

```
[slot:gate] math validated — 31 rules, all pass (62 ms)
[slot:dragon-run] listening on http://localhost:4100
serves again: HTTP 200
git diff --stat games/dragon-run/math/  →  (empty)
```

> **The gate surfaces debt item 13 to the operator.** R6's message quotes "28× the bet from a
> single line" and "2,250× across all fifty" — figures step 10 found are computed under design brief
> rev 2's *flat* formula. Under the real paytable they are **36×** and **10,750×**. The message is
> now the first thing a person sees when the maths is broken, which raises that item's priority. It
> is still step 09's file and still not corrected here.

### D · The payload feeds step 10's engine unchanged

Run from a scratch script against the **actual HTTP response**, not a re-read of the files. It is
not a permanent test, deliberately: a permanent one would make `pnpm test` depend on a live server.
The real wiring is step 12's and step 14's.

> **This endpoint does not call the engine.** The serving path returns data; the engine is not a
> dependency of this package. Test D calls the engine *from a test*, which is a different thing.

```
grid off the wire       : [["PIC2","A","PIC3"],["9","PIC1","10"],["10","PIC3","9"],
                           ["K","PIC3","10"],["K","PIC1","PIC3"]]
step 10's hand-traced   : [["PIC2","A","PIC3"],["9","PIC1","10"],["10","PIC3","9"],
                           ["K","PIC3","10"],["K","PIC1","PIC3"]]
MATCH                   : true
totalWin                : 0 (step 10: a losing spin on all 50)
events                  : 0
totalBet used           : 20000 (betLevels[defaultLevel])

step 10's hand-worked win, replayed off the wire:
  totalWin : 340000 (step 10 hand-worked: 340,000)
  line 1: 10 ×3 · mult 2 · win 40000
  line 2: K ×5 · mult 15 · win 300000

TEST D PASSED
```

**Both of step 10's hand-worked results reproduce from real HTTP bytes** — the canonical losing
spin and the 340,000 win. `reelset`, `paylines`, `paytable`, `grid.rows` and `betLevels` all cross
the wire in a shape the engine accepts with no reshaping. The two packages declare their own types
and are not nominally linked, on the grounds that across a JSON boundary nominal typing is a
fiction; **this test is what replaces it.**

### E · Bad paths

```
/slot/dragon-run/config      HTTP 200  (the config payload)
/slot/tiger-gold/config      HTTP 404  this service serves 'dragon-run', not 'tiger-gold'
/config                      HTTP 404  no route for GET /config
/slot/dragon-run/spin        HTTP 404  no route for GET /slot/dragon-run/spin
/                            HTTP 404  no route for GET /
POST /slot/dragon-run/config HTTP 404  no route for POST /slot/dragon-run/config
```

Every 404 names what was asked for and lists the routes that exist — the standard step 04 set.

### F · Still true

```
pnpm -r build       clean
pnpm lint           clean
pnpm test           57 tests, 57 pass, 0 fail
pnpm math:validate  31 rules checked, all pass.

git status client/                    (empty)
git status games/dragon-run/math/     (empty)
```

And both services run side by side, which is what `pnpm platform` + `pnpm slot` are for:

```
:4000 GET /games                     HTTP 200
:4100 GET /slot/dragon-run/config    HTTP 200
```

---

## One fix this step's own testing caused

**`EADDRINUSE` now explains itself.** Node's default for starting a second copy is an eleven-line
stack trace, which buries the fact that matters: the old process is still serving the **old maths**,
so an edit looks like it did nothing. Since restarting *is* this step's workflow, that is the one
failure worth a sentence:

```
[slot:dragon-run] port 4100 is already in use — another copy of this service is still running.
  THIS MATTERS MORE THAN IT LOOKS: the old process is still answering, and it holds the
  maths it read when IT started. An edit to games/dragon-run/math/*.json will look like it
  did nothing, because you are still talking to the previous load.
  Stop it first:  lsof -ti:4100 | xargs kill
  Or run this one elsewhere:  PORT=4101 pnpm slot
```

Found by making exactly that mistake while running test B.

---

## A QUESTION FOR THE OWNER — where does `balance` get added?

**Raised, not answered, because it is an architecture ruling rather than a step's detail.**

This service returns a `SlotDefinition`. The browser needs a `SlotConfig`, which is that plus one
field from the wallet. §5's diagram is `B → P → S` and §5.1 puts the wallet in the platform
service, so the natural reading is: **the platform proxies `/slot/:id/config`, calls this service,
and injects `balance` from the caller's session.** Three consequences, which is why it is worth
deciding before step 12 rather than during it:

1. **It decides whether the client ever talks to this service directly** — and therefore whether
   this service ever needs CORS. Today it has none, on the strength of `B → P → S`.
2. **It decides what step 12 fetches.** `SlotModel` holds a `SlotConfig`; if the client calls the
   platform, step 12 points at :4000, and if it calls here, at :4100 and the balance arrives
   separately from `POST /session/open`.
3. **It decides where the game id → port mapping lives.** A proxy needs to know that `dragon-run`
   is at :4100, which is the first piece of per-game deployment config in the repository.

**Options, with what each costs.** (a) *Platform proxies and injects* — matches §5's diagram, keeps
this service with no CORS and no session, and puts one small mapping table in the platform.
(b) *Client fetches both and merges* — no proxy, but the browser learns the slot service's address
and the merge logic lands in `SlotModel`, which §12.1 describes as receiving one payload.
(c) *Client fetches this directly and takes the balance from the session it already has* — closest
to what the client already holds after `POST /session/open`, but it contradicts `B → P → S` and
needs CORS here.

**Nothing was built for any of them.**

---

## SURVIVING DEBT — carried forward, renumbered

Items 1–13 are steps 08–10's, **unchanged and untouched by this step**. Item 14 is new.

1. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
2. **`?debug=layout` does not survive a navigation.**
3. **The ten-lap tables' canvas pixel hash measures a cleared framebuffer.** Neither remedy taken.
4. **Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache.**
5. **The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does.**
6. **Pixi 8.20.1's `BitmapText` bounds are displaced upward.** A note for step 21.
7. **The grid will have TWO sources of truth** — `config.json` and §12.5's manifest, which does not
   exist. **A second instance appeared this step:** `gameId`. This service *derives* it from its
   folder name rather than typing it, so it is not one of the places that can be wrong — but
   `services/platform/src/catalog/games.ts` states it by hand, and the manifest will state it a
   third time.
8. **`tools/math-validate` is not typechecked by `pnpm -r build`**, and it is **not importable as a
   function** — this step hit the second half directly and worked around it by spawning (§0d).
   Promoting it to a workspace package would fix both. Still the owner's call.
9. **Two documentation defects in the payline provenance** (the 14/15 correction, and line 50).
10. **"Twenty of the real paylines jump two rows" is twenty-two.**
11. **`ARCHITECTURE.md` §12.2's worked `lineWin` example is internally inconsistent.**
12. **`tools/assetgen/mock.py`'s `win_cells` highlights three different symbols.**
13. **`ERRATA` §6.2's 28× / 45× / 2,250× are rev 2's flat-formula figures** (really 36× / 215× /
    10,750×), and step 09's validator message repeats them. **This step made it more visible:** that
    message is now what an operator sees when the service refuses to start.
14. **NEW — the startup gate does not survive deployment.** It spawns
    `tools/math-validate/index.ts`, so it needs the repo on disk and a Node with
    `--experimental-strip-types`. A Lambda has no "start" and would carry no `tools/`, so **step 24
    needs a deploy-time equivalent**: validate the math before packaging, and refuse to publish a
    bundle whose maths does not pass. Recorded here so step 24 inherits the requirement rather than
    rediscovering it.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm -r build && pnpm slot
```

Then, in another terminal:

```bash
curl -s http://localhost:4100/slot/dragon-run/config | python3 -m json.tool
```

**Stop it with `lsof -ti:4100 | xargs kill` when you are done** — and note what happens if you
forget and start a second one.

### 1 · The done-when, both halves — do this one first

Edit `games/dragon-run/math/paytable.json`, change `PIC1`'s `"5"` from `50` to `999`. **Curl
without restarting: it must still say 50.** Curl fifty more times: still 50. Now restart and curl:
999. Put it back and restart.

**If it ever changes without a restart, the service has started reading per request and §5's
`read at load` arrow is gone.**

### 2 · Break the maths and try to start

Put `"WILD"` anywhere in the first array of `reelStrips.json`'s `base`, then `pnpm slot`. It must
**refuse**, print R6's full explanation, exit 1, and bind nothing. Check with
`lsof -ti:4100` — it must print nothing.

Then try a different rule: set `defaultLevel` to `9`, or delete `config.json` entirely. The gate
must name the actual rule each time, not "validation failed".

### 3 · Break the routing

- `curl http://localhost:4100/slot/tiger-gold/config` → must say *this service serves 'dragon-run'*,
  not a generic 404. That message is the whole reason the id is in the path.
- `curl -X POST http://localhost:4100/slot/dragon-run/config` → 404 naming the method.

### 4 · Break the projection

Add `"note": "hello"` to `config.json`, restart, and curl. **It must not appear in the payload** —
the projection names every field, so prose in a math file can never become part of a contract.
(`pnpm math:validate` will still pass; it does not forbid extra strings.)

### 5 · Check the seam is where it says it is

Open `games/dragon-run/service/src/handler.ts` and confirm it imports nothing from `node:http` and
mentions no port. Then add a header to a response there — you will find there is nowhere to put
one, which is the seam working.

### 6 · Run both services at once

```bash
pnpm platform &   # :4000
pnpm slot &       # :4100
curl -s -D - -o /dev/null -H "Origin: http://localhost:5173" http://localhost:4000/games | grep -i access-control
curl -s -D - -o /dev/null -H "Origin: http://localhost:5173" http://localhost:4100/slot/dragon-run/config | grep -i access-control
```

The platform sends CORS headers; the slot service sends none. **That difference is the design**
(`B → P → S`), not an oversight.

### 7 · MUST STAY WORKING

```bash
pnpm -r build && pnpm lint && pnpm test && pnpm math:validate
```

Nothing under `client/` was touched, so steps 01–08 are unaffected; `pnpm dev` behaves exactly as
before.

---

## NOT BUILT — deliberately

No `SlotModel`, no client fetch, **no client changes at all** — step 12, the next step, and the
thing this step was most likely to drift into; `git status client/` is empty. No platform proxy and
no balance injection — the question is raised above, nothing is built. No `POST /spin`, no RNG, no
`Rng` interface, no `SeededRng`, no round records, no idempotency, no `forcedOffsets` (step 14).
**No evaluation at request time** — this endpoint returns data and this package does not depend on
`@rfs/math-engine`; test D calls the engine from a scratch script, which is a different thing. No
reel rendering, no symbols on screen (step 13). No RTP, no volatility, no simulation, no golden
hash. No `games/dragon-run/manifest.json`. **No edits to the math JSON** — byte-identical to `HEAD`.
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and `CLAUDE.md` are untouched.
