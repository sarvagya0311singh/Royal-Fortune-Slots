# Viking Raid · RTP at gate 2 (VR-2, step 88)

**Date:** 2026-12-20 · **By:** the mathematician · **Maths measured:** `games/viking-raid/math/` as
VR-2 left it (the strips and pays below) · **Where:** locally, in process, on the owner's machine
(node v22.17.1, win32-x64). Nothing ran against production or the AWS Lambda (the owner, QUESTIONS.md
Q14). Monte Carlo runs of 1,000,000 and then 10,000,000 base spins, and no 100,000,000-spin run (Q20).

**What this file is.** The measurement the owner approves at gate 2 (the maths freeze): Viking
Raid's RTP with its free games, proved two independent ways, with the design reasoning and a summary
in plain words. **Today** it records the VR-2 design. **Later** a retune is written as a new section
at the top, with this one kept below as history (as `synth-run-rtp.md` does). **Why here:** the
simulator's reports live beside the simulator (`tools/sim/reports/`); the maths files carry the short
provenance, this file the full printout.

---

## Gate 2 in plain words

- **Viking Raid returns 93.729893 % of what is staked, free games included.** That is the exact
  figure, 565,623,134,488 / 603,460,773,045, worked out from the maths files over every one of the
  28,161,315 ways the reels can stop. It is inside your band, 93 %–94 % (P5). On average a player
  keeps back 6.27 % of every coin staked.
- **The real engine agrees.** 10,000,000 base spins, every free game played out and every spin scored
  by the same engine the slot service uses: 93.6652 %, 99 % interval 93.4701 %–93.8604 %. The exact
  figure is inside it (**PASS**, +0.85 standard errors). The first run, 1,000,000 spins, also passed
  (93.7815 %, −0.22).
- **The check can fail.** Changing one pay in memory (AXE × 4 from 1.5 to 2), or the retrigger award
  (5 to 20), moves the exact figure out of the interval (FAIL), and the Monte Carlo re-run on the
  changed copy moves with it (PASS). So the PASS above means something.
- **How often free games come:** one base spin in **121.3** shows 3 or more scatters. You set the
  awards (8, then 5 more per retrigger, no cap); the strips set how rare the scatter is.
- **How long a feature lasts:** **8.34 free games on average** (exact: 8 ÷ (1 − 5p) = 1,251,614 /
  150,001), finite because a free game retriggers only once in 121.3. **93.6 %** of features are the
  plain 8; one in 15.6 retriggers to 13 or more; one in 229 reaches 18; one in 3,157 reaches 23.
  **The rare worst case:** one feature in a million lasts **33** free games or more, one in a billion
  **48** or more. In 10,000,000 base spins (82,396 features) the longest was **28**. There is no cap,
  ever (your Q5); a longer feature is possible, only rarer still.
- **What a feature is worth:** **7.32 × the bet** on average. Free games pay exactly like the base
  game with no multiplier, so a feature is worth about 8.34 base spins: **6.44 %** of the RTP comes
  from free games and 93.56 % from base-game line wins.
- **How it feels:** a base spin wins on a line **31.56 %** of the time (one in 3.2, as Synth Run's one
  in three); the volatility is **2.3953** (Synth Run 2.3167); the largest win of one spin is **53.8×**
  the bet. Low-symbol lines always pay less than the bet; a middle picture's five of a kind pays 4×,
  the helmet's 10×.

---

## The design (the full reasoning is in `reelStrips.json`'s and `paytable.json`'s notes)

| pays (× the total bet, 3 / 4 / 5 of a kind) | |
|---|---|
| HELMET (the horned helmet, top tier) | **0.5 / 3 / 10** |
| AXE, LONGSHIP, RAVEN (middle tier, one row) | **0.2 / 1.5 / 4** |
| A, K, Q, 10, 9 (carved wood, low tier, one row) | **0.1 / 0.4 / 0.9** |
| WILD (Thor's hammer) | none: stands in for any paying symbol, never on reel 1 |
| SCATTER (the red shield with crossed war horns) | none: 3 or more anywhere trigger free games |

The tiers show at every count: the helmet pays 2.5, 2 and 2.5 times a middle picture, which pays 2,
3.75 and 4.4 times a rank. Every row rises strictly; every pay is a whole number of hundredths of
the total bet, so every pay × every rung of the ladder is a whole coin (the validator's C2).

| copies per reel | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
|---|---|---|---|---|---|
| HELMET | 2 | 2 | 2 | 2 | 2 |
| AXE, LONGSHIP, RAVEN (each) | 4 | 4 | 4 | 2 | 2 |
| A, K, Q, 10, 9 (each) | 4 | 4 | 4 | 2 | 2 |
| WILD | 0 | 4 | 4 | 4 | 4 |
| SCATTER | 1 | 1 | 1 | 1 | 1 |
| **length** | **35** | **39** | **39** | **23** | **23** |

```
reel 1  AXE A AXE A LONGSHIP K LONGSHIP K RAVEN Q RAVEN Q 10 9 10 9 HELMET SCATTER
        RAVEN Q RAVEN Q 10 9 10 9 AXE A AXE A LONGSHIP K LONGSHIP K HELMET
reel 2  RAVEN Q RAVEN Q WILD 10 9 10 9 HELMET AXE A AXE A WILD LONGSHIP K LONGSHIP K SCATTER
        AXE A AXE A WILD LONGSHIP K LONGSHIP K HELMET 10 9 10 9 WILD RAVEN Q RAVEN Q
reel 3  LONGSHIP K LONGSHIP K WILD AXE A AXE A HELMET 10 9 10 9 WILD RAVEN Q RAVEN Q SCATTER
        10 9 10 9 WILD RAVEN Q RAVEN Q HELMET LONGSHIP K LONGSHIP K WILD AXE A AXE A
reel 4  WILD HELMET RAVEN Q LONGSHIP K WILD AXE A 10 9 SCATTER WILD AXE 9 HELMET A Q WILD LONGSHIP 10 RAVEN K
reel 5  WILD AXE 9 HELMET A Q WILD LONGSHIP 10 RAVEN K SCATTER WILD HELMET RAVEN Q LONGSHIP K WILD AXE A 10 9
```

**Why these strips.**

1. **Long reels, because of the scatter.** It must be on all five reels (GDD D8), so each reel holds
   at least one, and a reel of length n shows it on 3 of n stops. On Synth Run's short reels (17, 19,
   19, 11, 11) one scatter each would trigger free games one spin in 19.5 with 10.8 games per feature
   (computed, not built): far too many, against "players do not get too many free games" (Q5). With
   one scatter on reels of 35, 39, 39, 23 and 23, it is one spin in 121.3, and no cap is needed.
2. **Synth Run's step-86 layout, doubled.** It is the layout you approved for its feel (Q41 a: a win
   on about one spin in three; Q42 a: wilds often in view on reels 4 and 5). Doubling it keeps every
   line's chance of a run of 3, 4 or 5 what it was there (only the one scatter cell dilutes it), so
   its reasoning carries over: short reels 4 and 5 with four wilds make a run of three often grow to
   four or five, where the return comes from; on reels 1 to 3 the same four pairs (AXE with A,
   LONGSHIP with K, RAVEN with Q, 10 with 9) are laid in blocks, in a different order on each reel and
   in each half, which keeps the hit frequency near one in three rather than most spins.
3. **The wilds** never on reel 1 (§8.3), four on each other reel, placed so no window shows two.
4. **One scatter per reel**, so "at most one per reel" (D9) holds trivially.

**Why these pays.** The tiers are yours (D5); the magnitudes are mine, inside your rules, following
your words for Synth Run (Q32: high symbols "3 or 4 times", low symbols "below the bet"). In order,
each figure computed with the exact formula on the final strips: Synth Run's own pays mapped across
gave 88.262800 % (below the band, and no tier at three of a kind); 0.5 / 3 / 10, 0.2 / 1.5 / 4,
0.1 / 0.5 / 1 gave 97.081900 % (above); the ranks' four and five lowered to 0.4 and 0.9 gave
**93.729893 %**. (These trials ran in throwaway scripts outside the repository, calling the
simulator's own functions; only the final design is in the files.)

Where the 87.70 points of base-game line RTP come from: the HELMET 11.01, the three middle pictures
51.16, the five ranks 25.52; three of a kind 22.05, four 34.05, five 31.60.

---

## (A) The exact figures (the RTP of record)

From `pnpm sim games/viking-raid/math` (the same at any spin count; these parts do not sample).

**(A1) the line formula** and **(A2) the full enumeration** of the base spin's line win:

- stop combinations 28,161,315 (35 × 39 × 39 × 23 × 23)
- base line RTP = 50 lines × 493,925.6 / 28,161,315 = **705,608 / 804,609 = 87.695763 %**; (A1) and
  (A2) equal exactly, as fractions
- a base spin wins on a line 160 / 507 = **31.5582 %** (one in 3.169); line-win volatility 2.2396
- largest one-spin win **53.8×**, in 4 of the 28,161,315 combinations, first at stops [8, 2, 14, 21, 12]
- 9.9247 % of spins win less than the stake, 1.3005 % exactly the stake, 20.3330 % more

**(A3) the scatter and the free games:**

| reel | scatter copies | length | chance a spin shows it |
|---|---|---|---|
| 1 | 1 | 35 | 3 / 35 = 8.5714 % |
| 2, 3 | 1 | 39 | 3 / 39 = 7.6923 % |
| 4, 5 | 1 | 23 | 3 / 23 = 13.0435 % |

| reels showing the scatter | stop combinations | probability |
|---|---|---|
| 0 | 16,588,800 | 58.906340 % |
| 1 | 9,296,640 | 33.012095 % |
| 2 | 2,043,648 | 7.256934 % |
| 3 | 220,320 | 0.782350 % (triggers) |
| 4 | 11,664 | 0.041419 % (triggers) |
| 5 | 243 | 0.000863 % (triggers) |

- p = P(3 or more) = 232,227 / 28,161,315 = **25,803 / 3,129,035 = 0.824631 %, one spin in 121.3**
  (the same for a retrigger: free games spin the same reels)
- 5p = 0.04123 < 1, so **E[free games per trigger] = 8 / (1 − 5p) = 1,251,614 / 150,001 = 8.344038**
  (Wald's identity: each game played adds 5 with chance p, so E[N] = 8 + 5p E[N])
- the feature's expected win = E[N] × E[L] = 8.344038 × 0.876958 = **7.317368 × the total bet**
- **RTP = E[L] + p × E[N] × E[L] = 87.695763 % + 6.034130 % = 565,623,134,488 / 603,460,773,045 =
  93.729893 %**
- (A2), counting triggers spin by spin, gives the same p and the same RTP as exact fractions
- the whole game's volatility (a base spin with its feature, exact) **2.3953**; a base spin pays
  anything, its feature included, **32.2293 %** of the time
- a trigger spin's own line win averages 0.2975× the bet, against 0.8770× for any spin: its scatters
  sit where line symbols would be

**How long a feature lasts, exactly.** Each free game "has" 5 more with chance p: a branching
process with 8 roots, whose size N has Dwass's law, P(N = 8 + 5k) = 8/(8 + 5k) × C(8 + 5k, k) ×
p^k × (1 − p)^(8 + 4k) (k retriggers). The law's mean is 8.344038, the formula's.

| free games | retriggers | P(exactly) | P(at least) | one feature in | one base spin in |
|---|---|---|---|---|---|
| 8 | 0 | 93.5902 % | 100 % | 1 | 121 |
| 13 | 1 | 5.9730 % | 6.4098 % | 15.6 | 1,892 |
| 18 | 2 | 0.4050 % | 0.4367 % | 229 | 27,768 |
| 23 | 3 | 0.0293 % | 0.0317 % | 3,156.8 | 382,811 |
| 28 | 4 | 0.0022 % | 0.0024 % | 41,547.3 | 5,038,283 |
| 33 | 5 | 1.74 × 10⁻⁶ | 1.89 × 10⁻⁶ | 528,318.5 | 64,067,245 |
| 38 | 6 | 1.40 × 10⁻⁷ | 1.53 × 10⁻⁷ | 6,543,988.2 | 793,565,400 |
| 48 | 8 | 9.66 × 10⁻¹⁰ | 1.06 × 10⁻⁹ | 947,601,266.2 | 114,912,123,711 |

Median 8 · 99th percentile 13 · 99.9th 18 · 99.99th 23 · one in a million at least 33 · one in a
billion at least 48. **I propose "one feature in a million" as the "rare worst case" of record: 33
free games** (open question 2 in the handoff note).

---

## (B) The Monte Carlo through the real engine (the independent check)

Seed 20261213, bet level 0 (100,000 coins). Each base spin is counted with its whole feature, so the
interval is over N independent base spins.

| run | base spins | free games played | time | RTP | standard error | 99 % interval | exact − mean | verdict |
|---|---|---|---|---|---|---|---|---|
| first | 1,000,000 | 66,795 | 6.2 s | 93.7815 % | 0.2399 % | 93.1634 %–94.3995 % | −0.22 SE | **PASS** |
| **final** | **10,000,000** | **687,628** | **63.8 s** | **93.6652 %** | **0.0758 %** | **93.4701 %–93.8604 %** | **+0.85 SE** | **PASS** |

The final run, in detail (exact figure in brackets):

- of the RTP: base-game line wins 87.6136 % (87.6958 %), free games 6.0516 % (6.0341 %): 93.54 % and
  6.46 % of it (93.56 % and 6.44 %)
- a base spin wins on a line 31.5302 %, 99 % interval 31.4924 %–31.5681 % (31.5582 %); pays anything,
  its feature included, 32.2025 % (32.2293 %)
- volatility 2.3956 (2.3953); base line win alone 2.2381 (2.2396)
- triggers 82,396: one in 121.4 base spins, 0.8240 %, 99 % interval 0.8166 %–0.8313 % (0.8246 %)
- retriggers 5,692 in 687,628 free games: 0.8278 % of free games (0.8246 %)
- free games per trigger: mean 8.3454 (8.3440); median 8; 99th percentile 13; 99.9th 18; **longest
  seen 28**
- the feature's mean win 7.3445× (7.3174×); a free game's mean line win 0.8801× (0.8770×)
- the largest win of a base spin with its feature 69.9× (stops [21, 19, 38, 10, 10], then 8 free
  games); the largest one-spin line win 53.8× (the exact maximum)
- engine "line win" events worth 0 coins, from lines led by the scatter through the in-memory zero
  row: 251,487 (never counted as hits; see the finding below)

| free games in the feature | features seen | share | exact share |
|---|---|---|---|
| 8 | 77,107 | 93.5810 % | 93.5902 % |
| 13 | 4,914 | 5.9639 % | 5.9730 % |
| 18 | 348 | 0.4224 % | 0.4050 % |
| 23 | 26 | 0.0316 % | 0.0293 % |
| 28 | 1 | 0.0012 % | 0.0022 % |

| win ÷ total bet (a base spin with its feature) | observed frequency | share of all winnings |
|---|---|---|
| no win | 67.7975 % | 0.00 % |
| above 0× and under 1× | 9.9148 % | 5.30 % |
| 1× to under 2× | 8.4448 % | 12.56 % |
| 2× to under 5× | 8.1738 % | 27.80 % |
| 5× to under 10× | 3.8923 % | 28.33 % |
| 10× to under 20× | 1.6350 % | 22.31 % |
| 20× to under 50× | 0.1411 % | 3.66 % |
| 50× to under 100× | 0.0005 % | 0.03 % |
| 100× and above | 0 | 0.00 % |

**One secondary figure, stated rather than hidden.** In the 1,000,000-spin run the trigger count
(8,000) was 2.72 standard errors below its expected 8,246, just outside its own 99 % band (the RTP
check itself passed, −0.22). I checked that it is chance and not a fault: the same count straight
from the strips with 20 other seeds gave z from −1.33 to +1.75, the driver with 4 other seeds −0.84 to
+0.93, and the final 10,000,000-spin run on the same seed gave 0.8240 % against 0.8246 % exact. A
−2.72 happens about once in 150 runs.

## The check, and the proof that it can fail

**PASS** (10,000,000 spins): (A3), the exact RTP of record = 93.7299 %, lies inside (B)'s 99 %
interval [93.4701 %, 93.8604 %], +0.85 standard errors (the limit is ±2.58).

| in-memory change | exact (A3') | (A3') against the real run (B) | (B') re-run on the copy, same seed | (A3') against (B') | |
|---|---|---|---|---|---|
| AXE × 4 pays 2 instead of 1.5 | 96.207467 % (+2.4776) | **FAIL**, +33.56 SE | 96.1512 % (moved +2.4860) | **PASS**, +0.72 SE | **shown** |
| a retrigger awards 20 instead of 5 | 94.623694 % (+0.8938); E[N] 9.579992 | **FAIL**, +12.65 SE | 94.5433 % (moved +0.8781); longest feature 168 | **PASS**, +1.02 SE | **shown** |

No file changed in either: `withPay` and `withFreeAward` (tools/sim/maths.ts) make in-memory copies.

**How the interval is computed.** The 99 % interval is the sample mean of X (a base spin's whole
win, its feature included, ÷ the total bet) ± 2.5758 × the standard error, the standard error being
the sample standard deviation (n − 1) ÷ √N. That is the normal approximation, which the central limit
theorem justifies at millions of spins with a finite variance (the exact variance is finite:
2.3953² ≈ 5.74). Every sum is exact (BigInt over an integer histogram of hundredths of the bet).

## A finding for the backend and the lead: the engine throws on a scatter-led line

`evaluateSpin` (packages/math-engine) reads line[0] as what a line is a run of and counts "the same
symbol or the wild"; at 3 or more it looks up that symbol's paytable row and throws when there is
none. On Viking Raid a line led by the scatter on reel 1 with the wild (or the scatter) on reels 2
and 3 reaches that throw, for example stops [16, 3, 3, 0, 0], line 1 (SCATTER WILD WILD HELMET AXE):
`math-engine: 'SCATTER' ran 3 from reel 1 but has no paytable row`. Such lines are common: 251,487 of
them in the final run's 10,687,628 spins (about one for every 42 spins).

The simulator does NOT change the engine (packages/ is the lead's). It hands the engine a COPY of the
paytable with one extra row, `SCATTER: { 3: 0, 4: 0, 5: 0 }`, in memory only. That row is read only
for a line led by the scatter, which the rules say pays nothing, and it pays exactly 0 coins; every
other line never reads it, and a run of a paying symbol stops at a scatter anyway (the scatter is
neither that symbol nor the wild). So every line's win and every spin's total are the rule's. The
only difference is a zero-coin "line win" event the engine returns for such a line; the driver counts
hits from the total win, never from events, so it is never a hit. Tested: the engine with the row and
the simulator's independent scorer agree on every line of 200,000 random Viking Raid spins, and the
spin above throws without the row, and with it pays 0 on line 1, HELMET × 5 (10×) on line 12 and
RAVEN × 3 (0.2×) on line 13, as traced by hand (tools/sim/test/viking-raid.test.ts). How Viking Raid's slot service should score such a line is the lead's and the
backend's to decide (the handoff note proposes options).

## How to reproduce

```
pnpm sim games/viking-raid/math                                   # the first run: 1,000,000 spins
pnpm sim games/viking-raid/math --spins 10000000                  # the final run (about 65 s)
pnpm sim games/viking-raid/math --spins 10000000 --change AXE:4:2 --change-award 20   # with both can-fail proofs (about 3.5 minutes)
pnpm sim:test                                                     # typecheck, then every test in tools/sim/test
pnpm math:validate games/viking-raid/math                         # today's 35 rules
```
