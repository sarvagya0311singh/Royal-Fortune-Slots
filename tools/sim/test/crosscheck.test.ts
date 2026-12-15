// tools/sim/test/crosscheck.test.ts — path (A)'s own scoring against the REAL engine, spin by spin,
// on Synth Run's real maths; and path (B)'s Monte Carlo reproducible from its seed.
//
// The report's PASS line compares two AVERAGES. This compares individual spins: if the independent
// scorer and the engine read §8.3 differently, it fails here on the first spin where they differ,
// naming its stops, long before an average would show it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { enumerate, independentScorer, independentScorerInHundredths, lineFormula } from '../exact.ts';
import type { GameMaths } from '../maths.ts';
import { loadGameMaths } from '../maths.ts';
import { engineEveryCombination, runMonteCarlo, scoreStops } from '../montecarlo.ts';
import { Xoshiro128StarStar } from '../prng.ts';
import { moments, ratio, rtpEstimate } from '../stats.ts';

const SYNTH_RUN = loadGameMaths(fileURLToPath(new URL('../../../games/synth-run/math', import.meta.url)));

test('Synth Run: the engine and the independent scorer agree on every line of 200,000 random spins', () => {
  // Compared in whole HUNDREDTHS of the total bet (step 86): since SR-3 every three of a kind pays
  // 0.1, so a spin's multiple is a decimal, and a float comparison could report a false difference
  // (0.1 + 0.2 = 0.30000000000000004). The engine's coins × 100 ÷ the bet is whole at every real
  // bet level (the validator's C2); until step 86 this compared whole multiples.
  const independent = independentScorerInHundredths(SYNTH_RUN);
  const totalBet = SYNTH_RUN.betLevels[SYNTH_RUN.defaultLevel];
  const g = Xoshiro128StarStar.fromSeed(7n);
  let wins = 0;
  for (let i = 0; i < 200_000; i++) {
    const stops = SYNTH_RUN.strips.map((s) => g.nextInt(s.length));
    const engine = scoreStops(SYNTH_RUN, stops, totalBet);
    const mine = independent(stops);
    const engineH = engine.lineWins.map((w) => (w * 100) / totalBet);
    if ((engine.totalWin * 100) / totalBet !== mine.total || engineH.some((x, l) => x !== mine.lines[l])) {
      assert.fail(`spin [${stops.join(', ')}]: engine ${JSON.stringify(engineH)}, independent ${JSON.stringify(mine.lines)} (hundredths)`);
    }
    if (engine.totalWin > 0) wins++;
  }
  assert.ok(wins > 0, 'no spin won anything, so nothing was compared');
});

test('Synth Run (SR-3, step 86): the owner\'s hard requirements hold on the real files', () => {
  // Q38: every three of a kind pays exactly 0.1. §8.5's structure (kept so the paytable popup's
  // pages stay the same): PIC1 alone at the top, PIC2 = PIC3 = PIC4, the five royals identical,
  // PIC1 × 5 the largest pay, every row strictly increasing. Q29: the exact RTP inside 93 %–94 %.
  const p = SYNTH_RUN.paytable;
  for (const s of ['PIC1', 'PIC2', 'PIC3', 'PIC4', 'A', 'K', 'Q', '10', '9']) {
    assert.equal(p[s]['3'], 0.1, `${s} × 3`);
    assert.ok(p[s]['3'] < p[s]['4'] && p[s]['4'] < p[s]['5'], `${s}'s row increases`);
  }
  assert.deepEqual(p.PIC3, p.PIC2);
  assert.deepEqual(p.PIC4, p.PIC2);
  for (const s of ['K', 'Q', '10', '9']) assert.deepEqual(p[s], p.A);
  assert.ok(p.PIC1['4'] > p.PIC2['4'] && p.PIC1['5'] > p.PIC2['5'], 'PIC1 alone at the top');
  assert.ok(p.PIC2['4'] > p.A['4'] && p.PIC2['5'] > p.A['5'], 'the pictures above the royals');
  const top = Math.max(...Object.values(p).flatMap((row) => Object.values(row)));
  assert.equal(p.PIC1['5'], top);
  // Worked by hand in the SR-3 handoff note: one line's pay over all 742,577 combinations is
  // 13,900 (× the total bet), so RTP = 50 × 13,900 / 742,577 = 695,000 / 742,577.
  const f = lineFormula(SYNTH_RUN);
  assert.equal(f.combinations, 742_577n);
  assert.equal(f.rtpNumerator * 742_577n, 695_000n * f.denominator);
  const rtp = ratio(f.rtpNumerator, f.denominator);
  assert.ok(rtp >= 0.93 && rtp <= 0.94, `exact RTP ${String(rtp)} outside 93 %–94 %`);
});

test('scoreStops is callable from outside: given stops, per-line wins and the total', () => {
  // SR-3 (step 86) strips. Stops [0, 0, 0, 0, 0] show, top to bottom, reel 1: PIC2 A PIC2 ·
  // reel 2: PIC4 Q PIC4 · reel 3: PIC3 K PIC3 · reel 4: WILD PIC1 PIC4 · reel 5: WILD PIC2 9. No
  // line can pass reel 2: it shows neither PIC2 nor A, and no wild, so 0. (Picked for that
  // property; on SR-1's and SR-2's strips the same stops were a loss for the same reason.)
  assert.deepEqual(
    SYNTH_RUN.strips.map((s) => [s[0], s[1], s[2]]),
    [
      ['PIC2', 'A', 'PIC2'],
      ['PIC4', 'Q', 'PIC4'],
      ['PIC3', 'K', 'PIC3'],
      ['WILD', 'PIC1', 'PIC4'],
      ['WILD', 'PIC2', '9'],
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
  // Step 85: the histogram counts hundredths of the total bet, so its largest index is 100 × the
  // largest multiple (5,330 for SR-3's 53.3×). Step 86: compared in hundredths, because 53.3 is a
  // decimal and 53.3 × 100,000 is not exactly 5,330,000 in a float.
  const d = enumerate(SYNTH_RUN);
  const max = moments(d.hist).max;
  const totalBet = SYNTH_RUN.betLevels[SYNTH_RUN.defaultLevel];
  assert.equal(independentScorerInHundredths(SYNTH_RUN)(d.maxStops).total, max);
  assert.equal(independentScorer(SYNTH_RUN)(d.maxStops).total, max / 100);
  assert.equal((scoreStops(SYNTH_RUN, d.maxStops, totalBet).totalWin * 100) / totalBet, max);
});

test('SR-3: the stops worked out BY HAND for the handoff score as worked, in the engine and in the independent scorer', () => {
  // Every case below was traced from reelStrips.json by hand first (the handoff note
  // docs/handoffs/2026-12-15-mathematician-SR-3.md shows the grids); this test only checks that
  // the hand-work handed to the backend and the lead is right. In HUNDREDTHS of the total bet, by
  // line (10 is 0.1×, 400 is 4×), so the decimal pays compare exactly. (SR-2's cases, on the
  // step-83 strips, were replaced at step 86; the note of 2026-12-14 keeps them.)
  const totalBet = SYNTH_RUN.betLevels[SYNTH_RUN.defaultLevel];
  const plain = independentScorerInHundredths(SYNTH_RUN);
  const cases: { stops: number[]; wins: Record<number, number>; total: number }[] = [
    // The largest possible win, 53.3×, on 1 of the 742,577 combinations. Grid: row 0 PIC4 PIC4 9
    // WILD PIC4 · row 1 Q Q WILD PIC1 K · row 2 PIC4 WILD PIC4 PIC4 WILD. Thirteen lines PIC4 × 5
    // (4 each), two Q × 4 (0.5), two Q × 3 and one PIC4 × 3 (0.1 each): 52 + 1 + 0.3 = 53.3.
    {
      stops: [8, 2, 13, 0, 9],
      wins: {
        1: 10, 3: 400, 8: 400, 9: 400, 11: 50, 18: 400, 20: 400, 25: 400, 26: 400,
        27: 400, 29: 400, 33: 10, 38: 10, 40: 400, 47: 50, 48: 400, 49: 400, 50: 400,
      },
      total: 5330,
    },
    // PIC1 × 5 across the top row (line 2), 8×; reel 1 wraps (stop 16 shows PIC1, PIC2, A).
    // Reel 3 shows PIC1, 10, 9: no other line passes it.
    { stops: [16, 9, 9, 1, 3], wins: { 2: 800 }, total: 800 },
    // The smallest win: one line, A × 3 = 0.1× (line 16, rows 1 1 0). Reels 1 and 2 both show
    // PIC2 A PIC2, so the PIC2 lines pass reel 2, but reel 3 (A PIC1 10) has no PIC2 and no wild.
    { stops: [0, 10, 8, 2, 0], wins: { 16: 10 }, total: 10 },
    // Wraparound: the last stop on every reel (row 1 is strip[0] on every reel). A loss: reel 1
    // shows {PIC1, PIC2, A}, reel 2 {K, PIC4, Q}, no wild.
    { stops: [16, 18, 18, 10, 10], wins: {}, total: 0 },
    // No win: reel 1 shows {PIC2, A}, reel 2 {PIC4, Q} and no wild.
    { stops: [0, 0, 0, 0, 0], wins: {}, total: 0 },
    // The canonical stops of realData.test.ts and mock-game.png: a loss on SR-3's strips. Reel 2's
    // top row is a WILD, so lines through it reach a run of 2; reel 3 (PIC2 A PIC1) shows neither
    // of reel 1's K and PIC3 and no wild, so none reaches 3.
    { stops: [5, 4, 7, 6, 2], wins: {}, total: 0 },
  ];
  for (const c of cases) {
    const expected = Array.from({ length: 50 }, (_, l) => c.wins[l + 1] ?? 0);
    assert.deepEqual(plain(c.stops).lines, expected, `independent scorer at [${c.stops.join(', ')}]`);
    assert.deepEqual(
      scoreStops(SYNTH_RUN, c.stops, totalBet).lineWins.map((w) => (w * 100) / totalBet),
      expected,
      `engine at [${c.stops.join(', ')}]`,
    );
    assert.equal(plain(c.stops).total, c.total);
    assert.equal(scoreStops(SYNTH_RUN, c.stops, totalBet).totalWin, (c.total * totalBet) / 100);
  }
  // Wilds on reels 2–5 complete PIC1 × 5 on line 1 (the middle row): PIC1 WILD WILD WILD WILD, 8×.
  const wild = scoreStops(SYNTH_RUN, [15, 3, 3, 5, 5], totalBet);
  assert.equal(wild.lineWins[0], 8 * totalBet);
  assert.deepEqual(
    wild.events.find((e) => e.line === 1)?.cells.map(([reel, row]) => {
      const strip = SYNTH_RUN.strips[reel];
      return strip[([15, 3, 3, 5, 5][reel] + row) % strip.length];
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
