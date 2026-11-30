# Step 41 — The boot sweep no longer releases a live process's socket sessions (debt 122)

**§14 row 41** (added by this step): *"Each platform process holds a lease in `platform_instances`
(migration 005, additive) and stamps its sessions with its id; a socket session is swept only when
its process's lease has expired, at boot and at every renewal. Storage opens after every config
refusal."* Done-when: ***"A second platform booting beside a live one releases none of its sockets
and that client still spins; a killed process's sockets are released by the lease rule; a lease of
zero shows the check failing; a refused boot changes no row; the in-memory path is unchanged; the
migration applies on an empty database and on one holding 001–004 rows."***

**Unit 1 of the run of steps 41–44** (`docs/run-41-44-close.md`). **Branch:** `dev`, committed as
"Step 41: …" by the owner's permission for this run; not pushed.
**Measured on:** Windows 11 Home, Node 22.17.1, Docker Desktop (Engine 29.9.3), `postgres:17` in
Docker on :55432, the slot service on :4710, platforms on :4610 / :4620 / :4630 / :4640 / :4650, a
Compose project `rfs41c` on :4661. The owner's own `pnpm dev` (:5173) and platform (:4000) were
running and were not touched.

**The release gate:** the owner ruled that debt 122 is fixed on `dev` before the next merge into
`main`. The LIVE proof on Railway comes after his release, at the end of the run (§6).

---

## 1 · THE DEFECT, AND WHAT DECIDED THE DESIGN

Step 29 (debt 78) released, at every boot, **every** unreleased socket session, on the premise that
"every socket session still unreleased at boot belonged to a process that died". Step 40 measured
the premise false on Railway: the new deployment boots while the old one still serves its sockets
(and a refused deployment boots up to ten times), so a redeploy kicked connected players. And
because storage opened at IMPORT (a top-level `await`), a deployment refused for half-configured
signing had already migrated and swept before refusing.

The run's criteria: release only sessions whose process is **provably** gone; a **new, additive**
migration that the old code still serving can live with; prefer what heartbeat, fences and idle
timeout already give; the smallest mechanism; config refusals before storage opens.

Why a per-process lease and not a per-session activity bound: a session's last activity would need a
write per session per heartbeat (15 s) and still cannot tell "idle" from "dead" — the idle timeout
is 5 minutes and is reset only by player input. A process lease is one write per process per 15 s,
and "the process stopped renewing" is exactly "the process is gone".

## 2 · DECIDED WITHOUT THE OWNER

| # | decision | reasoning | to reverse |
|---|---|---|---|
| D41-1 | **A per-process lease**: `platform_instances (id, started_at, lease_until)`, and `sessions.instance_id`, the process that opened the session. A socket session is swept only when its instance's lease has expired (or its row is gone). | the smallest mechanism that PROVES a process gone; one write per process per renewal (§1) | migration 006 dropping both; the old one-line UPDATE |
| D41-2 | **Lease 45,000 ms, renewed every 15,000 ms** (`INSTANCE_LEASE_MS`, renew = lease / 3, at least 1 s). Both measured on the **database's clock**. | three renewals per lease, so two failed renewals (a slow DB, a GC pause) do not read as death; one clock, so two machines never have to agree | `INSTANCE_LEASE_MS` |
| D41-3 | **The sweep runs at boot AND at every renewal**, not only at boot | otherwise a `kill -9`'d process's sockets wait for the next deployment; measured: released 48.5 s after the kill (§3 b) | delete the `setInterval`'s sweep call |
| D41-4 | **A session with `instance_id` NULL (opened by pre-41 code) is NEVER swept.** Migration 005 counts them in a NOTICE. | nothing can prove a pre-41 process gone (it renews nothing). At the release of step 41 these are only the sockets connected to the old deployment at the switch-over; they hold no money. To release them by hand, §5. | release them in a later migration |
| D41-5 | **No foreign key** from `sessions.instance_id`; **expired instance rows are deleted** by the sweep, after their sessions, in the same transaction | a released session keeps its process's id as history; an id with no row is a dead process | add the FK and keep the rows |
| D41-6 | **`createStorage()` became `openStorage()`**, async, called by `index.ts` after the signing check; storage/index.ts lost its top-level `await` | the only way to put every config refusal before storage; levels.ts's ceiling and config.ts's overrides already refuse at import, before it | — |
| D41-7 | **HTTP sessions carry `instance_id` too** — recorded, never swept | one INSERT for both transports; it tells an operator which process served a session | write it for sockets only |
| D41-8 | **A process stalled longer than its lease is read as dead.** Its sessions are released; its next renewal (an UPSERT) takes a new lease; its players reconnect | the price of any lease; never money (rounds and wallets untouched; a released session's round is recovered by `clientRoundId`) | a longer lease |
| D41-9 | **`INSTANCE_LEASE_MS` alone accepts 0** (`msFromEnv`'s new `min`) | 0 is the break-it test; every other timer still refuses 0 | — |
| D41-10 | **No automated test in `pnpm test` for the sweep** — the proof is §3, run against a real Postgres | the platform's tests need no database today; a DB-backed suite is a decision of its own | add one |

## 3 · THE PROOFS — raw output

### a · two platforms, one database: B's boot does not release A's socket

```
A (instance 677a1cc0): migration 005 · applying 005_instances.sql
                       migration 005 · sessions  0 unreleased socket session(s) were opened by pre-41 code …
client on A:           session.open 200 session 3bbe4920… · spin 200 balance 50,040,000
B (instance 96917d01): storage: … found 1 player(s), 1 session(s) (not released: 0 http, 1 socket) …
                       swept 0 socket session(s) of process(es) whose lease had expired … lease 45,000 ms renewed every 15,000 ms
sessions:              3bbe4920 | socket | 677a1cc0 | released_at (empty)
platform_instances:    96917d01 41,151 ms left · 677a1cc0 42,739 ms left
client on A, again:    spin 200 balance 50,035,000
```

### b · `kill -9` A: released by the lease rule

```
Stop-Process -Force A (Windows' TerminateProcess: no handler runs) at 21:28:03.132
polled every 1 s → released after 48.5 s
B: socket SWEPT · session 3bbe4920 belonged to a process whose lease expired (its close handler never ran) · released now
platform_instances: 96917d01 only (A's expired row deleted)
```

48.5 s = the ≤ 45 s left on A's lease when it died, plus up to one 15 s renewal tick of B.

### c · break it: `INSTANCE_LEASE_MS=0`

```
A0: … lease 0 ms renewed every 1,000 ms · client: session.open 200 f749601e… · spin 200
A0: socket SWEPT · session f749601e belonged to a process whose lease expired … released now      ← while A0 is serving it
client, next spin: 401 {"error":"unknown session 'f749601e-…'"}                                   ← step 40's symptom
```

With a zero lease every process reads as dead at once; the live session went within a second (by
A0's own next sweep, before B0 had even started). The check fails as it should.

### d · a refused boot changes nothing — and the same check fails on the old code

```
BEFORE  total 3 · open 1 · instances 2 · 3bbe4920:1795708730827 f749601e:1795708744962 ce8135d1:-
R (only AWS_ACCESS_KEY_ID set): [platform] REFUSING TO START — slot signing is half-configured: … (no storage line)
AFTER   total 3 · open 1 · instances 2 · 3bbe4920:1795708730827 f749601e:1795708744962 ce8135d1:-

The same refusal against an EMPTY database (public tables before → after):
  OLD (2d01d3f, a worktree):  0 → 7   migrations 001–004 applied, storage opened and swept, THEN "REFUSING TO START"
  NEW (step 41):              0 → 0   "REFUSING TO START" and nothing else
```

### e · in memory: unchanged

```
storage: IN MEMORY (DATABASE_URL is not set) — nothing survives a restart: … (the same line as before)
client: session.open 200 · spin 200 · spin 200
```

### f · Compose from a fresh clone (`C:\rfs-fresh-41`, `dev` at 2d01d3f, project `rfs41c`, platform on :4661)

```
pre-41 stack up --build (55 s) · 3 HTTP spins · a socket client LEFT CONNECTED to the pre-41 platform
   players 1 · sessions 2 · rounds 3 · migrations 001,002,003,004 · unreleased sockets 1
git apply of this step's diff (19,785 bytes) · up --build platform (60 s):
   migration 005 · applying 005_instances.sql
   migration 005 · sessions  1 unreleased socket session(s) were opened by pre-41 code (instance_id NULL) — never swept …
   storage: … migrations 001, 002, 003, 004, 005 · found 2 player(s), 3 session(s) (not released: 1 http, 1 socket), 4 settled round(s) …
            swept 0 socket session(s) … this process is instance 9a214689
   a new socket client: session.open 200 · spin 200
   sessions: http NULL open · socket NULL released · socket NULL OPEN (the legacy one, kept) · socket 9a214689 open
down -v, up (EMPTY database): migration 001 … 004 … 005 · applying · /games 200
down -v --rmi local
```

### The gates

```
pnpm -r build EXIT=0 · lint EXIT=0 · test EXIT=0 (platform, math-engine, synth-run-service) · math:validate 34 rules, all pass
chars 227 files, clean · golden: spin 1f1cf5f8…b984 same · maths d15b7f71…476f same · no w/mixed · AKIA: only older docs quoting the command
```

**Harness fault, recorded:** during (f) I ran `spin.mjs` (step 40's script) to make rows, and it is
hard-wired to the LIVE Railway platform: it opened one new test player in production and played
three spins with play coins. Re-done against :4661 with an inline script. No real money exists;
the production player is harmless test data.

## 4 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `services/platform/src/storage/migrations/005_instances.sql` | Migration 005: `platform_instances` and `sessions.instance_id`, additive, plus a NOTICE counting the legacy sockets. Today it lets one process prove another dead; later, history. A numbered file because the schema's history lives in numbered files (step 29). |
| `docs/steps/41-boot-sweep-lease.md` | This document. |

### Changed files

| file | what changed | why — and what would break otherwise |
|---|---|---|
| `services/platform/src/storage/PostgresRepository.ts` | `PostgresStorage.instanceId`; `sessions.create` writes `instance_id`; `renewLease` (UPSERT on the DB clock); `sweepOrphanedSockets` releases only sessions of expired instances and deletes expired instance rows; boot takes the lease, sweeps, then renews and sweeps every `INSTANCE_RENEW_MS`; `TABLES` gains `platform_instances`; the boot line names the instance and the lease. The old sweep's comment is kept and its premise marked false. | the old sweep released every socket session at every boot — on Railway, the live process's players (debt 122) |
| `services/platform/src/storage/index.ts` | `createStorage()` → `async openStorage()`; no top-level `await` | storage opened at import, before the signing refusal: a refused boot migrated and swept (§3 d) |
| `services/platform/src/index.ts` | `const storage = await openStorage()` after the signing check, with why | the same |
| `services/platform/src/config.ts` | `INSTANCE_LEASE_MS` (45,000; 0 allowed) and `INSTANCE_RENEW_MS`; `msFromEnv` takes a `min` | the lease is a server timer, and timers live here with their overrides |
| `services/platform/src/storage/Repository.ts` | `create`'s comment: "dead" is proved, not assumed | the comment described the old rule |
| `ARCHITECTURE.md` | §14 row 41 | rule |
| `docs/decisions.md` | step 41's lines | rule 4 |

No client change, no contract change, no money behaviour change (the sweep touches sessions and
fences only, as before).

## 5 · THE DEBT LIST

**Debt 122 — FIXED ON `dev`, NOT YET CLOSED.** It closes when the live proof (§6) passes on Railway.
*(2026-11-30: the live proof ran; the sweep part held, a redeploy still disconnects the open game,
and the owner kept 122 open. See §6.)*

**Added:**

| # | item | who owns it |
|---|---|---|
| **123** | **Legacy socket sessions (opened by pre-41 code) are never swept.** After step 41 reaches Railway, the sockets connected to the old deployment at the switch-over stay unreleased (no money; their fences stay). To release them by hand, once the old deployment is gone: `BEGIN; DELETE FROM fences WHERE asking_session_id IN (SELECT id FROM sessions WHERE released_at IS NULL AND transport = 'socket' AND instance_id IS NULL); UPDATE sessions SET released_at = (extract(epoch from clock_timestamp())*1000)::bigint WHERE released_at IS NULL AND transport = 'socket' AND instance_id IS NULL; COMMIT;` | the owner |
| **124** | **A rollback on Railway to pre-41 code now refuses to start** ("the database records 005, which this checkout has no file for") — fail closed, the current deployment keeps serving. Rolling back past a migration needs a forward fix, as step 40's runbook already says. | a note |

## 6 · THE LIVE PROOF ON RAILWAY — after the owner's release

**Appended 2026-11-30**, from the run of 2026-11-26 at 23:46–23:52 IST. The owner released `dev` to
`main` at 23:47 (`main` = `origin/main` = `origin/dev` = `1d158bb`). Measured with `railway.cmd`
and the in-app browser on the live client. **Verdict: debt 122's fix holds live, but the proof as
the brief wrote it FAILED, and debt 122 STAYS OPEN by the owner's ruling (below).**

### What rebuilt

```
platform  703f6282-f414-41ef-9108-12f5ea4277c9 | SUCCESS | 2026-11-26 23:48:11 +05:30
client    8de668b9-cb97-4024-82f9-628b2f6c4add | SUCCESS | 2026-11-26 23:48:11 +05:30
```

Both services, as the close predicted (the root `package.json` is in both watch paths).

### Migration 005 in the platform's boot log (deployment 703f6282)

```
[platform] boot   migration 005 · applying 005_instances.sql
[platform] boot   migration 005 · sessions  0 unreleased socket session(s) were opened by pre-41 code (instance_id NULL) — never swept: no process can be proved gone for them
[platform] boot   storage: postgres postgresql://postgres:***@postgres.railway.internal:5432/railway · migrations 001, 002, 003, 004, 005 · found 8 player(s), 26 session(s) (not released: 13 http, 0 socket), 50 settled round(s), 0 fence(s) — they survived the last process · swept 0 socket session(s) of process(es) whose lease had expired, and 0 fence(s) with them · this process is instance 57851824, lease 45,000 ms renewed every 15,000 ms
```

**The legacy count was 0**, so debt 123 has nothing to clean up on Railway today (both services
were asleep at the release; no socket was open on the old code).

### The redeploy with the live game open

1. The live game opened in the in-app browser (balance 49,960,000). One spin on process `57851824`:
   `r_8bde6f44-… SETTLED · bet 20000 · win 40000` → **49,980,000**.
2. `railway.cmd redeploy --service platform --yes` at 23:50:30. The new deployment `7a243f08`
   booted while the old one still served:

   ```
   found 8 player(s), 27 session(s) (not released: 13 http, 1 socket), 51 settled round(s), 0 fence(s) … swept 0 socket session(s) of process(es) whose lease had expired, and 0 fence(s) with them · this process is instance 147a30f6, lease 45,000 ms renewed every 15,000 ms
   ```

   **The tab's live socket session was seen and NOT swept — the defect debt 122 named is gone.**
   (Step 40 measured `swept 1` in the same situation.)
3. Railway then stopped the old deployment (`Stopping Container` ends `703f6282`'s log). **That
   closed the tab's socket.** The game showed **CONNECTION LOST — TAP TO START A NEW SESSION**, the
   overlay step 26 designed for ANY close (it never reconnects silently). A SPIN pressed then never
   reached the new process (its log shows no round) and nothing was debited.
4. Tapping it: **"CONNECTION RESTORED · BALANCE 49,980,000"**. The next spin settled on the new
   process: **50,100,000**.

**Classified: RAILWAY ENVIRONMENT meeting designed behaviour — not a defect in step 41's code.**
A Railway redeploy ends the old process, and the socket lives in that process, so no boot-sweep
rule can keep the tab connected. The brief's "the tab stays connected and can still spin" cannot be
met by step 41. Not measured: a spin DURING the overlap (between the new boot and the old stop).

### The client's edges (step 44, live)

The live client serves `/games/synth-run/assets/v1/symbols-blur@2x.png` at **2,066,820 bytes**, the
regenerated file (the pre-44 one is 1,788,028 B). Screenshots of the restored game were sent to the
owner and are not committed.

### The owner's ruling (2026-11-30)

**Debt 122 stays OPEN.** Two options were put to him: close 122 against what step 41 claims (the
new process sweeps 0 beside a live one) and record the disconnect as a new debt; or keep 122 open.
He chose to keep it open. **Debt 122, as it now reads: a platform redeploy on Railway disconnects
every open game — the player sees CONNECTION LOST and must tap once to continue (balance kept, no
money lost). The boot sweep part is fixed and proved live (step 41); what is left is the
disconnect itself.** Removing the tap means reconnecting automatically, which reverses step 26's
"never silently" — the owner's decision, in a later step.

## WHAT WAS PROVED

- A second process booting beside a live one releases none of its sockets; the client keeps
  spinning.
- A killed process's sockets are released within ~one lease plus one tick (48.5 s), with no boot.
- A zero lease makes the check fail exactly as step 40 did.
- A refused boot touches no row; the pre-41 build, refused the same way, migrated the database.
- The in-memory path is unchanged; migration 005 applies on an empty database and on one holding
  001–004 rows, keeping a pre-41 socket session unswept.

## WHAT WAS NOT

- **Railway** (§6, after the release). *(2026-11-30: run; the sweep held live, the tab was
  disconnected by the old deployment's stop; 122 stays open.)*
- **A process that stalls longer than 45 s** (D41-8) — reasoned, not produced.
- **A real SIGTERM** — Railway's removal of a deployment; `Stop-Process -Force` is the harsher case.

## WHAT TO RUN, AND WHAT TO TRY BREAKING

Two platforms on one database, in three PowerShell windows (Postgres running, `pnpm slot` running):

```powershell
$env:DATABASE_URL='postgresql://…your rfs database…'; $env:PORT='4000'; pnpm platform
```
```powershell
$env:DATABASE_URL='postgresql://…the same…'; $env:PORT='4001'; pnpm platform
```

| try this | what should happen |
|---|---|
| play in the browser (on :4000), then start the :4001 platform | the second boot says `swept 0`; the game keeps playing |
| close the :4000 window with the game open, wait a minute | the :4001 window prints `SWEPT · session …` within about 60 s |
| restart both with `$env:INSTANCE_LEASE_MS='0'` | the game's next spin says the session is unknown — the defect, on purpose |
| `$env:AWS_ACCESS_KEY_ID='x'; pnpm platform` | REFUSING TO START, and no `storage:` line before it |
