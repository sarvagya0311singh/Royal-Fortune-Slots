// tools/sim/test/exact.test.ts — path (A) on toy machines small enough to work out by hand.
// Every expected number below is derived in the comment beside it, not copied from a run.
//
// Step 85: the simulator counts wins in HUNDREDTHS of the total bet (tools/sim/maths.ts). The
// hand-worked numbers are unchanged and still written in × the total bet; `H` (100n) and `X(k)`
// (k × 100, a histogram index) only state the unit they are compared in. The line formula's
// `combinations` is Π n_r, and its `denominator` is Π n_r × 100.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { enumerate, independentScorer, independentScorerInHundredths, lineFormula } from '../exact.ts';
import type { GameMaths } from '../maths.ts';
import { withPay } from '../maths.ts';
import { moments, populationSd } from '../stats.ts';

/** Hundredths in one total bet, for the exact sums. */
const H = 100n;
/** The histogram index of a win of k × the total bet. */
const X = (k: number): number => k * 100;

const toy = (m: Omit<GameMaths, 'source' | 'betLevels' | 'defaultLevel'>): GameMaths => ({
  ...m,
  source: '(toy)',
  betLevels: [10],
  defaultLevel: 0,
});

// TOY 1: three symbols (A, B and the wild W), three reels, one row, one payline.
//   reel 1 = [A, A, B]      reel 2 = [A, B, W]      reel 3 = [A, W, B, B]      3 × 3 × 4 = 36 spins
//   pays: A × 3 = 10, B × 3 = 4 (× the total bet)
// The line pays when reels 2 and 3 both show S or W:
//   S = A: 2 (A on reel 1) × 2 (A or W on reel 2) × 2 (A or W on reel 3) = 8 spins, each 10 → 80
//   S = B: 1                × 2 (B or W)           × 3 (B, B or W)        = 6 spins, each 4  → 24
// RTP = 104 / 36 = 26 / 9. Hit frequency = 14 / 36 = 7 / 18.
// Distribution: 0 on 22 spins, 4 on 6, 10 on 8. E[X²] = (6 × 16 + 8 × 100) / 36 = 896 / 36,
// Var = 896/36 − (104/36)² = (896 × 36 − 104²) / 36² = 21,440 / 1,296.
const TOY1 = toy({
  strips: [
    ['A', 'A', 'B'],
    ['A', 'B', 'W'],
    ['A', 'W', 'B', 'B'],
  ],
  rows: 1,
  paylines: [[0, 0, 0]],
  paytable: { A: { '3': 10 }, B: { '3': 4 } },
  wild: 'W',
});

test('toy 1: the line formula gives 104 / 36', () => {
  const f = lineFormula(TOY1);
  assert.equal(f.combinations, 36n);
  assert.equal(f.denominator, 36n * H);
  assert.equal(f.rtpNumerator, 104n * H);
  const terms = Object.fromEntries(f.terms.map((t) => [`${t.symbol}${String(t.run)}`, t.combos]));
  assert.deepEqual(terms, { A3: 8n, B3: 6n });
});

test('toy 1: the enumeration gives the same RTP, and the hand-worked distribution', () => {
  const d = enumerate(TOY1);
  assert.equal(d.denominator, 36n);
  assert.deepEqual([d.hist[X(0)], d.hist[X(4)], d.hist[X(10)]], [22, 6, 8]);
  const m = moments(d.hist);
  assert.equal(m.n, 36n);
  assert.equal(m.s1, 104n * H);
  assert.equal(m.hits, 14n);
  assert.equal(m.s2, 896n * H * H);
  assert.ok(Math.abs(populationSd(m) - Math.sqrt(21440 / 1296)) < 1e-12);
});

// TOY 2: the JOINT distribution. Two rows, two payLINES that share no cell but share every SPIN,
// so P(win > 0) is not the sum of the lines' probabilities.
//   reel 1 = [A, B]   shows (A over B) at stop 0, (B over A) at stop 1
//   reel 2 = [A, W]   shows (A over W) at stop 0, (W over A) at stop 1
//   reel 3 = [B, A]   shows (B over A) at stop 0, (A over B) at stop 1
//   line 1 = top row [0, 0, 0], line 2 = bottom row [1, 1, 1]; pays A × 3 = 3, B × 3 = 2
// All eight spins, top line + bottom line:
//   (0,0,0) A A B → 0   + B W A → 0   = 0        (1,0,0) B A B → 0   + A W A → 3   = 3
//   (0,0,1) A A A → 3   + B W B → 2   = 5        (1,0,1) B A A → 0   + A W B → 0   = 0
//   (0,1,0) A W B → 0   + B A A → 0   = 0        (1,1,0) B W B → 2   + A A A → 3   = 5
//   (0,1,1) A W A → 3   + B A B → 0   = 3        (1,1,1) B W A → 0   + A A B → 0   = 0
// So 0 on 4 spins, 3 on 2, 5 on 2: RTP = 16 / 8 = 2, hit frequency = 4 / 8 = 1/2.
// Line formula, one line: A: 1/2 × 2/2 × 1/2 = 1/4, × 3 = 3/4; B: 1/2 × 1/2 × 1/2 = 1/8, × 2 = 1/4.
// One line = 1, two lines = 2. ✓ (each line's own hit chance is 3/8; 3/8 + 3/8 = 3/4 ≠ 1/2.)
const TOY2 = toy({
  strips: [
    ['A', 'B'],
    ['A', 'W'],
    ['B', 'A'],
  ],
  rows: 2,
  paylines: [
    [0, 0, 0],
    [1, 1, 1],
  ],
  paytable: { A: { '3': 3 }, B: { '3': 2 } },
  wild: 'W',
});

test('toy 2: the line formula and the enumeration agree, and the hit frequency is the JOINT one', () => {
  const f = lineFormula(TOY2);
  assert.equal(f.combinations, 8n);
  assert.equal(f.rtpNumerator, 16n * H);
  const d = enumerate(TOY2);
  assert.deepEqual([d.hist[X(0)], d.hist[X(3)], d.hist[X(5)]], [4, 2, 2]);
  // The largest win, 5, is paid by (0,0,1) and (1,1,0); the enumeration meets (0,0,1) first.
  assert.deepEqual(d.maxStops, [0, 0, 1]);
  const m = moments(d.hist);
  assert.equal(m.s1, 16n * H);
  assert.equal(m.hits, 4n);
});

test('toy 2: the independent scorer reads the eight spins as worked above', () => {
  const score = independentScorer(TOY2);
  assert.deepEqual(score([0, 0, 1]), { total: 5, lines: [3, 2] });
  assert.deepEqual(score([1, 1, 0]), { total: 5, lines: [2, 3] });
  assert.deepEqual(score([1, 0, 0]), { total: 3, lines: [0, 3] });
  assert.deepEqual(score([1, 1, 1]), { total: 0, lines: [0, 0] });
});

// TOY 3: runs of 4 and 5. Five reels, one row, one line.
//   reel 1 = [A, B]; reels 2–5 = [A, W, B] each. 2 × 3⁴ = 162 spins.
//   pays: A 3/4/5 = 1/2/5, B 3/4/5 = 1/3/10
// For either leader, each later reel continues the run with 2 of its 3 symbols (S or W).
//   combos(S, 3) = 1 × 2 × 2 × 1 (the one breaking symbol) × 3 = 12
//   combos(S, 4) = 1 × 2 × 2 × 2 × 1 = 8
//   combos(S, 5) = 1 × 2 × 2 × 2 × 2 = 16
//   A: 12 × 1 + 8 × 2 + 16 × 5  = 108       B: 12 × 1 + 8 × 3 + 16 × 10 = 196
// RTP = 304 / 162.
const TOY3 = toy({
  strips: [['A', 'B'], ...Array.from({ length: 4 }, () => ['A', 'W', 'B'])],
  rows: 1,
  paylines: [[0, 0, 0, 0, 0]],
  paytable: { A: { '3': 1, '4': 2, '5': 5 }, B: { '3': 1, '4': 3, '5': 10 } },
  wild: 'W',
});

test('toy 3: runs of 3, 4 and 5 counted as worked by hand', () => {
  const f = lineFormula(TOY3);
  assert.equal(f.combinations, 162n);
  assert.equal(f.rtpNumerator, 304n * H);
  const combos = Object.fromEntries(f.terms.map((t) => [`${t.symbol}${String(t.run)}`, t.combos]));
  assert.deepEqual(combos, { A3: 12n, A4: 8n, A5: 16n, B3: 12n, B4: 8n, B5: 16n });
  assert.equal(moments(enumerate(TOY3).hist).s1, 304n * H);
});

test('a 5-reel, 3-row, 4-line toy: the fast enumeration equals scoring every spin the plain way', () => {
  const m = toy({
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
    paytable: { A: { '3': 2, '4': 5, '5': 9 }, B: { '3': 1, '4': 4, '5': 8 }, C: { '3': 3, '4': 6, '5': 20 } },
    wild: 'W',
  });
  const score = independentScorerInHundredths(m);
  const plain = new Float64Array(m.paylines.length * X(20) + 1);
  const n = m.strips.map((s) => s.length);
  for (let a = 0; a < n[0]; a++)
    for (let b = 0; b < n[1]; b++)
      for (let c = 0; c < n[2]; c++)
        for (let d = 0; d < n[3]; d++) for (let e = 0; e < n[4]; e++) plain[score([a, b, c, d, e]).total]++;
  assert.deepEqual(Array.from(enumerate(m).hist), Array.from(plain));
  const f = lineFormula(m);
  // (A2)'s RTP is s1 / (n × 100); (A1)'s is rtpNumerator / denominator. Equal as fractions:
  assert.equal(moments(plain).s1 * f.denominator, f.rtpNumerator * moments(plain).n * H);
});

test('a wild on reel 1 is refused, as the engine refuses it', () => {
  const bad = toy({ ...TOY1, strips: [['A', 'W', 'B'], TOY1.strips[1], TOY1.strips[2]] });
  assert.throws(() => lineFormula(bad), /reel 1/);
  assert.throws(() => enumerate(bad), /reel 1/);
});

test('withPay changes an in-memory copy only, and the RTP moves by exactly the predicted amount', () => {
  const changed = withPay(TOY1, 'B', 3, 5);
  assert.equal(TOY1.paytable.B['3'], 4);
  assert.equal(changed.paytable.B['3'], 5);
  // B × 3 is 6 of the 36 spins, so +1 on it adds 6 / 36: 104 → 110.
  assert.equal(lineFormula(changed).rtpNumerator, 110n * H);
});
