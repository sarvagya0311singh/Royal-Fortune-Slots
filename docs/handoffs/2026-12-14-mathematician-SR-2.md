# Handoff — SR-2 (step 83) · mathematician · 2026-12-14

**Ticket:** SR-2 (step 83) · Tune Synth Run's RTP into the owner's band, 93 %–94 %, and prove it with the
simulator (the owner's answers to Q19 b and Q29 a, 2026-12-14; Q21 to the lead; Q20 for the run sizes)
**Agent:** mathematician
**Ready for:** Lead Review. Both golden hashes have MOVED, as this ticket must make them (below). Five
tests in files I do not own now fail against the new maths; each fix is written out below.

## What was done

- **Synth Run's exact RTP is now 100,901 / 108,000 = 93.426852 %**, inside [93 %, 94 %], over all
  172,800,000 stop combinations; (A1) the line formula and (A2) the full enumeration are equal as
  fractions. It was 155,347 / 24,300 = 639.288066 % (SR-1, step 81).
- **Hit frequency 2,027 / 10,800 = 18.7685 %** (exact; a win on one spin in 5.33), **volatility 3.1967**
  (exact standard deviation of win ÷ total bet), **largest possible win 144×** the total bet, on 2 of the
  172,800,000 combinations (the first at stops [10, 1, 2, 23, 6]).
- **How:** the strips carry most of the reduction (the three left-hand reels now favour different
  symbols, and reels 2–3 are 60 long, reels 4–5 are 40); the pays were set last, keeping §8.5's tiers:
  PIC1 5 / 12 / 50, PIC2 = PIC3 = PIC4 2 / 5 / 20, the five royals 1 / 3 / 7.
- **Monte Carlo through the real engine, seed 20261213:** 1,000,000 spins **PASS**; the final
  10,000,000 spins **FAIL** at −3.11 standard errors. I looked, as the report's own rule says a FAIL on
  a fresh seed requires. **The real engine on ALL 172,800,000 combinations (new `--exhaustive`) gives
  exactly 100,901 / 108,000 = 93.426852 %, with a histogram equal to the enumeration's in every bin**,
  so the engine and the maths agree on every spin there is, and the FAIL is the sampling of that seed
  (a 1-in-535 deviation). Four more 10,000,000-spin seeds (1, 2, 3, 4) all PASS (−0.26, −0.64, −0.74,
  +1.40 standard errors); all five together, 50,000,000 spins, PASS at −1.51. The seed was not chosen
  after the fact (20261213 is the default and SR-1's seed), and the FAIL is reported, not replaced.
- **Can-fail proof** (9 × 3 from 1 to 2, in memory; +6.2963 points predicted, (A') = 99.723148 %): at
  the final run (seed 20261213) the changed exact figure FAILS against the real run by +58.99 standard
  errors, and the engine on the changed copy moves by +6.2918 (predicted +6.2963); its last line,
  (A') against (B'), inherits that seed's excursion (−2.97, the same stops), so the tool prints "NOT
  shown". On seed 1 (10,000,000 spins): FAIL +61.78, the engine moves +6.3090, (A') against (B') PASSES
  −0.37: "**shown**".
- **Provenance notes rewritten** (Q21, the lead's choice): `paytable.json` and `reelStrips.json` now say
  what they were, that SR-1 measured them at 639.288066 %, and what step 83 set and why; the old texts
  are kept word for word after a SUPERSEDED marker.
- **`betLevels.json` NOT touched**, although the lead allowed a ceiling sentence: PIC1 × 5 stays **50**,
  so §9.3's ceiling (50 lines × 50 = 2,500 × the total bet; the top bet may not exceed
  3,602,879,701,896) and `paytable.json`'s `consumers` note are both still true, word for word.
- **Simulator additions (my paths):** the enumeration now records the stops of its largest win (the
  Monte Carlo cannot be relied on to meet a 2-in-172,800,000 win); the report prints how often a spin
  returns exactly the stake and how often more; `--exhaustive` scores every combination with the real
  engine and compares it with (A2) bin for bin (what settled the FAIL); tests for each.
- **Not done, deliberately:** no edit under `games/synth-run/service/**`, `packages/**`, `client/**`,
  `tools/math-validate/**` or any lead file; no Viking Raid number; no 100,000,000-spin run (Q20); every
  run local and in-process (Q14).

## Files changed

All inside my paths (`games/*/math/**`, `tools/sim/**`, this note). Checked one by one below.

| file | new / changed | explanation |
|---|---|---|
| `games/synth-run/math/paytable.json` | changed | **Values:** all 27 entries, old → new in the table below. **`provenance`:** a new opening (the owner's words, the old magnitudes, SR-1's 639.288066 %, the new values, the exact RTP, hit frequency, volatility and largest win, why these values, the last move 8 → 7), then the step-09 text verbatim after "SUPERSEDED". `note`, `whyEveryEntryIsWritten`, `whyWildIsAbsent` and `consumers` are unchanged and still true (PIC1 × 5 is still 50). **Otherwise:** the game keeps returning 639 % (Q19 b) and the note keeps saying nothing was simulated (Q21). |
| `games/synth-run/math/reelStrips.json` | changed | **`base`:** five new strips, lengths 30 / 60 / 60 / 40 / 40 (counts in the table below). Written one strip per line instead of one symbol per line, so a 60-symbol strip is readable; the data is the same JSON. **`allThirtyToday` renamed `stripLengths`** (its name had become false): a new step-83 paragraph, then the old text verbatim after SUPERSEDED. Nothing reads that key (searched: only `docs/steps/09-math-data.md` names its sibling). **`provenance`:** the history (the step-09 counts, SR-1's 639.288066 %), the design and its arithmetic, then the old text verbatim. **`note` and `theRuleThatIsLoadBearing` unchanged** (reel 1 has no wild; reels 2–5 still hold two each). |
| `tools/sim/exact.ts` | changed | `enumerate` now also returns `maxStops`, the first combination in enumeration order that pays the largest win (reels after the one where every line stopped are recorded as 0, since any stop gives the same win). **Why:** the backend's parity test needs stops for "the largest possible win"; at 2 in 172,800,000, a 10,000,000-spin Monte Carlo has about an 11 % chance of meeting it (it did not: its largest was 132×). |
| `tools/sim/montecarlo.ts` | changed | New `engineEveryCombination(maths)`: the REAL `evaluateSpin` on every stop combination (an odometer, last reel fastest), into a histogram. **Why:** a Monte Carlo FAIL cannot tell sampling from a scoring difference on rare combinations that 200,000 random spins never met; scoring the whole space with the engine can. Minutes, not seconds, so it runs only on request. |
| `tools/sim/index.ts` | changed | (1) prints the largest win's stops; (2) prints how often a spin returns exactly the stake (1×) and how often more (2× or more); (3) `--exhaustive` prints "(B-all)": the engine's exact RTP and whether its histogram equals (A2)'s in every bin; a difference fails the run. |
| `tools/sim/test/crosscheck.test.ts` | changed | **[0,0,0,0,0]:** comment and a new assertion of the five windows on the NEW strips; still asserts what it was picked for (a loss: reel 1 {A, K, PIC2} and reel 2 {Q, 10, PIC3} share nothing, no wild). **New tests:** the enumeration's largest-win stops pay the largest win in the engine and in the independent scorer; every stop combination given in this note (the worked spin, the largest win, the wraparound, two no-win spins, the wild-completed PIC1 × 5) scores line by line as worked by hand; `engineEveryCombination` equals the enumeration bin for bin on a 720-combination toy with uneven strips. |
| `tools/sim/test/exact.test.ts` | changed | Toy 2 now also asserts `maxStops` = [0, 0, 1] (worked by hand in its comment). |
| `tools/sim/reports/synth-run-rtp.md` | changed | Rewritten with the tuned game as its headline (2026-12-14, step 83 / SR-2): method, (A), (B) at 1,000,000 and 10,000,000, the FAIL and how it was settled, the can-fail proof, the commands. **SR-1's 639.288066 % measurement is kept** as its own section ("History: SR-1"), with its figures unchanged and a line saying step 83 replaced those maths. |
| `docs/handoffs/2026-12-14-mathematician-SR-2.md` | new | This note: the session's required handoff, in the agents' shared folder. |

Not touched: `betLevels.json` (see above), `symbols.json`, `paylines.json`, `config.json`,
`tools/sim/{maths,stats,prng}.ts`, `tools/sim/test/prng.test.ts`, `tools/sim/tsconfig.json`.

## The paytable, old → new (all 27 entries; × the total bet)

| symbol | 3 of a kind | 4 of a kind | 5 of a kind |
|---|---|---|---|
| PIC1 | 8 → **5** | 20 → **12** | 50 → **50** |
| PIC2 | 5 → **2** | 12 → **5** | 30 → **20** |
| PIC3 | 5 → **2** | 12 → **5** | 30 → **20** |
| PIC4 | 5 → **2** | 12 → **5** | 30 → **20** |
| A | 2 → **1** | 5 → **3** | 15 → **7** |
| K | 2 → **1** | 5 → **3** | 15 → **7** |
| Q | 2 → **1** | 5 → **3** | 15 → **7** |
| 10 | 2 → **1** | 5 → **3** | 15 → **7** |
| 9 | 2 → **1** | 5 → **3** | 15 → **7** |

## The strips, old → new (copies of each symbol per reel; strip length at the bottom)

| symbol | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
|---|---|---|---|---|---|
| PIC1 | 2 → **1** | 2 → **2** | 2 → **12** | 2 → **3** | 2 → **3** |
| PIC2 | 3 → **7** | 3 → **2** | 3 → **2** | 3 → **4** | 3 → **4** |
| PIC3 | 3 → **1** | 3 → **15** | 3 → **2** | 3 → **4** | 3 → **4** |
| PIC4 | 3 → **1** | 3 → **2** | 3 → **16** | 3 → **4** | 3 → **4** |
| A | 4 → **7** | 4 → **2** | 4 → **2** | 4 → **5** | 4 → **5** |
| K | 4 → **7** | 3 → **2** | 3 → **2** | 3 → **5** | 3 → **5** |
| Q | 4 → **2** | 4 → **16** | 4 → **2** | 4 → **5** | 4 → **5** |
| 10 | 4 → **2** | 3 → **15** | 3 → **2** | 3 → **4** | 3 → **4** |
| 9 | 3 → **2** | 3 → **2** | 3 → **18** | 3 → **4** | 3 → **4** |
| WILD | 0 → **0** | 2 → **2** | 2 → **2** | 2 → **2** | 2 → **2** |
| **length** | 30 → **30** | 30 → **60** | 30 → **60** | 30 → **40** | 30 → **40** |

(The old counts were read off the step-09 strips by hand and agree with SR-1's report: for example
PIC1 × 3 was 2 × 4 × 4 × 26 × 30 = 24,960 combinations for one line.)

## Why this design

**The lead's arithmetic, checked rather than trusted.** On the old strips the lead estimated that every
pay at its minimum returns "roughly 120 %". That is the three-of-a-kind term alone (124.96 % at 1×, from
SR-1's own table). With every row at the legal minimum, 1 / 2 / 3, the line formula gives
**44,603 / 24,300 = 183.551440 %**: one line was a run of three or more 820 times in 27,000 (3.04 %), and
50 lines × at least 1× is already 152 % before a four or five pays anything. So the conclusion stands,
more strongly: pays alone cannot reach the band.

**What lowered the RTP.** Every win is at least the whole total bet (P6 and P7 make 1 / 2 / 3 the lowest
row), all 50 lines are always played, and all 27 three-reel row patterns are paylines. So the only lever
that works is the chance that ONE line is a run of three or more. On a near-even mix that chance is at
least about (1/9 + the wild's share)², which is too high even with no wild at all. So:

1. **Reels 1, 2 and 3 favour different symbols** (reel 1: A, K, PIC2; reel 2: Q, 10, PIC3; reel 3: 9,
   PIC4, PIC1). Whatever symbol leads a line on reel 1, at least two of its first three reels are against
   it. One line is now a run of three or more 972 times in 108,000: **exactly 0.9 %**, a third of before.
2. **Longer strips for reels 2–5, still two wilds each:** the wild's share falls from 1 in 15 to 1 in 30
   (reels 2–3) and 1 in 20 (reels 4–5). That is the owner's "less wild" without touching §8.1's
   two-per-reel rule.
3. **Reels 4 and 5 stay near-even:** they only decide whether a run of three becomes four or five.
4. **The pays last**, keeping the tiers: the first pays (royals 1 / 3 / 8) gave 13,573 / 14,400 =
   94.256944 %, just above the band; the royals' five of a kind 8 → 7 moved it by exactly
   50 × 28,688 / 172,800,000 = 0.8301 points, to 93.426852 %, near the middle of the band. PIC1 × 5 stays
   50 on purpose: §9.3's ceiling does not move.

**What it does to the feel.** These are exact (enumeration), not estimates:

| | SR-1 (old) | step 83 (new) |
|---|---|---|
| RTP | 639.288066 % | **93.426852 %** |
| a spin wins anything (hit frequency) | 45.3222 % (1 in 2.2) | **18.7685 %** (1 in 5.3) |
| a spin returns exactly the stake (1×) | 0 % (the smallest win was 2×) | **3.5989 %** |
| a spin returns MORE than the stake (2× or more) | 45.3222 % | **15.1696 %** |
| volatility (SD of win ÷ total bet) | 12.8769 | **3.1967** |
| largest possible win | 365× (2 combinations) | **144×** (2 combinations) |
| share of all winnings from wins of 50× or more | 19.49 % | **2.94 %** |

- **Balances now fall**: on average a spin keeps 6.57 % of the stake (100 − 93.426852).
- **Fewer, smaller, steadier wins.** A win comes about once in five spins, and because every win is at
  least the stake, a win always gives back at least what that spin cost. Most of the money comes back in
  2× to 20× wins (78.46 % of all winnings). Volatility is low: there is no big-feature game here, and the
  largest win is 144×.
- **How it looks:** reel 1 shows mostly A, K and PIC2; reel 2 mostly Q, 10 and PIC3; reel 3 mostly 9, PIC4
  and PIC1. The client draws whatever the strips say (it reads them from the server), so nothing in the
  presentation changes, but the owner will see the difference. This is the price of §8.5's rule that a
  pay is a multiple of the WHOLE total bet; see the open question.

## The gate and the checks (pasted)

**`pnpm math:validate` passes: 34 rules checked, all pass, exit 0** (R5 no adjacent repeats incl. the
wrap, R6 no WILD on reel 1, R7 WILD on reels 2–5, P6, P7, C1 among them). Before any change, at the start
of this session, `pnpm golden` read `same` for both hashes (f12a8c24…d1d2 and 849001ae…4e05).

**`pnpm golden`: both hashes MOVED, as this ticket must make them** (the strips change every spin's
stops and wins; the maths hash covers every value and note in the math folder):

```
golden · synth-run · seed 6895ac644a13c4652354e1242d92b521 · 100,000 spins
  spin hash   recorded f12a8c2406847e9df3175450bf26e62b268021aad2d6df266f59689c9309d1d2
              now      a0531e790ae525b27436dc9723e8546aae2d4bf6e07eb5c9649b681c4617b07a   MOVED
  maths hash  recorded 849001ae31d448ec522da144227cb59ffb213dfa8e2b708379dff51632ad4e05
              now      6d1797eed4ebc55a100cd8769d0168e7eb3313007c821c63edb643ab842d2bcc   MOVED
```

**Tests:**

| suite | result | note |
|---|---|---|
| `pnpm sim:test` (tsc on tools/sim, then the tests) | **21/21 pass** | was 18; +3 new (largest-win stops, the hand-worked SR-2 stops, `engineEveryCombination` on a toy) |
| `pnpm --filter @game/synth-run-service test` | 11/18 | Fails, all expected, fixes above: 7 (the golden); 11 and 17 only on the `winning > SPINS / 4` floor ("only 19012 of 100000 spins won", "only 18816 …"): **both loops finished with 0 differences**, so the service and the simulator agree on all 200,000 spins at the new maths; 12, 13, 15, 16 (the hand-picked stops of the old strips). |
| `pnpm --filter @rfs/math-engine test` | 52/58 | Fails: 37 (strip length 30), 38 (fixture paytable), 41 ([5,4,7,6,2]'s traced grid), 43 and 44 (the worked spin), 48 (the FINDING's three cells). 42 still passes, but only because its disjointness check reads the hard-coded old grid, not the engine's. |
| `pnpm --filter @rfs/client test` | 34/35 | Fails: 6, line 63 (9 × 3 is now 1 × the bet). |

**The gate:** `pnpm gate mathematician` → **FAIL, but only on other sessions' uncommitted files**
(27 paths: CLAUDE.md, ARCHITECTURE.md, the board, decisions.md, the GDD, other agents' notes,
`docs/steps/80–82`, the backend's `golden.json`, `parity.test.ts` and `tsconfig.test.json`,
`package.json`, `packages/**`, `levels.json`, the client and the role files, all from steps 80–82). It
marks `ok` every file this session changed: `paytable.json`, `reelStrips.json`, `tools/sim/exact.ts`,
`index.ts`, `montecarlo.ts`, `reports/synth-run-rtp.md`, `test/crosscheck.test.ts`,
`test/exact.test.ts` and this note (and `betLevels.json`, step 82's, untouched today). Per step 78 the
lead session's snapshot check is the gate result.

## Open questions for the owner

1. **The reels look uneven (each of reels 1–3 shows mostly three symbols). Is that acceptable, or should
   a later step make gentler strips possible?** With §8.5's rule (every pay a whole multiple of the
   WHOLE total bet, so the smallest win is the stake) and 50 lines, an RTP of 93 %–94 % needs a line's
   chance of a run of three to be about 1 %, and near-even reels give 3 % or more. Options:
   - (a) accept it: the band is met, the maths is exact and every rule holds;
   - (b) a later, separate decision to let pays be smaller than the stake (for example a pay table in
     tenths of the total bet, or per-line pays as Q19 c described): an architecture change (§8.5, §9.2,
     the validator's P6), which would allow near-even reels and more frequent, smaller wins;
   - (c) fewer paylines for Synth Run: also an architecture change (§8.4, the owner's own sheet).

   **Recommendation: a.** It meets the owner's target today with no architecture change; (b) is worth
   revisiting only if the owner dislikes how the reels look in play.

## What the next agent needs

### The backend: `games/synth-run/service/test/parity.test.ts` and `golden.json`

Re-record `golden.json` with `pnpm golden`'s new hashes (below), **after** the owner accepts the note
texts (the maths hash covers them).

The five hand-picked cases must be re-found on the new strips. Each is worked from `reelStrips.json` by
hand (stop s shows strip[s], strip[s+1], strip[s+2], wrapping), and each is asserted line by line in
`tools/sim/test/crosscheck.test.ts`:

1. **PIC1 five of a kind, no wild, line 2 (top row): stops `[12, 21, 2, 10, 4]`.** Top row: reel 1
   strip[12] = PIC1, reel 2 strip[21] = PIC1, reel 3 strip[2] = PIC1, reel 4 strip[10] = PIC1, reel 5
   strip[4] = PIC1. Line 2 pays PIC1 × 5 = 50. (The spin pays 110× in all; see the worked spin below.)
2. **Wilds on reels 2–5 complete PIC1 × 5 on line 1 (middle row): stops `[11, 2, 2, 5, 7]`.** Middle
   row: reel 1 strip[12] = PIC1; reel 2 strip[3], reel 3 strip[3], reel 4 strip[6] and reel 5 strip[8]
   are each a WILD. Line 1 reads PIC1 WILD WILD WILD WILD, count 5, mult 50.
3. **No win: stops `[0, 0, 0, 0, 0]`** (unchanged). Reel 1 shows A, K, PIC2; reel 2 shows Q, 10, PIC3:
   no shared symbol and no wild, so no line reaches a run of 2. `totalWin` 0, `events` [].
4. **The largest possible win: stops `[10, 1, 2, 23, 6]`, 144× the total bet** (was 365× at
   [29, 24, 20, 28, 19]), on 2 of the 172,800,000 combinations. **12 lines win**, so `>= 10` still holds.
   Change `365 * out.totalBet` to `144 * out.totalBet`, and the comment to "144× the total bet, on 2 of
   the 172,800,000 combinations (tools/sim/reports/synth-run-rtp.md: the enumeration's first)". The grid
   and the twelve lines are in the report.
5. **Wraparound: stops `[29, 59, 59, 39, 39]`**, the LAST stop of each reel (the strips now have
   different lengths, so `[29, 29, 29, 29, 29]` no longer wraps reels 2–5). The existing check (row 1 is
   `STRIPS[reel][0]` on every reel) holds as written. Rename the case: "wraparound: the last stop on
   every reel reads strip[n−1], strip[0], strip[1]". (It pays 4×: lines 18 and 40, PIC4 × 3 each.)

**The `winning > SPINS / 4` floor (twice in the file) will FAIL:** the hit frequency is now 18.7685 %,
so about 18,770 of 100,000 spins win. Proposed: `winning > SPINS / 8` (12,500, about 50 standard
deviations below the expectation), and the comment "The simulator's report puts the hit frequency at
18.7685 %". The can-fail test (`withPay(MATHS, '9', 3, 3)`) still works (9 × 3 is now 1, so 3 is still
a change); its comment "9 × 3 from 2 to 3" should read "from 1 to 3", or change it to
`withPay(MATHS, '9', 3, 2)` to match the report's can-fail change.

### The lead: `packages/math-engine/test/realData.test.ts` (and the other fixtures)

**The worked spin, to replace `[25, 23, 26, 19, 18]`: stops `[12, 21, 2, 10, 4]`, 110× the total bet,
11,000,000 at the default bet of 100,000.**

```
reel 1 offset 12 → positions 12,13,14 = PIC1  A     PIC2
reel 2 offset 21 → positions 21,22,23 = PIC1  Q     PIC3
reel 3 offset  2 → positions  2, 3, 4 = PIC1  WILD  9
reel 4 offset 10 → positions 10,11,12 = PIC1  K     PIC2
reel 5 offset  4 → positions  4, 5, 6 = PIC1  Q     PIC2

on screen:  row 0   PIC1  PIC1  PIC1  PIC1  PIC1
            row 1   A     Q     WILD  K     Q
            row 2   PIC2  PIC3  9     PIC2  PIC2
```

Reel 2 shows PIC1, Q and PIC3 and no wild, so only a line whose reel-1 symbol is PIC1 (row 0) can pass
reel 2, and only on reel 2's row 0. The six lines that start `[0, 0, …]`:

| line | rows | reads | run | mult | coins at 100,000 |
|---|---|---|---|---|---|
| 2 | [0,0,0,0,0] | PIC1 PIC1 PIC1 PIC1 PIC1 | 5 | 50 | 5,000,000 |
| 8 | [0,0,1,2,2] | PIC1 PIC1 WILD PIC2 ✗ | 3 | 5 | 500,000 |
| 18 | [0,0,2,0,0] | PIC1 PIC1 9 ✗ | 2 | 0 | 0 |
| 38 | [0,0,1,1,2] | PIC1 PIC1 WILD K ✗ | 3 | 5 | 500,000 |
| 40 | [0,0,2,2,2] | PIC1 PIC1 9 ✗ | 2 | 0 | 0 |
| 49 | [0,0,1,0,0] | PIC1 PIC1 WILD PIC1 PIC1 | 5 | 50 | 5,000,000 |
| | | | | **110** | **11,000,000** |

Events in payline order: `[2, 'PIC1', 5, 50]`, `[8, 'PIC1', 3, 5]`, `[38, 'PIC1', 3, 5]`,
`[49, 'PIC1', 5, 50]`; cells: line 2 `[[0,0],[1,0],[2,0],[3,0],[4,0]]`, line 8 and line 38
`[[0,0],[1,0],[2,1]]`, line 49 `[[0,0],[1,0],[2,1],[3,0],[4,0]]`. **The three straight lines only:**
line 1 (A Q → run 1) and line 3 (PIC2 PIC3 → run 1) pay nothing, so the subtotal is line 2 alone:
**5,000,000** (one event). Line 49 keeps the old test's point: a wild-assisted five of a kind on a line
that is not a straight row.

Everything else in `realData.test.ts` that the new maths breaks or makes stale:

- line 57, `for (const s of STRIPS) assert.equal(s.length, 30)` → **fails**. Proposed:
  `assert.deepEqual(STRIPS.map((s) => s.length), [30, 60, 60, 40, 40]);`
- line 64, `assert.deepEqual(REAL_PAYTABLE, PAYTABLE)` → **fails** (the hand-typed `_fixtures.ts`
  PAYTABLE is §8.5's old table, which the unit tests in `evaluateSpin.test.ts` use for their own
  synthetic grids). Proposed: keep `_fixtures.ts` as it is (its job is the unit tests, and changing it
  changes their expected values), and compare the real file with the new table typed out in
  `realData.test.ts` itself (PIC1 5/12/50, PIC2–PIC4 2/5/20, royals 1/3/7), with a comment that the
  fixture is §8.5's original table kept for the unit tests. The alternative is to update the fixture and
  every expected value in `evaluateSpin.test.ts`; I recommend the first.
- the canonical stops `[5, 4, 7, 6, 2]` now show reel 1 `[A, PIC2, 10]`, reel 2 `[Q, 10, PIC3]`, reel 3
  `[PIC4, A, PIC1]`, reel 4 `[WILD, 10, PIC4]`, reel 5 `[A, 10, PIC1]`. **Still a loss on all fifty
  lines**, but the losing test's REASON is no longer true: reels 1 and 2 now share a 10 (reel 1 bottom,
  reel 2 middle), so a line reaches a run of 2; reel 3 shows no 10 and no wild, so none reaches 3. That
  test still passes only because its disjointness check reads the hard-coded `HAND_TRACED_GRID`. The
  grid assertion (test 41) and the FINDING test's `['A', 'PIC1', 'PIC3']` (test 48; now
  `['PIC2', '10', 'A']`, still three different symbols, no wild) **fail**. These stops come from `docs/reference/mock-game.png`; the
  lead decides whether to re-trace them on the new strips or retire them with the picture.
- the test name "every one of the 30^5 windows" → the windows are now 30 + 60 + 60 + 40 + 40 = 230 (the
  loop already uses each strip's own length; only the name and comment are stale).
- line 365, the sweep's stops `i % 30, (i * 7) % 30, …` stay valid but only ever reach stops 0–29 on
  the longer reels; proposed `(i * k) % STRIPS[r].length` per reel.
- line 388 `assert.equal(maxMult, 50)` and the §9.3 ceiling **still pass** (PIC1 × 5 is still 50).

`client/test/paytable.test.ts` (frontend's), line 63: `9 × 3 = 2 × 10,000,000` **fails**; now
`1 × 10,000,000 = '10,000,000'`. Line 62 (PIC1 × 5 = 5,000,000 at 100,000) still passes. The paging test
still passes: PIC1 alone (50), PIC2–PIC4 (20), the royals (7), so the pages are unchanged.

## Proposed decisions lines (for `docs/decisions.md`, the lead's)

- **2026-12-14 · Step 83 (SR-2) · Synth Run tuned to 100,901 / 108,000 = 93.426852 % exact**, inside the
  owner's 93 %–94 % (Q19 b, Q29 a), from 639.288066 % (SR-1). Hit frequency 18.7685 %, volatility
  3.1967, largest win 144×. P6 was lifted for this ticket only; it applies to Synth Run again from now.
- **2026-12-14 · Step 83 · The reduction comes mostly from the strips**: reels 1, 2 and 3 favour
  different symbols (A K PIC2 / Q 10 PIC3 / 9 PIC4 PIC1), so a line is a run of three 0.9 % of the time
  (was 3.04 %). Reason: every pay is at least the whole stake (§8.5, P6, P7), so on near-even reels even
  the minimum paytable returned 183.551440 %.
- **2026-12-14 · Step 83 · Strip lengths 30 / 60 / 60 / 40 / 40, still two wilds on each of reels 2–5**
  (the owner confirmed longer strips; §8.1's `% n` per reel). Reason: lower wild density without
  changing §8.1's two-per-reel rule.
- **2026-12-14 · Step 83 · Pays PIC1 5/12/50, PIC2–PIC4 2/5/20, royals 1/3/7; §8.5's tiers kept.**
  PIC1 × 5 kept at 50 so §9.3's ceiling (2,500 × the total bet) does not move.
- **2026-12-14 · Step 83 · The simulator's PASS rule meets its first FAIL** (seed 20261213, 10,000,000
  spins, −3.11 SE) and is settled the way the rule says: by looking. The real engine scored every one of
  the 172,800,000 combinations (`pnpm sim --exhaustive`) and its histogram equals the exact enumeration's
  in every bin, so the FAIL is sampling; four more seeds PASS. The FAIL stays in the report, unreplaced.
  Reason: a pre-declared seed's result is reported as it fell; the exhaustive engine run, not a luckier
  seed, is what settles it.
- **2026-12-14 · Step 83 · P6 applies to Synth Run again from now:** these maths are measured and frozen
  by the new golden hashes (spin `a0531e79…b07a`, maths `6d1797ee…2bcc`) once the backend records them.

## What the owner should run, and what to try breaking

From the repository root. Every command is local and in-process.

| run | expect |
|---|---|
| `pnpm math:validate` | `34 rules checked, all pass.` |
| `pnpm sim` | (A1) and (A2) `100,901 / 108,000 = **93.426852 %**`, `equal EXACTLY … yes`; hit frequency `2,027 / 10,800 = 18.7685 %`; volatility `3.1967`; largest `144×`, `in 2 of the 172,800,000`, `at stops [10, 1, 2, 23, 6]`; (B) 1,000,000 spins `93.7212 %`, `[92.8926 %, 94.5498 %]`, **PASS** −0.91. About 6 s. |
| `pnpm sim --spins 10000000 --change 9:3:2` | (B) `93.7421 %`, **FAIL −3.11** (the seed's excursion, settled in the report); (A') `99.723148 %`; (A') against (B) **FAIL +58.99**; (B') `100.0339 %`; "NOT shown"; exit code 1. About 2 minutes. |
| `pnpm sim --spins 10000000 --seed 1 --change 9:3:2` | (B) `93.4534 %` **PASS −0.26**; (A') against (B) **FAIL +61.78**; (B') `99.7624 %` **PASS −0.37**; "**shown**"; exit 0. About 2 minutes. |
| `pnpm sim --spins 2 --exhaustive` | (B-all) `172,800,000` combinations; the engine's RTP `100,901 / 108,000 = 93.426852 %`; "equals (A2)'s in every bin: **yes**". About 13 minutes (758.0 s here, sharing the machine). (The 2-spin (B) after it is meaningless and its PASS/FAIL line should be ignored.) |
| `pnpm sim:test` | `# pass 21`, `# fail 0` |
| `pnpm golden` | spin `a0531e79…b07a` and maths `6d1797ee…2bcc`, both `MOVED` until the backend re-records `golden.json` |

**Try breaking it:**

1. **Put a WILD on reel 1** (any position in the first strip of `reelStrips.json`): `pnpm math:validate`
   fails R6 with its explanation, and `pnpm sim` refuses ("'WILD' is on reel 1"). Undo it.
2. **Change one pay by one**, for example `"9": { "3": 2, …}`: `pnpm sim` prints 99.723148 %, the exact
   figure moves by exactly the +6.2963 points the line formula predicts, and the RTP is out of the band.
   Then `"PIC1" "5": 51`: +0.0405 points (50 × 1,400 / 172,800,000), 93.467361 %, still inside: one step
   of the top pay is that small. Undo both.
3. **Make two symbols adjacent** (change reel 2's second symbol, position 1, from `10` to `Q`, so it
   follows the `Q` at position 0): R5 fails and names position 0→1. Undo it.
4. **Shorten a strip** (delete reel 4's last symbol, `Q`, so it is 39 long and ends `K PIC4`, which still
   wraps to `A`): the validator still passes (lengths may differ, §8.1), `pnpm sim` says
   `30 × 60 × 60 × 39 × 40` and prints a different exact RTP, and its Monte Carlo should still PASS
   (I have not run this one): the engine reads `% n` per reel. Undo it.
5. **Ask the Monte Carlo for a seed of your own** (`pnpm sim --spins 1000000 --seed 42`): about 99 seeds
   in 100 PASS. A FAIL is a reason to look, not a verdict: `--exhaustive` is the look.

## Proposed changes to lead-owned files

1. **`packages/math-engine/test/realData.test.ts`**: everything listed under "The lead" above.
2. **`ARCHITECTURE.md`**: §8.1 "All five strips are 30 symbols long in v1" → "Synth Run's strips are 30,
   60, 60, 40 and 40 long since step 83"; §8.5's table → the new pays (with a line that the 8/20/50 table
   was the original, replaced at step 83 after SR-1 measured 639 %); Appendix B → the new strips (or a
   pointer to `reelStrips.json` as the live strips); §18's quick reference "Strips 5 × 30" →
   "30 / 60 / 60 / 40 / 40". Reels 2–5 still hold two wilds each, so those words stay.
3. **`tools/math-validate/index.ts`, R6's message** (lines 489–516) quotes magnitudes recomputed from
   §8.5's table and says "If §8.5's table is ever retuned, recompute these". Recomputed from the new
   `paytable.json`: `A[4] + sum(other eight [3])` = 3 + (5 + 2 + 2 + 2 + 1 + 1 + 1 + 1) = **18×**
   (was 36×); `sum(all nine [5])` = 50 + 3 × 20 + 5 × 7 = **145×** on one line (was 215×); × 50 lines =
   **7,250×** (was 10,750×). The same three figures are in `ERRATA-design-brief.md` §6.2 and must stay
   paired with it. No rule changes; the validator passes as it is.
4. **Stale comments, none breaking anything:** `packages/math-engine/src/index.ts` lines 55 and 91
   ("30 symbols in Synth Run v1"), `games/synth-run/service/src/spin.ts` line 66 and `src/rng.ts` lines
   163–168 (the bias figure is for a 30-symbol strip; for 60 and 40 it is still under 1 in 10⁸), the
   `parity.test.ts` comments above, and `tools/assetgen/mock.py`, which composes `mock-game.png` from
   `reelStrips.json`'s `base` at [5, 4, 7, 6, 2] and would now draw a different picture.
