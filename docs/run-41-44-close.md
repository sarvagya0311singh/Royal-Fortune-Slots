# The run of steps 41–44 and a maintenance pass — the close (2026-11-26)

Five units, back to back on `dev`, each finished, proved, recorded and **committed** before the next
began (the owner's permission for this run). **Nothing was pushed. `main` was not touched.** Every
unit passed `pnpm -r build`, lint, test, math:validate, chars and the golden (spin `1f1cf5f8…b984`,
maths `d15b7f71…476f`, unchanged throughout), with no `w/mixed` line ending and no secret.

| unit | commit | record | what it left |
|---|---|---|---|
| **41** | `ef181db` | `docs/steps/41-boot-sweep-lease.md` | Each platform process holds a lease (migration 005, additive); a socket session is swept only when its process's lease has expired; storage opens after every config refusal. **The release gate for debt 122** — its live proof on Railway is still to come (§5). |
| **42** | `ebec2a1` | `docs/steps/42-no-upstream-detail.md` | A failed slot call tells the player what happened and what to do; the Lambda's address, AWS's message and the upstream body go to the log only. |
| **43** | `9a3601c` | `docs/steps/43-windows-deploy-and-debug.md` | `pnpm deploy` and `pnpm slot:debug` run on Windows; the Windows-built Lambda package equals the Docker-built one file for file. |
| **44** | `ddb80c4` | `docs/steps/44-packer-alpha.md` | The packer keeps the art's transparency exactly; six atlases regenerated; verify.py's stale baselines removed after a two-architecture measurement. |
| **M** | `ca40604` | `docs/maintenance/records-after-step-44.md` | CLAUDE.md's phases, branches and footer; AGENTS.md a pointer; the Dragon Run art pass recorded as history; `Claude outputs/` removed. |

**Read this first.**
- **Step 41 changes the database schema (migration 005).** Additive, and measured safe for the old
  code during the switch-over — but once it is on Railway, **a Railway rollback to pre-41 code
  refuses to start** (debt 124: fail closed, the current deployment keeps serving).
- **One test player was created on the LIVE platform by mistake** during step 41's proof (step 40's
  `spin.mjs` is hard-wired to production): three play-coin spins. Harmless; recorded.
- **Left on this machine:** `C:\rfs-fresh-41` (step 41's Compose clone), and scratch folders in the
  session's temp directory.

---

## 1 · DECIDED WITHOUT THE OWNER — every item, one table

Run rule 2: make the call by the criteria given, write the reasoning where the code lives, list it
here. Each unit's doc has the full table; this is all of them.

| # | unit | decision | to reverse |
|---|---|---|---|
| D41-1 | 41 | A per-process lease (`platform_instances`, `sessions.instance_id`); a socket session is swept only when its process's lease has expired | migration 006 dropping both |
| D41-2 | 41 | Lease 45,000 ms, renewed every 15,000 ms, on the database's clock (`INSTANCE_LEASE_MS`) | the variable |
| D41-3 | 41 | The sweep runs at boot AND at every renewal (a killed process's sockets released in ~60 s, measured 48.5 s) | drop the periodic sweep |
| D41-4 | 41 | Sessions opened by pre-41 code (instance NULL) are never swept (debt 123; hand SQL in the doc) | a later migration |
| D41-5 | 41 | No foreign key; expired instance rows deleted by the sweep | add the FK |
| D41-6 | 41 | `createStorage()` → `async openStorage()`, called after the signing check | — |
| D41-7 | 41 | HTTP sessions carry `instance_id` too (recorded, never swept) | sockets only |
| D41-8 | 41 | A process stalled longer than its lease is read as dead; its players reconnect | a longer lease |
| D41-9 | 41 | `INSTANCE_LEASE_MS` alone accepts 0 (the break-it test) | — |
| D41-10 | 41 | No DB-backed test in `pnpm test`; the proof is the step doc | add one |
| D42-1 | 42 | One module, `slot/upstreamFailure.ts`, writes every player-facing body | inline again |
| D42-2 | 42 | The maths' own 400 keeps its status but not its body (can't be told from AWS's) | `upstream` back for 400 |
| D42-3 | 42 | The HTTP class (4xx/5xx), not the exact status | `httpClass` → status |
| D42-4 | 42 | The `upstream` field removed from every body (no client code read it) | — |
| D42-5 | 42 | Operator advice moved to the log line | — |
| D42-6 | 42 | The error text keeps the game id the client asked for | — |
| D42-7 | 42 | The platform's own address is not hidden (the browser already uses it) | — |
| D42-8 | 42 | Statuses and every money path unchanged | — |
| D42-9 | 42 | No test in `pnpm test`; the byte search is the doc's script | add one |
| D43-1 | 43 | On win32 only, pnpm is spawned through cmd.exe as one fixed string | drop the branch |
| D43-2 | 43 | Not `npm_execpath` (depends on how pnpm was installed) | — |
| D43-3 | 43 | `slot:debug` → `start:debug` = `node --env-file=debug.env`; `debug.env` committed | the POSIX form |
| D43-4 | 43 | `--env-file`, not `--env-file-if-exists`: a missing file refuses to start | — |
| D43-5 | 43 | `DEBUG_ENV` ('SLOT_DEBUG=1') stays the named variable | — |
| D44-1 | 44 | The fix is the mask argument removed, nothing else | put `, im` back |
| D44-2 | 44 | verify.py's six `symbols*`/`hero*` baselines removed (no rendered text since step 38; x86_64 = aarch64) | restore the lines |
| D44-3 | 44 | The shell atlases stay "no baseline" (Linux-vs-Linux 0 is not the macOS measurement) | set them after a macOS run |
| D44-4 | 44 | `fonts.py`'s same paste not changed (debt 126) | the same one-word fix |
| D44-5 | 44 | Only the six pixel-changed atlases copied in | — |
| DM-1 | M | No §14 row for the maintenance pass | add one |
| DM-2 | M | `## Branches` after the phase list | move it |
| DM-3 | M | AGENTS.md is the brief's sentence alone | — |
| DM-4 | M | The art-pass record says what the commit does NOT show (the ingot) | — |

**Two places where the brief and the record disagreed, said rather than smoothed over:**
- AGENTS.md "had already drifted" — measured identical to CLAUDE.md at HEAD (it would have drifted
  with this run's edit).
- "first slot Dragon Run → Synth Run" in CLAUDE.md — it already said Synth Run (step 37).

## 2 · THE DEBTS

| | debts |
|---|---|
| **Closed** | **111** (step 42), **107** and **108** (step 43), **116** (step 44), **25** (the CLAUDE.md footer, maintenance) |
| **Fixed on `dev`, closes on the live proof** | **122** (step 41) |
| **New** | **123** legacy socket sessions (pre-41) never swept — hand SQL in step 41's doc · **124** a Railway rollback to pre-41 code refuses to start (fail closed) · **125** the game's load-failure screen prints the platform's raw text and JSON · **126** `fonts.py`'s glyph sheets use the same self-masked paste as the old packer |
| **Still open, touched** | **112** (Sydney latency), **117** (verify.py's CRLF reports on Windows; every run here used LF clones) |

## 3 · WHAT TO TRY BREAKING — one page

| unit | try this | what should happen |
|---|---|---|
| 41 | two `pnpm platform` windows on one database (ports 4000 and 4001); play on 4000, start 4001 | 4001 says `swept 0`; the game keeps playing |
| 41 | close the 4000 window with the game open; wait a minute | 4001 prints `SWEPT · session …` within ~60 s |
| 41 | `$env:INSTANCE_LEASE_MS='0'` on both | the next spin says the session is unknown — the old defect, on purpose |
| 41 | `$env:AWS_ACCESS_KEY_ID='x'; pnpm platform` | REFUSING TO START, with no `storage:` line before it |
| 42 | stop `pnpm slot`, open the game | "could not be reached … Try opening the game again" — no `localhost:4100` on screen; the platform's window prints it |
| 43 | `pnpm deploy` | ends with `PACKAGED .lambda\synth-run/ — 19 files`; `builtFrom.commit` is your HEAD |
| 43 | `pnpm slot:debug` / `pnpm slot` | `*** DEBUG GATE OPEN ***` / `debug gate SHUT` |
| 43 | rename `games\synth-run\service\debug.env`, run `pnpm slot:debug` | `node: debug.env: not found` |
| 44 | spin and watch the blurred reels | as bright as the symbols at rest |
| M | open CLAUDE.md | phases COMPLETE, phase 2 not begun, Branches, the new footer |

## 4 · THE RELEASE — the owner's

`git log --oneline main..dev` holds six commits (the five units and this close). Review, then:

```powershell
git push
```
```powershell
git switch main
```
```powershell
git pull
```
```powershell
git merge --ff-only dev
```
```powershell
git push
```
```powershell
git switch dev
```

**Expected on Railway (per the watch paths, step 40 §2):** the **platform** rebuilds (steps 41 and
42 touch `services/platform/**`), the **client** rebuilds (step 44 touches `client/**` and
`games/*/assets/**`). Step 43 also touches the root `package.json`, which is in BOTH services' watch
paths, so it alone would rebuild both; the maintenance pass and this close touch neither.

## 5 · THE LIVE PROOF OF STEP 41 — after the release

TO BE DONE after the owner confirms the push: which services rebuilt; migration 005 in the
platform's boot log; a platform redeploy with the live game open in a tab — the tab stays connected
and can still spin; the client's edges no longer faint. Appended to `docs/steps/41-boot-sweep-lease.md`;
debt 122 closed there. The owner commits that docs-only change (it builds nothing).

**Done 2026-11-26, recorded 2026-11-30** — `docs/steps/41-boot-sweep-lease.md` §6. Both services
rebuilt; migration 005 applied; the redeployed platform swept 0 beside the live game's socket. But
Railway's stop of the old deployment disconnected the tab (CONNECTION LOST; one tap restored it,
balance kept), so **the owner kept debt 122 OPEN**: it now names that disconnect. Step 44's atlas is
served live.
