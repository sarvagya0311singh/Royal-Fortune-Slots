# Step 40 — Railway: client, platform and Postgres live, calling the real Synth Run Lambda

**§14 row 40** (added by this step): *"One Railway project, three services built from `main` by
watch paths: `client` (nginx; Dockerfile stage `client` by `RFS_SERVICE`; `VITE_PLATFORM_URL` baked
at build), `platform` (stage `platform`; `DATABASE_URL` over the private network; SigV4 to the
Lambda `rfs-synth-run` in `ap-southeast-2`), and managed PostgreSQL pinned to 17. Settings in the
dashboard, recorded in the step doc. No code change."* Done-when: ***"The public client plays a spin
that settles in Railway's Postgres; the player keeps balance, level and name across a platform
redeploy; a missing AWS secret fails the new deployment while the old keeps serving; a wrong region
answers 502 with no debit."***

**Branch:** `main`, by the owner's TEMPORARY ruling (§0). **Not committed.**
**Measured on:** Windows 11 Home, Node 22.17.1 x64, Railway CLI 5.75.0 (`railway.cmd`), psql 15
(`C:\Program Files\PostgreSQL\15\bin`), the in-app browser, `curl.exe`. Railway trial (30 days or
$5), project `royal-fortune-slots`, environment `production`, region `iad` (US East).

## THE LIVE URLS

| what | URL |
|---|---|
| **the game (client)** | **https://client-production-d98bf824.up.railway.app/** |
| the platform | https://platform-production-07e8da26.up.railway.app (`/games` is its healthcheck) |
| Postgres | private only — `postgres.railway.internal:5432`, reached from this PC by `railway.cmd connect Postgres` |
| the slot service | the Lambda `rfs-synth-run`'s Function URL (`ap-southeast-2`, `AWS_IAM`) — not printed here; it is in `SLOT_SERVICES` |

| the brief's proof | status |
|---|---|
| D1 · the stage chosen by `RFS_SERVICE`; `VITE_PLATFORM_URL` baked in | **MEASURED** — debt 106 CLOSED |
| D2 · the platform's boot on Railway | **MEASURED** |
| D3 · the lobby; nginx's two rules live | **MEASURED** |
| D4 · a real spin, SETTLED in Railway's Postgres; latency | **MEASURED** |
| D5 · persistence across a platform redeploy; the client untouched; a docs-only commit builds nothing | **MEASURED** — the owner's push of `7df8b0d` was SKIPPED by both services |
| D6 · CORS | **MEASURED** |
| D7 · fail closed without the secret; the old deployment keeps serving | **MEASURED** |
| D8 · a wrong region: boots, 502, no debit | **MEASURED** |
| D9 · sleep and wake | **MEASURED** — the client asleep in 2–4 min, the platform after more than 6; each wakes in ~1 s and the game plays |
| D10 · cost | **MEASURED** — under one cent of the trial's $5; memory 137 / 40 / 53 MB |

---

## 0 · THE BRANCH — the owner's TEMPORARY ruling

Checked first: the tree clean; `main` = `origin/main` = `dev` = `origin/dev` = `2df87a0`. Then
`git switch main`. This step is worked on `main` until the game is live, because Railway deploys
from `main` and the owner wanted one branch while wiring it up; development returns to `dev`
afterwards (§7). Step 39's "nothing is committed to `main` directly" is suspended for this step
only. Recorded first among step 40's lines in `docs/decisions.md`.

---

## 1 · WHAT RAILWAY'S DOCS SAY (PART A) — and what was measured instead of trusted

| question | the docs | measured |
|---|---|---|
| **Build-time variables** | a variable reaches a Dockerfile build only through an `ARG` declaring it (https://docs.railway.com/guides/dockerfiles). A global `ARG` before the first `FROM`, and stage selection, are NOT documented. | Railway builds with **BuildKit** (the Builder setting says so) and the global `ARG RFS_SERVICE` **does** receive the service variable: the platform built `[platform 1/1]`, the client `[client 1/3…3/3]`, neither touching the other's stage. No Dockerfile change. |
| **Config as code** | **deprecated**: "New services cannot opt into Config as Code"; existing files "stop being read on 2026-12-01" (https://docs.railway.com/infrastructure-as-code, https://docs.railway.com/guides/config-as-code). Its replacement, Infrastructure as Code (`.railway/railway.ts`), needs the `railway` npm package and `railway config apply`, and documents no builder, Dockerfile path, watch paths, restart policy or build args (https://docs.railway.com/infrastructure-as-code/reference). | The dashboard confirmed it ("services that have never used Config as Code cannot opt in"). **Owner's ruling: option 3 — the dashboard, recorded here (§2).** Debt 121. |
| **Watch paths** | gitignore-style, from `/`; a commit matching none "will skip creating a new deployment" (https://docs.railway.com/guides/build-configuration) | set per service (§2); the docs-only test is the owner's commit (§5) |
| **Private networking** | on the Free plan; WireGuard-encrypted; use `http://`, not TLS; Postgres's `DATABASE_URL` is the private one (https://docs.railway.com/networking/private-networking/how-it-works, https://docs.railway.com/databases/postgresql, https://docs.railway.com/reference/pricing/plans) | `storage: postgres postgresql://postgres:***@postgres.railway.internal:5432/railway` — **no `pg` change** |
| **PORT** | Railway injects `PORT`; a domain detects a single listening port; set `PORT` when the app ignores it (https://docs.railway.com/guides/healthchecks, https://docs.railway.com/networking/domains/working-with-domains) | the platform reads `PORT` (`config.ts:17`) and `listen(PORT)` names no host → `listening on … 8080`; the client is given `PORT=80` (nginx) |
| **Healthchecks** | run only at deploy; the new deployment is made active only after passing; default window 300 s (https://docs.railway.com/guides/healthchecks) | platform `/games` (an existing route, answered only after storage and migrations), client `/`; a failing deployment left the old one serving (D7) |
| **Sleeping** | Free-plan services run "serverless": asleep 5–10 min after the last OUTBOUND traffic, woken by inbound; trial services do NOT sleep unless Serverless is enabled; the first request may 502 (https://docs.railway.com/reference/app-sleeping, https://docs.railway.com/reference/pricing/free-trial, https://docs.railway.com/pricing/cost-control) | §3 D9 |
| **WebSockets** | HTTP/1.1 WebSockets supported, exempt from the idle limits (https://docs.railway.com/networking/public-networking/specs-and-limits) | the game played over `wss://` (D3) |
| **Limits** | Free: 0.5 GB RAM, 4 GB image, 3 services, 0.5 GB volume, 24 h rollback window; trial: 1 GB, 5 services (https://docs.railway.com/reference/pricing/plans, https://docs.railway.com/reference/volumes) | three services; restart retries capped at 10 on this plan (dashboard) |
| **Postgres 17** | image `ghcr.io/railwayapp-templates/postgres-ssl`; a tag change "does not migrate the data directory" (https://docs.railway.com/databases/postgresql-major-upgrade) | tag `17` exists in the registry; Railway deployed **18.7** at once with no staged change; fixed by `:17` + **Wipe volume** → **17.12** (§3 D2) |
| **No auto-detection** | the monorepo staging happens only on import at railway.com/new; add an **Empty Service**, then **Connect Repo** (https://docs.railway.com/guides/monorepo) | exactly three services exist; no `@rfs/*` service was ever staged |
| **`railway connect`** | launches local psql; tunnels over SSH when there is no public proxy (https://docs.railway.com/cli/connect) | needed an SSH key (§3 D4) |
| **SIGTERM → SIGKILL on a redeploy** (added by step 62, 2026-12-04) | once the new deployment is online (Active: after its healthcheck passes), the old one is sent SIGTERM and, **by default, given 0 seconds** before SIGKILL; no other signal is ever sent (https://docs.railway.com/reference/deployments, https://docs.railway.com/guides/deployment-teardown). The wait is the service variable **`RAILWAY_DEPLOYMENT_DRAINING_SECONDS`** ("The SIGTERM to SIGKILL buffer time (in seconds), its default value is 0"), also settable in the service's Settings; **`RAILWAY_DEPLOYMENT_OVERLAP_SECONDS`** (default 0) keeps the old deployment up that long after the new one is Active (https://docs.railway.com/reference/variables). Whether SIGTERM waits for the overlap to end is **not stated**. | not measured on Railway (step 62 measured Compose). **FOR THE OWNER, not changed by step 62:** on the **platform** service add `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` = `15` (more than the platform's 8 s `SHUTDOWN_LIMIT_MS`). Without it Railway kills the platform at once on every redeploy: no 4003, but the games still reconnect by themselves from the abnormal close (1006), and an in-flight spin is found by step 27's recovery instead of being answered first. |
| **The trial's end, and the Free plan** (added by step 73, 2026-12-11; pages read that day) | **the trial ends after 30 days or when its one-time $5 is spent, and "your services stop"**; the next step is to "Switch to the Free plan from the Plans page or upgrade to Hobby, then redeploy" — the Plans page is **railway.com/workspace/plans** (https://docs.railway.com/reference/pricing/free-trial). **Trial volumes are DELETED 30 days after the credits expire** ("Railway deletes stateful volumes created by Trial accounts 30 days after the expiration of your credits"; the Plans FAQ: "Free or Trial plan: 30 days after expiry", https://docs.railway.com/reference/pricing/plans) — **this project's Postgres volume holds every player and balance.** **Free plan:** "$5 of free usage per month and no credit card", reset each cycle, no roll-over; 1 project, up to 3 services, each up to 1 vCPU and 0.5 GB RAM; 1 volume (0.5 GB); no region choice; when the $5 runs out "services stop until the next billing cycle", and "Volumes and bucket files are kept" (the free-trial page, which is the Free plan's page). **Sleeping is now called "Serverless"** ("formerly called: App-Sleeping"): a service sleeps 5–10 min after its last OUTBOUND traffic and wakes on the next request, which "may return a 502" (https://docs.railway.com/reference/app-sleeping); Free-plan container services run serverless; it is switched in the service's **Settings → Deploy → Serverless** (https://docs.railway.com/pricing/cost-control) and **takes effect only after a deploy**. Hobby: always-on, $5 a month. | **Not done — the owner's, at the trial's end (around 2026-12-25, or when the credit runs out):** (1) railway.com/workspace/plans → **Free** (before 30 days pass, or the Postgres volume is deleted); (2) **client** and **platform** → Settings → Deploy → **Serverless** on; (3) **redeploy** each service (the setting and the plan take effect on a deploy). The docs say nothing more about a running service's fate at the switch; nothing here was tested. |

Nothing needed the Hobby plan.

---

## 2 · EVERY RAILWAY SETTING (the dashboard is the source; change this table with it)

Project **`royal-fortune-slots`** (id `8fb59bd4-b87e-4cd8-8754-4bab01da31ef`; Railway first named it
"observant-kindness"), environment **`production`**, region **`iad`** (Railway's choice on this plan).
The project itself is connected to nothing; each app service connects to the repo.

### `Postgres` (Railway's PostgreSQL database)

| setting | value |
|---|---|
| created by | **+ Create → Database → PostgreSQL** |
| Source Image | `ghcr.io/railwayapp-templates/postgres-ssl:17` (running 17.12) |
| volume | `postgres-volume`, mounted at `/var/lib/postgresql/data`, 500 MB limit |
| Public access | **off** (no TCP proxy, no `DATABASE_PUBLIC_URL`) |
| Serverless | not enabled |
| variables | Railway's own (`DATABASE_URL`, `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE` and others) — none set by hand |

### `platform`

| setting | value |
|---|---|
| created by | **+ Add → Empty Service**, renamed `platform` |
| Source | repo `sarvagya0311singh/Royal-Fortune-Slots`, **branch `main`**, no Root Directory, Wait for CI off |
| Builder / Dockerfile Path | **Dockerfile** (BuildKit) / `/Dockerfile` |
| Watch Paths | `/services/platform/**` · `/packages/contracts/**` · `/packages/server-log/**` · `/Dockerfile` · `/.dockerignore` · `/package.json` · `/pnpm-lock.yaml` · `/pnpm-workspace.yaml` · `/tsconfig.base.json` |
| Healthcheck Path / Timeout | `/games` / 300 s (default) |
| Restart Policy | On Failure, 10 retries (this plan's maximum) |
| Serverless | **on** |
| Config-as-code | empty |
| Public domain | `platform-production-07e8da26.up.railway.app` → port 8080 (Railway's `PORT`) |
| **variables (names; secret values never written anywhere in the repo)** | `RFS_SERVICE` = `platform` · `DATABASE_URL` = `${{Postgres.DATABASE_URL}}` (a reference) · `ALLOWED_ORIGINS` = `https://client-production-d98bf824.up.railway.app` · `AWS_REGION` = `ap-southeast-2` · `SLOT_SERVICES` (secret-ish: the Function URL) · `AWS_ACCESS_KEY_ID` (secret) · `AWS_SECRET_ACCESS_KEY` (secret) — the last three copied by the owner from `C:\Users\psarv\.rfs\aws-invoker.ps1`; plus Railway's own (`PORT`, `RAILWAY_*`). `PORT` is NOT set by hand. |

### `client`

| setting | value |
|---|---|
| created by | **+ Add → Empty Service**, renamed `client` |
| Source | the same repo, **branch `main`**, no Root Directory |
| Builder / Dockerfile Path | **Dockerfile** / `/Dockerfile` |
| Watch Paths | `/client/**` · `/packages/contracts/**` · `/packages/math-engine/**` · `/games/*/assets/**` · `/Dockerfile` · `/.dockerignore` · `/package.json` · `/pnpm-lock.yaml` · `/pnpm-workspace.yaml` · `/tsconfig.base.json` |
| Healthcheck Path | `/` |
| Restart Policy | On Failure, 10 |
| Serverless | **on** |
| Config-as-code | empty |
| Public domain | `client-production-d98bf824.up.railway.app` → port 80 |
| variables | `RFS_SERVICE` = `client` · `VITE_PLATFORM_URL` = `https://platform-production-07e8da26.up.railway.app` (read at BUILD time) · `PORT` = `80` |

**Why these watch paths.** Each lists what its image's behaviour depends on: the service's own
folder, the workspace packages it imports (`@rfs/platform` → contracts, server-log; `@rfs/client`
→ contracts, math-engine, and the game packs it serves from `games/*/assets/`), and the root files
every build reads. The image still runs `pnpm -r build` over the whole workspace, so a change that
only breaks, say, the slot service's build will not be noticed by Railway until the next commit that
does match — the gates on `dev` are what catch that. `docs/**` and `*.md` match neither.

### This PC

- **The Railway CLI**, `npm i -g @railway/cli` (5.75.0), run as **`railway.cmd`**: Windows' default
  execution policy blocks npm's `railway.ps1` (WINDOWS ENVIRONMENT; no policy changed). Logged in as
  the owner and linked to the project (`railway.cmd link`).
- **An SSH key** `C:\Users\psarv\.ssh\id_ed25519` (made by the owner, no passphrase), its public half
  registered with Railway as **`rfs-step40-pc`** — what `railway.cmd connect Postgres` tunnels with.
  Remove it with `railway.cmd ssh keys remove` if it is no longer wanted.

---

## 3 · THE PROOFS — raw output

### D1 · the build picks its stage; the platform's address is baked in

```
platform (deployment 32530ba1):  [build 1/6] FROM node:22.17.1-bookworm-slim … [build 5/6] RUN pnpm install --frozen-lockfile
                                 [build 6/6] RUN pnpm -r build · [platform 1/1] WORKDIR /repo/services/platform
                                 lines naming [client or nginx: 0 · Healthcheck /games: [1/1] Healthcheck succeeded!
client   (deployment d9609667):  [client 1/3] FROM nginx:1.27-alpine · [client 2/3] COPY client/nginx.conf …
                                 [client 3/3] COPY --from=build /repo/client/dist /usr/share/nginx/html
                                 lines naming [platform: 0 · Healthcheck /: succeeded · "GET / HTTP/1.1" 200 "RailwayHealthCheck/1.0"
live bundle (index-DLypz1x-.js, levelProgress-B4MhaMYY.js):
   contains https://platform-production-07e8da26.up.railway.app : True
   contains localhost:4000                                      : False      → debt 106 CLOSED
```

### D2 · Postgres, and the platform's first boot

```
Postgres, as Railway created it:  starting PostgreSQL 18.7 (Debian 18.7-1.pgdg13+5)        ← deployed at once, no staged change
image → :17, deployed (a71d72a2): "This image runs PostgreSQL 17 but the data directory holds major version 18.
                                   Changing the image tag does not upgrade the data files." — in a loop, while the
                                   dashboard said "Online" and the CLI "SUCCESS"
Wipe volume (1c099dd1):           starting PostgreSQL 17.12 (Debian 17.12-1.pgdg13+1) · ready to accept connections · 1MB/500MB

platform boot (32530ba1):
[platform] boot   migration 001 · applying 001_schema.sql   … 002_players.sql … 003_levels.sql … 004_names.sql
[platform] boot   storage: postgres postgresql://postgres:***@postgres.railway.internal:5432/railway · migrations 001, 002, 003, 004 · found 0 player(s) …
[platform] boot   listening on http://localhost:8080
[platform] boot   catalog: 1 game(s) — synth-run
[platform] boot   levels: 20 (config/levels.json) · level 1→2 costs 400,000 XP · the top is level 20 at 4,166,000,000 XP · §9.7 ceiling: …
[platform] boot   slot services configured: 1 (addresses deliberately not printed)
[platform] boot   slot signing: ON · SigV4 · region ap-southeast-2 · service lambda · access key …(last four)
```

(The `localhost` in `listening on http://localhost:8080` is the banner's wording; the server listens
on every interface, which is why Railway's proxy and healthcheck reach it.)

### D3 · the lobby, and nginx's two rules, live

```
/                                      200 text/html
/synth-run                             200 text/html          (SPA fallback)
/games/nope/assets/manifest.json       404                    (no fallback under /games/)
/games/synth-run/assets/manifest.json  200 application/json
browser pane, https://client-production-d98bf824.up.railway.app/:
   featured card: BUTTON aria "Synth Run" · MOST POPULAR badge · balance 50,000,000 · no console error
   click → /synth-run · SPIN → balance 50,000,000 → 49,980,000 · the reels stopped (over wss://)
```

### D4 · real rounds, SETTLED in Railway's Postgres, and the latency

```
this PC → public platform (Origin = the client's):
session/open   200 1136 ms · config 200 1550 ms                  (first calls of a session)
spin 1/2/3     200 554 / 539 / 564 ms                            balance 50,015,000 after
psql 15 → PostgreSQL 17.12 over railway.cmd connect (SSH tunnel):
 client_round | player   | game_id   | bet_level | total_bet |  win   | ms_open_to_settle
 a461dfba     | 5d349ca0 | synth-run |         1 |      5000 |      0 |   222
 bd15ab0a     | 5d349ca0 | synth-run |         2 |     20000 |      0 |   224
 ac70f929     | 5d349ca0 | synth-run |         2 |     20000 |  80000 |   219
 971c3b2e     | 5d349ca0 | synth-run |         2 |     20000 |      0 |   222
 23d3e984     | f295dfb1 | synth-run |         2 |     20000 |      0 |   612      (the browser pane's spin)
 ce07a5f4 … f2ffb13e  14d254f4  five rounds                    220–668    (not this harness — presumably the owner; unconfirmed)
 player 5d349ca0: balance 50,015,000 = 50,000,000 − 5,000 − 3 × 20,000 + 80,000 ✓
```

**Latency.** Inside the platform, open → settle (the signed HTTPS call from Railway's `iad` to the
Lambda in Sydney, plus the ledger write) is **219–276 ms warm** and **608–668 ms** with a cold
Lambda. The whole spin from this PC is **~540 ms**. Debt 112 is now measured, not open
in kind: it remains a cost of the AWS project's region restriction.

**Harness fault, recorded:** my first script sent `betLevel` = `betLevels[0]` (1,000 — a coin
amount); the slot service answered 400 three times and the balance did not move. The field is
`defaultLevel`.

### D5 · persistence

```
before  5d349ca0 · RAILWAY TEST · 50,015,000 · level 1 · XP 65,000      platform edacea31 · client d9609667 (00:30:13 IST)
Redeploy (platform only) → c82b71c6: no migration applied; "found 5 player(s) … 10 settled round(s) … they survived the last process"
after   5d349ca0 · RAILWAY TEST · 50,015,000 · level 1 · XP 65,000      platform c82b71c6 · client d9609667 (00:30:13 IST, unchanged)
```

Every later platform deployment in this step (86fd1092, 31b57ad1, ad2bb58b, ffe9d22c) also left the
client's deployment at `d9609667`.

**A docs-only commit builds nothing.** The owner pushed this step's commit `7df8b0d` (three docs
files) to `main`:

```
platform  05b5dee1 | SKIPPED | 08:30:27 IST      serving: ffe9d22c (unchanged)
client    4f6053b1 | SKIPPED | 08:30:26 IST      serving: d9609667 (unchanged)
```

### D6 · CORS

```
OPTIONS /session/open, Origin https://example.com            → 204 · NO access-control-allow-origin
OPTIONS /session/open, Origin https://client-production-…    → 204 · access-control-allow-origin: https://client-production-d98bf824.up.railway.app
POST    /session/open, Origin https://example.com (curl)     → 200, no allow-origin header
```

CORS is enforced by the BROWSER: a page on example.com cannot read the answer. `curl` is not a
browser and got its 200 — as designed since step 03; CORS is not authentication.

### D7 · fail closed: `AWS_SECRET_ACCESS_KEY` removed

```
86fd1092: [platform] REFUSING TO START — slot signing is half-configured: AWS_ACCESS_KEY_ID is set but AWS_SECRET_ACCESS_KEY is not.
            Set all three of AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and AWS_REGION to sign calls to slot services, …
          (repeated on each restart) · Healthcheck /games: Attempt #1…#n failed with service unavailable · → FAILED
meanwhile, the previous deployment c82b71c6:  GET /games 200 · spin 200 · spin 200;  after: GET /games 200
restored (31b57ad1): slot signing: ON · region ap-southeast-2 · spins 200 ×3
```

**Railway keeps the previous healthy deployment serving** when a new one fails its healthcheck. The
Variables tab is the NEXT deployment's settings: after the failure the secret was still missing there
(the owner thought it had come back; it had not), and it had to be added again.

### D8 · a wrong region

```
AWS_REGION=us-east-1 (ad2bb58b): slot signing: ON · SigV4 · region us-east-1        ← boots: nothing checks a region
before 50,415,000
config → 502 "the slot service for 'synth-run' refused the request"
spin   → 502 "the slot service for 'synth-run' failed this spin"
         hint: AWS answered HTTP 403 {"message":"Credential should be scoped to a valid region. "}. The round was released; nothing was debited.
after  50,415,000
restored (ffe9d22c): region ap-southeast-2 · spin 200
```

The hint names the Function URL to the browser (debt 111, open).

### D9 · sleep and wake

Serverless on for both app services; the last request to either at 01:01:01 IST; the browser tab
closed. Watched with `railway.cmd service status` every ~2 minutes (this sends the services nothing):

```
01:01:12  platform SUCCESS · client SUCCESS
01:03:15  platform SUCCESS · client SUCCESS
01:05:18  platform SUCCESS · client SLEEPING      ← the client asleep 2–4 min after its last request
01:07:21  platform SUCCESS · client SLEEPING      ← the platform still awake at 6 min
            (this PC slept overnight)
08:17:49  platform SLEEPING · client SLEEPING
```

The platform's time to sleep is bounded only as **more than 6 minutes, less than 7 hours**. Railway
counts OUTBOUND packets (https://docs.railway.com/reference/app-sleeping); what kept the platform
awake longer than the client is not measured.

**Wake-up** (next morning, both read SLEEPING first; `curl.exe` from this PC):

```
08:18:25  client  /       cold → 200 in 1.54 s (connect 0.11 s, first byte 1.54 s)     warm → 200 in 0.53 s
          platform /games cold → 200 in 1.55 s (first byte 1.55 s)                     warm → 200 in 0.53 s
          after:  platform SUCCESS · client SUCCESS
browser pane, /synth-run: the same browser player as the night before, balance 49,980,000 → SPIN → 49,960,000, reels stopped
```

**Waking costs about one second per service** on the first request, and the first request was
answered (no 502, which Railway's docs warn may happen). The player and balance survived the night.
Postgres has no Serverless setting on: it did not sleep during the trial, and the platform's
`/games` answer does not touch it anyway; the first spin did.

### D10 · cost, and memory against the Free plan

```
railway.cmd usage            billing period Nov 25 – Nov 26, 2026 · current usage $0.0076 · soft/hard limit not set · over limit: no
railway.cmd usage projects   royal-fortune-slots  $0.0078          (the only project with usage)
railway.cmd metrics (last 1 h, after the wake and a spin):
   platform  memory 137 MB (max 137 MB) · CPU < 0.01 vCPU      limit shown 1024 MB (the trial's)
   client    memory  40 MB (max  40 MB) · CPU < 0.01 vCPU
   Postgres  memory  53 MB (max  55 MB) · CPU < 0.01 vCPU
```

**The whole step — three first builds, about ten deployments, Postgres running all night — cost
under one cent** of the trial's $5, against the Free plan's $1 a month. Each service uses well under
the Free plan's 0.5 GB of memory (the platform 137 MB, the most). Nothing was upgraded; no usage limit
was set (limits are the owner's choice).

### The gates (on `main`, before any Railway change)

```
pnpm -r build        every package Done · client ✓ built                   EXIT=0
pnpm lint                                                                   EXIT=0
pnpm test                                                                   EXIT=0
pnpm math:validate   all rules ok                                           EXIT=0
pnpm chars           225 tracked text files · no character nobody can see   EXIT=0
pnpm golden          maths d15b7f71…476f same · spin same                   EXIT=0
```

---

## 4 · WHAT CHANGED IN THE REPOSITORY

No code, no configuration file, no dependency. **No Railway config file exists**: config as code
cannot be enabled on new services (§1).

### New files

| file | what it is |
|---|---|
| `docs/steps/40-railway.md` | This document: the live URLs, every Railway setting and variable name (the dashboard is the source — debt 121), the proofs, the runbook. Exists because nothing in git records Railway's configuration otherwise. |

### Changed files

| file | what changed | why — and what would break otherwise |
|---|---|---|
| `ARCHITECTURE.md` | new **§5.4 Production — where each piece runs** (the three Railway services, the Lambda, how they reach each other, region, healthchecks, watch paths, Serverless, debt 121); **§14 row 40** | it had no section saying where anything runs in production; the next reader would have to rebuild it from the decisions log |
| `docs/decisions.md` | step 40's lines: the `main` ruling first, then Part A, the owner's rulings, every measurement and finding | rule 4 |

---

## 5 · THE DEBT LIST

**Closed:** **106** — the bundle no longer bakes `localhost:4000` in production: Railway passes
`VITE_PLATFORM_URL` into the build (measured in the live bundle). Locally the default is unchanged
and intended.

**Measured, still open:** **112** — Railway is in `iad`, the Lambda in Sydney: ~220 ms warm per
spin inside the platform. **109** — the stage mechanism works on Railway; a real image name in
`RFS_SERVICE` would still build that image. **111** — the platform's error hint gives the browser
the Function URL (seen live in D8). **105** — image size: not measured on Railway (the CLI shows no
image size; both fit the 4 GB limit by step 34's numbers).

**Added:**

| # | item | who owns it |
|---|---|---|
| **121** | **Railway's settings are not in git.** Config as code is closed to new services and dies 2026-12-01; Infrastructure as Code needs the `railway` package and an apply step, and does not document the settings this project needs most. This doc is the record and must change with the dashboard. A later step may adopt IaC (`railway config pull` generates the file from the live project) once its coverage is measured. | the owner |
| **122** | **The platform's boot sweep releases the socket sessions of a process that is still alive** (PRODUCT DEFECT, latent until Railway). `sweepOrphanedSockets` assumes every unreleased socket session at boot belongs to a dead process; on Railway the new deployment boots while the old one still serves (and a refused one boots up to ten times), so a redeploy can end every connected player's session. Measured: the D5 redeploy logged "swept 1 socket session(s)" while the browser pane's game was connected to the old process; that tab later showed "SESSION EXPIRED" — not attributed with certainty (it had also idled past the 5-minute timeout). Costs a reconnect, never money. Storage also opens before the signing check, so a refused start still runs the sweep. | the owner |

---

## WHAT WAS PROVED

- Railway builds the right stage of the one Dockerfile for each service from a service variable,
  and bakes the platform's public address into the client — no Dockerfile or code change.
- The platform migrates an empty Railway Postgres 17 over the private network with no SSL change,
  and signs its calls to the real Lambda in Sydney.
- The public client plays; rounds are SETTLED in Railway's Postgres and the wallet adds up.
- A player survives a platform redeploy; a platform redeploy leaves the client alone.
- A missing secret fails the new deployment and the old one keeps serving; a wrong region costs a
  502 and no coins.
- CORS lets only the client's origin read answers in a browser.

## WHAT WAS NOT

- **The owner's phone** — to be played on (§7).
- **What a player connected during a redeploy actually sees** (debt 122).
- **The image sizes on Railway** (debt 105). Memory was measured (137 / 40 / 53 MB, under the Free
  plan's 0.5 GB), but the Free plan itself is first met after the trial.
- **The platform's exact time to sleep** — only bounded: more than 6 minutes (§3 D9).
- **A real two-week pause and the trial's end** — the runbook says what to do; nothing was paused.
- **Firefox / Safari; a slow mobile network.**

---

## 6 · THE RUNBOOK

### How a release reaches production (once development is back on `dev`)

1. Work and commit on `dev` as always; run the gates.
2. When you choose to ship:
   ```powershell
   git switch main
   ```
   ```powershell
   git merge --ff-only dev
   ```
   ```powershell
   git push
   ```
3. Railway builds **only the services whose watch paths the new commits touch** (§2). Watch the
   service's **Deployments** tab, or `railway.cmd deployment list --service platform`.
4. Check it: the boot log (`railway.cmd logs --service platform -n 60`) shows `slot signing: ON` and
   the catalog; `curl.exe https://platform-production-07e8da26.up.railway.app/games` → 200; open the game.
5. `git switch dev` and carry on.

A deployment that fails its healthcheck never goes live — the previous one keeps serving (D7).
**Migrations run at the platform's boot and only go forward:** a release with a new migration cannot
be undone by rolling back the code (old code may not understand the new schema). Ask before such a
release.

### How to roll back a bad deployment

- **Within 24 hours** (the Free/trial retention): the service → **Deployments** → the last good
  deployment → **⋮** → **Rollback**. It redeploys that deployment's code and variables.
- **Older than 24 hours:** fix forward — `git revert` the bad commit on `dev`, merge to `main`, push.
- A **variable** mistake: fix the variable in **Variables** and press **Deploy**; the old deployment
  serves until the new one is healthy.

### How to pause for two weeks without losing the database

- **Simplest: do nothing.** With Serverless on, client and platform sleep when idle and cost almost
  nothing; the data is in Postgres's volume, which is kept.
- **To stop the app services completely:** each of `client` and `platform` → **Deployments** → the
  active deployment → **⋮** → **Remove** (or `railway.cmd down --service platform`). To resume: that
  service → the removed deployment → **Redeploy**, or push to `main`.
- **Never, to pause:** Postgres's **Wipe volume** or **Delete Volume**, deleting the Postgres service,
  or deleting the project — each destroys the data.
- **Dates that matter:**
  - **The Railway trial ends 30 days after sign-up (around 2026-12-25) or when $5 is spent.** Then
    the services stop; choose the **Free plan** (not Hobby) and redeploy. A trial's volume data is
    deleted 30 days after the trial expires if no plan is chosen.
  - **The AWS Free plan ends about six months after the account was opened (around late May 2027).
    If it is not upgraded to the Paid plan by then, AWS closes the account and the Lambda stops** —
    every spin then fails. The Paid plan still costs nothing at this project's usage, because
    Lambda's free allowance continues on it.

### Changing a setting

Change it in the dashboard, review the staged changes (**Details**: only that service), **Deploy** —
then change §2 of this document in the same commit. Secrets are never written here: names only.

---

## 7 · WHAT TO RUN, AND WHAT TO TRY BREAKING

**Play it:** open **https://client-production-d98bf824.up.railway.app/** on your **PC and your
phone**. The first load after a quiet spell can take a few seconds (the services wake up).

| try this | what should happen |
|---|---|
| play a few spins on the phone, then on the PC | each device is its own player (the id lives in the browser); both play |
| **platform → Variables → `ALLOWED_ORIGINS`** → change one letter → Deploy; reload the game | the game cannot reach the platform (the browser's console shows a CORS error). Restore the exact value `https://client-production-d98bf824.up.railway.app` → Deploy → it plays again |
| **platform → Variables → remove `AWS_SECRET_ACCESS_KEY`** → Deploy | the deployment FAILS ("REFUSING TO START…"); the game keeps playing on the old one. Add it back from `aws-invoker.ps1` → Deploy |
| **`AWS_REGION` = `us-east-1`** → Deploy; spin | the game shows a failed spin; your balance does not change. Restore `ap-southeast-2` |
| play, then **platform → Deployments → ⋮ → Redeploy** while the game is open | your balance, level and name are the same afterwards. Watch whether the open game says SESSION EXPIRED (debt 122) |
| `railway.cmd connect Postgres`, then `select count(*) from rounds;` | your spins are rows; `\q` to leave |
| commit this step (docs only) and push — §8 | **no** new deployment on either service |

---

## 8 · THE GIT COMMANDS — the owner's

Everything is uncommitted on `main`. Commit and push it (this commit is also D5's docs-only test:
afterwards, `railway.cmd deployment list --service platform` and `--service client` must show no new
deployment):

```powershell
git add -A
```
```powershell
git commit -m "Step 40: Railway live (client, platform, Postgres 17) calling the Synth Run Lambda"
```
```powershell
git push
```

Then bring `dev` level with `main` and go back to it:

```powershell
git switch dev; git merge --ff-only main; git push
```

---

## NOT DONE HERE

- The step's commit `7df8b0d` and the follow-up docs commit were the owner's.
- No code, Dockerfile or configuration change; debt 122 is recorded, not fixed.
- The SSH key `rfs-step40-pc` stays registered for later `railway.cmd connect` use.
- No upgrade on Railway or AWS.
