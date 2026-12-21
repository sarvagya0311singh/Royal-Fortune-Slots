// tools/sim/test/viking-raid.test.ts — VR-2 (step 88): Viking Raid's REAL maths files. The owner's
// rules hold on them, the exact figures are the ones the handoff note and the report quote, and the
// real engine (with the in-memory zero row for the scatter) agrees with the independent scorer spin
// by spin. Synth Run's object is checked to be exactly as before VR-2.
// VR-2 rework (step 91, the owner's Q45 c): the pinned figures are the reworked maths' (reel 1 is 42
// long with two scatters; a rank's four of a kind pays 0.5), and the hand-traced spin is re-traced on
// the new reel 1. Step 88's figures are in tools/sim/reports/viking-raid-rtp.md, as history.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { evaluateSpin } from '../../../packages/math-engine/src/index.ts';

import { freeGamesFormula, independentScorerInHundredths, lineFormula, scatterFormula } from '../exact.ts';
import { loadGameMaths } from '../maths.ts';
import { scoreStops } from '../montecarlo.ts';
import { Xoshiro128StarStar } from '../prng.ts';

const VR = loadGameMaths(fileURLToPath(new URL('../../../games/viking-raid/math', import.meta.url)));
const SR = loadGameMaths(fileURLToPath(new URL('../../../games/synth-run/math', import.meta.url)));

test('the folders load: Viking Raid with its scatter and free games; Synth Run with neither field at all', () => {
  assert.equal(VR.scatter, 'SCATTER');
  assert.deepEqual(VR.freeGames, { scatter: 'SCATTER', minScatters: 3, baseAward: 8, freeAward: 5 });
  assert.equal(VR.wild, 'WILD');
  assert.equal(Object.hasOwn(SR, 'scatter'), false);
  assert.equal(Object.hasOwn(SR, 'freeGames'), false);
  // The same 50 lines and the same ladder as Synth Run (GDD D1 a, D2 a).
  assert.deepEqual(VR.paylines, SR.paylines);
  assert.deepEqual(VR.betLevels, SR.betLevels);
  assert.equal(VR.defaultLevel, SR.defaultLevel);
});

test("the owner's rules hold on Viking Raid's files", () => {
  const p = VR.paytable;
  const middle = ['AXE', 'LONGSHIP', 'RAVEN'];
  const low = ['A', 'K', 'Q', '10', '9'];
  for (const s of ['HELMET', ...middle, ...low]) {
    assert.ok(p[s]['3'] < p[s]['4'] && p[s]['4'] < p[s]['5'], `${s}'s row rises strictly`);
  }
  for (const s of middle) assert.deepEqual(p[s], p.AXE); // the middle tier shares one row (GDD D5)
  for (const s of low) assert.deepEqual(p[s], p.A); // the low tier shares one row
  for (const k of ['3', '4', '5']) {
    assert.ok(p.HELMET[k] > p.AXE[k] && p.AXE[k] > p.A[k], `the tiers show at ${k} of a kind`);
  }
  assert.ok(p.A['5'] < 1, "a low symbol's line pays less than the stake");
  assert.equal(Object.hasOwn(p, 'SCATTER'), false);
  assert.equal(Object.hasOwn(p, 'WILD'), false);
  // Every pay is a whole number of hundredths (the simulator refuses finer; C2 on the ladder).
  for (const row of Object.values(p)) for (const v of Object.values(row)) assert.ok(Number.isInteger(Math.round(v * 100)) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-9);
  // The wild never on reel 1, on every other reel; the scatter on all five reels (D8): two copies on
  // reel 1 since the step-91 rework (21 apart, so never two in one window, D9), one on each other reel.
  assert.equal(VR.strips[0].includes('WILD'), false);
  for (let r = 1; r < 5; r++) assert.ok(VR.strips[r].includes('WILD'), `WILD on reel ${String(r + 1)}`);
  assert.deepEqual(scatterFormula(VR).perReel.map((r) => r.copies), [2, 1, 1, 1, 1]);
  // The awards are the owner's and unchanged by the rework: 3 scatters, 8 games, 5 more, no cap field.
  assert.deepEqual(VR.freeGames, { scatter: 'SCATTER', minScatters: 3, baseAward: 8, freeAward: 5 });
});

test('the exact figures quoted in the handoff note and the report', () => {
  const lf = lineFormula(VR);
  assert.equal(lf.combinations, 42n * 39n * 39n * 23n * 23n); // 33,793,578
  // Base line RTP 14,429,890 / 16,896,789 = 85.400191 %.
  assert.equal(lf.rtpNumerator * 16_896_789n, 14_429_890n * lf.denominator);
  const sc = scatterFormula(VR);
  // Reel r shows the scatter on 3 × copies of its n_r stops: 6/42, 3/39, 3/39, 3/23, 3/23.
  assert.deepEqual(sc.exactly, [18_662_400n, 11_819_520n, 2_934_144n, 355_968n, 21_060n, 486n]);
  const f = freeGamesFormula(VR, lf, sc);
  assert.equal(f.triggering, 377_514n); // 355,968 + 21,060 + 486
  assert.deepEqual([f.trigger.num, f.trigger.den], [6_991n, 625_807n]); // one in 89.5 (Q45 c: about one in 90)
  const oneIn = Number(f.trigger.den) / Number(f.trigger.num);
  assert.ok(oneIn >= 85 && oneIn <= 95, `the trigger, one in ${String(oneIn)}, is outside one in 85 to one in 95`);
  assert.deepEqual([f.expectedGames.num, f.expectedGames.den], [1_251_614n, 147_713n]); // 8.473283
  assert.deepEqual([f.rtp.num, f.rtp.den], [2_333_241_063_550n, 2_495_875_393_557n]); // 93.483876 %
  const rtp = Number(f.rtp.num) / Number(f.rtp.den);
  assert.ok(rtp >= 0.93 && rtp <= 0.94, `RTP ${String(rtp)} outside 93 %–94 %`);
});

test('Viking Raid: the engine (with the zero row) and the independent scorer agree on every line of 200,000 random spins', () => {
  const independent = independentScorerInHundredths(VR);
  const totalBet = VR.betLevels[VR.defaultLevel];
  const g = Xoshiro128StarStar.fromSeed(88n);
  let wins = 0;
  let scatterLed = 0;
  for (let i = 0; i < 200_000; i++) {
    const stops = VR.strips.map((s) => g.nextInt(s.length));
    const engine = scoreStops(VR, stops, totalBet);
    const mine = independent(stops);
    const engineH = engine.lineWins.map((w) => (w * 100) / totalBet);
    if ((engine.totalWin * 100) / totalBet !== mine.total || engineH.some((x, l) => x !== mine.lines[l])) {
      assert.fail(`spin [${stops.join(', ')}]: engine ${JSON.stringify(engineH)}, independent ${JSON.stringify(mine.lines)} (hundredths)`);
    }
    if (engine.totalWin > 0) wins++;
    scatterLed += engine.events.filter((e) => e.symbol === 'SCATTER').length;
  }
  assert.ok(wins > 0, 'no spin won anything, so nothing was compared');
  assert.ok(scatterLed > 0, 'no scatter-led run of 3 met, so the zero row was never exercised');
});

test('Viking Raid, traced by hand: the spin that makes the raw engine throw, and what it really pays', () => {
  // Stops [16, 3, 3, 0, 0]. From reelStrips.json (step 91's reel 1), top to bottom:
  //   reel 1 (stop 16): HELMET A SCATTER          reel 2 (stop 3): Q WILD 10
  //   reel 3 (stop 3):  K WILD AXE                reel 4 (stop 0): WILD HELMET RAVEN
  //   reel 5 (stop 0):  WILD AXE 9
  // Line 13 [2,1,1,1,2] reads SCATTER WILD WILD HELMET 9: the engine counts SCATTER, WILD, WILD, a
  // run of 3 "of SCATTER", and throws for want of a paytable row. The rule: 0.
  // Line 12 [0,1,1,1,0] reads HELMET WILD WILD HELMET WILD: HELMET × 5 = 10×.
  // Line 1 (the middle row) reads A WILD WILD HELMET AXE: A × 3 = 0.1× (the run ends at HELMET).
  // (Step 88's reel 1 showed HELMET SCATTER RAVEN at stop 16, so line 1 was the throwing line then.)
  const stops = [16, 3, 3, 0, 0];
  const totalBet = VR.betLevels[0];
  assert.throws(
    () =>
      evaluateSpin({ strips: VR.strips, stops, rows: VR.rows, paylines: VR.paylines, paytable: VR.paytable, totalBet, wild: VR.wild }),
    /'SCATTER' ran 3 from reel 1 but has no paytable row/,
  );
  const s = scoreStops(VR, stops, totalBet);
  assert.equal(s.lineWins[0], 0.1 * totalBet);
  assert.equal(s.lineWins[11], 10 * totalBet);
  assert.equal(s.lineWins[12], 0);
  const mine = independentScorerInHundredths(VR)(stops);
  assert.deepEqual(s.lineWins.map((w) => (w * 100) / totalBet), mine.lines);
});
