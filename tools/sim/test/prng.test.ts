// tools/sim/test/prng.test.ts — the simulator's generator is the published one, and a seed
// reproduces a run exactly. Run: node --experimental-strip-types --test tools/sim/test/*.test.ts

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { parseSeed, SplitMix64, Xoshiro128StarStar } from '../prng.ts';

/** Seed 20261213's first five stops on 30-symbol reels, pinned from this implementation. */
const PINNED_FIRST_SPIN = [1, 24, 11, 29, 8];

test('xoshiro128** from state [1, 2, 3, 4] gives the reference outputs, worked by hand', () => {
  // output = rotl(s1 × 5, 7) × 9, then the state update (s2 ^= s0; s3 ^= s1; s1 ^= s2; s0 ^= s3;
  // s2 ^= s1_old << 9; s3 = rotl(s3, 11)).
  //   1st: s1 = 2 → 10 → rotl 7 = 1,280 → × 9 = 11,520.   state becomes [7, 0, 1026, 12288]
  //   2nd: s1 = 0 → 0.                                     state becomes [12295, 1029, 1029, 25165824]
  //   3rd: s1 = 1,029 → 5,145 → rotl 7 = 658,560 → × 9 = 5,927,040.
  const g = new Xoshiro128StarStar([1, 2, 3, 4]);
  assert.deepEqual([g.next32(), g.next32(), g.next32()], [11520, 0, 5927040]);
});

test('SplitMix64 from seed 0 gives its published first two outputs', () => {
  const s = new SplitMix64(0n);
  assert.equal(s.next(), 0xe220a8397b1dcdafn);
  assert.equal(s.next(), 0x6e789e6aa1b965f4n);
});

test('the same seed reproduces the same stops; a different seed does not', () => {
  const draw = (seed: bigint): number[] => {
    const g = Xoshiro128StarStar.fromSeed(seed);
    return Array.from({ length: 10_000 }, () => g.nextInt(30));
  };
  assert.deepEqual(draw(20261213n), draw(20261213n));
  assert.notDeepEqual(draw(20261213n), draw(20261214n));
});

test("the report's seed keeps producing the same first spin (a regression pin, not a proof)", () => {
  // Pinned from this implementation on 2026-12-13. If it changes, every number in
  // tools/sim/reports/synth-run-rtp.md stops being reproducible from its seed.
  const g = Xoshiro128StarStar.fromSeed(20261213n);
  const first = [0, 1, 2, 3, 4].map(() => g.nextInt(30));
  assert.deepEqual(first, PINNED_FIRST_SPIN);
});

test('nextInt stays in range and is close to uniform (chi-square, 30 cells, 300,000 draws)', () => {
  const g = Xoshiro128StarStar.fromSeed(1n);
  const cells = new Array<number>(30).fill(0);
  const draws = 300_000;
  for (let i = 0; i < draws; i++) {
    const x = g.nextInt(30);
    assert.ok(Number.isInteger(x) && x >= 0 && x < 30);
    cells[x]++;
  }
  const expected = draws / 30;
  const chi2 = cells.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
  // 29 degrees of freedom: P(chi2 > 58.3) is about 0.001. A fixed seed makes this deterministic.
  assert.ok(chi2 < 58.3, `chi-square ${chi2.toFixed(1)} is too large for a uniform reel`);
});

test('a seed that is not a whole number is refused, not coerced', () => {
  assert.equal(parseSeed('20261213'), 20261213n);
  assert.equal(parseSeed('0x1f'), 31n);
  assert.throws(() => parseSeed('-1'));
  assert.throws(() => parseSeed('1.5'));
  assert.throws(() => parseSeed('seed'));
  assert.throws(() => parseSeed((1n << 64n).toString()));
  assert.throws(() => new Xoshiro128StarStar([0, 0, 0, 0]));
});
