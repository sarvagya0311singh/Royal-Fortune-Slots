# The run of steps 59–62 — the close (2026-12-03)

**THREE of the four steps are built and committed on `dev`. Step 62 is NOT built.** `main` was not
touched. Two sessions did the work, both on the Mac:

1. **The first session** built step 61. It stopped step 59 at the reproduction (§2) and asked; the
   owner then ruled *"do only what can easily be done here; leave the rest"*, and the session wrote
   the handover (`docs/handover-run-59-62.md`). `dev` was pushed at `0eb3b4e` on the owner's word.
2. **The second session** received the owner's rulings on steps 59 and 60 and built both. **It
   stopped at step 62:** the rulings say step 62's Compose proofs run "on the owner's Windows PC
   with Docker Desktop", but this session ran on the Mac, which has no Docker. Running different
   proofs in their place is a question the rulings do not answer. Nothing of step 62 was written.

| step | state | commit | record |
|---|---|---|---|
| **59** a hold in PRESENTING turns autoplay on | **DONE** (the owner's ruling, option a) | `f067317` | `docs/steps/59-autoplay-fix.md` |
| **60** debt 136, `pnpm chars` on binaries | **DONE** (the owner's ruling: text types always read) | `6044134` | `docs/steps/60-chars-binaries.md` |
| **61** debt 137, one button rule | **DONE** | `ee26504` | `docs/steps/61-one-button-rule.md` |
| **62** debt 122, reconnect after a redeploy | **NOT BUILT** — needs the Windows PC (Docker) | — | §4, and the handover |
| records | the first close `39e6199`, the handover `0eb3b4e`, this update | | |

**Start state, checked both times.** First session: `dev` = `origin/dev` = `dc4ae3d`. Second
session: `dev` = `origin/dev` = `0eb3b4e`. Both times: clean, on `dev`, `main` = `origin/main` =
`cf32591`, an ancestor of `dev`.

---

## 1 · EVERY CHECK, EVERY STEP

| check | 59 | 60 | 61 |
|---|---|---|---|
| `pnpm -r build` (typechecks) | pass | pass | pass |
| `pnpm lint` (chars, covers, eslint) | pass | pass | pass |
| `pnpm test` | pass (7, 8, 58, **7**, 3) | pass (7, 8, 58, 7, 3) | pass (7, 8, 58, 3) |
| `pnpm math:validate` | pass | pass | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | same | same | same |
| no `w/mixed` · no secret | yes | yes | yes |

The bold 7 is new: **the client's first tests** (step 59), run by Node's own `node:test` like the
other packages. **No test runner was added.**

## 2 · STEP 59'S RESULT — THE BISECT AND THE FIX

**Reproduced** (first session; pointer events dispatched by script, 900–1,200 ms):

| starting state | input | sweep | AUTO | first spin |
|---|---|---|---|---|
| IDLE | mouse / touch | yes | yes | yes |
| **PRESENTING (after a manual win)** | mouse / touch | yes, to full | **no** | **no** |

**No bisect: there is no bad commit.** `hold.PRESENTING` was `null` from `92a17f3` (2026-09-26),
and `e0ec44f` behaves as `dev` did. Classified **PRODUCT DEFECT**, not a regression. The brief's
suspect (step 56 disabling the sprite mid-hold) was rejected: SPIN stays enabled through SPINNING
and STOPPING.

**Fixed by the owner's ruling (option a):** `hold.PRESENTING` → `'AUTOPLAY'`, plus the one thing
that followed: `Autoplay.start` fires from `PRESENTING` as from `IDLE`. §10.4 is amended with the
old words kept, and the errata has an entry. The test failed 3 of 7 before the change and passes
7 of 7 after. In the browser: a hold on a win starts autoplay (`PRESENTING → SPINNING`), five rounds,
`i` grey throughout, and a tap stops it; a tap on a win spins once.

## 3 · DECIDED WITHOUT THE OWNER

| # | step | decision | to reverse |
|---|---|---|---|
| D59-1 | 59 | The client's first tests use Node's own runner: `client/test/*.test.ts`, `client/tsconfig.test.json`, a resolve hook `client/test/extensionless.mjs` (the source's extensionless imports), and `@types/node` as a types-only devDependency (the other packages' range; already in the lockfile). Not a runner (debt 127 left that dependency to the owner) | delete `client/test`, the two scripts and the devDependency |
| D59-2 | 59 | The test's machine is a fake (`SpinFsm`'s log reads `import.meta.env`, which only Vite provides) | — |
| D60-1 | 60 | The old picture/font extension list is deleted; those files are found binary by their bytes (all 209 measured) | put the list back in front of the NUL test |
| D60-2 | 60 | The four tracked files with no extension (Dockerfile, Notes, .gitignore, .dockerignore) get the NUL test, as the ruling's "not a known text type"; they are read today | list them by name |
| D61-1 | 61 | `domStateButton` lives in `Button.ts`, not a new file; the lobby's bar imports it from there | its own file |
| D61-2 | 61 | The avatar chooser's ring hovers only under a mouse (the paytable tabs' line) | one line in `AvatarChooser.ts` |
| D61-3 | 61 | Disabling a kit button also clears its hover (the shared rule) | — |

## 4 · STEP 62 — NOT BUILT, AND WHY

The rulings place step 62's proofs on the owner's Windows PC with Docker Desktop:
`docker compose restart platform`, idle, with a spin in flight, with autoplay running, the
platform stopped for 60 s, idle past the timeout, and the client from `main` against the new
platform. The second session ran on the Mac (no Docker, Postgres 17 via Homebrew). A stand-in
exists (SIGTERM the platform process and start it again), but it is not the proof the owner named,
so the session stopped rather than choose. **Classified ENVIRONMENT**, not a product defect.
**Everything for it is in `docs/handover-run-59-62.md`**: the brief unchanged, what to read first,
and the Railway question.

## 5 · THE DEBTS

| | debts |
|---|---|
| **Closed** | **136** (step 60) · **137** (step 61) |
| **Still open** | **122** — NOT fixed: step 62 not built; a redeploy still needs one tap · **127** — no test for the reels (`ReelSpin` reads `import.meta.env`); the client now HAS a test arrangement (step 59), so only a way to provide `import.meta.env` in Node is missing · **138**, **139** unchanged |
| **Added** | none |

## 6 · WHAT TO RUN AND TRY TO BREAK — ONE ORDERED LIST

PowerShell, from the repository root. Each step's own document has more.

```powershell
pnpm install
```
```powershell
pnpm -r build
```
```powershell
pnpm test
```
```powershell
pnpm slot
```
```powershell
pnpm platform
```
```powershell
pnpm dev
```

| # | step | try this | what should happen |
|---|---|---|---|
| 1 | 59 | `pnpm test` | five packages pass: 7, 8, 58, **7** (the client), 3 |
| 2 | 59 | spin by hand until one WINS; while the lines cycle, hold SPIN | the fill sweeps; AUTO; the reels start and keep going, wins included |
| 3 | 59 | during autoplay, try `i`; toggle turbo on and off | `i` grey and dead; turbo changes the speed, autoplay carries on |
| 4 | 59 | tap during autoplay | the reels stop; no next spin; SPIN back, `i` lit |
| 5 | 59 | after a win, TAP once | exactly one spin, no autoplay |
| 6 | 59 | hold from a quiet IDLE, mouse and DevTools touch | autoplay, as before |
| 7 | 59 | put `PRESENTING: null` back in the hold row of `SpinButtonIntents.ts`; `pnpm --filter @rfs/client test` | test 1 fails; in the game #2 does nothing again. Undo it |
| 8 | 60 | `pnpm chars` | "… text files read · skipped 209 binary files" |
| 9 | 60 | put `Claude outputs\kit3-chrome.zip` back; `pnpm lint` | about a second; one more file skipped |
| 10 | 60 | write `r60\nul.ts` holding `a`, NUL, LF (step 60 §5 #3); `pnpm chars` | FAILS at `r60/nul.ts:1:2  U+0000`. Then `Remove-Item -Recurse r60` |
| 11 | 61 | mouse: hover and press the profile's X, DELETE ACCOUNT, NO, YES | hover, then pressed; drag off → normal, nothing pressed |
| 12 | 61 | DevTools touch: tap those and an avatar choice | pressed while down; no hover, ever |
| 13 | 61 | delete `if (pointerType === 'touch') return;` in `buttonStates.ts`; repeat #12 | hover on touch returns on the kit and the top bar at once. Undo it |
| 14 | 62 | — | **not built**: no proof to run until step 62 is done on the Windows PC |

## 7 · THE RELEASE NOTES (when the owner releases this `dev`)

- **No contract, server or migration change**, so deploy order does not matter for THIS release.
  (Step 62, when built, changes the contract: platform BEFORE client.)
- **The Lambda is unchanged**, proved: `git diff --stat dc4ae3d..6044134 -- games/synth-run/service
  games/synth-run/math services packages` is EMPTY.
- **What changes:** `client/**` (steps 59 and 61), `tools/control-chars` (step 60), the root
  `package.json` (a note) and **`pnpm-lock.yaml`** (the client's `@types/node`).
- **SAID, so it is not a surprise: the PLATFORM will redeploy too, with no code change.** Its watch
  paths include `/package.json` and `/pnpm-lock.yaml` (`docs/steps/40-railway.md`), and both changed.
  Debt 122 is still open, so **every open game will show CONNECTION LOST and need one tap** (balance
  kept). Release when that is acceptable, or after step 62.
- **No Railway setting changes** from these three steps.

**Left on this machine:** three local start entries (`r59-*`) in the git-ignored
`.claude/launch.json`; scratch logs in the session's temp folder. No server is running (:4000,
:4100 and :5173 free). The proof files of step 60 were removed.
