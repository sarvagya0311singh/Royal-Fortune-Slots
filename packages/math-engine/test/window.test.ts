// window() — ARCHITECTURE §8.2.
//
// Every expected value here was read off a strip written out in the test, by
// counting positions. Nothing was produced by running the function.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { window } from '../src/index.ts';
import { deepFreeze } from './_fixtures.ts';

// A six-symbol strip, so the positions are countable at a glance.
//        0     1     2     3     4     5
const SIX = deepFreeze(['A', 'K', 'Q', '10', '9', 'PIC1']);

test('offset 0 returns the first `rows` symbols, top first', () => {
  // strip[0]=A (TOP), strip[1]=K, strip[2]=Q.
  assert.deepEqual(window(SIX, 0, 3), ['A', 'K', 'Q']);
});

test('offset 2 starts at strip[2] — row 0 is the TOP visible symbol', () => {
  // §8.2: row0 = strip[offset % n]. Not centred on the offset, not the bottom.
  assert.deepEqual(window(SIX, 2, 3), ['Q', '10', '9']);
});

test('an offset near the end WRAPS around the start', () => {
  // offset 4 → strip[4]=9, strip[5]=PIC1, strip[(6)%6=0]=A.
  assert.deepEqual(window(SIX, 4, 3), ['9', 'PIC1', 'A']);
});

test('the last offset wraps twice', () => {
  // offset 5 → strip[5]=PIC1, strip[0]=A, strip[1]=K.
  assert.deepEqual(window(SIX, 5, 3), ['PIC1', 'A', 'K']);
});

test('TWO STRIPS OF DIFFERENT LENGTHS IN ONE SET — `% n` is per reel (§8.1)', () => {
  // The rule this proves: n is THIS strip's own length. A shared constant
  // would read the wrong symbol off the shorter reel and would not complain.
  //
  //   short (n=4):  W  X  Y  Z
  //   long  (n=7):  a  b  c  d  e  f  g
  //
  // The SAME offset, 3, on both:
  //   short → strip[3]=Z, strip[(4)%4=0]=W, strip[(5)%4=1]=X
  //   long  → strip[3]=d, strip[4]=e,       strip[5]=f
  const short = deepFreeze(['W', 'X', 'Y', 'Z']);
  const long = deepFreeze(['a', 'b', 'c', 'd', 'e', 'f', 'g']);

  assert.deepEqual(window(short, 3, 3), ['Z', 'W', 'X']);
  assert.deepEqual(window(long, 3, 3), ['d', 'e', 'f']);

  // And the decisive part: offset 6 is LEGAL on the long strip and ILLEGAL on
  // the short one. A shared `n` could not express that difference.
  assert.deepEqual(window(long, 6, 3), ['g', 'a', 'b']);
  assert.throws(() => window(short, 6, 3), /stops are 0\.\.3/);
});

test('`rows` other than 3 works — the grid height is config.json`s, not a constant', () => {
  assert.deepEqual(window(SIX, 0, 1), ['A']);
  assert.deepEqual(window(SIX, 4, 4), ['9', 'PIC1', 'A', 'K']);
});

test('an out-of-range offset FAILS LOUDLY, naming this strip`s range', () => {
  assert.throws(() => window(SIX, 6, 3), /reel stop 6 is not a position on this strip/);
  assert.throws(() => window(SIX, 6, 3), /holds 6 symbols, so its stops are 0\.\.5/);
  assert.throws(() => window(SIX, -1, 3), /reel stop -1/);
  assert.throws(() => window(SIX, 1.5, 3), /reel stop 1\.5/);
  // The message must carry the REASON, not only the range — §8.2's sentence.
  assert.throws(() => window(SIX, 9, 3), /only meaningful next to its own reel/);
});

test('an empty strip and a bad row count fail loudly too', () => {
  assert.throws(() => window(deepFreeze([]), 0, 3), /empty strip/);
  assert.throws(() => window(SIX, 0, 0), /asked for 0 rows/);
  assert.throws(() => window(SIX, 0, 2.5), /asked for 2\.5 rows/);
});

test('PURITY — the strip is not mutated and the result is a fresh array', () => {
  const frozen = deepFreeze(['A', 'K', 'Q', '10']);
  const before = [...frozen];
  const out = window(frozen, 1, 3);
  assert.deepEqual([...frozen], before);
  assert.notEqual(out, frozen);
});

test('DETERMINISM — same strip, same offset, same answer', () => {
  assert.deepEqual(window(SIX, 3, 3), window(SIX, 3, 3));
});
