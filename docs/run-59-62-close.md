# The run of steps 59–62 — the close (2026-12-03)

**ONE of the four steps was built. Nothing was pushed. `main` was not touched.**

The run **stopped in step 59**, at the reproduction, before any code change: the bug did not
reproduce as the brief describes it (§2). The owner then ruled: *do only what can easily be done
here, and leave the rest to his other account.* So:

| step | state | record |
|---|---|---|
| **59** autoplay | **STOPPED at the reproduction** — waits for the owner's ruling or exact steps | §2 below |
| **60** debt 136, `pnpm chars` on binaries | **not built** — handed over (the owner's choice, after an open question) | §3 below |
| **61** debt 137, one button rule | **DONE** — `ee26504` | `docs/steps/61-one-button-rule.md` |
| **62** debt 122, reconnect after a redeploy | **not built** — handed over (needs Docker and Railway) | §4 below |

**Start state, checked:** on `dev`, clean; `docs/releases/2026-12-03-2.md` committed;
`dev` = `origin/dev` = `dc4ae3d`; `main` = `origin/main` = `cf32591`, an ancestor of `dev`. All true.

---

## 1 · EVERY CHECK (step 61, the only step built)

| check | 61 |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (7, 8, 58, 3) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | same |
| no `w/mixed` · no secret | yes |

On this Mac there is no `Claude outputs/` folder, so `pnpm lint` did not meet debt 136 and ran
whole, with nothing excluded.

## 2 · STEP 59 — THE REPRODUCTION, AND NO BISECT

Run locally on `dc4ae3d` (`pnpm slot`, the platform with in-memory storage, `pnpm dev`). The holds
were pointer events dispatched by script on the canvas at the SPIN button (`pointerType` mouse and
touch, 900–1,200 ms). **No real long press or real finger:** the browser tools cannot hold a button.

| starting state | input | sweep | AUTO face | first spin | carries on |
|---|---|---|---|---|---|
| IDLE (the last spin lost) | mouse | yes | yes | yes, 609 ms | yes, several rounds, until STOP |
| IDLE | touch | yes | yes | yes, 604 ms | yes |
| **PRESENTING (the last MANUAL spin won)** | mouse | yes, to full | no | **no** | — |
| **PRESENTING** | touch | yes, to full | no | **no** | — |

**What was found, classified PRODUCT DEFECT (not a regression):** after a manual win the game stays
in PRESENTING (Stage B cycles the lines "until the player presses spin", §11.2), and
`SPIN_BUTTON_INTENTS.hold.PRESENTING` is `null` (`client/src/game/SpinButtonIntents.ts`). So the fill
sweeps across, the hold resolves to nothing, and the button still reads SPIN. It looks exactly like
"autoplay doesn't work". Synth Run wins often, so the player meets this often.

**The bisect was not run.** The `PRESENTING: null` hold row dates from `92a17f3` (2026-09-26), and
the file is unchanged since `1f689ea` (2026-10-25). `e0ec44f` behaves the same, so there is no first
bad commit.

**The brief's suspect, rejected for these cases.** During a hold that starts autoplay, SPIN stays
enabled through SPINNING and STOPPING (`enablementFor` → the tap row is non-null there). It goes dark
only at EVALUATING, after the gesture has already ended (`intents.cancel()` there is harmless).
`pixiButton`'s listeners and the recogniser's on the same sprite did not conflict in any run.

**What the owner decides (the run's question, unanswered):**
- **(a) If that is the case he hit,** the fix is a ruling on §10.4: let a hold in PRESENTING mean
  autoplay. It is one table cell plus `faceFor` / enablement as they follow. A hold from PRESENTING
  then ends Stage B and starts the first autoplay spin.
- **(b) If not,** his exact steps: device, browser, mouse or finger, what the last spin did, and
  what he saw (did the fill sweep, did AUTO appear, did a spin start).

## 3 · STEP 60 — HANDED OVER, WITH AN OPEN QUESTION

The brief's rule is "a file is BINARY if its first 8,000 bytes contain a NUL; chars skips binaries,
whatever their extension". **Found before writing code:** `pnpm chars` exists (debt 16, step 31)
because step 14 left two raw NUL bytes in `spinProxy.ts`. Under the brief's rule, a `.ts` with a
stray NUL near its top would be skipped as binary and PASS, which is the case the tool was built
for. Asked; **the owner chose to hand step 60 to his other account.**

The options as put to him:
- **text types always read:** apply the NUL test only to extensions not known as text, so a `.ts`
  with a NUL still fails, and the zip is skipped;
- **the brief's rule exactly:** accept the gap.

The code is `tools/control-chars/index.ts` (the `BINARY` extension set and the `files` filter).

## 4 · STEP 62 — HANDED OVER

Nothing was started. What the other account needs that this machine lacks:
- **Docker** (`docker compose restart platform` and the other Compose proofs). This Mac has none.
  Postgres 17 is installed locally (Homebrew), so a stand-in exists: SIGTERM the platform process
  and start it again. But the brief names Compose.
- **Railway's docs** for the SIGTERM-to-kill window and draining (cite the page; record it in
  `docs/steps/40-railway.md`'s table). The Railway dashboard is the owner's.
- **The old-client proof:** the client from `main` against the new platform.

Read first, as the brief says: steps 26 (the overlay and "never silently"), 27 (`clientRoundId`
recovery), 29, 41, 40-railway, and debt 122's lines in `docs/decisions.md` (878, 891–921).

## 5 · DECIDED WITHOUT THE OWNER

| # | step | decision | to reverse |
|---|---|---|---|
| D61-1 | 61 | `domStateButton` (step 56's DOM glue) lives in `Button.ts`, not a new file, and the lobby's bar imports it from there | move it to its own file |
| D61-2 | 61 | The avatar chooser's ring hovers only under a mouse (the paytable tabs' line); it keeps its own `draw` because SELECTED is the server's fact | `AvatarChooser.ts`, one line |
| D61-3 | 61 | Disabling a kit button now also clears its hover (the shared rule's behaviour, step 56's reason) | — |

## 6 · THE DEBTS

| | debts |
|---|---|
| **Closed** | **137** (step 61) |
| **Still open** | **136** (step 60, handed over) · **122** (step 62, handed over; unchanged: a redeploy needs one tap) · **138**, **139** unchanged |
| **Added** | none. The autoplay finding is step 59's own, waiting for the ruling in §2 |

## 7 · WHAT TO RUN AND TRY TO BREAK

Step 61 only; the full list is in `docs/steps/61-one-button-rule.md` §4. In short:

```powershell
pnpm -r build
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

| # | try this | what should happen |
|---|---|---|
| 1 | mouse: hover and press the profile's X, DELETE ACCOUNT, NO, YES; drag off a pressed one | hover, then pressed while held; drag off → normal, nothing pressed |
| 2 | DevTools touch: tap the X, DELETE ACCOUNT, NO, and an avatar choice | pressed while down; never hover, none left after the tap |
| 3 | delete `if (pointerType === 'touch') return;` in `buttonStates.ts`; repeat #2 | hover returns on the kit AND the top bar at once. Undo it |
| 4 | **step 59:** play manual spins until one WINS; while the lines cycle, hold SPIN | the fill sweeps and nothing starts. That is the finding in §2; answer (a) or (b) |

## 8 · THE RELEASE NOTES

Nothing to release from this run yet. If `dev` is released as it stands, **only the client
changes** (`client/src/ui/*`). There is no server, contract or migration change, so deploy order
does not matter. The Lambda is unchanged: `git diff --stat dc4ae3d..dev -- games/synth-run/service
games/synth-run/math` is empty. No Railway setting changes.

**Left on this machine:** three local start entries (`r59-slot`, `r59-platform`, `r59-client`) in
the git-ignored `.claude/launch.json`; a test log in the session's scratch folder. No server is
running: :4000, :4100 and :5173 are free.
