# Synth Run · RTP, retuned for decimal pays (step 86 / SR-3)

**Date:** 2026-12-15 · **By:** the mathematician · **Maths measured:** `games/synth-run/math/` as step 86
left it (the strips and pays below; maths golden hash `4c1d4ed8…452c`, computed with the backend's own
`mathsHash()`; the spin hash is recorded by the backend, see "The golden hashes") · **Where:** locally, in
process, on the owner's machine (node v22.17.1, win32-x64). Nothing ran against production or the AWS
Lambda (the owner, QUESTIONS.md Q14). No 100,000,000-spin run (the owner, Q20).

The owner lifted P6 ("measure, never tune") for Synth Run once more (QUESTIONS.md Q38 and Q40 a,
2026-12-15, after Q36 b and Q39 b made decimal pays legal at step 85): **every three of a kind pays
0.1× the total bet**, the reels and the four and five pays change, and the RTP stays inside
**93 %–94 %** (Q29). SR-2's measurement of the maths step 86 replaced (93.426852 %) and SR-1's
(639.288066 %) are kept at the end of this report as the history.

## The result in one paragraph

**Synth Run now returns 93.592988 % of the stake: on average a spin keeps 6.41 % of what it costs.**
That is the exact figure, **695,000 / 742,577**, computed from the maths files alone over all
742,577 stop combinations, inside the owner's band. The hit frequency is **33.4854 %** (exact; a win
on one spin in 2.99), the volatility (the standard deviation of win ÷ total bet) is **2.3167** (exact;
it was 3.1967) and the largest possible win is **53.3×** the total bet (it was 144×). **12.1962 %** of
spins win something but LESS than the stake, **0.9241 %** win exactly the stake and **20.3652 %** win
MORE. The Monte Carlo through the real engine: 1,000,000 spins, **93.9257 % (99 % interval
93.3276 %–94.5237 %): PASS**; the final 10,000,000 spins, **93.6040 % (93.4152 %–93.7927 %): PASS,
−0.15 standard errors**.

---

## What step 86 changed (the full design reasoning is in `reelStrips.json`'s and `paytable.json`'s notes)

| pays (× the total bet, for 3 / 4 / 5 of a kind) | step 83 (SR-2) | step 86 (SR-3) |
|---|---|---|
| PIC1 | 5 / 12 / 50 | **0.1 / 3 / 8** |
| PIC2, PIC3, PIC4 | 2 / 5 / 20 | **0.1 / 1.5 / 4** |
| A, K, Q, 10, 9 | 1 / 3 / 7 | **0.1 / 0.5 / 1** |

| copies per reel (new) | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
|---|---|---|---|---|---|
| PIC1 | 1 | 1 | 1 | 1 | 1 |
| PIC2, PIC3, PIC4 (each) | 2 | 2 | 2 | 1 | 1 |
| A, K, Q, 10, 9 (each) | 2 | 2 | 2 | 1 | 1 |
| WILD | 0 | 2 | 2 | 2 | 2 |
| **length** | **17** | **19** | **19** | **11** | **11** |

```
reel 1  PIC2 A PIC2 A PIC3 K PIC3 K PIC4 Q PIC4 Q 10 9 10 9 PIC1
reel 2  PIC4 Q PIC4 Q WILD 10 9 10 9 PIC1 PIC2 A PIC2 A WILD PIC3 K PIC3 K
reel 3  PIC3 K PIC3 K WILD PIC2 A PIC2 A PIC1 10 9 10 9 WILD PIC4 Q PIC4 Q
reel 4  WILD PIC1 PIC4 Q PIC3 K WILD PIC2 A 10 9
reel 5  WILD PIC2 9 PIC1 A Q WILD PIC3 10 PIC4 K
```

§8.5's tiers are kept (PIC1 alone at the top, PIC2 = PIC3 = PIC4, the five royals identical), so the
paytable popup pages as before. §8.1's wilds are kept: none on reel 1, two on each of reels 2–5.

**Why it works.** At 0.1× a three of a kind can only be a small part of the return (here 15.70 of the
93.59 points), so the return has to come from four and five of a kind, at the modest pays the owner
asked for. Three choices make that possible:

1. **Even reels.** Every paying symbol has the same number of copies on a reel, except PIC1, the top
   payer, which has half as many on reels 1–3. (Step 83's uneven reels, Q30, are gone.)
2. **Short reels 4 and 5 (11 long, two wilds each).** The cell under a line on reel 4 is that line's
   symbol or a WILD 3 times in 11, and the same on reel 5, so a run of three grows to four 3 times in
   11 and to five 9 times in 121. Four and five of a kind carry **83.22 %** of the return.
3. **The same four pairs on reels 1–3** (PIC2 + A, PIC3 + K, PIC4 + Q, 10 + 9, each laid X Y X Y, in a
   different block order on each reel). The order of a strip changes no line's chance, so the RTP is
   the same for any order; it changes how line wins group into SPINS. Measured with these counts and
   pays:

| order of reels 1–3 | hit frequency | volatility | largest win |
|---|---|---|---|
| each symbol's copies spread apart | 61.27 % | 1.9484 | 23.6× |
| pairs, different on each reel | 44.74 % | 2.1377 | 40.4× |
| **the same pairs on reels 1–3 (built)** | **33.4854 %** | **2.3167** | **53.3×** |

   The built order wins on one spin in three, not on three spins in five: fewer, slightly larger wins,
   for the owner's "not a pay line on nearly every spin", still well under step 83's volatility.

**The cost, stated:** on reels 4 and 5 a WILD is in view on 6 of the 11 stops (on reels 2 and 3, 6 of
19), so wilds are seen often; the strips are short, so a spinning reel repeats quickly; and reels 1–3
often show one symbol on their top and bottom rows.

---

## Method

Two independent methods, which must agree. Neither one is checked against itself. (Unchanged since
SR-1, with (B-all) from SR-2 and the unit of step 85: every win is counted in whole HUNDREDTHS of the
total bet, so a 0.1× pay is 10 and every sum stays a whole number.)

### (A) Exact, from the maths files alone (`tools/sim/exact.ts`)

It does not import `packages/math-engine`. It reads the six JSON files as data and scores with its own
code, written from ARCHITECTURE §8.2–§8.5:

- a spin is five **independent, uniform** reel stops, each on its own strip, `% n` per reel (§8.2);
- a payline reads one row per reel (§8.4); its symbol on reel 1 is S (never the wild: reel 1 has none);
  its run is the leading count of cells that are S or the wild; it pays `paytable[S][run]` × the total
  bet when the run is 3 or more (§8.3, §8.5 as amended at step 85: a pay may be a decimal);
- so a spin's win ÷ its total bet is X, a whole number of hundredths, and **RTP = E[X]**, whatever the
  bet level (every pay × every bet level is a whole coin: the validator's C2).

**(A1) the line formula.** With c_r(S) the copies of S on reel r, m_r(S) = c_r(S) + c_r(WILD) and n_r
reel r's length:

```
combos(S, k) = c_1(S) × m_2(S) × … × m_k(S) × (n_{k+1} − m_{k+1}(S)) × n_{k+2} × … × n_5
               (for k = 5 the bracket and the tail are absent)
RTP          = 50 lines × Σ_S Σ_{k=3..5} paytable[S][k] × combos(S, k)  ÷  (n_1 × … × n_5)
```

**(A2) the full enumeration.** All 17 × 19 × 19 × 11 × 11 = **742,577** stop combinations, each scored,
counted into a histogram of X: the hit frequency, the exact standard deviation and the exact win bands,
whose mean must equal (A1) as a fraction. It also records the first combination that pays the largest
win.

### (B) Monte Carlo through the real engine (`tools/sim/montecarlo.ts`)

- Each spin: one stop per reel, in reel order, each drawn against that reel's own strip length (the slot
  service's `rollOffsets` rule); then `evaluateSpin` from `packages/math-engine/src/index.ts`, called
  with exactly the arguments the slot service passes, including its rounding of each line win to the
  nearest coin (step 85).
- Generator: **xoshiro128\*\*** seeded by **SplitMix64** (`tools/sim/prng.ts`), rejection-sampled so
  every stop is exactly uniform.
- Bet: level 0 (100,000 coins), the default. RTP does not depend on it (§8.5).
- **How the interval is computed:** the RTP estimate is the sample mean of X over N spins; the standard
  error is SE = s / √N with s the sample standard deviation (divisor N − 1); the 99 % interval is
  mean ± 2.5758 × SE (the normal approximation, justified by the central limit theorem at millions of
  spins). The hit frequency's interval is p̂ ± 2.5758 × √(p̂(1 − p̂)/N). All sums are exact (BigInt).

### (B-all) The real engine on every combination (`--exhaustive`)

Not run for this report: (A) and (B) agree (it is run only when they disagree, as at SR-2).

### PASS

**PASS = (A)'s RTP lies inside (B)'s 99 % interval.** A correct engine passes 99 runs in 100; a FAIL on
a fresh seed means look, and a FAIL that repeats means the engine and the maths disagree.

---

## (A) Exact

| figure | value |
|---|---|
| stop combinations | 742,577 (17 × 19 × 19 × 11 × 11) |
| one line's total pay over all combinations | 13,900 × the total bet |
| **RTP** | 50 × 13,900 / 742,577 = **695,000 / 742,577 = 93.592988 %** |
| (A1) = (A2) exactly, as fractions | **yes** |
| **hit frequency** | 2,055 / 6,137 = **33.4854 %** (one spin in 2.986) |
| a spin wins something but LESS than the stake (above 0×, under 1×) | **12.1962 %** |
| a spin returns exactly the stake (1×) | **0.9241 %** |
| a spin returns MORE than the stake (over 1×) | **20.3652 %** |
| **volatility** (standard deviation of X) | **2.3167** |
| largest possible win | **53.3×** the total bet, on 1 of the 742,577 combinations, at stops [8, 2, 13, 0, 9] |

The hit frequency's denominator is 6,137 because whether a spin wins at all is decided by reels 1–3
alone (a pay needs a run of 3), and 17 × 19 × 19 = 6,137.

**Where the return comes from, by run** (the 50 lines together):

| run | points of RTP | share of the return |
|---|---|---|
| three of a kind (every one 0.1×) | 15.7021 | 16.78 % (2,332 of 13,900) |
| four of a kind | 40.5616 | 43.34 % (6,024 of 13,900) |
| five of a kind | 37.3296 | 39.89 % (5,544 of 13,900) |

**By symbol and run** (the column sums to 93.5930 %, up to rounding):

| symbol (pays) | 3 | 4 | 5 | the symbol's share |
|---|---|---|---|---|
| PIC1 (0.1 / 3 / 8) | 0.5333 % | 4.3632 % | 4.3632 % | 9.2597 % |
| PIC2, PIC3, PIC4, each (0.1 / 1.5 / 4) | 1.8961 % | 7.7568 % | 7.7568 % | 17.4097 % |
| A, K, Q, 10, 9, each (0.1 / 0.5 / 1) | 1.8961 % | 2.5856 % | 1.9392 % | 6.4209 % |

(For example A × 3 is 2 × 4 × 4 × 8 × 11 = 2,816 combinations for one line: 2 A on reel 1; 2 A + 2
WILD on reels 2 and 3; 11 − 3 = 8 cells on reel 4 that are neither A nor WILD; any of reel 5's 11. And
50 × 0.1 × 2,816 / 742,577 = 1.8961 %. PIC1 × 5 is 1 × 3 × 3 × 3 × 3 = 81, and 50 × 8 × 81 / 742,577
= 4.3632 %.)

### The largest possible win, 53.3×, at stops [8, 2, 13, 0, 9]

```
row 0   PIC4  PIC4  9     WILD  PIC4
row 1   Q     Q     WILD  PIC1  K
row 2   PIC4  WILD  PIC4  PIC4  WILD
```

Reel 1 shows PIC4 (rows 0 and 2) and Q (row 1). Eighteen lines pay: **thirteen PIC4 × 5** (lines 3, 8,
9, 18, 20, 25, 26, 27, 29, 40, 48, 49, 50; 4 each), **two Q × 4** (lines 11 and 47, 0.5 each), **two Q × 3**
(lines 1 and 33, 0.1 each) and **one PIC4 × 3** (line 38, 0.1): 52 + 1 + 0.2 + 0.1 = **53.3**, which is
5,330,000 coins at the default bet. (`tools/sim/test/crosscheck.test.ts` asserts every line of it in the
engine and in (A)'s own scorer.)

### Win bands (X = win ÷ total bet)

| win ÷ total bet | exact probability (A) | combinations | share of all winnings (A) |
|---|---|---|---|
| no win (0×) | 66.5146 % | 493,922 | 0.00 % |
| above 0× and under 1× | 12.1962 % | 90,566 | 6.09 % |
| 1× to under 2× | 6.9271 % | 51,439 | 10.43 % |
| 2× to under 5× | 8.4181 % | 62,511 | 29.15 % |
| 5× to under 10× | 4.4410 % | 32,978 | 32.70 % |
| 10× to under 20× | 1.4170 % | 10,522 | 19.41 % |
| 20× to under 50× | 0.0855 % | 635 | 2.19 % |
| 50× to under 100× | 0.0005 % | 4 | 0.03 % |
| 100× and above | 0.0000 % | 0 | 0.00 % |

## (B) Monte Carlo through the real engine

| run | N | seed | time | RTP | SE | 99 % interval | hit frequency (99 % interval) | volatility | check |
|---|---|---|---|---|---|---|---|---|---|
| first (Q14) | 1,000,000 | 20261213 | 4.0 s | 93.9257 % | 0.2322 % | 93.3276 %–94.5237 % | 33.5243 % (33.4027 %–33.6459 %) | 2.3217 | **PASS**, −1.43 SE |
| **final** | **10,000,000** | **20261213** | **39.5 s** (252,886 spins a second) | **93.6040 %** | **0.0733 %** | **93.4152 %–93.7927 %** | **33.4802 %** (33.4418 %–33.5187 %) | **2.3172** | **PASS**, −0.15 SE |

The first 1,000,000 spins of the final run are the first run (same seed). Both runs met
the largest possible win, 53.3×, first at stops [8, 2, 13, 0, 9]. The exact hit frequency, 33.4854 %,
lies inside both runs' hit-frequency intervals.

Observed bands, final run (10,000,000 spins), against the exact ones above:

| win ÷ total bet | observed (B) | spins in (B) | exact (A) |
|---|---|---|---|
| no win (0×) | 66.5198 % | 6,651,978 | 66.5146 % |
| above 0× and under 1× | 12.1900 % | 1,219,002 | 12.1962 % |
| 1× to under 2× | 6.9335 % | 693,349 | 6.9271 % |
| 2× to under 5× | 8.4099 % | 840,994 | 8.4181 % |
| 5× to under 10× | 4.4375 % | 443,750 | 4.4410 % |
| 10× to under 20× | 1.4232 % | 142,318 | 1.4170 % |
| 20× to under 50× | 0.0856 % | 8,560 | 0.0855 % |
| 50× to under 100× | 0.0005 % | 49 | 0.0005 % |

## The check

**PASS** (first run, 1,000,000): (A) = 93.5930 % lies inside [93.3276 %, 94.5237 %]; −1.43 standard
errors.

**PASS** (final run, 10,000,000, seed 20261213, the simulator's default, not chosen after the fact):
(A) = 93.5930 % lies inside [93.4152 %, 93.7927 %]; **−0.15 standard errors** (the limit is ±2.58).

## The can-fail proof

A check that cannot fail proves nothing. One pay is changed **in an in-memory copy** (`withPay`; the
file is never touched): **9 × 3 pays 0.2 instead of 0.1**, one tenth of the stake more on the cheapest
pay. Predicted shift (A1): 50 lines × (0.2 − 0.1) × 2,816 / 742,577 = **+1.8961 points**; (A') =
37,320 / 39,083 = **95.489087 %**. `pnpm sim --spins 10000000 --change 9:3:0.2`, seed 20261213:

| | result |
|---|---|
| **(A') against (B) on the real maths** | **FAIL**, +25.73 SE (must fail) |
| (B') the engine on the changed copy, same stops | 93.6040 % → 95.5016 % (SE 0.0737 %, 99 % interval 95.3119 %–95.6913 %): **+1.8976** (predicted +1.8961) |
| (A') against (B') | **PASS**, −0.17 SE |
| the tool's verdict | **"shown"**, exit code 0 |

**The check's limit:** at 10,000,000 spins the 99 % half-width is about ±0.19 points, so a disagreement
smaller than about a fifth of a point can pass a single run. (B-all), the engine on all 742,577
combinations, has no such limit, and on these short strips it takes seconds rather than minutes.

## The golden hashes

The maths changed on purpose, so both hashes move. **`pnpm golden` stops before printing them**:
`golden: spin 0 event 0 mult is 0.1, which is not a safe integer.` The backend's
`games/synth-run/service/test/golden.ts` hashes every event's `mult` through `int()`, which refuses a
decimal; step 85 made decimals legal but had no decimal pay to meet. That file is the backend's
(the handoff note proposes the change). The **maths hash**, which does not depend on spins, was
computed by calling that file's own `mathsHash()` unchanged: **`4c1d4ed87125e66164af98954c606fdf3259e422a57e18ee31221999b751452c`**
(was `6d1797ee…2bcc`). The spin hash is recorded by the backend, once its fix lands.

---

## Reproduce it

From the repository root:

```
pnpm sim                                                  (1,000,000 spins, seed 20261213: PASS −1.43)
pnpm sim --spins 10000000                                 (the final run: PASS −0.15)
pnpm sim --spins 10000000 --change 9:3:0.2                (the same, with the can-fail proof: shown)
pnpm sim --spins 2 --exhaustive                           (B-all: the engine on every combination)
pnpm sim:test                                             (the simulator's tests: 33 pass)
```

The same seed gives the same figures to the last digit; the times will differ by machine.

---

## History: SR-2 (2026-12-14, step 83), the maths step 86 replaced

SR-2 tuned Synth Run from 639 % into the band while every pay was still a whole multiple of the total
bet. **Step 86 replaced those maths; the figures below describe them, not the live game.** They are kept
unchanged (maths golden hash `6d1797ee…2bcc`, spin hash `a0531e79…b07a` at the time).

| | pays (× the total bet, for 3 / 4 / 5 of a kind) |
|---|---|
| PIC1 | 8 / 20 / 50 → **5 / 12 / 50** |
| PIC2, PIC3, PIC4 | 5 / 12 / 30 → **2 / 5 / 20** |
| A, K, Q, 10, 9 | 2 / 5 / 15 → **1 / 3 / 7** |

| copies per reel (step 83) | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
|---|---|---|---|---|---|
| PIC1 | 1 | 2 | 12 | 3 | 3 |
| PIC2 | 7 | 2 | 2 | 4 | 4 |
| PIC3 | 1 | 15 | 2 | 4 | 4 |
| PIC4 | 1 | 2 | 16 | 4 | 4 |
| A | 7 | 2 | 2 | 5 | 5 |
| K | 7 | 2 | 2 | 5 | 5 |
| Q | 2 | 16 | 2 | 5 | 5 |
| 10 | 2 | 15 | 2 | 4 | 4 |
| 9 | 2 | 2 | 18 | 4 | 4 |
| WILD | 0 | 2 | 2 | 2 | 2 |
| **length** | **30** | **60** | **60** | **40** | **40** |

- **Exact RTP 100,901 / 108,000 = 93.426852 %** over all 172,800,000 combinations ((A1) = (A2)); hit
  frequency 2,027 / 10,800 = 18.7685 %; the stake back exactly 3.5989 %; more than the stake (2× or
  more) 15.1696 %; no win smaller than the stake (the smallest pay was 1×); volatility 3.1967; largest
  win 144× the total bet on 2 combinations, the first at stops [10, 1, 2, 23, 6].
- **Why it worked:** every win was at least the whole stake, so the only strong lever was the chance
  that one line is a run of three: reels 1, 2 and 3 favoured different symbols (A K PIC2 / Q 10 PIC3 / 9
  PIC4 PIC1), making it 972 in 108,000 (0.9 %). Royals 1 / 3 / 8 gave 94.256944 %; the royals' five of
  a kind 8 → 7 took it to 93.426852 %.
- **Exact win bands:** no win 81.2315 %; 1× to under 2× 3.5989 %; 2× to under 5× 8.6828 %; 5× to under
  10× 4.2325 %; 10× to under 20× 1.6733 %; 20× to under 50× 0.5382 %; 50× to under 100× 0.0396 %;
  100× to under 250× 0.0032 %.
- **Monte Carlo through the real engine, seed 20261213, bet 100,000:** 1,000,000 spins in 4.8 s,
  93.7212 % (SE 0.3217 %, 99 % interval 92.8926 %–94.5498 %), PASS −0.91 SE; **10,000,000 spins in
  49.2 s, 93.7421 % (SE 0.1014 %, 99 % interval 93.4809 %–94.0032 %), FAIL −3.11 SE**; hit frequency
  18.7922 % (18.7604 %–18.8241 %); volatility 3.2063.
- **The FAIL was looked into:** the real engine on all 172,800,000 combinations (`--exhaustive`, 758.0 s)
  gave exactly 100,901 / 108,000 with a histogram equal to (A2)'s in every bin, so the FAIL was that
  seed's sampling (about 1 in 535). Four more 10,000,000-spin seeds passed: seed 1 93.4534 % (−0.26 SE),
  seed 2 93.4920 % (−0.64), seed 3 93.5022 % (−0.74), seed 4 93.2855 % (+1.40); all five together,
  50,000,000 spins, 93.4950 % (99 % interval 93.3785 %–93.6116 %), −1.51 SE.
- **Can-fail proof:** 9 × 3 from 1 to 2 in memory, +6.2963 points predicted ((A') 99.723148 %); against
  the real run it failed by +58.99 SE (seed 20261213) and +61.78 SE (seed 1); the engine on the changed
  copy moved +6.2918 and +6.3090; on seed 1 (A') against (B') passed, −0.37 SE ("shown").

## History: SR-1 (2026-12-13), the maths step 83 replaced

SR-1 measured Synth Run's maths as they were from step 09 to step 82 (the pays 8/20/50, 5/12/30,
2/5/15 and five 30-symbol near-even strips; maths golden hash `d15b7f71…476f` at the time). **Step 83
replaced those maths; the figures below describe them, not the live game.** They are kept unchanged.

- **Exact RTP 155,347 / 24,300 = 639.288066 %** over all 24,300,000 combinations ((A1) = (A2)); hit
  frequency 4,079 / 9,000 = 45.3222 %; volatility 12.8769; largest win 365× the total bet on 2
  combinations (first met at stops [29, 24, 20, 28, 19]).
- **Monte Carlo through the real engine, seed 20261213, bet 20,000 (the default then):** 1,000,000
  spins, 640.1982 % (SE 1.2895 %, 99 % interval 636.8767 %–643.5197 %), PASS −0.71 SE; **10,000,000
  spins in 47.9 s, 639.3489 % (SE 0.4070 %, 99 % interval 638.3005 %–640.3973 %), PASS −0.15 SE**; hit
  frequency 45.3199 % (45.2793 %–45.3604 %); volatility 12.8710.
- **Can-fail proof:** 9 × 3 from 2 to 3 in memory, +11.5741 points predicted; against the real run it
  failed by +28.29 SE; the engine on the changed copy moved +11.5789 and passed.
- **Why so high:** each pay is a multiple of the WHOLE total bet and all 50 lines are played, so a
  three-of-a-kind of the lowest symbol on one line paid 2× the stake, and a spin often won on several
  lines. The pays were placeholders "chosen to be round, not computed". The owner's answer (Q19 b, Q29 a)
  was this ticket.
