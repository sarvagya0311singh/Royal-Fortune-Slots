// The engine against `games/dragon-run/math/` — the real, validated data.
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
  'dragon-run',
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
  assert.equal(BET, 20_000); // defaultLevel 2 → the third rung
  for (const s of STRIPS) assert.equal(s.length, 30);
});

test('the hand-typed unit-test paytable still matches the game`s file', () => {
  // The unit tests type §8.5's table out rather than loading it, so that tuning
  // a number is not reported as a broken engine. This is the one place the two
  // are compared, so they cannot drift silently in the meantime.
  assert.deepEqual(REAL_PAYTABLE, PAYTABLE);
});

test('reel 1 carries no wild, so the engine`s precondition can never fire on real data', () => {
  assert.ok(!STRIPS[0].includes(WILD));
  for (let offset = 0; offset < STRIPS[0].length; offset++) {
    assert.ok(!window(STRIPS[0], offset, GRID.rows).includes(WILD));
  }
});

test('every one of the 30^5 windows is legal — no stop can break window()', () => {
  // Not 30^5 evaluations: each reel is independent, so all 150 windows is the
  // whole space of what `window` can be asked for.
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
// from, and the ones step 13's acceptance test uses. The grid below was traced
// by hand off Appendix B before the engine was run:
//
//   reel 1, offset 5 → positions 5,6,7   = PIC2  A     PIC3
//   reel 2, offset 4 → positions 4,5,6   = 9     PIC1  10
//   reel 3, offset 7 → positions 7,8,9   = 10    PIC3  9
//   reel 4, offset 6 → positions 6,7,8   = K     PIC3  10
//   reel 5, offset 2 → positions 2,3,4   = K     PIC1  PIC3
//
//   on screen:   row 0   PIC2   9      10    K     K
//                row 1   A      PIC1   PIC3  PIC3  PIC1
//                row 2   PIC3   10     9     10    PIC3

const CANONICAL = [5, 4, 7, 6, 2] as const;

const HAND_TRACED_GRID = [
  ['PIC2', 'A', 'PIC3'], // reel 1, top → bottom
  ['9', 'PIC1', '10'], // reel 2
  ['10', 'PIC3', '9'], // reel 3
  ['K', 'PIC3', '10'], // reel 4
  ['K', 'PIC1', 'PIC3'], // reel 5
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
  // off the picture above:
  //   line 1 (middle)  A    PIC1  PIC3  PIC3  PIC1  → S = A,    reel 2 PIC1 ✗ → run 1
  //   line 2 (top)     PIC2 9     10    K     K     → S = PIC2, reel 2 9    ✗ → run 1
  //   line 3 (bottom)  PIC3 10    9     10    PIC3  → S = PIC3, reel 2 10   ✗ → run 1
  // Every other line starts on one of those same five reel-1 symbols and meets
  // a mismatch on reel 2: reel 1 shows {PIC2, A, PIC3} and reel 2 shows
  // {9, PIC1, 10}, which are disjoint and contain no wild — so NO line can
  // reach even a run of 2.
  const reel1 = new Set(HAND_TRACED_GRID[0]);
  const reel2 = new Set(HAND_TRACED_GRID[1]);
  for (const s of reel2) assert.ok(!reel1.has(s), `${s} is on both reel 1 and reel 2`);
  assert.ok(!reel2.has(WILD));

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

test('a real WINNING spin, hand-worked from Appendix B', () => {
  // Chosen by reading the strips, not by searching with the engine.
  //   reel 1 offset 25 → positions 25,26,27 = K      10    PIC3
  //   reel 2 offset 23 → positions 23,24,25 = K      WILD  PIC2
  //   reel 3 offset 26 → positions 26,27,28 = K      WILD  PIC1
  //   reel 4 offset 19 → positions 19,20,21 = K      A     9
  //   reel 5 offset 18 → positions 18,19,20 = K      Q     PIC3
  //
  //   row 0 (line 2):  K K K K K  → run 5 · paytable[K][5] = 15
  //                    15 × 20,000 = 300,000
  //   row 1 (line 1):  10 WILD WILD A Q → S = 10, reel 2 WILD ✓ (2),
  //                    reel 3 WILD ✓ (3), reel 4 A ✗ → run 3 · [10][3] = 2
  //                    2 × 20,000 = 40,000
  //   row 2 (line 3):  PIC3 PIC2 PIC1 9 PIC3 → S = PIC3, reel 2 PIC2 ✗ → run 1
  //
  //   the three straight lines therefore pay 300,000 + 40,000 = 340,000
  const stops = [25, 23, 26, 19, 18];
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
    ['K', '10', 'PIC3'],
    ['K', 'WILD', 'PIC2'],
    ['K', 'WILD', 'PIC1'],
    ['K', 'A', '9'],
    ['K', 'Q', 'PIC3'],
  ]);
  assert.equal(out.totalWin, 340_000);
  assert.equal(out.events.length, 2);

  // payline order: line 1 (middle) first
  assert.deepEqual(out.events[0], {
    type: 'lineWin',
    line: 1,
    symbol: '10',
    count: 3,
    mult: 2,
    cells: [
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    win: 40_000,
  });
  assert.deepEqual(out.events[1], {
    type: 'lineWin',
    line: 2,
    symbol: 'K',
    count: 5,
    mult: 15,
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
      [3, 0],
      [4, 0],
    ],
    win: 300_000,
  });
});

test('the same spin over all FIFTY real paylines sums to its lines', () => {
  const out = evaluateSpin({
    strips: STRIPS,
    stops: [25, 23, 26, 19, 18],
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
    const stops = [i % 30, (i * 7) % 30, (i * 13) % 30, (i * 17) % 30, (i * 23) % 30];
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
  assert.equal(maxBet, 2_000_000);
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
  assert.deepEqual(framed, ['A', 'PIC1', 'PIC3']);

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
