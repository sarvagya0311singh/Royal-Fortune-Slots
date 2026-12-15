// tools/sim/test/decimal.test.ts — step 85: DECIMAL pays (the owner's Q36 b, Q39 b: 0.1 means a
// tenth of the total bet, a line win rounded to the nearest whole coin). Proves that (A1) the line
// formula, (A2) the enumeration and the REAL engine (`evaluateSpin`, through scoreStops and
// engineEveryCombination) agree EXACTLY on made-up maths with decimal pays, and that a pay finer
// than a hundredth of the total bet (0.01×) is refused. Synth Run's own maths has no decimal pay
// yet (its retune is step 86); these machines are made up, worked by hand where small enough.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { enumerate, independentScorer, independentScorerInHundredths, lineFormula } from '../exact.ts';
import type { GameMaths } from '../maths.ts';
import { payInHundredths, withPay } from '../maths.ts';
import { engineEveryCombination, runMonteCarlo, scoreStops } from '../montecarlo.ts';
import { fractionText, moments, populationSd, ratio, rtpEstimate, stakeCounts, timesText } from '../stats.ts';

/** A ladder like Synth Run's: every rung a multiple of 100, so a two-decimal pay is a whole coin. */
const LADDER = [100, 100_000, 5_000_000];

// DECIMAL TOY 1: exact.test.ts's TOY 1 (same strips, same line), with decimal pays.
//   reel 1 = [A, A, B]      reel 2 = [A, B, W]      reel 3 = [A, W, B, B]      3 × 3 × 4 = 36 spins
//   pays: A × 3 = 0.25, B × 3 = 2.3 (× the total bet). 2.3 is the owner's example of a float
//   error: 2.3 × 100,000 = 229,999.99999999997 in JavaScript, and the engine rounds it to 230,000.
// As in TOY 1, A × 3 is 8 spins and B × 3 is 6 spins (worked there):
//   RTP = (8 × 0.25 + 6 × 2.3) / 36 = (2 + 13.8) / 36 = 15.8 / 36 = 1,580 / 3,600 = 79 / 180.
// In hundredths: 0 on 22 spins, 25 on 8, 230 on 6. s1 = 8 × 25 + 6 × 230 = 1,580;
// s2 = 8 × 625 + 6 × 52,900 = 322,400; Var = (36 × 322,400 − 1,580²) / (36² × 100²)
//    = (11,606,400 − 2,496,400) / 12,960,000 = 9,110,000 / 12,960,000.
const D1: GameMaths = {
  source: '(toy)',
  strips: [
    ['A', 'A', 'B'],
    ['A', 'B', 'W'],
    ['A', 'W', 'B', 'B'],
  ],
  rows: 1,
  paylines: [[0, 0, 0]],
  paytable: { A: { '3': 0.25 }, B: { '3': 2.3 } },
  wild: 'W',
  betLevels: LADDER,
  defaultLevel: 1,
};

test('decimal toy 1: the line formula gives 1,580 / 3,600 = 79 / 180, worked by hand', () => {
  const f = lineFormula(D1);
  assert.equal(f.combinations, 36n);
  assert.equal(f.denominator, 3_600n);
  assert.equal(f.rtpNumerator, 1_580n);
  assert.equal(fractionText(f.rtpNumerator, f.denominator), '79 / 180');
  const pays = Object.fromEntries(f.terms.map((t) => [`${t.symbol}${String(t.run)}`, [t.pay, t.payHundredths]]));
  assert.deepEqual(pays, { A3: [0.25, 25], B3: [2.3, 230] });
});

test('decimal toy 1: the enumeration gives the same RTP and the hand-worked distribution in hundredths', () => {
  const d = enumerate(D1);
  assert.deepEqual([d.hist[0], d.hist[25], d.hist[230]], [22, 8, 6]);
  assert.equal(d.hist.reduce((s, c) => s + c, 0), 36);
  const m = moments(d.hist);
  assert.equal(m.s1, 1_580n);
  assert.equal(m.s2, 322_400n);
  assert.equal(m.hits, 14n);
  assert.equal(m.max, 230);
  assert.ok(Math.abs(populationSd(m) - Math.sqrt(9_110_000 / 12_960_000)) < 1e-12);
  // Wins against the stake: 8 below it (0.25×), none exactly 1×, 6 above it (2.3×).
  assert.deepEqual(stakeCounts(d.hist), { below: 8, back: 0, more: 6 });
});

test('decimal toy 1: the REAL engine pays every one of the 36 spins as worked, at every rung', () => {
  for (const totalBet of LADDER) {
    const seen = new Map<number, number>();
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++)
        for (let c = 0; c < 4; c++) {
          const w = scoreStops(D1, [a, b, c], totalBet).totalWin;
          seen.set(w, (seen.get(w) ?? 0) + 1);
        }
    // 0.25 × bet on 8 spins and 2.3 × bet on 6, as whole coins (230,000 at 100,000, not 229,999).
    assert.deepEqual(
      [...seen.entries()].sort((x, y) => x[0] - y[0]),
      [
        [0, 22],
        [(25 * totalBet) / 100, 8],
        [(230 * totalBet) / 100, 6],
      ],
      `total bet ${String(totalBet)}`,
    );
  }
});

// DECIMAL TOY 2: five reels of uneven lengths (4, 5, 3, 4, 3: 720 combinations), three rows, four
// lines that share cells, and decimal pays of one and two places, below and above the stake.
// Too big to work by hand: (A1), (A2), the plain scorer and the engine must all agree exactly.
const D2: GameMaths = {
  source: '(toy)',
  strips: [
    ['A', 'B', 'C', 'A'],
    ['W', 'A', 'C', 'B', 'A'],
    ['B', 'W', 'A'],
    ['C', 'A', 'W', 'B'],
    ['A', 'C', 'W'],
  ],
  rows: 3,
  paylines: [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
    [0, 1, 2, 1, 0],
  ],
  paytable: {
    A: { '3': 0.1, '4': 0.25, '5': 2.3 },
    B: { '3': 0.2, '4': 1.5, '5': 4.05 },
    C: { '3': 0.3, '4': 0.75, '5': 12.5 },
  },
  wild: 'W',
  betLevels: LADDER,
  defaultLevel: 0,
};

test('decimal toy 2: (A1) the line formula and (A2) the enumeration agree exactly, as fractions', () => {
  const f = lineFormula(D2);
  const d = enumerate(D2);
  const m = moments(d.hist);
  assert.equal(m.n, 720n);
  assert.equal(f.combinations, 720n);
  // (A2) is s1 / (n × 100); (A1) is rtpNumerator / denominator.
  assert.equal(m.s1 * f.denominator, f.rtpNumerator * m.n * 100n);
  assert.ok(m.hits > 0n && d.hist.some((c, x) => c > 0 && x % 100 !== 0), 'no decimal win was exercised');
});

test('decimal toy 2: the REAL engine on every combination equals (A2), bin for bin, at every rung', () => {
  const exact = Array.from(enumerate(D2).hist);
  for (let level = 0; level < LADDER.length; level++) {
    const engine = engineEveryCombination({ ...D2, defaultLevel: level });
    assert.deepEqual(Array.from(engine.hist), exact, `bet level ${String(level)} (total bet ${String(LADDER[level])})`);
  }
});

test('decimal toy 2: the engine and the independent scorer agree on every line of every combination', () => {
  const plain = independentScorerInHundredths(D2);
  const multiples = independentScorer(D2);
  const n = D2.strips.map((s) => s.length);
  for (const totalBet of LADDER) {
    for (let a = 0; a < n[0]; a++)
      for (let b = 0; b < n[1]; b++)
        for (let c = 0; c < n[2]; c++)
          for (let d = 0; d < n[3]; d++)
            for (let e = 0; e < n[4]; e++) {
              const stops = [a, b, c, d, e];
              const engine = scoreStops(D2, stops, totalBet);
              const mine = plain(stops);
              // Coins against hundredths, in whole numbers: win × 100 = hundredths × bet.
              const lines = engine.lineWins.map((w, l) => w * 100 === mine.lines[l] * totalBet);
              assert.ok(
                lines.every(Boolean) && engine.totalWin * 100 === mine.total * totalBet,
                `stops [${stops.join(', ')}] at ${String(totalBet)}: engine ${JSON.stringify(engine.lineWins)}, independent ${JSON.stringify(mine.lines)} hundredths`,
              );
              // The × total bet view is the same score ÷ 100.
              assert.deepEqual(multiples(stops).lines, mine.lines.map((h) => h / 100));
            }
  }
});

test('decimal toy 2: the Monte Carlo through the engine lands inside 99 % of the exact RTP', () => {
  const f = lineFormula(D2);
  const exact = ratio(f.rtpNumerator, f.denominator);
  const est = rtpEstimate(moments(runMonteCarlo(D2, 200_000, 99n, 1).hist));
  assert.ok(est.lo <= exact && exact <= est.hi, `${String(exact)} outside [${String(est.lo)}, ${String(est.hi)}]`);
});

test('a decimal --change (withPay) moves the exact RTP by exactly the predicted amount', () => {
  // D1's B × 3 from 2.3 to 0.1: 6 spins × (10 − 230) hundredths = −1,320, so 1,580 → 260.
  const changed = withPay(D1, 'B', 3, 0.1);
  assert.equal(D1.paytable.B['3'], 2.3);
  assert.equal(lineFormula(changed).rtpNumerator, 260n);
});

test('a pay finer than a hundredth of the total bet (0.01×) is refused, naming the pay', () => {
  const fine: GameMaths = { ...D1, paytable: { A: { '3': 0.125 }, B: { '3': 2.3 } } };
  const named = /A × 3 = 0\.125 is finer than a hundredth/;
  assert.throws(() => lineFormula(fine), named);
  assert.throws(() => enumerate(fine), named);
  assert.throws(() => independentScorer(fine), named);
  assert.throws(() => runMonteCarlo(fine, 10, 1n), named);
  assert.throws(() => engineEveryCombination(fine), named);
  assert.throws(() => withPay(D1, 'B', 3, 0.001), /B × 3 = 0\.001 is finer than a hundredth/);
  assert.throws(() => payInHundredths(0.005, 'X × 3'), /finer than a hundredth/);
  assert.throws(() => payInHundredths(-0.1, 'X × 3'), /is not a pay/);
  // The float error of a two-decimal pay is NOT "finer": 2.3 × 100 = 229.99999999999997 → 230.
  assert.equal(payInHundredths(2.3, 'X × 3'), 230);
  assert.equal(payInHundredths(4.05, 'X × 3'), 405);
  assert.equal(payInHundredths(0.1, 'X × 3'), 10);
});

test('the engine is not measured on a bet where a pay is not a whole coin (the engine would round it)', () => {
  // 0.25 × 10 = 2.5 coins: the engine would pay 3, and (A) could not describe that bet.
  const smallBet: GameMaths = { ...D1, betLevels: [10], defaultLevel: 0 };
  assert.throws(() => runMonteCarlo(smallBet, 10, 1n), /A × 3 = 0\.25 on a total bet of 10 is 2\.5 coins/);
  assert.throws(() => engineEveryCombination(smallBet), /not a whole coin/);
});

test('wins in hundredths print as multipliers of the total bet, with full commas', () => {
  assert.equal(timesText(0), '0');
  assert.equal(timesText(10), '0.1');
  assert.equal(timesText(25), '0.25');
  assert.equal(timesText(230), '2.3');
  assert.equal(timesText(405), '4.05');
  assert.equal(timesText(14_400), '144');
  assert.equal(timesText(322_883_200n), '3,228,832');
  assert.equal(timesText(-220), '−2.2');
});
