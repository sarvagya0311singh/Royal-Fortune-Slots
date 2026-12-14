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
  assert.deepEqual(
    STRIPS.map((s) => s.length),
    [30, 60, 60, 40, 40],
  );
});

// STEP 83: the game's pays as tuned at step 83 (exact RTP 100,901 / 108,000 =
// 93.426852 %, tools/sim/reports/synth-run-rtp.md), typed out by hand so that a
// change to paytable.json is a visible failure here, never a silent one.
const TUNED_PAYTABLE = deepFreeze({
  PIC1: { '3': 5, '4': 12, '5': 50 },
  PIC2: { '3': 2, '4': 5, '5': 20 },
  PIC3: { '3': 2, '4': 5, '5': 20 },
  PIC4: { '3': 2, '4': 5, '5': 20 },
  A: { '3': 1, '4': 3, '5': 7 },
  K: { '3': 1, '4': 3, '5': 7 },
  Q: { '3': 1, '4': 3, '5': 7 },
  '10': { '3': 1, '4': 3, '5': 7 },
  '9': { '3': 1, '4': 3, '5': 7 },
});

test('the game`s paytable is the one step 83 tuned', () => {
  // UNTIL STEP 83 this compared the file with `_fixtures.ts`'s PAYTABLE, which
  // the unit tests in evaluateSpin.test.ts use. Step 83 changed the game's pays
  // and deliberately NOT the fixture: the fixture is §8.5's ORIGINAL table
  // (8/20/50, 5/12/30, 2/5/15), kept so that tuning the game is not reported as
  // a broken engine (the fixture's own docstring). So the real file is now
  // compared with the tuned table typed out above, and the fixture is shown to
  // be a different, fixed table on purpose.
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
  // Not 30 × 60 × 60 × 40 × 40 evaluations: each reel is independent, so all
  // 230 windows (30 + 60 + 60 + 40 + 40 since step 83; 150 when every strip
  // was 30 long) is the whole space of what `window` can be asked for.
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
// from, and the ones step 13's acceptance test uses. STEP 83 re-traced the grid
// by hand off the TUNED strips (reelStrips.json), before the engine was run:
//
//   reel 1, offset 5 → positions 5,6,7   = A     PIC2  10
//   reel 2, offset 4 → positions 4,5,6   = Q     10    PIC3
//   reel 3, offset 7 → positions 7,8,9   = PIC4  A     PIC1
//   reel 4, offset 6 → positions 6,7,8   = WILD  10    PIC4
//   reel 5, offset 2 → positions 2,3,4   = A     10    PIC1
//
//   on screen:   row 0   A      Q      PIC4  WILD  A
//                row 1   PIC2   10     A     10    10
//                row 2   10     PIC3   PIC1  PIC4  PIC1
//
// Until step 83 (Appendix B's strips) the same stops showed
//   PIC2 A PIC3 · 9 PIC1 10 · 10 PIC3 9 · K PIC3 10 · K PIC1 PIC3 (reel by reel),
// which is the grid mock-game.png still shows.

const CANONICAL = [5, 4, 7, 6, 2] as const;

const HAND_TRACED_GRID = [
  ['A', 'PIC2', '10'], // reel 1, top → bottom
  ['Q', '10', 'PIC3'], // reel 2
  ['PIC4', 'A', 'PIC1'], // reel 3
  ['WILD', '10', 'PIC4'], // reel 4
  ['A', '10', 'PIC1'], // reel 5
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
  // Hand check of the three straight lines, which are the easy ones to read
  // off the picture above (the tuned strips, step 83):
  //   line 1 (middle)  PIC2 10    A     10    10    → S = PIC2, reel 2 10   ✗ → run 1
  //   line 2 (top)     A    Q     PIC4  WILD  A     → S = A,    reel 2 Q    ✗ → run 1
  //   line 3 (bottom)  10   PIC3  PIC1  PIC4  PIC1  → S = 10,   reel 2 PIC3 ✗ → run 1
  // Every line starts on one of reel 1's {A, PIC2, 10}. Reel 2 shows
  // {Q, 10, PIC3} and no wild, so only a line starting on 10 (reel 1's bottom
  // row) that takes reel 2's middle row reaches a run of 2. Reel 3 shows
  // {PIC4, A, PIC1}: no 10 and no wild, so NO line reaches a run of 3.
  // (Until step 83 reels 1 and 2 shared no symbol at all, so no line reached
  // even 2; the reason changed, the result did not.)
  const reel1 = new Set(HAND_TRACED_GRID[0]);
  const reel2 = new Set(HAND_TRACED_GRID[1]);
  const reel3 = new Set(HAND_TRACED_GRID[2]);
  assert.deepEqual(
    [...reel2].filter((s) => reel1.has(s)),
    ['10'],
  );
  assert.ok(!reel2.has(WILD));
  assert.ok(!reel3.has('10') && !reel3.has(WILD));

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
// The fifty-payline case immediately below asserts the real answer, 11,000,000,
// and asserts that these three lines are exactly 5,000,000 of it — so the two
// numbers can never again be read as rivals.
//
// STEP 83: a NEW spin on the tuned strips. The old one, [25,23,26,19,18] (K K K
// K K on the top row, 1,700,000 over the straights and 4,700,000 over fifty at
// 100,000), read Appendix B's strips, which step 83 replaced. These stops are
// the mathematician's (docs/handoffs/2026-12-14-mathematician-SR-2.md),
// re-traced by the lead with its own script before the engine was run.
test('a real WINNING spin over THE THREE STRAIGHT LINES ONLY — hand-worked from the strips', () => {
  // Chosen by reading the strips, not by searching with the engine.
  //   reel 1 offset 12 → positions 12,13,14 = PIC1   A     PIC2
  //   reel 2 offset 21 → positions 21,22,23 = PIC1   Q     PIC3
  //   reel 3 offset  2 → positions  2, 3, 4 = PIC1   WILD  9
  //   reel 4 offset 10 → positions 10,11,12 = PIC1   K     PIC2
  //   reel 5 offset  4 → positions  4, 5, 6 = PIC1   Q     PIC2
  //
  //   row 0 (line 2):  PIC1 × 5  → run 5 · paytable[PIC1][5] = 50
  //                    50 × 100,000 = 5,000,000
  //   row 1 (line 1):  A Q WILD K Q → S = A, reel 2 Q ✗ → run 1
  //   row 2 (line 3):  PIC2 PIC3 9 PIC2 PIC2 → S = PIC2, reel 2 PIC3 ✗ → run 1
  //
  //   the three straight lines therefore pay 5,000,000 (line 2 alone)
  const stops = [12, 21, 2, 10, 4];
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
    ['PIC1', 'A', 'PIC2'],
    ['PIC1', 'Q', 'PIC3'],
    ['PIC1', 'WILD', '9'],
    ['PIC1', 'K', 'PIC2'],
    ['PIC1', 'Q', 'PIC2'],
  ]);
  assert.equal(out.totalWin, 5_000_000);
  assert.equal(out.events.length, 1);

  // the one winning straight: line 2 (top)
  assert.deepEqual(out.events[0], {
    type: 'lineWin',
    line: 2,
    symbol: 'PIC1',
    count: 5,
    mult: 50,
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ],
    win: 5_000_000,
  });
});

/**
 * THE SAME SPIN ON THE REAL MACHINE — all fifty paylines, 11,000,000.
 *
 * Added by the maintenance pass after step 14, which found the straight-row
 * subtotal being quoted as what a spin pays. It is not; the machine has fifty
 * paylines. Step 83 moved this test to a new spin on the tuned strips (the
 * old one, [25,23,26,19,18], paid 4,700,000 over fifty lines and 1,700,000 over
 * the straights, at 100,000).
 *
 * The grid, at stops [12,21,2,10,4]:
 *
 *     row 0   PIC1  PIC1   PIC1   PIC1  PIC1
 *     row 1   A     Q      WILD   K     Q
 *     row 2   PIC2  PIC3   9      PIC2  PIC2
 *
 * Reel 2 shows PIC1, Q, PIC3 and no wild, so only a line that starts on reel
 * 1's PIC1 (row 0) and stays on reel 2's row 0 can pass reel 2: lines 2, 8,
 * 18, 38, 40 and 49. Lines 18 and 40 go to reel 3's row 2 (9) and stop at 2.
 * The four winning lines at bet 100,000, each `mult x totalBet` (§8.5):
 *
 *     line  2  [0,0,0,0,0]  PIC1 PIC1 PIC1 PIC1 PIC1   run 5  mult 50  5,000,000
 *     line  8  [0,0,1,2,2]  PIC1 PIC1 WILD PIC2 ✗     run 3  mult  5    500,000
 *     line 38  [0,0,1,1,2]  PIC1 PIC1 WILD K    ✗     run 3  mult  5    500,000
 *     line 49  [0,0,1,0,0]  PIC1 PIC1 WILD PIC1 PIC1   run 5  mult 50  5,000,000
 *                                                         TOTAL 110 × 11,000,000
 *
 * **Line 49 is the one that makes the point,** as it did on the old spin:
 * `PIC1 PIC1 WILD PIC1 PIC1` is a wild-assisted five-of-a-kind on a line that
 * is not a straight row, the kind of win a three-payline fixture cannot
 * structurally contain.
 *
 * The last assertion is the important one: it re-derives 5,000,000 from THIS
 * result by keeping only lines 1-3, so the relationship between the two numbers
 * is asserted in code rather than explained in a comment. If either ever moves,
 * this fails.
 */
test('the SAME spin over all fifty real paylines pays 11,000,000', () => {
  const out = evaluateSpin({
    strips: STRIPS,
    stops: [12, 21, 2, 10, 4],
    rows: GRID.rows,
    paylines: PAYLINES,
    paytable: REAL_PAYTABLE,
    totalBet: BET,
    wild: WILD,
  });

  assert.equal(out.totalWin, 11_000_000);
  assert.equal(out.events.length, 4);

  // line, symbol, count, mult, win — in PAYLINE ORDER (§12.2), line 1 first.
  assert.deepEqual(
    out.events.map((e) => [e.line, e.symbol, e.count, e.mult, e.win]),
    [
      [2, 'PIC1', 5, 50, 5_000_000],
      [8, 'PIC1', 3, 5, 500_000],
      [38, 'PIC1', 3, 5, 500_000],
      [49, 'PIC1', 5, 50, 5_000_000],
    ],
  );

  // Line 49 by hand: [0,0,1,0,0] reads PIC1 PIC1 WILD PIC1 PIC1 — a wild
  // standing in for the third PIC1, on a line no straight-row fixture covers.
  const l49 = out.events.find((e) => e.line === 49);
  assert.ok(l49 !== undefined);
  assert.deepEqual(PAYLINES[48], [0, 0, 1, 0, 0]);
  assert.deepEqual(
    PAYLINES[48].map((row, reel) => out.grid[reel][row]),
    ['PIC1', 'PIC1', 'WILD', 'PIC1', 'PIC1'],
  );

  // AND WHERE 5,000,000 COMES FROM: it is this same result restricted to lines
  // 1, 2 and 3 — the three straight rows the test above passes as its fixture.
  const straightsOnly = out.events
    .filter((e) => e.line <= 3)
    .reduce((n, e) => n + e.win, 0);
  assert.equal(straightsOnly, 5_000_000);
});

test('the same spin over all FIFTY real paylines sums to its lines', () => {
  const out = evaluateSpin({
    strips: STRIPS,
    stops: [12, 21, 2, 10, 4],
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
    assert.equal(e.win, e.mult * BET);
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
  assert.equal(maxMult, 50);
  assert.equal(maxBet, 10_000_000); // step 82; was 2,000,000. 50 × 50 × 10,000,000 = 25,000,000,000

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
  // below still holds on the tuned strips, with different symbols.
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
  assert.deepEqual(framed, ['PIC2', '10', 'A']); // step 83; was ['A', 'PIC1', 'PIC3']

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
