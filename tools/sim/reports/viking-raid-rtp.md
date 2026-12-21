# Viking Raid · RTP at gate 2 (VR-2 rework, step 91; first candidate step 88)

**Date:** 2026-12-20 · **By:** the mathematician · **Maths measured:** `games/viking-raid/math/` as
the VR-2 rework left it (step 91) · **Where:** locally, in process, on the owner's machine (node
v22.17.1, win32-x64). Nothing ran against production or the AWS Lambda (the owner, QUESTIONS.md Q14).
Monte Carlo runs of 1,000,000 and then 10,000,000 base spins, and no 100,000,000-spin run (Q20).

**What this file is.** The measurement the owner approves at gate 2 (the maths freeze): Viking
Raid's RTP with its free games, proved two independent ways, with the design reasoning and a summary
in plain words. **Today** its top section is the VR-2 REWORK (step 91), made because the owner chose
free games more often (QUESTIONS.md Q45 c); step 88's first candidate follows it, unchanged, as
history (as `synth-run-rtp.md` keeps SR-1's). **Later** a retune is written the same way, as a new
section at the top. **Why here:** the simulator's reports live beside the simulator
(`tools/sim/reports/`); the maths files carry the short provenance, this file the full printout.

---

# THE VR-2 REWORK (step 91): the figures for gate 2

## Gate 2 in plain words (the rework)

- **What you asked for:** free games "a little bit more often" (Q45 c): about one base spin in 90,
  between one in 85 and one in 95, with the RTP still inside 93 %–94 % (P5).
- **How often free games come now: one base spin in 89.5** shows 3 or more scatters (exact:
  6,991 / 625,807 = 1.117118 %). Step 88: one in 121.3. Measured through the real engine: 111,794
  triggers in 10,000,000 base spins, also one in 89.5. At the 4.1 s a spin step 30 measured for Synth
  Run (not measured for Viking Raid), that is a feature about every 6 minutes of autoplay (step 88:
  about every 8 minutes).
- **Viking Raid returns 93.483876 % of what is staked, free games included.** Exact:
  2,333,241,063,550 / 2,495,875,393,557, worked out from the maths files over every one of the
  33,793,578 ways the reels can stop. Inside your band. On average a player keeps back 6.52 % of every
  coin staked. Base-game line wins give 85.400191 % and free games 8.083686 %, so **8.65 %** of the
  RTP now comes from free games (step 88: 6.44 %). Free games are also 8.65 % of all spins played.
- **The real engine agrees.** 10,000,000 base spins, every free game played out (947,512 of them),
  every spin scored by the engine the slot service uses: **93.4707 %**, 99 % interval
  **93.2764 %–93.6650 %**. The exact figure is inside it (**PASS**, +0.17 standard errors). The first
  run, 1,000,000 spins: 93.5738 %, 99 % interval 92.9583 %–94.1892 % (**PASS**, −0.38).
- **The check can still fail.** In memory only, AXE × 4 from 1.5 to 2 moves the exact figure to
  95.598455 % (**FAIL**, +28.21 standard errors against the real run), and the retrigger award from 5
  to 20 moves it to 95.228153 % (**FAIL**, +23.30). Each time the Monte Carlo re-run on the changed
  copy moves with it (PASS, +0.15 and +0.09).
- **How long a feature lasts:** **8.47 free games on average** (exact 8 ÷ (1 − 5p) = 1,251,614 /
  147,713 = 8.473283). **91.40 %** of features are the plain 8; one in 11.6 retriggers to 13 or more;
  one in 127 reaches 18; one in 1,309 reaches 23. Median 8, 99th percentile 13, 99.9th 18.
- **The rare worst case of record (your Q46 a): 33 free games**, the length one feature in a million
  reaches. Precisely: 999,999 features in every million last 33 games or fewer; a feature of 38 or
  more comes about once in 1.13 million features (once in about 101 million base spins). One in a
  billion: **53**. The longest in 10,000,000 base spins (111,794 features) was **33**. No cap, ever
  (your Q5); a longer feature is possible, only rarer still.
- **What a feature is worth: 7.24 × the bet** on average (exact 7.236200; step 88: 7.32). Free games
  pay like the base game with no multiplier, so a feature is worth about 8.5 base spins.
- **How it feels:** a base spin wins on a line **32.43 %** of the time (1,480 / 4,563, one in 3.08;
  step 88: 31.56 %); counting its feature too, it pays anything 33.30 % of the time. The volatility is
  **2.3866** (step 88: 2.3953; Synth Run 2.3167). The largest win of one spin is **54×** the bet
  (step 88: 53.8×), under the unchanged ceiling of **500×** (HELMET × 5 = 10, × 50 lines). Every royal
  line still pays less than the bet (best 0.9×).
- **What changed, in two lines:** reel 1 only (35 → 42 stops: a second scatter, one more HELMET, one
  more of each rank), and one pay (a rank's four of a kind 0.4 → 0.5). Reels 2 to 5, every other pay,
  the awards (8, +5, no cap), the 50 lines and the bet ladder are step 88's.

## The rework, side by side with step 88

| | step 88 (superseded) | **rework, step 91** |
|---|---|---|
| strip lengths | 35 / 39 / 39 / 23 / 23 | **42** / 39 / 39 / 23 / 23 |
| scatters per reel | 1 / 1 / 1 / 1 / 1 | **2** / 1 / 1 / 1 / 1 |
| reel 1: HELMET / each middle picture / each rank | 2 / 4 / 4 | **3** / 4 / **5** |
| a rank's pays (3 / 4 / 5) | 0.1 / 0.4 / 0.9 | 0.1 / **0.5** / 0.9 |
| stop combinations | 28,161,315 | 33,793,578 |
| **RTP, exact (of record)** | 565,623,134,488 / 603,460,773,045 = 93.729893 % | **2,333,241,063,550 / 2,495,875,393,557 = 93.483876 %** |
| base-game line wins | 705,608 / 804,609 = 87.695763 % | 14,429,890 / 16,896,789 = 85.400191 % |
| free games' part of the RTP | 6.034130 % (6.44 % of it) | 8.083686 % (8.65 % of it) |
| **trigger, exact** | 25,803 / 3,129,035, one in 121.3 | **6,991 / 625,807, one in 89.5** |
| trigger, measured (10,000,000) | one in 121.4 | one in 89.5 |
| exactly two scatters ("so close") | 7.26 % of spins | 8.68 % |
| free games per feature, mean | 1,251,614 / 150,001 = 8.344038 | 1,251,614 / 147,713 = 8.473283 |
| median · 99th · 99.9th percentile | 8 · 13 · 18 | 8 · 13 · 18 |
| a feature retriggers | one in 15.6 | one in 11.6 |
| one in a million (rare worst case, Q46 a) · one in a billion | 33 · 48 | 33 · 53 |
| longest feature seen in 10,000,000 base spins | 28 | 33 |
| a feature's average worth | 7.317368 × the bet | 7.236200 × the bet |
| line hit frequency | 160 / 507 = 31.5582 % | 1,480 / 4,563 = 32.4348 % |
| pays anything, feature included | 32.2293 % | 33.3032 % |
| volatility (whole game, exact) | 2.3953 | 2.3866 |
| largest one-spin win · ceiling | 53.8× · 500× | 54× · 500× |
| Monte Carlo 1,000,000 | 93.7815 %, PASS −0.22 SE | 93.5738 %, PASS −0.38 SE |
| Monte Carlo 10,000,000 | 93.6652 % [93.4701, 93.8604], PASS +0.85 SE | 93.4707 % [93.2764, 93.6650], PASS +0.17 SE |
| can-fail: AXE × 4 = 2 · retrigger 20 | FAIL +33.56 · FAIL +12.65 | FAIL +28.21 · FAIL +23.30 |
| scatter-led lines (zero-coin engine events, Q49) | one per 42 spins | one per 25.5 spins |

## The rework's design

| pays (× the total bet, 3 / 4 / 5 of a kind) | |
|---|---|
| HELMET (the horned helmet, top tier) | **0.5 / 3 / 10** |
| AXE, LONGSHIP, RAVEN (middle tier, one row) | **0.2 / 1.5 / 4** |
| A, K, Q, 10, 9 (carved wood, low tier, one row) | **0.1 / 0.5 / 0.9** (step 88: 0.1 / 0.4 / 0.9) |
| WILD (Thor's hammer) | none: stands in for any paying symbol, never on reel 1 |
| SCATTER (the red shield with crossed war horns) | none: 3 or more anywhere trigger free games |

Three tiers at every count (Q47 a): the helmet pays 2.5, 2 and 2.5 times a middle picture, which pays
2, 3 and 4.4 times a rank. Every row rises strictly; every royal line pays below the bet; every pay is
a whole number of hundredths of the total bet (C2).

| copies per reel | reel 1 | reel 2 | reel 3 | reel 4 | reel 5 |
|---|---|---|---|---|---|
| HELMET | **3** | 2 | 2 | 2 | 2 |
| AXE, LONGSHIP, RAVEN (each) | 4 | 4 | 4 | 2 | 2 |
| A, K, Q, 10, 9 (each) | **5** | 4 | 4 | 2 | 2 |
| WILD | 0 | 4 | 4 | 4 | 4 |
| SCATTER | **2** | 1 | 1 | 1 | 1 |
| **length** | **42** | **39** | **39** | **23** | **23** |

```
reel 1  AXE A AXE A LONGSHIP K LONGSHIP K RAVEN Q RAVEN Q 10 9 10 9 HELMET A SCATTER K Q
        RAVEN Q RAVEN Q 10 9 10 9 AXE A AXE A LONGSHIP K LONGSHIP K HELMET 10 SCATTER 9 HELMET
reels 2 to 5: step 88's, unchanged (below)
```

**Why this change, and not another.**

1. **Only the scatter's stops set the trigger.** A reel shows the scatter on 3 × copies of its n
   stops, and the reels are independent, so p depends on nothing else. To go from one in 121.3 to
   about one in 90, some reel needs more scatter stops for its length.
2. **One more scatter, alone, overshoots.** A second scatter on reel 1 (36 stops) gives one in 80.7;
   on reel 2 (40 stops) one in 82.4: both outside one in 85 to one in 95. Five more paying stops on the
   same reel dilute it back: reel 1 at 42 stops gives **one in 89.5** (reel 1 at 43 would give one in
   90.9; 42 keeps two equal halves of 21, one scatter in each). The two copies sit 21 apart, so no
   window ever shows both (D9).
3. **Why reel 1.** It is already unlike the others (no wild), so reels 2 and 3, and reels 4 and 5,
   stay the identical pairs of the layout you accepted (Q48 a), and so do their wilds.
4. **Why one HELMET and one of each rank.** The two even ways to add six paying symbols to reel 1
   are one more of each middle picture twice (103.3323 % at step 88's pays: far above the band) or one
   HELMET and one of each rank (90.8407 %: just below it). The second keeps reel 1's mix closest to
   step 88's and needs only one pay raised. Each half of reel 1 is still step 88's four pair blocks
   and a HELMET, the added symbols and the scatter between blocks.
5. **Why that pay.** The line formula gives each pay's weight on these strips; a rank's four of a
   kind adds 2.41 line points per 0.1, so 0.4 → 0.5 lands 93.483876 %, near the middle of the band,
   with one change. (A middle picture's four of a kind 1.5 → 1.7 gave 93.3781 %, also inside but an
   odd-looking number; a rank's three of a kind 0.1 → 0.12 gave 92.8671 %, outside.) These trials ran
   in throwaway scripts outside the repository, calling the simulator's own exact functions; only the
   final design is in the files, and every figure in this section was re-measured with `pnpm sim`.
6. **The cost, stated.** Reel 1 shows the scatter one spin in 7 (step 88: one in 11.7), so a spin with
   exactly two scatters, one short of the feature, is more common: 8.68 % of spins (7.26 % before).
   A trigger spin's own line win averages 0.24× the bet (all spins 0.85×), because its scatters sit
   where line symbols would. And lines led by the scatter (which pay nothing; Q49) are more common:
   one per 25.5 spins in the final run, against one per 42 at step 88.

Where the 85.40 points of base-game line RTP come from: the HELMET 13.77, the three middle pictures
42.63, the five ranks 29.00; three of a kind 21.27, four 34.35, five 29.79.

## (A) The rework's exact figures (the RTP of record)

From `pnpm sim games/viking-raid/math` (the same at any spin count; these parts do not sample).

- stop combinations 33,793,578 (42 × 39 × 39 × 23 × 23)
- base line RTP = 50 lines × 577,195.6 / 33,793,578 = **14,429,890 / 16,896,789 = 85.400191 %**; (A1)
  and (A2) equal exactly, as fractions
- a base spin wins on a line 1,480 / 4,563 = **32.4348 %** (one in 3.083); line-win volatility 2.1797
- largest one-spin win **54×**, in 4 of the 33,793,578 combinations, first at stops [8, 2, 14, 21, 12]
- 10.9065 % of spins win less than the stake, 1.2810 % exactly the stake, 20.2473 % more

| reel | scatter copies | length | chance a spin shows it |
|---|---|---|---|
| 1 | 2 | 42 | 6 / 42 = 1 / 7 = 14.2857 % |
| 2, 3 | 1 | 39 | 3 / 39 = 7.6923 % |
| 4, 5 | 1 | 23 | 3 / 23 = 13.0435 % |

| reels showing the scatter | stop combinations | probability |
|---|---|---|
| 0 | 18,662,400 | 55.224694 % |
| 1 | 11,819,520 | 34.975639 % |
| 2 | 2,934,144 | 8.682549 % |
| 3 | 355,968 | 1.053360 % (triggers) |
| 4 | 21,060 | 0.062320 % (triggers) |
| 5 | 486 | 0.001438 % (triggers) |

- p = P(3 or more) = 377,514 / 33,793,578 = **6,991 / 625,807 = 1.117118 %, one spin in 89.5** (the
  same for a retrigger: free games spin the same reels)
- 5p = 0.05586 < 1, so **E[free games per trigger] = 8 / (1 − 5p) = 1,251,614 / 147,713 = 8.473283**
- the feature's expected win = E[N] × E[L] = 8.473283 × 0.854002 = **7.236200 × the total bet**
- **RTP = E[L] + p × E[N] × E[L] = 85.400191 % + 8.083686 % = 2,333,241,063,550 / 2,495,875,393,557
  = 93.483876 %**
- (A2), counting triggers spin by spin, gives the same p and the same RTP as exact fractions
- the whole game's volatility (a base spin with its feature, exact) **2.3866**; a base spin pays
  anything, its feature included, **33.3032 %** of the time
- a trigger spin's own line win averages 0.2407× the bet, against 0.8540× for any spin

| free games | retriggers | P(exactly) | P(at least) | one feature in | one base spin in |
|---|---|---|---|---|---|
| 8 | 0 | 91.4048 % | 100 % | 1 | 90 |
| 13 | 1 | 7.8098 % | 8.5952 % | 11.6 | 1,041 |
| 18 | 2 | 0.7090 % | 0.7854 % | 127.3 | 11,398 |
| 23 | 3 | 0.0686 % | 0.0764 % | 1,309.4 | 117,209 |
| 28 | 4 | 0.0070 % | 0.0078 % | 12,858.3 | 1,151,028 |
| 33 | 5 | 7.31 × 10⁻⁶ | 8.19 × 10⁻⁶ | 122,028.9 | 10,923,547 |
| 38 | 6 | 7.88 × 10⁻⁷ | 8.86 × 10⁻⁷ | 1,128,247 | 100,996,259 |
| 43 | 7 | 8.69 × 10⁻⁸ | 9.78 × 10⁻⁸ | 10,219,835.1 | 914,839,699 |
| 48 | 8 | 9.73 × 10⁻⁹ | 1.10 × 10⁻⁸ | 91,058,822.5 | 8,151,229,943 |

Median 8 · 99th percentile 13 · 99.9th 18 · 99.99th 23 · the one-in-a-million length 33 (the rare
worst case of record, Q46 a) · the one-in-a-billion length 53. **How to read "one in a million: 33"**
(the same definition as step 88's): the smallest length that 999,999 features in a million do not
exceed. A feature reaches 33 once in 122,029 features, and goes beyond it (38 or more) once in 1.13
million.

## (B) The rework's Monte Carlo through the real engine

Seed 20261213, bet level 0 (100,000 coins). Each base spin is counted with its whole feature, so the
interval is over N independent base spins.

| run | base spins | free games played | time | RTP | standard error | 99 % interval | exact − mean | verdict |
|---|---|---|---|---|---|---|---|---|
| first | 1,000,000 | 93,106 | 7.4 s | 93.5738 % | 0.2389 % | 92.9583 %–94.1892 % | −0.38 SE | **PASS** |
| **final** | **10,000,000** | **947,512** | **71.0 s** | **93.4707 %** | **0.0754 %** | **93.2764 %–93.6650 %** | **+0.17 SE** | **PASS** |

The final run, in detail (exact figure in brackets):

- of the RTP: base-game line wins 85.3443 % (85.4002 %), free games 8.1264 % (8.0837 %): 91.31 % and
  8.69 % of it (91.35 % and 8.65 %)
- a base spin wins on a line 32.4232 %, 99 % interval 32.3851 %–32.4614 % (32.4348 %); pays anything,
  its feature included, 33.2907 % (33.3032 %)
- volatility 2.3855 (2.3866); base line win alone 2.1761 (2.1797)
- triggers 111,794: one in 89.5 base spins, 1.1179 %, 99 % interval 1.1094 %–1.1265 % (1.1171 %)
- retriggers 10,632 in 947,512 free games: 1.1221 % of free games (1.1171 %)
- free games per trigger: mean 8.4755 (8.4733); median 8; 99th percentile 13; 99.9th 18; **longest
  seen 33**
- the feature's mean win 7.2691× (7.2362×); a free game's mean line win 0.8577× (0.8540×)
- the largest win of a base spin with its feature 65.6× (stops [17, 17, 16, 9, 20], then 8 free
  games); the largest one-spin line win seen 53.8× (the exact maximum is 54×, in 4 of 33,793,578
  combinations, not met by this seed)
- engine "line win" events worth 0 coins, from lines led by the scatter through the in-memory zero
  row: 429,876 in 10,947,512 spins (never counted as hits; Q49)

| free games in the feature | features seen | share | exact share |
|---|---|---|---|
| 8 | 102,164 | 91.3859 % | 91.4048 % |
| 13 | 8,719 | 7.7992 % | 7.8098 % |
| 18 | 829 | 0.7415 % | 0.7090 % |
| 23 | 74 | 0.0662 % | 0.0686 % |
| 28 | 7 | 0.0063 % | 0.0070 % |
| 33 | 1 | 0.0009 % | 0.0007 % |

| win ÷ total bet (a base spin with its feature) | observed frequency | share of all winnings |
|---|---|---|
| no win | 66.7093 % | 0.00 % |
| above 0× and under 1× | 10.8316 % | 5.54 % |
| 1× to under 2× | 8.5790 % | 12.77 % |
| 2× to under 5× | 8.4047 % | 28.53 % |
| 5× to under 10× | 3.6632 % | 26.68 % |
| 10× to under 20× | 1.6681 % | 22.71 % |
| 20× to under 50× | 0.1438 % | 3.75 % |
| 50× to under 100× | 0.0003 % | 0.02 % |
| 100× and above | 0 | 0.00 % |

## The rework's check, and the proof that it can fail

**PASS** (10,000,000 spins): (A3), the exact RTP of record = 93.4839 %, lies inside (B)'s 99 %
interval [93.2764 %, 93.6650 %], +0.17 standard errors (the limit is ±2.58).

| in-memory change | exact (A3') | (A3') against the real run (B) | (B') re-run on the copy, same seed | (A3') against (B') | |
|---|---|---|---|---|---|
| AXE × 4 pays 2 instead of 1.5 | 95.598455 % (+2.1146) | **FAIL**, +28.21 SE | 95.5867 % (moved +2.1159) | **PASS**, +0.15 SE | **shown** |
| a retrigger awards 20 instead of 5 | 95.228153 % (+1.7443); E[N] 10.301625 | **FAIL**, +23.30 SE | 95.2209 % (moved +1.7502); longest feature 248 | **PASS**, +0.09 SE | **shown** |

No file changed in either: `withPay` and `withFreeAward` (tools/sim/maths.ts) make in-memory copies.
The interval is computed exactly as in step 88's section below (sample mean ± 2.5758 × the sample
standard deviation ÷ √N, the normal approximation; the exact variance is finite, 2.3866² ≈ 5.70).

## How to reproduce the rework

```
pnpm sim games/viking-raid/math                                   # the first run: 1,000,000 spins, about 10 s
pnpm sim games/viking-raid/math --spins 10000000                  # the final run, about 75 s
pnpm sim games/viking-raid/math --spins 10000000 --change AXE:4:2 --change-award 20   # with both can-fail proofs, about 4 minutes
pnpm sim:test                                                     # typecheck, then every test in tools/sim/test (46)
pnpm math:validate                                                # both games (Synth Run 36 rules, Viking Raid 46)
```

---

# STEP 88'S FIRST GATE-2 CANDIDATE (SUPERSEDED BY THE REWORK ABOVE)

Everything below is step 88's report, kept as written. Its strips (reel 1 of 35 stops with one
scatter), its rank row (0.1 / 0.4 / 0.9) and every figure in it are **superseded** by the rework
above. The owner did not sign it off at gate 2: he chose free games more often (Q45 c). Its finding
about the engine (Q49) and its description of how the interval is computed still hold.

## Gate 2 in plain words (step 88, superseded)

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
