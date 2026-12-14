# Handoff — SR-1 · mathematician · 2026-12-13

**Ticket:** SR-1 · The RTP simulator, checked against Synth Run's real engine
**Agent:** mathematician
**Ready for:** Lead Review (the mathematician's half; the backend's parity test is its own call)

## What was done

- **Synth Run's first measured RTP: 639.288066 % exact (155,347 / 24,300).** A spin returns 6.39 times
  its stake on average. Measured, **not tuned** (P6): no file under `games/synth-run/math/` changed and
  the maths hash is still `d15b7f71…476f`. Whether to tune it is the owner's (question M1 below).
- **(A) exact**, from the maths files alone with its own scoring (no engine import): the line formula
  (A1) and the full enumeration of all 24,300,000 stop combinations (A2), equal as fractions. Hit
  frequency **45.3222 %** (4,079 / 9,000, exact), volatility **12.8769** (exact standard deviation of
  win ÷ total bet), largest win 365× the total bet.
- **(B) Monte Carlo through the real engine** (`evaluateSpin`, called as the slot service calls it),
  seeded: 1,000,000 spins first (Q14), then **10,000,000 spins in 47.9 s: 639.3489 %, SE 0.4070
  points, 99 % interval 638.3005 %–640.3973 %**, hit frequency 45.3199 % (45.2793 %–45.3604 %),
  volatility 12.8710. **PASS**: (A) lies inside, −0.15 standard errors.
- **Can-fail proof:** 9 × 3 from 2 to 3 in an in-memory copy shifts the exact RTP by the predicted
  +11.5741 points; against the real run it **FAILS** by +28.29 standard errors; the engine re-run on the
  copy with the same seed moves by +11.5789 and passes. The check's limit is measured too: a +0.1053
  point change is not caught (the 99 % half-width at 10,000,000 spins is ±1.0484 points).
- `scoreStops(maths, stops, totalBet?)` is exported for the backend's parity test (below).
- **Not done, deliberately:** no Viking Raid number (VR-2 is blocked on SR-1 Done); no reader of the
  service's JSON Lines (Q15 "a"): the record's shape is the backend's to define, and a reader written
  before it would be a guess; no root script (lead-owned: proposed below). Every run was local and
  in-process (Q14).

## Files changed

All new, all under `tools/sim/`, plus this note. Nothing outside the mathematician's paths changed.

| file | new / changed | explanation |
|---|---|---|
| `tools/sim/prng.ts` | new | **What:** the simulator's seeded generator, xoshiro128\*\* filled by SplitMix64 (the published seeding), with rejection-sampled `nextInt`. **Today:** draws every stop of path (B), so a run is reproducible from its seed. **Later:** Viking Raid's simulation. **Why here:** nothing a player meets rolls with it; the service's roller (sfc32, the backend's) stays the only production one, and Q15 ruled out copying it. |
| `tools/sim/maths.ts` | new | **What:** reads a game's six math files as DATA (readFileSync, not import: eslint forbids importing a game) into the shape both methods take, projected as the slot service projects them (one reelset, rows, paylines, paytable, the substituting symbol as wild); `withPay` makes an in-memory copy with one pay changed. **Today:** Synth Run, and the can-fail copy. **Later:** Viking Raid's folder. **Why here:** the service's `math.ts` is the backend's and not importable from tools. |
| `tools/sim/exact.ts` | new | **What:** path (A): the line formula (A1), the full enumeration (A2), and `independentScorer`, one spin scored the plain way. Imports nothing from `packages/math-engine`. **Today:** Synth Run's exact RTP, hit frequency, volatility and bands. **Later:** Viking Raid's base-game line wins (its scatter and free games are VR-2's work). **Why here:** an independent second reading of §8.2–§8.5 is the point; in the engine package it would stop being independent. |
| `tools/sim/montecarlo.ts` | new | **What:** path (B): `runMonteCarlo` (seeded spins scored by the real `evaluateSpin`) and `scoreStops` (the engine's per-line wins and total for given stops). Imports the engine's SOURCE by relative path (`packages/math-engine/src/index.ts`), as the engine's own tests and `tools/control-chars` do: no workspace entry, no build, no lead-owned change. **Today:** Synth Run's measurement; the backend's parity test calls `scoreStops`. **Later:** Viking Raid's Monte Carlo. |
| `tools/sim/stats.ts` | new | **What:** exact BigInt moments of a win histogram, the 99 % interval (mean ± 2.5758 × SE), the win bands, number formatting with full commas. **Why separate:** (A) and (B) report through the same code, so the two columns of the report cannot be computed two ways. |
| `tools/sim/index.ts` | new | **What:** the command line: prints (A1), (A2), (B), the PASS line, and with `--change SYMBOL:COUNT:VALUE` the can-fail proof. Writes no file; exit code 1 on FAIL (or when a requested can-fail proof is not shown). **Later:** `pnpm sim` once the lead adds it. |
| `tools/sim/tsconfig.json` | new | **What:** a typecheck-only config (`noEmit`), because `--experimental-strip-types` erases types without checking them. `pnpm exec tsc -p tools/sim/tsconfig.json` checks every tools/sim file and the engine source it imports. **Wart:** it borrows `@types/node` from `packages/math-engine/node_modules/@types` (tools/ has no node_modules and the root has no `@types/node`); the clean fix is proposed below. |
| `tools/sim/test/prng.test.ts` | new | xoshiro128\*\*'s first three outputs from state [1, 2, 3, 4] worked by hand in the comment; SplitMix64's published outputs for seed 0; same seed same stops, different seed different; a chi-square on 300,000 draws; bad seeds refused; a regression pin of the report seed's first spin [1, 24, 11, 29, 8] (labelled a pin, not a proof). |
| `tools/sim/test/exact.test.ts` | new | Toy machines worked by hand in the comments: a 3-symbol, 3-reel toy (RTP 104 / 36, hit frequency 14 / 36, exact variance); a 2-row, 2-line toy where the hit frequency is the JOINT one (1/2, not 3/8 + 3/8); runs of 3, 4 and 5 on a 5-reel toy (304 / 162); the fast enumeration equal to scoring every spin plainly on a 5-reel, 3-row, 4-line toy; a wild on reel 1 refused; `withPay` leaves the original alone. |
| `tools/sim/test/crosscheck.test.ts` | new | The engine and (A)'s own scorer equal on every line of 200,000 random Synth Run spins; `scoreStops` callable from outside; the Monte Carlo reproducible from its seed; on a toy, the engine's Monte Carlo lands inside 99 % of the exact RTP. |
| `tools/sim/reports/synth-run-rtp.md` | new | The report the commission asks for: method, N, seed, time, (A), (B) with its interval, hit frequency, volatility, win bands, the PASS line, the can-fail proof and its measured limit, and the commands to reproduce it. |
| `docs/handoffs/2026-12-13-mathematician-SR-1.md` | new | This note. |

## Checks (pasted)

- `pnpm math:validate` → `math-validate · games\synth-run\math · 34 rules checked, all pass.` (exit 0)
- `pnpm golden` (run after every simulation, including the can-fail runs):
  ```
  spin hash   recorded 1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984
              now      1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984   same
  maths hash  recorded d15b7f71e626d1d8a4e654c24d2b98efd87a4d765407d2d29f8507d3e03c476f
              now      d15b7f71e626d1d8a4e654c24d2b98efd87a4d765407d2d29f8507d3e03c476f   same
  ```
- the simulator's tests, `node --disable-warning=ExperimentalWarning --experimental-strip-types --test tools/sim/test/*.test.ts` → `# tests 18 · # pass 18 · # fail 0` (about 2.6 s)
- `pnpm exec tsc -p tools/sim/tsconfig.json` → exit 0, no output
- `pnpm lint` → exit 0 (chars, covers, ownership: "624 files, 6 owners … every file has exactly one owner", eslint)
- `pnpm test` → exit 0: contracts 7/7, math-engine 58/58, platform 11/11, client 35/35, synth-run service 8/8 (the simulator's tests are not in it yet: proposed below)
- the runs: `tools/sim/index.ts --spins 1000000` → PASS, exit 0; `--spins 10000000 --change 9:3:3` → PASS, can-fail shown, exit 0; `--spins 1000000 --change PIC1:5:51` → PASS, can-fail NOT shown (below resolution, as expected), exit 1.

## The gate

Not run as `pnpm gate mathematician`: several sessions' work is uncommitted (`docs/board/*`,
`docs/decisions.md`, the GDD, two other handoffs, a step doc, all from before this session), so the gate
would name their files. By the owner's ruling (step 78, PM-3) **the lead session's per-agent snapshot
check is the gate result.** This call's files, for that check: everything under `tools/sim/` (the eleven
files above) and `docs/handoffs/2026-12-13-mathematician-SR-1.md`, all mathematician-owned
(`tools/sim/**`, `docs/handoffs/????-??-??-mathematician-*.md`).

## Open questions for the owner

**M1. Synth Run returns 639.29 % of the stake. Tune it?** (P6 says measured, not tuned, unless you
decide otherwise after seeing the number.) Every winning spin pays at least 2× the stake, and a player's
balance grows by about 5.39 stakes a spin on average, so balances, the level curve (XP = total bet) and
the bet ladder's gates all sit on a game that only pays out.
- a. Leave it: a learning project with play money; the number is recorded and nothing changes.
- b. A new ticket, after this one, to tune Synth Run to a target you name (for example Viking Raid's
  93 %–94 %): the strips or the pays change, so the maths golden hash changes on purpose, and the
  platform's balances already won stay as they are.
- c. Change §8.5's convention (pays as a multiple of the bet per line, total ÷ 50): an architecture
  change; with today's numbers it would give 12.79 %, so it needs new pays anyway.
- **Recommendation: b**, as its own ticket and only on your word: beside Viking Raid at 93 %–94 %, a
  639 % Synth Run makes the second game look broken, and it makes every balance grow without limit.

**M2. Viking Raid's measurement at gate 2: Q14 says 10,000,000 spins for the final run, but at that N
the 99 % interval can be wider than the 93 %–94 % target.** The half-width is 2.5758 × SD / √N; at
10,000,000 spins it is ±1 point when the standard deviation is about 12 (Synth Run's is 12.88), and free
games raise it. A one-point-wide target cannot be shown by a ±1-point interval.
- a. The EXACT calculation is the RTP of record (as here: 639.288066 % is exact), extended to Viking
  Raid's scatter and free games (computable: the reels are independent and free games are a chain of
  independent spins), and the Monte Carlo is the independent check, as SR-1 does.
- b. More spins for Viking Raid's final run (100,000,000 locally: about 8 minutes at this speed; never
  production, never the Lambda).
- c. Both.
- **Recommendation: c**: the exact figure for the number, 100,000,000 local spins for the check, and
  the interval reported either way.

**M3. The "nothing has simulated a spin" notes in Synth Run's maths files** (`paytable.json`,
`reelStrips.json` provenance) are no longer true. Update them?
- a. Leave them (P6: the files are frozen; editing even a note may change the maths hash).
- b. Update the notes in a lead step, accepting a new maths hash.
- **Recommendation: a**: this report is the record; a hash change for a comment is not worth it.

## What the next agent needs

- **The backend (SR-1's parity test in `games/synth-run/service/`):**
  `import { scoreStops } from '<rel>/tools/sim/montecarlo.ts'` and
  `import { loadGameMaths } from '<rel>/tools/sim/maths.ts'`;
  `scoreStops(loadGameMaths(<math dir>), stops, totalBet)` returns
  `{ totalWin, lineWins (50 entries, line 1 first, coins, 0 for no win), events (the engine's) }`.
  For a check that is independent of the engine as well, `independentScorer(maths)(stops)` in
  `tools/sim/exact.ts` returns `{ total, lines }` in multiples of the total bet. Both run under
  `node --experimental-strip-types`; whether the service's `tsconfig.test.json` accepts a file outside
  its rootDir is the backend's to find out. When the backend fixes the JSON Lines record shape (Q15
  "a"), a `tools/sim` reader of it can follow in a later call of mine.
- **The mathematician at VR-2:** the paytable convention (each line pays a multiple of the WHOLE total
  bet, all 50 lines always played) is why Synth Run is at 639 %; Viking Raid's pays and strips must be
  scaled to it. (A1) and (A2) work for its base game as they are; its scatter and free games need new
  exact code (question M2).
- **The project manager:** copy M1–M3 into `docs/board/QUESTIONS.md`.

## Proposed decisions lines (for `docs/decisions.md`, the lead's)

- 2026-12-13 · SR-1 · **Synth Run's RTP is 639.288066 % (155,347 / 24,300), exact**; Monte Carlo
  639.3489 % ± 1.0484 (99 %, 10,000,000 spins, seed 20261213), PASS. Measured, not tuned (P6).
- 2026-12-13 · SR-1 · **The RTP of record is the exact one; the Monte Carlo is the independent check.**
  Reason: a measurement whose interval is a point wide cannot place a game inside a one-point band.
- 2026-12-13 · SR-1 · **(B) imports the engine's source (`packages/math-engine/src/index.ts`) by
  relative path**, not `dist/`. Reason: the precedent of the engine's own tests and
  `tools/control-chars`; no build, no workspace entry, no lead-owned change; the backend's parity test
  against the built service covers the build.
- 2026-12-13 · SR-1 · **The simulator's generator is xoshiro128\*\* seeded by SplitMix64, not a copy of
  the service's sfc32.** Reason: Q15 ruled out a copy; the RTP depends only on uniform independent
  stops, so a different published generator makes agreement more meaningful, not less.
- 2026-12-13 · SR-1 · **Defaults: 1,000,000 spins (Q14's first run), seed 20261213**; the final run is
  `--spins 10000000`.

## Proposed changes to lead-owned files

1. **Root `package.json`, scripts** (with `//` notes in the file's style):
   ```json
   "//sim": "SR-1: the RTP simulator (tools/sim). (A) exact from the maths files alone, (B) Monte Carlo through the real engine, and the PASS line. LOCAL AND IN-PROCESS ONLY (the owner, Q14). Default 1,000,000 spins, seed 20261213; `pnpm sim --spins 10000000 --change 9:3:3` is the final run with the can-fail proof. Takes a math folder: `pnpm sim games/other/math`.",
   "sim": "node --disable-warning=ExperimentalWarning --experimental-strip-types tools/sim/index.ts",
   "sim:test": "tsc -p tools/sim/tsconfig.json && node --disable-warning=ExperimentalWarning --experimental-strip-types --test tools/sim/test/*.test.ts",
   "test": "pnpm -r test && pnpm sim:test"
   ```
   Why: `pnpm -r test` only runs workspace packages, and tools/ is not one, so the simulator's 18 tests
   are otherwise run by nobody. (Whether pnpm 11.25 passes `--spins …` through to the script unchanged
   is for the lead to confirm when adding it; I could not add it to check.)
2. **Root `package.json`, devDependencies:** `"@types/node": "^22.10.2"` (the version the packages
   use), so `tools/sim/tsconfig.json` can drop its `typeRoots` line that borrows the engine package's
   copy. Replaces nothing; without it, the typecheck depends on another package's devDependency.
3. Nothing else: no workspace entry, no eslint exception, no change to `packages/`.

## What the owner runs, and what to try breaking

From the repository root:

1. `node --disable-warning=ExperimentalWarning --experimental-strip-types --test tools/sim/test/*.test.ts`
   → 18 pass.
2. `node --disable-warning=ExperimentalWarning --experimental-strip-types tools/sim/index.ts --spins 1000000`
   → (A) 639.288066 %, (B) 640.1982 %, 99 % interval 636.8767 %–643.5197 %, **PASS**, about 5 s.
3. `node --disable-warning=ExperimentalWarning --experimental-strip-types tools/sim/index.ts --spins 10000000 --change 9:3:3`
   → (B) 639.3489 %, interval 638.3005 %–640.3973 %, **PASS**; then the changed copy **FAILS** by
   +28.29 standard errors, and "Can-fail proof: shown". About 2 minutes.
4. `pnpm golden` → both hashes **same** (nothing above touches a file).

Try breaking:
- **Edit a pay for real** (in a scratch copy of the folder, never `games/synth-run/math`): copy the six
  files to a scratch folder, change `9`'s `"3": 2` to `3`, and run `… tools/sim/index.ts <that folder>`.
  (A) and (B) both move to about 650.86 % and still PASS: they read the same file. The check is between
  the maths and the engine, not between the maths and the old number.
- **Break the engine's reading** in your head first, then for real in a scratch branch: make
  `evaluateSpin` stop a run at the wild (`if (line[reel] !== symbol) break;`). Test 1's crosscheck fails
  on the first spin with a wild in a run, naming its stops, and step 3 FAILs by many standard errors.
- **Put a WILD on reel 1** of a scratch copy: (A) refuses with "is on reel 1", as the engine does.
- **Change the seed** (`--seed 7`): different figures, still PASS (about 99 seeds in 100).
- **Ask for a change too small to see** (`--change PIC1:5:51`): "NOT shown", exit 1 — the check's
  resolution, stated in the report.
