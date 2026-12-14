# Synth Run · RTP, tuned into the owner's band (step 83 / SR-2)

**Date:** 2026-12-14 · **By:** the mathematician · **Maths measured:** `games/synth-run/math/` as step 83
left it (the strips and pays below; maths golden hash `6d1797ee…2bcc`, spin hash `a0531e79…b07a`; both moved on purpose) · **Where:** locally, in process, on
the owner's machine (node v22.17.1, win32-x64). Nothing ran against production or the AWS Lambda (the
owner, QUESTIONS.md Q14). No 100,000,000-spin run (the owner, Q20).

The owner lifted P6 ("measure, never tune") for Synth Run for this one ticket (QUESTIONS.md Q19 b and
Q29 a, 2026-12-14): bring the RTP into **93 %–94 %**, Viking Raid's band. SR-1's measurement of the
maths step 83 replaced, 639.288066 %, is kept at the end of this report as the history.

## The result in one paragraph

**Synth Run now returns 93.426852 % of the stake: on average a spin keeps 6.57 % of what it costs.**
That is the exact figure, **100,901 / 108,000**, computed from the maths files alone over all
172,800,000 stop combinations, and it lies inside the owner's band. The hit frequency is **18.7685 %**
(exact; a win on one spin in 5.3), the volatility (the standard deviation of win ÷ total bet) is
**3.1967** (exact) and the largest possible win is **144×** the total bet. The Monte Carlo through the
real engine: 1,000,000 spins, **93.7212 % (99 % interval 92.8926 %–94.5498 %): PASS**; the final
10,000,000 spins on the same seed, **93.7421 % (93.4809 %–94.0032 %): FAIL, −3.11 standard errors**.
That FAIL was looked into, as the rule below requires, and it is sampling, not the engine: **the real
engine run on all 172,800,000 combinations gives exactly 100,901 / 108,000, with a histogram equal to
the exact one in every bin**, and four further 10,000,000-spin seeds all PASS.

---

## What step 83 changed (the full design reasoning is in `reelStrips.json`'s and `paytable.json`'s notes)

| | pays (× the total bet, for 3 / 4 / 5 of a kind) |
|---|---|
| PIC1 | 8 / 20 / 50 → **5 / 12 / 50** |
| PIC2, PIC3, PIC4 | 5 / 12 / 30 → **2 / 5 / 20** |
| A, K, Q, 10, 9 | 2 / 5 / 15 → **1 / 3 / 7** |

| copies per reel (new) | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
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

(Every strip was 30 long before, each a near-even mix with two wilds on each of reels 2–5.) §8.5's
tiers are kept: PIC1 alone at the top, PIC2 = PIC3 = PIC4, the five royals identical.

**Why it works.** Every win is at least the whole total bet (the validator's P6 and P7 make 1 / 2 / 3 the
lowest row), and all 50 lines are always played, so the only lever strong enough is the chance that one
line is a run of three or more. On the old near-even reels it was 820 in 27,000 (3.04 %), and even the
minimum paytable returned 44,603 / 24,300 = 183.551440 %. Reels 1, 2 and 3 now favour different symbols
(A K PIC2 / Q 10 PIC3 / 9 PIC4 PIC1), so whichever symbol leads a line, at least two of its first three
reels are against it: one line is a run of three or more **972 times in 108,000, exactly 0.9 %**. The
longer reels 2–5 keep two wilds each, so the wild's share falls from 1 in 15 to 1 in 30 (reels 2–3) and
1 in 20 (reels 4–5). Reels 4 and 5 stay near-even; they only decide four and five of a kind. The pays
came last: royals 1 / 3 / 8 gave 94.256944 %, and the royals' five of a kind 8 → 7 took it to
93.426852 % (50 × 28,688 / 172,800,000 = 0.8301 points).

---

## Method

Two independent methods, which must agree. Neither one is checked against itself. (Unchanged since
SR-1, with one addition, (B-all).)

### (A) Exact, from the maths files alone (`tools/sim/exact.ts`)

It does not import `packages/math-engine`. It reads the six JSON files as data and scores with its own
code, written from ARCHITECTURE §8.2–§8.5:

- a spin is five **independent, uniform** reel stops, each on its own strip, `% n` per reel (§8.2);
- a payline reads one row per reel (§8.4); its symbol on reel 1 is S (never the wild: reel 1 has none);
  its run is the leading count of cells that are S or the wild; it pays `paytable[S][run]` × the total
  bet when the run is 3 or more (§8.3, §8.5);
- so a spin's win ÷ its total bet is a whole number X, and **RTP = E[X]**, whatever the bet level.

**(A1) the line formula.** With c_r(S) the copies of S on reel r, m_r(S) = c_r(S) + c_r(WILD) and n_r
reel r's length:

```
combos(S, k) = c_1(S) × m_2(S) × … × m_k(S) × (n_{k+1} − m_{k+1}(S)) × n_{k+2} × … × n_5
               (for k = 5 the bracket and the tail are absent)
RTP          = 50 lines × Σ_S Σ_{k=3..5} paytable[S][k] × combos(S, k)  ÷  (n_1 × … × n_5)
```

**(A2) the full enumeration.** All 30 × 60 × 60 × 40 × 40 = **172,800,000** stop combinations, each
scored, counted into a histogram of X: the hit frequency, the exact standard deviation and the exact
win bands, whose mean must equal (A1) as a fraction. **It took 0.3 s** (once every line on a partial
combination has stopped matching, all combinations of the remaining reels are counted at once). It also
records the first combination that pays the largest win.

### (B) Monte Carlo through the real engine (`tools/sim/montecarlo.ts`)

- Each spin: one stop per reel, in reel order, each drawn against that reel's own strip length (the slot
  service's `rollOffsets` rule); then `evaluateSpin` from `packages/math-engine/src/index.ts`, called
  with exactly the arguments the slot service passes.
- Generator: **xoshiro128\*\*** seeded by **SplitMix64** (`tools/sim/prng.ts`), rejection-sampled so
  every stop is exactly uniform.
- Bet: level 0 (100,000 coins), the default since step 82. RTP does not depend on it (§8.5).
- **How the interval is computed:** the RTP estimate is the sample mean of X over N spins; the standard
  error is SE = s / √N with s the sample standard deviation (divisor N − 1); the 99 % interval is
  mean ± 2.5758 × SE (the normal approximation, justified by the central limit theorem at millions of
  spins). The hit frequency's interval is p̂ ± 2.5758 × √(p̂(1 − p̂)/N). All sums are exact (BigInt).

### (B-all) The real engine on every combination (`--exhaustive`, new at step 83)

`evaluateSpin` called on all 172,800,000 stop combinations, counted into a histogram and compared with
(A2)'s **bin for bin**. If they are equal, the engine's exact RTP is (A)'s, and any Monte Carlo
difference is sampling; if not, the first differing bin says where to look. It takes minutes, so it runs
only on request.

### PASS

**PASS = (A)'s RTP lies inside (B)'s 99 % interval.** A correct engine passes 99 runs in 100; a FAIL on
a fresh seed means look, and a FAIL that repeats means the engine and the maths disagree.

---

## (A) Exact

| figure | value |
|---|---|
| stop combinations | 172,800,000 (30 × 60 × 60 × 40 × 40) |
| one line's total pay over all combinations | 3,228,832 × the total bet |
| **RTP** | 50 × 3,228,832 / 172,800,000 = **100,901 / 108,000 = 93.426852 %** |
| (A1) = (A2) exactly, as fractions | **yes** |
| **hit frequency** | 2,027 / 10,800 = **18.7685 %** (one spin in 5.328) |
| a spin returns exactly the stake (1×) | **3.5989 %** |
| a spin returns MORE than the stake (2× or more) | **15.1696 %** |
| **volatility** (standard deviation of X) | **3.1967** |
| largest possible win | **144×** the total bet, on 2 of the 172,800,000 combinations; the first at stops [10, 1, 2, 23, 6] |

The hit frequency's denominator is 10,800 because whether a spin wins at all is decided by reels 1–3
alone (a pay needs a run of 3), and 30 × 60 × 60 = 108,000 = 10 × 10,800.

Each line's RTP by symbol and run (the 50 lines together; the column sums to 93.4269 %):

| symbol (pays) | 3 | 4 | 5 | the symbol's share |
|---|---|---|---|---|
| PIC1 (5 / 12 / 50) | 11.3426 % | 3.4028 % | 2.0255 % | 16.7709 % |
| PIC2 (2 / 5 / 20) | 8.8148 % | 3.3056 % | 2.3333 % | 14.4537 % |
| PIC3 (2 / 5 / 20) | 5.3519 % | 2.0069 % | 1.4167 % | 8.7755 % |
| PIC4 (2 / 5 / 20) | 5.6667 % | 2.1250 % | 1.5000 % | 9.2917 % |
| A (1 / 3 / 7) | 4.2778 % | 2.2458 % | 1.1116 % | 7.6352 % |
| K (1 / 3 / 7) | 4.2778 % | 2.2458 % | 1.1116 % | 7.6352 % |
| Q (1 / 3 / 7) | 5.5000 % | 2.8875 % | 1.4292 % | 9.8167 % |
| 10 (1 / 3 / 7) | 5.3519 % | 2.4083 % | 0.9917 % | 8.7519 % |
| 9 (1 / 3 / 7) | 6.2963 % | 2.8333 % | 1.1667 % | 10.2963 % |

(For example A × 3 is 7 × 4 × 4 × 33 × 40 = 147,840 combinations for one line: 7 A on reel 1; 2 A + 2
WILD on reels 2 and 3; 40 − 7 = 33 cells on reel 4 that are neither A nor WILD; any of reel 5's 40. And
50 × 1 × 147,840 / 172,800,000 = 4.2778 %.)

### The largest possible win, 144×, at stops [10, 1, 2, 23, 6]

```
row 0   A     10     PIC1   9     PIC2
row 1   9     PIC3   WILD   A     9
row 2   PIC1  WILD   9      WILD  WILD
```

Reel 2 shows none of reel 1's symbols (A, 9, PIC1), so only lines through reel 2's WILD (row 2) can pass
it: 17 of the 50 lines, of which 12 pay. Lines 7, 11 and 33 (9 × 5, 7 each), 19 and 48 (PIC1 × 5, 50
each), 9, 39 and 41 (PIC1 × 3, 5 each), 29 (A × 4, 3), 47 (9 × 4, 3), 26 (A × 3, 1) and 37 (9 × 3, 1):
7 + 7 + 7 + 50 + 50 + 5 + 5 + 5 + 3 + 3 + 1 + 1 = **144**. (`tools/sim/test/crosscheck.test.ts` asserts
every line of it in the engine and in (A)'s own scorer.)

### Win bands (X = win ÷ total bet)

| win ÷ total bet | exact probability (A) | combinations | share of all winnings (A) |
|---|---|---|---|
| no win (0×) | 81.2315 % | 140,368,000 | 0.00 % |
| above 0× and under 1× | 0.0000 % | 0 | 0.00 % |
| 1× to under 2× | 3.5989 % | 6,218,960 | 3.85 % |
| 2× to under 5× | 8.6828 % | 15,003,924 | 26.05 % |
| 5× to under 10× | 4.2325 % | 7,313,781 | 29.41 % |
| 10× to under 20× | 1.6733 % | 2,891,462 | 23.00 % |
| 20× to under 50× | 0.5382 % | 929,995 | 14.75 % |
| 50× to under 100× | 0.0396 % | 68,416 | 2.56 % |
| 100× to under 250× | 0.0032 % | 5,462 | 0.38 % |
| 250× and above | 0.0000 % | 0 | 0.00 % |

No win is ever smaller than the stake: the smallest pay is 1× the total bet.

## (B) Monte Carlo through the real engine

| run | N | seed | time | RTP | SE | 99 % interval | hit frequency (99 % interval) | volatility | check |
|---|---|---|---|---|---|---|---|---|---|
| first (Q14) | 1,000,000 | 20261213 | 4.8 s | 93.7212 % | 0.3217 % | 92.8926 %–94.5498 % | 18.7532 % (18.6527 %–18.8537 %) | 3.2170 | **PASS**, −0.91 SE |
| **final** | **10,000,000** | **20261213** | **49.2 s** (203,231 spins a second) | **93.7421 %** | **0.1014 %** | **93.4809 %–94.0032 %** | **18.7922 %** (18.7604 %–18.8241 %) | **3.2063** | **FAIL, −3.11 SE** |

The first 1,000,000 spins of the final run are the first run (same seed). The largest win seen was 132×
(first at stops [10, 31, 2, 6, 8]); the largest possible, 144× on 2 combinations in 172,800,000, has
about an 11 % chance of appearing in 10,000,000 spins, and did not.

Observed bands, final run (10,000,000 spins), against the exact ones above:

| win ÷ total bet | observed (B) | spins in (B) | exact (A) |
|---|---|---|---|
| no win (0×) | 81.2078 % | 8,120,776 | 81.2315 % |
| 1× to under 2× | 3.5951 % | 359,509 | 3.5989 % |
| 2× to under 5× | 8.6875 % | 868,754 | 8.6828 % |
| 5× to under 10× | 4.2537 % | 425,372 | 4.2325 % |
| 10× to under 20× | 1.6690 % | 166,899 | 1.6733 % |
| 20× to under 50× | 0.5430 % | 54,297 | 0.5382 % |
| 50× to under 100× | 0.0411 % | 4,107 | 0.0396 % |
| 100× to under 250× | 0.0029 % | 286 | 0.0032 % |

## The check, and the FAIL

**PASS** (first run, 1,000,000): (A) = 93.4269 % lies inside [92.8926 %, 94.5498 %]; −0.91 standard
errors.

**FAIL** (final run, 10,000,000, seed 20261213): (A) = 93.4269 % lies OUTSIDE [93.4809 %, 94.0032 %];
the difference is −3.11 standard errors (the limit is ±2.58). The hit frequency agrees: the exact
18.7685 % lies inside (B)'s 18.7604 %–18.8241 %. The seed was not chosen after the fact: 20261213 is the
simulator's default and SR-1's seed.

**A FAIL on a fresh seed means look. What the look found:**

1. **(B-all), the decisive one: the real engine on every stop combination.** `evaluateSpin` scored all
172,800,000 combinations in 758.0 s (run while other simulations shared the machine). **The engine's
exact RTP is 100,901 / 108,000 = 93.426852 %, and its histogram equals (A2)'s in every bin.** So the
engine and the maths agree exactly, on every spin there is, not on average: no rare combination is
scored differently. The final run's −3.11 is therefore the sampling of seed 20261213's 10,000,000 spins;
a deviation that large or larger happens about once in 535 runs (two-sided normal tail, 0.19 %). Its
excess sits mostly in the 5× to 10× band (425,372 spins observed against 423,250 expected, about +3.3
standard deviations of that count).

2. **Four more seeds, 10,000,000 spins each, run after the FAIL, all PASS:**

| seed | N | RTP | SE | 99 % interval | hit frequency (99 % interval) | check |
|---|---|---|---|---|---|---|
| 1 | 10,000,000 | 93.4534 % | 0.1015 % | 93.1920 %–93.7148 % | 18.7784 % (18.7466 %–18.8102 %) | **PASS**, −0.26 SE |
| 2 | 10,000,000 | 93.4920 % | 0.1010 % | 93.2318 %–93.7523 % | 18.7765 % (18.7447 %–18.8083 %) | **PASS**, −0.64 SE |
| 3 | 10,000,000 | 93.5022 % | 0.1012 % | 93.2416 %–93.7628 % | 18.7838 % (18.7520 %–18.8156 %) | **PASS**, −0.74 SE |
| 4 | 10,000,000 | 93.2855 % | 0.1008 % | 93.0259 %–93.5451 % | 18.7552 % (18.7234 %–18.7870 %) | **PASS**, +1.40 SE |

(Seed 1's run took 54.8 s and measured a volatility of 3.2092; for seeds 2–4 only the lines above were
kept. Seeds 1–4 ran four at a time, in parallel.) All five 10,000,000-spin runs together, 50,000,000
spins: mean 93.4950 %, SE 0.0453 % (√ of the summed squared SEs, ÷ 5), 99 % interval 93.3785 %–93.6116 %;
(A) lies inside, −1.51 SE.

3. **Spin by spin:** `tools/sim/test/crosscheck.test.ts` scores 200,000 random spins with both the engine
and (A)'s own scorer and requires every line of every spin to be equal; it passes.

## The can-fail proof

A check that cannot fail proves nothing. One pay is changed **in an in-memory copy** (`withPay`; the
file is never touched): **9 × 3 pays 2 instead of 1**, the smallest possible change to the cheapest pay.
Predicted shift (A1): 50 lines × (2 − 1) × 217,600 / 172,800,000 = **+6.2963 points**; (A') =
107,701 / 108,000 = **99.723148 %**.

| | seed 20261213 (the final run) | seed 1 |
|---|---|---|
| **(A') against (B) on the real maths** | **FAIL**, +58.99 SE (must fail) | **FAIL**, +61.78 SE (must fail) |
| (B') the engine on the changed copy, same stops | 93.7421 % → 100.0339 %: **+6.2918** (predicted +6.2963) | 93.4534 % → 99.7624 %: **+6.3090** (predicted +6.2963) |
| (A') against (B') | FAIL, −2.97 SE: the same stops, so the same excursion as the final run | **PASS**, −0.37 SE |
| the tool's verdict | "NOT shown" (its rule needs the last line to pass) | **"shown"** |

So the check fails when the maths and the engine disagree by one pay step (by 59 and 62 standard errors),
and the engine on the changed copy moves by the predicted amount on both seeds. On seed 20261213 the last
line inherits that seed's excursion, as it must: (B') is the same 10,000,000 stops.

**The check's limit:** at 10,000,000 spins the 99 % half-width is about ±0.26 points, so a disagreement
smaller than about a quarter of a point can pass a single run. (B-all) has no such limit.

---

## Reproduce it

From the repository root:

```
pnpm sim                                                  (1,000,000 spins, seed 20261213)
pnpm sim --spins 10000000                                 (the final run: FAIL, −3.11 SE)
pnpm sim --spins 10000000 --change 9:3:2                  (the same, with the can-fail proof)
pnpm sim --spins 10000000 --seed 1 --change 9:3:2         (seed 1: PASS, and the proof shown)
pnpm sim --spins 2 --exhaustive                           (B-all: the engine on every combination)
pnpm sim:test                                             (the simulator's tests)
```

The same seed gives the same figures to the last digit; the times will differ by machine.

---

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
