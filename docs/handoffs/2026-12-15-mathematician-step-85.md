# Handoff — step 85 (the simulator's part: decimal pays) · mathematician · 2026-12-15

**Ticket:** Step 85, the pay unit: a pay may be a DECIMAL multiplier of the total bet, a line win
rounded to the nearest whole coin (the owner's Q36 b, Q39 b). This note covers only `tools/sim/**`.
**Agent:** mathematician
**Ready for:** Lead Review

## What was done

- The RTP simulator (`tools/sim/`) now accepts decimal pays (0.1, 0.25, 2.3). Inside, it counts every
  win in **whole hundredths of the total bet**, so 0.1× is 10, 2.3× is 230 and 144× is 14,400. Every
  count, sum and fraction is still a whole number (BigInt). It **refuses**, naming the pay, any pay
  finer than 0.01× (for example `9 × 3 = 0.125`), and any negative pay.
- Every printed figure is in the same units as before: RTP in %, the exact fraction, pays and wins
  in × the total bet (0.1 is printed as `0.1`, not `10`), hit frequency, SD, the largest win and the
  bands. **For today's maths, every number `pnpm sim` prints is unchanged** (checked line by line
  against a run made before any edit). The only printed change is one label: "MORE than the stake
  (2× or more)" is now "MORE than the stake (over 1×)". Same number, and the new label is correct for
  decimal wins (a 1.5× win is more than the stake).
- `--change SYMBOL:COUNT:VALUE` accepts a decimal VALUE (`--change 9:3:0.1`), still in memory only.
- New safeguard: the Monte Carlo and `--exhaustive` refuse to run at a bet where some pay × bet is
  not a whole coin. The engine would round that win, and (A)'s exact figure would then not describe
  the run. This is the validator's C2, applied to the bet being simulated.
- **Not done, on purpose:** no number in `games/synth-run/math/` changed (P6; the retune is step 86).
  `tools/sim/reports/synth-run-rtp.md` was **not regenerated**. The tool does not write it (it is
  written by hand, `index.ts` "writes no file"), and its numbers are all still correct.
  `--exhaustive` (about 12 minutes) was not re-run. Its function is tested on made-up maths with
  decimal pays at three bets, and is optional for the owner below.

## Files changed

| file | new / changed | explanation |
|---|---|---|
| `tools/sim/test/decimal.test.ts` | new | **What:** the decimal-pay tests (11). **Today:** two made-up machines with pays 0.1, 0.2, 0.25, 0.3, 0.75, 1.5, 2.3, 4.05 and 12.5. Toy 1 is worked by hand: RTP 1,580 / 3,600 = 79 / 180, distribution 0 ×22, 0.25 ×8, 2.3 ×6. (A1), (A2), the plain scorer and the REAL engine (`scoreStops`, `engineEveryCombination`) agree EXACTLY, bin for bin and line by line, at bets 100, 100,000 and 5,000,000. The Monte Carlo lands inside 99 %. A pay finer than 0.01× is refused, naming the pay. A bet that makes the engine round is refused. Wins print as multipliers. **Later:** the decimal regression net under step 86's retune and VR-2. **Why a new file:** `exact.test.ts` holds (A) alone, with no engine. This file needs the engine and the toys, and keeping it separate keeps the step-85 proof in one place. |
| `tools/sim/maths.ts` | changed | **What:** adds `HUNDREDTHS = 100`, `payInHundredths(pay, what)` (`Math.round(pay × 100)`; refuses \|pay × 100 − h\| > 1e-9, negatives and non-numbers, naming the pay) and `maxPayInHundredths`. `withPay` now refuses a finer-than-0.01× value at once. The `PaytableData` comment records the decimal reversal. **Why:** this is where a pay is read, so it is where the unit lives. **Otherwise:** each file would convert pays its own way. |
| `tools/sim/exact.ts` | changed | **What:** pays are compiled to hundredths. (A1) gets `combinations` (Π n_r), and its `denominator` is now Π n_r × 100, so `RTP = rtpNumerator / denominator` still holds exactly. `LineTerm` gains `payHundredths` (`pay` stays × the total bet, for printing). (A2)'s histogram is indexed in hundredths. New `independentScorerInHundredths`. `independentScorer` keeps its unit (× the total bet), so the backend's parity test is unaffected. **Otherwise:** "pay … is not a whole number" was thrown for any decimal pay, and the histogram could not hold 0.1. |
| `tools/sim/montecarlo.ts` | changed | **What:** the engine's `totalWin` becomes hundredths as `totalWin × 100 / totalBet`, still refused unless whole. The histograms are sized from the pays in hundredths. New `requireWholeCoins` guard (above). **Otherwise:** `totalWin / totalBet` is 0.1 for a decimal pay, and it would have been refused. `maxPay` from raw decimals would have sized the histogram wrongly. |
| `tools/sim/stats.ts` | changed | **What:** `Moments` are documented in hundredths. `populationSd` and `rtpEstimate` divide by 100 (and 100²) to return × the total bet. New `meanFraction` (s1 / (n × 100)). The band bounds are compared × 100. New `stakeCounts` (below, exactly and more than the stake; "more" is X > 1, no longer X ≥ 2). New `timesText` prints hundredths as a multiplier, exact, with commas (14,400 → "144", 10 → "0.1"). The bands comment is corrected. **Otherwise:** every RTP and SD would have printed 100 (or 10,000) times too large. |
| `tools/sim/index.ts` | changed | **What:** every print converts hundredths back with `timesText`, `meanFraction` and `stakeCounts`. The (A1) = (A2) check compares the two exact fractions in the new units. `--change` accepts `\d+(\.\d+)?`, and its predicted shift is computed in hundredths. "(2× or more)" became "(over 1×)". **Otherwise:** `--change 9:3:0.1` was rejected by the regex, `BigInt(value − old)` throws on a decimal, and "X ≥ 2" would miscount a 1.5× win. |
| `tools/sim/test/exact.test.ts` | changed | **What:** the comparisons use the new unit. Every hand-worked number is unchanged and is now written `104n * H` or `d.hist[X(4)]`, with `H = 100n` and `X(k) = k × 100`. `f.denominator === 36n` became `f.combinations === 36n` plus `f.denominator === 36n * H`. The plain-scoring test uses `independentScorerInHundredths`. **Why:** the histogram and the sums are in hundredths now. No check was weakened. **Otherwise:** 6 of its 8 tests would fail on units alone. |
| `tools/sim/test/crosscheck.test.ts` | changed | **What:** the largest-win test divides the histogram's top index by 100 (14,400 → 144) before comparing with the scorers. **Otherwise:** it would compare 14,400 with 144. |

Every file I changed is under `tools/sim/`, plus this note. I touched no other path: `git status`
shows the lead's and other sessions' uncommitted files as they were.

## The checks (pasted)

`pnpm sim` (1,000,000 spins, seed 20261213). The exact part is unchanged:

```
- RTP = 50 lines × 3,228,832 / 172,800,000 = 100,901 / 108,000 = **93.426852 %**
- RTP = 100,901 / 108,000 = **93.426852 %**
- (A1) and (A2) equal EXACTLY (as fractions): **yes**
- hit frequency (any win > 0) = 2,027 / 10,800 = **18.7685 %** (one spin in 5.328)
- volatility (standard deviation of win ÷ total bet, exact) = **3.1967**
- largest possible win = 144× the total bet, in 2 of the 172,800,000 combinations; the first, in enumeration order, at stops [10, 1, 2, 23, 6]
- the stake back exactly (1×) 3.5989 % · MORE than the stake (over 1×) 15.1696 % of spins
- RTP = **93.7212 %** · standard error 0.3217 % · 99 % interval [92.8926 %, 94.5498 %] (mean ± 2.5758 × SE)
- hit frequency = **18.7532 %** · 99 % interval [18.6527 %, 18.8537 %]
- volatility (sample standard deviation of win ÷ total bet) = **3.2170**
- largest win seen = 132× the total bet, first at stops [10, 31, 2, 6, 8]
**PASS**: (A) = 93.4269 % lies inside (B)'s 99 % interval [92.8926 %, 94.5498 %]; the difference is -0.91 standard errors (the limit is ±2.58).
```

Every line, the 27-row pay table and both band tables are the same as the run made before any edit.
The only differences are the time and the "(over 1×)" label. `--change 9:3:2` is also identical:
(A') 107,701 / 108,000 = 99.723148 %, FAIL +18.66 SE against (B), (B') 99.9642 %, PASS −0.73 SE,
"Can-fail proof: shown".

`pnpm sim --change 9:3:0.1` (measured; nothing tuned; in memory only):

```
# The can-fail proof: 9 × 3 pays 0.1 instead of 1, IN MEMORY only
- predicted shift = 50 lines × (0.1 − 1) × 217,600 / 172,800,000 = **-5.6667 %**
- RTP = 50 lines × 3,032,992 / 172,800,000 = 94,781 / 108,000 = **87.760185 %**
| 9 | 3 | 0.1 | 217,600 | 0.6296 % |
**FAIL**: (A') = 87.7602 % lies OUTSIDE (B)'s 99 % interval [92.8926 %, 94.5498 %]; the difference is -18.53 standard errors (the limit is ±2.58).
- RTP = **88.1025 %** · standard error 0.3162 % · 99 % interval [87.2879 %, 88.9171 %] (mean ± 2.5758 × SE)
- largest win seen = 129.3× the total bet, first at stops [10, 31, 2, 6, 8]
| above 0× and under 1× | 1.9418 % | 19,418 | 0.46 % |
- (B') − (B), same seed, same stops = -5.6187 % (predicted -5.6667 %)
**PASS**: (A') = 87.7602 % lies inside (B')'s 99 % interval [87.2879 %, 88.9171 %]; the difference is -1.08 standard errors (the limit is ±2.58).
Can-fail proof: **shown**
```

(B') used N = 1,000,000 spins and seed 20261213. Its interval is mean ± 2.5758 × SE, with
SE = sample SD / √N. The real engine paid 0.1× wins (the "above 0× and under 1×" band is no longer
empty) and a 129.3× largest win, and it agrees with the exact decimal figure. Only 9 × 3 was
changed, so this is 87.76 %, not the 40.34 % that all of Q38's threes at 0.1× give.

`pnpm sim --spins 2 --change 9:3:0.125`:

```
Error: sim: pay 9 × 3 = 0.125 is finer than a hundredth of the total bet (0.01×).
  The simulator counts every win in whole hundredths of the total bet (step 85, Q39 b);
  it refuses a pay it would have to round rather than measure a different game.
```

`pnpm sim:test` (tsc typecheck, then the tests): **32 pass, 0 fail**. That is the 21 tests from
before plus 11 new ones in `decimal.test.ts`.

`pnpm math:validate`: **35 rules checked, all pass** (including `P6 · every paytable value is a
number greater than zero` and `C2 · every pay × every bet level is a whole coin before rounding`).

`pnpm golden`:

```
  spin hash   recorded a0531e790ae525b27436dc9723e8546aae2d4bf6e07eb5c9649b681c4617b07a
              now      a0531e790ae525b27436dc9723e8546aae2d4bf6e07eb5c9649b681c4617b07a   same
  maths hash  recorded 6d1797eed4ebc55a100cd8769d0168e7eb3313007c821c63edb643ab842d2bcc
              now      6d1797eed4ebc55a100cd8769d0168e7eb3313007c821c63edb643ab842d2bcc   same
```

Also run, because the backend's parity test imports `independentScorer`, `withPay`, `loadGameMaths`
and `scoreStops` from these files: `pnpm --filter @game/synth-run-service test` gives **18 pass,
0 fail**.

The gate: not run as `pnpm gate`. The lead session's snapshot check is the gate result (step 78).

## For the owner: what to run and what to break

1. `pnpm sim`: expect exactly 100,901 / 108,000 = 93.426852 %, PASS −0.91 SE, the same as step 83.
2. `pnpm sim --change 9:3:0.1`: expect (A') 94,781 / 108,000 = 87.760185 % and "Can-fail proof:
   shown".
3. `pnpm sim --spins 2 --change 9:3:0.125`: expect the "finer than a hundredth" refusal.
4. `pnpm sim:test`: 32 pass.
5. Optional, about 12 minutes: `pnpm sim --spins 2 --exhaustive`. The real engine on all
   172,800,000 combinations, in hundredths; expect "equals (A2)'s in every bin: yes".
6. **Break it:**
   - In `packages/math-engine/src/index.ts`, change `Math.round(mult * totalBet)` to
     `Math.floor(...)` (temporarily, then undo). `decimal.test.ts` "the REAL engine pays every one
     of the 36 spins" must fail (for example 229,999 instead of 230,000 at the 100,000 bet).
   - In `tools/sim/maths.ts`, change `1e-9` to `1` (then undo). The "finer than a hundredth" test
     must fail.
   - In `tools/sim/test/decimal.test.ts`, change toy 1's `'3': 2.3` to `'3': 2.31`. The hand-worked
     test must fail (1,586, not 1,580).

## Open questions for the owner

None. Everything here follows the owner's Q39 b and the lead's brief. The `requireWholeCoins`
guard is a refusal, not a choice: it only ever stops a run that C2 would reject anyway.

## What the next agent needs

- **Step 86 (the mathematician's retune, Q38, Q40 a):** `pnpm sim` now measures decimal pays
  directly. Edit a candidate paytable/strips and run `pnpm sim`; (A) is exact, and (B) goes through
  the real engine with rounding. `--change SYM:N:0.1` tries one pay in memory.
- **Backend (parity test):** nothing to change today. `independentScorer` still returns
  × the total bet. With decimal pays, `ind.total * out.totalBet` in `parity.test.ts` multiplies a
  float (0.1 × 100,000 is fine, but some products are not exact, for example 2.3 × 100,000). Before
  step 86's decimal paytable goes live, the backend should compare with
  `independentScorerInHundredths(maths)(stops).total * totalBet / 100` (exact), or use `Math.round`
  like the engine. Otherwise the parity test may report a false difference of 0.00000000003 coins.
- **For the lead's step record (`docs/steps/85-decimal-pays.md` § 2, SIM_SECTION):** the simulator
  counts in hundredths of the total bet, prints in × the total bet, and refuses a pay finer than
  0.01× and a bet at which the engine would round. `pnpm sim` is unchanged: 93.426852 %
  (100,901 / 108,000), PASS −0.91 SE, except the one label "(over 1×)". `pnpm sim --change 9:3:0.1`
  measures 87.760185 % exactly; the engine agrees (88.1025 %, 99 % interval 87.2879 %–88.9171 %,
  1,000,000 spins, PASS). 11 new tests, 32 in all.

## Proposed decisions lines (for the lead's `docs/decisions.md`)

- **2026-12-15 · Step 85 · Mathematician · THE SIMULATOR COUNTS EVERY WIN IN HUNDREDTHS OF THE TOTAL
  BET and prints in × the total bet.** A pay becomes `Math.round(pay × 100)`, refused if it is more
  than 1e-9 away (finer than 0.01×). The exact formula keeps whole numbers (BigInt) with a factor
  100 in its denominator. Reason: the owner's 0.1× and 0.2× (Q39 b) need hundredths, and whole
  counts keep (A1) = (A2) an exact equality of fractions. `pnpm sim` prints the same 93.426852 % for
  today's maths.
- **2026-12-15 · Step 85 · Mathematician · "MORE THAN THE STAKE" IS NOW X > 1, no longer X ≥ 2.**
  Reason: the two were the same only while every win was a whole multiple. A 1.5× win is more than
  the stake. Today's figure is unchanged, 15.1696 %.
- **2026-12-15 · Step 85 · Mathematician · THE SIMULATOR REFUSES TO RUN THE ENGINE AT A BET WHERE A
  PAY × BET IS NOT A WHOLE COIN.** Reason: there the engine's rounding changes the win, the RTP would
  depend on the bet, and (A) (which knows no bet) would not describe the run. This is the validator's
  C2, applied to the one bet simulated (made-up maths, `--bet-level`).

## Proposed changes to lead-owned files

- None required for this job: `pnpm sim` and `pnpm sim:test` already cover the new test file (the
  script's glob `tools/sim/test/*.test.ts`).
- **For the lead's step record only** (`docs/steps/85-decimal-pays.md`, the `SIM_SECTION`
  placeholder): the paragraph under "For the lead's step record" above, if wanted.
