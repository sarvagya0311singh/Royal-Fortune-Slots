# Step 88 — VR-2: Viking Raid's maths, designed and proved, to GATE 2

**What this step did.**
- **The mathematician** designed Viking Raid's maths: eleven symbols, the strips, the pays and the
  free games. It extended the RTP simulator for a scatter and free games, and proved the RTP two ways.
- **The backend** reviewed whether its future slot service can carry that maths exactly. It wrote no
  code.
- **The lead** extended the maths validator for the scatter and free-games rules, and checked the
  agents' numbers independently.
- **The project manager** moved VR-2 to **Lead Review for gate 2** (the maths freeze), with a summary
  in plain words.

**Synth Run did not change**: not a byte of `games/synth-run/**`, `pnpm golden` same / same. No
service, platform, contract or client code changed, and nothing was deployed. Nothing is committed.

**Why:** the owner's plan, item A (VR-2), now unblocked: SR-1 is Done, and the state design is
ARCHITECTURE §19.

## THE RESULT, for gate 2

| | value |
|---|---|
| **RTP, free games included, exact (the figure of record)** | **565,623,134,488 / 603,460,773,045 = 93.729893 %**, inside 93 %–94 % |
| of it | base-game line wins 705,608 / 804,609 = 87.695763 %; free games 6.034130 % (6.44 % of the RTP) |
| **RTP, Monte Carlo through the real engine** (the mathematician, 10,000,000 base spins, seed 20261213) | 93.6652 %, 99 % interval [93.4701 %, 93.8604 %]: **PASS** (+0.85 standard errors) |
| the same, **the lead's run, seed 424242** | 93.7443 %, 99 % interval [93.5492 %, 93.9394 %]: **PASS** (−0.19) |
| a base spin wins on a line | 31.5582 % (one in 3.17); with its feature counted, 32.2293 % |
| **free games trigger** | **one base spin in 121.3** (p = 25,803 / 3,129,035); a free game retriggers with the same p |
| **free games per feature** | **8.344038** on average (8 / (1 − 5p) = 1,251,614 / 150,001, finite because 5p = 0.041); median 8, 99th percentile 13, 99.9th 18; **33 or more once in a million features**; the longest seen in 10,000,000 spins: 28 |
| a feature is worth | 7.317368 × the bet on average |
| volatility | 2.3953; the largest one-spin win 53.8×; §9.3's ceiling 50 × 10 = 500× |
| strips | 35 / 39 / 39 / 23 / 23 (Synth Run's step-86 layout doubled), one scatter per reel, no wild on reel 1, two on each of reels 2–5 |

**The pays** (× the total bet, 3 / 4 / 5 of a kind):

| symbols | 3 / 4 / 5 |
|---|---|
| HELMET (top) | 0.5 / 3 / 10 |
| AXE, LONGSHIP, RAVEN (middle) | 0.2 / 1.5 / 4 |
| A, K, Q, 10, 9 (wood) | 0.1 / 0.4 / 0.9 |

## 1 · The mathematician (one call)

It built the eight files of `games/viking-raid/math/`: the six Synth Run has, plus `freeGames.json`
and `math-spec.json`. It also extended `tools/sim` and wrote 13 new tests (8 on toy games worked by
hand, 5 on the real files). Its note proposes the schema:
- `"scatter": true` on one symbol in `symbols.json`;
- `freeGames.json` with `scatter`, `minScatters`, `baseAward`, `freeAward`;
- `math-spec.json` with `target_rtp`, `method`, `results`.

**THE ENGINE FINDING (the lead's, before the call; confirmed and measured by the agent).**
`evaluateSpin` throws "has no paytable row" on a line led by the scatter with the wild or the scatter
on reels 2 and 3. Example: stops [16, 3, 3, 0, 0], line 1. Such lines come up about once in 42 spins.
In its Monte Carlo driver only, in memory, the simulator gives the engine a zero row for the scatter.
That row is read only for lines the rule pays 0, so no win changes. Hits are counted from the total
win, never from the zero-coin events. A test shows the engine with that row and the independent scorer
agree on every line of 200,000 random spins. `packages/` was not touched. How Viking Raid's real
evaluator treats such a line is **Q49** (the mathematician's question 5; the backend agrees with its
recommendation a).

**The per-agent check (its gate result): PASS**, all 16 paths its own. Usage: 347,442 tokens, 121 tool
uses, 1,910 s.

## 2 · The backend (feasibility review, no code)

Its verdict: yes, a Viking Raid slot service can carry the gate-2 maths exactly, reading every number
from the folder. One thing must be decided first: the scatter-led line. It sketched the opaque state:
fixed size (about 150 bytes), `{}` when nothing is pending. It also set out the next-round declaration
and how its golden and parity tests would work. It raised six questions (Q51–Q56).

**The per-agent check: PASS**, 1 path (its note). Usage: 171,653 tokens, 45 tool uses, 375 s.

## 3 · The lead: the validator (`tools/math-validate`, lead-owned)

**With no argument, `pnpm math:validate` now checks every `games/*/math` folder**, each in a child
process of the same program. The exit code is 1 if any folder fails. With a path it is unchanged, and
the slot service's start gate and `pnpm deploy` always pass one.

**New rules.** Every rule except B7 runs only on a folder that has a scatter, a `freeGames.json` or a
`math-spec.json`. Synth Run has none of the three.

| rule | refuses |
|---|---|
| F3 | an optional file that is present but not valid JSON |
| S6 | more than one symbol marked `scatter`, or a mark that is not a boolean |
| S7 | a scatter that pays or substitutes: GDD D10, D11. §8.3's wild substitutes for PAYING symbols only, so this is the data form of "the wild never replaces the scatter". P4, unchanged, then refuses a paytable row for the scatter |
| FG1 | `freeGames.json` missing when a scatter exists, or its fields not of the right types (whole numbers) |
| FG2 | the file names a symbol other than the marked scatter |
| FG3 | counts other than the owner's: 3 scatters, 8 games, 5 more |
| FG4 | the scatter twice in any 3-row window of a strip, wrap-around included (GDD D9) |
| FG5 | the scatter on fewer reels than `minScatters` (free games could never trigger) |
| FG6 | any number or object in `freeGames.json` that is not one of its five fields, so nothing can cap free games (Q5) |
| FG7 | `freeAward` × P(3+ scatters) ≥ 1, where the expected feature would be infinite |
| B7 | a ladder other than the decided one, step 82 (**every game**; Synth Run's passes) |
| MS1 | a `math-spec.json` whose `target_rtp` is not 0 < min ≤ max < 1 |

The existing rules apply to Viking Raid unchanged. Among them: R6, no wild on reel 1; P4, no
paytable row for a symbol that does not pay; C2, every pay × every bet a whole coin.

```
pnpm math:validate
math-validate · games\synth-run\math    36 rules checked, all pass.   (its 35, plus B7)
math-validate · games\viking-raid\math  46 rules checked, all pass.
math-validate · 2 game folder(s) … all pass
```

**Each new rule shown failing on a broken copy.** A script outside the repository copied Viking Raid's
folder, broke one thing per run and ran the validator on the copy:

```
ok   S6 two scatters              exit 1 | FAIL: S6; FG2
ok   S6 non-boolean mark          exit 1 | FAIL: S6
ok   S7 scatter pays              exit 1 | FAIL: P3; S7
ok   S7 scatter substitutes       exit 1 | FAIL: S4; S7
ok   FG1 file missing             exit 1 | FAIL: FG1
ok   FG1 award 8.5                exit 1 | FAIL: FG1; FG3
ok   FG2 names another symbol     exit 1 | FAIL: FG2
ok   FG3 base award 10            exit 1 | FAIL: FG3
ok   FG3 free award 8             exit 1 | FAIL: FG3
ok   FG6 a cap field              exit 1 | FAIL: FG6
ok   FG4 two scatters 2 apart     exit 1 | FAIL: FG4
ok   FG4 across the wrap          exit 1 | FAIL: R5; FG4
ok   FG5 scatter on 2 reels       exit 1 | FAIL: R5; FG5
ok   FG7 infinite feature         exit 1 | FAIL: FG3; FG7
ok   B7 a different ladder        exit 1 | FAIL: B7
ok   R6 wild on reel 1 (VR)       exit 1 | FAIL: R6
ok   MS1 target above 1           exit 1 | FAIL: MS1
ok   F3 freeGames.json not JSON   exit 1 | FAIL: F3; FG1
every new rule failed when broken
```

**Gaps in the schema, and the readings taken (no question needed):**
- The schema did not say whether `freeGames.json` may hold other settings. The validator refuses any
  number or object outside its five fields (FG6), because of Q5. Text fields are notes and are allowed.
- "The ladder equal to the decided one" is applied to EVERY game (B7), not only Viking Raid. Synth
  Run's ladder is the decided one. BL-1 will change the constant on purpose.
- Not done: the mathematician proposed computing the Synth Run figures quoted in S4's, L1's, R6's and
  C1's FAIL messages from the folder being checked. Those messages appear only on a failure, and no
  rule's verdict depends on them. Left for a later step.

## 4 · The lead's independent check

**The exact figures.** A script outside the repository read only the JSON files. Its derivation is not
the simulator's: one line's expected win, from each reel's symbol frequencies under one row, × 50
lines; a reel shows the scatter with probability 3 × copies ÷ length; the Poisson-binomial sum. It
gave the same four fractions:

```
base line RTP  705608/804609                      87.695763 %
P(3+ scatters) 25803/3129035   one in 121.27
E[free games]  1251614/150001  8.344038
RTP            565623134488/603460773045          93.729893 %
```

It can fail: on a copy with HELMET × 5 = 20 it gives 98.648607 %, and with `freeAward` 20 it gives
94.623694 %. Both equal the mathematician's in-memory changes.

**The Monte Carlo, re-run with a different seed:** `pnpm sim games/viking-raid/math --spins 10000000
--seed 424242` gave 93.7443 %, standard error 0.0757 %, 99 % interval [93.5492 %, 93.9394 %]: PASS at
−0.19 standard errors. In that run: one trigger in 120.7 base spins, 8.3474 free games per feature,
longest feature 28. Time: 67.3 s.

**Synth Run untouched:**
- `git status` shows nothing under `games/synth-run` or `packages`;
- `pnpm golden`: spin `bfa6abac…b382` same, maths `4c1d4ed8…452c` same;
- `pnpm sim`: 695,000 / 742,577 = 93.592988 %, the Monte Carlo PASS at −1.43 as before.

## 5 · The project manager

VR-2 is in **Lead Review for gate 2**, with the summary, the gate results and the questions copied
(Q45–Q57: the mathematician's 1–6 as Q45–Q50, the backend's 1–6 as Q51–Q56, the lead's role-file
question as Q57). **Its per-agent check: PASS**, 3 paths (`docs/board/BOARD.md`,
`docs/board/QUESTIONS.md`, its note). Usage: 120,161 tokens, 23 tool uses, 207 s. It flagged one
thing for the owner: **Q53** (the backend recommends refusing, with a 400, a free request whose
`betLevel` disagrees with the state) may clash with the owner's answered **A77-3** ("the server ignores
it and plays at the locked bet"). The lead does not settle it; it is put to the owner at the end of
the run.

## Files

| file | owner | new / changed, and why |
|---|---|---|
| `games/viking-raid/math/symbols.json` | mathematician | **new**: the eleven symbols. The scatter is marked `"scatter": true`, so the validator, the simulator and the service find it from data |
| `games/viking-raid/math/paytable.json` | mathematician | **new**: the tiered pays above. No row for WILD or SCATTER |
| `games/viking-raid/math/reelStrips.json` | mathematician | **new**: the strips, 35 / 39 / 39 / 23 / 23 |
| `games/viking-raid/math/paylines.json` | mathematician | **new**: Synth Run's 50, copied (GDD D1 a) |
| `games/viking-raid/math/betLevels.json` | mathematician | **new**: the decided ladder (GDD D2 a) |
| `games/viking-raid/math/config.json` | mathematician | **new**: the grid, 5 × 3 |
| `games/viking-raid/math/freeGames.json` | mathematician | **new**: the scatter, 3, 8, 5. Its own file, so free games are data, not code |
| `games/viking-raid/math/math-spec.json` | mathematician | **new**: target_rtp 0.93–0.94 (§15.2), the method and the results. Results sit beside their target |
| `tools/sim/{maths,exact,montecarlo,index}.ts` | mathematician | **changed**: they read the scatter and free games, add exact path (A3) and the free-games Monte Carlo driver, `--change-award`, and the target line. Synth Run's runs are unchanged |
| `tools/sim/test/freegames.test.ts`, `viking-raid.test.ts` | mathematician | **new**: 8 toy-game tests by hand, 5 on the real files |
| `tools/sim/reports/viking-raid-rtp.md` | mathematician | **new**: the report, opening with "Gate 2 in plain words" |
| `tools/math-validate/index.ts` | lead | **changed**: every game with no argument; S6, S7, FG1–FG7, B7, MS1, F3. Otherwise Viking Raid's scatter and free games would have had no data check at all |
| `docs/handoffs/2026-12-20-{mathematician,backend}-VR-2.md`, `…-project-manager-VR-2-gate-2.md` | each agent | **new**: their notes |
| `docs/board/BOARD.md`, `docs/board/QUESTIONS.md` | project manager | VR-2 to Lead Review; Q45–Q57 |
| `docs/steps/88-vr-2-viking-raid-maths.md` | lead | **new**: this record |
| `docs/decisions.md`, `CLAUDE.md` | lead | the step's lines; the current-step line |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| `pnpm sim games/viking-raid/math` | (A3) **93.729893 %**, one in 121.3, E 8.344038, **PASS**, target "inside". About 10 s |
| `pnpm sim games/viking-raid/math --spins 10000000` | 93.6652 %, [93.4701 %, 93.8604 %], PASS +0.85. About 65 s |
| `pnpm math:validate` | two folders, 36 and 46 rules, all pass |
| **break it:** in `games/viking-raid/math/freeGames.json` set `"freeAward": 8` | `pnpm math:validate` FAILS FG3 ("decided: 3, 8, 5"). Put it back |
| **break it:** add `"maxFreeGames": 100` to `freeGames.json` | FAILS FG6 (Q5: nothing may cap free games). Remove it |
| **break it:** in reel 4 of `reelStrips.json` change the symbol two places after `"SCATTER"` into `"SCATTER"` | FAILS FG4 (two scatters can show on one reel); `pnpm sim` refuses it too. Put it back |
| **break it:** in `paytable.json` set HELMET "5" to 20 | `pnpm sim` (A3) 98.648607 %, target line **OUTSIDE**; the PASS line still holds (both methods moved together) |
| `pnpm golden` and `pnpm sim` | same / same; 93.592988 % (Synth Run untouched) |
