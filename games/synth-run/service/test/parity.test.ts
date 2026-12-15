// games/synth-run/service/test/parity.test.ts — SR-1's parity test: for the SAME
// reel stops, the slot service's own `spin()` and the RTP simulator score the same
// wins, line by line and in total.
//
// Today: the BUILT service (`dist/`, what ships) is fed fixed stops through §8.7's
// `forcedOffsets` (100,000 drawn from a fixed seed, plus hand-picked edge cases),
// and every answer is compared with two readings from `tools/sim/` (the
// mathematician's, read only):
//   (B) `scoreStops`         — the engine's SOURCE, called the way the simulator's
//                              Monte Carlo calls it, on maths the simulator read
//                              from the files itself;
//   (A) `independentScorerInHundredths` — the simulator's own scoring, no engine
//                              at all, in whole hundredths of the total bet
//                              (step 86: see `difference()` for why).
// A further 100,000 spins are ROLLED by the production path (no forced offsets,
// a seed source like the golden's) and their stops scored the same way. Later:
// unchanged for Synth Run; Viking Raid's service gets its own parity test once
// its maths is frozen (gate 2), with the scatter and free games added.
//
// WHY IT EXISTS, beside the golden: the golden says the service has not CHANGED;
// it cannot say the service and the simulator AGREE. SR-1's RTP figure is a
// statement about the live game only if the simulator scores a spin the way the
// service does, and this file is where that is checked.
//
// WHY IT LIVES HERE AND NOT IN tools/sim: the owner's Q15 "a" keeps the
// simulator from importing the service. This file points the other way — a
// service TEST imports the simulator — which no eslint rule forbids (the tier
// rule denies imports OF `games/`, not imports FROM it) and which ships nothing:
// `tsconfig.json` builds `src/` only, so no `dist/` file reaches `tools/`.
//
// ---------------------------------------------------------------------------
// HOW THE STOPS GET IN: §8.7's GATE, OPENED IN THIS TEST'S OWN PROCESS
// ---------------------------------------------------------------------------
//
// `forcedOffsets` is refused unless `SLOT_DEBUG=1` is in the process's
// environment when `dist/config.js` is LOADED (`src/config.ts`, DEBUG_ENABLED).
// So the variable is set below, BEFORE the service is imported — which is why
// the service's modules are imported dynamically, after it. No line of the
// service changes; this is the gate's own documented switch.
//
// `node --test` runs each test file in its OWN process (as `definition.test.ts`
// says), so the gate is open here and nowhere else: the golden's process starts
// with the caller's environment, gate shut. The first test below proves the gate
// is open, so a silently shut gate cannot turn the comparisons into 400s.
//
// `LOG=off` for the same process: `spin()` writes an `rng` line per spin when
// that channel is on, and 200,000 lines would bury the result. Logging moves no
// number (`packages/server-log` reads only `process.env.LOG`).
//
// EVERY RUN IS LOCAL AND IN-PROCESS (the owner, QUESTIONS.md Q14): a loop around
// a function. No server, no network, never production, never the AWS Lambda.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';

import type { LineWinEvent, SlotSpinOutcome } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

// The simulator (tools/sim, the mathematician's), read only. It loads the
// engine's SOURCE, packages/math-engine/src/index.ts, by relative path; the
// service below runs the engine's BUILT copy. Comparing the two is part of the
// point: the build is covered too.
import { independentScorerInHundredths } from '../../../../tools/sim/exact.ts';
import type { IndependentScore } from '../../../../tools/sim/exact.ts';
import { loadGameMaths, withPay } from '../../../../tools/sim/maths.ts';
import type { GameMaths } from '../../../../tools/sim/maths.ts';
import { scoreStops } from '../../../../tools/sim/montecarlo.ts';

process.env.SLOT_DEBUG = '1';
process.env.LOG = 'off';

// The BUILT service, as the golden reads it (`test` builds first).
const { DEBUG_ENABLED, MATH_DIR } = await import('../dist/config.js');
const { DEFINITION, ROWS, STRIPS, WILD } = await import('../dist/math.js');
const { SeededRng } = await import('../dist/rng.js');
const { rollOffsets, spin } = await import('../dist/spin.js');

/** How many random spins each of the two big runs feeds. The commission's floor. */
const SPINS = 100_000;

/**
 * The fewest winning spins either big run must see before its "0 differences"
 * counts for anything. NOT a test of the hit frequency (the simulator measures
 * that, exactly): only a guard that the run reached the paying branches, so a
 * comparison that only ever saw losing spins cannot pass.
 *
 * Since step 86 (SR-3) the hit frequency is exactly 2,055 / 6,137 = 33.4854 %
 * (tools/sim/reports/synth-run-rtp.md), so 100,000 spins expect about 33,485
 * winners, give or take about 149 (one standard deviation, √(N·p·(1−p))).
 * SPINS / 4 = 25,000 sits about 57 standard deviations below that, so chance
 * can never trip it, while an evaluator that dropped more than about a quarter
 * of its wins would. The history: SPINS / 4 against 45.3222 % until step 83;
 * SPINS / 8 = 12,500 against step 83's 18.7685 % (SPINS / 4 sat ABOVE that
 * expectation); SPINS / 4 again since step 86, the closer guard, now that the
 * hit frequency allows it. SPINS / 8 would still pass, about 141 standard
 * deviations below, but would let an evaluator lose nearly two thirds of its
 * wins unnoticed.
 */
const MIN_WINNING = SPINS / 4;

/**
 * The fixed seed the 100,000 random stops are drawn from. Any hex works; this
 * one is the day SR-1 was written. Not the golden's seed, so the two tests do
 * not replay the same spins.
 */
const STOPS_SEED = '20261213';

/** The seed of the ROLLED run's seed source. Different again, for the same reason. */
const ROLLED_SEED = '5a1e5eed';

/** The simulator's reading of the six files: read here once, as the simulator reads them. */
const MATHS: GameMaths = loadGameMaths(MATH_DIR);
const PLAIN = independentScorerInHundredths(MATHS);
const LEVELS = DEFINITION.betLevels.length;

/** The symbol a reel shows at `row` when stopped at `stop` (§8.2, with wraparound). */
function cellSymbol(stops: readonly number[], reel: number, row: number): string {
  const strip = STRIPS[reel];
  return strip[(stops[reel] + row) % strip.length];
}

/** The service's events as one win per payline (line 1 first, 0 = no win), or a complaint. */
function serviceLineWins(events: readonly LineWinEvent[]): number[] | string {
  const out = new Array<number>(DEFINITION.paylines.length).fill(0);
  for (const e of events) {
    if (e.line < 1 || e.line > out.length) return `an event names line ${String(e.line)}`;
    if (out[e.line - 1] !== 0) return `line ${String(e.line)} has two events`;
    out[e.line - 1] = e.win;
  }
  return out;
}

/**
 * Compare one service answer with the simulator's two readings of the SAME stops.
 * Returns null when every number agrees, or a sentence naming the first
 * difference — the stops, the bet level and the line — so a failure can be
 * replayed by hand with `forcedOffsets`.
 *
 * `maths` and `plain` are parameters only so the can-fail test can hand in a
 * changed copy; every other caller uses the defaults.
 *
 * (A) IS IN WHOLE HUNDREDTHS OF THE TOTAL BET (step 86). Since step 86 the pays
 * are decimals (every three of a kind 0.1×). Multiplying the simulator's
 * multiple by the bet in floating point reports a difference that is not there:
 * on the step-86 maths this test failed with "service 1725000, scoreStops
 * 1725000, independentScorer 1724999.9999999998" (the mathematician's SR-3
 * note): a decimal sum carries float error into the last bit.
 * So (A) is taken in hundredths h (whole numbers, summed exactly) and turned
 * into coins as `h × totalBet / 100`. That is EXACT: h × totalBet is a whole
 * number far below 2⁵³ (at most 50 lines × 800 × 10,000,000 = 4 × 10¹¹), and
 * it divides by 100 because validator C2 makes every pay × every bet a whole
 * coin (on today's ladder every bet is a multiple of 100,000). No rounding
 * enters this side, so a coin the engine got wrong cannot be rounded away.
 */
function difference(
  out: SlotSpinOutcome,
  maths: GameMaths = MATHS,
  plain: (stops: readonly number[]) => IndependentScore = PLAIN,
): string | null {
  const stops = out.reelStops;
  const at = `stops [${stops.join(',')}] at bet level ${String(out.betLevel)} (total bet ${String(out.totalBet)})`;
  const sim = scoreStops(maths, stops, out.totalBet);
  const ind = plain(stops);
  const mine = serviceLineWins(out.events);
  if (typeof mine === 'string') return `${at}: the service's events are malformed: ${mine}`;

  // In total: the service, (B) the engine via the simulator, (A) the simulator alone.
  const indTotal = (ind.total * out.totalBet) / 100;
  if (out.totalWin !== sim.totalWin || out.totalWin !== indTotal) {
    return (
      `${at}: totalWin differs — service ${String(out.totalWin)}, ` +
      `scoreStops ${String(sim.totalWin)}, independentScorer ${String(indTotal)}`
    );
  }
  // Line by line, all fifty, the zeros included.
  for (let l = 0; l < mine.length; l++) {
    const indLine = (ind.lines[l] * out.totalBet) / 100;
    if (mine[l] !== sim.lineWins[l] || mine[l] !== indLine) {
      return (
        `${at}: line ${String(l + 1)} differs — service ${String(mine[l])}, ` +
        `scoreStops ${String(sim.lineWins[l])}, independentScorer ${String(indLine)}`
      );
    }
  }
  // Every field of every event (symbol, count, mult, cells, win), against the engine's.
  if (!isDeepStrictEqual(out.events, sim.events)) {
    return (
      `${at}: the events differ although every win agrees —\n` +
      `  service    ${JSON.stringify(out.events)}\n  scoreStops ${JSON.stringify(sim.events)}`
    );
  }
  return null;
}

/** The service's `spin()` with the stops forced (§8.7). Throws on anything but a forced 200. */
function forcedSpin(stops: readonly number[], betLevel: number): SlotSpinOutcome {
  const response = spin({ schemaVersion: SCHEMA_VERSION, betLevel, forcedOffsets: [...stops] });
  if (response.status !== 200) {
    throw new Error(
      `the service refused forced stops [${stops.join(',')}] at level ${String(betLevel)}: ` +
        `${String(response.status)} ${JSON.stringify(response.body)}`,
    );
  }
  const out = response.body as SlotSpinOutcome;
  // A forced answer says so and carries no seed (spin.ts: a seed that did not
  // produce these stops would be a record that lies), and echoes the stops.
  assert.equal(out.forced, true, 'a forced spin must say forced: true');
  assert.equal(out.seed, null, 'a forced spin carries no seed');
  assert.deepEqual(out.reelStops, [...stops], 'the service answered different stops from the ones forced');
  assert.equal(out.betLevel, betLevel);
  assert.equal(out.totalBet, DEFINITION.betLevels[betLevel]);
  return out;
}

/** The 100,000 random stops: the production roller over a fixed seed, so every n is each reel's own (§8.2). */
function randomStops(count: number): number[][] {
  const rng = new SeededRng(STOPS_SEED);
  return Array.from({ length: count }, () => rollOffsets(STRIPS, rng));
}

// ===========================================================================
// 0. The preconditions: the gate is open, and both sides read the same maths.
// ===========================================================================

test('the forced-offsets gate is open in this process (so no comparison can quietly be a 400)', () => {
  assert.equal(DEBUG_ENABLED, true, 'SLOT_DEBUG=1 was not seen when dist/config.js loaded');
  const out = forcedSpin([0, 0, 0, 0, 0], DEFINITION.defaultLevel);
  assert.equal(out.forced, true);
});

test("the simulator's reading of the six files is the service's projection of them", () => {
  // If this fails, a difference below is a difference in READING the files,
  // not in scoring them — say which before chasing the evaluator.
  assert.deepEqual(MATHS.strips, STRIPS, 'strips');
  assert.equal(MATHS.rows, ROWS, 'rows');
  assert.deepEqual(MATHS.paylines, DEFINITION.paylines, 'paylines');
  assert.deepEqual(MATHS.paytable, DEFINITION.paytable, 'paytable');
  assert.equal(MATHS.wild, WILD, 'the wild');
  assert.deepEqual(MATHS.betLevels, DEFINITION.betLevels, 'bet levels');
  assert.equal(MATHS.defaultLevel, DEFINITION.defaultLevel, 'default level');
});

// ===========================================================================
// 1. 100,000 random FIXED stops, forced through the service's own spin().
// ===========================================================================

test(`${SPINS.toLocaleString('en-US')} random stops from seed ${STOPS_SEED}, forced: the service and the simulator agree on every line and every total`, () => {
  const all = randomStops(SPINS);
  let winning = 0;
  let lineWins = 0;
  let coins = 0;
  const started = performance.now();
  for (let i = 0; i < all.length; i++) {
    // Bet levels cycle through the whole ladder, so `mult × totalBet` is checked at every stake.
    const out = forcedSpin(all[i], i % LEVELS);
    const diff = difference(out);
    if (diff !== null) assert.fail(`spin ${String(i)}: ${diff}`);
    if (out.totalWin > 0) winning++;
    lineWins += out.events.length;
    coins += out.totalWin;
  }
  console.log(
    `  ${all.length.toLocaleString('en-US')} forced spins in ${(performance.now() - started).toFixed(0)} ms · ` +
      `${winning.toLocaleString('en-US')} winning · ${lineWins.toLocaleString('en-US')} line wins · ` +
      `${coins.toLocaleString('en-US')} coins won · 0 differences`,
  );
  // A comparison that only ever saw losing spins would prove nothing. The
  // simulator's report puts the hit frequency at 33.4854 % (exactly 2,055 /
  // 6,137, step 86); this asks for less, only that the run reached the paying
  // branches at all (MIN_WINNING says why SPINS / 4).
  assert.ok(winning > MIN_WINNING, `only ${String(winning)} of ${String(SPINS)} spins won`);
});

// ===========================================================================
// 2. Hand-picked edge cases, each pinned to the property it was picked for.
// ===========================================================================
//
// Every case is run at EVERY bet level. Its `check` asserts the property it was
// chosen for, so a case that stops being what its name says fails here instead
// of quietly testing something easier. The grids are worked out from
// `reelStrips.json` in each comment (stop s shows strip[s], strip[s+1],
// strip[s+2], rows 0–2, wrapping).

interface EdgeCase {
  readonly name: string;
  readonly stops: readonly number[];
  readonly check: (out: SlotSpinOutcome) => void;
}

function eventOn(out: SlotSpinOutcome, line: number): LineWinEvent {
  const e = out.events.find((x) => x.line === line);
  assert.ok(e !== undefined, `no win on line ${String(line)}: ${JSON.stringify(out.events)}`);
  return e;
}

const EDGE_CASES: readonly EdgeCase[] = [
  {
    // Step 86's strips (17 / 19 / 19 / 11 / 11). Top row (row 0 = strip[stop]):
    // reel 1 strip[16] = PIC1, reel 2 strip[9] = PIC1, reel 3 strip[9] = PIC1,
    // reel 4 strip[1] = PIC1, reel 5 strip[3] = PIC1 — each reel's only PIC1,
    // five real PIC1s, no wild. Line 2 is the top row, [0,0,0,0,0]. Reel 1
    // wraps (strip[16], strip[0], strip[1]). The whole grid, rows 0–2:
    //   PIC1 PIC1 PIC1 PIC1 PIC1 /  PIC2 PIC2 10 PIC4 A  /  A A 9 Q Q
    // (the spin pays 8× in all, line 2 alone: reel 3 shows PIC1, 10, 9 and no
    // wild, so a PIC2 or A line stops at a run of 2, and line 2 is the only
    // line reading row 0 on reels 1 to 3).
    name: 'a five of a kind with no wild: PIC1 across the top row, line 2',
    stops: [16, 9, 9, 1, 3],
    check: (out) => {
      const e = eventOn(out, 2);
      assert.equal(e.symbol, 'PIC1');
      assert.equal(e.count, 5);
      assert.equal(e.mult, MATHS.paytable.PIC1['5']);
      for (const [reel, row] of e.cells) assert.equal(cellSymbol(out.reelStops, reel, row), 'PIC1');
    },
  },
  {
    // Step 86's strips. Middle row (row 1 = strip[stop + 1]): reel 1 stop 15 →
    // PIC1 (strip[16], reel 1's only PIC1); reels 2–5 each show a WILD in the
    // middle: reel 2 stop 3 (WILD at 4), reel 3 stop 3 (WILD at 4), reel 4
    // stop 5 (WILD at 6), reel 5 stop 5 (WILD at 6). Line 1 is the middle row.
    // The whole grid, rows 0–2 (reel 1 wraps: strip[15], strip[16], strip[0]):
    //   9 Q K K Q  /  PIC1 WILD WILD WILD WILD  /  PIC2 10 PIC2 PIC2 PIC3
    // (the spin pays 11.6× in all: line 1 PIC1 × 5 = 8, lines 13 and 35
    // PIC2 × 4 = 1.5 each, line 12 9 × 4 = 0.5, line 15 PIC2 × 3 = 0.1).
    name: 'wilds on reels 2–5 complete a five of a kind: PIC1 WILD WILD WILD WILD on line 1',
    stops: [15, 3, 3, 5, 5],
    check: (out) => {
      const e = eventOn(out, 1);
      assert.equal(e.symbol, 'PIC1');
      assert.equal(e.count, 5);
      const [first, ...rest] = e.cells;
      assert.equal(cellSymbol(out.reelStops, first[0], first[1]), 'PIC1');
      for (const [reel, row] of rest) assert.equal(cellSymbol(out.reelStops, reel, row), WILD);
    },
  },
  {
    // Step 86's strips. Reel 1 stop 0 shows PIC2, A, PIC2; reel 2 stop 0 shows
    // PIC4, Q, PIC4 — none of reel 1's symbols and no wild. Reel 1 has no wild,
    // so reel 1 alone names each line's symbol, and no line can reach a run of 2.
    // (The same stops as at step 83; the symbols under them changed.)
    name: 'no win: reel 2 shows none of reel 1’s symbols and no wild',
    stops: [0, 0, 0, 0, 0],
    check: (out) => {
      assert.equal(out.totalWin, 0);
      assert.deepEqual(out.events, []);
    },
  },
  {
    // The largest win there is: 53.3× the total bet, on 1 of the 742,577
    // combinations (tools/sim/reports/synth-run-rtp.md). Step 86's strips,
    // rows 0–2:
    //   reel 1 stop  8: PIC4 Q    PIC4     reel 4 stop  0: WILD PIC1 PIC4
    //   reel 2 stop  2: PIC4 Q    WILD     reel 5 stop  9: PIC4 K    WILD  (wraps)
    //   reel 3 stop 13: 9    WILD PIC4
    // A PIC4 line (reel 1's row 0 or 2) continues on reel 2's rows 0 and 2,
    // reel 3's rows 1 and 2, reel 4's rows 0 and 2, reel 5's rows 0 and 2; a Q
    // line (row 1) only through Q or a WILD. Eighteen lines pay:
    //   13 lines PIC4 × 5 (3, 8, 9, 18, 20, 25, 26, 27, 29, 40, 48, 49, 50)  13 × 4   = 52
    //   lines 11 and 47, Q × 4 (Q WILD WILD WILD, then K or PIC4)            2 × 0.5  =  1
    //   lines 1 and 33 (Q × 3) and 38 (PIC4 × 3)                             3 × 0.1  =  0.3
    // = 53.3. It mixes decimal pays (0.1, 0.5) with whole ones (4) on one spin.
    // Asserted as 5,330 hundredths × the bet ÷ 100, an exact whole number of
    // coins at every level (`53.3 * totalBet` is not, in a float).
    name: 'many lines at once: the largest win, 53.3× the total bet',
    stops: [8, 2, 13, 0, 9],
    check: (out) => {
      assert.equal(out.totalWin, (5330 * out.totalBet) / 100);
      assert.equal(out.events.length, 18, `${String(out.events.length)} lines won, not 18`);
    },
  },
  {
    // The LAST stop on every reel, n − 1 of each reel's OWN length (step 86:
    // 17, 19, 19, 11, 11, so no one shared stop wraps every reel): each window
    // reads strip[n−1], strip[0], strip[1]. Rows 0–2:
    //   PIC1 K Q 9 K  /  PIC2 PIC4 PIC3 WILD WILD  /  A Q K PIC1 PIC2
    // (it pays 0×: reel 1 shows PIC1, PIC2, A, reel 2 shows K, PIC4, Q and no
    // wild, so no line reaches a run of 2. The case is about the reading, not
    // the pay; the comparison with the simulator still covers every line.)
    // The check first asserts each stop IS its reel's last, so if a strip's
    // length changes this case fails instead of quietly not wrapping.
    name: 'wraparound: the last stop on every reel reads strip[n−1], strip[0], strip[1]',
    stops: [16, 18, 18, 10, 10],
    check: (out) => {
      for (let reel = 0; reel < STRIPS.length; reel++) {
        const strip = STRIPS[reel];
        assert.equal(out.reelStops[reel], strip.length - 1, `reel ${String(reel + 1)}'s stop is not its last`);
        assert.equal(cellSymbol(out.reelStops, reel, 0), strip[strip.length - 1]);
        assert.equal(cellSymbol(out.reelStops, reel, 1), strip[0]);
        assert.equal(cellSymbol(out.reelStops, reel, 2), strip[1]);
      }
    },
  },
];

for (const edge of EDGE_CASES) {
  test(`edge case — ${edge.name}`, () => {
    let last: SlotSpinOutcome | null = null;
    for (let level = 0; level < LEVELS; level++) {
      const out = forcedSpin(edge.stops, level);
      edge.check(out);
      const diff = difference(out);
      if (diff !== null) assert.fail(diff);
      last = out;
    }
    if (last !== null) {
      console.log(
        `  [${edge.stops.join(',')}] · ${String(last.events.length)} line wins · ` +
          `${String(last.totalWin / last.totalBet)}× the total bet · agrees at all ${String(LEVELS)} bet levels`,
      );
    }
  });
}

// ===========================================================================
// 3. The production path: 100,000 spins ROLLED by spin() itself, no forcing.
// ===========================================================================
//
// Sections 1 and 2 go through the forced branch. A player's spin goes through
// the other one: a seed, a fresh SeededRng, `rollOffsets`. Both call the same
// `evaluateSpin`, but "both call the same function" is what a test is for. The
// seed source is the golden's shape (four sfc32 words as 32 hex characters),
// from a different seed.

test(`${SPINS.toLocaleString('en-US')} spins rolled by spin() itself: the simulator scores the stops it rolled the same way`, () => {
  const master = new SeededRng(ROLLED_SEED);
  const drawSeed = (): string => {
    let hex = '';
    for (let w = 0; w < 4; w++) hex += master.nextInt(0x1_0000_0000).toString(16).padStart(8, '0');
    return hex;
  };
  let winning = 0;
  for (let i = 0; i < SPINS; i++) {
    const response = spin({ schemaVersion: SCHEMA_VERSION, betLevel: i % LEVELS }, drawSeed);
    assert.equal(response.status, 200);
    const out = response.body as SlotSpinOutcome;
    assert.equal(out.forced, false);
    const diff = difference(out);
    if (diff !== null) assert.fail(`rolled spin ${String(i)} (seed ${String(out.seed)}): ${diff}`);
    if (out.totalWin > 0) winning++;
  }
  console.log(
    `  ${SPINS.toLocaleString('en-US')} rolled spins · ${winning.toLocaleString('en-US')} winning · 0 differences`,
  );
  assert.ok(winning > MIN_WINNING, `only ${String(winning)} of ${String(SPINS)} spins won`);
});

// ===========================================================================
// 4. The check can fail: a changed pay is caught, on exactly the spins it touches.
// ===========================================================================
//
// A parity test that cannot fail proves nothing. Here the SIMULATOR's side is
// handed an in-memory copy with one pay changed (9 × 3 from 0.1 to 0.2 since
// step 86: the mathematician's own can-fail change, `pnpm sim --change
// 9:3:0.2`; it was 1 to 2 at step 83 and 2 to 3 on the step-09 pays), and the
// same comparison must flag every spin that pays a 9 × 3 and no other. It is
// also a DECIMAL change (10 → 20 hundredths), so it shows the hundredths
// comparison in `difference()` sees a decimal pay move. Nothing on disk changes.

test('the comparison can fail: 9 × 3 changed in memory is flagged on exactly the spins that pay it', () => {
  const changed = withPay(MATHS, '9', 3, 0.2);
  const changedPlain = independentScorerInHundredths(changed);
  const all = randomStops(10_000);
  let flagged = 0;
  for (let i = 0; i < all.length; i++) {
    const out = forcedSpin(all[i], i % LEVELS);
    const paysNineByThree = out.events.some((e) => e.symbol === '9' && e.count === 3);
    const diff = difference(out, changed, changedPlain);
    assert.equal(
      diff !== null,
      paysNineByThree,
      `spin ${String(i)} [${all[i].join(',')}]: ${paysNineByThree ? 'pays 9 × 3 but was not flagged' : `was flagged without a 9 × 3: ${String(diff)}`}`,
    );
    if (diff !== null) flagged++;
  }
  console.log(`  9 × 3 changed: ${flagged.toLocaleString('en-US')} of ${all.length.toLocaleString('en-US')} spins flagged, each one paying 9 × 3`);
  assert.ok(flagged > 0, 'no spin paid 9 × 3, so this run showed nothing');
});
