// Shared test fixtures. NOT a test file — the `test` script's glob is
// `test/*.test.ts`, so this is imported, never run. It is typechecked, because
// `tsconfig.test.json` includes the whole `test` folder.

import type { Payline, Paytable, SymbolId } from '../src/index.ts';

/**
 * Turn a grid DRAWN AS A PERSON DRAWS IT — three rows of five, top row first —
 * into the arguments `evaluateSpin` takes.
 *
 * The point of this step is hand-worked expected values, and a hand-worked
 * value starts with a picture:
 *
 * ```ts
 * drawn([
 *   ['PIC1', 'PIC1', 'PIC1', 'A',  'K'],   // row 0, top
 *   ['9',    '9',    '9',    '9',  '9'],   // row 1, middle
 *   ['Q',    'Q',    'Q',    'Q',  'Q'],   // row 2, bottom
 * ])
 * ```
 *
 * `strips` are the grid's own COLUMNS and every stop is 0, because
 * `window(column, 0, 3)` is that column exactly. So no arithmetic happens
 * between the picture above and the grid the engine scores — and the tests
 * assert `outcome.grid` against the transposed picture anyway, so the
 * conversion is checked rather than trusted.
 *
 * It also means the per-reel `% n` runs on strips of length 3 rather than 30,
 * which is a second reel length exercised for free.
 */
export function drawn(rowsOfSymbols: readonly (readonly SymbolId[])[]): {
  strips: readonly (readonly SymbolId[])[];
  stops: readonly number[];
  rows: number;
  grid: readonly (readonly SymbolId[])[];
} {
  const rows = rowsOfSymbols.length;
  const reels = rowsOfSymbols[0].length;
  const grid: SymbolId[][] = [];
  for (let reel = 0; reel < reels; reel++) {
    const column: SymbolId[] = [];
    for (let row = 0; row < rows; row++) column.push(rowsOfSymbols[row][reel]);
    grid.push(column);
  }
  return { strips: grid, stops: new Array<number>(reels).fill(0), rows, grid };
}

/** Deep-freeze, so a test proves purity instead of asserting it. */
export function deepFreeze<T>(value: T): T {
  if (Array.isArray(value)) for (const v of value as unknown[]) deepFreeze(v);
  else if (typeof value === 'object' && value !== null)
    for (const v of Object.values(value)) deepFreeze(v);
  return Object.freeze(value);
}

/**
 * ARCHITECTURE §8.5's table, typed out by hand rather than read from
 * `paytable.json`.
 *
 * Deliberate: a unit test that loaded the game's file would fail the day the
 * owner tuned a number, which would be the test reporting a change rather than
 * a defect. The real file is exercised separately, in `realData.test.ts`, as a
 * fixture — and the two are compared there, which is how a drift between this
 * table and the game's is caught without coupling every test to it.
 *
 * STEP 83 (2026-12-14): the owner had Synth Run's pays tuned (RTP 639 % → 93.4 %),
 * and this table was deliberately NOT changed. It is now §8.5's ORIGINAL table
 * (steps 09–82), a fixed table for the unit tests, which is exactly the
 * decoupling described above. `realData.test.ts` compares the game's file with
 * the tuned table instead, and asserts that this one differs.
 */
export const PAYTABLE: Paytable = deepFreeze({
  PIC1: { '3': 8, '4': 20, '5': 50 },
  PIC2: { '3': 5, '4': 12, '5': 30 },
  PIC3: { '3': 5, '4': 12, '5': 30 },
  PIC4: { '3': 5, '4': 12, '5': 30 },
  A: { '3': 2, '4': 5, '5': 15 },
  K: { '3': 2, '4': 5, '5': 15 },
  Q: { '3': 2, '4': 5, '5': 15 },
  '10': { '3': 2, '4': 5, '5': 15 },
  '9': { '3': 2, '4': 5, '5': 15 },
});

export const WILD = 'WILD';

/** Lines 1, 2 and 3 — middle, top, bottom (§8.4). Enough for most cases. */
export const LINE_1: Payline = deepFreeze([1, 1, 1, 1, 1]);
export const LINE_2: Payline = deepFreeze([0, 0, 0, 0, 0]);
export const LINE_3: Payline = deepFreeze([2, 2, 2, 2, 2]);
export const STRAIGHTS: readonly Payline[] = deepFreeze([LINE_1, LINE_2, LINE_3]);

/** One bet level from `betLevels.json`, and the one §12.2's example implies. */
export const BET = 100_000;
