# Step 04 — Platform service · catalog

**Goal (ARCHITECTURE §13):** `POST /session/open`, `GET /games`. The lobby renders tiles from
the response.
**Done when:** adding a game to the server catalog makes a second tile appear with **no client
change**.

Everything below was watched succeed **and** watched fail before this doc was written.

---

## Two facts checked before anything was built

**`games/dragon-run/manifest.json` does not exist.**

```
$ ls games/dragon-run/
assets  dist  math  package.json  src  tsconfig.json
$ ls games/dragon-run/manifest.json
ls: games/dragon-run/manifest.json: No such file or directory

$ find . -name manifest.json -not -path "*/node_modules/*" -not -path "*/dist/*"
./client/public/assets/manifest.json
./games/dragon-run/assets/manifest.json
```

Both hits are **asset pack** manifests — lists of pictures and their sizes. Neither is
ARCHITECTURE §12.5's game manifest (grid, canvas, reel, bar, features, math, assets), which does
not exist yet and belongs to whichever step first needs a slot to describe itself.

Worth naming the near-miss: `games/dragon-run/assets/manifest.json` is close enough in name to be
mistaken for "the manifest", and using it would have been wrong twice over — it describes files
rather than a game, and it carries no `name` field at all, so there would have been nothing to put
on a tile. **No objection to the instruction; the reasoning holds and is stronger than framed.**

**The top bar's hardcoded balance was `50_000_000`**, at `TopBarModel.ts:35`, whose own comment
already read *"the balance becomes real at step 04"*. And the number is corroborated: **ARCHITECTURE
§12.1's `SlotConfig` example carries `balance: 50000000`**. So `STARTING_BANKROLL = 50_000_000` is
not merely "match the hardcode" — it is the number the architecture already names.

> **One citation note, flagged not relitigated.** The instruction cites §12.3 for the
> `schemaVersion` rule. §12.3 is "The hard rule" — the presentation layer never opening the
> paytable. The `schemaVersion` rule is the **closing line of §12.2**: *"`schemaVersion` from the
> very first payload, for the same reason."* The rule itself is unambiguous and is implemented.

---

## What was built

The first real HTTP boundary. A Node process that owns money and identity, two contracts, two
client callers, and one tile on screen that came from a server.

### New files — one line each

**`services/platform/src/config.ts`** (49) — the service's few tunable numbers: port, starting
bankroll, allowed CORS origins. Later: the §7.2 heartbeat/idle intervals and the §9.3 ceiling
assertion. It is a file rather than three literals in `index.ts` for the same reason
`core/layout.ts` exists — a number you have to go looking for is a number that gets duplicated.

**`services/platform/src/catalog/games.ts`** (44) — the catalog, as curated config. Today: one
entry. Later: one more object per game, and nothing else. It is hand-written rather than derived,
and the three reasons are in the file's header and in `docs/decisions.md`.

**`services/platform/src/storage/Repository.ts`** (67) — the interfaces, and only the interfaces:
`SessionRepository`, `WalletRepository`, `Storage`. Later: round records at step 14, and a database
behind these same signatures at step 28. Every method is `async` even though the in-memory
implementation answers instantly — a synchronous interface today would force every caller to change
shape at step 28, which is precisely the rewrite the interface exists to prevent.

**`services/platform/src/storage/InMemoryRepository.ts`** (82) — two `Map`s. Everything is lost on
restart, which is correct for part 1 (§9.4: a fresh bankroll per session, nothing persisted).
`credit`/`debit` rather than a `setBalance`, because a setter would let a caller compute a balance
and hand it over — the arithmetic §9.4 keeps on one side of the wire.

**`services/platform/src/storage/index.ts`** (33) — the only door. `createStorage()` returns the
**interface** type, so the concrete class is named here and nowhere else. This project has otherwise
avoided barrels (`client/src/core/index.ts` exports nothing on purpose); this one earns the
exception because it is not re-exporting for convenience, it is narrowing the surface — the
opposite job.

**`client/src/core/http.ts`** (~100) — Tier 1. The base URL and one `requestJson` that fails in
sentences. **It names no route**; callers name routes. That is what lets `core/session.ts` and
`lobby/catalog.ts` live in different folders without duplicating the base URL or the error
handling — which was the alternative, and the only reason this file exists.

**`client/src/core/session.ts`** (31) — `openSession()`. Kernel, and the reason is a test rather
than a taste: there is **one** session for the whole site. The lobby opens it and the game screen
at step 06 uses the same one, because two sessions would be two wallets and the player would watch
their balance change by walking between screens. A session client under `lobby/` would make that
mistake the natural thing to do.

**`client/src/lobby/catalog.ts`** (25) — `fetchCatalog()`. Lobby-only by the same test, applied the
other way: does the game screen ever need this? It does not — a player inside Dragon Run has
already chosen. **Kernel means "more than one screen needs it"; a screen folder means "exactly one
does."** Putting the catalog in `core/` would have been the first thing to blur that line.

### Changes to existing files — what changed, and why

**`packages/contracts/src/index.ts`** — was `export {}`. Now `SCHEMA_VERSION`,
`SessionOpenResponse`, `GameCatalogEntry`, `GamesListResponse`, documented to the standard §12 sets
for the shapes it does define, since ARCHITECTURE defines neither of these yet.

Two decisions inside it worth pulling out:

- **`schemaVersion` is typed `number`, not the literal `1`.** A literal would make
  `if (r.schemaVersion !== SCHEMA_VERSION)` dead code *by construction* — the compiler would prove
  the check can never fire, and being checked when a newer server meets an older client is the one
  thing the field exists for. The type has to be able to represent the value the client does not
  expect.
- **`GameCatalogEntry` is `{ id, name }` and nothing else.** No `route` (step 05's, added when step
  05 has a router that needs it), no `status`, no per-game art. The absence *is* the design: the
  moment an entry carries per-game art, adding a game stops being data and starts being code, and
  this step's headline test stops meaning anything.

**`client/src/ui/topbar/` — NOT TOUCHED.** Worth stating explicitly. The balance is now the
server's, and the model and view needed no change at all: `main.ts` assigns `model.balance` and the
existing setter and re-render do the rest. That is step 02's model/view split earning its keep for
the first time.

**`client/src/main.ts`** — mounts the page first, *then* opens the session and fetches the catalog.
*What would have broken otherwise:* awaiting the network before the first paint would mean a dead
service renders a blank page, and step 03's shell — background, bar, reserved regions — would
vanish for a reason that has nothing to do with it. `Promise.allSettled`, not `all`: the catalog
failing should not cost the balance. No retry, no error screen — recovery is step 23, and a smaller
version invented here is what that step would have to unpick.

**`client/src/lobby/LobbyDomView.ts`** — gains `renderCatalog(games)` and a private `#tile()`.
Every entry renders identically: generic art, `name` as a live label. There is no per-game branch,
and that absence is the acceptance test. Entries beyond the four reserved slots are dropped with a
console warning rather than growing the grid — growing it would move the bottom bar, and a server
response does not get to make a layout decision.

**`client/index.html`** — a `.lobby-tile-name` rule. See the collision note below.

**`client/package.json`, `services/platform/package.json`** — both gain `@rfs/contracts`. The
service also gains `@types/node` (it is the only package that may see Node globals — the client
must not inherit them) and a `start` script that runs the **compiled** output.

**`services/platform/tsconfig.json`** — `types: ["node"]`, named explicitly rather than left to
ambient discovery, for the same reason.

**`package.json` (root)** — `dev` now builds `@rfs/contracts` first, because the client imports it
and Vite resolves the package through its built `dist/`; without that, `pnpm dev` from a clean
clone fails on a missing module. New `pnpm platform` script, deliberately separate from `dev` —
this step's headline test is *"restart the service, do not rebuild the client"*, which only means
anything if the two start independently.

---

## Decisions visible on screen

### The hero stays empty, and its label now says why

`heroColumn` is still a reserved 380 × 560 rectangle with nothing in it. "MOST POPULAR" is a
**ranking claim**, and there is exactly one game to rank — a featured slot naming the only entry
says nothing at all. Dragon Run goes in the grid's first cell instead, at **(432, 126)** — step
03's coordinates, unchanged. The region label reads
`heroColumn — MOST POPULAR, reserved (one game cannot be "most")` so the next person does not read
the emptiness as an oversight.

### The tile's name is at the TOP, and that position is temporary

The design (`docs/reference/mock-lobby.png`) puts a game's name at the **bottom** of its tile, over
the art's dark scrim. It cannot go there yet, and the first attempt proved it:

> `lobby.tile.placeholder` has **"GAME TITLE"** and **"PLACEHOLDER TILE"** baked into those exact
> pixels — `art_slot()` in `scene.py` draws them. A live name at `bottom: 34px` landed directly on
> top of the baked one and both became unreadable.

Real tile art carries no baked title, because the name is live text — that is the whole point of
one generic image plus a label. When it arrives, `top: 16px` becomes `bottom: 34px` and nothing
else changes. Leaving the placeholder's own baked text visible is not a defect either: it is an
honest signal that the art is a placeholder.

---

## Acceptance tests — raw output

### A · The service

```
$ pnpm platform
[platform] listening on http://localhost:4000
[platform] catalog: 1 game(s) — dragon-run
[platform] starting bankroll: 50,000,000 coins
[platform] cors allows: http://localhost:5173

$ curl -sS -i http://localhost:4000/games
HTTP/1.1 200 OK
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
Content-Type: application/json; charset=utf-8
Content-Length: 69
Cache-Control: no-store

{"schemaVersion":1,"games":[{"id":"dragon-run","name":"Dragon Run"}]}

$ curl -sS -i -X POST http://localhost:4000/session/open
HTTP/1.1 200 OK
Content-Type: application/json; charset=utf-8
Cache-Control: no-store

{"schemaVersion":1,"sessionId":"ec2729a2-ef8e-409c-a9aa-5cd3a657b728","balance":50000000}

$ curl -sS -X POST http://localhost:4000/session/open      # a second session
{"schemaVersion":1,"sessionId":"6a78ced9-a22a-4587-b519-e27b782ee1e0","balance":50000000}

$ curl -sS -i http://localhost:4000/nope
{"error":"no route for GET /nope","routes":["POST /session/open","GET /games"]}
```

**CORS, measured rather than assumed.** The curls above carry no `Origin`, which is why no
`Allow-Origin` appears — correct, not missing:

```
$ curl -i -H "Origin: http://localhost:5173" .../games | grep -i "access-control\|vary"
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Allow-Methods: GET, POST, OPTIONS

$ curl -i -H "Origin: http://evil.example" .../games | grep -i "access-control\|vary"
Access-Control-Allow-Methods: GET, POST, OPTIONS          <- no Allow-Origin: browser blocks

$ curl -i -X OPTIONS -H "Origin: http://localhost:5173" \
       -H "Access-Control-Request-Method: POST" .../session/open
HTTP/1.1 204 No Content
Access-Control-Allow-Origin: http://localhost:5173
```

**Why CORS is solved on the service and not with a Vite proxy.** A proxy would (a) reverse step
01's "no `vite.config.ts`" decision for a reason that is not about building, and (b) fix
development only — in production the client and this service are genuinely different origins and
the service needs these headers regardless. Fixing it where the problem actually lives means dev
and production take the same path.

### B · The lobby

```
TOP BAR
  balance text     = 50,000,000
  model.balance    = 50000000
  sessionId (from /session/open) = c649015e-54e1-4575-98b6-e988d127dfc4
  home disabled    = true

TILES
  middle                          x=0   y=66   1180×648  empty
  heroColumn — MOST POPULAR …     x=32  y=126  380×560   empty
  tileSlot 1                      x=432 y=126  348×270   FILLED  gameId=dragon-run  name="Dragon Run"
  tileSlot 2                      x=800 y=126  348×270   empty
  tileSlot 3                      x=432 y=416  348×270   empty
  tileSlot 4                      x=800 y=416  348×270   empty
  bottomBar — reserved, empty     x=0   y=714  1180×86   empty
```

**Proving the balance is the server's and not the old hardcode.** Both numbers are 50,000,000 *on
purpose*, so the only proof is to change one. `STARTING_BANKROLL` → `12_345_678`, rebuild and
restart **the service only**:

```
[platform] starting bankroll: 12,345,678 coins
{"schemaVersion":1,"sessionId":"32c1ebf8-…","balance":12345678}

BALANCE WIRE PROOF — service constant changed, client NOT rebuilt
  bar shows      = 12,345,678
  model.balance  = 12345678
  (TopBarModel still defaults to 50,000,000 in source — this is the server's number)
```

Restored to 50,000,000 afterwards.

### C · THE HEADLINE TEST — a second tile, with no client change

```
$ git status --short                                    # clean baseline
$ shasum -a 256 client/dist/assets/*.js
634db1bd8b2b458c7ec7d1c9551f62dc697340249efede5cb182b71b47eb05e1
$ stat -f '%Sm' client/dist/assets/*.js
Sep  6 14:21:27 2026
```

Add one object to `services/platform/src/catalog/games.ts`:

```
$ git diff --stat
 services/platform/src/catalog/games.ts | 1 +
 1 file changed, 1 insertion(+)
```

**One file. Nothing under `client/`, nothing under `packages/`.** Rebuild and restart the service
only, then refresh the browser:

```
[platform] catalog: 2 game(s) — dragon-run, tiger-gold
{"schemaVersion":1,"games":[{"id":"dragon-run","name":"Dragon Run"},
                            {"id":"tiger-gold","name":"Tiger Gold"}]}

client bundle sha AFTER : 634db1bd8b2b458c7ec7d1c9551f62dc697340249efede5cb182b71b47eb05e1
client dist mtime AFTER : Sep  6 14:21:27 2026        <- byte-identical, not rebuilt

TEST C — after adding one catalog entry, service restarted, client NOT rebuilt
  tileSlot 1  x=432 y=126  FILLED gameId=dragon-run name="Dragon Run"
  tileSlot 2  x=800 y=126  FILLED gameId=tiger-gold name="Tiger Gold"
  tileSlot 3  x=432 y=416  empty
  tileSlot 4  x=800 y=416  empty
```

**PASS.** The fake entry was reverted afterwards.

### D · Build and lint

```
$ pnpm -r build
client build: dist/assets/index-EHrinQyM.js  13.81 kB │ gzip: 5.30 kB
client build: Done
EXIT CODE = 0

$ pnpm lint
$ eslint .
EXIT CODE = 0
```

### E · The storage interface, proven by grep

```
$ grep -rn "InMemory" services/platform/src/
  src/storage/InMemoryRepository.ts:16:  class InMemorySessionRepository implements SessionRepository {
  src/storage/InMemoryRepository.ts:32:  class InMemoryWalletRepository implements WalletRepository {
  src/storage/InMemoryRepository.ts:77:  export function createInMemoryStorage(): Storage {
  src/storage/index.ts:18:              import { createInMemoryStorage } from './InMemoryRepository.js';
  src/storage/index.ts:32:              return createInMemoryStorage();

$ grep -rn "InMemory" services/platform/src/ --exclude-dir=storage
(no matches — nothing outside src/storage/ can name it)
```

And from the **emitted** `.d.ts`, so it is the compiler's opinion rather than the source's:

```ts
export declare function createStorage(): Storage;
```

The return type is the interface. Step 28 changes one line in `storage/index.ts`.

### The size audit, with one slot populated and three not

```
auditReservedSizes — with one slot populated and three not
  middle                     1180×648  empty   SKIPPED  no art by design
  heroColumn — MOST POPULAR   380×560  empty   SKIPPED  'lobby.hero.dragon-run' not in this manifest
  tileSlot 1                  348×270  FILLED  OK  'lobby.tile.placeholder' 348×270
  tileSlot 2                  348×270  empty   OK  'lobby.tile.placeholder' 348×270
  tileSlot 3                  348×270  empty   OK  'lobby.tile.placeholder' 348×270
  tileSlot 4                  348×270  empty   OK  'lobby.tile.placeholder' 348×270
  bottomBar — reserved        1180×86  empty   SKIPPED  no art by design

regions: 7   findings: 0
```

**0 findings, and a populated slot audits identically to an empty one — which is the correct
answer, not a lucky one.** The audit compares a region's **reserved rectangle** to its **art's
size**; it is a question about space, not about occupancy. `tileSlot 1` having a tile in it and
`tileSlot 2` not having one are both 348 × 270 rectangles whose art is 348 × 270. Each remaining
line:

- `middle`, `bottomBar` — `artId` is `null`. Neither is ever a picture; the bottom band has no
  asset **by design** (§1.6). Skipped permanently.
- `heroColumn` — its art is `lobby.hero.dragon-run`, which lives in the **game's** pack and is not
  in the shell manifest the client loads until step 12. Absent is not wrong; skipped until then.
- the four `tileSlot`s — art present, 348 × 270, matches the reserved rectangle. Checked, passing.

---

## What to run, and what to try breaking

Two processes now. They are separate on purpose.

```bash
pnpm -r build
```

```bash
pnpm platform
```

```bash
pnpm dev
```

Open **http://localhost:5173/**.

### 1. Add a game to the catalog — the whole point of the step

In `services/platform/src/catalog/games.ts`:

```ts
export const CATALOG: readonly GameCatalogEntry[] = [
  { id: 'dragon-run', name: 'Dragon Run' },
  { id: 'tiger-gold', name: 'Tiger Gold' },      // ← add this
];
```

```bash
pnpm --filter @rfs/platform build && pnpm platform
```

Refresh the browser. **Do not rebuild the client.** Expect a second tile in the grid's second cell
reading *Tiger Gold*, and:

```bash
git diff --stat
#  services/platform/src/catalog/games.ts | 1 +
```

**One file changed, none of it in `client/`.** Add two more and the third and fourth cells fill.
Add **six** and expect the extras dropped with a warning naming the numbers — because growing the
grid would move the bottom bar, and a server response does not get to make a layout decision:

```
[lobby] the catalog has 6 games but the layout reserves 4 tile slots. Showing the first 4;
        the rest need more reserved space in core/layout.ts, which is a layout change.

  tileSlot 1  FILLED dragon-run
  tileSlot 2  FILLED g2
  tileSlot 3  FILLED g3
  tileSlot 4  FILLED g4
```

### 2. Kill the service and reload — the shell must survive

Stop the platform process, refresh. **Expect the page to still render**: background, top bar,
reserved regions, badge. No tiles, the balance falling back to the model's default, and two
console errors:

```
[main] could not open a session: platform: could not reach http://localhost:4000/session/open.
  Is the platform service running?
    pnpm --filter @rfs/platform start
  A CORS rejection also lands here and looks identical — if the service IS running,
  check that its ALLOWED_ORIGINS covers this page’s origin.
```

That ordering is deliberate: the page is built before the network is touched, so a dead server
costs you the tiles and the balance — not step 03's entire lobby.

### 3. Break CORS and watch it look like a dead server

In `services/platform/src/config.ts`, change the allowed origin to
`'http://localhost:9999'`, rebuild, restart, refresh. **Expect the same error as test 2**, because
the browser refuses to hand the response to the page and `fetch` rejects identically. That is why
the message names both causes — it is the one failure that cannot tell you which it was.

### 4. Break the schema version

Bumping `SCHEMA_VERSION` in `packages/contracts` does **not** work as a test — both sides import
it, so they agree again immediately. To simulate a newer server, change the service only. In
`services/platform/src/index.ts`:

```ts
schemaVersion: SCHEMA_VERSION + 1,
```

Rebuild and restart the service, refresh, and open the console:

```
platform: /session/open arrived with schemaVersion 2, but this client understands 1.
The client and the platform service are out of step — rebuild and restart both.
```

The field is carried from the very first payload (§12.2) precisely so this is a sentence rather
than a missing property three files away.

### 5. Prove the balance is the server's

`STARTING_BANKROLL` in `config.ts` → any number. Rebuild and restart **the service only**, refresh.
Expect the bar to show your number. `TopBarModel.ts` still says `#balance = 50_000_000` and is never
edited — that default is a *prediction* (§7.5) which the first server message overwrites.

### 6. Try to reach the concrete storage class

In `services/platform/src/index.ts`, try:

```ts
import { createInMemoryStorage } from './storage/InMemoryRepository.js';
```

It compiles — TypeScript has no notion of a private folder — which is exactly why step 04's
acceptance test is a **grep** and not a promise. Run it:

```bash
grep -rn "InMemory" services/platform/src/ --exclude-dir=storage
```

Expect your new line, and expect that to be the failure. Then put it back.

### 7. MUST STAY WORKING — everything step 03 proved

```bash
pnpm --filter @rfs/client build && ls -la client/dist/assets/*.js
```

**Expect one chunk and no Pixi.** Then `/?debug=layout`: seven outlined regions, the band still
32/32 with a 20px gap, and — new — one of them with a tile in it. Toggle the outlines off and
**nothing moves**, populated slot included. And:

```bash
.venv/bin/python tools/assetgen/verify.py
```

still **PASS** — this step touched no art.

---

## Outstanding — owed by the owner's session, not this one

Unchanged from step 03. **None of these files were edited.**

1. **`docs/ART-BRIEF.md`** — horizontal padding **16 → 32**.
2. **`docs/ART-BRIEF.md`** — tile **348 × 270** (@2x **696 × 540**).
3. **`docs/ART-BRIEF.md`** — the three source faces as declared inputs, with provenance.
4. **`ERRATA-design-brief.md`** — §1.2's "230px wide column" → **380 × 560**.
5. **`ARCHITECTURE.md` §6.1** — the lobby bar (86) and the game bar (78) are different bars.
6. **`ARCHITECTURE.md`** — the reproducibility primitive is **pixel identity, not byte identity**.

### Raised by this step, also the owner's

7. **`ARCHITECTURE.md` §12`** — a §12.0 for the platform contracts. `SessionOpenResponse` and
   `GamesListResponse` are documented to §12 standard inside
   `packages/contracts/src/index.ts`, but ARCHITECTURE itself does not define them. The text is
   written to be lifted rather than reconstructed.
8. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
   The name is live now, so the baked one is a collision rather than a placeholder. That is an
   `assetgen` change and — per step 03's rule — art regeneration goes through review, so it is not
   done here.

---

## Not done here, deliberately

No click handler, no hover state, no cursor change on a tile. No router, no routes, no URL, no
`client/src/router/` (step 05). No second **real** game. No per-game art and no `route` field on a
catalog entry. No rollup or flash on the balance — that machinery belongs to spins, which do not
exist (step 21). No retry, no error screen, no reconnect (step 23). No round records, no `/spin`,
no bet (steps 14 and 22). No database (step 28). No WebSocket (step 25). Nothing under `games/`.
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and `CLAUDE.md` untouched.

Step 05 is the tile and routing. We do not start it now.
