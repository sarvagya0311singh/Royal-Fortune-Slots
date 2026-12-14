// tools/sim/test/crosscheck.test.ts — path (A)'s own scoring against the REAL engine, spin by spin,
// on Synth Run's real maths; and path (B)'s Monte Carlo reproducible from its seed.
//
// The report's PASS line compares two AVERAGES. This compares individual spins: if the independent
// scorer and the engine read §8.3 differently, it fails here on the first spin where they differ,
// naming its stops, long before an average would show it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { enumerate, independentScorer, lineFormula } from '../exact.ts';
import type { GameMaths } from '../maths.ts';
import { loadGameMaths } from '../maths.ts';
import { engineEveryCombination, runMonteCarlo, scoreStops } from '../montecarlo.ts';
import { Xoshiro128StarStar } from '../prng.ts';
import { moments, ratio, rtpEstimate } from '../stats.ts';

const SYNTH_RUN = loadGameMaths(fileURLToPath(new URL('../../../games/synth-run/math', import.meta.url)));

test('Synth Run: the engine and the independent scorer agree on every line of 200,000 random spins', () => {
  const independent = independentScorer(SYNTH_RUN);
  const totalBet = SYNTH_RUN.betLevels[SYNTH_RUN.defaultLevel];
  const g = Xoshiro128StarStar.fromSeed(7n);
  let wins = 0;
  for (let i = 0; i < 200_000; i++) {
    const stops = SYNTH_RUN.strips.map((s) => g.nextInt(s.length));
    const engine = scoreStops(SYNTH_RUN, stops, totalBet);
    const mine = independent(stops);
    const engineMult = engine.lineWins.map((w) => w / totalBet);
    if (engine.totalWin !== mine.total * totalBet || engineMult.some((x, l) => x !== mine.lines[l])) {
      assert.fail(`spin [${stops.join(', ')}]: engine ${JSON.stringify(engineMult)}, independent ${JSON.stringify(mine.lines)}`);
    }
    if (engine.totalWin > 0) wins++;
  }
  assert.ok(wins > 0, 'no spin won anything, so nothing was compared');
});

test('scoreStops is callable from outside: given stops, per-line wins and the total', () => {
  // SR-2 (step 83) strips. Stops [0, 0, 0, 0, 0] show, top to bottom, reel 1: A K PIC2 ·
  // reel 2: Q 10 PIC3 · reel 3: 9 PIC4 PIC1 · reel 4: A PIC2 K · reel 5: K PIC3 A. No line can
  // match on reel 2 against reel 1 except where reel 1 and reel 2 agree or reel 2 is WILD: none
  // do ({A, K, PIC2} and {Q, 10, PIC3} are disjoint, and no wild), so 0. (Picked for that
  // property; on SR-1's strips the same stops were a loss for the same reason.)
  assert.deepEqual(
    SYNTH_RUN.strips.map((s) => [s[0], s[1], s[2]]),
    [
      ['A', 'K', 'PIC2'],
      ['Q', '10', 'PIC3'],
      ['9', 'PIC4', 'PIC1'],
      ['A', 'PIC2', 'K'],
      ['K', 'PIC3', 'A'],
    ],
  );
  const s = scoreStops(SYNTH_RUN, [0, 0, 0, 0, 0]);
  assert.equal(s.lineWins.length, 50);
  assert.equal(s.totalWin, s.lineWins.reduce((a, b) => a + b, 0));
  assert.equal(s.totalWin, 0);
});

test("the enumeration's largest-win stops pay the largest win, in the engine and in the independent scorer", () => {
  // The enumeration records the first combination that pays its largest win (exact.ts). Replaying
  // those stops through both scorers must give exactly that multiple, or the stops handed to the
  // backend for the parity test's "largest possible win" case would be wrong.
  const d = enumerate(SYNTH_RUN);
  const max = moments(d.hist).max;
  const totalBet = SYNTH_RUN.betLevels[SYNTH_RUN.defaultLevel];
  assert.equal(independentScorer(SYNTH_RUN)(d.maxStops).total, max);
  assert.equal(scoreStops(SYNTH_RUN, d.maxStops, totalBet).totalWin, max * totalBet);
});

test('SR-2: the stops worked out BY HAND for the handoff score as worked, in the engine and in the independent scorer', () => {
  // Every case below was traced from reelStrips.json by hand first (the handoff note
  // docs/handoffs/2026-12-14-mathematician-SR-2.md shows the grids); this test only checks that
  // the hand-work handed to the backend and the lead is right. Multiples of the total bet, by line.
  const totalBet = SYNTH_RUN.betLevels[SYNTH_RUN.defaultLevel];
  const plain = independentScorer(SYNTH_RUN);
  const cases: { stops: number[]; wins: Record<number, number>; total: number }[] = [
    // The worked spin for realData.test.ts: PIC1 across the top (line 2), a wild on reel 3's middle.
    { stops: [12, 21, 2, 10, 4], wins: { 2: 50, 8: 5, 38: 5, 49: 50 }, total: 110 },
    // The largest possible win, 144×: twelve lines through the wild on reel 2's bottom row.
    {
      stops: [10, 1, 2, 23, 6],
      wins: { 7: 7, 9: 5, 11: 7, 19: 50, 26: 1, 29: 3, 33: 7, 37: 1, 39: 5, 41: 5, 47: 3, 48: 50 },
      total: 144,
    },
    // Wraparound: the last stop on every reel; PIC4 on reel 2's top row and reel 3's bottom row.
    { stops: [29, 59, 59, 39, 39], wins: { 18: 2, 40: 2 }, total: 4 },
    // No win: reel 1 shows {A, K, PIC2}, reel 2 {Q, 10, PIC3} and no wild.
    { stops: [0, 0, 0, 0, 0], wins: {}, total: 0 },
    // The canonical stops of realData.test.ts and mock-game.png: still a loss on SR-2's strips, but
    // reels 1 and 2 now share a 10 (reel 1 bottom, reel 2 middle); reel 3 shows no 10 and no wild.
    { stops: [5, 4, 7, 6, 2], wins: {}, total: 0 },
  ];
  for (const c of cases) {
    const expected = Array.from({ length: 50 }, (_, l) => c.wins[l + 1] ?? 0);
    assert.deepEqual(plain(c.stops).lines, expected, `independent scorer at [${c.stops.join(', ')}]`);
    assert.deepEqual(
      scoreStops(SYNTH_RUN, c.stops, totalBet).lineWins.map((w) => w / totalBet),
      expected,
      `engine at [${c.stops.join(', ')}]`,
    );
    assert.equal(plain(c.stops).total, c.total);
  }
  // Wilds on reels 2–5 complete PIC1 × 5 on line 1 (the middle row): PIC1 WILD WILD WILD WILD.
  const wild = scoreStops(SYNTH_RUN, [11, 2, 2, 5, 7], totalBet);
  assert.equal(wild.lineWins[0], 50 * totalBet);
  assert.deepEqual(
    wild.events.find((e) => e.line === 1)?.cells.map(([reel, row]) => {
      const strip = SYNTH_RUN.strips[reel];
      return strip[([11, 2, 2, 5, 7][reel] + row) % strip.length];
    }),
    ['PIC1', 'WILD', 'WILD', 'WILD', 'WILD'],
  );
});

test('--exhaustive: the engine on every combination of a small machine equals the enumeration, bin for bin', () => {
  // A 5-reel, 3-row toy with strips of different lengths (4, 5, 3, 4, 3: 720 combinations), so the
  // odometer is checked on uneven reels, and four lines that share cells. The full real-maths run
  // is `pnpm sim --exhaustive` (minutes); this is the same function on a machine small enough for
  // a test.
  const toy: GameMaths = {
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
    paytable: { A: { '3': 2, '4': 5, '5': 9 }, B: { '3': 1, '4': 4, '5': 8 }, C: { '3': 3, '4': 6, '5': 20 } },
    wild: 'W',
    betLevels: [10],
    defaultLevel: 0,
  };
  const engine = engineEveryCombination(toy);
  assert.equal(moments(engine.hist).n, 720n);
  assert.deepEqual(Array.from(engine.hist), Array.from(enumerate(toy).hist));
});

test('the Monte Carlo is reproducible from its seed', () => {
  const a = runMonteCarlo(SYNTH_RUN, 5_000, 20261213n);
  const b = runMonteCarlo(SYNTH_RUN, 5_000, 20261213n);
  const c = runMonteCarlo(SYNTH_RUN, 5_000, 20261214n);
  assert.deepEqual(Array.from(a.hist), Array.from(b.hist));
  assert.deepEqual(a.maxStops, b.maxStops);
  assert.notDeepEqual(Array.from(a.hist), Array.from(c.hist));
});

test('on a toy, the Monte Carlo through the engine lands inside 99 % of the exact RTP', () => {
  const TOY: GameMaths = {
    source: '(toy)',
    strips: [
      ['A', 'A', 'B'],
      ['A', 'B', 'W'],
      ['A', 'W', 'B', 'B'],
    ],
    rows: 1,
    paylines: [[0, 0, 0]],
    paytable: { A: { '3': 10 }, B: { '3': 4 } },
    wild: 'W',
    betLevels: [10],
    defaultLevel: 0,
  };
  const f = lineFormula(TOY);
  const exact = ratio(f.rtpNumerator, f.denominator); // 26 / 9, worked by hand in exact.test.ts
  const est = rtpEstimate(moments(runMonteCarlo(TOY, 200_000, 99n).hist));
  assert.ok(est.lo <= exact && exact <= est.hi, `${String(exact)} outside [${String(est.lo)}, ${String(est.hi)}]`);
});
