# Handover — run 59–62, the steps left to do (2026-12-03)

> **UPDATE (later on 2026-12-03, the second session): ONLY STEP 62 IS LEFT.** Steps 59 (`f067317`)
> and 60 (`6044134`) were built to the owner's rulings, on the Mac. Step 62 was not started: its
> Compose proofs need the owner's Windows PC with Docker Desktop. `docs/run-59-62-close.md` is
> updated. **The prompt below is the FIRST handover's; for step 62 use the one at the end of this
> file.** The sections on steps 59 and 60 are kept as the record of what was handed over.

**For the next Claude session.** The owner gave run 59–62 (four steps) to one session. That
session built ONE step and stopped. This file says what is done, what is not, and exactly how to
carry on. Read `CLAUDE.md` first; its six rules still hold (one numbered step at a time, explain
every file, append to `docs/decisions.md`, the owner runs every step, never assume).

---

## THE PROMPT (the owner pastes this into the new session)

```text
Read CLAUDE.md, then docs/handover-run-59-62.md, then docs/run-59-62-close.md.

Run 59–62 was started by another Claude session. Where it stands:

DONE (do not redo):
- Step 61 — debt 137: the kit's Button.ts uses the one shared button rule. Commit ee26504.
- The run's close for what was done: docs/run-59-62-close.md (commit 39e6199).

NOT DONE (yours, in this order):
- Step 59 — autoplay. Stopped at the reproduction. Holding SPIN fails only while a manual win is
  still showing (state PRESENTING, `hold.PRESENTING` is null since 2026-09-26). Not a regression.
  It needs MY ruling before any code: see the handover's "Step 59" section and ASK ME first.
- Step 60 — debt 136: `pnpm chars` hangs on untracked binaries. It has an open question (a .ts file
  with a stray NUL near its top would be skipped). ASK ME which rule before writing code.
- Step 62 — debt 122: graceful shutdown + automatic reconnect after a redeploy. Not started. The
  full brief is in the handover. It needs Docker (Compose proofs) and Railway's docs.

Same rules as the original brief: each step its own docs/steps/<NN>-<name>.md, its own
decisions.md lines, every check green (pnpm -r build, pnpm lint, pnpm test, pnpm math:validate,
golden hashes spin 1f1cf5f8…b984 / maths d15b7f71…476f, no w/mixed, no secret), its own commit on
dev, before the next step begins. If a step fails or meets a question the brief does not answer:
stop, commit what is complete and green, report. Never guess. Commit on dev only; do not push
unless I say so; never touch main. Classify every failure: PRODUCT DEFECT / WINDOWS / AWS / RAILWAY
ENVIRONMENT / HARNESS FAULT. Prove every new check can fail before trusting it. When all three are
done, update docs/run-59-62-close.md (the steps, commits, checks, decisions taken without me, debts,
one ordered list of what I run and try to break, release notes), then stop.

Start state to check, and stop if it is false: on dev, clean tree; dev = origin/dev = the commit
that added docs/handover-run-59-62.md; main = origin/main = cf32591, an ancestor of dev.
```

---

## WHERE THINGS STAND

| step | state | commit / record |
|---|---|---|
| 59 autoplay | **stopped at the reproduction; waits for the owner's ruling** | `docs/run-59-62-close.md` §2 |
| 60 debt 136, chars on binaries | **not built; open question for the owner** | close §3 |
| 61 debt 137, one button rule | **DONE** | `ee26504`, `docs/steps/61-one-button-rule.md` |
| 62 debt 122, reconnect after a redeploy | **not started** | close §4 |
| the close | written for what was done; to be **updated** when the rest is done | `39e6199`, `docs/run-59-62-close.md` |

`dev` was pushed by the owner's instruction after the close (this file's commit included). `main`
is still `cf32591` and was not touched.

**The previous machine** was a Mac with no Docker (Postgres 17 via Homebrew). The owner's earlier
releases ran on Windows (PowerShell); the close's command lists are PowerShell.

---

## STEP 59 — Autoplay does not work (the owner's bug report)

### The original brief

1. REPRODUCE FIRST, on dev, locally: hold SPIN (the 600 ms hold sweep) to start autoplay, both with
   a mouse and with touch emulation. Write down exactly what happens: does the sweep run, does AUTO
   appear, does a first spin start, does it stop after one spin? If you cannot reproduce it, STOP
   and ask the owner for his exact steps.
2. FIND THE COMMIT: git bisect between a commit where autoplay works (try e0ec44f, then older) and
   dev, with the same manual test at each step. Name the first bad commit.
3. Suspect, to confirm or reject with evidence, not to assume: step 56's `pixiButton.setDisabled`
   sets the spin sprite's eventMode to 'none' while the button is disabled. If the spin button is
   disabled or re-enabled DURING a hold, the hold recogniser (`game/SpinButtonIntents.ts`) loses its
   pointer events mid-gesture. Also check that pixiButton's listeners and SpinButtonIntents'
   listeners on the same sprite do not conflict, and step 58's `applyEnablement`.
4. FIX THE CAUSE, the smallest correct change. Add a test that fails on the bad commit and passes
   after the fix (if the gesture cannot be unit-tested, write the exact manual proof).
5. Then prove: autoplay starts by hold, runs several rounds, STOP ends it, the turbo toggle still
   works, a single tap still spins once, `i` stays grey during autoplay (step 58).
Write `docs/steps/59-autoplay-fix.md`. Commit.

### What the first session found (details: close §2)

- From **IDLE**, a hold starts autoplay with a mouse and with touch, and it runs round after round.
  The holds were pointer events dispatched by script, not a real long press.
- From **PRESENTING** (a manual spin WON, and Stage B cycles the lines until a tap), the fill sweeps
  to full and **nothing happens**: `SPIN_BUTTON_INTENTS.hold.PRESENTING` is `null`.
- That row dates from `92a17f3` (2026-09-26), so there is **no bad commit to bisect**.
- The brief's suspect (step 56 disabling the sprite mid-hold) was **rejected** for these cases.

### What to do

**Ask the owner first** (rule 6). Do not change §10.4's table without his word.
- **(a) "Yes, that is the case":** he rules on §10.4, letting a hold in PRESENTING mean autoplay.
  Then build the smallest change: the table cell, plus whatever `faceFor` and the enablement follow
  from it. Add a test for `intentFor('hold', 'PRESENTING', …)`, and do brief items 4–5.
- **(b) "No":** get his exact steps (device, browser, mouse or finger, what the last spin did, what
  he saw) and reproduce those. Then continue from brief item 2.

---

## STEP 60 — Debt 136: `pnpm chars` hangs on untracked binaries

### The original brief

`pnpm chars` reads every UNTRACKED file without a picture or font extension as text; a 20 MB zip
made it run for minutes.
- Fix: a file is BINARY if its first 8,000 bytes contain a NUL byte (git's own rule); chars skips
  binaries, whatever their extension, and says how many it skipped.
- It still checks every text file git would commit (tracked + untracked-not-ignored), exactly as
  before.
- Prove it both ways: a 20 MB random .zip in an untracked folder → chars finishes in seconds; an
  untracked .txt containing a forbidden character → chars still FAILS on it. Remove both test files.
Write `docs/steps/60-chars-binaries.md`. Commit.

### The open question (the owner has not answered it)

`pnpm chars` exists (debt 16, step 31) because step 14 left two raw NUL bytes in `spinProxy.ts`.
Under the brief's rule, a `.ts` with a stray NUL in its first 8,000 bytes is "binary", skipped, and
PASSES, which is the case the tool was built for. **Ask the owner:**
- **text types always read** (the first session's recommendation): the NUL test applies only to
  extensions not known as text, so a `.ts` with a NUL still FAILS and the zip is skipped; or
- **the brief's rule exactly:** accept the gap.

Whichever he picks, add a third proof: a `.ts` with a NUL in its first line, and show what chars does
with it. The code is `tools/control-chars/index.ts`.

---

## STEP 62 — Debt 122: a redeploy no longer needs a tap

### The original brief (the owner's rulings, 2026-12-03)

Today: Railway stops the old platform; every open game shows CONNECTION LOST; one tap continues
(balance kept).

**SERVER (services/platform):**
- GRACEFUL SHUTDOWN on SIGTERM (and SIGINT locally), in order:
  - stop accepting new connections;
  - close every open socket with a NEW close code in packages/contracts, `CLOSE_SERVER_RESTART`
    (4003, next to 4001 and 4002), reason "server restarting";
  - let an in-flight round settle or be released by the existing rules — never leave money
    half-done;
  - close storage; exit.
  - Give the whole shutdown a hard time limit, so it exits even if something hangs.
- Find out from Railway's docs how long Railway waits between SIGTERM and killing the process, and
  whether that is a setting (draining). Cite the page. Record the value in
  `docs/steps/40-railway.md`'s table. If a dashboard setting must change, list it for the owner; do
  not change Railway yourself.

**CLIENT (core/net, ConnectionOverlay):**
- AUTOMATIC RECONNECT when the socket closes with `CLOSE_SERVER_RESTART`, OR closes abnormally
  (1006, or no close frame — an old platform or a killed process):
  - retry with backoff (about 0.5 s, 1 s, 2 s, 4 s … capped) for about 30 s in all; the numbers go
    in one place, with their reasons;
  - the same player key, the existing resume path;
  - an in-flight round recovered by the existing `clientRoundId` recovery (step 27).
- NOT SILENT: while reconnecting, the win box shows "RECONNECTING…" (live text) and SPIN is
  disabled. No cover, no popup. On success, the game continues where it was; the balance comes from
  the server, as always (never reverted or predicted).
- If the window runs out: today's CONNECTION LOST overlay with its tap, unchanged.
- AUTOPLAY STOPS on any disconnect; the player starts it again.
- `CLOSE_IDLE_EXPIRED` (4001) and `CLOSE_ACCOUNT_DELETED` (4002) keep today's overlays exactly: no
  automatic reconnect.
- Record in decisions.md that this REVERSES step 26's "never silently" for these two cases only, the
  owner's ruling, with the reason (a redeploy is the platform's doing, not the player's).

**PROOF (locally, Compose):**
- With the game open and idle: `docker compose restart platform` → RECONNECTING…, then playing again
  without a tap, same balance.
- Again with a spin in flight → the round recovered, the balance right.
- Again with autoplay running → it stops, the game reconnects.
- Stop the platform for 60 s → after ~30 s the CONNECTION LOST overlay; start it, tap, continue.
- Idle past the timeout → today's SESSION EXPIRED overlay, unchanged.

The contract changed, so the release order is **PLATFORM BEFORE CLIENT**. Say so in the step doc.
An old client must still work against the new platform: 4003 is an unknown close to it, and it shows
CONNECTION LOST as today. Prove that by running the client from `main` against the new platform.

Write `docs/steps/62-reconnect-after-redeploy.md`. Debt 122 is CLOSED only by the live proof after
release. Say how the owner does it: open the live game, redeploy the platform from the Railway
dashboard, watch RECONNECTING… and play on without a tap. Commit.

### Read first

`docs/steps/26-liveness.md` (the overlay and "never silently"), `27-resume.md` (`clientRoundId`
recovery), `29-identity-and-bankroll.md`, `41-boot-sweep-lease.md`, `40-railway.md`, and debt 122's
lines in `docs/decisions.md` (search "debt 122"; the latest, 2026-11-30, says it stays open until
reconnecting is automatic).

---

## THE CLOSE, WHEN ALL THREE ARE DONE

Update `docs/run-59-62-close.md` (do not start a new one):
- the steps completed, with their commits;
- every check, every step;
- step 59's result (bisect, or why none);
- every decision taken without the owner;
- the debts: 136 and 137 closed; 122 "fixed on dev, closed by the live proof";
- ONE ordered list of what the owner runs and tries to break, including all of step 62's proofs;
- the release notes: platform BEFORE client; the Lambda unchanged (prove the empty diff under
  `games/synth-run/service` and `games/synth-run/math`); any Railway setting to change.

Then stop.

---

## THE PROMPT FOR STEP 62 (the second handover; the owner pastes this on the Windows PC)

```text
Read CLAUDE.md, then docs/handover-run-59-62.md (its "STEP 62" section is the brief), then
docs/run-59-62-close.md.

Run 59–62: steps 59 (f067317), 60 (6044134) and 61 (ee26504) are DONE — do not redo them.
ONLY STEP 62 is left (debt 122: graceful shutdown on SIGTERM with close code 4003, automatic
reconnect with backoff, RECONNECTING… in the win box, autoplay stops, 4001/4002 unchanged).
The brief is the handover's "STEP 62" section, unchanged. This machine is my Windows PC with
Docker Desktop, so the Compose proofs run here.

Same rules: its own docs/steps/62-reconnect-after-redeploy.md, its own decisions.md lines, every
check green (pnpm -r build, pnpm lint, pnpm test (now 7, 8, 58, 7, 3), pnpm math:validate, golden
spin 1f1cf5f8…b984 / maths d15b7f71…476f, no w/mixed, no secret), its own commit on dev. If it fails
or meets a question the brief does not answer: stop, commit what is complete and green, report.
Never guess. Commit on dev only; do not push unless I say so; never touch main. Classify every
failure: PRODUCT DEFECT / WINDOWS / AWS / RAILWAY ENVIRONMENT / HARNESS FAULT. Prove every new
check can fail before trusting it. Then update docs/run-59-62-close.md: step 62's commit and checks,
decisions taken without me, debt 122 "fixed on dev, closed by the live proof", step 62's proofs in
the ordered list, release notes (PLATFORM BEFORE CLIENT now, the Lambda unchanged with the empty
diff proved, any Railway setting to change). Then stop.

Start state to check, and stop if it is false: on dev, clean tree; dev = origin/dev = the commit
that updated docs/handover-run-59-62.md for step 62; main = origin/main = cf32591, an ancestor of dev.
```
