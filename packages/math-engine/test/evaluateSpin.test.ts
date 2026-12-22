// evaluateSpin() — ARCHITECTURE §8.3.
//
// EVERY expected number below was worked out by hand from the drawn grid and
// §8.5's table, and the working is written above the assertion. Nothing here
// was produced by running the function and pasting the answer back, because a
// test written that way proves only that the code agrees with itself.
//
//   §8.5   PIC1            3 → 8   4 → 20   5 → 50
//          PIC2 PIC3 PIC4  3 → 5   4 → 12   5 → 30
//          A K Q 10 9      3 → 2   4 → 5    5 → 15
//
//   BET = 100,000 throughout (a real level from betLevels.json, and the one
//   §12.2's own worked example implies: mult 8 × bet = 800,000).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSpin } from '../src/index.ts';
import { BET, deepFreeze, drawn, LINE_1, PAYTABLE, STRAIGHTS, WILD } from './_fixtures.ts';

/** Score a drawn grid. Straight lines 1/2/3 unless a test says otherwise. */
function score(
  rowsOfSymbols: readonly (readonly string[])[],
  paylines = STRAIGHTS,
  totalBet = BET,
) {
  const d = drawn(rowsOfSymbols);
  return {
    ...evaluateSpin({
      strips: deepFreeze(d.strips),
      stops: deepFreeze(d.stops),
      rows: d.rows,
      paylines: deepFreeze(paylines),
      paytable: PAYTABLE,
      totalBet,
      wild: WILD,
    }),
    drawnGrid: d.grid,
  };
}

/** One payline only — line 1, the middle row. Keeps a case to one reading. */
const ONLY_LINE_1 = deepFreeze([LINE_1]);

// ===========================================================================
// NO WIN
// ===========================================================================

test('nothing matching pays nothing, and emits no events', () => {
  //        reel:  0      1     2      3     4
  const out = score([
    ['PIC1', 'A', 'PIC2', 'K', 'PIC3'], // row 0: PIC1 then A — run 1
    ['9', 'Q', '10', 'A', 'K'], // row 1: 9 then Q    — run 1
    ['Q', '10', 'K', '9', 'A'], // row 2: Q then 10   — run 1
  ]);
  assert.equal(out.totalWin, 0);
  assert.deepEqual(out.events, []);
});

test('a run of exactly TWO pays nothing — there is no paytable row below 3', () => {
  // Line 1 reads  A  A  K  Q  10.
  //   S = A. reel 1 = A ✓ (run 2). reel 2 = K ✗ → run stops at 2.
  //   2 < 3, so no lookup happens at all.
  const out = score([
    ['PIC1', 'Q', 'PIC2', 'K', 'PIC3'],
    ['A', 'A', 'K', 'Q', '10'],
    ['Q', '10', '9', '9', 'A'],
  ]);
  assert.equal(out.totalWin, 0);
  assert.deepEqual(out.events, []);
});

test('A RUN THAT DOES NOT BEGIN ON REEL 1 PAYS NOTHING (§8.3)', () => {
  // Line 1 reads  K  A  A  A  A  — four As, and they are worth nothing.
  //   S = grid[reel 0][row 1] = K.
  //   reel 1 = A, which is neither K nor WILD → the LEADING run is 1.
  // There is no scan for the best window along the line. This is the single
  // most misread sentence in §8.3, so it gets its own test.
  const out = score([
    ['PIC1', 'Q', 'PIC2', '10', 'PIC3'],
    ['K', 'A', 'A', 'A', 'A'],
    ['Q', '10', '9', '9', 'PIC4'],
  ]);
  assert.equal(out.totalWin, 0);
  assert.deepEqual(out.events, []);
});

// ===========================================================================
// PLAIN WINS — hand-worked
// ===========================================================================

test('THREE of a kind, PIC1, on line 2 — 8 × 100,000 = 800,000', () => {
  // row 0 (line 2):  PIC1 PIC1 PIC1 A K
  //   S = PIC1 · reel 1 PIC1 ✓ (2) · reel 2 PIC1 ✓ (3) · reel 3 A ✗ → run 3
  //   paytable[PIC1][3] = 8        →  8 × 100,000 = 800,000
  // row 1 (line 1):  9 K A Q 10   → S = 9, reel 1 K ✗ → run 1, nothing
  // row 2 (line 3):  Q 10 9 K A   → S = Q, reel 1 10 ✗ → run 1, nothing
  const out = score([
    ['PIC1', 'PIC1', 'PIC1', 'A', 'K'],
    ['9', 'K', 'A', 'Q', '10'],
    ['Q', '10', '9', 'K', 'A'],
  ]);
  assert.equal(out.totalWin, 800_000);
  assert.equal(out.events.length, 1);
  assert.deepEqual(out.events[0], {
    type: 'lineWin',
    line: 2, // the TOP row is line 2 (§8.4) — and 1-based, so `paylines[1]` → 2
    symbol: 'PIC1',
    count: 3,
    mult: 8,
    cells: [
      [0, 0],
      [1, 0],
      [2, 0],
    ],
    win: 800_000,
  });
});

test('FOUR of a kind, PIC2, on line 1 — 12 × 100,000 = 1,200,000', () => {
  // row 1 (line 1):  PIC2 PIC2 PIC2 PIC2 A
  //   run 4 · paytable[PIC2][4] = 12  →  12 × 100,000 = 1,200,000
  const out = score([
    ['PIC1', 'Q', 'K', '10', '9'],
    ['PIC2', 'PIC2', 'PIC2', 'PIC2', 'A'],
    ['Q', '10', '9', 'K', 'PIC3'],
  ]);
  assert.equal(out.totalWin, 1_200_000);
  assert.equal(out.events[0].count, 4);
  assert.equal(out.events[0].mult, 12);
  assert.deepEqual(out.events[0].cells, [
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
  ]);
});

test('FIVE of a kind, a royal, on line 1 — 15 × 100,000 = 1,500,000', () => {
  // row 1 (line 1):  9 9 9 9 9
  //   run 5 · paytable[9][5] = 15  →  15 × 100,000 = 1,500,000
  const out = score([
    ['PIC1', 'A', 'K', 'Q', '10'],
    ['9', '9', '9', '9', '9'],
    ['Q', 'K', '10', 'A', 'PIC2'],
  ]);
  assert.equal(out.totalWin, 1_500_000);
  assert.equal(out.events[0].symbol, '9');
  assert.equal(out.events[0].count, 5);
  assert.equal(out.events[0].mult, 15);
});

test('THREE of a kind, a royal — 2 × 100,000 = 200,000 (the smallest win)', () => {
  const out = score([
    ['PIC1', 'Q', 'K', '10', '9'],
    ['A', 'A', 'A', 'K', 'Q'],
    ['Q', '10', '9', 'PIC2', 'PIC3'],
  ]);
  assert.equal(out.totalWin, 200_000);
  assert.equal(out.events[0].mult, 2);
});

test('SEVERAL lines sum to totalWin, and events come in PAYLINE ORDER', () => {
  // row 0 (line 2):  PIC1 PIC1 PIC1 PIC1 A → run 4 · [PIC1][4] = 20 → 2,000,000
  // row 1 (line 1):  9    9    9    K    Q → run 3 · [9][3]    =  2 →   200,000
  // row 2 (line 3):  Q    K    10   A    PIC2 → run 1          →         0
  //                                             totalWin = 2,200,000
  const out = score([
    ['PIC1', 'PIC1', 'PIC1', 'PIC1', 'A'],
    ['9', '9', '9', 'K', 'Q'],
    ['Q', 'K', '10', 'A', 'PIC2'],
  ]);
  assert.equal(out.totalWin, 2_200_000);
  assert.equal(out.events.length, 2);
  // STRAIGHTS is [line 1, line 2, line 3], so the MIDDLE row's event is first —
  // payline order, not grid order and not win size.
  assert.deepEqual(
    out.events.map((e) => e.line),
    [1, 2],
  );
  assert.equal(out.events[0].win + out.events[1].win, out.totalWin);
});

// ===========================================================================
// EVERY WILD-SUBSTITUTION CASE — §13 row 10's named acceptance test
// ===========================================================================
//
// One payline (line 1, the middle row) so each case has exactly one reading.
// Rows 0 and 2 are filler that cannot win and — importantly — carries no wild
// on reel 1, because the precondition looks at the whole reel-1 column.

/** Put `line` on the middle row; fill the rest with symbols that cannot win. */
function middleRow(line: readonly string[]) {
  return [
    ['PIC3', 'Q', 'K', '10', '9'],
    line,
    ['Q', '10', '9', 'K', 'PIC4'],
  ];
}

test('WILD: S W S → run 3', () => {
  // PIC1 WILD PIC1 K Q
  //   reel 1 WILD ✓ (2) · reel 2 PIC1 ✓ (3) · reel 3 K ✗ → run 3
  //   [PIC1][3] = 8 → 800,000
  const out = score(middleRow(['PIC1', WILD, 'PIC1', 'K', 'Q']), ONLY_LINE_1);
  assert.equal(out.events.length, 1);
  assert.equal(out.events[0].symbol, 'PIC1');
  assert.equal(out.events[0].count, 3);
  assert.equal(out.totalWin, 800_000);
});

test('WILD: S W W → run 3', () => {
  // PIC1 WILD WILD K Q → reel 3 K ✗ → run 3 → 8 → 800,000
  const out = score(middleRow(['PIC1', WILD, WILD, 'K', 'Q']), ONLY_LINE_1);
  assert.equal(out.events[0].count, 3);
  assert.equal(out.totalWin, 800_000);
});

test('WILD: S S W S → run 4', () => {
  // PIC1 PIC1 WILD PIC1 K → reel 4 K ✗ → run 4 · [PIC1][4] = 20 → 2,000,000
  const out = score(middleRow(['PIC1', 'PIC1', WILD, 'PIC1', 'K']), ONLY_LINE_1);
  assert.equal(out.events[0].count, 4);
  assert.equal(out.events[0].mult, 20);
  assert.equal(out.totalWin, 2_000_000);
});

test('WILD: S W W W W → run 5, the most a wild-assisted line can reach', () => {
  // PIC1 WILD WILD WILD WILD → run 5 · [PIC1][5] = 50 → 5,000,000
  // Five is the maximum because the grid is five reels wide; a wild cannot
  // extend a line past the board.
  const out = score(middleRow(['PIC1', WILD, WILD, WILD, WILD]), ONLY_LINE_1);
  assert.equal(out.events[0].count, 5);
  assert.equal(out.events[0].mult, 50);
  assert.equal(out.totalWin, 5_000_000);
  assert.deepEqual(out.events[0].cells, [
    [0, 1],
    [1, 1],
    [2, 1],
    [3, 1],
    [4, 1],
  ]);
});

test('WILD: S X W S → run 1 — the run stops at the mismatch, so the wild is never reached', () => {
  // PIC1 K WILD PIC1 Q
  //   reel 1 K is neither PIC1 nor WILD → break. run 1. Nothing.
  // The wild on reel 3 is behind a wall. It cannot reach back across a
  // mismatch, because the run is LEADING.
  const out = score(middleRow(['PIC1', 'K', WILD, 'PIC1', 'Q']), ONLY_LINE_1);
  assert.equal(out.totalWin, 0);
  assert.deepEqual(out.events, []);
});

test('WILD: S W X S → run 2, pays nothing', () => {
  // PIC1 WILD K PIC1 Q → reel 1 WILD ✓ (2) · reel 2 K ✗ → run 2 < 3.
  const out = score(middleRow(['PIC1', WILD, 'K', 'PIC1', 'Q']), ONLY_LINE_1);
  assert.equal(out.totalWin, 0);
  assert.deepEqual(out.events, []);
});

test('WILD substitutes for a ROYAL exactly as it does for a PIC', () => {
  // 9 WILD 9 WILD 9 → run 5 · [9][5] = 15 → 1,500,000.
  // The engine never learns which symbols are "high" — it compares strings.
  const out = score(middleRow(['9', WILD, '9', WILD, '9']), ONLY_LINE_1);
  assert.equal(out.events[0].symbol, '9');
  assert.equal(out.events[0].count, 5);
  assert.equal(out.totalWin, 1_500_000);
});

test('WILD NEVER PAYS ON ITS OWN — a wild-only tail is a run of S, not of WILD', () => {
  // PIC1 WILD WILD WILD WILD pays PIC1's 5-of-a-kind (50), never WILD's —
  // WILD has no paytable row at all, and the event names PIC1.
  const out = score(middleRow(['PIC1', WILD, WILD, WILD, WILD]), ONLY_LINE_1);
  assert.equal(out.events[0].symbol, 'PIC1');
  assert.notEqual(out.events[0].symbol, WILD);
});

// ===========================================================================
// A WILD ON REEL 1 — the violated precondition
// ===========================================================================

test('A WILD ON REEL 1 THROWS, naming §8.3 and the validator rule', () => {
  assert.throws(
    () => score(middleRow([WILD, 'PIC1', 'PIC1', 'PIC1', 'K']), ONLY_LINE_1),
    /'WILD' is on reel 1, at row 1/,
  );
  assert.throws(
    () => score(middleRow([WILD, 'PIC1', 'PIC1', 'PIC1', 'K']), ONLY_LINE_1),
    /NINE readings at once/,
  );
  assert.throws(
    () => score(middleRow([WILD, 'PIC1', 'PIC1', 'PIC1', 'K']), ONLY_LINE_1),
    /validator rule R6/,
  );
});

test('a wild ANYWHERE in reel 1`s column throws, even off the payline scored', () => {
  // Only line 1 is scored and the wild sits on row 0, which line 1 never
  // touches. It still throws: the three visible cells on reel 1 are a window
  // of reel 1's STRIP, so a wild in any of them means the strip had one, and
  // §8.3's guarantee is about the strip.
  const grid = [
    [WILD, 'Q', 'K', '10', '9'],
    ['PIC1', 'PIC1', 'PIC1', 'K', 'Q'],
    ['Q', '10', '9', 'K', 'PIC4'],
  ];
  assert.throws(() => score(grid, ONLY_LINE_1), /'WILD' is on reel 1, at row 0/);
});

test('THE ONE-READING GUARANTEE — `W W W A K` cannot be reached', () => {
  // This is the grid design brief rev 2 §6.2 argued about. If reel 1 could
  // hold a wild, this ONE line would pay a 4-of-a-kind of A and a 3-of-a-kind
  // of all eight other paying symbols at once.
  //
  // Worked out against the REAL paytable:
  //   A    run 4 → 5      PIC1 run 3 → 8     Q  run 3 → 2
  //   K    run 3 → 2      PIC2 run 3 → 5     10 run 3 → 2
  //                       PIC3 run 3 → 5     9  run 3 → 2
  //                       PIC4 run 3 → 5
  //   total = 36× the whole bet, FROM ONE LINE.
  //
  // The engine refuses instead of choosing a reading, because choosing one
  // would be answering a question ERRATA §6.2 deleted rather than answered.
  assert.throws(
    () => score(middleRow([WILD, WILD, WILD, 'A', 'K']), ONLY_LINE_1),
    /NINE readings at once/,
  );
});

test('with no wild on reel 1, a line has EXACTLY ONE candidate combination', () => {
  // The positive half of the same guarantee. Wilds all over reels 2–5; every
  // line still produces at most one event, and its symbol is always the symbol
  // the line starts with on reel 1.
  const out = score([
    ['PIC1', WILD, 'PIC1', WILD, 'PIC1'],
    ['9', WILD, WILD, '9', WILD],
    ['K', 'K', WILD, WILD, 'K'],
  ]);
  const perLine = new Map<number, number>();
  for (const e of out.events) perLine.set(e.line, (perLine.get(e.line) ?? 0) + 1);
  for (const [, n] of perLine) assert.equal(n, 1);

  // and each event names the reel-1 symbol of its own line
  const firstOnReel1 = { 1: '9', 2: 'PIC1', 3: 'K' } as Record<number, string>;
  for (const e of out.events) assert.equal(e.symbol, firstOnReel1[e.line]);

  // hand-worked: line 1  9 W W 9 W    → run 5 · [9][5]    = 15 → 1,500,000
  //              line 2  PIC1 W PIC1 W PIC1 → run 5 · [PIC1][5] = 50 → 5,000,000
  //              line 3  K K W W K    → run 5 · [K][5]    = 15 → 1,500,000
  //              total   80 × 100,000 = 8,000,000
  assert.equal(out.totalWin, 8_000_000);
});

// ===========================================================================
// SHAPE, EXACTNESS, PURITY
// ===========================================================================

test('SHAPE — the event matches §12.2 field for field, and cells are [reel, row]', () => {
  // Line 4 is [0,1,2,1,0]. Put a 3-run along it.
  //   reel 0 row 0 = PIC3 · reel 1 row 1 = PIC3 · reel 2 row 2 = PIC3 · reel 3 row 1 = A ✗
  //   run 3 · [PIC3][3] = 5 → 500,000
  const line4 = deepFreeze([[0, 1, 2, 1, 0]]);
  const out = score(
    [
      ['PIC3', 'Q', 'K', '10', '9'],
      ['10', 'PIC3', '9', 'A', 'K'],
      ['Q', '10', 'PIC3', 'K', 'PIC4'],
    ],
    line4,
  );
  assert.equal(out.events.length, 1);
  const e = out.events[0];
  assert.deepEqual(Object.keys(e).sort(), [
    'cells',
    'count',
    'line',
    'mult',
    'symbol',
    'type',
    'win',
  ]);
  assert.equal(e.type, 'lineWin');
  assert.equal(e.line, 1); // `paylines[0]` → line 1, whatever shape it is
  assert.equal(e.symbol, 'PIC3');
  assert.equal(e.count, 3);
  assert.equal(e.mult, 5);
  assert.equal(e.win, 500_000);
  // cells are the ACTUAL covered cells of that payline, [reel, row] — not
  // [x, y], and not the whole five.
  assert.deepEqual(e.cells, [
    [0, 0],
    [1, 1],
    [2, 2],
  ]);
  assert.equal(e.cells.length, e.count);
});

test('cells always trace the payline being scored', () => {
  const line = deepFreeze([[2, 2, 2, 2, 2]]);
  const out = score(
    [
      ['PIC1', 'Q', 'K', '10', '9'],
      ['9', '10', 'Q', 'K', 'A'],
      ['PIC4', 'PIC4', 'PIC4', 'PIC4', 'PIC4'],
    ],
    line,
  );
  assert.deepEqual(out.events[0].cells, [
    [0, 2],
    [1, 2],
    [2, 2],
    [3, 2],
    [4, 2],
  ]);
});

test('the returned grid is the grid that was scored, [reel][row]', () => {
  const rows = [
    ['PIC1', 'PIC1', 'PIC1', 'A', 'K'],
    ['9', 'K', 'A', 'Q', '10'],
    ['Q', '10', '9', 'K', 'A'],
  ];
  const out = score(rows);
  assert.deepEqual(out.grid, out.drawnGrid);
  assert.equal(out.grid[0][0], 'PIC1'); // reel 0, top
  assert.equal(out.grid[4][2], 'A'); // reel 4, bottom
});

test('INTEGER EXACTNESS at the largest real bet — no rounding anywhere', () => {
  // The top bet level is 10,000,000 (step 82, the owner's ladder of 2026-12-13;
  // it was 2,000,000). Five PIC1 pays 50 ×, on all three straight lines at once:
  // 50 × 10,000,000 = 500,000,000 per line, × 3 = 1,500,000,000.
  const out = score(
    [
      ['PIC1', 'PIC1', 'PIC1', 'PIC1', 'PIC1'],
      ['PIC1', 'PIC1', 'PIC1', 'PIC1', 'PIC1'],
      ['PIC1', 'PIC1', 'PIC1', 'PIC1', 'PIC1'],
    ],
    STRAIGHTS,
    10_000_000,
  );
  assert.equal(out.totalWin, 1_500_000_000);
  assert.ok(Number.isSafeInteger(out.totalWin));
  for (const e of out.events) assert.ok(Number.isSafeInteger(e.win));
});

test('STEP 85 · A DECIMAL PAY rounds to the NEAREST whole coin (Q36 b, Q39 b)', () => {
  // The owner's rule: a pay may be a fraction of the total bet, written as a
  // decimal, and the win is rounded to the nearest coin. Worked by hand, with
  // what JavaScript's own multiplication gives (measured) beside it:
  //   A × 3 → 0.1 × 100,000 = 10,000        (JS: 10,000 exactly)
  //   A × 4 → 2.3 × 100,000 = 230,000       (JS: 229,999.99999999997 — a floor
  //                                          or truncation would pay 229,999)
  //   A × 5 → 1.1 × 750,000 = 825,000       (JS: 825,000.0000000001)
  // These pays are a TEST paytable, not Synth Run's, and 2.3 > 1.1 is not a
  // legal row (P7): the engine does not judge a row, the validator does.
  const paytable = deepFreeze({ ...PAYTABLE, A: { '3': 0.1, '4': 2.3, '5': 1.1 } });
  const run = (rows: readonly (readonly string[])[], totalBet: number) => {
    const d = drawn(rows);
    return evaluateSpin({
      strips: deepFreeze(d.strips),
      stops: deepFreeze(d.stops),
      rows: d.rows,
      paylines: ONLY_LINE_1,
      paytable,
      totalBet,
      wild: WILD,
    });
  };
  const three = run([['PIC1', 'Q', 'PIC2', 'K', 'PIC3'], ['A', 'A', 'A', 'Q', '10'], ['Q', '10', '9', '9', 'K']], 100_000);
  assert.equal(three.totalWin, 10_000);
  assert.equal(three.events[0].mult, 0.1, 'the event still carries the multiplier as written');
  const four = run([['PIC1', 'Q', 'PIC2', 'K', 'PIC3'], ['A', 'A', 'A', 'A', '10'], ['Q', '10', '9', '9', 'K']], 100_000);
  assert.equal(2.3 * 100_000, 229_999.99999999997, 'the float error this test exists for');
  assert.equal(four.totalWin, 230_000);
  const five = run([['PIC1', 'Q', 'PIC2', 'K', 'PIC3'], ['A', 'A', 'A', 'A', 'A'], ['Q', '10', '9', '9', 'K']], 750_000);
  assert.equal(five.totalWin, 825_000);
  for (const out of [three, four, five]) assert.ok(Number.isSafeInteger(out.totalWin));
});

test('a bad total bet FAILS LOUDLY', () => {
  const g = [
    ['PIC1', 'Q', 'K', '10', '9'],
    ['9', '10', 'Q', 'K', 'A'],
    ['Q', 'K', '10', 'A', 'PIC2'],
  ];
  assert.throws(() => score(g, STRAIGHTS, 0), /total bet of 0 is not a stake/);
  assert.throws(() => score(g, STRAIGHTS, -5), /total bet of -5/);
  assert.throws(() => score(g, STRAIGHTS, 1.5), /total bet of 1\.5/);
  assert.throws(() => score(g, STRAIGHTS, 1.5), /whole coins/);
});

test('a stops/strips length mismatch FAILS LOUDLY', () => {
  assert.throws(
    () =>
      evaluateSpin({
        strips: [['A', 'K', 'Q']],
        stops: [0, 0],
        rows: 3,
        paylines: [[0]],
        paytable: PAYTABLE,
        totalBet: BET,
        wild: WILD,
      }),
    /2 reel stops were given for 1 strips/,
  );
});

test('PURITY — frozen inputs, and nothing is written back', () => {
  const rows = [
    ['PIC1', 'PIC1', 'PIC1', 'A', 'K'],
    ['9', 'K', 'A', 'Q', '10'],
    ['Q', '10', '9', 'K', 'A'],
  ];
  const d = drawn(rows);
  const strips = deepFreeze(d.strips);
  const stops = deepFreeze(d.stops);
  const paylines = deepFreeze(STRAIGHTS);
  const before = JSON.stringify({ strips, stops, paylines, paytable: PAYTABLE });

  // If anything mutated a frozen input, strict mode would throw here.
  const out = evaluateSpin({
    strips,
    stops,
    rows: 3,
    paylines,
    paytable: PAYTABLE,
    totalBet: BET,
    wild: WILD,
  });

  assert.equal(JSON.stringify({ strips, stops, paylines, paytable: PAYTABLE }), before);
  assert.equal(out.totalWin, 800_000);
  // the returned grid is not one of the inputs handed back
  assert.notEqual(out.grid, strips);
});

test('DETERMINISM — the same stops and the same data give the same result', () => {
  const rows = [
    ['PIC1', 'PIC1', 'PIC1', 'PIC1', 'A'],
    ['9', '9', '9', 'K', 'Q'],
    ['Q', 'K', '10', 'A', 'PIC2'],
  ];
  const a = score(rows);
  const b = score(rows);
  const c = score(rows);
  assert.deepEqual(JSON.stringify(a.events), JSON.stringify(b.events));
  assert.deepEqual(JSON.stringify(b.events), JSON.stringify(c.events));
  assert.equal(a.totalWin, c.totalWin);
});
// --- STEP 95 (Q49 a): the scatter -------------------------------------------

/** One grid, one line, with or without the engine told which symbol is the scatter. */
function withScatter(row1: readonly string[], scatter?: string) {
  const d = drawn([['A', 'K', 'Q', '10', '9'], row1, ['9', '10', 'Q', 'K', 'A']]);
  return evaluateSpin({
    strips: deepFreeze(d.strips), stops: deepFreeze(d.stops), rows: d.rows, paylines: ONLY_LINE_1,
    paytable: PAYTABLE, totalBet: BET, wild: WILD, ...(scatter === undefined ? {} : { scatter }),
  });
}

test('A LINE LED BY THE SCATTER pays nothing and emits NO event, with the wild or the scatter behind it', () => {
  for (const row of [['SCATTER', WILD, WILD, 'A', 'K'], ['SCATTER', 'SCATTER', 'SCATTER', 'SCATTER', 'SCATTER'], ['SCATTER', WILD, 'SCATTER', WILD, WILD]]) {
    const out = withScatter(row, 'SCATTER');
    assert.equal(out.totalWin, 0);
    assert.deepEqual(out.events, []);
  }
});

test('A RUN ENDS AT THE SCATTER, and the wild never carries it across', () => {
  const out = withScatter(['PIC1', WILD, 'PIC1', 'SCATTER', 'PIC1'], 'SCATTER');
  assert.equal(out.events.length, 1);
  assert.equal(out.events[0].count, 3);
  assert.equal(withScatter(['PIC1', 'SCATTER', 'PIC1', 'PIC1', 'PIC1'], 'SCATTER').totalWin, 0);
});

test('WITHOUT the scatter named, the throw stays: a symbol with no paytable row is a data defect', () => {
  assert.throws(() => withScatter(['SCATTER', WILD, WILD, 'A', 'K']), /has no paytable row/);
  assert.throws(() => withScatter(['TYPO', WILD, WILD, 'A', 'K'], 'SCATTER'), /has no paytable row/);
});
