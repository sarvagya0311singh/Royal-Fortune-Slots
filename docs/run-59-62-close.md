# The run of steps 59–62 — the close (2026-12-03, step 62 added 2026-12-04)

**ALL FOUR STEPS ARE BUILT.** Steps 59, 60 and 61 on the Mac (2026-12-03); **step 62 on the owner's
Windows PC with Docker Desktop (2026-12-04, a third session)** — see §4. `main` was not touched.
The first two sessions, both on the Mac:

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
| **62** debt 122, reconnect after a redeploy | **DONE** (Windows PC, 2026-12-04) | `6294e19` | `docs/steps/62-reconnect-after-redeploy.md` |
| records | the first close `39e6199`, the handover `0eb3b4e`, this update | | |

**Start state, checked both times.** First session: `dev` = `origin/dev` = `dc4ae3d`. Second
session: `dev` = `origin/dev` = `0eb3b4e`. Both times: clean, on `dev`, `main` = `origin/main` =
`cf32591`, an ancestor of `dev`.

---

## 1 · EVERY CHECK, EVERY STEP

| check | 59 | 60 | 61 | 62 |
|---|---|---|---|---|
| `pnpm -r build` (typechecks) | pass | pass | pass | pass |
| `pnpm lint` (chars, covers, eslint) | pass | pass | pass | pass |
| `pnpm test` | pass (7, 8, 58, **7**, 3) | pass (7, 8, 58, 7, 3) | pass (7, 8, 58, 3) | pass (contracts 7, math-engine 58, platform **11**, client **16**, slot service 8) |
| `pnpm math:validate` | pass | pass | pass | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | same | same | same | same |
| no `w/mixed` · no secret | yes | yes | yes | yes |

(Step 62's counts include run 64–66, built in between: platform 10 → 11 and client 13 → 16 are step 62's.)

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
| D62-1 | 62 | A socket is closed with 4003 AFTER its in-flight frames are answered | close at once |
| D62-2 | 62 | `SHUTDOWN_LIMIT_MS` 8 s | `config.ts` |
| D62-3 | 62 | A page that does not answer the close frame is terminated after 2 s | `CLOSE_HANDSHAKE_MS` |
| D62-4 | 62 | `Storage.close()`; the Postgres lease row is left to expire | delete the row |
| D62-5 | 62 | A new state RECONNECTING, entered by DROPPED from READY only | — |
| D62-6 | 62 | 1006 reconnects by itself too, so a dropped NETWORK now reconnects automatically | 4003 only |
| D62-7 | 62 | Backoff 0.5 s doubling, capped at 8 s, a 30 s window (six attempts) | `reconnect.ts` |
| D62-8 | 62 | An automatic reconnect shows no notice and does not remount the screen | remount |
| D62-9 | 62 | A round in flight keeps step 27's recovery, its notice and tap included (reached only when the round was not answered before the close) | a silent resume |
| D62-10 | 62 | "RECONNECTING..." with three full stops: the bitmap font has no "…" | add the glyph (`fonts.py`) |
| D62-11 | 62 | While RECONNECTING the round's own win-box text is kept and shown again on READY | — |

## 4 · STEP 62 — BUILT ON THE WINDOWS PC (2026-12-04)

**Summary** (the whole record: `docs/steps/62-reconnect-after-redeploy.md`). The platform shuts down
gracefully on SIGTERM / SIGINT: stops accepting, closes every socket with the new
`CLOSE_SERVER_RESTART` (4003) once its in-flight frames are answered, waits for the session
releases, closes storage, exits 0 — all within 8 s. The client reconnects BY ITSELF after a 4003 or
an abnormal close (1006): RECONNECTING... in the win box, SPIN dark, no popup, 0.5 … 8 s backoff for
30 s, then step 26's CONNECTION LOST. Autoplay stops; 4001 and 4002 are unchanged. This REVERSES
step 26's "never silently" for those two closes only (the owner's ruling).

**Proved** under Compose: idle restart (RECONNECTING..., no tap, same balance; `exiting 0 after 14
ms`); a spin in flight (it SETTLED during the shutdown, its reply reached the page, then 4003; the
win shown and the balance exact); autoplay (stopped); 60 s down (CONNECTION LOST at ~35 s, one tap
after the start); idle past the timeout (SESSION EXPIRED, no attempt). Both directions: `main`'s
client on the new platform shows today's CONNECTION LOST and one tap continues; the new client on
`main`'s platform reconnects by itself.

**Railway** (its docs, recorded in `docs/steps/40-railway.md`): SIGTERM, then SIGKILL after **0 s by
default**; the wait is `RAILWAY_DEPLOYMENT_DRAINING_SECONDS`. **For the owner: set it to 15 on the
platform service.** Without it, the games still reconnect by themselves (from a 1006).

**Failures met, classified:** my first in-flight run paused the slot past the platform's 5 s upstream
timeout (the round was released, nothing debited; HARNESS FAULT, mine); the platform test hung on a
failed assertion until it closed its own server (HARNESS FAULT, the test's; fixed); Docker Desktop was
found stopped after an interruption and one container's log capture broke (WINDOWS environment).

**Kept for the record — why the second session stopped:** the rulings place step 62's proofs on the owner's Windows PC with Docker Desktop:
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
| **Fixed on `dev`, closed only by the live proof after release** | **122** (step 62): open the live game, redeploy the platform from the Railway dashboard, watch RECONNECTING... and play on without a tap |
| **Still open** | **127** — no test for the reels (`ReelSpin` reads `import.meta.env`); the client now HAS a test arrangement (step 59), so only a way to provide `import.meta.env` in Node is missing · **138**, **139** unchanged |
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
| 14 | 62 | `pnpm test` | contracts 7, math-engine 58, platform **11**, client **16**, slot service 8 |
| 15 | 62 | `docker compose up --build -d`, open http://localhost:8080/, enter Synth Run, then `docker compose restart platform` | RECONNECTING... in the win box for a moment, SPIN dark, then the game as it was: no popup, no tap, same balance |
| 16 | 62 | `docker compose logs platform --tail 20` | `SIGTERM → shutting down gracefully` · `closing … with 4003` · `RELEASED` · `exiting 0` |
| 17 | 62 | spin, and restart while the reels turn | the spin finishes and pays; the balance is right |
| 18 | 62 | hold SPIN for autoplay, then restart | autoplay stops; RECONNECTING...; the game waits for you |
| 19 | 62 | `docker compose stop platform`, wait a minute, `docker compose start platform` | RECONNECTING... for ~30 s, then CONNECTION LOST; one tap after the start continues |
| 20 | 62 | stay idle 5 minutes | SESSION EXPIRED, as before: no automatic reconnect |
| 21 | 62 | **break it:** add `\|\| code === 4001` to `reconnectsAutomatically` in `client\src\core\net\reconnect.ts`; `pnpm --filter @rfs/client test` | the client's reconnect test 1 fails. Undo it |
| 22 | 62 | **break it:** remove `this.working > 0 \|\| ` from `#closeIfRestartingAndIdle` in `services\platform\src\socket.ts`; `pnpm --filter @rfs/platform test` | the shutdown test fails (the reply came after the close). Undo it |

## 7 · THE RELEASE NOTES (when the owner releases this `dev`)

- **Steps 59–61: no contract, server or migration change.** **Step 62 adds a close code (4003) and
  changes the platform and the client.** One merge of `dev` into `main` redeploys both on Railway
  together; **the order cannot be forced, and both directions were proved compatible** (step 62 §3c:
  an old client on the new platform taps once, as today; the new client on the old platform
  reconnects by itself).
- **Step 62 does not touch the Lambda:** `git diff --stat f696172 -- games/synth-run/service
  games/synth-run/math` is EMPTY. (Step 64, in run 64–66, does — see the shared release order.)
- **Railway setting for the owner (step 62):** `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` = `15` on the
  platform service (`docs/steps/40-railway.md`).
- **The Lambda is unchanged**, proved: `git diff --stat dc4ae3d..6044134 -- games/synth-run/service
  games/synth-run/math services packages` is EMPTY.
- **What changes:** `client/**` (steps 59 and 61), `tools/control-chars` (step 60), the root
  `package.json` (a note) and **`pnpm-lock.yaml`** (the client's `@types/node`).
- **SAID, so it is not a surprise: the PLATFORM will redeploy too, with no code change.** Its watch
  paths include `/package.json` and `/pnpm-lock.yaml` (`docs/steps/40-railway.md`), and both changed.
  (Written before step 62: debt 122 then meant every open game showed CONNECTION LOST and needed one
  tap. With step 62 released, the NEW client reconnects by itself.)
- **No Railway setting changes** from steps 59–61; step 62's is above.

**Left on this machine:** three local start entries (`r59-*`) in the git-ignored
`.claude/launch.json`; scratch logs in the session's temp folder. No server is running (:4000,
:4100 and :5173 free). The proof files of step 60 were removed.


## STEP 63 (ADDED BY THE OWNER) — DEBT 139: NO STALE ART

Added to this run by the owner on 2026-12-04 (run 62–63), built after step 62 in the same session on
the Windows PC. **The owner's ruling: every response the client's nginx serves carries
`Cache-Control: no-cache`** (a copy may be kept, but must be revalidated; unchanged files answer 304).
Content-hashed file names are a later option, not this step. Record:
`docs/steps/63-no-stale-art.md`; commit "Step 63: no stale art (debt 139)".

- **The change:** one line in `client/nginx.conf`, at server level, `always`; every location
  inherits it because none has an `add_header` of its own (the trap written beside it).
- **Measured** on the image built as Railway builds it (`RFS_SERVICE=client`, no `--target`): `/`,
  `/synth-run`, `/assets/manifest.json`, `shell.png`, `kit3.png`, `kit3@2x.json`, a Vite bundle,
  the game's manifest, the `symbols-thumb` sheet and a `.fnt` all carry `no-cache` and answer 304 to
  `If-None-Match`; `/games/does-not-exist/…` still 404 (with `no-cache`). **Able to fail:** the image
  built from `main` the same way shows no `Cache-Control` on any of them; and a location given its own
  `add_header` loses it (the trap, proved).
- **The dev server is not affected** (Vite never reads `nginx.conf`).
- **Checks:** build, lint, test (7, 58, 11, 16, 8), math:validate pass; golden same; `nginx -t` ok; no
  `w/mixed`; no secret.
- **Debt 139: fixed on `dev`, CLOSED ONLY BY THE LIVE PROOF** — the live headers after release.
- **Decided without the owner:** D63-1 one `add_header` at server level (not one per location);
  D63-2 the measured image built with the live `VITE_PLATFORM_URL`.

## THE NEXT RELEASE — runs 59–63 and 64–66 together (added 2026-12-04; the same text in both closes)

**The next release ships runs 59–63 and 64–66 together, in this order:**

1. **The Lambda FIRST** — `docs/steps/64-wilds-in-definition.md` §6, the PowerShell there, in a
   window **WITHOUT** the invoker file loaded. Its last command must show `Status: Successful`.
2. **Check the live game still plays:** open https://client-production-d98bf824.up.railway.app/,
   enter Synth Run, spin.
3. **Then push `dev` and move `main`** — Railway redeploys the platform and the client:

```powershell
git push origin dev
```
```powershell
git checkout main
```
```powershell
git merge --ff-only dev
```
```powershell
git push origin main
```

4. **The live proofs:**
   - **Debt 122** (step 62): first set `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` = `15` on the platform
     service (`docs/steps/40-railway.md`); open the live game; **redeploy the platform from the
     Railway dashboard**; watch the win box say **RECONNECTING...** and play on **without a tap**,
     with the same balance.
   - **Debt 139** (step 63): the live headers —
     `curl.exe -s -D - -o NUL https://client-production-d98bf824.up.railway.app/assets/manifest.json`
     and the same for `/assets/v1/shell.png` — each shows `Cache-Control: no-cache`.

**Never open `C:\Users\psarv\.rfs\aws-invoker.ps1`; never print a secret.**
