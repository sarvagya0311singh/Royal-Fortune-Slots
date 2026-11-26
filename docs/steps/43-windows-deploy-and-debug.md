# Step 43 — `pnpm deploy` and `pnpm slot:debug` run on Windows (debts 107, 108)

**§14 row 43** (added by this step): *"`tools/slot-deploy` spawns pnpm through cmd.exe on win32 only
(Node 22 refuses a .cmd without a shell); `pnpm slot:debug` runs the service's new `start:debug`,
`node --env-file=debug.env`, with a committed `debug.env` holding `SLOT_DEBUG=1`. No dependency;
Linux and Docker unchanged."* Done-when: ***"On Windows `pnpm deploy` validates, packages and invokes
the package from a copy (config 200, spin 200, forcedOffsets 400) with the real commit in
`builtFrom`, file for file identical to the Docker-built package; Docker's slot stage still builds;
`pnpm slot:debug` opens the gate and shouts, `pnpm slot` keeps it shut."***

**Unit 3 of the run of steps 41–44.** **Branch:** `dev`, committed as "Step 43: …"; not pushed.
**Measured on:** Windows 11 Home, Node 22.17.1, pnpm 11.25.0 (npm-installed, so `pnpm` is
`pnpm.cmd`), Docker Engine 29.9.3; slot services on :4720 / :4721 / :4722.

---

## 1 · DECIDED WITHOUT THE OWNER

| # | decision | reasoning | to reverse |
|---|---|---|---|
| D43-1 | **On win32 only, the build is `spawnSync('pnpm --filter <svc>... build', { shell: true })`**; elsewhere the old `spawnSync('pnpm', args)` exactly | Node 22 refuses to spawn a `.cmd` without a shell; the command line is fixed (no user input), so the shell adds no injection surface. A zero-dependency fix; Linux/Docker take the call they always took | drop the branch |
| D43-2 | **Not `npm_execpath`** (running pnpm's JS entry with `node`) | it differs by how pnpm was installed (a standalone `pnpm.exe` is not a script), and the brief named the shell route | — |
| D43-3 | **`pnpm slot:debug` = `pnpm --filter @game/synth-run-service start:debug`; `start:debug` = `node --env-file=debug.env dist/index.js`; `debug.env` is committed** with `SLOT_DEBUG=1` and a header saying what it is | Node's own flag behaves the same on Windows, Linux and Docker, with no `cross-env`; the gate's variable and its check (`config.ts`) are unchanged | restore `SLOT_DEBUG=1 pnpm …` (POSIX only) |
| D43-4 | **`--env-file`, not `--env-file-if-exists`** | a missing file must refuse to start, never start with the gate quietly shut (§3 break-it) | — |
| D43-5 | **`DEBUG_ENV` ('SLOT_DEBUG=1') stays the text the service names** in its shout and refusal | it is still the variable the gate reads; `pnpm slot:debug` is how it is set | — |

## 2 · THE PROOFS — raw output

### `pnpm deploy` on Windows (before step 43: ENOENT at the build — step 34, debt 107)

```
[deploy] removed the previous package at .lambda\synth-run
[deploy] validated games\synth-run\math — 34 rules, all pass
[deploy] built @game/synth-run-service and its workspace dependencies
[deploy] validated the PACKAGED copy .lambda\synth-run\synth-run\math — 34 rules, all pass
[deploy] invoked the package from a copy outside the repo: config 200 (synth-run) · spin 200 [23,7,22,6,13] win 0 · forcedOffsets 400 (debug gate shut)
[deploy] PACKAGED .lambda\synth-run/ — 19 files, 101,372 bytes
[deploy] handler          synth-run/service/dist/lambda.handler
[deploy] left behind      gate.js index.js  (not reachable from lambda.js)
EXIT 0 in 9 s
LAMBDA.json builtFrom: {"commit":"ebec2a123460b0f3760dfecfbaea4d0b20be77f6","uncommittedChanges":true}
```

`uncommittedChanges: true` is the truth: it was built from step 42's commit with this step's edits in
the tree. Built from a clean tree it is `false`.

### The Windows package against the Docker-built one, file for file

Both rebuilt from the same tree (after this step's `config.ts` comment, which is why the size moved
101,372 → 101,500 between the first run and this one):

```
windows: [deploy] PACKAGED .lambda\synth-run/ — 19 files, 101,500 bytes · invoked … spin 200 · forcedOffsets 400
docker:  docker build --target slot → EXIT 0, the package copied out of the image
files windows 19 · docker 19 · identical (sha256) 19
windows builtFrom {"commit":"ebec2a12…","uncommittedChanges":true}
docker  builtFrom {"commit":null,"uncommittedChanges":null,"unknownBecause":"git could not answer here (no git program, or no .git folder — e.g. inside a Docker build)"}
every other LAMBDA.json field identical
```

**The one difference is `builtFrom`**, by design (step 34's ruling: the image has no git and
`.dockerignore` leaves `.git` out). The maths JSON and the compiled JS are byte-identical — both
builds read this same working tree, and tsc emits the same bytes on both platforms.

### Docker's `slot` stage, with the change (`--no-cache`)

```
EXIT 0 in 53 s
[deploy] validated games/synth-run/math — 34 rules, all pass
[deploy] built @game/synth-run-service and its workspace dependencies
[deploy] validated the PACKAGED copy .lambda/synth-run/synth-run/math — 34 rules, all pass
[deploy] invoked the package from a copy outside the repo: config 200 (synth-run) · spin 200 [21,15,18,3,18] win 80,000 · forcedOffsets 400 (debug gate shut)
[deploy] PACKAGED .lambda/synth-run/ — 19 files, 101,500 bytes
```

### `pnpm slot:debug` and `pnpm slot` (before step 43: `'SLOT_DEBUG' is not recognized` — debt 108)

```
pnpm slot:debug (:4720)
  $ pnpm --filter @game/synth-run-service start:debug
  $ node --env-file=debug.env dist/index.js
  [slot:synth-run] *** DEBUG GATE OPEN (SLOT_DEBUG=1) — forcedOffsets IS ACCEPTED ***
    A caller can choose this machine's reel stops, and five offsets are the entire
    spin (§8.2). That is a caller who can choose their own payout. Development only.
  POST /slot/synth-run/spin {forcedOffsets [0,0,0,0,0]} → 200 {"reelStops":[0,0,0,0,0],"totalWin":0,…,"forced":true}

pnpm slot (:4721)
  [slot:synth-run] boot   debug gate SHUT — forcedOffsets is refused (open it with SLOT_DEBUG=1)
  POST … {forcedOffsets [0,0,0,0,0]} → 400 {"error":"forcedOffsets was sent but this service's debug gate is shut", …}
```

### Break it: `debug.env` missing

```
pnpm slot:debug (debug.env moved away)
  $ node --env-file=debug.env dist/index.js
  node: debug.env: not found
  [ELIFECYCLE] Command failed with exit code 9.          ← refuses to start; never runs with the gate quietly shut
(debug.env restored)
```

### The gates

```
pnpm -r build · lint · test · math:validate (34 rules) · chars (231 files) — all EXIT=0
golden: spin 1f1cf5f8…b984 same · maths d15b7f71…476f same · no w/mixed
```

**Harness faults, recorded:** PowerShell mangled the JSON quotes of an inline `curl.exe -d` body (the
service answered "not valid JSON"); re-sent from a file with `--data-binary @file`. And a
PowerShell pipe added a BOM before `JSON.parse` of the image's LAMBDA.json; re-read from a copied file.

## 3 · STEPS 36–37's REDEPLOY COMMANDS CAN NOW USE `pnpm deploy`

Step 36 (and 37) built the Lambda package **in Docker** and copied it out, because `pnpm deploy` did
not run on Windows (debt 107). It now does, and produces the same 19 files byte for byte, so the
redeploy can start from:

```powershell
pnpm deploy
```

and zip `.lambda\synth-run` with Windows' `tar.exe -a` exactly as step 36's doc says (PowerShell 5.1's
`Compress-Archive` still writes `\` into entry names). The Docker route still works and is still
the one that proves the Linux build. The history docs are not edited.

## 4 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `games/synth-run/service/debug.env` | One line, `SLOT_DEBUG=1`, with a header: the variable that opens §8.7's forced-offsets gate, read only by `start:debug` through Node's `--env-file`. Exists as a file because the old `SLOT_DEBUG=1 pnpm …` form is POSIX shell syntax Windows cannot run; it lives beside the service whose gate it opens. Never read by `pnpm slot`, the Lambda package or Compose. |
| `docs/steps/43-windows-deploy-and-debug.md` | This document. |

### Changed files

| file | what changed | why — and what would break otherwise |
|---|---|---|
| `tools/slot-deploy/index.ts` | the build's `spawnSync` goes through the shell on win32 only | `pnpm deploy` failed on Windows at the build (debt 107) |
| `games/synth-run/service/package.json` | `start:debug` and its `//` note | the debug start without POSIX syntax |
| `package.json` | `slot:debug` → `pnpm --filter @game/synth-run-service start:debug`; its note says why | `pnpm slot:debug` failed on Windows (debt 108) |
| `games/synth-run/service/src/config.ts` | the gate's comment names the new command (the old one kept beside it) | the comment described the POSIX form |
| `ARCHITECTURE.md` | §14 row 43 | rule |
| `docs/decisions.md` | step 43's lines | rule 4 |

## 5 · THE DEBT LIST

**Closed:** **107** (`pnpm deploy` runs on Windows) and **108** (`pnpm slot:debug` runs on Windows).

**Added:** none.

## WHAT WAS PROVED

- `pnpm deploy` on Windows validates, builds, packages and invokes the package from a copy, and
  records the real commit; its 19 files equal the Docker build's, byte for byte.
- Docker's slot stage still builds and still records `builtFrom: null` with its reason.
- `pnpm slot:debug` opens the gate and shouts; `pnpm slot` keeps it shut; without `debug.env` the
  debug command refuses to start.

## WHAT WAS NOT

- **A real Lambda redeploy from the Windows package** — nothing in the maths changed, so nothing
  was uploaded (§3 says how).
- **A standalone `pnpm.exe`** install — this machine's pnpm is npm-installed (`pnpm.cmd`); the shell
  route runs either.

## WHAT TO RUN, AND WHAT TO TRY BREAKING

| try this | what should happen |
|---|---|
| `pnpm deploy` | the `[deploy]` lines end in `PACKAGED .lambda\synth-run/ — 19 files`; `.lambda\synth-run\LAMBDA.json`'s `builtFrom.commit` is your HEAD |
| `pnpm slot:debug` | the window shouts `*** DEBUG GATE OPEN ***` |
| `pnpm slot` | `debug gate SHUT` |
| rename `games\synth-run\service\debug.env`, run `pnpm slot:debug` | `node: debug.env: not found`, and it stops. Rename it back. |
| change `SLOT_DEBUG=1` to `SLOT_DEBUG=0` in that file | `pnpm slot:debug` starts with the gate SHUT — the file is the only switch |
