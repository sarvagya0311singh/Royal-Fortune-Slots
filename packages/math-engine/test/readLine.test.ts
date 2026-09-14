// readLine() — ARCHITECTURE §8.4.
//
// Each expected value is traced off the drawn grid by hand: for reel i, take
// row payline[i].

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readLine } from '../src/index.ts';
import { deepFreeze, drawn, LINE_1, LINE_2, LINE_3 } from './_fixtures.ts';

//              reel:   0      1      2      3      4
const G = drawn([
  /* row 0 */ ['PIC1', 'PIC2', 'PIC3', 'PIC4', 'A'],
  /* row 1 */ ['K', 'Q', '10', '9', 'WILD'],
  /* row 2 */ ['A', 'A', 'K', 'K', 'Q'],
]).grid;

test('line 1 is the MIDDLE row (§8.4, ERRATA §6.1)', () => {
  assert.deepEqual(readLine(G, LINE_1), ['K', 'Q', '10', '9', 'WILD']);
});

test('line 2 is the top row, line 3 the bottom', () => {
  assert.deepEqual(readLine(G, LINE_2), ['PIC1', 'PIC2', 'PIC3', 'PIC4', 'A']);
  assert.deepEqual(readLine(G, LINE_3), ['A', 'A', 'K', 'K', 'Q']);
});

test('a zig-zag line picks one cell per reel, in payline order', () => {
  // [0,1,2,1,0] is Appendix A's line 4. Traced by hand:
  //   reel 0 row 0 = PIC1 · reel 1 row 1 = Q · reel 2 row 2 = K
  //   reel 3 row 1 = 9    · reel 4 row 0 = A
  assert.deepEqual(readLine(G, deepFreeze([0, 1, 2, 1, 0])), ['PIC1', 'Q', 'K', '9', 'A']);
});

test('a two-row jump is fine — 22 of the real 50 do it (§8.4`s removed check)', () => {
  // Line 18 is [0,0,2,0,0]. Nothing here may reject it.
  assert.deepEqual(readLine(G, deepFreeze([0, 0, 2, 0, 0])), ['PIC1', 'PIC2', 'K', 'PIC4', 'A']);
});

test('it returns SYMBOLS, not a score — no paytable is involved', () => {
  // The signature is the argument: readLine needs only the grid and the line.
  const out = readLine(G, LINE_1);
  assert.equal(out.length, 5);
  for (const s of out) assert.equal(typeof s, 'string');
});

test('a payline of the wrong length FAILS LOUDLY', () => {
  assert.throws(() => readLine(G, deepFreeze([1, 1, 1, 1])), /payline of 4 entries/);
  assert.throws(() => readLine(G, deepFreeze([1, 1, 1, 1])), /grid 5 reels wide/);
});

test('a row index off the grid FAILS LOUDLY, naming the reel', () => {
  assert.throws(() => readLine(G, deepFreeze([1, 1, 3, 1, 1])), /entry 3 on reel 2/);
  assert.throws(() => readLine(G, deepFreeze([1, 1, 3, 1, 1])), /row indices are 0\.\.2/);
  assert.throws(() => readLine(G, deepFreeze([-1, 1, 1, 1, 1])), /entry -1 on reel 0/);
});

test('PURITY — neither the grid nor the payline is mutated', () => {
  const grid = deepFreeze(G);
  const payline = deepFreeze([1, 1, 1, 1, 1]);
  const snapshot = JSON.stringify(grid);
  readLine(grid, payline);
  assert.equal(JSON.stringify(grid), snapshot);
  assert.equal(payline.length, 5);
});
