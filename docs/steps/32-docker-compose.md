# Step 32 — Docker Compose

**§14 row 32** (row 30 before the owner's split): *"Both services plus the database, one command."*
Done-when: ***"A fresh clone runs the whole stack with no manual setup."***

## THE DONE-WHEN IS NOT MET. IT WAS NOT MEASURED, AND THIS DOCUMENT DOES NOT CLAIM IT.

**This machine has no container runtime at all.** Checked before any file was written:
- `docker`: command not found;
- no `Docker.app` (Spotlight finds no `com.docker.docker`);
- no OrbStack, Colima, Lima, Podman or nerdctl;
- nothing in `brew list`.

So no image was built, no container ran, and `docker compose up` was never typed.

**Standing rule 3 applies:** *"STOP AND REPORT, RATHER THAN WORK AROUND, IF a done-when turns out
unsatisfiable."* **DECIDED WITHOUT THE OWNER:** I did **not** install a container runtime (Docker
Desktop, or Colima with the Docker CLI through Homebrew). It is a persistent change to his machine:
a Linux VM, about a gigabyte, its own licence terms in Docker Desktop's case. Nothing in the brief
authorised it. The least surprising path was:

1. **Build the Compose stack in full**: `Dockerfile`, `compose.yaml`, `.dockerignore`,
   `client/nginx.conf`.
2. **Rehearse every command the containers run, natively, from a genuinely fresh clone**, against an
   empty database. This is the done-when's spirit — "no manual setup" from what the repository
   holds — with the container boundary itself left unmeasured.
3. **Fire every gate from that clone.**
4. **Show the non-Compose paths unbroken** (ruling 4). Those *are* measured.
5. **Give the owner a runbook** (at the end) that measures the rest in about ten minutes, once
   Docker exists.

| the brief's test | status |
|---|---|
| a fresh clone, one command, a real spin in a browser against it | **NOT MEASURED in Compose.** Measured natively from a fresh clone with the containers' own commands: a real press of SPIN on the production build, an empty database migrated 001 → 004, the round on the row. |
| each gate refusing bad data **from inside a container** | **NOT MEASURED in a container.** All four fired from the fresh clone with the containers' start commands. |
| the stack stopped and restarted with the balance intact | **NOT MEASURED in Compose** (it rests on the named volume `db-data`). Measured natively: the platform restarted, the same player's balance and XP intact. |
| the non-Compose paths unbroken | **MEASURED**: `pnpm slot`, `pnpm platform`, `pnpm dev`, `pnpm deploy`, `pnpm slot:lambda`, the golden. |

---

## 0 · THE DECISIONS (DECIDED WITHOUT THE OWNER, each reversible)

| decision | why | how to reverse |
|---|---|---|
| **No container runtime installed** (above) | a VM on the owner's machine is his call | install Docker Desktop or `brew install colima docker docker-compose && colima start` |
| **One `Dockerfile`, four stages** (`build`, `slot`, `platform`, `client`) | the three runnable images are one workspace; `pnpm -r build` builds all of it in order. Three Dockerfiles would be three copies of install-and-build. | split per service |
| **The whole repository is copied into the Node images** | the slot gate spawns `tools/math-validate` and reads `games/*/math/` by path; the platform reads its migrations from `src/` and `config/levels.json`. Copying only `dist/` would break four things on purpose. | a slimmer final stage, once measured |
| **Node 22.17.1 on Debian `bookworm-slim`, not Alpine** | the version every step ran on; glibc, because the lockfile's bundler bindings for Linux are the `-gnu` builds | change the tag |
| **pnpm 11.25.0, `install --frozen-lockfile`** | `packageManager` in `package.json`; the lockfile decides or the build stops | — |
| **`postgres:17`** (the major pinned, not the minor) | the schema needs 17; a minor update is a bug fix. The host runs 17.11. | pin a minor |
| **The client is the production build served by nginx 1.27**, with §13's two hosting rules in `client/nginx.conf` | the first production-shaped hosting this project has. `vite preview` breaks the `/games/**` rule (step 24 measured it). | serve `pnpm dev` in a container instead |
| **Published:** client on **8080**, platform on **4000**. **Not published:** the slot service and the database | the browser talks to the platform directly, and the bundle is built for `localhost:4000`. §5: nothing outside reaches the maths. A host Postgres on 5432 is not disturbed. | the `ports:` lines |
| **The database password** is `${RFS_DB_PASSWORD:-rfs-local-only}`: from the environment, with a **documented local default** for a database published nowhere. One variable feeds both Postgres and the platform's `DATABASE_URL`. | ruling 3: no secret committed | set `RFS_DB_PASSWORD` |
| **The balance lives in the named volume `db-data`**; `docker compose down -v` is the one way to start empty | ruling: "stopped and restarted with the balance intact" | — |
| **The slot service has a healthcheck** (its config route answers only after the gate, the ceiling and the maths load). **The platform waits** for a healthy database and a healthy slot service. | a platform that boots before its slot service answers the first config with a 502 | `depends_on` |
| **`SLOT_DEBUG` off by default** in Compose, as in `pnpm slot` | §8.7: a caller who can force offsets chooses their payout | `SLOT_DEBUG=1 docker compose up` |
| **`docs/` stays out of the build context** (`.dockerignore`) | nothing runs from it; it carries the reference images | the ignore line |

---

## 1 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `compose.yaml` | **The stack, one command** (`docker compose up --build`). **Today:** `db` (Postgres 17, volume `db-data`, healthcheck), `slot` (healthcheck on its config route), `platform` (`DATABASE_URL`, `SLOT_SERVICES=dragon-run=http://slot:4100`, `ALLOWED_ORIGINS=http://localhost:8080`, on :4000), `client` (nginx on :8080). The header says what is published and why, the password rule, and the volume rule. **Later:** a second slot is one more service and one more `SLOT_SERVICES` entry. **Why at the root:** `docker compose` looks for it there; it describes the whole repository. |
| `Dockerfile` | **One build, three images.** **Today:** `build` (pnpm install from the lockfile, `pnpm -r build`, `VITE_PLATFORM_URL` baked as `http://localhost:4000`); `slot` and `platform` (`node dist/index.js` in each package); `client` (nginx with `client/dist`). **Later:** phase 2's AWS deploy is `pnpm deploy`'s package, not this. **Why one file:** one workspace. |
| `client/nginx.conf` | **How the built client is served.** **Today:** `/games/**` never falls back (a missing pack must 404); everything else falls back to `index.html`; `.fnt` served as text. **Why here:** it is the client's hosting, beside the client. |
| `.dockerignore` | **What never enters an image.** Every host-built `node_modules` and `dist`, `.git`, `.lambda`, `.claude`, the Python venvs, `docs/`. So an image is built from the sources and the lockfile alone — the fresh-clone rule, applied to the image. |
| `docs/steps/32-docker-compose.md` | This document. |

**Changed files:** none outside the four above. No source file changed for Compose. Every service
already took its port, its slot-service address, its database and its allowed origins from the
environment, which is what made a container configuration possible without code.

---

## 2 · ACCEPTANCE — raw output

### A · the Compose files, checked as far as a machine with no Docker can check them

`docker compose config` needs Docker. Ruby's YAML parser (the only one here) read `compose.yaml`, and
every `build.target` was checked against the `Dockerfile`'s stages:

```
project: royal-fortune-slots
  db        image postgres:17      ports (none)     depends                                      health yes
  slot      build target slot      ports (none)     depends                                      health yes
  platform  build target platform  ports 4000:4000  depends db:service_healthy slot:service_healthy  health -
  client    build target client    ports 8080:80    depends platform                             health -
volumes: db-data
Dockerfile stages: build, slot, platform, client
every build target in compose.yaml exists in the Dockerfile
```

**The lockfile can install on Linux:** it carries `@rolldown/binding-linux-arm64-gnu` and `-x64-gnu`
(Vite's bundler), with `os: [linux]`. That is why the Node stages are glibc (`bookworm-slim`).

### B · a FRESH CLONE, in a directory that has never built this project

```
git clone /…/Royal-Fortune-Slots  …/scratchpad/fresh-clone-u32      (the directory did not exist)
git apply <this run's diff, 164,027 bytes> + the 17 untracked files     (exactly what the owner will commit)
clone HEAD 1f689ea · node_modules: No such file or directory · services/platform/dist: No such file or directory
the clone's git status == the working tree's
pnpm 11.25.0 · node v22.17.1
pnpm install --frozen-lockfile        Done in 878ms using pnpm v11.25.0
VITE_PLATFORM_URL=http://localhost:4600 pnpm -r build    every package: Done
```

**Said rather than smoothed over:** the install took 0.9 s because pnpm's content-addressed store on
this machine was warm. The clone held no `node_modules`; the store is per-user, outside every
repository. A container would download every package. That leg is measured nowhere in this run.

**An empty database, standing in for Compose's `POSTGRES_DB`** (`createdb rfs_fresh`, 0 tables). The
containers' commands were run from the clone:
- the slot service `node dist/index.js` on :4500;
- the platform `node dist/index.js` on :4600 (`DATABASE_URL=…/rfs_fresh`);
- the client's production build, served on :4700.

```
[platform] boot   migration 001 · applying 001_schema.sql
[platform] boot   migration 002 · applying 002_players.sql
[platform] boot   migration 002 · found     0 pre-29 wallet(s) holding 0 — 0 open (0), 0 closed (0)
           … (002's report: moved 0, closed 0, dropped 0, players 0)
[platform] boot   migration 003 · applying 003_levels.sql
[platform] boot   migration 004 · applying 004_names.sql
[platform] boot   storage: postgres postgres://localhost/rfs_fresh · migrations 001, 002, 003, 004 · found 0 player(s), 0 session(s) …
[platform] boot   levels: 20 (config/levels.json) · … · §9.7 ceiling: every value and their sum < 9,007,199,254,740,991
[slot:gate] boot   math validated — 34 rules, all pass (77 ms)
[slot:dragon-run] boot   §9.3 ceiling · maxBet 2,000,000 (betLevels.json) × 50 lines (paylines.json) × 50 (paytable.json, PIC1 × 5) = 5,000,000,000 < 9,007,199,254,740,991
[slot:dragon-run] boot   debug gate SHUT — forcedOffsets is refused (open it with SLOT_DEBUG=1)
```

**This is the first time the four migrations ran from zero on an empty database.** Every earlier boot
met step 28's tables.

**A real spin, in a browser, against it.** The installed Chrome, headless, pressed the SPIN button with
a real mouse event on the **production** build. The development-only handles (`window.net`) are not
in that build, as they will not be in the container, so the player came from `localStorage` and the
numbers from the database:

```
production page, before {"handles":["fsm","spin","topBar","controls"],"player":"c88893e5-…","balanceModel":50000000,"level":1}
row before 50000000 1/0 rounds 0
production page, after  {"player":"c88893e5-…","balanceModel":50020000,"level":1}
row after  50020000 1/20000 rounds 1
the round  r_484001ba-… | total_bet 20000 | totalWin 40000 | reelStops [26, 21, 0, 13, 23] | xpGained 20000 | progress {"xp": 20000, "level": 1, "xpToNext": 400000}
```

### C · stopped and restarted with the balance intact (natively)

```
the platform stopped and started again on rfs_fresh
[platform] boot   storage: … migrations 001, 002, 003, 004 · found 2 player(s), 3 session(s) …, 1 settled round(s) …
after the restart, the same player: 50020000 {'level': 1, 'xp': 20000, 'xpToNext': 400000} PLAYER C888
```

In Compose, this rests on `db-data` (a named volume survives `down` and `up`; `down -v` deletes it).
**Not measured.**

### D · every gate refusing bad data, from the fresh clone, with the containers' start commands

```
1 · slot      a WILD at the top of reel 1's strip       FAIL  R6 · WILD NEVER APPEARS IN REEL 1's STRIP          exit 1 (REFUSED)
2 · slot      a 7th bet level 3,602,879,701,897           FAIL  C1 · the largest theoretical win stays an exact integer   exit 1 (REFUSED)
3 · platform  the database records migration 999 (newer)  [platform] REFUSING TO START … migrations: the database records 999, which this checkout has no file for.
                                                          It was migrated by newer code; refusing to run older code against it.          exit 1
3b· platform  DATABASE_URL set, no Postgres there         [platform] REFUSING TO START — DATABASE_URL is set, so storage must be Postgres, and it could not be opened.  exit 1
4 · platform  §9.7: level 5 costs 2^53                    Error: platform: §9.7's CEILING ASSERTION FAILED — level 5 costs 9,007,199,254,740,992 XP …  exit 1
control       every file restored                         slot: listening (STARTED) · platform: migrations 001, 002, 003, 004 … (STARTED)
```

**Said rather than smoothed over:** the first run of 3 and of the platform control failed with
`ERR_SOCKET_BAD_PORT … NaN`. The cause was the **harness**: zsh does not word-split an unquoted `$2`,
so `PORT` received the whole variable string. Both were re-run with the variables passed properly
(above).

In Compose each refusal is a container that exits, and `docker compose up` reports it as exited and
not serving. **Not measured.**

### E · the non-Compose paths, unbroken (ruling 4) — in the working tree

```
pnpm slot           [slot:gate] boot   math validated — 34 rules, all pass · listening on http://localhost:4100 · §9.3 ceiling …   (serving at 5 s)
pnpm platform       (PORT=4900 — the owner's own platform held :4000 throughout)  storage: IN MEMORY … · listening on http://localhost:4900 · levels: 20 …
pnpm deploy         [deploy] validated games/dragon-run/math — 34 rules, all pass
                    [deploy] validated the PACKAGED copy .lambda/dragon-run/dragon-run/math — 34 rules, all pass
                    [deploy] invoked the package from a copy outside the repo: config 200 (dragon-run) · spin 200 [0,4,6,23,12] win 0 · forcedOffsets 400 (debug gate shut)
                    exit 0
pnpm slot:lambda    [lambda-local:dragon-run] init ok — the module loaded, so §9.3's ceiling and the maths projection passed · config via the package: HTTP 200
pnpm golden         spin hash 1f1cf5f8… same · maths hash 312f28f8… same
pnpm dev            (the client dev server, used by every test in units 30 and 31)
```

**Said rather than smoothed over:** a `perl` alarm stops `pnpm` but not the `node` child it started.
Two children were left listening on :4100 and :4900. They were stopped by their LISTEN sockets
before `pnpm slot:lambda` (which refused at first, correctly, because :4100 was taken).

### Still true

```
pnpm -r build · pnpm lint · pnpm test (58 + 3) · pnpm math:validate (34) · pnpm chars (213 files) — all exit 0
```

`pnpm chars` found two more raw bidirectional characters during this unit: in step 31's document and
in `decisions.md`, where a `\u202E` escape had been written as the character. One of them was in a
`curl` line the owner is told to copy. Both are fixed. This is the second time in the run the tool
caught its own defect class (step 31 §0). A third came while writing THIS paragraph: the escape in the
sentence above was stored as the raw character too. It is fixed; `pnpm chars` is the only reason anyone
would know.

---

## 3 · THE DEBT LIST

**Added:**

| # | item | who owns it |
|---|---|---|
| **102** | **THE DONE-WHEN IS UNMEASURED: no container runtime on this machine.** No image built, no container run, no gate fired inside a container, no volume restarted. The runbook below measures it. | **the owner** (install a runtime, run the runbook) |
| **103** | **A cold `pnpm install` was never measured.** The rehearsal's install used this machine's warm pnpm store; a container downloads everything. | the owner, with 102 |
| **104** | **nginx's two hosting rules are unmeasured.** The rehearsal served the build with `vite preview`, which falls back under `/games/**` (the known defect the nginx file exists to avoid). | the owner, with 102 |
| **105** | **The images are large**: the whole repository and its `node_modules`, in three images. Size was not a goal. | phase 2 (deploy), if it matters |
| **106** | **The client bundle bakes `http://localhost:4000`** at image build. Serving the stack on another host or port means rebuilding with `--build-arg VITE_PLATFORM_URL=…` and changing `ALLOWED_ORIGINS`. `127.0.0.1:8080` is a different origin from `localhost:8080`, so another player (step 29's report (c)). | a note |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING — the runbook for debt 102

**Once**, install a container runtime. Either Docker Desktop, or:

```bash
brew install colima docker docker-compose && colima start
```

Stop anything holding :4000 or :8080 (a `pnpm platform`, for instance):

```bash
lsof -ti tcp:4000,8080 -sTCP:LISTEN | xargs kill
```

**The done-when — from a FRESH clone, in a directory that has never built this project.** Commit and
push this run's work first: a clone holds only what is pushed.

```bash
git clone https://github.com/sarvagya0311singh/Royal-Fortune-Slots.git /tmp/rfs-fresh && cd /tmp/rfs-fresh && docker compose up --build
```

Then open `http://localhost:8080` and spin. Expect:
- `db` healthy, then `slot` healthy (its log says `math validated — 34 rules`);
- `platform` logs `migrations 001, 002, 003, 004` and `levels: 20`.

| try this | what should happen |
|---|---|
| `docker compose down` then `docker compose up` (no `--build`) | Same browser, same balance, same level, same name (volume `db-data`). |
| `docker compose down -v` then `up` | A new empty database: migrations from 001, and you are a NEW player at 50,000,000 (your browser's id is unknown, debt 83). |
| In the clone, plant `"WILD"` first in `games/dragon-run/math/reelStrips.json`'s first strip, then `docker compose up --build slot` | `slot` exits: `FAIL R6`. `platform` never starts, because it waits for a healthy slot. |
| Add a seventh bet level `3602879701897` (and an 8 to `minPlayerLevels`), then rebuild `slot` | `FAIL C1`; `slot` exits. |
| Set level 5's `xpToNext` to `9007199254740992` in `services/platform/config/levels.json`, then rebuild `platform` | `platform` exits: `§9.7's CEILING ASSERTION FAILED`. |
| `docker compose exec db psql -U rfs -d rfs -c "insert into schema_migrations values ('999','x.sql',0)"`, then `docker compose restart platform` | `platform` exits: `the database records 999 … refusing to run older code`. (Delete the row to recover.) |
| `curl -s localhost:8080/games/nope/assets/manifest.json -o /dev/null -w '%{http_code}\n'` | `404`, not 200. §13's rule (debt 104). |
| `curl -s localhost:8080/dragon-run -o /dev/null -w '%{http_code}\n'` | `200` (the SPA fallback). |
| `RFS_DB_PASSWORD=something-else docker compose up` on an EXISTING volume | The platform cannot log in. Postgres set the password when the volume was created. Use `down -v`, or the old password. |

**Outside Compose — still the everyday way:**

```bash
pnpm -r build && DATABASE_URL=postgres://localhost/rfs pnpm platform
```

Plus `pnpm slot:debug` and `pnpm dev`, as at step 30.

---

## NOT DONE HERE

- **No container ran** (debt 102). No AWS: Compose is local, and `pnpm deploy`'s Lambda package is
  untouched.
- No change to any service's code: everything Compose needed was already an environment variable.
- No phase 2.
