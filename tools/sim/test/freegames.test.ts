// tools/sim/test/freegames.test.ts — VR-2 (step 88): path (A3), the scatter and the free games, on
// toy machines small enough to work out by hand. Every expected number below is derived in the
// comment beside it, not copied from a run. Also the engine finding (a scatter-led line throws
// without the in-memory zero row) and the free-games Monte Carlo on a toy.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { evaluateSpin } from '../../../packages/math-engine/src/index.ts';

import {
  enumerate,
  featureLengths,
  fNum,
  frac,
  freeGamesFormula,
  fullGame,
  independentScorerInHundredths,
  lineFormula,
  scatterFormula,
} from '../exact.ts';
import type { Fraction } from '../exact.ts';
import type { GameMaths } from '../maths.ts';
import { withFreeAward } from '../maths.ts';
import { runFreeGamesMonteCarlo, scoreStops } from '../montecarlo.ts';
import { moments, rtpEstimate } from '../stats.ts';

const same = (a: Fraction, num: bigint, den: bigint, what: string): void => {
  const want = frac(num, den);
  assert.deepEqual([a.num, a.den], [want.num, want.den], `${what}: ${String(a.num)} / ${String(a.den)}`);
};

// TOY F: three reels, ONE row, one payline [0, 0, 0]. Symbols A, the wild W and the scatter S.
//   reel 1 = [A, S]   reel 2 = [A, W, S]   reel 3 = [A, S]        2 × 3 × 2 = 12 spins
//   pay: A × 3 = 1 (× the total bet). Free games: 2 or more scatters award 2; during them, 1 more.
// LINE WINS. A line led by S pays nothing. Led by A (1 of 2 on reel 1): reel 2 A or W (2 of 3),
// reel 3 A (1 of 2): 2 spins win 1, so E[L] = 2 / 12 = 1/6. (With one row, "at most one scatter per
// window" holds for any strip.)
// SCATTERS. Reel r shows S with chance 1/2, 1/3, 1/2. Exactly k reels:
//   k = 0: A·(A or W)·A = 1 × 2 × 1 = 2       k = 3: S·S·S = 1
//   k = 1: S only on reel 1: 1×2×1 = 2; only reel 2: 1×1×1 = 1; only reel 3: 1×2×1 = 2  → 5
//   k = 2: 12 − 2 − 5 − 1 = 4   (S1 S2: 1; S1 S3: 2; S2 S3: 1)
// p = P(≥ 2) = 5/12. f p = 5/12 < 1. E[N] = 2 / (1 − 5/12) = 24/7. Feature win = 24/7 × 1/6 = 4/7.
// RTP = 1/6 + 5/12 × 4/7 = 7/42 + 10/42 = 17/42.
const TOY_F: GameMaths = {
  source: '(toy F)',
  strips: [
    ['A', 'S'],
    ['A', 'W', 'S'],
    ['A', 'S'],
  ],
  rows: 1,
  paylines: [[0, 0, 0]],
  paytable: { A: { '3': 1 } },
  wild: 'W',
  betLevels: [10],
  defaultLevel: 0,
  scatter: 'S',
  freeGames: { scatter: 'S', minScatters: 2, baseAward: 2, freeAward: 1 },
};

test('toy F: the scatter counts, p, E[N], the feature win and the RTP, as worked by hand', () => {
  const sc = scatterFormula(TOY_F);
  assert.deepEqual(sc.exactly, [2n, 5n, 4n, 1n]);
  assert.deepEqual(sc.perReel.map((r) => r.visibleStops), [1, 1, 1]);
  const f = freeGamesFormula(TOY_F);
  same(f.line, 1n, 6n, 'E[L]');
  same(f.trigger, 5n, 12n, 'p');
  assert.equal(f.triggering, 5n);
  same(f.expectedGames, 24n, 7n, 'E[N]');
  same(f.featureWin, 4n, 7n, 'feature win');
  same(f.rtp, 17n, 42n, 'RTP');
});

// THE JOINT DISTRIBUTION. Both winning spins (A, A or W, A) show no scatter, so no triggering spin
// wins on a line: histTrig[0] = 5, histTrig[win 1] = 0; hist[0] = 10, hist[win 1] = 2.
// μ = 1/6, m2 = E[L²] = 1/6, c = E[L R] = 0, p = 5/12, f = 1, b = 2.
//   E[T] = μ / (1 − p) = (1/6) / (7/12) = 2/7;  (1 − p) E[T²] = m2 + 0 + 0  →  E[T²] = 2/7
//   E[F] = 2 × 2/7 = 4/7;  E[F²] = 2 × 2/7 + 2 × 1 × (2/7)² = 4/7 + 8/49 = 36/49
//   E[W] = 1/6 + 5/12 × 4/7 = 17/42;  E[W²] = 1/6 + 0 + 5/12 × 36/49 = 1/6 + 15/49 = 139/294
//   Var = 139/294 − (17/42)² = 834/1764 − 289/1764 = 545/1764
// HIT FREQUENCY with the feature: a = P(L = 0, no trigger) = 5/12, e = P(L = 0, trigger) = 5/12.
//   z = a + e z  →  z = 5/7;  P(F = 0) = z² = 25/49
//   P(W > 0) = 2/12 + 5/12 × (1 − 25/49) = 1/6 + 10/49 = 109/294
test('toy F: the enumeration counts triggers, and the whole game\'s exact moments are as worked by hand', () => {
  const d = enumerate(TOY_F);
  assert.ok(d.histTrig !== undefined);
  assert.deepEqual([d.hist[0], d.hist[100]], [10, 2]);
  assert.deepEqual([d.histTrig[0], d.histTrig[100]], [5, 0]);
  const g = fullGame(d, TOY_F.freeGames!);
  same(g.rtp, 17n, 42n, 'E[W]');
  same(g.variance, 545n, 1764n, 'Var(W)');
  same(g.lineHit, 1n, 6n, 'P(L > 0)');
  same(g.trigger, 5n, 12n, 'p from the enumeration');
  assert.ok(Math.abs(g.hitWithFeature - 109 / 294) < 1e-12, String(g.hitWithFeature));
});

// THE FEATURE'S LENGTH, b = 2, f = 1, p = 5/12: P(N = 2 + k) = 2/(2 + k) × C(2 + k, k) p^k (1 − p)².
//   N = 2: (7/12)² = 49/144.
//   N = 3: 2/3 × 3 × 5/12 × 49/144 = 245/864. Directly: exactly one of the first two games retriggers
//   (2 ways), and the third game does not: 2 × 5/12 × (7/12)².
//   The mean must be E[N] = 24/7.
test('toy F: the law of the feature length (Dwass) as worked by hand', () => {
  const law = featureLengths(TOY_F.freeGames!, 5 / 12);
  assert.deepEqual(law.lengths.slice(0, 3), [2, 3, 4]);
  assert.ok(Math.abs(law.probs[0] - 49 / 144) < 1e-15);
  assert.ok(Math.abs(law.probs[1] - 245 / 864) < 1e-15);
  assert.ok(Math.abs(law.total - 1) < 1e-12, String(law.total));
  assert.ok(Math.abs(law.mean - 24 / 7) < 1e-9, String(law.mean));
  assert.equal(law.quantile(0.3), 2); // 49/144 = 0.340 ≥ 0.3
  assert.equal(law.quantile(0.5), 3); // 0.340 + 0.284 = 0.624 ≥ 0.5
  assert.ok(Math.abs(law.atLeast(3) - (1 - 49 / 144)) < 1e-12);
});

// THE CAN-FAIL COPY, by hand: with a retrigger of 2, f p = 10/12 < 1, E[N] = 2 / (2/12) = 12, the
// feature win 12 × 1/6 = 2, and the RTP 1/6 + 5/12 × 2 = 1 exactly. With 3, f p = 15/12 ≥ 1: refused.
test('withFreeAward changes an in-memory copy only; E[N] moves as worked; f p ≥ 1 is refused as INFINITE', () => {
  const two = withFreeAward(TOY_F, 2);
  assert.equal(TOY_F.freeGames!.freeAward, 1);
  const f = freeGamesFormula(two);
  same(f.expectedGames, 12n, 1n, 'E[N] with 2');
  same(f.rtp, 1n, 1n, 'RTP with 2');
  assert.throws(() => freeGamesFormula(withFreeAward(TOY_F, 3)), /INFINITE/);
  assert.throws(() => featureLengths({ ...TOY_F.freeGames!, freeAward: 3 }, 5 / 12), /f × p ≥ 1/);
});

test('a scatter twice in one window is refused (GDD D9), by both readings of the strips', () => {
  // rows 3: copies at 0 and 3 of a 6-long strip are 3 apart, fine (every stop shows exactly one);
  // copies at 0 and 2 are 2 apart, so the window from stop 0 shows both.
  const base: GameMaths = {
    ...TOY_F,
    rows: 3,
    paylines: [[1, 1, 1]],
    strips: [
      ['S', 'A', 'B', 'S', 'A', 'B'],
      ['A', 'W', 'B'],
      ['A', 'B', 'S'],
    ],
    paytable: { A: { '3': 1 }, B: { '3': 1 } },
  };
  // Reel 1: two copies, every one of its 6 stops shows one; reel 2: none; reel 3: one copy, 3 stops.
  assert.deepEqual(scatterFormula(base).perReel.map((r) => r.visibleStops), [6, 0, 3]);
  const bad = { ...base, strips: [['S', 'A', 'S', 'B', 'A', 'B'], base.strips[1], base.strips[2]] };
  assert.throws(() => scatterFormula(bad), /2 apart/);
  assert.throws(() => enumerate(bad), /GDD D9/);
});

test('a 5-reel, 3-row toy: the pruned enumeration of (line win, trigger) equals scoring every spin the plain way', () => {
  // The fast enumeration stops placing reels once every line has stopped and counts the rest at once,
  // which for free games must still count the remaining reels' SCATTERS (tailAtLeast). Checked here
  // against a plain loop over all 5 × 6 × 4 × 5 × 4 = 2,400 spins: the independent scorer for the
  // line win, a direct count of the scatters in each window.
  const m: GameMaths = {
    source: '(toy)',
    strips: [
      ['A', 'S', 'B', 'C', 'A'],
      ['W', 'A', 'S', 'C', 'B', 'A'],
      ['B', 'W', 'S', 'A'],
      ['C', 'A', 'W', 'S', 'B'],
      ['A', 'S', 'C', 'W'],
    ],
    rows: 3,
    paylines: [
      [1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0],
      [2, 2, 2, 2, 2],
      [0, 1, 2, 1, 0],
    ],
    paytable: { A: { '3': 2, '4': 5, '5': 9 }, B: { '3': 1, '4': 4, '5': 8 }, C: { '3': 3, '4': 6, '5': 20 } },
    wild: 'W',
    betLevels: [10],
    defaultLevel: 0,
    scatter: 'S',
    // A retrigger of 1, not 5: on reels this small the scatter shows on most spins (p = 603/800),
    // and with 5 the expected feature would be infinite (5p ≥ 1), which freeGamesFormula refuses.
    freeGames: { scatter: 'S', minScatters: 3, baseAward: 8, freeAward: 1 },
  };
  const score = independentScorerInHundredths(m);
  const size = m.paylines.length * 2000 + 1;
  const plain = new Float64Array(size);
  const plainTrig = new Float64Array(size);
  const n = m.strips.map((s) => s.length);
  const shows = (r: number, stop: number): number =>
    [0, 1, 2].some((row) => m.strips[r][(stop + row) % n[r]] === 'S') ? 1 : 0;
  let triggering = 0n;
  for (let a = 0; a < n[0]; a++)
    for (let b = 0; b < n[1]; b++)
      for (let c = 0; c < n[2]; c++)
        for (let d = 0; d < n[3]; d++)
          for (let e = 0; e < n[4]; e++) {
            const stops = [a, b, c, d, e];
            const x = score(stops).total;
            plain[x]++;
            if (stops.reduce((s, st, r) => s + shows(r, st), 0) >= 3) {
              plainTrig[x]++;
              triggering++;
            }
          }
  const d = enumerate(m);
  assert.deepEqual(Array.from(d.hist), Array.from(plain).slice(0, d.hist.length));
  assert.deepEqual(Array.from(d.histTrig!), Array.from(plainTrig).slice(0, d.hist.length));
  const f = freeGamesFormula(m);
  assert.equal(f.triggering, triggering);
  const g = fullGame(d, m.freeGames!);
  assert.deepEqual([g.rtp.num, g.rtp.den], [f.rtp.num, f.rtp.den]);
  // The line formula skips the scatter as a leader, and still equals the enumeration exactly.
  const lf = lineFormula(m);
  assert.equal(moments(d.hist).s1 * lf.denominator, lf.rtpNumerator * moments(d.hist).n * 100n);
});

test('THE ENGINE FINDING: a scatter-led line throws in the real engine; with the in-memory zero row it pays 0', () => {
  // Toy F at stops [1, 1, 1]: the line reads S W S. The engine takes S as what the line is a run of
  // and counts S, then W (the wild), then S again: a run of 3, so it looks up paytable['S'], which
  // does not exist (the scatter pays nothing), and throws. This is the finding written up for the
  // backend and the lead in the VR-2 handoff note; packages/ is not changed.
  assert.throws(
    () =>
      evaluateSpin({
        strips: TOY_F.strips,
        stops: [1, 1, 1],
        rows: 1,
        paylines: TOY_F.paylines,
        paytable: TOY_F.paytable,
        totalBet: 10,
        wild: 'W',
      }),
    /has no paytable row/,
  );
  // The simulator's driver hands the engine a COPY with a zero row for S (montecarlo.ts): the same
  // spin scores 0, as the rule says, and so does the independent scorer.
  const s = scoreStops(TOY_F, [1, 1, 1]);
  assert.equal(s.totalWin, 0);
  assert.equal(s.events.length, 1); // the zero-win event the report counts, never a hit
  assert.equal(s.events[0].win, 0);
  assert.equal(independentScorerInHundredths(TOY_F)([1, 1, 1]).total, 0);
  // And every one of the 12 spins: the engine (with the row) and the independent scorer agree.
  for (let a = 0; a < 2; a++)
    for (let b = 0; b < 3; b++)
      for (let c = 0; c < 2; c++) {
        const stops = [a, b, c];
        assert.equal((scoreStops(TOY_F, stops).totalWin * 100) / 10, independentScorerInHundredths(TOY_F)(stops).total);
      }
  // The file's paytable object is never given the row.
  assert.equal(Object.hasOwn(TOY_F.paytable, 'S'), false);
});

test('toy F: the free-games Monte Carlo through the engine lands inside 99 % of 17/42, and is reproducible', () => {
  const run = runFreeGamesMonteCarlo(TOY_F, 200_000, 88n);
  const est = rtpEstimate(moments(run.hist));
  const exact = 17 / 42;
  assert.ok(est.lo <= exact && exact <= est.hi, `${String(exact)} outside [${String(est.lo)}, ${String(est.hi)}]`);
  // The mean feature length must be near 24/7 (3.43); its 99 % band at ~83,000 features is about ±0.02.
  assert.ok(Math.abs(run.freeSpins / run.triggers - 24 / 7) < 0.05, String(run.freeSpins / run.triggers));
  const again = runFreeGamesMonteCarlo(TOY_F, 20_000, 88n);
  const again2 = runFreeGamesMonteCarlo(TOY_F, 20_000, 88n);
  assert.deepEqual(Array.from(again.hist), Array.from(again2.hist));
  assert.equal(again.freeSpins, again2.freeSpins);
  assert.ok(Math.abs(fNum(freeGamesFormula(TOY_F).rtp) - exact) < 1e-15);
});
