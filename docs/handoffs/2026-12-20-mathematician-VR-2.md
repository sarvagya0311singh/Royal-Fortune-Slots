# Handoff — VR-2 (step 88) · mathematician · 2026-12-20

**Ticket:** VR-2 · Viking Raid's maths: strips, pays, scatter frequency and free-games awards,
designed and proved, to GATE 2 (the maths freeze). Commissioned in step 88 of the owner's run 87–90
by the lead session.
**Agent:** mathematician
**Ready for:** Lead Review, for the owner's gate-2 decision; then the backend's feasibility review
(no service code). Nothing is committed or pushed.

## What was done

- **Viking Raid's maths folder exists and is valid**: `games/viking-raid/math/`, eight files (the
  six Synth Run has, plus `freeGames.json` and `math-spec.json`). `pnpm math:validate
  games/viking-raid/math`: 35 rules checked, all pass. No rule had to be worked around; today's rules
  simply say nothing about the scatter or the free games (proposed rules below).
- **The RTP of record, exact: 565,623,134,488 / 603,460,773,045 = 93.729893 %**, free games included,
  inside the owner's 93 %–94 % (P5). Base-game line wins 705,608 / 804,609 = 87.695763 %; free games
  6.034130 % (6.44 % of the RTP).
- **The scatter:** one per reel on all five reels; 3 or more land one base spin in **121.3**
  (p = 25,803 / 3,129,035). **E[free games per trigger] = 8 / (1 − 5p) = 1,251,614 / 150,001 =
  8.344038**, finite because 5p = 0.0412 < 1. Feature length: median 8, 99th percentile 13, 99.9th
  18; **one feature in a million lasts 33 or more, one in a billion 48 or more** (exact, Dwass's
  formula); the longest in 10,000,000 base spins was 28. **No cap anywhere** (Q5).
- **The feature's expected win 7.317368 × the bet.** A base spin wins on a line 31.5582 % of the time
  (one in 3.17); the whole game's volatility 2.3953; the largest one-spin win 53.8×.
- **The independent check, through the real engine:** 1,000,000 base spins **PASS** (−0.22 SE);
  the final **10,000,000 base spins: 93.6652 %, 99 % interval [93.4701 %, 93.8604 %], PASS,
  +0.85 SE**, every feature played out. **Can-fail shown twice** at 10,000,000: AXE × 4 from 1.5 to 2
  (FAIL +33.56 SE, then the changed run agrees, +0.72) and the retrigger award from 5 to 20 (FAIL
  +12.65 SE, then +1.02).
- **The simulator extended** (`tools/sim/`): a scatter, a free-games rule, (A3) the exact free-games
  maths, the exact whole-game volatility, the exact law of a feature's length, and a free-games
  driver around the real engine's `evaluateSpin`. `pnpm sim games/viking-raid/math` runs it.
  **Synth Run's runs and results are unchanged**: `pnpm sim` still prints 695,000 / 742,577 =
  93.592988 % and the very same Monte Carlo figures (93.9257 %, −1.43 SE) as its report.
- **A finding for the backend and the lead:** the real engine throws on a Viking Raid line led by the
  scatter (below, with options). I did NOT change `packages/`; the driver gives the engine the
  scatter's zero row in memory only, and I show why that changes no win.
- **Not done, on purpose:** no file outside my paths (the validator rules, an engine change, an
  ARCHITECTURE line are proposed below); not one byte of `games/synth-run/math/` (both golden hashes
  `same`); no 100,000,000-spin run (Q20); no ceiling on free games (Q5); no service code.
- **How I searched for the design:** throwaway scripts in this session's scratchpad (outside the
  repository) calling the simulator's own `lineFormula`, `enumerate` and `freeGamesFormula`, as at
  SR-3. Nothing from them is in the tree, and every figure in this note was re-measured with
  `pnpm sim` or is the exact formula's arithmetic. **One slip against my role file, stated:** I edited
  one of those scratchpad scripts once with `sed -i` from the shell instead of Edit; it is outside the
  repository and not part of the work, and every later edit used Edit/Write.

## The design, in one table (full reasoning in the files' notes and the report)

| | reel 1 | reels 2, 3 | reels 4, 5 | pays (3 / 4 / 5, × the total bet) |
|---|---|---|---|---|
| HELMET (horned helmet) | 2 | 2 | 2 | **0.5 / 3 / 10** |
| AXE, LONGSHIP, RAVEN (each) | 4 | 4 | 2 | **0.2 / 1.5 / 4** |
| A, K, Q, 10, 9 (each) | 4 | 4 | 2 | **0.1 / 0.4 / 0.9** |
| WILD (Thor's hammer) | 0 | 4 | 4 | — |
| SCATTER (shield and horns) | 1 | 1 | 1 | — (triggers) |
| length | 35 | 39 | 23 | |

Synth Run's step-86 layout (Q41 a, Q42 a) doubled so the one scatter per reel is rare, with Viking
Raid's symbols; tiered pays that show at every count; low lines always under the stake.

## Files changed

Every path is under `games/viking-raid/math/**`, `tools/sim/**` or this note (`pnpm gate
mathematician`: all 14 of mine `ok`; see "The gate").

| file | new / changed | explanation |
|---|---|---|
| `games/viking-raid/math/symbols.json` | new | **What:** the eleven symbols with `pays`, `substitutes` and, NEW, `scatter` (true on SCATTER only). **Today:** the authority every other Viking Raid file names symbols against; the simulator finds the scatter by `"scatter": true`. **Later:** the slot service and the client read it the same way (the client's RULES section, D31). **Why its own file:** the shape Synth Run's folder already has, one file per kind of fact (§3). |
| `games/viking-raid/math/paytable.json` | new | **What:** the 27 pays above, with provenance (how they were found, step by step, and where the RTP comes from) and the §9.3 ceiling (50 × 10 = 500×). **Today:** read by the simulator; by the engine later. **Why here:** Synth Run's shape. No row for WILD or SCATTER (P4). |
| `games/viking-raid/math/reelStrips.json` | new | **What:** the one reelset `base` (free games spin it too, D14), five strips, with the reasoning (why long, why doubled, the pairs, the wilds, the scatter, the costs) and the exact figures. **Why here:** Synth Run's shape. |
| `games/viking-raid/math/paylines.json` | new | **What:** Synth Run's 50 lines, copied value for value (D1 a); the test checks they are equal. **Why a copy:** each folder describes its whole game alone; a change to one game's lines must not move the other's. |
| `games/viking-raid/math/betLevels.json` | new | **What:** Synth Run's ladder, default and gates (D2 a), with the Q4 "only grows" rule and Viking Raid's ceiling (top bet ≤ 18,014,398,509,481). **Why a copy:** as paylines. |
| `games/viking-raid/math/config.json` | new | **What:** the grid 5 × 3, nothing else (as Synth Run). The free-games rule is deliberately NOT here. |
| `games/viking-raid/math/freeGames.json` | new | **What:** `scatter`, `minScatters` 3, `baseAward` 8, `freeAward` 5, and notes saying why there is no multiplier, reelset or cap field. **Today:** the simulator's free-games rule. **Later:** the slot service's (and the RULES section's) source for the feature. **Why its own file:** free games are Viking Raid's own (GDD §2.1 row 14); a game has them exactly when it has this file, so no code names a game; Synth Run's config never grows a field it does not use. |
| `games/viking-raid/math/math-spec.json` | new | **What:** the §15.2 RTP contract: `target_rtp` {0.93, 0.94}, the method (exact of record, Monte Carlo check, the interval, PASS), and the results (exact fractions; both Monte Carlo runs). **Today:** read by people, and the simulator prints the target line from it. **Later:** the lead's RTP gate reads it. **Why its own file:** §15.2 names it; it changes no spin, so it is apart from the data files. |
| `tools/sim/maths.ts` | changed | **What:** `GameMaths` gains optional `scatter` and `freeGames` (`FreeGamesRule`); `loadGameMaths` reads the `scatter` marker and `freeGames.json` if present, refusing two scatters, a scatter that pays or substitutes or has a row, and a free-games file naming another symbol; `withFreeAward`, the free games' in-memory can-fail copy. Both new fields are added ONLY when present, so Synth Run's object is exactly as before (tested). **Why:** the simulator must know the scatter and the rule. **Otherwise:** Viking Raid could not be loaded as a free-games game. |
| `tools/sim/exact.ts` | changed | **What:** (1) `compile` knows the scatter: its pay row is 0, a scatter-led line pays nothing, and two scatters in one window are refused (D9); (2) `lineFormula` skips a scatter leader; (3) `enumerate` also counts the triggering combinations per line win (`histTrig`), including inside its shortcut (the remaining reels' scatters, `tailAtLeast`), with no change for a game without free games; (4) new section (A3): `scatterFormula` (exact count, a second reading of the spacing), `freeGamesFormula` (p, E[N], feature win, RTP, exact fractions, refusing f p ≥ 1 as INFINITE), `featureLengths` (Dwass's law, percentiles), `fullGame` (exact whole-game variance and hit frequency); a tiny exact-fraction helper. **Why:** the task's path (A). **Otherwise:** without (1) a scatter on reel 1 made `compile` throw "no paytable entry"; nothing could compute the free games exactly. |
| `tools/sim/montecarlo.ts` | changed | **What:** `enginePaytable` gives the engine the scatter's zero row in memory (Synth Run: its own paytable object, unchanged); `runFreeGamesMonteCarlo`, the free-games driver (base spins, every feature played out, no cap, scatters counted on the grid the engine returns). **Why:** path (B) around the real engine. **Otherwise:** the engine throws on a scatter-led line (the finding), and nothing played features. |
| `tools/sim/index.ts` | changed | **What:** a folder with `freeGames.json` takes `mainFreeGames`: (A1), (A2), (A3), the feature-length law, (B), the PASS line, the target line from `math-spec.json` (print only), and the can-fail proofs (`--change` and NEW `--change-award N`). Synth Run's path is untouched line for line (the header line, then its old code). **Why:** `pnpm sim games/viking-raid/math` must run it all. **Otherwise:** Viking Raid would be measured as a base game only. |
| `tools/sim/test/freegames.test.ts` | new | **What:** 8 tests on toys worked by hand in their comments: the scatter counts, p, E[N] = 24/7, RTP 17/42, the joint distribution, the exact variance 545/1,764 and hit frequency 109/294, Dwass's law (49/144, 245/864), the INFINITE refusal, the D9 refusal, the pruned enumeration against a plain loop, the engine finding (throws without the row, 0 with it), and the free-games Monte Carlo inside 99 % of 17/42. **Why its own file:** the free-games parts are a separate subject from `exact.test.ts`'s line scoring. |
| `tools/sim/test/viking-raid.test.ts` | new | **What:** 5 tests on the real files: they load (Synth Run's object has neither new field), the owner's rules hold (tiers at every count, rising rows, low under the stake, no wild on reel 1, a scatter on every reel), the exact fractions quoted here, the engine (with the row) equals the independent scorer on every line of 200,000 random spins, and the hand-traced spin [16, 3, 3, 0, 0]. **Why its own file:** as `crosscheck.test.ts` is Synth Run's. |
| `tools/sim/reports/viking-raid-rtp.md` | new | **What:** the gate-2 report: plain-words summary for the owner, the design and why, every exact figure, both Monte Carlo runs, the check and the can-fail proofs, how the interval is computed, the engine finding, how to reproduce. **Why here:** beside `synth-run-rtp.md`. |
| `docs/handoffs/2026-12-20-mathematician-VR-2.md` | new | This note. |

**Not changed:** `tools/sim/stats.ts`, `tools/sim/prng.ts`, `tools/sim/tsconfig.json` (its
`test/*.ts` already includes the new tests), every Synth Run file, every file outside my paths.

## The checks (pasted)

```
$ pnpm math:validate
math-validate · games\synth-run\math
  35 rules checked, all pass.

$ pnpm math:validate games/viking-raid/math
math-validate · games\viking-raid\math
  35 rules checked, all pass.          (F1 … C2, every rule ok; none applies to the scatter, none failed)

$ pnpm golden
  spin hash   recorded bfa6abacd071964c96a6979c5e4e9084733df69f3fee93a1375c4364b8b0b382
              now      bfa6abacd071964c96a6979c5e4e9084733df69f3fee93a1375c4364b8b0b382   same
  maths hash  recorded 4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c
              now      4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c   same

$ pnpm sim                    (Synth Run, unchanged)
- RTP = 695,000 / 742,577 = **93.592988 %**
- RTP = **93.9257 %** · standard error 0.2322 % · 99 % interval [93.3276 %, 94.5237 %]
**PASS**: (A) = 93.5930 % lies inside (B)'s 99 % interval [93.3276 %, 94.5237 %]; −1.43 standard errors

$ pnpm sim:test
# tests 46   # pass 46   # fail 0      (33 before, + 8 free-games toys, + 5 Viking Raid)

$ pnpm sim games/viking-raid/math                 (the first run, 1,000,000 base spins)
RTP 93.7815 % · SE 0.2399 % · 99 % [93.1634 %, 94.3995 %] · PASS, −0.22 SE

$ pnpm sim games/viking-raid/math --spins 10000000 --change AXE:4:2 --change-award 20   (63.8 s per run)
- (A1)=(A2) exactly: yes · (A2)'s p and RTP = (A3)'s exactly: yes
- RTP = 87.695763 % + 6.034130 % = 565,623,134,488 / 603,460,773,045 = **93.729893 %**
- base spins N = 10,000,000 · seed 20261213 · free games played 687,628
- RTP, free games included = **93.6652 %** · standard error 0.0758 % · 99 % interval [93.4701 %, 93.8604 %]
- triggers 82,396: one in 121.4 (exact one in 121.3) · free games per trigger 8.3454 (exact 8.3440) · longest 28
**PASS**: (A3), the exact RTP of record = 93.7299 % lies inside (B)'s 99 % interval; +0.85 standard errors
# AXE × 4 = 2:  (A3') 96.2075 %  FAIL +33.56 SE vs (B) · (B') 96.1512 % · PASS +0.72 · Can-fail proof: shown
# retrigger 20: (A3') 94.6237 %  FAIL +12.65 SE vs (B) · (B') 94.5433 % · PASS +1.02 · Can-fail proof: shown
[exit code 0]
```

The target line ("Target (math-spec.json target_rtp): 93.00 %–94.00 %. The exact RTP 93.729893 % is
**inside** it.") was added to the printout after that run; it is print-only and changes no figure.

## The gate

```
$ pnpm gate mathematician
team-gate · agent mathematician · base HEAD · 19 changed path(s)
  FAIL  CLAUDE.md  — owned by lead
  FAIL  docs/board/BOARD.md  — owned by project-manager
  FAIL  docs/decisions.md  — owned by lead
  FAIL  docs/handoffs/2026-12-20-project-manager-VR-2.md  — owned by project-manager
  FAIL  docs/steps/87-housekeeping.md  — owned by lead
  ok    games/viking-raid/math/ (all eight files) · tools/sim/exact.ts · index.ts · maths.ts ·
        montecarlo.ts · test/freegames.test.ts · test/viking-raid.test.ts
team-gate · FAIL: 5 path(s) outside mathematician's paths
```

(Run before the report and this note existed; both are mine.) The five FAILs are other sessions'
uncommitted work, already in the tree when this session began (the git status at its start shows
exactly those five). By step 78, **the lead session's per-agent snapshot check is the gate result.**
My files for that check: the 14 paths above, `tools/sim/reports/viking-raid-rtp.md` and this note.

## FINDING for the backend and the lead: the engine throws on a scatter-led line

`evaluateSpin` (packages/math-engine/src/index.ts) takes line[0] as what a line is a run of and
counts "the same symbol or the wild"; at 3 or more it reads that symbol's paytable row and throws
when there is none. Viking Raid's scatter has no row (it pays nothing, D10; P4 forbids one). So a
line led by the scatter on reel 1 with WILD or SCATTER on reels 2 and 3 throws: for example stops
**[16, 3, 3, 0, 0]**, line 1 reads SCATTER WILD WILD HELMET AXE → `math-engine: 'SCATTER' ran 3
from reel 1 but has no paytable row`. Not rare: 251,487 such lines in the final run's 10,687,628
spins (one for every 42 spins). A Viking Raid service calling the engine as Synth Run's does would
fail on those spins.

**What the simulator does, and why it is equivalent.** In `montecarlo.ts` (`enginePaytable`), in
memory only, the engine gets a copy of the paytable with `SCATTER: {3: 0, 4: 0, 5: 0}`. That row is
read only for a line whose reel-1 symbol is the scatter, which the rule pays 0, and it pays
`Math.round(0 × bet) = 0`. No other line reads it, and a paying symbol's run ends at a scatter anyway
(the scatter is neither that symbol nor the wild). So every line win and every total are the rule's.
The one difference: the engine returns a zero-coin event for such a line; the driver counts hits
from the total win only. Tested (200,000 random spins, every line equal to the independent scorer;
the spin above by hand).

**Options for the lead (packages/ is his) and the backend** (my question 5 below): (a) the engine
skips a line whose reel-1 symbol is a given non-paying symbol (a new optional `SpinInput` field, for
example `scatter`), emitting no event; the throw stays for real data defects; (b) the service passes
the zero row in memory, as the simulator does, and drops zero-coin events before they reach the
client; (c) the engine treats a missing row as "pays nothing" (removes a defensive throw the
validator's P3 already backs). I recommend (a): no zero-coin events to filter, the throw keeps
catching real defects, and a game without a scatter is untouched.

## Open questions for the owner

1. **How often should free games trigger?** Built: **one base spin in 121.3**, 8.34 games per
   feature, free games 6.4 % of all spins played and 6.44 % of the RTP. (a) keep it; (b) rarer,
   about one in 150; (c) more often, about one in 90. At today's line pays, (b) would give 92.53 % and
   (c) 95.95 % (the exact formula, not built), so either needs new strips and pays to stay in the band,
   and the feature would still be worth about 8 base spins (free games have no multiplier).
   **Recommend (a):** about one feature every 8 to 9 minutes of autoplay (121.3 base spins at the
   4.1 s a spin step 30 measured for Synth Run; not measured for Viking Raid), retriggers rare (one
   feature in 15.6), worst cases short.
2. **What counts as the "rare worst-case feature length" (GDD §12, Q5)?** (a) the length one feature
   in a million reaches: **33** free games; (b) one in a billion: 48; (c) the 99.9th percentile: 18.
   **Recommend (a):** a player who plays every day for years may meet it, and it is still short.
3. **Three of a kind: tiered, or 0.1 for every symbol as in Synth Run (Q38)?** Built: HELMET 0.5,
   middle 0.2, ranks 0.1, so the tiers show at every count. (a) keep tiered; (b) every three of a
   kind 0.1 as Synth Run: the RTP would fall by about 7.8 points (the line formula: 0.4 × 5.00 +
   0.1 × 53.32 = 7.33 line points, × 1.0688 for the free games), so the four and five pays would have
   to rise. **Recommend (a):** Q38 was Synth Run's; the GDD's three tiers read better when every
   count shows them.
4. **The strips are Synth Run's layout, doubled.** In play Viking Raid will look like Synth Run: wilds
   often in view on reels 4 and 5 (12 of 23 stops), the same pairs repeating. (a) accept, as for Synth
   Run (Q42 a); (b) a distinct layout for Viking Raid, at the same RTP, trigger and hit targets: a new
   design round. **Recommend (a):** it is proven and approved, and the art makes the games look
   different.
5. **How should Viking Raid's evaluator score a scatter-led line?** (the finding above): (a) an engine
   option skips such lines; (b) the service passes a zero row and filters zero-coin events; (c) the
   engine treats a missing row as "pays nothing". **Recommend (a)** (the lead's call; he said he would
   raise it).
6. **Viking Raid's golden maths hash will include `math-spec.json`.** `mathsHash()` (Synth Run's
   golden.ts) hashes every `.json` in the folder, so a Viking Raid copy would move whenever the
   RESULTS in `math-spec.json` are updated, though no spin changes. (a) hash only the data files
   (exclude `math-spec.json`); (b) hash everything and accept a hash change with every re-measurement.
   **Recommend (a)** (the backend's and the lead's to build). For the same reason Synth Run gets no
   `math-spec.json` from me: adding one would move its maths hash.

## What the next agent needs

- **The owner (gate 2):** read "Gate 2 in plain words" at the top of
  `tools/sim/reports/viking-raid-rtp.md`, then run and break:
  1. `pnpm sim games/viking-raid/math` → (A3) **93.729893 %**, "one in 121.3", E[N] **8.344038**,
     **PASS**, "Target … inside it". About 10 s.
  2. `pnpm sim games/viking-raid/math --spins 10000000` → **93.6652 %**, [93.4701 %, 93.8604 %],
     **PASS +0.85**. About 65 s.
  3. **Break a pay:** in `paytable.json` set HELMET "5" to 20 → (A3) rises to **98.648607 %**, the
     target line says **OUTSIDE**, and the 1,000,000-spin PASS still holds (both methods moved
     together: the PASS proves agreement, the target line proves the band; checked in memory with
     `--change HELMET:5:20`, the changed run agreed at +0.07 SE). Put it back.
  4. **Break the scatter spacing:** in reel 4's strip insert a second `"SCATTER"` between the
     `"WILD"` at position 12 and the `"AXE"` after it, so two scatters are 2 apart → `pnpm sim`
     refuses "… shows 2 scatters; GDD D9 allows at most one per reel". `pnpm math:validate` still
     passes today (proposed rule FG5 below). Put it back.
  5. **Break finiteness:** in `freeGames.json` set `freeAward` to 125 → `pnpm sim` refuses "the
     expected number per trigger is INFINITE" (125 × p = 1.03 ≥ 1). Put it back.
  6. **The can-fail proof yourself:** `pnpm sim games/viking-raid/math --spins 10000000 --change
     AXE:4:2 --change-award 20` → two "Can-fail proof: **shown**". About 3.5 minutes.
  7. `pnpm golden` → both `same`; `pnpm sim` → 93.592988 % (Synth Run untouched); `pnpm sim:test` →
     46 pass.
- **The backend (feasibility review):** read this note, the eight files and the finding. What the
  service would need: read `freeGames.json` and `symbols.json`'s `scatter`; count visible scatters
  per spin; decide the scatter-led line (question 5); play free games at the trigger's bet, no bet
  taken; the §9.3 ceiling is per spin (500×), and a feature has no maximum. You can rely on:
  `tools/sim/montecarlo.ts`'s `runFreeGamesMonteCarlo` as a reference driver, and `scoreStops` as
  the engine's scoring of given stops (now with the zero row for Viking Raid) for a parity test.
- **The lead:** the validator rules and the engine option below; the stale golden hashes in my role
  file (known to you).

## Proposed decisions lines (for `docs/decisions.md`, the lead's)

- 2026-12-20 · VR-2 (step 88) · VIKING RAID'S MATHS AT GATE 2: exact RTP 565,623,134,488 /
  603,460,773,045 = 93.729893 % with free games (base lines 87.695763 %, free games 6.034130 %);
  trigger one base spin in 121.3; 8.344038 free games per trigger; one feature in a million lasts 33
  or more. Why: inside P5's band, proved exactly and checked by 10,000,000 engine-scored base spins
  (PASS, +0.85 SE), with the can-fail proof shown.
- 2026-12-20 · VR-2 · THE SCATTER IS MARKED IN DATA (`"scatter": true` in symbols.json; absent = false)
  AND A GAME'S FREE GAMES ARE A FILE (`freeGames.json`: scatter, minScatters, baseAward, freeAward).
  Why: the validator, the simulator and the service can find both without code naming a game; Synth
  Run's files stay untouched.
- 2026-12-20 · VR-2 · `math-spec.json` holds target_rtp, the method and the results (§15.2). Why: the
  gate's number sits next to its target, with the fraction, spins, seed and interval.
- 2026-12-20 · VR-2 · VIKING RAID'S STRIPS ARE SYNTH RUN'S STEP-86 LAYOUT DOUBLED, one scatter per
  reel. Why: the scatter needs long reels to be rare without a cap (Q5); the layout's feel is the one
  the owner approved (Q41 a, Q42 a).
- 2026-12-20 · VR-2 · PAYS TIERED AT EVERY COUNT: HELMET 0.5 / 3 / 10, AXE = LONGSHIP = RAVEN
  0.2 / 1.5 / 4, A = K = Q = 10 = 9 0.1 / 0.4 / 0.9. Why: the GDD's three tiers (D5) show at every
  count; a low line never pays the stake (the spirit of Q32).
- 2026-12-20 · VR-2 · THE SIMULATOR GIVES THE ENGINE THE SCATTER'S ZERO ROW IN MEMORY. Why: the
  engine throws on a scatter-led line and packages/ is the lead's; the row is read only for lines the
  rule pays 0, so no win changes (tested).

## Proposed changes to lead-owned files

1. **`tools/math-validate/index.ts`: new rules for a scatter and free games**, from this schema:
   - `symbols.json`: an optional boolean `scatter` on each symbol, absent = false (Synth Run's file
     has none). **S6** at most one symbol has `scatter: true`. **S7** the scatter has `pays: false`
     and `substitutes: false` (P4 then forbids its row, as today).
   - `freeGames.json` (optional file; present = the game has free games): `schemaVersion` 1,
     `scatter` (string), `minScatters` (integer ≥ 1), `baseAward` (integer ≥ 1), `freeAward`
     (integer ≥ 0). **FG1** the file parses and has the four fields with those types. **FG2**
     `scatter` names the symbol marked `scatter: true`, and a marked scatter requires the file.
     **FG3** `minScatters` ≤ the grid's reels. **FG4** the scatter is on at least `minScatters` reels
     of every reelset (or free games can never trigger). **FG5** on every strip, any two scatters are
     at least `rows` positions apart, wrap-around included (GDD D9: at most one per window). This
     reads positions, it scores nothing, so it keeps the validator's "evaluates nothing" rule.
     **FG6** (optional, arithmetic like C1) `freeAward` × P(`minScatters` or more) < 1, from each
     reel's `rows × copies ÷ length`, so an infinite expected feature cannot be committed. **No field
     may cap free games** (Q5): the validator could refuse unknown fields in this file.
   - `math-spec.json` (optional): `schemaVersion` 1; `target_rtp` {`min`, `max`} numbers with
     0 < min ≤ max < 1; `method` (strings); `results` {`measured`, `exact` {…, `rtp` as "a / b",
     `rtpPercent`}, `monteCarlo` [ {spins, seed, rtpPercent, standardErrorPercent,
     interval99Percent, exactMinusMeanInStandardErrors, verdict} ]}. The RTP gate (§15.2) would
     re-run `pnpm sim` and compare, rather than trust the stored result.
   - **F1's message** says "six files"; Viking Raid has eight. It passes (the six exist), but the
     message could add "plus freeGames.json and math-spec.json where a game has them".
   - **Synth Run's figures inside general messages:** S4 ("Synth Run has exactly one substitute"),
     L1 ("Synth Run has FIFTY …"), R6's magnitudes (1.3× / 25× / 1,250×, from Synth Run's table) and
     C1's bound (22,517,998,136,852) would be quoted, wrongly, if Viking Raid failed them (its R6
     figures: A[4] 0.4 + the other eight [3] = 0.5 + 3 × 0.2 + 4 × 0.1 = 1.5, so 1.9×; the nine [5]
     = 10 + 3 × 4 + 5 × 0.9 = 26.5×; × 50 = 1,325×; its C1 bound 18,014,398,509,481). Compute them
     from the folder being checked.
2. **`packages/math-engine/src/index.ts`:** option (a) of the finding: an optional `scatter` in
   `SpinInput`; a line whose reel-1 symbol is it is skipped (no run, no event). The throw for a
   missing row stays for every other symbol.
3. **ARCHITECTURE §8.3:** one sentence making the GDD's "decided by the platform" explicit: "A
   scatter (a symbol marked `scatter` in symbols.json) is not a paying symbol: a line it leads pays
   nothing, a run ends at it, and the wild never stands in for it."
4. **`.claude/agents/mathematician.md`:** the golden hashes it quotes are stale (the lead knows; the
   step-86 hashes are bfa6abac…b382 and 4c1d4ed8…452c).
5. **`package.json`:** nothing needed: `pnpm sim games/viking-raid/math` already works.
