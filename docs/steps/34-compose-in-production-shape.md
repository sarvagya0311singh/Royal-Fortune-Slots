# Step 34 — The Compose stack in production's shape

**§14 row 34** (added by this step, from the owner's brief): *"The local Compose stack reshaped to
mirror production — the slot service as its packaged Lambda behind the runtime stand-in, one
Dockerfile whose plain build Railway can use — and measured on a machine with Docker."*
Done-when: ***"From a fresh clone outside OneDrive, `docker compose up --build` serves the game with
every gate firing inside the stack, and a plain `docker build` picks its image from `RFS_SERVICE`."***

**Measured on:** Windows 11 Home 25H2 (build 26200.9974), Docker Desktop 4.100.0 (engine 29.9.3,
linux/amd64, WSL2 backend, Compose v5.7.1), Node 22.17.1 x64, pnpm 11.25.0.

| the brief's test | status |
|---|---|
| ARG-selected final stage (`RFS_SERVICE`) | **MEASURED**: `platform` → the platform image; no arg → the client image; `nope` → the build fails |
| 1 · `up --build`: db, slot (the Lambda), platform on an EMPTY database | **MEASURED**, cold, from a fresh clone at `C:\rfs-fresh` |
| 2 · nginx's two rules, and config through the slot | **MEASURED**: 404 / 200, config 200 through the platform |
| 3 · one real spin settled on the row | **MEASURED** through step 25's documented HTTP route, row read with `psql` in the db container |
| 4 · `down`/`up` keeps the player; `down -v` empties | **MEASURED** |
| 5 · the five gates inside the stack | **MEASURED**, all five |
| 6 · still unbroken outside Docker | **ALL PASS EXCEPT `pnpm deploy`**, which was ALREADY broken on Windows before this step (debt 107, the owner's ruling: record, do not fix). `slot:lambda` was measured on the package Docker built. |

**Debts closed by measurement: 102, 103, 104. Debt 105 measured (not closed).**

---

## 0 · THE DECISIONS

| decision | who | why | how to reverse |
|---|---|---|---|
| **`postgres:17` kept; Railway's database is to be PINNED to 17** | **owner** (asked: Railway's docs name no default) | Railway's PostgreSQL page names no major for a new database. Its image README says `:latest` "currently points to PostgreSQL 16"; its HA guide lists 14 to 18 as supported; its upgrade and HA guides require a pinned major (`:latest` is not supported). Every step ran on 17. | change the tag here and on Railway |
| **`pnpm deploy` tolerates a missing git**: `LAMBDA.json`'s `builtFrom` records `commit: null`, `uncommittedChanges: null` and `unknownBecause` | **owner** (asked: tolerate rather than install git) | MEASURED: the image has no `git` and `.dockerignore` leaves `.git` out, so `spawnSync('git')` returned `stdout: undefined` and `.trim()` threw — AFTER the package was written, so the slot image could not build. Installing git would be a new system dependency, and the commit would still be empty without `.git`. | install git and send `.git` into the context |
| **`pnpm deploy` on Windows is recorded, not fixed** (debt 107) | **owner** | one step per session; it is a Windows defect in a host tool, not the Compose shape | fix `spawnSync('pnpm')` for win32 in a later step |
| **One Dockerfile kept, with `ARG RFS_SERVICE=client` before the first `FROM` and a final `FROM ${RFS_SERVICE}`** | **owner** (D32-2, the brief) | Railway builds without `--target`, so it gets the LAST stage; the argument names which stage that is | a Dockerfile per service |
| **The slot stage runs `pnpm deploy` at build** and serves `.lambda/dragon-run` through `tools/lambda-local` | the brief | production runs the package on Lambda; a `node dist/index.js` process is something production will not have | step 32's two lines (`WORKDIR …/service`, `CMD node dist/index.js`) |
| **No change to `tools/lambda-local`** | decided, measured | its `server.listen(PORT)` names no host, so Node accepts connections on every interface. MEASURED: the platform container reached it as `http://slot:4100` (healthcheck and proxy). The brief's "bind 0.0.0.0" change was not needed. | — |
| **`--no-cache` for the timed build** | decided | the ARG measurement ran first (the brief's order) and warmed the build cache; `--no-cache` made the Compose build cold again | — |

---

## 1 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `docs/steps/34-compose-in-production-shape.md` | This document. |

### Changed files

| file | what changed | why — and what would have broken otherwise |
|---|---|---|
| `Dockerfile` | (1) `ARG RFS_SERVICE=client` before the first `FROM`, and a final stage `FROM ${RFS_SERVICE}`, with a header saying what a plain `docker build` makes. (2) The `slot` stage: `WORKDIR /repo`, `RUN pnpm deploy`, `CMD node … tools/lambda-local/index.ts .lambda/dragon-run`. (3) The header's slot and "Later" lines, with step 32's old words quoted beside the new. | (1) Without it, Railway's target-less build would produce whatever stage happens to be last (the client) for EVERY service. (2) Without it, the local stack runs a process production will not have, so a package that cannot load would pass locally and fail on AWS. |
| `compose.yaml` | The header: what each service stands in for in production; **the slot container exists only locally and is never deployed to Railway**; the slot's gate now fires at IMAGE BUILD (step 32's sentence quoted). The slot healthcheck comment (healthy = the package's init succeeded); the `SLOT_DEBUG` comment gains its PowerShell form. **No service definition changed** — the targets, ports, environment and healthchecks are step 32's. | The header would have described a stack that no longer exists. |
| `tools/slot-deploy/index.ts` | The `git` helper returns `null` when git cannot answer; `builtFrom` then records `commit: null, uncommittedChanges: null, unknownBecause: …`. With git present, the output is byte-for-byte what it was. | Without it the slot image cannot build at all (measured, below). Nothing reads `builtFrom` (searched). |
| `docs/decisions.md` | Step 34's lines appended. (The owner's 2026-11-22 deployment rulings were already in the working tree, uncommitted, before this step.) | rule 4 |
| `ARCHITECTURE.md` | §14: row 34 added after row 32, with a note. Row 32 unchanged. | — |

**Line endings:** every changed file is one style — `git ls-files --eol` shows `w/crlf` for each
(Windows checkout, `core.autocrlf=true`); this new file is `w/lf`. No `w/mixed`.

---

## 2 · ACCEPTANCE — raw output

### A · measured BEFORE anything relied on it: Docker reads a stage name through the ARG

A throwaway probe first (outside the repo), then the real Dockerfile from the fresh clone:

```
docker build --build-arg RFS_SERVICE=platform -t rfs-argcheck:platform .     EXIT=0 in 47s
  CMD=["node","dist/index.js"] WORKDIR=/repo/services/platform EXPOSE={"4000/tcp":{}}
docker build -t rfs-argcheck:default .                                        EXIT=0
  CMD=["nginx","-g","daemon off;"] WORKDIR=/ EXPOSE={"80/tcp":{}} ENTRYPOINT=["/docker-entrypoint.sh"]
docker build --build-arg RFS_SERVICE=nope .                                   EXIT=1
  ERROR: failed to build: failed to solve: nope: failed to resolve source metadata for docker.io/library/nope:latest: pull access denied …
```

**Said rather than smoothed over:** `nope` fails because Docker reads an unknown stage name as an
IMAGE name and cannot pull it. A real image name (`nginx`, `postgres`) would quietly build THAT image.
Debt 109.

### B · the git defect, measured before the fix

```
node:22.17.1-bookworm-slim:  git: not installed
spawnSync('git', ['rev-parse','HEAD']) → error: ENOENT | status: null | stdout: undefined
                                          trim THROWS: Cannot read properties of undefined (reading 'trim')
```

### C · a FRESH CLONE outside OneDrive

```
git diff --binary > step34.diff (15,470 bytes) · untracked: none (this document was written after)
git clone <working tree> C:\rfs-fresh ; git apply step34.diff → applied
clone HEAD 9e074d1 · node_modules: No such file or directory
the clone's git status == the working tree's
   M Dockerfile   M compose.yaml   M docs/decisions.md   M tools/slot-deploy/index.ts
```

### 1 · `docker compose build --no-cache` then `docker compose up --build -d` — empty database

```
compose build --no-cache EXIT=0 in 41s
#13 9.175 Progress: resolved 151, reused 0, downloaded 151, added 151, done        ← COLD (debt 103)
#13 9.548 Done in 9.2s using pnpm v11.25.0
#20 3.102 [deploy] validated games/dragon-run/math — 34 rules, all pass
#20 7.612 [deploy] validated the PACKAGED copy .lambda/dragon-run/dragon-run/math — 34 rules, all pass
#20 7.741 [deploy] invoked the package from a copy outside the repo: config 200 (dragon-run) · spin 200 [12,25,3,24,11] win 220,000 · forcedOffsets 400 (debug gate shut)
#20 7.742 [deploy] PACKAGED .lambda/dragon-run/ — 19 files, 101,396 bytes
```

```
volumes before: 0
db Up (healthy) · slot Up (healthy) · platform Up · client Up
slot-1  | [lambda-local:dragon-run] serving the PACKAGE .lambda/dragon-run/dragon-run/service/dist/lambda.js → handler, on http://localhost:4100
slot-1  | [lambda-local:dragon-run] init ok — the module loaded, so §9.3's ceiling and the maths projection passed
slot-1  | [lambda-local:dragon-run] debug gate shut
platform-1  | [platform] boot   migration 001 · applying 001_schema.sql
platform-1  | [platform] boot   migration 002 · applying 002_players.sql
platform-1  | [platform] boot   migration 003 · applying 003_levels.sql
platform-1  | [platform] boot   migration 004 · applying 004_names.sql
platform-1  | [platform] boot   storage: postgres postgres://rfs:***@db:5432/rfs · migrations 001, 002, 003, 004 · found 0 player(s) …
platform-1  | [platform] boot   levels: 20 (config/levels.json) · … · §9.7 ceiling: every value and their sum < 9,007,199,254,740,991
```

"34 rules" is now printed at BUILD (twice), not at boot: the container has no startup gate, as a Lambda
has none. (Migration 001 also prints six `trigger … does not exist, skipping` notices from its
`drop trigger if exists` lines; harmless on an empty database.)

**Image sizes (debt 105):** `slot` 751 MB · `platform` 751 MB · `client` 84.5 MB · `postgres:17` 671 MB
(base `node:22.17.1-bookworm-slim` 327 MB).

**Build time, honestly:** 41 s for the whole stack with no build cache; the base images were already
pulled (`node` by the git probe, `nginx` by the ARG check). The first-ever build on this machine
(the ARG check's platform image) took 47 s.

### 2 · nginx's rules, and config through the slot

```
/games/nope/assets/manifest.json → 404
/dragon-run → 200
/games/dragon-run/assets/manifest.json → 200
GET localhost:4000/slot/dragon-run/config (x-session-id) → HTTP200, …"minPlayerLevels":[1,1,1,3,5,8],"balance":50000000}
```

### 3 · one real spin, through step 25's documented route (`POST /slot/:gameId/spin`), on the row

```
POST /session/open {}   → {"sessionId":"82cf6008-…","playerId":"cb339b60-…","balance":50000000,…,"name":"PLAYER CB33"}
POST /slot/dragon-run/spin {"schemaVersion":1,"clientRoundId":"step34-1","betLevel":2}
                        → {"roundId":"r_ae3336ff-…","reelStops":[21,28,16,15,25],"totalWin":0,"balance":49980000,"xpGained":20000,…} HTTP200
POST /player/name {"name":"STEP 34"} → HTTP200
psql (db container):
  rounds   r_ae3336ff-… | step34-1 | dragon-run | 2 | 20000 | settled t | win 0 | [21,28,16,15,25] | cb339b60-…
  players  cb339b60-… | STEP 34 | level 1 | xp 20000 | wallet 49980000
```

### 4 · down / up, and down -v / up

```
docker compose down        → volume after down: royal-fortune-slots_db-data
docker compose up -d       → migrations 001, 002, 003, 004 · found 1 player(s)
  session/open {playerId: cb339b60-…} → "balance":49980000,"progress":{"level":1,"xp":20000,…},"name":"STEP 34"
docker compose down -v     → Volume royal-fortune-slots_db-data Removed
docker compose up -d       → migration 001 · applying … 004 · applying
  session/open {playerId: cb339b60-…} → "playerId":"cbe1f16d-…","balance":50000000,"xp":0,"name":"PLAYER CBE1"   (a NEW player, debt 83)
```

### 5 · the gates, inside the stack (each break made in the clone and restored)

```
a · WILD first in reel 1      docker compose build slot  BUILD EXIT=1
      [deploy] REFUSED — the maths in games/dragon-run/math is INVALID. …
        FAIL  R6 · WILD NEVER APPEARS IN REEL 1's STRIP
      [deploy] NOTHING WAS PACKAGED. .lambda/dragon-run does not exist.
      failed to solve: process "/bin/sh -c pnpm deploy" did not complete successfully: exit code: 1
b · 7th bet level 3602879701897 (and an 8 in minPlayerLevels)   BUILD EXIT=1
        FAIL  C1 · the largest theoretical win stays an exact integer
c · level 5 xpToNext 9007199254740992   up -d --build platform → platform Exited (1)
      Error: platform: §9.7's CEILING ASSERTION FAILED — level 5 costs 9,007,199,254,740,992 XP,
d · insert into schema_migrations values ('999','x.sql',0); restart platform → Exited (1)
      [platform] REFUSING TO START — … migrations: the database records 999, which this checkout has no file for. It was migrated by newer code; refusing to …
e · RFS_DB_PASSWORD=something-else docker compose up -d (existing volume) → platform Exited (1), db healthy
      [platform] REFUSING TO START — … password authentication failed for user "rfs"
restored: every file by git checkout; the 999 row deleted; the default password → all four running
the clone's git status after the gates: M Dockerfile, M compose.yaml, M docs/decisions.md, M tools/slot-deploy/index.ts (nothing else)
```

**Harness faults, re-run properly:**
- **Gate a, first attempt:** my `sed` did not match the strip's layout, and Git Bash's `sed -i`
  rewrote the file with LF endings. Restored with `git checkout`, then planted with node, keeping CRLF.
- **Gate c, first attempt:** `--tail 6` cut the ceiling line out of the log (the container exited 1).
  Re-run with the full log.
- **`docker cp`, twice:** a `/c/…` path, and then a nested `.lambda/.lambda` (the refused deploy left
  an empty `.lambda`). Moved into place.

### 6 · outside Docker, in the working tree (OneDrive)

```
pnpm -r build        every package Done                                  EXIT=0
pnpm lint                                                                EXIT=0
pnpm test            # tests 58 # pass 58 # fail 0 · # tests 3 # pass 3   EXIT=0
pnpm math:validate   34 rules checked, all pass.                         EXIT=0
pnpm chars           220 tracked text files read · no character nobody can see   EXIT=0
pnpm golden          spin 1f1cf5f8…b984 same · maths 312f28f8…216c same  EXIT=0
pnpm slot            math validated — 34 rules · listening on http://localhost:4100 · §9.3 ceiling · config HTTP 200
pnpm platform        storage: IN MEMORY · listening on http://localhost:4000 · levels: 20
pnpm dev             VITE v8.2.2 ready · Local: http://localhost:5173/ · root HTTP 200
pnpm deploy          [deploy] validated … 34 rules · [deploy] REFUSED — the build failed   EXIT=1   ← debt 107, PRE-EXISTING
pnpm slot:lambda     (on the package copied out of the slot image) init ok · debug gate shut
                     the platform in front of it: config HTTP 200
```

`pnpm deploy` on Windows: `spawnSync('pnpm', …)` gets `ENOENT` (Windows needs `pnpm.cmd` or a shell),
so the build step "fails" and the tool refuses. The same failure was measured before this step's
edits (the Windows check session), so it is **WINDOWS ENVIRONMENT / PRODUCT DEFECT, pre-existing**,
not this step's change.

---

## 3 · THE DEBT LIST

**Closed by measurement:** **102** (the Compose done-when: measured, on Windows), **103** (a cold
`pnpm install` in a container: 151 downloaded, 9.2 s), **104** (nginx: 404 under `/games/**`, 200 for
the SPA fallback).

**Measured, still open:** **105** — the images: slot 751 MB, platform 751 MB, client 84.5 MB.

**Added:**

| # | item | who owns it |
|---|---|---|
| **107** | **`pnpm deploy` does not run on Windows.** `tools/slot-deploy` spawns `pnpm` with no shell; on Windows that is `ENOENT`, and the tool refuses ("the build failed"). Inside Docker (Linux) it works. `pnpm slot:lambda` on Windows therefore has no package unless one is copied out of the slot image. | a later step (owner's ruling: record, not fix) |
| **108** | **`pnpm slot:debug` does not run on Windows** (measured in the Windows check session): pnpm runs scripts through cmd.exe, which cannot read `SLOT_DEBUG=1 pnpm …`. The PowerShell form is `$env:SLOT_DEBUG='1'; pnpm slot`. The step docs' other `VAR=value` commands have the same problem. | a later step |
| **109** | **`RFS_SERVICE` set to a real image name builds that image.** A stage name is required; `nope` fails, but `nginx` would succeed and be wrong. Railway's variable must be exactly `platform` or `client`. | step 37 (Railway setup) |
| **110** | **`LAMBDA.json` built in Docker records no commit** (`commit: null`, with its reason). The package itself is unaffected; nothing reads `builtFrom`. | a note — step 36 may want the commit (a build arg) |

**Raised, not resolved:** §14 has no row 33. This step's number came from the owner's brief; nothing
was invented for 33.

---

## WHAT WAS PROVED

- One Dockerfile serves both Compose (explicit targets) and a target-less build: `RFS_SERVICE`
  selects the stage, the default is the client, and a non-image name fails.
- The slot service runs locally **as its Lambda package**, built and gated at image build by
  `pnpm deploy`, served by lambda-local, reached by the platform through `SLOT_SERVICES` across
  containers.
- From a fresh clone outside OneDrive on Windows: a cold build, an empty database migrated
  001 → 004, a real spin settled on the row, the balance kept across `down`/`up`, an empty start
  after `down -v`, nginx's two rules, and all five gates refusing inside the stack.
- Everything outside Docker unchanged, except the pre-existing Windows `pnpm deploy` defect.

## WHAT WAS NOT

- **The real AWS Lambda runtime.** lambda-local is a stand-in; Function URL event details beyond
  what `lambda.ts` reads, cold starts, memory limits and Node 22 on AWS are unmeasured.
- **SigV4 signing** (step 35). The platform calls the slot with no signature here.
- **Railway's builder**, and how it passes `RFS_SERVICE`: measured with Docker's builder only.
- **Railway's Postgres**: `postgres:17` stands in for it; TLS, connection limits and Railway's image
  are unmeasured.
- **A browser.** No spin was pressed in a browser against the stack. That is the owner's (rule 5).
- **`SLOT_DEBUG=1` through Compose** was not exercised.
- **The images were not slimmed** (debt 105).

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING — PowerShell

Docker Desktop must be running ("Engine running"). Nothing may hold :4000 or :8080 (a `pnpm platform`
or `pnpm dev` in another window — stop it with Ctrl+C there).

**The stack, from the fresh clone** (`C:\rfs-fresh` already holds this step's diff; or clone again
after committing):

```powershell
cd C:\rfs-fresh
```
```powershell
docker compose up --build
```

Then open **http://localhost:8080** and spin. Expect `db` healthy, then `slot` healthy
(`init ok … debug gate shut`), then `platform` with `migrations 001, 002, 003, 004` and `levels: 20`.
Stop with Ctrl+C, or from another window:

```powershell
docker compose down
```

| try this (in `C:\rfs-fresh`, a second PowerShell window) | what should happen |
|---|---|
| `docker compose down` then `docker compose up` | Same browser, same balance, level and name. |
| `docker compose down -v` then `docker compose up` | Migrations from 001; you are a NEW player at 50,000,000. |
| Put `"WILD"` as the first symbol of the first strip in `games\dragon-run\math\reelStrips.json`, then `docker compose build slot` | The BUILD fails: `FAIL R6`, `NOTHING WAS PACKAGED`. Undo with `git checkout -- games/dragon-run/math/reelStrips.json`. |
| Add `3602879701897` to `betLevels` and an `8` to `minPlayerLevels` in `betLevels.json`, then `docker compose build slot` | `FAIL C1`. Undo with `git checkout`. |
| Set level 5's `xpToNext` to `9007199254740992` in `services\platform\config\levels.json`, then `docker compose up -d --build platform` and `docker compose logs platform` | `§9.7's CEILING ASSERTION FAILED`; platform `Exited (1)`. |
| `docker compose exec db psql -U rfs -d rfs -c "insert into schema_migrations values ('999','x.sql',0)"` then `docker compose restart platform` | `the database records 999 … refusing to run older code`. Undo: `… -c "delete from schema_migrations where version='999'"`, then `docker compose up -d`. |
| `$env:RFS_DB_PASSWORD='something-else'; docker compose up -d` on an existing volume | `password authentication failed for user "rfs"`. Undo: `Remove-Item Env:RFS_DB_PASSWORD; docker compose up -d`. |
| `curl.exe -s -o NUL -w "%{http_code}" http://localhost:8080/games/nope/assets/manifest.json` | `404` |
| `curl.exe -s -o NUL -w "%{http_code}" http://localhost:8080/dragon-run` | `200` |
| `docker build --build-arg RFS_SERVICE=platform -t try:platform .` then `docker inspect try:platform --format '{{json .Config.Cmd}}'` | `["node","dist/index.js"]`. With no `--build-arg`: nginx. With `RFS_SERVICE=nope`: the build fails. |

**Outside Docker — still the everyday way** (three windows, in the repository):

```powershell
pnpm slot
```
```powershell
pnpm platform
```
```powershell
pnpm dev
```

**Left on this machine by this step:** the clone `C:\rfs-fresh`; the images
`royal-fortune-slots-slot`, `-platform`, `-client`, `postgres:17`, `nginx:1.27-alpine`,
`node:22.17.1-bookworm-slim`, `alpine:3.20` (the ARG probe) and Docker's build cache; and, ignored by
git, `.lambda\dragon-run` in the working tree (the package copied out of the slot image, for
`pnpm slot:lambda` while debt 107 stands). No container is running and no volume exists.

---

## NOT DONE HERE

- No SigV4 (step 35), nothing on AWS (step 36), nothing on Railway (step 37).
- No change to game, platform or maths behaviour.
- Debts 107 and 108 recorded, not fixed (the owner's ruling).
- Nothing committed.
