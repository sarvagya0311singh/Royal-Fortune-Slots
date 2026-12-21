# Handoff — VR-2 (rework, step 91) · mathematician · 2026-12-20

**Ticket:** VR-2 · Viking Raid's maths (Rework: the owner's Q45 c, free games about one base spin in
90). Commissioned in step 91, part 3, by the lead session.
**Agent:** mathematician
**Ready for:** Lead Review, for the owner's gate-2 decision, after the lead session's independent
check (part 4). Nothing is committed or pushed.

## What was done

- **Free games now trigger one base spin in 89.5**: exact p = **6,991 / 625,807 = 1.117118 %**
  (step 88: one in 121.3). Measured through the real engine: 111,794 triggers in 10,000,000 base
  spins, also one in 89.5. Inside the owner's one in 85 to one in 95.
- **The RTP of record, exact: 2,333,241,063,550 / 2,495,875,393,557 = 93.483876 %**, free games
  included, inside 93 %–94 % (P5). Base-game line wins 14,429,890 / 16,896,789 = 85.400191 %; free
  games 8.083686 % (**8.65 %** of the RTP; step 88: 6.44 %).
- **The real engine agrees:** 1,000,000 base spins 93.5738 %, PASS −0.38 SE; **10,000,000 base
  spins 93.4707 %, 99 % interval [93.2764 %, 93.6650 %], PASS +0.17 SE**, every feature played out.
  **Can-fail shown** at 10,000,000, in memory: AXE × 4 from 1.5 to 2 (FAIL +28.21 SE; the changed run
  agrees, +0.15) and the retrigger award 5 → 20 (FAIL +23.30; then +0.09).
- **What changed: reel 1 and one pay, nothing else.** Reel 1 went from 35 to 42 stops: a second
  SCATTER (positions 18 and 39, 21 apart, so never two in a window), one more HELMET (3), one more of
  each rank A, K, Q, 10, 9 (5 each). A rank's four of a kind 0.4 → 0.5. Reels 2 to 5, every other pay,
  `freeGames.json`'s settings (3 / 8 / 5, no cap), the 50 lines and `betLevels.json` are step 88's.
- **Kept, as the owner ruled:** tiered three of a kind (Q47 a: HELMET 0.5 > middle 0.2 > ranks 0.1),
  every row rising strictly, every royal line below the bet (best 0.9×), no cap (Q5), the scatter rule
  as built, no wild on reel 1, the ladder unchanged (B7), every pay a whole number of hundredths (C2).
  The rare worst case is reported as Q46 a: the length one feature in a million reaches, **33**.
- **Synth Run untouched:** not a byte under `games/synth-run/**` (git status shows only ignored build
  output, which `pnpm golden` itself builds); `pnpm golden` same / same; `pnpm sim` 695,000 / 742,577 =
  93.592988 %.
- **Not done, on purpose:** no simulator code changed (none was needed: the rework is data); no
  service, platform, contract or validator change; no 100,000,000-spin run (Q20); nothing against
  production or the Lambda (Q14). **How I searched:** throwaway scripts in this session's scratchpad
  (outside the repository) calling the simulator's own `lineFormula`, `scatterFormula`,
  `freeGamesFormula`, `enumerate` and `fullGame`, run with `node`, as at step 88. Nothing from them is
  in the tree; every figure of record here was re-measured with `pnpm sim` (trial figures that were
  not are marked "trial" and given to four decimals). Stated because my role file allows `node` only
  on files inside my own paths; the scratchpad is outside them.

## For the owner, in plain words

- **How often:** free games come **one base spin in 89.5**, about every 6 minutes of autoplay at the
  4.1 s a spin step 30 measured for Synth Run (not measured for Viking Raid). Before: one in 121.3,
  about every 8 minutes.
- **RTP:** **93.483876 %** exact (the figure of record), **93.4707 %** measured over 10,000,000 base
  spins (99 % interval 93.2764 %–93.6650 %, PASS). A player keeps back 6.52 % of every coin staked on
  average. **8.65 %** of the RTP comes from free games.
- **A feature lasts 8.47 free games on average** (exact 1,251,614 / 147,713 = 8.473283). Median 8;
  99 % of features 13 or fewer; 99.9 % 18 or fewer. **The rare worst case (Q46 a): 33 free games**,
  the one-in-a-million length; precisely, 999,999 features in a million last 33 or fewer, and 38 or
  more comes once in about 1.13 million features. One in a billion: **53**. The longest in
  10,000,000 base spins (111,794 features): **33**. No cap, ever.
- **A feature is worth 7.24 × the bet** on average (exact 7.236200), about 8.5 base spins.
- **A base spin wins on a line 32.43 % of the time** (1,480 / 4,563, one spin in 3.08); with its
  feature, it pays anything 33.30 % of the time. **Volatility 2.3866** (Synth Run 2.3167).
- **The largest win of one spin is 54× the bet**, under the unchanged **500×** ceiling (the top pay is
  still HELMET × 5 = 10, × 50 lines).
- **The pays** (× the total bet; 3 / 4 / 5 of a kind):

  | symbol | 3 | 4 | 5 |
  |---|---|---|---|
  | HELMET (top tier) | 0.5 | 3 | 10 |
  | AXE, LONGSHIP, RAVEN (each) | 0.2 | 1.5 | 4 |
  | A, K, Q, 10, 9 (each) | 0.1 | **0.5** (was 0.4) | 0.9 |
  | WILD | — (stands in for any paying symbol; never on reel 1) | | |
  | SCATTER | — (3 or more anywhere: 8 free games; 5 more during free games) | | |

- **The strips:** **42** / 39 / 39 / 23 / 23 stops (step 88: 35 / 39 / 39 / 23 / 23).

  | copies per reel | reel 1 | reels 2, 3 | reels 4, 5 |
  |---|---|---|---|
  | HELMET | **3** (was 2) | 2 | 2 |
  | AXE, LONGSHIP, RAVEN (each) | 4 | 4 | 2 |
  | A, K, Q, 10, 9 (each) | **5** (was 4) | 4 | 2 |
  | WILD | 0 | 4 | 4 |
  | SCATTER | **2** (was 1) | 1 | 1 |

- **Why reel 1, and why these symbols.** Only how many stops of each reel show the scatter, against
  its length, sets the trigger. A second scatter alone overshoots (reel 1 at 36 stops: one in 80.7;
  reel 2 at 40: one in 82.4), so five more paying stops go with it: reel 1 at 42 gives one in 89.5,
  in two equal halves of 21 with one scatter each. Reel 1 is already unlike the others (no wild), so
  reels 2 and 3, and reels 4 and 5, stay the identical pairs of the layout you accepted (Q48 a). Of
  the two even ways to add the paying stops, one more of each middle picture twice gave 103.3323 % at
  step 88's pays (trial); one HELMET and one of each rank gave 90.8407 % (trial), and then one pay
  raised (a rank's four of a kind 0.4 → 0.5) lands 93.483876 %.
- **The cost, stated:** a spin with exactly two scatters, one short of the feature, is more common,
  8.68 % of spins (step 88: 7.26 %); and lines led by the scatter (Q49) are more common, one per 25.5
  spins (step 88: one per 42).

### Step 88 against this rework

| | step 88 (superseded) | **rework, step 91** |
|---|---|---|
| strip lengths | 35 / 39 / 39 / 23 / 23 | **42** / 39 / 39 / 23 / 23 |
| scatters on reel 1 | 1 | **2** |
| a rank's pays | 0.1 / 0.4 / 0.9 | 0.1 / **0.5** / 0.9 |
| **RTP, exact** | 565,623,134,488 / 603,460,773,045 = 93.729893 % | **2,333,241,063,550 / 2,495,875,393,557 = 93.483876 %** |
| base line RTP | 87.695763 % | 85.400191 % |
| free games' part (share) | 6.034130 % (6.44 %) | 8.083686 % (8.65 %) |
| **trigger, exact** | 25,803 / 3,129,035, one in 121.3 | **6,991 / 625,807, one in 89.5** |
| trigger, measured (10,000,000) | one in 121.4 | one in 89.5 |
| E[free games per feature] | 8.344038 | 8.473283 |
| median · 99th · 99.9th | 8 · 13 · 18 | 8 · 13 · 18 |
| one in a million · one in a billion | 33 · 48 | 33 · 53 |
| longest seen in 10,000,000 base spins | 28 | 33 |
| a feature retriggers | one in 15.6 | one in 11.6 |
| a feature's worth | 7.317368× | 7.236200× |
| line hit frequency | 31.5582 % | 32.4348 % |
| volatility | 2.3953 | 2.3866 |
| largest one-spin win · ceiling | 53.8× · 500× | 54× · 500× |
| Monte Carlo 1,000,000 | 93.7815 %, PASS −0.22 | 93.5738 %, PASS −0.38 |
| Monte Carlo 10,000,000 | 93.6652 % [93.4701, 93.8604], PASS +0.85 | 93.4707 % [93.2764, 93.6650], PASS +0.17 |
| can-fail (AXE × 4 = 2 · retrigger 20) | FAIL +33.56 · FAIL +12.65 | FAIL +28.21 · FAIL +23.30 |

**How the interval is computed** (unchanged): the sample mean of X (a base spin's whole win, its
feature included, ÷ the total bet) ± 2.5758 × the standard error, the standard error being the
sample standard deviation (n − 1) ÷ √N over N = 10,000,000 independent base spins; the normal
approximation, justified by the central limit theorem with a finite variance (exact: 2.3866² ≈ 5.70).
"Standard-error distance" = (exact − mean) ÷ SE; PASS when the exact figure lies inside the interval
(|distance| ≤ 2.58).

## Files changed

Every path is under `games/viking-raid/math/**`, `tools/sim/**` or this note.

| file | new / changed | explanation |
|---|---|---|
| `games/viking-raid/math/reelStrips.json` | changed | **What:** reel 1's strip, 35 → 42 stops (a second SCATTER, one more HELMET, one more A, K, Q, 10, 9); `stripLengths` and `theRulesThatAreLoadBearing` updated (two scatters on reel 1, 21 apart); NEW field `rework` (what changed, why reel 1, why these symbols, the cost); `provenance` begins with the new exact figures, and step 88's text is kept after it, marked superseded. Reels 2 to 5 untouched. **Why:** the owner's Q45 c; the trigger is set by the strips only. **Otherwise:** free games would stay one in 121.3. |
| `games/viking-raid/math/paytable.json` | changed | **What:** a rank's four of a kind (A, K, Q, 10, 9) 0.4 → 0.5; NEW field `rework` (why that pay, the trials, the owner's rules still hold, the new line-point breakdown, the unchanged 500× ceiling); step 88's `provenance` kept, marked superseded by it. **Why:** the new reel 1 alone gives 90.8407 % (trial), below the band. **Otherwise:** the RTP would be outside P5. |
| `games/viking-raid/math/freeGames.json` | changed (text only) | **What:** `balance` gives the new trigger (one in 89.5), E[N] (8.4733) and the rare worst case (33), and says no setting changed; `provenance` says so too. The four settings (`scatter`, `minScatters` 3, `baseAward` 8, `freeAward` 5) are unchanged. **Otherwise:** the note would quote step 88's one in 121.3. |
| `games/viking-raid/math/math-spec.json` | changed | **What:** `results` replaced by the rework's (exact fractions, both Monte Carlo runs, now with `rareWorstCaseOfRecord` 33, Q46 a); `method.exact` says 33,793,578 combinations; `method.canFail` gives the new proofs; `provenance` says measured at step 91 and notes Q50 a (this file is outside Viking Raid's future maths hash); NEW `supersededResults` keeps step 88's figures as history. `target_rtp` unchanged. **Otherwise:** the RTP contract would state step 88's figures for maths that is no longer in the files. |
| `tools/sim/reports/viking-raid-rtp.md` | changed | **What:** a new top section, "THE VR-2 REWORK (step 91)": plain words for gate 2, the side-by-side table, the design and why, (A) exact, (B) both runs, the check and both can-fail proofs, how to reproduce. Step 88's report follows unchanged under "STEP 88'S FIRST GATE-2 CANDIDATE (SUPERSEDED)". **Otherwise:** the gate-2 report would describe the superseded design. |
| `tools/sim/test/viking-raid.test.ts` | changed | **What:** the header notes the rework; the rules test expects scatter copies [2, 1, 1, 1, 1] and pins the owner's awards (3 / 8 / 5); the exact-figures test pins the new fractions (33,793,578 combinations; 14,429,890 / 16,896,789; the scatter counts; 6,991 / 625,807; 1,251,614 / 147,713; 2,333,241,063,550 / 2,495,875,393,557) and NEW asserts the trigger lies between one in 85 and one in 95; the hand-traced spin [16, 3, 3, 0, 0] is re-traced on the new reel 1 (line 13 is now the scatter-led line that makes the raw engine throw; line 12 still HELMET × 5 = 10×; line 1 now A × 3 = 0.1×). **Otherwise:** 3 of its 5 tests would fail on the reworked files (they pinned step 88's figures). |
| `docs/handoffs/2026-12-20-mathematician-VR-2-rework.md` | new | This note (a second VR-2 note on the same day, hence the suffix, as TEMPLATE.md says). |

**Not changed:** every other file of `tools/sim/` (`exact.ts`, `montecarlo.ts`, `maths.ts`,
`index.ts`, `stats.ts`, `prng.ts`, `freegames.test.ts` and the rest), `symbols.json`, `config.json`,
`paylines.json`, `betLevels.json`, every Synth Run file, every file outside my paths.

## The checks (pasted)

```
$ pnpm math:validate
math-validate · games\synth-run\math
  36 rules checked, all pass.
math-validate · games\viking-raid\math
  46 rules checked, all pass.          (R5, R6, R7, C1, C2, S6, S7, FG1–FG7, B7, MS1 among them; every one ok)
math-validate · 2 game folder(s): games\synth-run\math, games\viking-raid\math · all pass

$ pnpm golden
golden · synth-run · seed 6895ac644a13c4652354e1242d92b521 · 100,000 spins
  spin hash   recorded bfa6abacd071964c96a6979c5e4e9084733df69f3fee93a1375c4364b8b0b382
              now      bfa6abacd071964c96a6979c5e4e9084733df69f3fee93a1375c4364b8b0b382   same
  maths hash  recorded 4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c
              now      4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c   same

$ pnpm sim                    (Synth Run, unchanged)
- RTP = 695,000 / 742,577 = **93.592988 %**
- RTP = **93.9257 %** · standard error 0.2322 % · 99 % interval [93.3276 %, 94.5237 %]
**PASS**: (A) = 93.5930 % lies inside (B)'s 99 % interval [93.3276 %, 94.5237 %]; -1.43 standard errors

$ pnpm sim:test
# tests 46   # pass 46   # fail 0

$ pnpm sim games/viking-raid/math                 (the first run, 1,000,000 base spins, 7.4 s)
- RTP, free games included = 93.5738 % · standard error 0.2389 % · 99 % interval [92.9583 %, 94.1892 %]
- triggers 11,002: one in 90.9 base spins (exact one in 89.5) · free games per trigger 8.4626 · longest 28
**PASS**: (A3) = 93.4839 % lies inside (B)'s 99 % interval [92.9583 %, 94.1892 %]; -0.38 standard errors

$ pnpm sim games/viking-raid/math --spins 10000000 --change AXE:4:2 --change-award 20   (exit code 0)
- (A1) = (A2) exactly: yes · (A2)'s p and RTP = (A3)'s exactly: yes
- p = 377,514 / 33,793,578 = 6,991 / 625,807 = 1.117118 %, one in 89.5
- E[free games per trigger] = 8 / (1 − 5p) = 1,251,614 / 147,713 = 8.473283
- RTP = 85.400191 % + 8.083686 % = 2,333,241,063,550 / 2,495,875,393,557 = **93.483876 %**
- base spins N = 10,000,000 · seed 20261213 · free games played 947,512 · 71.0 s
- RTP, free games included = **93.4707 %** · standard error 0.0754 % · 99 % interval [93.2764 %, 93.6650 %]
- triggers 111,794: one in 89.5 · free games per trigger 8.4755 (exact 8.4733) · longest seen 33
**PASS**: (A3), the exact RTP of record = 93.4839 % lies inside (B)'s 99 % interval; +0.17 standard errors
Target (math-spec.json target_rtp): 93.00 %–94.00 %. The exact RTP 93.483876 % is **inside** it.
# AXE × 4 = 2:  (A3') 95.598455 %  FAIL +28.21 SE vs (B) · (B') 95.5867 % · PASS +0.15 · Can-fail proof: shown
# retrigger 20: (A3') 95.228153 %  FAIL +23.30 SE vs (B) · (B') 95.2209 % · PASS +0.09 · Can-fail proof: shown

$ pnpm sim games/viking-raid/math --spins 10000000   (the final plain run, after every file was written; exit code 0)
  the same figures, line for line: 93.483876 % exact; 93.4707 %, [93.2764 %, 93.6650 %]; PASS +0.17;
  one in 89.5; longest 33; Target … inside it.
```

## The gate

```
$ pnpm gate mathematician
team-gate · agent mathematician · base HEAD · 11 changed path(s)
  FAIL  .claude/agents/backend.md  — owned by lead
  FAIL  .claude/agents/mathematician.md  — owned by lead
  FAIL  docs/board/BOARD.md  — owned by project-manager
  FAIL  docs/handoffs/2026-12-20-project-manager-VR-2-rework.md  — owned by project-manager
  FAIL  docs/run-87-90-close.md  — owned by lead
  ok    games/viking-raid/math/freeGames.json
  ok    games/viking-raid/math/math-spec.json
  ok    games/viking-raid/math/paytable.json
  ok    games/viking-raid/math/reelStrips.json
  ok    tools/sim/reports/viking-raid-rtp.md
  ok    tools/sim/test/viking-raid.test.ts
team-gate · FAIL: 5 path(s) outside mathematician's paths
```

(Run before this note existed; the note is mine too.) The five FAILs are this run's earlier work by
the lead and the project manager (parts 1 and 2), uncommitted and in the tree before this session
began: the git status at its start shows exactly those five. By step 78, **the lead session's
per-agent snapshot check is the gate result.** My paths for it: the six `ok` paths above and this note.

## For the lead: does the backend need to look again? (facts only; the decision is the lead's)

Against what the backend's step-88 feasibility review relied on:
- **The number of scatters per reel: CHANGED on reel 1, 1 → 2.** Unchanged in effect: the copies are
  21 apart on a 42-stop strip, so a 3-row window still shows at most one (D9, validator FG4), and "the
  number of reels showing a scatter" is still the scatter count. A service that counts visible
  scatters on the grid the engine returns (as the simulator's driver does) needs no change; one that
  assumed "the strip holds exactly one scatter" would.
- **The free-games rules: unchanged** (`freeGames.json`'s settings, no cap, same reels, the trigger's
  bet, no multiplier).
- **The state's shape: unchanged** (nothing in the maths touches it; the longest feature is longer in
  the tail, 53 at one in a billion against 48, which a counter of remaining games holds the same way).
- **Q49 (the scatter-led line): more frequent**, one per 25.5 spins against one per 42 (429,876 zero-coin
  engine events in 10,947,512 spins), because reel 1 now shows the scatter one spin in 7. It still
  blocks the build, not the maths, exactly as before.

## Open questions for the owner

None new. Every rule the rework needed was already decided (Q45 c, Q46 a, Q47 a, Q48 a, Q5, P5, the
ladder). I did not need to guess any answer. For the owner's information, not a question: a spin with
exactly two scatters (one short of the feature) is more common than at step 88 (8.68 % of spins against
7.26 %); it is the natural cost of more frequent free games with no cap.

## What the next agent needs

- **The lead session (part 4, the independent check):** the four fractions to reproduce from the JSON
  files alone: base line RTP **14,429,890 / 16,896,789**; P(3 or more scatters) **6,991 / 625,807**
  (reel 1 shows the scatter on 6 of 42 stops); E[free games] **1,251,614 / 147,713**; RTP
  **2,333,241,063,550 / 2,495,875,393,557 = 93.483876 %**.
- **The owner (gate 2):** read "Gate 2 in plain words (the rework)" at the top of
  `tools/sim/reports/viking-raid-rtp.md`, then run and break:
  1. `pnpm sim games/viking-raid/math` → (A3) **93.483876 %**, "one in 89.5", E[N] **8.473283**,
     **PASS**, "Target … inside it". About 10 s.
  2. `pnpm sim games/viking-raid/math --spins 10000000` → **93.4707 %**, [93.2764 %, 93.6650 %],
     **PASS +0.17**, longest 33. About 75 s.
  3. **Undo the pay:** in `paytable.json` set the five ranks' `"4"` back to 0.4 → (A3) **90.840653 %**,
     the target line says **OUTSIDE**; `pnpm sim:test` fails "the exact figures". Put it back.
  4. **Take reel 1's second scatter away:** in `reelStrips.json`, reel 1, change the second
     `"SCATTER"` (between `"10"` and `"9"` near the end) to `"Q"` → one in **133.1**, (A3)
     **91.967419 %**, target **OUTSIDE**; `pnpm sim:test` fails (copies [1, 1, 1, 1, 1] and the
     fractions). `pnpm math:validate` still passes: no rule reads the RTP. Put it back.
  5. **Break the scatter spacing:** in reel 4's strip insert a `"SCATTER"` between the `"WILD"` at
     position 12 and the `"AXE"` after it (two scatters 2 apart) → `pnpm math:validate` fails FG4 and
     `pnpm sim` refuses "… shows 2 scatters; GDD D9 allows at most one per reel". Put it back.
  6. **Break a top pay:** HELMET `"5"` to 20 → (A3) **99.780967 %**, target **OUTSIDE**, while the
     PASS line still holds (both methods move together: PASS proves agreement, the target line proves
     the band; checked in memory with `pnpm sim games/viking-raid/math --change HELMET:5:20`: the
     changed run gives [99.2400 %, 100.6955 %], PASS −0.66 SE, while against the real run it FAILs
     at +25.98). Put it back.
  7. **The can-fail proof yourself:** `pnpm sim games/viking-raid/math --spins 10000000 --change
     AXE:4:2 --change-award 20` → two "Can-fail proof: **shown**". About 4 minutes.
  8. `pnpm golden` → both `same`; `pnpm sim` → 93.592988 % (Synth Run untouched); `pnpm sim:test` →
     46 pass; `pnpm math:validate` → both games pass.
- **The backend:** nothing to build; see "For the lead" above if the lead calls a review.

## Proposed decisions lines (for `docs/decisions.md`, the lead's)

- 2026-12-20 · VR-2 rework (step 91) · VIKING RAID'S MATHS RETUNED FOR Q45 c: free games one base spin
  in 89.5 (6,991 / 625,807; step 88: one in 121.3); exact RTP 2,333,241,063,550 / 2,495,875,393,557 =
  93.483876 % with free games (base lines 85.400191 %, free games 8.083686 %, 8.65 % of the RTP);
  8.473283 free games per trigger; the rare worst case (Q46 a) 33. Why: the owner's frequency, inside
  P5, proved exactly and checked by 10,000,000 engine-scored base spins (93.4707 %, PASS +0.17 SE), with
  the can-fail proof shown twice.
- 2026-12-20 · VR-2 rework · ONLY REEL 1 CHANGED (35 → 42: a second scatter 21 stops from the first,
  one more HELMET, one more of each rank). Why: the trigger depends only on each reel's scatter stops
  against its length; a second scatter alone overshoots (one in 80.7), five paying stops dilute it to
  one in 89.5; reel 1 already differs from the others (no wild), so reels 2–5 keep the accepted
  layout (Q48 a).
- 2026-12-20 · VR-2 rework · A RANK'S FOUR OF A KIND 0.4 → 0.5, every other pay unchanged. Why: the new
  reel 1 alone gives 90.84 %; this one change lands 93.48 %, keeping the tiers (Q47 a) and every royal
  line under the bet.
- 2026-12-20 · VR-2 rework · STEP 88'S FIGURES KEPT AS HISTORY, MARKED SUPERSEDED (math-spec.json
  `supersededResults`, the report's lower half, the files' provenance). Why: the history of why is the
  valuable part (CLAUDE.md rule 4).

## Proposed changes to lead-owned files

None needed for the rework. (A wording note in my own path, not changed today: the simulator prints
"one feature in a million lasts at least 33", which is the one-in-a-million QUANTILE; the report now
says precisely what it means. A later session of mine could reword the printout if the owner wants.)
