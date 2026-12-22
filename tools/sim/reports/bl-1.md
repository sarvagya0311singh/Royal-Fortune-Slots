# BL-1 — which bets should a player be offered? (step 100, 2026-12-22)

A proposal for the owner to decide. No maths file, no bet and no level was changed.

## 1 · The answer first

**Recommended: keep today's ten bets and today's level gates, and add one rule: a bet may be at most
1 % of the balance. The lowest bet, 100,000, is always allowed.** This is design (c). You already chose
a balance gate of this kind in Q33; this report measures the share.

What it does for a level-10 player with 50,000,000 coins who always plays the highest bet he is offered:

| | today | with the 1 % rule |
|---|---|---|
| Synth Run: out of coins within 100 spins | 86.8 % (±1.2) | none in 5,000 sessions |
| Synth Run: out of coins within 2,000 spins | 99.48 % (±0.26) | 7.1 % (±0.9) |
| Viking Raid: out of coins within 100 spins | 88.2 % (±1.2) | none in 5,000 sessions |
| Viking Raid: out of coins within 2,000 spins | 99.52 % (±0.25) | 8.6 % (±1.0) |
| half of his sessions are over by | spin 13, in both games | more than half are still going at spin 2,000 |

What it costs:
- **Levels come more slowly for a player who bets high.** Starting at level 1 with 50,000,000 on Synth
  Run and always taking the highest bet, he reaches level 10 after about 670 spins instead of 77. A
  player who stays on 100,000 sees no change.
- **The big bets need a big balance.** 10,000,000 needs 1,000,000,000 coins (§ 5 has the list).

Two things it cannot do:
- **It does not save a small balance.** With 5,000,000 coins the lowest bet is already 2 % of the
  balance. Even under the best design here, half of those sessions are over by about spin 400 (§ 6).
- **It does not change what a coin is worth.** The game keeps about 6.5 % of every coin bet, so a
  balance pays for the same total of XP on average, fast or slowly (§ 4).

## 2 · What was measured

**A session** is up to 2,000 paid spins from a starting balance. Each table row is 5,000 sessions, and
every design met exactly the same luck, so the differences between rows come from the design.

**Ruined** has two meanings here, and each table says which one it uses:
- **At one fixed bet** (the first tables of each game): the balance no longer covers *that* bet. The
  player never lowers it.
- **Under a design** (all the other tables): there is **no bet he can press**. He takes a lower bet when
  he must, so this is the real end. Normally it means fewer than 100,000 coins. Under one design it
  happens to players who still have coins; the tables call that **stuck with coins**.

**The players.** The result depends mostly on how a player behaves, so three habits were measured, the
same three under every design:
- **highest:** always the highest bet he is offered. He raises it again as soon as he may.
- **middle:** always the middle one of the bets he is offered.
- **wants 1,000,000:** always that bet, or the nearest one he is offered.

A fourth player, who never touches the bet buttons, needs no table of his own: the game opens on 100,000
under every design except the windows that hide it, (b1), (d) and sometimes (b2). Read the 100,000 row
of the first tables.

**Level and balance both move.** Each bet earns its own amount in XP, a new level opens its bets on the
next spin, and the design looks at the new balance before every paid spin.

**Viking Raid's free games** are played at the bet that won them. They take no stake and earn no XP, and
no design touches them. They are counted as part of the paid spin that triggered them, so
"2,000 spins" means 2,000 paid spins.

**The ± beside a rate** is its 99 % interval.

## 3 · The designs

| | the player may play | level 10 with 50,000,000 |
|---|---|---|
| **(a) today** | every bet his level has opened | 100,000 to 10,000,000 |
| **(b1) window by level only** | the five highest bets his level has opened | 1,000,000 to 10,000,000 |
| **(b2) window by level and balance** | the bet nearest below 0.5 % of his balance, and two on each side | 100,000 to 500,000 |
| **(c) cap** | every bet his level has opened, up to 1 % (or 2 %) of his balance | 100,000 to 500,000 (1,000,000) |
| **(d) window under a cap** | the five highest bets that (c) at 1 % allows | 100,000 to 500,000 |
| **(e) two lines** | he may raise to 1 %, and keep a bet until it is over 2 % | 100,000 to 500,000 |

(b1) is the window as you first described it in Q27: as the level rises, the first value goes and a new
one comes at the end. (d) and (e) are mine. The 0.5 %, 1 % and 2 % are proposals, not settings that exist.

**Today nobody is forced into a big bet:** the game opens on 100,000 and `−` always works. What today
does is allow, and announce at each level-up, bets that a modest balance cannot carry.

## 4 · What the numbers say

**1. Only the bet's share of the balance matters.** 100,000 from 5,000,000, 1,000,000 from 50,000,000 and
10,000,000 from 500,000,000 are the same game: each is 2 %. For a player who holds one bet, on Synth Run:

| the bet is this share of the starting balance | ruined by 100 spins | by 500 | by 2,000 |
|---|---|---|---|
| 0.2 % | never | none seen | 0.02 % |
| 1 % | none seen | 14.2 % | 76.2 % |
| 2 % | 3.1 % | 55.5 % | 91.1 % |
| 10 % | 74.6 % | 93.2 % | 98.9 % |

**2. A window by level alone, (b1), does the harm you want to avoid.** At level 10 the lowest bet left is
1,000,000. A level-10 player with 50,000,000 who takes the middle bet ends 89.3 % of his sessions (±1.1) on
Synth Run with coins in hand and nothing to press. **I advise against any window that can hide 100,000 from a
small balance.**

**3. A window that follows the balance, (b2), is far better, but looser than a cap.** Two bets above the
centre can be a large share: with 5,000,000 coins it still offers 300,000, which is 6 %. The highest-bet
player is then ruined within 100 spins in 56.2 % of sessions (±1.8), against 3.1 % (±0.6) under the cap.

**4. The share matters more than the shape.** For the highest-bet player with 50,000,000 on Synth Run:

| cap | ruined by 2,000 spins | lost half by 500 spins | XP by 500 spins, mean |
|---|---|---|---|
| none (today) | 99.48 % | 96.7 % | 534,800,000 |
| 5 % | 98.1 % | 86.8 % | 539,700,000 |
| 2 % | 53.1 % | 59.6 % | 308,900,000 |
| **1 %** | **7.1 %** | **16.1 %** | **169,700,000** |
| 0.5 % | 0.14 % | none seen | 91,500,000 |

A cap of 5 % hardly helps. 1 % is the first that keeps most players in the game for a long session.
0.5 % is safer still, but it halves the pace again and leaves a new player only 100,000 and 200,000.

**5. The XP pace.** XP is the coins bet, so a smaller bet earns less per spin. For the highest-bet player at
level 10 with 50,000,000 on Synth Run, the 1 % cap gives about an eighth of today's XP over 100 spins
(36,100,000 against 278,900,000), a third over 500 and two thirds over 2,000. The gap closes because
today's player soon has nothing left to bet.

On average a coin of balance buys about 15.6 XP on Synth Run and 15.3 on Viking Raid before it is gone
(1 ÷ the game's share), **under every design**. So 50,000,000 coins pay for about 780,000,000 XP, which is
level 12 for a new player. Every level is paid for in coins, so a high level with a modest balance is the
normal result of playing, not a rare case.

**6. Window (d) or cap (c)?** Up to 50,000,000 coins they are practically the same. With
500,000,000, (d) hides every bet below 750,000. That lifts the middle player's XP over 500 spins from
281,600,000 to 603,200,000, but it is a push upwards: a rich player could no longer choose 100,000.
I prefer to leave him the choice.

**7. Two lines, (e), are calmer but riskier.** The bet changes about 0.2 times in 100 spins instead of 2.2, but
the highest-bet player is ruined by 2,000 spins in 32.7 % of sessions (±1.7) instead of 7.1 %. In the real
game the cap would only ever *lower* a bet by itself, and the player raises it, so he would see fewer changes
than this measured player, who raises at once.

Viking Raid gives the same order in every comparison, with slightly more ruin, because its RTP is 93.48 %
against 93.59 %.

## 5 · The recommended rule in detail

| bet | opens at level (unchanged) | needs this balance at 1 % | at 2 % |
|---:|---:|---:|---:|
| 100,000 | 1 | always allowed | always allowed |
| 200,000 | 1 | 20,000,000 | 10,000,000 |
| 300,000 | 1 | 30,000,000 | 15,000,000 |
| 500,000 | 2 | 50,000,000 | 25,000,000 |
| 750,000 | 3 | 75,000,000 | 37,500,000 |
| 1,000,000 | 4 | 100,000,000 | 50,000,000 |
| 2,000,000 | 5 | 200,000,000 | 100,000,000 |
| 3,000,000 | 6 | 300,000,000 | 150,000,000 |
| 5,000,000 | 8 | 500,000,000 | 250,000,000 |
| 10,000,000 | 10 | 1,000,000,000 | 500,000,000 |

- **When it is checked:** before each paid spin, on the balance before the bet is taken. Never during a spin.
- **When the balance falls in mid-play:** the next paid spin uses the highest bet still allowed. What
  autoplay should then do is a question for you (§ 8).
- **When the balance grows:** the next bet opens. The game never raises a bet by itself.
- **Free games:** always played at the bet that won them, even if the balance has fallen since. The cap must
  be skipped on a free game, as the level gate already is (Q54).
- **"A live bet's value never changes" (Q4) holds.** No bet, position or level gate changes. The rule only
  makes some bets unavailable for a while. Whether that is within what you meant by Q4 is your call; I read
  Q33 as saying yes.
- **Your longer list of bets (Q27)** can still come: with the cap in place, bets above 10,000,000 can be added
  at the end without tempting a small balance.

## 6 · The edges

- **Fewer than 100,000 coins:** nothing can be pressed, as today.
- **100,000 to 19,999,999:** only 100,000 is allowed at 1 %. With 5,000,000 coins the player is ruined by
  500 spins in 55.5 % of sessions on Synth Run (±1.8) and 58.2 % on Viking Raid (±1.8). Only a smaller bet
  or new coins would change that, and neither is a question of which bets are shown.
- **Whoever can pay 100,000 always has something to press** under (a), (b2), (c), (d) and (e). A test
  checks this over balances up to 2,000,000,000, at every level gate. (b1) fails it.
- **1,000,000,000 and more:** 10,000,000 is allowed, and above that the cap no longer limits anything, because
  the ladder ends.

## 7 · How far to trust this

- **The rounds** are drawn from each game's exact table of every possible spin, the one that already agreed
  with the real engine (`synth-run-rtp.md`, `viking-raid-rtp.md`).
- **An independent exact check:** the chance of ruin was also calculated without any random draw, by carrying
  every possible balance forward spin by spin. Five such points per game agree with the simulation; the
  largest difference is 2.39 standard errors, in ten comparisons.
- **A check on every row:** on average, coins lost must equal the game's share × coins bet, whatever the
  design. All 204 design rows pass.
- **What is not known:** how real players behave. The three habits are assumptions, and nobody plays exactly
  like one of them. Take the order of the designs as solid and the exact rates as belonging to these habits.
- **2,000 spins is the limit** of these sessions, so "2,000+" means only "still playing then".

To run it again, from the repository root (about a minute; the same seeds give the same numbers):

```
node --disable-warning=ExperimentalWarning --experimental-strip-types tools/sim/bl-1.ts --check tools/sim/reports/bl-1.md
```

It prints every row, more than are copied below, and it fails if a line in § 9 is not one it printed.

## 8 · Questions for you

1. **Which design?** (a) today · (b1) window by level · (b2) window by level and balance · (c) a cap on the
   share of the balance · (d) window under a cap · (e) two lines. **Recommendation: (c).**
2. **Which share?** (a) 1 % · (b) 2 %: bigger bets and about twice the XP pace over the first 500 spins,
   but more than half of the highest-bet sessions from 50,000,000 are ruined by 2,000 spins · (c) 0.5 %. **Recommendation: (a).**
3. **When the balance falls and the bet is no longer allowed, what should autoplay do?** (a) go on at the
   highest bet still allowed, and say so on screen · (b) stop and say why · (c) keep the old bet until
   autoplay ends. **Recommendation: (a).**
4. **Balances under 20,000,000, where only 100,000 is left?** (a) leave it so in BL-1 · (b) add bets below
   100,000, which is an exception to "new bets are only added at the end" · (c) give coins to a player who is
   running out, as its own ticket. **Recommendation: (a)** now, and (c) later if you want such players to stay.
5. **The level table, now that high bettors level more slowly?** (a) keep it · (b) make levels cheaper.
   **Recommendation: (a)**: a player on 100,000 sees no change, and it can be tuned after you have played it.

## 9 · The tables

In a cell, "·" separates 100, 500 and 2,000 spins unless the heading says otherwise. All designs and players
are here for Synth Run at 50,000,000; for the other balances and for Viking Raid there is a selection, and the
command prints the rest. (b2) has its centre at 0.5 %.

<!-- measured -->
## Synth Run

- seed 20261222 · 5,000 sessions of up to 2,000 paid spins · RTP 93.5930 % (exact)
- every rate is in % of the sessions, ± its 99 % interval; a bare 0 or 100 means none or all of them (99 % sure of: under 0.13, over 99.87); "never" means impossible

### Synth Run: ruined at each bet (% of sessions, by 100 · 500 · 2,000 spins)

| bet | from 5,000,000 | from 50,000,000 | from 500,000,000 |
|---:|---|---|---|
| 100,000 | 3.1 ±0.6 · 55.5 ±1.8 · 91.1 ±1.0 | never · 0 · 0.02 ±0.05 | never · never · never |
| 200,000 | 36.3 ±1.8 · 80.6 ±1.4 · 96.3 ±0.7 | never · 0 · 16.5 ±1.4 | never · never · never |
| 300,000 | 57.4 ±1.8 · 88.1 ±1.2 · 97.9 ±0.5 | never · 0.44 ±0.24 · 47.6 ±1.8 | never · never · 0 |
| 500,000 | 74.6 ±1.6 · 93.2 ±0.9 · 98.9 ±0.4 | 0 · 14.2 ±1.3 · 76.2 ±1.6 | never · never · 0 |
| 750,000 | 84.0 ±1.3 · 95.8 ±0.7 · 99.32 ±0.30 | 0.08 ±0.10 · 38.9 ±1.8 · 87.4 ±1.2 | never · never · 0 |
| 1,000,000 | 88.2 ±1.2 · 96.9 ±0.6 · 99.52 ±0.25 | 3.1 ±0.6 · 55.5 ±1.8 · 91.1 ±1.0 | never · 0 · 0.02 ±0.05 |
| 2,000,000 | 95.1 ±0.8 · 98.9 ±0.4 · 99.78 ±0.17 | 36.3 ±1.8 · 80.6 ±1.4 · 96.3 ±0.7 | never · 0 · 16.5 ±1.4 |
| 3,000,000 | 97.6 ±0.6 · 99.44 ±0.27 · 99.92 ±0.10 | 57.4 ±1.8 · 88.1 ±1.2 · 97.9 ±0.5 | never · 0.44 ±0.24 · 47.6 ±1.8 |
| 5,000,000 | 98.0 ±0.5 · 99.56 ±0.24 · 99.94 ±0.09 | 74.6 ±1.6 · 93.2 ±0.9 · 98.9 ±0.4 | 0 · 14.2 ±1.3 · 76.2 ±1.6 |
| 10,000,000 | 100 · 100 · 100 | 88.2 ±1.2 · 96.9 ±0.6 · 99.52 ±0.25 | 3.1 ±0.6 · 55.5 ±1.8 · 91.1 ±1.0 |

### Synth Run: how many spins the balance lasts at each bet (1 session in 10 is over by · half are over by)

| bet | from 5,000,000 | from 50,000,000 | from 500,000,000 |
|---:|---|---|---|
| 100,000 | 142 · 435 | 2,000+ · 2,000+ | 2,000+ · 2,000+ |
| 200,000 | 46 · 154 | 1,725 · 2,000+ | 2,000+ · 2,000+ |
| 300,000 | 24 · 77 | 942 · 2,000+ | 2,000+ · 2,000+ |
| 500,000 | 11 · 32 | 443 · 1,106 | 2,000+ · 2,000+ |
| 750,000 | 6 · 15 | 231 · 640 | 2,000+ · 2,000+ |
| 1,000,000 | 5 · 9 | 142 · 435 | 2,000+ · 2,000+ |
| 2,000,000 | 2 · 2 | 46 · 154 | 1,725 · 2,000+ |
| 3,000,000 | 1 · 1 | 24 · 77 | 942 · 2,000+ |
| 5,000,000 | 1 · 1 | 11 · 32 | 443 · 1,106 |
| 10,000,000 | 0 · 0 | 5 · 9 | 142 · 435 |

### Synth Run: level 10, balance 50,000,000

| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | level at the end, median | bet changes per 100 spins |
|---|---|---|---|---|---|---|---|---|
| (a) today: level only | highest | 86.8 ±1.2 · 96.7 ±0.7 · 99.48 ±0.26 | 99.48 ±0.26 | 13 | 0 | 278,900,000 · 534,800,000 · 727,900,000 | 10 | 3.5 |
| (b1) window of 5 by level only | highest | 86.9 ±1.2 · 96.7 ±0.6 · 99.48 ±0.26; **stuck with coins 31.5 ±1.7** | 99.48 ±0.26 | 12 | 0 | 278,300,000 · 533,900,000 · 727,000,000 | 10 | 2.6 |
| (b2) window of 5 by level and balance | highest | 0 · 1.0 ±0.4 · 61.1 ±1.8 | 63.1 ±1.8 | 1,692 | 100,000 | 48,600,000 · 215,500,000 · 604,400,000 | 12 | 1.7 |
| (c) cap at 1 % | highest | 0 · 0 · 7.1 ±0.9 | 13.4 ±1.2 | 2,000+ | 14,900,000 | 36,100,000 · 169,700,000 · 492,500,000 | 12 | 2.2 |
| (c) cap at 2 % | highest | 0 · 0.06 ±0.09 · 53.1 ±1.8 | 66.6 ±1.7 | 1,927 | 100,000 | 77,800,000 · 308,900,000 · 684,400,000 | 12 | 4.0 |
| (d) window of 5 under a 1 % cap | highest | 0 · 0 · 7.1 ±0.9 | 13.4 ±1.2 | 2,000+ | 14,900,000 | 36,100,000 · 169,700,000 · 492,500,000 | 12 | 2.2 |
| (e) raise to 1 %, keep to 2 % | highest | 0 · 0 · 32.7 ±1.7 | 44.5 ±1.8 | 2,000+ | 6,600,000 | 50,200,000 · 231,600,000 · 596,200,000 | 12 | 0.2 |
| (a) today: level only | middle | 0 · 36.8 ±1.8 · 87.1 ±1.2 | 87.5 ±1.2 | 662 | 100,000 | 75,000,000 · 321,900,000 · 647,700,000 | 12 | 1.1 |
| (b1) window of 5 by level only | middle | 54.6 ±1.8 · 87.7 ±1.2 · 97.8 ±0.5; **stuck with coins 89.3 ±1.1** | 97.8 ±0.5 | 85 | 500,000 | 211,000,000 · 476,000,000 · 706,700,000 | 11 | 1.7 |
| (b2) window of 5 by level and balance | middle | 0 · 0 · 16.6 ±1.4 | 19.1 ±1.4 | 2,000+ | 23,600,000 | 20,000,000 · 101,600,000 · 394,600,000 | 12 | 0.3 |
| (c) cap at 1 % | middle | 0 · 0 · 0.68 ±0.30 | 1.7 ±0.5 | 2,000+ | 25,400,000 | 20,000,000 · 98,800,000 · 333,500,000 | 12 | 0.5 |
| (c) cap at 2 % | middle | 0 · 0 · 8.1 ±1.0 | 14.3 ±1.3 | 2,000+ | 15,100,000 | 29,900,000 · 137,500,000 · 442,100,000 | 12 | 1.1 |
| (d) window of 5 under a 1 % cap | middle | 0 · 0 · 0.68 ±0.30 | 1.7 ±0.5 | 2,000+ | 25,400,000 | 20,000,000 · 98,800,000 · 333,600,000 | 12 | 0.5 |
| (e) raise to 1 %, keep to 2 % | middle | 0 · 0 · 0.68 ±0.30 | 1.7 ±0.5 | 2,000+ | 25,400,000 | 20,000,000 · 98,800,000 · 333,500,000 | 12 | 0.5 |
| (a) today: level only | wants 1,000,000 | 2.5 ±0.6 · 54.9 ±1.8 · 91.1 ±1.0 | 91.1 ±1.0 | 441 | 0 | 99,700,000 · 369,600,000 · 670,700,000 | 12 | 0.3 |
| (b1) window of 5 by level only | wants 1,000,000 | 3.1 ±0.6 · 55.5 ±1.8 · 91.1 ±1.0; **stuck with coins 83.8 ±1.3** | 91.1 ±1.0 | 435 | 500,000 | 99,600,000 · 367,100,000 · 665,300,000 | 12 | 0.0 |
| (b2) window of 5 by level and balance | wants 1,000,000 | 0 · 1.0 ±0.4 · 61.1 ±1.8 | 63.1 ±1.8 | 1,692 | 100,000 | 48,600,000 · 215,300,000 · 601,000,000 | 12 | 1.7 |
| (c) cap at 1 % | wants 1,000,000 | 0 · 0 · 7.1 ±0.9 | 13.4 ±1.2 | 2,000+ | 14,900,000 | 36,100,000 · 169,700,000 · 492,100,000 | 12 | 2.2 |
| (c) cap at 2 % | wants 1,000,000 | 0 · 0.06 ±0.09 · 52.5 ±1.8 | 65.6 ±1.7 | 1,940 | 100,000 | 77,500,000 · 297,400,000 · 650,100,000 | 12 | 3.7 |
| (d) window of 5 under a 1 % cap | wants 1,000,000 | 0 · 0 · 7.1 ±0.9 | 13.4 ±1.2 | 2,000+ | 14,900,000 | 36,100,000 · 169,700,000 · 492,100,000 | 12 | 2.2 |
| (e) raise to 1 %, keep to 2 % | wants 1,000,000 | 0 · 0 · 32.7 ±1.7 | 44.5 ±1.8 | 2,000+ | 6,600,000 | 50,200,000 · 231,600,000 · 593,300,000 | 12 | 0.2 |

### Synth Run: level 1, balance 50,000,000

| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | spins to level 10, median | bet changes per 100 spins |
|---|---|---|---|---|---|---|---|---|
| (a) today: level only | highest | 74.7 ±1.6 · 96.7 ±0.7 · 99.32 ±0.30 | 99.32 ±0.30 | 79 | 0 | 247,700,000 · 538,600,000 · 741,600,000 | 77 | 7.9 |
| (b1) window of 5 by level only | highest | 76.1 ±1.6 · 96.7 ±0.7 · 99.32 ±0.30; **stuck with coins 85.1 ±1.3** | 99.32 ±0.30 | 77 | 400,000 | 246,400,000 · 535,900,000 · 739,000,000 | 77 | 6.6 |
| (b2) window of 5 by level and balance | highest | 0 · 0.94 ±0.35 · 60.9 ±1.8 | 62.8 ±1.8 | 1,689 | 100,000 | 47,300,000 · 214,200,000 · 603,500,000 | 529 | 1.8 |
| (c) cap at 1 % | highest | 0 · 0 · 7.0 ±0.9 | 13.3 ±1.2 | 2,000+ | 15,000,000 | 35,600,000 · 169,400,000 · 492,500,000 | 670 | 2.1 |
| (c) cap at 2 % | highest | 0 · 0.02 ±0.05 · 52.9 ±1.8 | 66.4 ±1.7 | 1,934 | 100,000 | 72,400,000 · 305,500,000 · 685,200,000 | 332 | 4.0 |
| (d) window of 5 under a 1 % cap | highest | 0 · 0 · 7.0 ±0.9 | 13.3 ±1.2 | 2,000+ | 15,000,000 | 35,600,000 · 169,400,000 · 492,500,000 | 670 | 2.1 |
| (e) raise to 1 %, keep to 2 % | highest | 0 · 0 · 31.2 ±1.7 | 43.0 ±1.8 | 2,000+ | 6,900,000 | 43,300,000 · 220,700,000 · 593,200,000 | 447 | 0.2 |
| (a) today: level only | middle | 0 · 26.7 ±1.6 · 86.6 ±1.2 | 86.8 ±1.2 | 765 | 100,000 | 34,100,000 · 285,400,000 · 640,400,000 | 359 | 1.4 |
| (c) cap at 1 % | middle | 0 · 0 · 0.68 ±0.30 | 1.7 ±0.5 | 2,000+ | 25,400,000 | 20,000,000 · 98,800,000 · 333,500,000 | 1,025 | 0.5 |

### Synth Run: level 10, balance 5,000,000

| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | level at the end, median | bet changes per 100 spins |
|---|---|---|---|---|---|---|---|---|
| (a) today: level only | highest | 98.9 ±0.4 · 99.70 ±0.20 · 99.96 ±0.07 | 99.96 ±0.07 | 1 | 0 | 31,400,000 · 52,300,000 · 66,600,000 | 10 | 14.0 |
| (b1) window of 5 by level only | highest | 98.9 ±0.4 · 99.70 ±0.20 · 99.96 ±0.07; **stuck with coins 21.2 ±1.5** | 82.9 ±1.4 | 1 | 0 | 30,900,000 · 51,800,000 · 66,100,000 | 10 | 9.4 |
| (b2) window of 5 by level and balance | highest | 56.2 ±1.8 · 87.7 ±1.2 · 97.9 ±0.5 | 97.9 ±0.5 | 81 | 100,000 | 21,000,000 · 47,500,000 · 71,400,000 | 10 | 0.6 |
| (c) cap at 1 % | highest | 3.1 ±0.6 · 55.5 ±1.8 · 91.1 ±1.0 | 91.1 ±1.0 | 435 | 100,000 | 10,000,000 · 36,700,000 · 66,800,000 | 10 | 0.0 |
| (c) cap at 2 % | highest | 3.1 ±0.6 · 55.6 ±1.8 · 93.7 ±0.9 | 93.7 ±0.9 | 435 | 100,000 | 10,000,000 · 38,300,000 · 71,800,000 | 10 | 0.9 |
| (d) window of 5 under a 1 % cap | highest | 3.1 ±0.6 · 55.5 ±1.8 · 91.1 ±1.0 | 91.1 ±1.0 | 435 | 100,000 | 10,000,000 · 36,700,000 · 66,800,000 | 10 | 0.0 |
| (e) raise to 1 %, keep to 2 % | highest | 3.1 ±0.6 · 55.5 ±1.8 · 91.3 ±1.0 | 91.3 ±1.0 | 435 | 100,000 | 10,000,000 · 36,700,000 · 67,600,000 | 10 | 0.0 |

### Synth Run: level 10, balance 500,000,000

| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | level at the end, median | bet changes per 100 spins |
|---|---|---|---|---|---|---|---|---|
| (a) today: level only | highest | 2.3 ±0.5 · 54.8 ±1.8 · 91.1 ±1.0 | 91.1 ±1.0 | 442 | 0 | 996,700,000 · 3,696,500,000 · 6,706,000,000 | 16 | 0.4 |
| (b1) window of 5 by level only | highest | 2.4 ±0.6 · 54.8 ±1.8 · 91.1 ±1.0; **stuck with coins 32.6 ±1.7** | 91.1 ±1.0 | 442 | 0 | 996,700,000 · 3,696,000,000 · 6,704,700,000 | 16 | 0.3 |
| (b2) window of 5 by level and balance | highest | 0 · 0 · 1.7 ±0.5 | 27.8 ±1.6 | 2,000+ | 86,100,000 | 498,400,000 · 2,188,900,000 · 5,658,000,000 | 16 | 3.0 |
| (c) cap at 1 % | highest | 0 · 0 · 0 | 9.7 ±1.1 | 2,000+ | 149,300,000 | 360,000,000 · 1,671,200,000 · 4,809,300,000 | 16 | 2.3 |
| (c) cap at 2 % | highest | 0 · 0 · 5.6 ±0.8 | 65.5 ±1.7 | 2,000+ | 24,400,000 | 634,600,000 · 2,726,200,000 · 6,356,700,000 | 16 | 3.9 |
| (d) window of 5 under a 1 % cap | highest | 0 · 0 · 0 | 9.7 ±1.1 | 2,000+ | 149,300,000 | 360,000,000 · 1,671,200,000 · 4,809,300,000 | 16 | 2.3 |
| (e) raise to 1 %, keep to 2 % | highest | 0 · 0 · 1.9 ±0.5 | 44.4 ±1.8 | 2,000+ | 64,000,000 | 499,400,000 · 2,214,800,000 · 5,707,200,000 | 16 | 0.2 |
| (a) today: level only | middle | 0 · 0 · 0 | 0 | 2,000+ | 402,100,000 | 75,000,000 · 375,000,000 · 1,500,000,000 | 14 | 0.0 |
| (b1) window of 5 by level only | middle | 0 · 0.40 ±0.23 · 47.2 ±1.8; **stuck with coins 43.1 ±1.8** | 48.8 ±1.8 | 2,000+ | 69,500,000 | 300,000,000 · 1,499,300,000 · 5,034,600,000 | 17 | 0.1 |
| (b2) window of 5 by level and balance | middle | 0 · 0 · 0 | 0 | 2,000+ | 303,000,000 | 200,200,000 · 914,800,000 · 2,889,200,000 | 15 | 1.0 |
| (c) cap at 1 % | middle | 0 · 0 · 0 | 0 | 2,000+ | 429,600,000 | 58,000,000 · 281,600,000 · 1,076,900,000 | 13 | 0.8 |
| (d) window of 5 under a 1 % cap | middle | 0 · 0 · 0 | 0 | 2,000+ | 353,100,000 | 127,100,000 · 603,200,000 · 2,199,800,000 | 15 | 1.0 |

### Synth Run: which share? The highest bet offered, at level 10 (5,000,000 · 50,000,000 · 500,000,000)

| cap | ruined by 2,000 (%) | lost half by 100 (%) | lost half by 500 (%) | lost 90 % by 2,000 (%) | XP by 500 spins, mean |
|---|---|---|---|---|---|
| no cap (today) | 99.96 ±0.07 · 99.48 ±0.26 · 91.1 ±1.0 | 98.9 ±0.4 · 87.2 ±1.2 · 21.8 ±1.5 | 99.70 ±0.20 · 96.7 ±0.6 · 62.4 ±1.8 | 99.96 ±0.07 · 99.48 ±0.26 · 91.1 ±1.0 | 52,300,000 · 534,800,000 · 3,696,500,000 |
| 10 % | 99.98 ±0.05 · 99.50 ±0.26 · 89.6 ±1.1 | 75.9 ±1.6 · 74.6 ±1.6 · 22.1 ±1.5 | 98.8 ±0.4 · 96.0 ±0.7 · 63.7 ±1.8 | 99.98 ±0.05 · 99.58 ±0.24 · 91.3 ±1.0 | 67,700,000 · 589,600,000 · 3,714,200,000 |
| 5 % | 99.82 ±0.15 · 98.1 ±0.5 · 79.5 ±1.5 | 37.7 ±1.8 · 40.4 ±1.8 · 24.2 ±1.6 | 85.3 ±1.3 · 86.8 ±1.2 · 66.6 ±1.7 | 99.82 ±0.15 · 98.9 ±0.4 · 90.5 ±1.1 | 57,600,000 · 539,700,000 · 3,612,100,000 |
| 2 % | 93.7 ±0.9 · 53.1 ±1.8 · 5.6 ±0.8 | 21.8 ±1.5 · 7.3 ±0.9 · 2.4 ±0.6 | 62.9 ±1.8 · 59.6 ±1.8 · 51.1 ±1.8 | 93.7 ±0.9 · 66.6 ±1.7 · 65.5 ±1.7 | 38,300,000 · 308,900,000 · 2,726,200,000 |
| 1 % | 91.1 ±1.0 · 7.1 ±0.9 · 0 | 21.8 ±1.5 · 0 · 0 | 62.6 ±1.8 · 16.1 ±1.3 · 16.1 ±1.3 | 91.1 ±1.0 · 13.4 ±1.2 · 9.7 ±1.1 | 36,700,000 · 169,700,000 · 1,671,200,000 |
| 0.5 % | 91.1 ±1.0 · 0.14 ±0.14 · 0 | 21.8 ±1.5 · 0 · 0 | 62.6 ±1.8 · 0 · 0 | 91.1 ±1.0 · 0.44 ±0.24 · 0 | 36,700,000 · 91,500,000 · 914,800,000 |

### Synth Run: the checks

- PASS: fixed bet 5,000,000 from 50,000,000, ruined by 100 spins: exact 76.024 %, simulated 74.58 % (-2.39 standard errors; the limit is 3.5)
- PASS: fixed bet 1,000,000 from 50,000,000, ruined by 500 spins: exact 55.953 %, simulated 55.52 % (-0.62 standard errors; the limit is 3.5)
- PASS: fixed bet 200,000 from 5,000,000, ruined by 100 spins: exact 36.438 %, simulated 36.26 % (-0.26 standard errors; the limit is 3.5)
- PASS: (a) today: level only, highest bet, from 5,000,000, under 2,500,000 after 2 spins: exact 80.434 %, simulated 80.70 % (0.47 standard errors; the limit is 3.5)
- PASS: (c) cap at 2 %, highest bet, from 10,000,000, under 9,500,000 after 20 spins: exact 50.568 %, simulated 50.36 % (-0.29 standard errors; the limit is 3.5)
- PASS: coins lost = (1 − RTP) × coins staked, on average, in all 102 rows above: the worst row is 1.58 standard errors away (the limit is 4)

## Viking Raid

- seed 20261223 · 5,000 sessions of up to 2,000 paid spins · RTP 93.4839 % (exact)

### Viking Raid: ruined at each bet (% of sessions, by 100 · 500 · 2,000 spins)

| bet | from 5,000,000 | from 50,000,000 | from 500,000,000 |
|---:|---|---|---|
| 100,000 | 3.1 ±0.6 · 58.2 ±1.8 · 92.4 ±1.0 | never · 0 · 0.02 ±0.05 | never · never · never |
| 200,000 | 37.9 ±1.8 · 81.5 ±1.4 · 96.8 ±0.6 | never · 0 · 19.1 ±1.4 | never · never · never |
| 300,000 | 58.7 ±1.8 · 88.2 ±1.2 · 98.1 ±0.5 | never · 0.60 ±0.28 · 50.0 ±1.8 | never · never · 0 |
| 500,000 | 77.2 ±1.5 · 93.7 ±0.9 · 99.0 ±0.4 | 0 · 15.9 ±1.3 · 77.1 ±1.5 | never · never · 0 |
| 750,000 | 85.4 ±1.3 · 96.1 ±0.7 · 99.38 ±0.29 | 0.20 ±0.16 · 41.8 ±1.8 · 88.1 ±1.2 | never · never · 0 |
| 1,000,000 | 89.6 ±1.1 · 97.2 ±0.6 · 99.58 ±0.24 | 3.1 ±0.6 · 58.2 ±1.8 · 92.4 ±1.0 | never · 0 · 0.02 ±0.05 |
| 2,000,000 | 95.4 ±0.8 · 98.8 ±0.4 · 99.80 ±0.16 | 37.9 ±1.8 · 81.5 ±1.4 · 96.8 ±0.6 | never · 0 · 19.1 ±1.4 |
| 3,000,000 | 97.7 ±0.5 · 99.32 ±0.30 · 99.88 ±0.13 | 58.7 ±1.8 · 88.2 ±1.2 · 98.1 ±0.5 | never · 0.60 ±0.28 · 50.0 ±1.8 |
| 5,000,000 | 98.2 ±0.5 · 99.38 ±0.29 · 99.88 ±0.13 | 77.2 ±1.5 · 93.7 ±0.9 · 99.0 ±0.4 | 0 · 15.9 ±1.3 · 77.1 ±1.5 |
| 10,000,000 | 100 · 100 · 100 | 89.6 ±1.1 · 97.2 ±0.6 · 99.58 ±0.24 | 3.1 ±0.6 · 58.2 ±1.8 · 92.4 ±1.0 |

### Viking Raid: how many spins the balance lasts at each bet (1 session in 10 is over by · half are over by)

| bet | from 5,000,000 | from 50,000,000 | from 500,000,000 |
|---:|---|---|---|
| 100,000 | 138 · 406 | 2,000+ · 2,000+ | 2,000+ · 2,000+ |
| 200,000 | 45 · 144 | 1,646 · 2,000+ | 2,000+ · 2,000+ |
| 300,000 | 24 · 74 | 930 · 2,000+ | 2,000+ · 2,000+ |
| 500,000 | 11 · 31 | 409 · 1,071 | 2,000+ · 2,000+ |
| 750,000 | 6 · 15 | 220 · 606 | 2,000+ · 2,000+ |
| 1,000,000 | 5 · 9 | 138 · 406 | 2,000+ · 2,000+ |
| 2,000,000 | 2 · 2 | 45 · 144 | 1,646 · 2,000+ |
| 3,000,000 | 1 · 1 | 24 · 74 | 930 · 2,000+ |
| 5,000,000 | 1 · 1 | 11 · 31 | 409 · 1,071 |
| 10,000,000 | 0 · 0 | 5 · 9 | 138 · 406 |

### Viking Raid: level 10, balance 50,000,000

| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | level at the end, median | bet changes per 100 spins |
|---|---|---|---|---|---|---|---|---|
| (a) today: level only | highest | 88.2 ±1.2 · 97.0 ±0.6 · 99.52 ±0.25 | 99.52 ±0.25 | 13 | 0 | 271,900,000 · 487,800,000 · 672,500,000 | 10 | 3.6 |
| (b1) window of 5 by level only | highest | 88.2 ±1.2 · 97.0 ±0.6 · 99.52 ±0.25; **stuck with coins 29.8 ±1.7** | 99.52 ±0.25 | 12 | 0 | 271,300,000 · 487,200,000 · 671,800,000 | 10 | 2.7 |
| (b2) window of 5 by level and balance | highest | 0 · 1.6 ±0.5 · 63.4 ±1.8 | 64.6 ±1.7 | 1,620 | 100,000 | 48,500,000 · 213,800,000 · 590,600,000 | 12 | 1.7 |
| (c) cap at 1 % | highest | 0 · 0 · 8.6 ±1.0 | 15.3 ±1.3 | 2,000+ | 14,600,000 | 35,900,000 · 168,300,000 · 483,700,000 | 12 | 2.1 |
| (c) cap at 2 % | highest | 0 · 0.04 ±0.07 · 56.3 ±1.8 | 67.8 ±1.7 | 1,865 | 100,000 | 77,500,000 · 303,400,000 · 661,200,000 | 12 | 3.9 |
| (d) window of 5 under a 1 % cap | highest | 0 · 0 · 8.6 ±1.0 | 15.3 ±1.3 | 2,000+ | 14,600,000 | 35,900,000 · 168,300,000 · 483,700,000 | 12 | 2.1 |
| (e) raise to 1 %, keep to 2 % | highest | 0 · 0.04 ±0.07 · 35.7 ±1.7 | 46.2 ±1.8 | 2,000+ | 6,000,000 | 50,200,000 · 229,200,000 · 583,100,000 | 12 | 0.2 |
| (a) today: level only | middle | 0.02 ±0.05 · 39.3 ±1.8 · 87.6 ±1.2 | 88.0 ±1.2 | 634 | 100,000 | 75,000,000 · 317,000,000 · 627,100,000 | 12 | 1.2 |
| (b1) window of 5 by level only | middle | 56.0 ±1.8 · 87.6 ±1.2 · 98.0 ±0.5; **stuck with coins 88.9 ±1.1** | 98.0 ±0.5 | 84 | 500,000 | 210,300,000 · 465,600,000 · 688,800,000 | 11 | 1.8 |
| (b2) window of 5 by level and balance | middle | 0 · 0 · 19.2 ±1.4 | 22.3 ±1.5 | 2,000+ | 23,000,000 | 20,100,000 · 101,600,000 · 391,900,000 | 12 | 0.2 |
| (c) cap at 1 % | middle | 0 · 0 · 0.90 ±0.34 | 2.2 ±0.5 | 2,000+ | 25,200,000 | 20,000,000 · 98,600,000 · 330,900,000 | 12 | 0.5 |
| (c) cap at 2 % | middle | 0 · 0 · 10.0 ±1.1 | 16.5 ±1.4 | 2,000+ | 14,400,000 | 29,900,000 · 136,800,000 · 437,400,000 | 12 | 1.1 |

### Viking Raid: level 1, balance 50,000,000

| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | spins to level 10, median | bet changes per 100 spins |
|---|---|---|---|---|---|---|---|---|
| (a) today: level only | highest | 76.7 ±1.5 · 96.6 ±0.7 · 99.50 ±0.26 | 99.50 ±0.26 | 77 | 0 | 240,100,000 · 519,400,000 · 713,100,000 | not in 2,000 | 8.1 |
| (c) cap at 1 % | highest | 0 · 0 · 8.6 ±1.0 | 15.3 ±1.3 | 2,000+ | 14,700,000 | 35,500,000 · 167,800,000 · 483,400,000 | 676 | 2.1 |
| (c) cap at 2 % | highest | 0 · 0.04 ±0.07 · 56.0 ±1.8 | 67.5 ±1.7 | 1,869 | 100,000 | 72,200,000 · 299,600,000 · 659,800,000 | 342 | 3.9 |
| (a) today: level only | middle | 0 · 29.5 ±1.7 · 87.0 ±1.2 | 87.3 ±1.2 | 738 | 100,000 | 34,100,000 · 281,500,000 · 624,900,000 | 359 | 1.4 |
| (c) cap at 1 % | middle | 0 · 0 · 0.90 ±0.34 | 2.2 ±0.5 | 2,000+ | 25,200,000 | 20,000,000 · 98,600,000 · 330,900,000 | 1,025 | 0.5 |

### Viking Raid: level 10, balance 5,000,000

| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | level at the end, median | bet changes per 100 spins |
|---|---|---|---|---|---|---|---|---|
| (a) today: level only | highest | 99.0 ±0.4 · 99.70 ±0.20 · 99.98 ±0.05 | 99.98 ±0.05 | 1 | 0 | 30,300,000 · 53,300,000 · 67,400,000 | 10 | 13.7 |
| (b2) window of 5 by level and balance | highest | 57.3 ±1.8 · 87.9 ±1.2 · 98.1 ±0.5 | 98.1 ±0.5 | 78 | 100,000 | 20,900,000 · 46,300,000 · 69,400,000 | 10 | 0.7 |
| (c) cap at 1 % | highest | 3.1 ±0.6 · 58.2 ±1.8 · 92.4 ±1.0 | 92.5 ±1.0 | 406 | 100,000 | 10,000,000 · 35,800,000 · 64,300,000 | 10 | 0.0 |

### Viking Raid: level 10, balance 500,000,000

| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | level at the end, median | bet changes per 100 spins |
|---|---|---|---|---|---|---|---|---|
| (a) today: level only | highest | 2.8 ±0.6 · 57.6 ±1.8 · 92.3 ±1.0 | 92.3 ±1.0 | 412 | 0 | 995,800,000 · 3,603,700,000 · 6,456,400,000 | 16 | 0.4 |
| (b2) window of 5 by level and balance | highest | 0 · 0 · 2.2 ±0.5 | 31.0 ±1.7 | 2,000+ | 83,800,000 | 496,300,000 · 2,160,700,000 · 5,516,600,000 | 16 | 2.9 |
| (c) cap at 1 % | highest | 0 · 0 · 0 | 10.9 ±1.1 | 2,000+ | 145,900,000 | 358,200,000 · 1,658,400,000 · 4,715,000,000 | 16 | 2.3 |
| (c) cap at 2 % | highest | 0 · 0 · 7.2 ±0.9 | 67.2 ±1.7 | 2,000+ | 22,500,000 | 630,100,000 · 2,687,300,000 · 6,137,700,000 | 16 | 3.8 |
| (e) raise to 1 %, keep to 2 % | highest | 0 · 0 · 2.4 ±0.6 | 46.5 ±1.8 | 2,000+ | 58,400,000 | 499,300,000 · 2,190,300,000 · 5,590,200,000 | 16 | 0.2 |

### Viking Raid: which share? The highest bet offered, at level 10 (5,000,000 · 50,000,000 · 500,000,000)

| cap | ruined by 2,000 (%) | lost half by 100 (%) | lost half by 500 (%) | lost 90 % by 2,000 (%) | XP by 500 spins, mean |
|---|---|---|---|---|---|
| no cap (today) | 99.98 ±0.05 · 99.52 ±0.25 · 92.3 ±1.0 | 99.0 ±0.4 · 88.9 ±1.1 · 22.6 ±1.5 | 99.70 ±0.20 · 97.0 ±0.6 · 64.3 ±1.7 | 99.98 ±0.05 · 99.52 ±0.25 · 92.3 ±1.0 | 53,300,000 · 487,800,000 · 3,603,700,000 |
| 5 % | 99.88 ±0.13 · 98.5 ±0.4 · 81.4 ±1.4 | 39.8 ±1.8 · 42.7 ±1.8 · 25.0 ±1.6 | 86.0 ±1.3 · 87.9 ±1.2 · 68.0 ±1.7 | 99.88 ±0.13 · 99.24 ±0.32 · 91.5 ±1.0 | 54,600,000 · 512,900,000 · 3,543,300,000 |
| 2 % | 94.9 ±0.8 · 56.3 ±1.8 · 7.2 ±0.9 | 22.6 ±1.5 · 7.7 ±1.0 · 2.8 ±0.6 | 64.9 ±1.7 · 61.5 ±1.8 · 53.2 ±1.8 | 95.0 ±0.8 · 67.8 ±1.7 · 67.2 ±1.7 | 37,400,000 · 303,400,000 · 2,687,300,000 |
| 1 % | 92.4 ±1.0 · 8.6 ±1.0 · 0 | 22.6 ±1.5 · 0 · 0 | 64.5 ±1.7 · 18.1 ±1.4 · 18.1 ±1.4 | 92.5 ±1.0 · 15.3 ±1.3 · 10.9 ±1.1 | 35,800,000 · 168,300,000 · 1,658,400,000 |
| 0.5 % | 92.4 ±1.0 · 0.16 ±0.15 · 0 | 22.6 ±1.5 · 0 · 0 | 64.5 ±1.7 · 0.04 ±0.07 · 0.04 ±0.07 | 92.4 ±1.0 · 0.66 ±0.29 · 0 | 35,800,000 · 90,800,000 · 907,800,000 |

### Viking Raid: the checks

- PASS: fixed bet 5,000,000 from 50,000,000, ruined by 100 spins: exact 76.725 %, simulated 77.16 % (0.73 standard errors; the limit is 3.5)
- PASS: fixed bet 1,000,000 from 50,000,000, ruined by 500 spins: exact 57.186 %, simulated 58.22 % (1.48 standard errors; the limit is 3.5)
- PASS: fixed bet 200,000 from 5,000,000, ruined by 100 spins: exact 37.781 %, simulated 37.86 % (0.11 standard errors; the limit is 3.5)
- PASS: (a) today: level only, highest bet, from 5,000,000, under 2,500,000 after 2 spins: exact 80.410 %, simulated 80.74 % (0.59 standard errors; the limit is 3.5)
- PASS: (c) cap at 2 %, highest bet, from 10,000,000, under 9,500,000 after 20 spins: exact 51.477 %, simulated 51.64 % (0.23 standard errors; the limit is 3.5)
- PASS: coins lost = (1 − RTP) × coins staked, on average, in all 102 rows above: the worst row is 1.25 standard errors away (the limit is 4)
<!-- /measured -->
