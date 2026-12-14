# Step 81 — SR-1: the RTP simulator, proved against Synth Run's real engine

**What this step did.**
- The mathematician built the RTP simulator (`tools/sim/`) and measured **Synth Run's first RTP**
  by two independent methods that agree.
- The backend proved that the live slot service scores exactly as the simulator does, for the same
  stops.
- The lead added three root script lines, re-ran the simulator with its own seed and N, and checked
  one line's expected pay by hand.
- The project manager moved SR-1 to Lead Review.

Synth Run's maths was **measured, not tuned** (P6): no file under `games/synth-run/math/` changed,
and both golden hashes are the same. **Nothing is committed.**

## THE RESULT

> **Synth Run's RTP is 639.288066 % (exactly 155,347 / 24,300).** On average a spin pays back
> **6.39 times its total bet**. Hit frequency **45.3222 %** (exactly 4,079 / 9,000); volatility
> (the standard deviation of win ÷ total bet) **12.8769**; the largest win is **365×** the total
> bet (2 of the 24,300,000 stop combinations).

**This is a fact about the live game, not a target.**
- **Why so high:** §8.5 makes each line pay a multiple of the WHOLE total bet, and all 50 lines
  always play. So the cheapest three of a kind, on any one line, already pays twice the stake.
- **`paytable.json` itself says so:** "MAGNITUDES ARE PLACEHOLDERS. Nothing has simulated a spin
  in this repository".
- **Whether to tune it is the owner's** (P6), and is QUESTIONS.md M1 (as copied).

## 1 · THE METHOD: two independent methods that must agree

| | what | code | result |
|---|---|---|---|
| **(A) exact** | from the maths files ALONE, with its own scoring code: **no import of the engine** (`exact.ts` imports only the maths files' types). (A1) the line formula: each line's symbol on reel r is distributed as reel r's strip, so a line's expected pay is a sum over runs, with WILD substituting on reels 2–5 (reel 1 has none); RTP = 50 × E[one line]. (A2) a full enumeration of all 30^5 = 24,300,000 stop combinations, which also gives the exact hit frequency and volatility | `tools/sim/exact.ts` | (A1) = (A2) = **155,347 / 24,300 = 639.288066 %**, the same fraction |
| **(B) Monte Carlo** | the REAL `evaluateSpin` (`packages/math-engine`, the same arguments the slot service passes), stops drawn by a seeded xoshiro128** PRNG | `tools/sim/montecarlo.ts`, `tools/sim/prng.ts` | see below |

**(B), the mathematician's runs (seed 20261213, local, in-process):**

| N | time | RTP | standard error | 99 % interval | hit frequency |
|---|---|---|---|---|---|
| 1,000,000 | 5.3 s | 640.1982 % | — | 636.8767 – 643.5197 % | — |
| 10,000,000 | 47.9 s | 639.3489 % | 0.4070 points | 638.3005 – 640.3973 % | 45.3199 % (99 %: 45.2793 – 45.3604 %) |

The volatility at 10,000,000 spins is 12.8710. The interval is mean ± 2.5758 × s/√N.

**PASS** on both: (A) lies inside (B)'s 99 % interval, −0.15 standard errors from (B)'s mean at
10,000,000 spins.

**It can fail (shown):** one pay was changed in an IN-MEMORY copy (9 × 3 from 2 to 3), never in
the file.
- The predicted shift is **+11.5741 points**.
- The changed (A′) against the real (B) **FAILS** by +28.29 standard errors.
- The engine on the changed copy, with the same seed, moves +11.5789 points and passes.
- **The check's resolution:** a change smaller than the interval is not seen. PIC1 × 5 from 50 to
  51 is +0.1053 points, inside the ±1.0484-point half-width at 10,000,000 spins. The report states
  this.

## 2 · THE PARITY: the live service scores like the simulator

`games/synth-run/service/test/parity.test.ts` (the backend's) is now part of the service's
`pnpm test`.
- **100,000 random stops** from seed 20261213, rolled by the service's own `rollOffsets` over
  `SeededRng`, are sent into the **built `spin()`** through §8.7's `forcedOffsets`, cycled through
  all 6 bet levels.
- Every answer is compared three ways: the total, **all 50 line wins** (zeros included) and every
  event's fields, against the simulator's (B) and against (A)'s independent scorer.
- **0 differences.** 45,226 spins won, giving 151,190 line wins.
- **Five hand-picked cases**, each at all 6 levels, each asserting the property it was picked for:
  - five of a kind with no wild (PIC1, line 2, 50×);
  - wilds on reels 2–5 completing PIC1 × 5;
  - no win;
  - 23 lines at once (365×, the largest win);
  - wraparound.
- **The production path:** 100,000 spins rolled by `spin()` itself, its stops scored by the
  simulator: 0 differences.
- **It can fail:** with 9 × 3 changed in an in-memory copy, 641 of 10,000 spins are flagged:
  exactly the ones that pay 9 × 3.

**How the stops get in:**
- The test sets `SLOT_DEBUG=1` in its own process before importing `dist/`, which opens the
  existing debug gate (an environment variable by design). `node --test` gives each test file its
  own process.
- No source change and no new seam.
- One config change in the backend's own folder: `tsconfig.test.json`'s `rootDir` widened to the
  repository root (typecheck only, `noEmit`), so the test can typecheck `tools/sim`. The build
  config is untouched, so nothing from `tools/` reaches `dist/`.

**A coupling to know about:** the service's tests now import four functions from `tools/sim`
(`loadGameMaths`, `scoreStops`, `independentScorer`, `withPay`). Renaming one breaks the service's
`pnpm test`. This is test-only: `dist/` never contains them.

## 3 · THE LEAD: THE ROOT SCRIPTS (lead-owned), applied because the step needs them

The mathematician proposed them, and the lead applied three lines to the root `package.json`
(CRLF kept), each with a `//` note:

| script | what | why the step needs it |
|---|---|---|
| `sim` | `node … tools/sim/index.ts` (it passes `--spins`, `--seed`, `--change` and a math folder through: measured, `pnpm sim --spins 3000000 --seed 424242` ran with both) | the owner's try-to-break list runs `pnpm sim` |
| `sim:test` | `tsc -p tools/sim/tsconfig.json && node --test tools/sim/test/*.test.ts` | `tools/` is not a workspace package, so `pnpm -r test` never reaches the simulator's 18 tests |
| `test` | `pnpm -r test && pnpm sim:test` (was `pnpm -r test`) | so the standing `pnpm test` runs them |

**Not applied:** the root devDependency `@types/node`. It would change the lockfile and needs an
install, and the simulator typechecks without it today (its tsconfig borrows the engine package's
copy). That is QUESTIONS.md **Q24**.

## 4 · THE LEAD'S INDEPENDENT CHECK — not trusting the agents' numbers

1. **One line's expected pay, by hand, with the lead's own throwaway script outside the repository**
   (no import of the engine or of `tools/sim`):
   - the rule (§8.3): reel 1 has no WILD, so its symbol S decides the run; reels 2–5 continue it
     while showing S or WILD; a count of 3 or more pays `paytable[S][count]`;
   - each row of each reel is distributed as that reel's strip, so for one line
     E[multiplier] = Σ_S P₁(S) · [c₃·pay₃ + c₄·pay₄ + c₅·pay₅], where c_k is the product of the
     continue-probabilities (P_r(S) + P_r(WILD)) and the stop-probability (one minus it) on the
     next reel;
   - result: **E[one line] = 0.1278576132**, so × 50 lines = **6.3928806584 = 639.28806584 %**;
   - the simulator's (A): 155,347 / 24,300 = 6.392880658436 — **the same to every digit printed**.
     The lead computed this before seeing the mathematician's number.
2. **The simulator again, with a DIFFERENT seed and N:** `pnpm sim --spins 3000000 --seed 424242`
   gave (B) **638.2105 %**, SE 0.7415 %, 99 % interval [636.3006 %, 640.1203 %], hit frequency
   45.3159 %, volatility 12.8425, in 15.6 s. **PASS**, +1.45 standard errors.
3. **The check can fail, re-shown by the lead:** `--change 9:3:3` at 1,000,000 spins, seed 424242:
   the changed (A′) = 650.8621 % against the real (B) **FAILS** by +10.54 standard errors. The engine
   on the changed copy moved +11.6255 points (predicted +11.5741), and passes. The process exits 1
   whenever (A) is outside (B) on the real maths (`tools/sim/index.ts`, `process.exitCode`).
4. **Reproducible:** `pnpm sim --spins 50000 --seed 99`, twice, gave the same 644.0460 %, the same
   SE 5.7688 %.
5. **Nothing moved that must not:**
   - `git status -- games/synth-run/math`: nothing;
   - golden spin `1f1cf5f8…b984` and maths `d15b7f71…476f`: **same**;
   - `git status -- games/synth-run/service/src`: nothing;
   - the service's tests 18/18 (5 definition, 3 golden, 10 parity);
   - outside the agents' folders, only the lead's files changed (`package.json`, `docs/decisions.md`,
     the step records), plus the lead's one line on SR-1 recording the project manager's gate
     result (the owner's "record it on the ticket").

## 5 · THE AGENT CALLS — each with its snapshot check (its gate result) and usage

| # | agent | the call | snapshot check = gate result | usage |
|---|---|---|---|---|
| 1 | mathematician | SR-1 with the owner's GOAL and deliverables verbatim, plus a context note: the rules (local only; Q14: 10,000,000 spins for this step), keep (B)'s scoring callable for the backend, and `node` allowed on its own files | **PASS**, 12 files, all its own: `tools/sim/{exact,index,maths,montecarlo,prng,stats}.ts`, `tools/sim/tsconfig.json`, `tools/sim/test/{crosscheck,exact,prng}.test.ts`, `tools/sim/reports/synth-run-rtp.md`, its note | **184,422 tokens · 71 tool calls · 990 s**: Read 20, Grep 7, Glob 8, Write 12, Edit 8, Bash 16 (`node` on its own files, `pnpm` checks, read-only pipes; nothing written by the shell) |
| 3 | backend | "SR-1, your part: prove that, for the SAME reel stops, …" verbatim, plus a context note (where the simulator's functions are, the existing seams, local only) | **PASS**, 3 files, all its own: `games/synth-run/service/test/parity.test.ts`, `games/synth-run/service/tsconfig.test.json`, its note | **133,828 tokens · 54 tool calls · 473 s**: Read 26, Grep 9, Glob 3, Write 2, Edit 4, Bash 10 (`pnpm` and git reads) |
| 4 | project-manager | "Move SR-1 to Lead Review with a plain-words summary … Then your handoff note." verbatim, plus the two gate results | **PASS**, 3 files, all its own: `docs/board/BOARD.md`, `docs/board/QUESTIONS.md`, its note | **73,169 tokens · 17 tool calls · 111 s**: Read 8, Edit 5, Write 1, Glob 1, Bash 2 (`pnpm gate`, and one `tail` of `docs/decisions.md`, a read that breaks P-4's "read with Read") |

**The calls' Bash, against the role files:** both new agents ran `node --experimental-strip-types`
on their own files. The lead's context note allowed it, but their role files say "only `pnpm`".
That is QUESTIONS.md **Q25**.

**SR-1 is in Lead Review** with the project manager's plain-words summary. It went straight from
Ready, never In Progress, and the ticket says so. **Sign-off is the owner's word.**

## 6 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` | pass — chars 377 text / 252 binary; ownership **629 files**, 6 owners, 60 patterns |
| `pnpm test` | pass — contracts 7, math-engine 58, platform 11, client 35, Synth Run service **18** (was 8: +10 parity), simulator **18** (new, via `sim:test`) = **147**, 0 failed |
| `pnpm math:validate` | pass (34 rules) |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no secret | 0 · 0 |
| no maths file, no service source changed | 0 · 0 |
| `pnpm sim` (default: 1,000,000 spins, seed 20261213) | PASS — (A) 639.2881 %, (B) 640.1982 %, 99 % [636.8767 %, 643.5197 %], −0.71 standard errors |

## WHAT CHANGED

### New files (written by the agents; explained by them in their notes, summarised here)

| file | by | what it is |
|---|---|---|
| `tools/sim/maths.ts` | mathematician | reads a game's math folder into one object; `withPay` makes an in-memory copy with one pay changed (the can-fail proof) |
| `tools/sim/exact.ts` | mathematician | **method (A)**: the line formula and the full enumeration, with its own scorer; no engine import |
| `tools/sim/montecarlo.ts` | mathematician | **method (B)**: seeded stops through the real `evaluateSpin`; `scoreStops` for the parity test |
| `tools/sim/prng.ts` | mathematician | a seeded xoshiro128** PRNG, reproducible across runs |
| `tools/sim/stats.ts` | mathematician | the running mean and variance, the standard error, the 99 % and Wilson intervals |
| `tools/sim/index.ts` | mathematician | the command (`pnpm sim`): runs (A), (B), the PASS line and the can-fail proof, and prints the report |
| `tools/sim/tsconfig.json` | mathematician | the simulator's typecheck (no emit) |
| `tools/sim/test/exact.test.ts` | mathematician | (A) on tiny hand-checkable machines (a 3-symbol, 3-reel toy) |
| `tools/sim/test/prng.test.ts` | mathematician | the PRNG is reproducible from a seed |
| `tools/sim/test/crosscheck.test.ts` | mathematician | (A)'s scorer and the engine agree spin by spin |
| `tools/sim/reports/synth-run-rtp.md` | mathematician | **the report**: method, N, seed, time, (A), (B), intervals, hit frequency, volatility, win bands, PASS, can-fail |
| `games/synth-run/service/test/parity.test.ts` | backend | **the parity test**: the service's `spin()` against the simulator, the same stops, 0 differences |
| `docs/handoffs/2026-12-13-mathematician-SR-1.md`, `…-backend-SR-1.md`, `…-project-manager-SR-1.md` | each agent | their notes |
| `docs/steps/81-sr-1-rtp-simulator.md` | lead | this record |

### Changed files

| file | by | what changed, and why |
|---|---|---|
| `package.json` | lead | `sim`, `sim:test`, and `test` running `sim:test` (§3). *Otherwise:* the simulator's tests would run nowhere |
| `games/synth-run/service/tsconfig.test.json` | backend | `rootDir` widened to the repository root (typecheck only), so the parity test can typecheck `tools/sim` |
| `docs/board/BOARD.md` | project-manager, then the lead | SR-1 → Lead Review with its summary; VR-2's blockers updated (project manager); the project manager's own gate result on SR-1 (lead) |
| `docs/board/QUESTIONS.md` | project-manager, then the lead | Q19–Q23 (project manager); Q24, Q25 (lead) |
| `docs/decisions.md` | lead | the step-81 lines |

## WHAT TO RUN — AND TRY TO BREAK

1. **Reproducible:** run it twice; both runs print the same numbers:
   ```powershell
   pnpm sim --spins 100000 --seed 7
   ```
2. **Change one pay in a COPY, never the file:**
   ```powershell
   New-Item -ItemType Directory "$env:TEMP\sr-copy" -Force; Copy-Item games\synth-run\math\*.json "$env:TEMP\sr-copy"
   ```
   In `$env:TEMP\sr-copy\paytable.json` change `"9": { "3": 2` to `3`, then:
   ```powershell
   pnpm sim "$env:TEMP\sr-copy" --spins 1000000
   ```
   Both (A) and (B) move to about **650.86 %** and still PASS: they read the same file. The in-memory
   proof is `pnpm sim --spins 1000000 --change 9:3:3`: the changed copy FAILS against the real
   engine.
3. **Read the report:** `tools/sim/reports/synth-run-rtp.md`.
4. **Break the engine on purpose** (on a scratch branch, never `dev`): in
   `packages/math-engine/src/index.ts` make a run stop at a WILD. `pnpm test` fails in the
   simulator's crosscheck and in the service's parity test, naming the stops.
5. `pnpm golden`: both hashes **same**.
