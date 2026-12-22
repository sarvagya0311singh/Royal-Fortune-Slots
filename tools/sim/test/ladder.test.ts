// tools/sim/test/ladder.test.ts — BL-1's session model (tools/sim/ladder.ts), on rounds and a toy
// distribution small enough to work out by hand, and the owner's real ladder read from the files.
// Every expected number is derived in the comment beside it, not copied from a run.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import type { Distribution } from '../exact.ts';
import { choose, drawRounds, exactBelow, exactFixedRuin, fixedBetRuin, offered, playSession, roundDistribution, rungWithin } from '../ladder.ts';
import type { Design, Ladder, Policy, SessionResult } from '../ladder.ts';
import { Xoshiro128StarStar } from '../prng.ts';

const read = (path: string): Record<string, unknown> => JSON.parse(readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8')) as Record<string, unknown>;
const file = read('games/synth-run/math/betLevels.json') as { betLevels: number[]; minPlayerLevels: number[] };
const levels = (read('services/platform/config/levels.json') as { levels: { level: number; xpToNext: number | null }[] }).levels;
const LADDER: Ladder = { bets: file.betLevels, gates: file.minPlayerLevels, xpToNext: [null, ...levels.map((l) => l.xpToNext)] };
const B = LADDER.bets;
const ALL = B.length - 1;

/** The offered bets in coins, or null when there is nothing to press. */
function show(design: Design, balance: number, top = ALL, last = 0): number[] | null {
  const o = offered(design, B, top, balance, last);
  return o < 0 ? null : B.slice(o >> 8, (o & 255) + 1);
}

const CAP1: Design = { kind: 'cap', k: 100 };
const WINDOW: Design = { kind: 'balanceWindow', centre: 200, side: 2 };
const TWO: Design = { kind: 'twoLine', raise: 100, hold: 50 };
const SAFE: readonly Design[] = [{ kind: 'levelOnly' }, WINDOW, CAP1, { kind: 'cap', k: 50 }, { kind: 'capWindow', k: 100, size: 5 }, TWO];

const blank = (h: number): SessionResult => ({ ruinedAt: 9, spins: 9, watchedAt: 9, betChanges: 9, level: 9, balance: new Float64Array(h), xp: new Float64Array(h) });
function session(design: Design, policy: Policy, balance: number, level: number, wins: number[], horizons = [wins.length]): SessionResult {
  const r = blank(horizons.length);
  playSession({ ladder: LADDER, design, policy, balance, level, horizons, watchLevel: 2 }, Uint16Array.from(wins), 0, r);
  return r;
}

test('a share is of the balance: the boundary itself is inside, one coin less is not', () => {
  assert.equal(B[rungWithin(B, 50_000_000, 100)], 500_000); // 1 % of 50,000,000 exactly
  assert.equal(B[rungWithin(B, 49_999_999, 100)], 300_000);
  assert.equal(B[rungWithin(B, 1, 100)], 100_000); // never below the lowest bet
});

test('what each design offers at level 10 with 50,000,000', () => {
  assert.deepEqual(show({ kind: 'levelOnly' }, 50_000_000), B);
  assert.deepEqual(show({ kind: 'levelWindow', size: 5 }, 50_000_000), [1_000_000, 2_000_000, 3_000_000, 5_000_000, 10_000_000]);
  // 1 part in 200 is 250,000, so the centre is 200,000, with two bets on each side where they exist.
  assert.deepEqual(show(WINDOW, 50_000_000), [100_000, 200_000, 300_000, 500_000]);
  assert.deepEqual(show(CAP1, 50_000_000), [100_000, 200_000, 300_000, 500_000]);
  assert.deepEqual(show({ kind: 'capWindow', k: 100, size: 5 }, 500_000_000), [750_000, 1_000_000, 2_000_000, 3_000_000, 5_000_000]);
});

test('the level still gates every design, and the balance never opens a locked bet', () => {
  for (const d of [...SAFE, { kind: 'levelWindow', size: 5 } as const]) assert.deepEqual(show(d, 1e12, 2), [100_000, 200_000, 300_000]);
});

test('two lines: a bet is raised at 1 %, kept down to 2 %, then lowered', () => {
  // 500,000 is 1 % of 50,000,000 and 2 % of 25,000,000.
  const top = (balance: number, last: number): number => show(TWO, balance, ALL, last)?.at(-1) ?? 0;
  assert.equal(top(49_000_000, 0), 300_000);
  assert.equal(top(49_000_000, 3), 500_000);
  assert.equal(top(25_000_000, 3), 500_000);
  assert.equal(top(24_999_999, 3), 300_000);
});

test('whoever can pay the lowest bet always has something to press, except under the level window', () => {
  for (const d of SAFE) {
    for (let balance = 100_000; balance < 2e9; balance = Math.ceil(balance * 1.037)) {
      for (let top = 2; top <= ALL; top++) {
        for (let last = 0; last <= top; last++) {
          const bets = show(d, balance, top, last);
          assert.ok(bets !== null && bets.length > 0, `${d.kind} strands ${String(balance)}`);
          assert.ok(bets.every((b) => b <= balance), `${d.kind} offers an unpayable bet at ${String(balance)}`);
        }
      }
    }
    assert.equal(show(d, 99_999), null);
  }
  // The window by level alone is the one that strands: level 10's lowest bet is 1,000,000.
  assert.equal(show({ kind: 'levelWindow', size: 5 }, 999_999), null);
});

test('the three players', () => {
  assert.equal(choose({ kind: 'highest' }, 2, 6), 6);
  assert.equal(choose({ kind: 'middle' }, 2, 6), 4);
  assert.equal(choose({ kind: 'middle' }, 0, 9), 4); // the lower middle of ten
  assert.equal(choose({ kind: 'wants', index: 5 }, 0, 3), 3);
  assert.equal(choose({ kind: 'wants', index: 5 }, 6, 9), 6);
  assert.equal(choose({ kind: 'wants', index: 5 }, 0, 9), 5);
});

test('a session worked by hand: stakes, wins, XP and the end', () => {
  // Level 10, 1,000,000 coins, always the highest bet he can pay: bets 1,000,000 and wins 0.3× → 300,000;
  // bets 300,000 and wins 2× → 600,000; bets 500,000, wins 0 → 100,000; bets 100,000, wins 0 → 0. Over
  // after 4 spins; staked 1,900,000; the bet changed at spins 2, 3 and 4.
  const r = session({ kind: 'levelOnly' }, { kind: 'highest' }, 1_000_000, 10, [30, 200, 0, 0, 5000], [2, 5]);
  assert.deepEqual([...r.balance], [600_000, 0]);
  assert.deepEqual([...r.xp], [1_300_000, 1_900_000]);
  assert.deepEqual([r.ruinedAt, r.spins, r.betChanges], [4, 4, 3]);
  // Under the 1 % cap the same luck at 100,000 a spin: +(0.3 + 2 + 0 + 0 + 50 − 5) × 100,000.
  const c = session(CAP1, { kind: 'highest' }, 1_000_000, 10, [30, 200, 0, 0, 5000]);
  assert.deepEqual([c.balance[0], c.xp[0], c.ruinedAt], [5_730_000, 500_000, -1]);
});

test('a session ruined by its very last spin is ruined, and its coins may remain', () => {
  const r = session({ kind: 'levelWindow', size: 5 }, { kind: 'highest' }, 5_000_000, 10, [10]);
  assert.deepEqual([r.ruinedAt, r.balance[0]], [1, 500_000]); // half a million left, the lowest bet is 1,000,000
});

test('XP raises the level, and the next bet opens on the next spin', () => {
  // Level 1 costs 2,000,000 XP: at 300,000 a spin, seven spins (2,100,000). The eighth is 500,000 (level 2).
  const r = session({ kind: 'levelOnly' }, { kind: 'highest' }, 50_000_000, 1, Array.from({ length: 8 }, () => 100));
  assert.deepEqual([r.watchedAt, r.level, r.xp[0], r.betChanges], [7, 2, 2_600_000, 1]);
});

test('a session asks the design only when its answer can change, and never plays another bet for it', () => {
  // The plain way: ask before every spin. It must give the same balance, spins and bet changes.
  const rng = Xoshiro128StarStar.fromSeed(99n);
  const N = 400;
  for (const design of [...SAFE, { kind: 'levelWindow', size: 5 } as const]) {
    for (const policy of [{ kind: 'highest' }, { kind: 'middle' }, { kind: 'wants', index: 5 }] as const) {
      for (let run = 0; run < 40; run++) {
        const wins = Array.from({ length: N }, () => (rng.nextInt(5) === 0 ? 10 * (1 + rng.nextInt(90)) : 0));
        const start = 5_000_000 * (1 + rng.nextInt(60));
        let balance = start;
        let bet = 0;
        let n = 0;
        let changes = 0;
        for (; n < N; n++) {
          const o = offered(design, B, ALL, balance, bet);
          if (o < 0) break;
          const next = choose(policy, o >> 8, o & 255);
          if (n > 0 && next !== bet) changes++;
          bet = next;
          balance += (B[bet] * wins[n]) / 100 - B[bet];
        }
        const r = session(design, policy, start, 10, wins);
        assert.deepEqual([r.balance[0], r.spins, r.betChanges], [balance, n, changes], `${design.kind}, ${policy.kind}`);
      }
    }
  }
});

// A TOY GAME of 10 combinations: 6 win nothing, 3 win 1×, 1 wins 2× and triggers. Two free games, and a
// trigger during them adds one more.
const TOY: Distribution = {
  denominator: 10n,
  hist: Float64Array.from({ length: 201 }, (_, x) => ({ 0: 6, 100: 3, 200: 1 })[x] ?? 0),
  histTrig: Float64Array.from({ length: 201 }, (_, x) => (x === 200 ? 1 : 0)),
  maxStops: [],
  ms: 0,
};
const RULE = { scatter: 'S', minScatters: 3, baseAward: 2, freeAward: 1 };

test('a round is its base spin and its whole feature, exactly', () => {
  const p = roundDistribution(TOY, RULE, 60);
  const sum = p.reduce((s, x) => s + x, 0);
  const mean = p.reduce((s, x, w) => s + x * w, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
  assert.ok(Math.abs(p[0] - 0.6) < 1e-15 && Math.abs(p[1] - 0.3) < 1e-15);
  assert.ok(Math.abs(p[2] - 0.1 * 0.36) < 1e-15); // the trigger's 2×, then two empty free games
  // One spin wins 0.5× on average; a feature is 2 / (1 − 0.1) games; so 0.5 + 0.1 × (20/9) × 0.5.
  assert.ok(Math.abs(mean - (0.5 + (0.1 * 20 * 0.5) / 9)) < 1e-9);
});

test('drawn rounds follow that distribution', () => {
  const n = 400_000;
  const p = roundDistribution(TOY, RULE, 60);
  const seen = new Float64Array(60);
  for (const x of drawRounds(TOY, RULE, n, Xoshiro128StarStar.fromSeed(7n))) seen[x / 100]++;
  for (let w = 0; w < 8; w++) {
    const se = Math.sqrt((p[w] * (1 - p[w])) / n);
    assert.ok(Math.abs(seen[w] / n - p[w]) < 4 * se, `win ${String(w)}×: ${String(seen[w] / n)} against ${String(p[w])}`);
  }
});

test('ruin at a fixed bet, by hand and by both methods', () => {
  assert.equal(fixedBetRuin(300, 100, Uint16Array.from([0, 100, 0, 0]), 0, 4), 4);
  assert.equal(fixedBetRuin(300, 100, Uint16Array.from([0, 100, 0, 0]), 0, 3), -1);
  assert.equal(fixedBetRuin(99, 100, Uint16Array.from([500]), 0, 1), 0);
  // A coin toss, 0 or 2×, from 2 stakes: ruined by 2 spins 1/4; by 4 spins also LWLL and WLLL: 6/16.
  const coin = Float64Array.from({ length: 20 }, (_, w) => (w === 0 || w === 2 ? 0.5 : 0));
  assert.equal(exactFixedRuin(coin, 1, 2, 2), 0.25);
  assert.equal(exactFixedRuin(coin, 1, 2, 4), 0.375);
  assert.equal(exactFixedRuin(coin, 1, 5, 4), 0);
});

test('the exact table for a bet that follows the balance', () => {
  // The same coin, always the whole balance from 4: 8 or 0, then 16 or 0. Under 1 after two: 3/4.
  const coin = Float64Array.from([0.5, 0, 0.5]);
  assert.equal(exactBelow(coin, 1, 1, 4, 2, 1, (b) => b).p, 0.75);
});
