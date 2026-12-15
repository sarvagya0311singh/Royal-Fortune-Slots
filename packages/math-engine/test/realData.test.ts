// The engine against `games/synth-run/math/` — the real, validated data.
//
// WHICH SIDE OF THE LINE EACH READ SITS ON, stated plainly because it is the
// rule this package exists to keep:
//
//   THE ENGINE READS NOTHING. `src/index.ts` has one import — a TYPE from
//   `@rfs/contracts` — and every number it works on arrives as an argument.
//
//   A TEST MAY READ A FIXTURE. This file loads the game's JSON with
//   `readFileSync` and a path. A path is not a module specifier, so the tier
//   rule in `eslint.config.js` (which denies `**/games/**` to every .ts file in
//   the repository) never sees it — the same distinction step 06 drew when it
//   fetched a game's asset manifest over HTTP, and the same one step 09's
//   validator uses. The data comes IN as arguments here too; the test is
//   standing in for the slot service that will pass them at step 11.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateSpin, window } from '../src/index.ts';
import type { Payline, Paytable, SymbolId } from '../src/index.ts';
import { deepFreeze, PAYTABLE } from './_fixtures.ts';

const MATH = join(
  fileURLToPath(new URL('.', import.meta.url)),
  '..',
  '..',
  '..',
  'games',
  'synth-run',
  'math',
);
const read = (f: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(MATH, f), 'utf8')) as Record<string, unknown>;

const STRIPS = deepFreeze((read('reelStrips.json').base as SymbolId[][]));
const PAYLINES = deepFreeze((read('paylines.json').paylines as Payline[]));
const REAL_PAYTABLE = deepFreeze((read('paytable.json').paytable as unknown as Paytable));
const GRID = read('config.json').grid as { reels: number; rows: number };
const BET_LEVELS = read('betLevels.json').betLevels as number[];
const SYMBOLS = read('symbols.json').symbols as { id: string; substitutes: boolean }[];
const WILD = SYMBOLS.find((s) => s.substitutes)!.id;

const BET = BET_LEVELS[read('betLevels.json').defaultLevel as number];

test('the fixture is the data step 09 validated', () => {
  assert.equal(STRIPS.length, GRID.reels);
  assert.equal(PAYLINES.length, 50);
  assert.equal(WILD, 'WILD');
  // STEP 82 (the owner's ladder of 2026-12-13): defaultLevel 0 → the first rung,
  // 100,000. Was `20_000 // defaultLevel 2 → the third rung`. Every coin amount
  // below is the same spin at this bet, so each is five times its old figure;
  // no multiplier moved.
  assert.equal(BET, 100_000);
  // STEP 83 (SR-2, the owner's RTP tuning of 2026-12-14): the strips are no
  // longer all 30 long. Was `for (const s of STRIPS) assert.equal(s.length, 30)`.
  // §8.1 reads every strip `% n` with its OWN n, so lengths may differ.
  // STEP 86 (SR-3, 2026-12-15): 17, 19, 19, 11, 11 (step 83's were 30, 60, 60, 40, 40).
  assert.deepEqual(
    STRIPS.map((s) => s.length),
    [17, 19, 19, 11, 11],
  );
});

// STEP 86 (SR-3, 2026-12-15): the game's pays as retuned at step 86 — every
// three of a kind 0.1 × the total bet (the owner's Q38), a decimal pay since step
// 85 (Q36 b, Q39 b). Exact RTP 695,000 / 742,577 = 93.592988 %
// (tools/sim/reports/synth-run-rtp.md). Typed out by hand so that a change to
// paytable.json is a visible failure here, never a silent one.
// Step 83's table, which this replaced: PIC1 5/12/50, PIC2-PIC4 2/5/20, royals 1/3/7.
const TUNED_PAYTABLE = deepFreeze({
  PIC1: { '3': 0.1, '4': 3, '5': 8 },
  PIC2: { '3': 0.1, '4': 1.5, '5': 4 },
  PIC3: { '3': 0.1, '4': 1.5, '5': 4 },
  PIC4: { '3': 0.1, '4': 1.5, '5': 4 },
  A: { '3': 0.1, '4': 0.5, '5': 1 },
  K: { '3': 0.1, '4': 0.5, '5': 1 },
  Q: { '3': 0.1, '4': 0.5, '5': 1 },
  '10': { '3': 0.1, '4': 0.5, '5': 1 },
  '9': { '3': 0.1, '4': 0.5, '5': 1 },
});

test('the game`s paytable is the one step 86 retuned', () => {
  // UNTIL STEP 83 this compared the file with `_fixtures.ts`'s PAYTABLE, which
  // the unit tests in evaluateSpin.test.ts use. Step 83 changed the game's pays
  // and deliberately NOT the fixture: the fixture is §8.5's ORIGINAL table
  // (8/20/50, 5/12/30, 2/5/15), kept so that tuning the game is not reported as
  // a broken engine (the fixture's own docstring). So the real file is
  // compared with the tuned table typed out above (step 86's since 2026-12-15),
  // and the fixture is shown to be a different, fixed table on purpose.
  assert.deepEqual(REAL_PAYTABLE, TUNED_PAYTABLE);
  assert.notDeepEqual(REAL_PAYTABLE, PAYTABLE);
});

test('reel 1 carries no wild, so the engine`s precondition can never fire on real data', () => {
  assert.ok(!STRIPS[0].includes(WILD));
  for (let offset = 0; offset < STRIPS[0].length; offset++) {
    assert.ok(!window(STRIPS[0], offset, GRID.rows).includes(WILD));
  }
});

test('every window of every reel is legal — no stop can break window()', () => {
  // Not 17 × 19 × 19 × 11 × 11 evaluations: each reel is independent, so all
  // 77 windows (17 + 19 + 19 + 11 + 11 since step 86; 230 at step 83; 150 when
  // every strip was 30 long) is the whole space of what `window` can be asked for.
  for (let reel = 0; reel < STRIPS.length; reel++) {
    for (let offset = 0; offset < STRIPS[reel].length; offset++) {
      const w = window(STRIPS[reel], offset, GRID.rows);
      assert.equal(w.length, GRID.rows);
      for (const s of w) assert.ok(SYMBOLS.some((x) => x.id === s), `unknown symbol ${s}`);
    }
  }
});

// ---------------------------------------------------------------------------
// THE CANONICAL STOPS — [5, 4, 7, 6, 2]
// ---------------------------------------------------------------------------
//
// The offsets `tools/assetgen/mock.py` composed `docs/reference/mock-game.png`
// from, and the ones step 13's acceptance test uses. STEP 86 re-traced the grid
// off the RETUNED strips (reelStrips.json, SR-3): the mathematician by hand, and
// the lead with an independent Python scorer, before the engine was run:
//
//   reel 1, offset 5 → positions 5,6,7   = K     PIC3  K
//   reel 2, offset 4 → positions 4,5,6   = WILD  10    9
//   reel 3, offset 7 → positions 7,8,9   = PIC2  A     PIC1
//   reel 4, offset 6 → positions 6,7,8   = WILD  PIC2  A
//   reel 5, offset 2 → positions 2,3,4   = 9     PIC1  A
//
//   on screen:   row 0   K      WILD   PIC2  WILD  9
//                row 1   PIC3   10     A     PIC2  PIC1
//                row 2   K      9      PIC1  A     A
//
// Step 83's strips showed A PIC2 10 · Q 10 PIC3 · PIC4 A PIC1 · WILD 10 PIC4 ·
// A 10 PIC1 here, and until step 83 (Appendix B's strips) the same stops showed
//   PIC2 A PIC3 · 9 PIC1 10 · 10 PIC3 9 · K PIC3 10 · K PIC1 PIC3 (reel by reel),
// which is the grid mock-game.png still shows.

const CANONICAL = [5, 4, 7, 6, 2] as const;

const HAND_TRACED_GRID = [
  ['K', 'PIC3', 'K'], // reel 1, top → bottom
  ['WILD', '10', '9'], // reel 2
  ['PIC2', 'A', 'PIC1'], // reel 3
  ['WILD', 'PIC2', 'A'], // reel 4
  ['9', 'PIC1', 'A'], // reel 5
];

test('[5,4,7,6,2] puts exactly the symbols traced by hand on screen', () => {
  const out = evaluateSpin({
    strips: STRIPS,
    stops: CANONICAL,
    rows: GRID.rows,
    paylines: PAYLINES,
    paytable: REAL_PAYTABLE,
    totalBet: BET,
    wild: WILD,
  });
  assert.deepEqual(out.grid, HAND_TRACED_GRID);
});

test('[5,4,7,6,2] is a LOSING spin on all fifty real paylines', () => {
  // Hand check of the three straight lines (the retuned strips, step 86):
  //   line 1 (middle)  PIC3 10    A     PIC2  PIC1  → S = PIC3, reel 2 10   ✗ → run 1
  //   line 2 (top)     K    WILD  PIC2  WILD  9     → S = K,    reel 2 WILD ✓, reel 3 PIC2 ✗ → run 2
  //   line 3 (bottom)  K    9     PIC1  A     A     → S = K,    reel 2 9    ✗ → run 1
  // Every line starts on one of reel 1's {K, PIC3}. Reel 2's top row is a
  // WILD, so a line through it reaches a run of 2; reel 3 shows {PIC2, A,
  // PIC1}: neither K nor PIC3, and no wild, so NO line reaches a run of 3.
  // (At step 83 the reason was reels 1 and 2 sharing only a 10; the reason
  // changed, the result did not.)
  const reel1 = new Set(HAND_TRACED_GRID[0]);
  const reel2 = new Set(HAND_TRACED_GRID[1]);
  const reel3 = new Set(HAND_TRACED_GRID[2]);
  assert.ok(reel2.has(WILD));
  assert.deepEqual(
    [...reel3].filter((s) => reel1.has(s)),
    [],
  );
  assert.ok(!reel3.has(WILD));

  const out = evaluateSpin({
    strips: STRIPS,
    stops: CANONICAL,
    rows: GRID.rows,
    paylines: PAYLINES,
    paytable: REAL_PAYTABLE,
    totalBet: BET,
    wild: WILD,
  });
  assert.equal(out.totalWin, 0);
  assert.deepEqual(out.events, []);
});

// THE NAME CARRIES THE SCOPE, AND IT DID NOT USED TO.
//
// This test was called "a real WINNING spin, hand-worked from Appendix B" and
// it passes THREE paylines — the straight rows — not the machine's fifty. Its
// 1,700,000 was therefore a SUBTOTAL (340,000 at the old 20,000 default bet), and
// step 14 found that figure being quoted as what the spin pays. The assertion
// was never wrong; its framing was, and a
// test named for the real machine while asserting a fixture's subtotal keeps
// telling that to everyone who runs `pnpm test`.
//
// The fifty-payline case immediately below asserts the real answer, 5,330,000,
// and asserts that these three lines are exactly 410,000 of it — so the two
// numbers can never again be read as rivals.
//
// STEP 86 (SR-3): a NEW spin on the retuned strips, [8,2,13,0,9], the largest
// possible win of the game (53.3 × the total bet, in 1 of the 742,577 stop
// combinations; docs/handoffs/2026-12-15-mathematician-SR-3.md), re-traced by the
// lead with an independent Python scorer before the engine was run. It shows a
// DECIMAL pay (0.1) beside a whole one (4) on one spin. Step 83's spin,
// [12,21,2,10,4], paid 5,000,000 over the straights and 11,000,000 over fifty;
// before that, [25,23,26,19,18] paid 1,700,000 and 4,700,000 (all at 100,000).
test('a real WINNING spin over THE THREE STRAIGHT LINES ONLY — hand-worked from the strips', () => {
  //   reel 1 offset  8 → positions  8, 9,10 = PIC4  Q     PIC4
  //   reel 2 offset  2 → positions  2, 3, 4 = PIC4  Q     WILD
  //   reel 3 offset 13 → positions 13,14,15 = 9     WILD  PIC4
  //   reel 4 offset  0 → positions  0, 1, 2 = WILD  PIC1  PIC4
  //   reel 5 offset  9 → positions  9,10, 0 = PIC4  K     WILD   (wraps)
  //
  //   row 1 (line 1):  Q Q WILD PIC1 ✗ → run 3 · paytable[Q][3] = 0.1
  //                    0.1 × 100,000 = 10,000
  //   row 0 (line 2):  PIC4 PIC4 9 ✗   → run 2, pays nothing
  //   row 2 (line 3):  PIC4 WILD PIC4 PIC4 WILD → run 5 · paytable[PIC4][5] = 4
  //                    4 × 100,000 = 400,000
  //
  //   the three straight lines therefore pay 410,000 (lines 1 and 3)
  const stops = [8, 2, 13, 0, 9];
  const straights: readonly Payline[] = [
    [1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0],
    [2, 2, 2, 2, 2],
  ];
  const out = evaluateSpin({
    strips: STRIPS,
    stops,
    rows: GRID.rows,
    paylines: deepFreeze(straights),
    paytable: REAL_PAYTABLE,
    totalBet: BET,
    wild: WILD,
  });

  assert.deepEqual(out.grid, [
    ['PIC4', 'Q', 'PIC4'],
    ['PIC4', 'Q', 'WILD'],
    ['9', 'WILD', 'PIC4'],
    ['WILD', 'PIC1', 'PIC4'],
    ['PIC4', 'K', 'WILD'],
  ]);
  assert.equal(out.totalWin, 410_000);
  assert.equal(out.events.length, 2);

  assert.deepEqual(out.events[0], {
    type: 'lineWin',
    line: 1,
    symbol: 'Q',
    count: 3,
    mult: 0.1,
    cells: [
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    win: 10_000,
  });
  assert.deepEqual(out.events[1], {
    type: 'lineWin',
    line: 3,
    symbol: 'PIC4',
    count: 5,
    mult: 4,
    cells: [
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 2],
      [4, 2],
    ],
    win: 400_000,
  });
});

/**
 * THE SAME SPIN ON THE REAL MACHINE — all fifty paylines, 5,330,000.
 *
 * Added by the maintenance pass after step 14, which found the straight-row
 * subtotal being quoted as what a spin pays. It is not; the machine has fifty
 * paylines. Step 86 moved this test to [8,2,13,0,9] on the retuned strips
 * (step 83's [12,21,2,10,4] paid 11,000,000 over fifty lines; step 09's
 * [25,23,26,19,18] paid 4,700,000; all at 100,000).
 *
 * The grid, at stops [8,2,13,0,9]:
 *
 *     row 0   PIC4  PIC4   9      WILD   PIC4
 *     row 1   Q     Q      WILD   PIC1   K
 *     row 2   PIC4  WILD   PIC4   PIC4   WILD
 *
 * EIGHTEEN lines win (worked by hand by the mathematician, re-scored by the
 * lead's own Python): fourteen PIC4 five-of-a-kinds at 4 × (400,000 each), two
 * Q four-of-a-kinds at 0.5 × (lines 11 and 47, 50,000 each) and three runs of
 * three at 0.1 × (lines 1 and 33 of Q, line 38 of PIC4, 10,000 each) —
 * 14 × 4 + 2 × 0.5 + 3 × 0.1 = 53.3 × the total bet = 5,330,000.
 *
 * **Line 49 is the one that makes the point,** as it did on the older spins:
 * [0,0,1,0,0] reads `PIC4 PIC4 WILD WILD PIC4`, a wild-assisted five-of-a-kind
 * on a line that is not a straight row, the kind of win a three-payline fixture
 * cannot structurally contain.
 *
 * The last assertion is the important one: it re-derives 410,000 from THIS
 * result by keeping only lines 1-3, so the relationship between the two numbers
 * is asserted in code rather than explained in a comment. If either ever moves,
 * this fails.
 */
test('the SAME spin over all fifty real paylines pays 5,330,000', () => {
  const out = evaluateSpin({
    strips: STRIPS,
    stops: [8, 2, 13, 0, 9],
    rows: GRID.rows,
    paylines: PAYLINES,
    paytable: REAL_PAYTABLE,
    totalBet: BET,
    wild: WILD,
  });

  assert.equal(out.totalWin, 5_330_000);
  assert.equal(out.events.length, 18);

  // line, symbol, count, mult, win — in PAYLINE ORDER (§12.2), line 1 first.
  assert.deepEqual(
    out.events.map((e) => [e.line, e.symbol, e.count, e.mult, e.win]),
    [
      [1, 'Q', 3, 0.1, 10_000],
      [3, 'PIC4', 5, 4, 400_000],
      [8, 'PIC4', 5, 4, 400_000],
      [9, 'PIC4', 5, 4, 400_000],
      [11, 'Q', 4, 0.5, 50_000],
      [18, 'PIC4', 5, 4, 400_000],
      [20, 'PIC4', 5, 4, 400_000],
      [25, 'PIC4', 5, 4, 400_000],
      [26, 'PIC4', 5, 4, 400_000],
      [27, 'PIC4', 5, 4, 400_000],
      [29, 'PIC4', 5, 4, 400_000],
      [33, 'Q', 3, 0.1, 10_000],
      [38, 'PIC4', 3, 0.1, 10_000],
      [40, 'PIC4', 5, 4, 400_000],
      [47, 'Q', 4, 0.5, 50_000],
      [48, 'PIC4', 5, 4, 400_000],
      [49, 'PIC4', 5, 4, 400_000],
      [50, 'PIC4', 5, 4, 400_000],
    ],
  );

  // Line 49 by hand: [0,0,1,0,0] reads PIC4 PIC4 WILD WILD PIC4 — two wilds
  // standing in, on a line no straight-row fixture covers.
  const l49 = out.events.find((e) => e.line === 49);
  assert.ok(l49 !== undefined);
  assert.deepEqual(l49.cells, [[0, 0], [1, 0], [2, 1], [3, 0], [4, 0]]);
  assert.deepEqual(PAYLINES[48], [0, 0, 1, 0, 0]);
  assert.deepEqual(
    PAYLINES[48].map((row, reel) => out.grid[reel][row]),
    ['PIC4', 'PIC4', 'WILD', 'WILD', 'PIC4'],
  );

  // AND WHERE 410,000 COMES FROM: it is this same result restricted to lines
  // 1, 2 and 3 — the three straight rows the test above passes as its fixture.
  const straightsOnly = out.events
    .filter((e) => e.line <= 3)
    .reduce((n, e) => n + e.win, 0);
  assert.equal(straightsOnly, 410_000);
});

test('the same spin over all FIFTY real paylines sums to its lines', () => {
  const out = evaluateSpin({
    strips: STRIPS,
    stops: [8, 2, 13, 0, 9],
    rows: GRID.rows,
    paylines: PAYLINES,
    paytable: REAL_PAYTABLE,
    totalBet: BET,
    wild: WILD,
  });
  // totalWin is the winning lines added up — §8.3, and nothing else.
  assert.equal(
    out.totalWin,
    out.events.reduce((n, e) => n + e.win, 0),
  );
  for (const e of out.events) {
    // STEP 86: `Math.round`, the engine's own rule since step 85 (Q39 b), so a
    // decimal pay cannot fail this on a float at another bet. Was `e.mult * BET`.
    assert.equal(e.win, Math.round(e.mult * BET));
    assert.ok(Number.isSafeInteger(e.win));
    assert.equal(e.mult, (REAL_PAYTABLE[e.symbol] as Record<string, number>)[String(e.count)]);
    assert.equal(e.cells.length, e.count);
    assert.ok(e.line >= 1 && e.line <= 50);
    // every cell is the cell that line actually covers
    const payline = PAYLINES[e.line - 1];
    e.cells.forEach(([reel, row], i) => {
      assert.equal(reel, i);
      assert.equal(row, payline[i]);
    });
  }
});

test('no real stop combination can ever throw — 100,000 spins over the real data', () => {
  // Not an RTP measurement and not a simulation: no return is computed and
  // nothing is reported. It is a sweep asserting that the engine's preconditions
  // hold for real inputs, which is what step 24's golden hash will later need.
  // Deterministic: the stops are generated by an index walk, not by a random
  // number generator — this package contains no RNG.
  let spins = 0;
  let exact = true;
  for (let i = 0; i < 100_000; i++) {
    // STEP 83: each reel `%` its OWN length (was `% 30` for every reel, which
    // would only ever reach stops 0–29 of the 60- and 40-long strips).
    const stops = [1, 7, 13, 17, 23].map((k, r) => (i * k) % STRIPS[r].length);
    const out = evaluateSpin({
      strips: STRIPS,
      stops,
      rows: GRID.rows,
      paylines: PAYLINES,
      paytable: REAL_PAYTABLE,
      totalBet: BET,
      wild: WILD,
    });
    if (!Number.isSafeInteger(out.totalWin)) exact = false;
    spins++;
  }
  assert.equal(spins, 100_000);
  assert.ok(exact, 'every totalWin stayed an exact integer');
});

test('§9.3`s ceiling holds for the real data at the top bet level', () => {
  // The theoretical maximum: 50 lines all paying PIC1 five-of-a-kind.
  const maxMult = Math.max(
    ...Object.values(REAL_PAYTABLE).flatMap((r) => Object.values(r as Record<string, number>)),
  );
  const maxBet = BET_LEVELS[BET_LEVELS.length - 1];
  assert.equal(maxMult, 8); // step 86 (PIC1 × 5); was 50 until step 86
  assert.equal(maxBet, 10_000_000); // step 82; was 2,000,000. 50 × 8 × 10,000,000 = 4,000,000,000

  assert.ok(Number.isSafeInteger(50 * maxMult * maxBet));
});

test('FINDING — mock-game.png`s win frames sit on three DIFFERENT symbols', () => {
  // `tools/assetgen/mock.py` composes the mockup from these same stops with
  //     st[(o + row) % n]
  // which is §8.2 written in Python, and the picture it produced agrees with
  // this engine cell for cell — two independent implementations of the same
  // rule, in two languages, written months apart. That agreement is the
  // valuable half of this test.
  //
  // STEP 83: that cell-for-cell agreement was with Appendix B's strips, from
  // which the picture was drawn (framed cells A, PIC1, PIC3). The tuned strips
  // show a different grid at the same stops, so the PICTURE is now a record of
  // the old strips; re-running mock.py would draw the new one. The finding
  // below still holds on the tuned strips, with different symbols. STEP 86:
  // and again on the retuned strips (SR-3): PIC3, 10, A.
  //
  // What does NOT agree is the win OVERLAY. `mock.py`'s default
  // `win_cells=((0,1),(1,1),(2,1))` draws a win frame over the middle row of
  // reels 1–3, and on this grid those three cells are:
  const out = evaluateSpin({
    strips: STRIPS,
    stops: CANONICAL,
    rows: GRID.rows,
    paylines: PAYLINES,
    paytable: REAL_PAYTABLE,
    totalBet: BET,
    wild: WILD,
  });
  const framed = [out.grid[0][1], out.grid[1][1], out.grid[2][1]];
  assert.deepEqual(framed, ['PIC3', '10', 'A']); // step 86; ['PIC2', '10', 'A'] at step 83; ['A', 'PIC1', 'PIC3'] before

  // Three different symbols and no wild among them. Under §8.3 that is a run
  // of ONE and pays nothing — which is why the spin above is a loss on all
  // fifty lines. The mockup is an illustration and its `win_cells` is a
  // hardcoded default, not a claim about the maths; this test exists so the
  // discrepancy is recorded rather than rediscovered at step 19, when the
  // overlay becomes real. ARCHITECTURE §12.2's worked example names the same
  // three cells.
  assert.equal(new Set(framed).size, 3);
  assert.ok(!framed.includes(WILD));
  assert.equal(out.totalWin, 0);
});
