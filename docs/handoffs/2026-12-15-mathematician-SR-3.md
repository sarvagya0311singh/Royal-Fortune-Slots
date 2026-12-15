# Handoff — SR-3 (step 86) · mathematician · 2026-12-15

**Ticket:** SR-3 (step 86) · Retune Synth Run so that every three of a kind pays 0.1× the total bet,
with new reel strips and new four and five pays, holding the RTP inside 93 %–94 % (the owner's Q38,
Q40 a, Q29 a; P6 lifted once more, `.claude/agents/mathematician.md`)
**Agent:** mathematician
**Ready for:** Lead Review. Both golden hashes move, as this ticket must make them, but **`pnpm golden`
cannot print the spin hash** until the backend changes one line of `golden.ts` (below). Tests in files
I do not own fail against the new maths; each fix is worked out below.

## Addendum, same session: the owner's answers, and open question 3 applied

**The owner's answers** (given in the lead session on 2026-12-15 and passed on by the coordinator):
1 → "33.5 % (Recommended)" (a: keep the reels as built); 2 → "Accept (Recommended)" (a: keep reels 4
and 5 at 11); 3 → "Fix it now (Recommended)" (a).

**Applied (question 3): `games/synth-run/math/betLevels.json`, changed.**
- **What:** one sentence inserted into `provenance`, straight after the step-82 ceiling sentence it
  corrects: "STEP 86 (SR-3, 2026-12-15): PIC1 × 5 is now 8, so the ceiling is 10,000,000 × 50 lines × 8
  = 400 × 10,000,000 = 4,000,000,000 coins, and with the current paytable the top bet may not exceed
  22,517,998,136,852 (9,007,199,254,740,991 ÷ 400, rounded down); the 2,500 and 3,602,879,701,896 above
  were for PIC1 × 5 = 50." Every existing word is kept, and no value changed: `betLevels`,
  `defaultLevel` and `minPlayerLevels` are as they were. `git diff --stat` shows that one line.
- **Why:** step 86's PIC1 × 5 = 8 made the step-82 sentence ("with the current paytable the top bet
  may not exceed 3,602,879,701,896") false. It goes in this step so that the maths hash moves once,
  before the backend records `golden.json`.
- **What would have broken otherwise:** no code. The ceiling is computed from the files at load and
  the validator's C1 checks it. But the ladder's own record would state a bound and a product (2,500;
  25,000,000,000) that no longer exist, and correcting it later would move the maths hash a second time.

**Checks after the change:** `pnpm math:validate`: `35 rules checked, all pass.`

**The FINAL maths hash** (from `golden.ts`'s own `mathsHash()`, called unchanged from the scratch
script, as before): **`4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c`**. This
replaces `93d8e13d…6902`, quoted below and in `tools/sim/reports/synth-run-rtp.md`, which is the
hash before this sentence. **Report updated afterwards, on the coordinator's word:**
`tools/sim/reports/synth-run-rtp.md` now quotes the final maths hash `4c1d4ed8…452c` in both places
it gave `93d8e13d…6902` (the header and "The golden hashes"), and says the spin hash is recorded by
the backend. Nothing else in the report changed. The spin hash still needs the
backend's `golden.ts` fix (below). The RTP figures are unchanged: `betLevels.json`'s text does not
enter them.

## What was done

- **Synth Run's exact RTP is now 695,000 / 742,577 = 93.592988 %**, inside [93 %, 94 %], over all
  742,577 stop combinations; (A1) the line formula and (A2) the full enumeration are equal as
  fractions. It was 100,901 / 108,000 = 93.426852 % (SR-2, step 83).
- **Every three of a kind pays exactly 0.1** (Q38). Four and five: **PIC1 3 / 8, PIC2 = PIC3 = PIC4
  1.5 / 4, the five royals 0.5 / 1.** §8.5's structure is kept (PIC1 alone at the top, the three
  pictures identical, the five royals identical), so the paytable popup's pages are unchanged
  (`client/test/paytable.test.ts`'s grouping test still passes); PIC1 × 5 = 8 is the largest pay.
- **New reels, even ones:** 17 / 19 / 19 / 11 / 11 long; every paying symbol has the same number of
  copies on a reel except PIC1 (half as many on reels 1–3); two wilds on each of reels 2–5, none on
  reel 1. Step 83's uneven reels (Q30) are gone.
- **Hit frequency 2,055 / 6,137 = 33.4854 %** (one spin in three), **volatility 2.3167** (was 3.1967),
  **largest possible win 53.3×** (was 144×). 12.1962 % of spins win less than the stake, 0.9241 %
  exactly the stake, 20.3652 % more.
- **Monte Carlo through the real engine, seed 20261213:** 1,000,000 spins **PASS** (−1.43 SE); the
  final 10,000,000 spins **PASS** (−0.15 SE). Can-fail proof (9 × 3 from 0.1 to 0.2 in memory) at
  10,000,000: **shown**. `--exhaustive` not run: (A) and the Monte Carlo agree.
- **Provenance notes rewritten** in `paytable.json` (and its `consumers` note: §9.3's ceiling is now
  50 × 8 = 400, was 2,500) and `reelStrips.json` (and its `stripLengths` note); every old text is kept
  word for word after a SUPERSEDED marker. The report `tools/sim/reports/synth-run-rtp.md` is rewritten
  with SR-3 as the headline and SR-2 and SR-1 as history.
- **FOUND, for the backend:** `pnpm golden` stops with `golden: spin 0 event 0 mult is 0.1, which is
  not a safe integer.` Its `int()` refuses a decimal `mult`; step 85 made decimals legal but had no
  decimal pay to meet. The live path is not affected (the engine, the service, the platform and the
  client handle `mult: 0.1`; I searched every reader of `mult`). The maths hash was computed with the
  file's own `mathsHash()`: `93d8e13d…6902`.
- **Not done, deliberately:** `betLevels.json`, `paylines.json`, `symbols.json`, `config.json`
  untouched (the brief), although `betLevels.json`'s provenance now quotes the old ceiling (open
  question 3); no edit outside my paths; no Viking Raid number; every run local and in-process (Q14).
  To choose the design I ran throwaway scripts in this session's scratchpad (outside the repository)
  that call the simulator's own `lineFormula` and `enumerate`; nothing from them is in the tree, and
  every figure below was re-measured with `pnpm sim` or is the line formula's exact arithmetic.

## Before → after (exact figures, from the enumeration)

| | SR-2 (step 83, live today) | SR-3 (step 86) |
|---|---|---|
| RTP | 100,901 / 108,000 = 93.426852 % | **695,000 / 742,577 = 93.592988 %** |
| hit frequency (a spin wins anything) | 18.7685 % (1 in 5.33) | **33.4854 %** (1 in 2.99) |
| no win | 81.2315 % | **66.5146 %** |
| a win LESS than the stake (above 0×, under 1×) | 0 % (the smallest pay was 1×) | **12.1962 %** |
| exactly the stake (1×) | 3.5989 % | **0.9241 %** |
| MORE than the stake (over 1×) | 15.1696 % | **20.3652 %** |
| volatility (SD of win ÷ total bet) | 3.1967 | **2.3167** (−27.5 %) |
| largest possible win | 144× (2 combinations) | **53.3×** (1 combination) |
| spins paying 20× or more | 0.5810 % | **0.0860 %** |
| stop combinations | 172,800,000 (30 × 60 × 60 × 40 × 40) | **742,577** (17 × 19 × 19 × 11 × 11) |
| §9.3's maxTotalMultiplier | 50 × 50 = 2,500 | **50 × 8 = 400** |

Of the winning spins, **36.42 %** return less than the stake (a 0.1× or 0.2× "win" that is still a
loss on the spin), 2.76 % exactly the stake and **60.82 %** more. Where the return comes from: three of
a kind 15.70 points (16.78 % of the return), four of a kind 40.56 (43.34 %), five of a kind 37.33
(39.89 %).

## The owner's preferences: met, and what they cost

| preference | result |
|---|---|
| a high symbol's five of a kind about 3×–4× | **met**: PIC2–PIC4 × 5 = 4× (the top of his range) |
| PIC1 × 5 allowed to be larger | 8× (twice a picture's), the largest pay |
| royals' four of a kind below 1× | **met**: 0.5× |
| royals' five of a kind at or below about 1× | **met**: 1× (a royal line never pays more than the stake) |
| high symbols clearly above low ones | at four of a kind a picture pays 3 times a royal and PIC1 6 times; at five, 4 and 8 times |
| lower volatility than 3.1967 | **met**: 2.3167 |
| more, smaller wins | 33.49 % of spins win (was 18.77 %); the largest win is 53.3× (was 144×) |
| not a pay line on nearly every spin | two spins in three pay nothing; with the same counts spread apart it would be 61.27 % (below) |
| hit frequency proposed, with a reason | **33.49 %, one spin in three**: nearly double today's, the "more wins" he asked for, and the example the lead gave in Q38; low enough that most spins still show no line |

**No numeric preference was missed.** The cost is in how the reels LOOK, and it is real:

- **Wilds are in view often:** on reels 4 and 5 a WILD shows on 6 of the 11 stops (55 %), on reels 2
  and 3 on 6 of 19. Short reels with two wilds each are what make four and five of a kind common
  enough for 4× and 1× to carry the return.
- **The strips are short** (11 to 19 symbols), so a spinning reel repeats quickly.
- **Reels 1–3 are built from the same four pairs** (PIC2 + A, PIC3 + K, PIC4 + Q, 10 + 9, laid X Y X Y),
  so a window often shows one symbol on its top and bottom rows. This is what brings the hit frequency
  from 61 % to 33 % at the same RTP: when the three reels stop on the same pair many lines win at once,
  otherwise none does.
- **A single spin can still pay much more than 4×**, because lines stack: 1.50 % of spins pay 10× or
  more and the largest is 53.3× (thirteen PIC4 × 5 lines at once).

The alternatives and their costs are open questions 1 and 2.

## Files changed

All inside my paths (`games/*/math/**`, `tools/sim/**`, this note). Checked against `git status`:
the other modified files in the tree are other sessions' (steps 84–85) and were not touched.

| file | new / changed | explanation |
|---|---|---|
| `games/synth-run/math/paytable.json` | changed | **Values:** all 27 entries (table below). **`provenance`:** a new opening (the owner's words Q36 b, Q39 b, Q38, Q40 a, Q29 a, Q32; the new values; the exact RTP, hit frequency, volatility, largest win and stake shares; the share of the return by run; why these values; the last move, PIC1 × 5 from 12 to 8, 95.774580 % → 93.592988 %, exactly 2.1816 points), then the step-83 text verbatim after "SUPERSEDED" (which itself carries the step-09 text). **`consumers`:** the ceiling is now 50 × 8 = 400 (top bet bound 22,517,998,136,852), then the old text verbatim after SUPERSEDED. `note`, `whyEveryEntryIsWritten`, `whyWildIsAbsent` unchanged and still true. **Otherwise:** the game keeps paying at least the stake on every win (Q38 not met), and `consumers` would state a ceiling of 2,500 that the code no longer computes. |
| `games/synth-run/math/reelStrips.json` | changed | **`base`:** five new strips, 17 / 19 / 19 / 11 / 11 (counts and order below). **`stripLengths`:** a step-86 paragraph, then the step-83 text verbatim after SUPERSEDED. **`provenance`:** why step 83's strips went (40.34 % at 0.1 threes; × 2.45 pays to hold the band), the even-reel design and its three measured choices, the cost (wilds in view, short strips), the figures, then the step-83 text verbatim. **`note` and `theRuleThatIsLoadBearing` unchanged** and still true (no wild on reel 1; two on each of reels 2–5). **Otherwise:** at 0.1 threes the step-83 strips return 40.34 %. |
| `tools/sim/test/crosscheck.test.ts` | changed | (1) **The 200,000-spin engine/scorer comparison now works in hundredths** (`independentScorerInHundredths`, the engine's coins × 100 ÷ bet). Otherwise it fails on float sums, exactly as the backend's parity test now does ("independentScorer 1724999.9999999998"). (2) **New test: the owner's hard requirements on the real files**: every × 3 is 0.1, rows strictly increase, PIC2 = PIC3 = PIC4, royals identical, pictures above royals, PIC1 × 5 the largest, exact RTP 695,000 / 742,577 inside 93 %–94 %. (3) `[0,0,0,0,0]`: the new windows, still a loss for the same kind of reason. (4) The largest-win test compares in hundredths (53.3 × 100,000 is not exactly 5,330,000 in a float). (5) **SR-2's hand-worked cases replaced by SR-3's** (worked by hand first, grids below; in hundredths): the largest win, PIC1 × 5 on the top row, the smallest win (one A × 3 = 0.1×), the wraparound, no win, the canonical `[5,4,7,6,2]`, and the wild-completed PIC1 × 5 on line 1 (8×). |
| `tools/sim/reports/synth-run-rtp.md` | changed | Rewritten with SR-3 as its headline: the changes, the design reasoning and the order-versus-hit-frequency table, method (unchanged, plus step 85's unit), (A), (B) at 1,000,000 and 10,000,000, the can-fail proof, the golden finding, the commands. **SR-2's figures are kept** as "History: SR-2" (its pays, strip counts, exact figures, bands, Monte Carlo runs, the FAIL and how it was settled, its can-fail proof), and SR-1's section unchanged. |
| `docs/handoffs/2026-12-15-mathematician-SR-3.md` | new | This note: the session's required handoff, in the agents' shared folder. |

Not touched: `betLevels.json`, `symbols.json`, `paylines.json`, `config.json`, `tools/sim/*.ts` (the
simulator's code needed no change: step 85 already measures decimal pays), `exact.test.ts`,
`decimal.test.ts`, `prng.test.ts`, `tools/sim/tsconfig.json`.

## The paytable, old → new (× the total bet)

| symbol | 3 of a kind | 4 of a kind | 5 of a kind |
|---|---|---|---|
| PIC1 | 5 → **0.1** | 12 → **3** | 50 → **8** |
| PIC2, PIC3, PIC4 | 2 → **0.1** | 5 → **1.5** | 20 → **4** |
| A, K, Q, 10, 9 | 1 → **0.1** | 3 → **0.5** | 7 → **1** |

At the default bet of 100,000: a three of a kind pays 10,000; a royal's four 50,000 and five 100,000;
a picture's four 150,000 and five 400,000; PIC1's four 300,000 and five 800,000.

## The strips (positions from 0)

```
reel 1 (17)  PIC2 A PIC2 A PIC3 K PIC3 K PIC4 Q PIC4 Q 10 9 10 9 PIC1
reel 2 (19)  PIC4 Q PIC4 Q WILD 10 9 10 9 PIC1 PIC2 A PIC2 A WILD PIC3 K PIC3 K
reel 3 (19)  PIC3 K PIC3 K WILD PIC2 A PIC2 A PIC1 10 9 10 9 WILD PIC4 Q PIC4 Q
reel 4 (11)  WILD PIC1 PIC4 Q PIC3 K WILD PIC2 A 10 9
reel 5 (11)  WILD PIC2 9 PIC1 A Q WILD PIC3 10 PIC4 K
```

| copies | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
|---|---|---|---|---|---|
| PIC1 | 1 | 1 | 1 | 1 | 1 |
| each of PIC2, PIC3, PIC4, A, K, Q, 10, 9 | 2 | 2 | 2 | 1 | 1 |
| WILD | 0 | 2 | 2 | 2 | 2 |
| length | 17 | 19 | 19 | 11 | 11 |

Wilds: reels 2–3 at positions 4 and 14, reels 4–5 at 0 and 6, so no window shows two.

## Why this design (the full reasoning is in the two provenance notes and the report)

1. **At 0.1 the threes cannot carry the return** (16.78 % of it), so four and five of a kind must,
   at the owner's modest pays. On reels 4 and 5, 11 long with two wilds, the cell under a line is that
   line's symbol or a wild 3 times in 11, so a run of three becomes four 3 in 11 and five 9 in 121.
2. **Even reels**: the pays alone decide what a symbol is worth; PIC1 is half as common on reels 1–3.
3. **The order sets the hit frequency, not the RTP.** Measured with these counts and pays:

| order of reels 1–3 | hit frequency | volatility | largest win |
|---|---|---|---|
| copies spread apart | 61.27 % | 1.9484 | 23.6× |
| pairs, different on each reel | 44.74 % | 2.1377 | 40.4× |
| **the same pairs on each reel (built)** | **33.4854 %** | **2.3167** | **53.3×** |

4. **The pays last.** The first pays (PIC1 0.1 / 3 / 12) gave 711,200 / 742,577 = 95.774580 %, above
   the band; PIC1 × 5 from 12 to 8 moved it by exactly 50 × 4 × 81 / 742,577 = 2.1816 points to
   93.592988 %, close to the middle of the band and with a smaller top pay.

The line formula, worked by hand (c = copies on reel 1, m = copies + wilds on reels 2–5; per line, out
of 742,577):

```
each of the 8 symbols with 2 copies:  ×3 = 2·4·4·8·11 = 2,816   ×4 = 2·4·4·3·8 = 768   ×5 = 2·4·4·3·3 = 288
PIC1:                                  ×3 = 1·3·3·8·11 =   792   ×4 = 1·3·3·3·8 = 216   ×5 = 1·3·3·3·3 =  81
one line's pay = 0.1·(8·2,816 + 792) + 5·(768·0.5 + 288·1) + 3·(768·1.5 + 288·4) + (216·3 + 81·8)
               = 2,332 + 3,360 + 6,912 + 1,296 = 13,900
RTP = 50 × 13,900 / 742,577 = 695,000 / 742,577 = 93.592988 %
```

## The checks (pasted)

**`pnpm math:validate`**: `35 rules checked, all pass.` (R5 no adjacent repeats including the wrap, R6
no WILD on reel 1, R7 WILD on reels 2–5, P6, P7, C1 and C2 among them.)

**`pnpm sim`** (1,000,000 spins, seed 20261213):

```
- stop combinations: 742,577 (17 × 19 × 19 × 11 × 11)
- RTP = 50 lines × 13,900 / 742,577 = 695,000 / 742,577 = **93.592988 %**
- RTP = 695,000 / 742,577 = **93.592988 %**
- (A1) and (A2) equal EXACTLY (as fractions): **yes**
- hit frequency (any win > 0) = 2,055 / 6,137 = **33.4854 %** (one spin in 2.986)
- volatility (standard deviation of win ÷ total bet, exact) = **2.3167**
- largest possible win = 53.3× the total bet, in 1 of the 742,577 combinations; the first, in enumeration order, at stops [8, 2, 13, 0, 9]
- the stake back exactly (1×) 0.9241 % · MORE than the stake (over 1×) 20.3652 % of spins
| above 0× and under 1× | 12.1962 % | 90,566 | 6.09 % |
- spins N = 1,000,000 · seed 20261213 · bet level 0 (total bet 100,000 coins)
- time: 4.0 s (251,348 spins a second) · node v22.17.1 · win32-x64
- RTP = **93.9257 %** · standard error 0.2322 % · 99 % interval [93.3276 %, 94.5237 %] (mean ± 2.5758 × SE)
- hit frequency = **33.5243 %** · 99 % interval [33.4027 %, 33.6459 %]
- volatility (sample standard deviation of win ÷ total bet) = **2.3217**
- largest win seen = 53.3× the total bet, first at stops [8, 2, 13, 0, 9]
**PASS**: (A) = 93.5930 % lies inside (B)'s 99 % interval [93.3276 %, 94.5237 %]; the difference is -1.43 standard errors (the limit is ±2.58).
```

The share of the RTP by three / four / five of a kind is the sum of the 27-row table `pnpm sim`
prints: 15.7021 / 40.5616 / 37.3296 points (exactly 2,332 / 6,024 / 5,544 of 13,900).

**The final run, `pnpm sim --spins 10000000`: PASS.**

```
- spins N = 10,000,000 · seed 20261213 · bet level 0 (total bet 100,000 coins)
- time: 39.5 s (252,886 spins a second) · node v22.17.1 · win32-x64
- RTP = **93.6040 %** · standard error 0.0733 % · 99 % interval [93.4152 %, 93.7927 %] (mean ± 2.5758 × SE)
- hit frequency = **33.4802 %** · 99 % interval [33.4418 %, 33.5187 %]
- volatility (sample standard deviation of win ÷ total bet) = **2.3172**
- largest win seen = 53.3× the total bet, first at stops [8, 2, 13, 0, 9]
**PASS**: (A) = 93.5930 % lies inside (B)'s 99 % interval [93.4152 %, 93.7927 %]; the difference is -0.15 standard errors (the limit is ±2.58).
```

The interval is mean ± 2.5758 × SE, SE = sample SD / √N, N = 10,000,000 (the normal approximation).

**Can-fail proof, `pnpm sim --spins 10000000 --change 9:3:0.2`** (in memory only):

```
- predicted shift = 50 lines × (0.2 − 0.1) × 2,816 / 742,577 = **+1.8961 %**
- RTP = 50 lines × 14,181.6 / 742,577 = 37,320 / 39,083 = **95.489087 %**
**FAIL**: (A') = 95.4891 % lies OUTSIDE (B)'s 99 % interval [93.4152 %, 93.7927 %]; the difference is +25.73 standard errors (the limit is ±2.58).
- RTP = **95.5016 %** · standard error 0.0737 % · 99 % interval [95.3119 %, 95.6913 %] (mean ± 2.5758 × SE)
- (B') − (B), same seed, same stops = 1.8976 % (predicted 1.8961 %)
**PASS**: (A') = 95.4891 % lies inside (B')'s 99 % interval [95.3119 %, 95.6913 %]; the difference is -0.17 standard errors (the limit is ±2.58).
Can-fail proof: **shown** (the check failed on the change, and both methods moved together)
```

**`pnpm sim:test`**: `# tests 33 · # pass 33 · # fail 0` (was 32; +1, the owner's hard requirements).

**`pnpm golden`: STOPS, both hashes move.**

```
Error: golden: spin 0 event 0 mult is 0.1, which is not a safe integer.
  §9.1: money and offsets are whole numbers. A non-integer here would be hashed as
  whatever text this Node prints for it, and the golden's whole value is that it
  does not depend on that.
```

The maths hash, from `golden.ts`'s own `mathsHash()` called unchanged from a scratch script:
**`93d8e13dbbdca827f6180532a944b096ef6ccc8ca39fd127c0c7128b37e56902`** (recorded:
`6d1797ee…2bcc`). It moves again if any text in the math folder changes (open question 3). The spin
hash: not computable until the backend's fix below; it will differ from `a0531e79…b07a` (the strips
and pays changed every spin, and the fix changes how `mult` is written).

**Other owners' suites, run to list what the new maths breaks (nothing edited):**

| suite | result | the failures |
|---|---|---|
| `pnpm --filter @game/synth-run-service test` | 9 / 18 | 7, 8: the golden (`mult` 0.1). 11, 17, 18: **float only**, e.g. "service 1725000, scoreStops 1725000, independentScorer 1724999.9999999998": the service and the engine agree; the test multiplies a decimal sum. 12, 13, 15, 16: the hand-picked stops of step 83's strips. |
| `pnpm --filter @rfs/math-engine test` | 51 / 59 | 38 (strip lengths), 39 (the tuned paytable), 42 ([5,4,7,6,2]'s grid), 44, 45, 46 (the worked spin), 48 (§9.3: maxMult 50), 49 (the FINDING's cells). |
| `pnpm --filter @rfs/client test` | 35 / 36 | 6: PIC1 × 5 at 100,000 is now '800,000' (was '5,000,000'). The grouping test (pages unchanged) passes. |

**The gate:** not run as `pnpm gate`; the lead session's snapshot check is the gate result (step 78).

## Open questions for the owner

1. **The hit frequency: one spin in three (as built), or more often?** The RTP and every pay stay the
   same in all three; only the order of reels 1–3 changes (measured):
   - (a) **33.49 %** (built): volatility 2.3167, largest win 53.3×, 12.20 % of spins win less than the
     stake;
   - (b) 44.74 %: pairs that differ from reel to reel; volatility 2.1377, largest 40.4×;
   - (c) 61.27 %: each symbol's copies spread apart; volatility 1.9484, largest 23.6×, but 36.22 % of
     spins show a line that pays less than the stake: the "pay line on nearly every spin" he said he
     does not want.

   **Recommendation: a.** It nearly doubles today's 18.77 % ("more wins") while two spins in three still
   show nothing, and its volatility is still 27.5 % below today's.
2. **Wilds in view on most spins (reels 4 and 5: 6 of 11 stops) and short, repeating strips: accept?**
   - (a) accept: it is what lets a picture's five of a kind be 4× and a royal's 1×;
   - (b) reels 4 and 5 as long as reels 2 and 3 (19: two copies of each symbol, PIC1 one, two wilds;
     a wild in view on 6 of 19 stops): to hold 93.5 % every four and five pay must be × 1.41
     (computed with the line formula, exact for the RTP; not built): a picture's five of a kind about
     5.6×, a royal's about 1.4× (ABOVE the stake, against Q32's "below the bet"), PIC1 × 5 about 11×;
     hit frequency and volatility not measured for that layout;
   - (c) only reel 5 at 19: pays × 1.08 (a royal's five about 1.08×, a picture's about 4.3×).

   **Recommendation: a.** Only (a) keeps every pay inside his numbers.
3. **`betLevels.json`'s provenance now states the old ceiling** ("10,000,000 × 50 lines × 50 (PIC1 five
   of a kind) = 2,500 × 10,000,000 = 25,000,000,000"; "the top bet may not exceed
   3,602,879,701,896"). The brief said not to change that file, so it is untouched and these sentences
   are now false (the code computes 400 and 22,517,998,136,852 from the files; nothing breaks).
   - (a) the mathematician appends one step-86 sentence (the old text kept), IN THIS STEP, before the
     backend records `golden.json`, so the maths hash moves once: "STEP 86 (SR-3): PIC1 × 5 is now 8,
     so the ceiling is 10,000,000 × 50 lines × 8 = 400 × 10,000,000 = 4,000,000,000 coins, and with
     the current paytable the top bet may not exceed 22,517,998,136,852 (9,007,199,254,740,991 ÷ 400,
     rounded down); the 2,500 and 3,602,879,701,896 above were for PIC1 × 5 = 50.";
   - (b) leave the file stale and correct only ARCHITECTURE §9.3/§9.4 (the lead's);
   - (c) leave both.

   **Recommendation: a**, in step 86, because a later fix would move the maths hash a second time.

## What the next agent needs

### The backend: `games/synth-run/service/test/golden.ts`, `golden.json`, `parity.test.ts`

**`golden.ts` (blocks `pnpm golden` and tests 7–8).** `lineFor` hashes `int(e.mult, …)`, which throws
on 0.1. Proposed: hash the multiplier as whole HUNDREDTHS of the total bet, exact or refused, the
simulator's unit (`tools/sim/maths.ts` `payInHundredths`):

```ts
/** A multiplier as whole HUNDREDTHS of the total bet (step 86: pays are decimals, Q39 b) — or a throw. */
function hundredths(value: unknown, what: string): string {
  const h = typeof value === 'number' ? Math.round(value * 100) : NaN;
  if (typeof value !== 'number' || !Number.isSafeInteger(h) || Math.abs(value * 100 - h) > 1e-9) {
    throw new Error(`golden: ${what} is ${JSON.stringify(value)}, not a whole number of hundredths.`);
  }
  return String(h);
}
// in lineFor:  hundredths(e.mult, `${at} mult`),   (was int(e.mult, …))
// header line 19:  event = type:line:symbol:count:mult×100:r.c;r.c;r.c:win
```

It keeps the header's promise (no platform-dependent float text is hashed) and refuses a pay finer
than 0.01×, as the simulator does. `win` stays `int()`: the engine rounds it to a whole coin. Then
re-record `golden.json` (after the owner accepts the note texts and open question 3). This is a format
choice for the lead to confirm (proposed decision below).

**`parity.test.ts`, `difference()` (tests 11, 17, 18).** Compare in hundredths, as my step-85 note
foresaw:

```ts
const PLAIN = independentScorerInHundredths(MATHS);           // and changedPlain likewise
const indTotal = (ind.total * out.totalBet) / 100;            // exact: C2 makes every h × bet divisible by 100
const indLine = (ind.lines[l] * out.totalBet) / 100;
```

**`MIN_WINNING`:** the hit frequency is now 2,055 / 6,137 = 33.4854 %, so 100,000 spins expect about
33,485 winners, give or take about 149. `SPINS / 8` (12,500) still holds; `SPINS / 4` (25,000, about 57
standard deviations below) would guard more closely. Update its comment either way.

**The edge cases**, each worked by hand from `reelStrips.json` and asserted line by line in
`tools/sim/test/crosscheck.test.ts`:

1. **PIC1 five of a kind, no wild, line 2 (top row): stops `[16, 9, 9, 1, 3]`.** Rows 0–2:
   `PIC1 PIC1 PIC1 PIC1 PIC1 / PIC2 PIC2 10 PIC4 A / A A 9 Q Q`. Reel 1 wraps (strip[16], [0], [1]).
   Line 2 pays PIC1 × 5 = **8** (`e.mult === MATHS.paytable.PIC1['5']` still holds); no other line
   passes reel 3. The spin pays 8× in all.
2. **Wilds complete PIC1 × 5 on line 1 (middle row): stops `[15, 3, 3, 5, 5]`.** Reel 1 stop 15 shows
   9, PIC1, PIC2 (PIC1 is strip[16], reel 1's only PIC1); reel 2 stop 3 shows Q, WILD, 10 (WILD at 4);
   reel 3 stop 3 K, WILD, PIC2 (WILD at 4); reel 4 stop 5 K, WILD, PIC2 (WILD at 6); reel 5 stop 5 Q,
   WILD, PIC3 (WILD at 6). Line 1 reads PIC1 WILD WILD WILD WILD, count 5, mult 8.
3. **No win: stops `[0, 0, 0, 0, 0]`** (unchanged). Reel 1 shows PIC2 A PIC2; reel 2 shows PIC4 Q PIC4:
   no shared symbol and no wild. Comment only.
4. **The largest possible win: stops `[8, 2, 13, 0, 9]`, 53.3× the total bet**, on 1 of the 742,577
   combinations. **18 lines win**, so `>= 10` holds. Assert `out.totalWin === (5330 * out.totalBet) / 100`
   (an exact integer; `53.3 * out.totalBet` is not, in a float). Grid and lines: "The worked spin" below.
5. **Wraparound: stops `[16, 18, 18, 10, 10]`**, the last stop of each reel. Rows 0–2:
   `PIC1 K Q 9 K / PIC2 PIC4 PIC3 WILD WILD / A Q K PIC1 PIC2`. The existing check (row 1 is
   `STRIPS[reel][0]`) holds as written. It pays **0** (reel 1 {PIC1, PIC2, A}, reel 2 {K, PIC4, Q},
   no wild); the comment "it pays 4×" must go.

The can-fail test (`withPay(MATHS, '9', 3, 2)`) still works (9 × 3 is now 0.1); its comment should say
"from 0.1 to 2", or use `0.2` to match the report's change.

### The lead: `packages/math-engine/test/realData.test.ts`

**The worked spin, to replace `[12, 21, 2, 10, 4]`: stops `[8, 2, 13, 0, 9]`, the largest possible win,
53.3× = 5,330,000 at 100,000.** It shows decimal pays (0.1, 0.5) next to whole ones (4) on one spin.

```
reel 1 offset  8 → positions  8, 9,10 = PIC4  Q     PIC4
reel 2 offset  2 → positions  2, 3, 4 = PIC4  Q     WILD
reel 3 offset 13 → positions 13,14,15 = 9     WILD  PIC4
reel 4 offset  0 → positions  0, 1, 2 = WILD  PIC1  PIC4
reel 5 offset  9 → positions  9,10, 0 = PIC4  K     WILD     (wraps)

on screen:  row 0   PIC4  PIC4  9     WILD  PIC4
            row 1   Q     Q     WILD  PIC1  K
            row 2   PIC4  WILD  PIC4  PIC4  WILD
```

`out.grid` (reel by reel): `[['PIC4','Q','PIC4'], ['PIC4','Q','WILD'], ['9','WILD','PIC4'],
['WILD','PIC1','PIC4'], ['PIC4','K','WILD']]`.

| line | rows | reads | run | mult | coins at 100,000 |
|---|---|---|---|---|---|
| 1 | [1,1,1,1,1] | Q Q WILD PIC1 ✗ | 3 | 0.1 | 10,000 |
| 3 | [2,2,2,2,2] | PIC4 WILD PIC4 PIC4 WILD | 5 | 4 | 400,000 |
| 8 | [0,0,1,2,2] | PIC4 PIC4 WILD PIC4 WILD | 5 | 4 | 400,000 |
| 9 | [2,2,1,0,0] | PIC4 WILD WILD WILD PIC4 | 5 | 4 | 400,000 |
| 11 | [1,2,1,0,1] | Q WILD WILD WILD K ✗ | 4 | 0.5 | 50,000 |
| 18 | [0,0,2,0,0] | PIC4 PIC4 PIC4 WILD PIC4 | 5 | 4 | 400,000 |
| 20 | [0,2,2,2,0] | PIC4 WILD PIC4 PIC4 PIC4 | 5 | 4 | 400,000 |
| 25 | [2,0,2,0,2] | PIC4 PIC4 PIC4 WILD WILD | 5 | 4 | 400,000 |
| 26 | [0,2,1,0,2] | PIC4 WILD WILD WILD WILD | 5 | 4 | 400,000 |
| 27 | [2,0,1,2,0] | PIC4 PIC4 WILD PIC4 PIC4 | 5 | 4 | 400,000 |
| 29 | [0,2,1,2,0] | PIC4 WILD WILD PIC4 PIC4 | 5 | 4 | 400,000 |
| 33 | [1,2,1,2,1] | Q WILD WILD PIC4 ✗ | 3 | 0.1 | 10,000 |
| 38 | [0,0,1,1,2] | PIC4 PIC4 WILD PIC1 ✗ | 3 | 0.1 | 10,000 |
| 40 | [0,0,2,2,2] | PIC4 PIC4 PIC4 PIC4 WILD | 5 | 4 | 400,000 |
| 47 | [1,2,1,0,0] | Q WILD WILD WILD PIC4 ✗ | 4 | 0.5 | 50,000 |
| 48 | [2,2,1,2,2] | PIC4 WILD WILD PIC4 WILD | 5 | 4 | 400,000 |
| 49 | [0,0,1,0,0] | PIC4 PIC4 WILD WILD PIC4 | 5 | 4 | 400,000 |
| 50 | [2,0,1,0,2] | PIC4 PIC4 WILD WILD WILD | 5 | 4 | 400,000 |
| | | | | **53.3** | **5,330,000** |

Every other line stops at a run of 1 or 2 (reel 1's Q lines need reel 2's row 1 or 2; its PIC4 lines
need reel 2's row 0 or 2, then reel 3's row 1 or 2). **The three straight lines only:** line 1
(`{ type: 'lineWin', line: 1, symbol: 'Q', count: 3, mult: 0.1, cells: [[0,1],[1,1],[2,1]], win: 10000 }`)
and line 3 (`{ type: 'lineWin', line: 3, symbol: 'PIC4', count: 5, mult: 4, cells:
[[0,2],[1,2],[2,2],[3,2],[4,2]], win: 400000 }`); line 2 (PIC4 PIC4 9) stops at 2. Subtotal
**410,000**, two events. Fifty lines: **5,330,000, 18 events**; line 49 keeps the old test's point (a
wild-assisted five of a kind on a line that is not a straight row): cells
`[[0,0],[1,0],[2,1],[3,0],[4,0]]`, mult 4.

Everything else in `realData.test.ts`:

- test 38: `[30, 60, 60, 40, 40]` → **`[17, 19, 19, 11, 11]`**.
- test 39: the tuned table → **PIC1 0.1 / 3 / 8, PIC2–PIC4 0.1 / 1.5 / 4, royals 0.1 / 0.5 / 1**
  ("the one step 86 retuned"). `assert.notDeepEqual(REAL_PAYTABLE, PAYTABLE)` still holds.
- the canonical stops `[5, 4, 7, 6, 2]`: **`HAND_TRACED_GRID` = `[['K','PIC3','K'], ['WILD','10','9'],
  ['PIC2','A','PIC1'], ['WILD','PIC2','A'], ['9','PIC1','A']]`**. Still a loss on all fifty lines, for a
  new reason: reel 2's top row is a WILD, so lines through it reach a run of 2 (line 2: K WILD PIC2 →
  2); reel 3 shows {PIC2, A, PIC1}: neither of reel 1's {K, PIC3} and no wild, so none reaches 3. The
  straights: line 1 PIC3 10 → run 1; line 2 K WILD PIC2 → run 2; line 3 K 9 → run 1. The assertions
  `[...reel2].filter((s) => reel1.has(s))` = `['10']` and `!reel2.has(WILD)` become
  `assert.ok(reel2.has(WILD))`, `assert.deepEqual([...reel3].filter((s) => reel1.has(s)), [])`,
  `assert.ok(!reel3.has(WILD))`.
- the FINDING (test 49): `framed` = **`['PIC3', '10', 'A']`** (was `['PIC2', '10', 'A']`): still three
  different symbols, no wild, total 0.
- "sums to its lines": `assert.equal(e.win, e.mult * BET)` passes at 100,000 for 0.1, 0.5 and 4, but
  should read `Math.round(e.mult * BET)`, the engine's own rule, so it cannot fail on a float at another
  bet.
- the window test's name: 17 + 19 + 19 + 11 + 11 = **77** windows.
- §9.3's test: `maxMult` **8** (was 50); comment `50 × 8 × 10,000,000 = 4,000,000,000`.

### The frontend: `client/test/paytable.test.ts`

Line 62: PIC1 × 5 at 100,000 = 8 × 100,000 = **'800,000'**. Line 63: 9 × 3 at 10,000,000 =
0.1 × 10,000,000 = **'1,000,000'**. The comment: "PIC1 × 5 = 8 × 100,000; 9 × 3 = 0.1 × 10,000,000
(step 86's pays)". The grouping test is unchanged (PIC1 8; PIC2–PIC4 4; the royals 1).

### The release (the lead)

The Lambda must be redeployed for the new maths, with nobody playing (Q28 a, Q31 a): a browser that
entered Synth Run before the deploy holds the old 30 / 60 / 60 / 40 / 40 strips and would draw the
wrong symbols (the money stays right). Production plays the step-83 maths until then.

## Proposed changes to lead-owned files

1. **`packages/math-engine/test/realData.test.ts`**: everything under "The lead" above.
2. **`ARCHITECTURE.md`:**
   - §8.1: "its strips are now 30, 60, 60, 40 and 40 long, and reels 1, 2 and 3 each favour different
     symbols" → add "**Step 86 (2026-12-15):** 17, 19, 19, 11 and 11, even reels (each paying symbol
     the same number of copies, PIC1 half on reels 1–3), reels 1–3 built from the same four pairs".
     "Reels 2–5 each contain two" stays true.
   - §8.5: the table → **0.1 / 3 / 8 · 0.1 / 1.5 / 4 · 0.1 / 0.5 / 1**, with a line that step 83's
     table (5/12/50, 2/5/20, 1/3/7) and the original are history; exact RTP 695,000 / 742,577 =
     93.592988 %; "PIC1 × 5 stays 50, so §9.3's ceiling … does not move" and "Every win is still at
     least the whole total bet (the lowest pay is 1)" are no longer true (keep as history).
   - §9.3: `maxTotalMultiplier = 50 lines × 8 (PIC1 five of a kind) = 400` → `maxBet must be under
     22,517,998,136,852` (≈ 22.5 trillion). §9.4 (line 1165): `10,000,000 × 400 = 4,000,000,000`.
   - §12.2: a step-86 paragraph: the worked spin is now `[8,2,13,0,9]`, 5,330,000 at 100,000 on 18
     lines; at `[5,4,7,6,2]` the three middle-row cells read `PIC3 10 A`. If the example block is
     refreshed: `reelStops: [8, 2, 13, 0, 9], totalWin: 5330000, balanceAfterBet: 51180000, balance:
     56510000`, events e.g. line 1 `Q × 3, mult 0.1, win 10000` and line 11 `Q × 4, mult 0.5, cells
     [[0,1],[1,2],[2,1],[3,0]], win 50000`.
   - §18 quick reference: "Strips 30 / 60 / 60 / 40 / 40 (step 83)" → **"17 / 19 / 19 / 11 / 11
     (step 86)"**.
   - Appendix B: the strips and the count table above (the step-83 strips kept below as history, as
     step 83 did for step 09's).
3. **`ERRATA-design-brief.md`:** §5's `maxBet × 2,500` / "under 3.6 trillion" / "50 lines × 50" →
   400 / under 22,517,998,136,852 / 50 lines × 8 (step 86); §6.2's R6 figures (below); line 204 a
   step-86 sentence (the new pays and 93.592988 %).
4. **`tools/math-validate/index.ts`** (no rule changes; the validator passes as it is):
   - R6's figures, recomputed from the new `paytable.json`: `A[4] + sum(other eight [3])` =
     0.5 + 8 × 0.1 = **1.3×** (was 18×); `sum(all nine [5])` = 8 + 3 × 4 + 5 × 1 = **25×** on one line
     (was 145×); × 50 lines = **1,250×** (was 7,250×). Paired with ERRATA §6.2.
   - L1's message: "50 lines × 50 for PIC1 five-of-a-kind = a 2,500× cap" → "50 lines × 8 … = a 400×
     cap".
   - C1's message: "just under 3,602,879,701,896" → "just under 22,517,998,136,852" (÷ 400 is
     22,517,998,136,852.48; the old figure was the same rounding down of ÷ 2,500).
5. **`packages/contracts/src/index.ts`** (comments only): `LineWinEvent`'s example → line 11 of
   `[8,2,13,0,9]`: `{ type: "lineWin", line: 11, symbol: "Q", count: 4, mult: 0.5, cells:
   [[0,1],[1,2],[2,1],[3,0]], win: 50000 } // 0.5 × 100,000`, reading `Q WILD WILD WILD K` (a decimal
   pay and three wilds substituting); `SlotSpinOutcome`'s `reelStops: [8,2,13,0,9], totalWin: 5330000`;
   `SpinResult`'s `totalWin: 5330000, balanceAfterBet: 51180000, balance: 56510000`.
6. **Stale comments, none breaking anything:** `packages/math-engine/src/index.ts` lines 55 and 94 ("30,
   60, 60, 40 and 40") → 17, 19, 19, 11, 11; `games/synth-run/service/src/spin.ts` line 68 (the
   backend's); `tools/assetgen/mock.py` draws `mock-game.png` from the strips at `[5,4,7,6,2]` and would
   now draw K PIC3 K / WILD 10 9 / PIC2 A PIC1 / WILD PIC2 A / 9 PIC1 A.
7. **`CLAUDE.md`'s "Current step" line** (the lead's, at the end of the step).

## Proposed decisions lines (for `docs/decisions.md`, the lead's)

- **2026-12-15 · Step 86 (SR-3) · Synth Run retuned to 695,000 / 742,577 = 93.592988 % exact**, inside
  93 %–94 % (Q29), every three of a kind 0.1× (Q38), the reels and the four and five pays changed
  (Q40 a). Hit frequency 33.4854 %, volatility 2.3167 (was 3.1967), largest win 53.3× (was 144×).
  Monte Carlo 1,000,000 and 10,000,000 spins PASS. P6 was lifted for this ticket only; it applies to
  Synth Run again from now.
- **2026-12-15 · Step 86 · Pays PIC1 0.1 / 3 / 8, PIC2–PIC4 0.1 / 1.5 / 4, royals 0.1 / 0.5 / 1; §8.5's
  tiers kept.** Reason: the owner's own numbers (a picture's five 3–4×, royals below the bet), PIC1 × 5
  the one larger pay; the last move PIC1 × 5 12 → 8 (95.774580 % → 93.592988 %).
- **2026-12-15 · Step 86 · Even reels, 17 / 19 / 19 / 11 / 11, two wilds on each of reels 2–5.**
  Reason: at 0.1 the threes return only 15.70 points, so four and five of a kind must carry the return
  at small pays; short reels 4 and 5 make a run of three grow to four 3 times in 11.
- **2026-12-15 · Step 86 · Reels 1–3 built from the same four pairs (PIC2 + A, PIC3 + K, PIC4 + Q,
  10 + 9).** Reason: the order sets the hit frequency, not the RTP; measured 61.27 % spread, 44.74 %
  with differing pairs, 33.49 % with the same pairs; one spin in three is the proposal for "more wins,
  but not a line on nearly every spin".
- **2026-12-15 · Step 86 · §9.3's maxTotalMultiplier is now 50 × 8 = 400 (was 2,500); the top bet may
  not exceed 22,517,998,136,852.** No code change: it is computed from the files.
- **2026-12-15 · Step 86 · FOUND: `golden.ts` cannot hash a decimal `mult`; proposed: hash it in
  hundredths, exact or refused.** Reason: the header's rule (no float text in the hash) is kept, and
  the unit is the simulator's.
- **2026-12-15 · Step 86 · The simulator's crosscheck compares the engine and its own scorer in
  hundredths.** Reason: with decimal pays a float sum differs from the engine's coins in the last bit
  (1,724,999.9999999998 against 1,725,000).

## What the owner should run, and what to try breaking

From the repository root. Every command is local and in-process.

| run | expect |
|---|---|
| `pnpm math:validate` | `35 rules checked, all pass.` |
| `pnpm sim` | (A1) and (A2) `695,000 / 742,577 = 93.592988 %`, `equal EXACTLY … yes`; hit frequency `2,055 / 6,137 = 33.4854 %`; volatility `2.3167`; largest `53.3×`, `in 1 of the 742,577`, `at stops [8, 2, 13, 0, 9]`; stake `0.9241 %` exactly, `20.3652 %` more; (B) `93.9257 %`, `[93.3276 %, 94.5237 %]`, **PASS −1.43**. About 5 s. |
| `pnpm sim --spins 10000000` | (B) `93.6040 %`, `[93.4152 %, 93.7927 %]`, **PASS −0.15**. About 40 s. |
| `pnpm sim --spins 10000000 --change 9:3:0.2` | (A') `37,320 / 39,083 = 95.489087 %`; against (B) **FAIL +25.73**; (B') `95.5016 %`, **PASS −0.17**; "Can-fail proof: **shown**"; exit 0. About 85 s. |
| `pnpm sim:test` | `# pass 33`, `# fail 0` |
| `pnpm golden` | stops with `mult is 0.1, which is not a safe integer` until the backend's fix |
| optional: `pnpm sim --spins 2 --exhaustive` | not run in this session; 742,577 engine calls (about 172,800,000 at SR-2), so it should take seconds; expect "equals (A2)'s in every bin: **yes**" |

**Try breaking it:**

1. **Pay a three of a kind more:** in `paytable.json` set `"9": { "3": 0.2, …}`. `pnpm math:validate`
   still passes (0.2 is legal), `pnpm sim` prints `95.489087 %` (out of the band), and `pnpm sim:test`
   fails "the owner's hard requirements" (`9 × 3` must be 0.1). Undo it.
2. **A pay finer than a hundredth:** `"A": { "4": 0.505, …}`. The validator passes (0.505 × every bet is
   a whole coin), but `pnpm sim` refuses: "finer than a hundredth of the total bet". (The accepted
   mismatch of step 85.) Undo it.
3. **Re-order reel 1, same counts:** replace reel 1 with `PIC2 A PIC3 K PIC4 Q 10 9 PIC1 PIC2 A PIC3 K
   PIC4 Q 10 9`. `pnpm sim --spins 2` prints the SAME exact RTP, 695,000 / 742,577 (the order changes
   no line's chance), but the hit frequency rises to 39.71 % (volatility 2.1271, largest 30.8×; measured
   with the simulator's enumeration in a scratch run). `pnpm sim:test` fails the hand-worked cases (the
   windows moved). Undo it.
4. **Put a WILD on reel 1:** R6 fails with its explanation, and `pnpm sim` refuses. Undo it.
5. **Make two symbols adjacent:** on reel 4 change position 1 from `PIC1` to `PIC4`, so it reads
   `WILD PIC4 PIC4 Q …`: R5 fails and names position 1→2. Undo it.
