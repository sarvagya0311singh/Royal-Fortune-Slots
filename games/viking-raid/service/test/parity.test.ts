// games/viking-raid/service/test/parity.test.ts — the slot service and the RTP
// simulator play the SAME GAME: the same stops, the same wins, the same features.
//
// Today: 100,000 base spins with every feature played out, on the stops the
// simulator's free-games driver draws from one seed; the same at each bet level; and
// spins rolled by the service itself. Later: unchanged.
//
// WHY IT EXISTS, beside the golden: the golden says the service has not CHANGED. The
// game's RTP (93.483876 %) is a statement about this service only if the simulator
// that measured it plays the game the way this service does. That is checked here.
//
// HOW, because the driver (`runFreeGamesMonteCarlo`, tools/sim, read only) returns
// totals and not spins:
//   1. PER ROUND. This file draws the driver's own stream (its generator, its seed,
//      one stop per reel, base and free games from the one stream, in order) and
//      forces those stops through the BUILT `spin()`, with the platform's part played
//      by `Player`. Each round is compared with two scorers of the simulator's
//      (`scoreStops`, the engine; `independentScorerInHundredths`, no engine at all)
//      and with `Reference` below, a counter of the feature that shares no code with
//      the service.
//   2. IN TOTAL. The service's replies are added up in the driver's own form, and
//      every figure the driver returns is compared: triggers, retriggers, free games,
//      the length of every feature, and the full histograms of wins.
// The driver draws a free game's stops only because its count says one is due. If the
// service ever played one game more or fewer, every later stop would shift and
// nothing would match. EXACT comparisons only: counts and whole hundredths.
//
// All local and in-process (the owner's Q14). The debug gate is opened for this
// process only, before the service is loaded.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';

import type { NextRound } from '@rfs/contracts';

import { independentScorerInHundredths } from '../../../../tools/sim/exact.ts';
import { loadGameMaths, withFreeAward, withPay } from '../../../../tools/sim/maths.ts';
import type { FreeGamesRule, GameMaths } from '../../../../tools/sim/maths.ts';
import { runFreeGamesMonteCarlo, scoreStops } from '../../../../tools/sim/montecarlo.ts';
import type { FreeGamesRun } from '../../../../tools/sim/montecarlo.ts';
import { Xoshiro128StarStar } from '../../../../tools/sim/prng.ts';
import { Player } from './player.ts';
import type { Outcome } from './player.ts';

process.env.SLOT_DEBUG = '1';
process.env.LOG = 'off';
const { MATH_DIR } = await import('../dist/config.js');
const { DEFINITION, FREE_GAMES, ROWS, STRIPS, WILD } = await import('../dist/math.js');
const { SeededRng } = await import('../dist/rng.js');
const { spin } = await import('../dist/spin.js');

/** The day this test was written. Neither the golden's seed nor the RTP report's. */
const SEED = 20261222n;
const SPINS = 100_000;
const SPINS_PER_LEVEL = 5_000;

/** The files as the SIMULATOR reads them. */
const MATHS: GameMaths = loadGameMaths(MATH_DIR);
const PLAIN = independentScorerInHundredths(MATHS);
const RULE = MATHS.freeGames as FreeGamesRule;

const paidNext: NextRound = { kind: 'paid' };

/** A count per value, kept sparse; compared with the driver's arrays. */
class Counts {
  readonly map = new Map<number, number>();
  add(x: number): void {
    this.map.set(x, (this.map.get(x) ?? 0) + 1);
  }
}

/** The service's rounds added up in the driver's terms: a win in hundredths of the total bet. */
interface Totals {
  readonly hist: Counts;
  readonly baseHist: Counts;
  readonly featureHist: Counts;
  readonly lengths: Counts;
  triggers: number;
  retriggers: number;
  freeSpins: number;
  freeLineWin: number;
  freeLineHits: number;
  zeroWinEvents: number;
  maxStops: readonly number[];
  maxFeatureLength: number;
}

/**
 * THE FEATURE, COUNTED A SECOND TIME, from the stops and the simulator's reading of
 * the files, never from the service's state. `check` compares one reply with it.
 */
class Reference {
  /** Free games owed before the round being checked. */
  owed = 0;
  triggerWin = 0;
  featureWin = 0;
  rounds = 0;

  /** Scatters in view, off the simulator's strips. */
  scatters(stops: readonly number[]): number {
    let count = 0;
    for (let reel = 0; reel < stops.length; reel++) {
      const strip = MATHS.strips[reel];
      for (let row = 0; row < MATHS.rows; row++) if (strip[(stops[reel] + row) % strip.length] === MATHS.scatter) count++;
    }
    return count;
  }

  /** Null when every field of the reply is right, or a sentence naming the first that is not. */
  check(out: Outcome, betLevel: number, maths: GameMaths = MATHS, plain = PLAIN): { readonly difference: string | null; readonly zeroWinEvents: number } {
    const wasFree = this.owed > 0;
    const bet = MATHS.betLevels[betLevel];
    const at = `round ${String(this.rounds)} (${wasFree ? 'free' : 'paid'}), stops [${out.reelStops.join(',')}], bet ${String(bet)}`;
    this.rounds++;
    const wrong = (what: string, service: unknown, reference: unknown) => ({
      difference: `${at}: ${what} — service ${JSON.stringify(service)}, reference ${JSON.stringify(reference)}`,
      zeroWinEvents: 0,
    });

    // The bet, then the lines: the engine through the simulator, and the simulator alone.
    if (out.totalBet !== bet || out.betLevel !== betLevel) return wrong('the bet', [out.betLevel, out.totalBet], [betLevel, bet]);
    const engine = scoreStops(maths, out.reelStops, bet);
    if (out.totalWin !== engine.totalWin) return wrong('totalWin against scoreStops', out.totalWin, engine.totalWin);
    const own = plain(out.reelStops);
    // Exact: a whole number of hundredths × a bet that divides by 100.
    if (out.totalWin !== (own.total * bet) / 100) return wrong('totalWin against the independent scorer', out.totalWin, (own.total * bet) / 100);
    const lines = new Array<number>(MATHS.paylines.length).fill(0);
    for (const e of out.events) lines[e.line - 1] += e.win;
    for (let l = 0; l < lines.length; l++) {
      if (lines[l] !== (own.lines[l] * bet) / 100) return wrong(`line ${String(l + 1)}`, lines[l], (own.lines[l] * bet) / 100);
    }
    // The simulator scores a scatter-led line through a zero row, so it also returns an
    // event worth 0 for it. The service must send none (Q49 a): those are removed from
    // the simulator's list, counted, and every other event must be identical.
    const real = engine.events.filter((e) => e.win !== 0);
    if (!isDeepStrictEqual(out.events, real)) return wrong('the events', out.events, real);

    // The feature.
    const enough = this.scatters(out.reelStops) >= RULE.minScatters;
    let awarded = 0;
    let state: unknown;
    if (wasFree) {
      awarded = enough ? RULE.freeAward : 0;
      this.owed = this.owed - 1 + awarded;
      this.featureWin += engine.totalWin;
    } else if (enough) {
      awarded = RULE.baseAward;
      this.owed = awarded;
      this.triggerWin = engine.totalWin;
      this.featureWin = 0;
    }
    if (!wasFree && !enough) {
      state = {};
    } else {
      state = {
        v: 1,
        remaining: this.owed,
        betLevel,
        totalBet: bet,
        awarded,
        triggerWin: this.triggerWin,
        featureWin: this.featureWin,
        combinedWin: this.triggerWin + this.featureWin,
        complete: this.owed === 0,
      };
    }
    if (!isDeepStrictEqual(out.state, state)) return wrong('the state', out.state, state);
    const next: NextRound = this.owed > 0 ? { kind: 'free', betLevel, totalBet: bet } : paidNext;
    if (!isDeepStrictEqual(out.next, next)) return wrong('next', out.next, next);
    return { difference: null, zeroWinEvents: engine.events.length - real.length };
  }
}

/** The driver's run, played by the service on the driver's own stops, each round checked. */
function playThroughTheService(spins: number, seed: bigint, betLevel: number): Totals {
  const rng = Xoshiro128StarStar.fromSeed(seed);
  const draw = (): number[] => STRIPS.map((strip) => rng.nextInt(strip.length));
  const player = new Player(spin);
  const reference = new Reference();
  const t: Totals = {
    hist: new Counts(), baseHist: new Counts(), featureHist: new Counts(), lengths: new Counts(),
    triggers: 0, retriggers: 0, freeSpins: 0, freeLineWin: 0, freeLineHits: 0, zeroWinEvents: 0, maxStops: [], maxFeatureLength: 0,
  };
  const round = (): { readonly x: number; readonly awarded: number; readonly stops: readonly number[] } => {
    const stops = draw();
    // On a free round another level is asked for: the locked one must be played.
    const out = player.play(player.owedAFreeRound ? 0 : betLevel, stops);
    const { difference, zeroWinEvents } = reference.check(out, betLevel);
    if (difference !== null) assert.fail(difference);
    t.zeroWinEvents += zeroWinEvents;
    return { x: (out.totalWin * 100) / out.totalBet, awarded: 'awarded' in out.state ? out.state.awarded : 0, stops };
  };
  let max = -1;
  for (let i = 0; i < spins; i++) {
    const base = round();
    let total = base.x;
    let length = 0;
    if (base.awarded > 0) {
      t.triggers++;
      let featureWin = 0;
      // The service's `next` decides when the feature is over, as it does for the platform.
      while (player.owedAFreeRound) {
        const free = round();
        length++;
        featureWin += free.x;
        if (free.x > 0) t.freeLineHits++;
        if (free.awarded > 0) t.retriggers++;
      }
      t.freeSpins += length;
      t.freeLineWin += featureWin;
      t.featureHist.add(featureWin);
      t.lengths.add(length);
      total += featureWin;
    }
    t.hist.add(total);
    t.baseHist.add(base.x);
    if (total > max) {
      max = total;
      t.maxStops = base.stops;
      t.maxFeatureLength = length;
    }
  }
  return t;
}

/** Every figure the driver returns, against the service's. Null when all are equal. */
function totalsDifference(service: Totals, driver: FreeGamesRun): string | null {
  for (const key of ['triggers', 'retriggers', 'freeSpins', 'freeLineWin', 'freeLineHits', 'zeroWinEvents', 'maxFeatureLength'] as const) {
    if (service[key] !== driver[key]) return `${key}: service ${String(service[key])}, driver ${String(driver[key])}`;
  }
  for (const key of ['lengths', 'featureHist', 'baseHist', 'hist'] as const) {
    const mine = service[key].map;
    let seen = 0;
    for (let x = 0; x < driver[key].length; x++) {
      if (driver[key][x] === 0) continue;
      seen++;
      if (mine.get(x) !== driver[key][x]) return `${key}[${String(x)}]: service ${String(mine.get(x) ?? 0)}, driver ${String(driver[key][x])}`;
    }
    if (seen !== mine.size) return `${key}: the service has ${String(mine.size)} different values, the driver ${String(seen)}`;
  }
  if (!isDeepStrictEqual([...service.maxStops], [...driver.maxStops])) return `maxStops: service [${service.maxStops.join(',')}], driver [${driver.maxStops.join(',')}]`;
  return null;
}

const n = (value: number): string => value.toLocaleString('en-US');

test("the simulator's reading of the maths files is the service's", () => {
  // A failure here is a difference in READING the files: look here before the scoring.
  assert.deepEqual(MATHS.strips, STRIPS);
  assert.equal(MATHS.rows, ROWS);
  assert.deepEqual(MATHS.paylines, DEFINITION.paylines);
  assert.deepEqual(MATHS.paytable, DEFINITION.paytable);
  assert.equal(MATHS.wild, WILD);
  assert.equal(MATHS.scatter, FREE_GAMES.scatter);
  assert.deepEqual(MATHS.freeGames, FREE_GAMES);
  assert.deepEqual(MATHS.betLevels, DEFINITION.betLevels);
  assert.equal(MATHS.defaultLevel, DEFINITION.defaultLevel);
});

test(`${n(SPINS)} base spins and every free game they win, on the driver's own stops: every round and every total agree`, () => {
  const started = performance.now();
  const service = playThroughTheService(SPINS, SEED, DEFINITION.defaultLevel);
  const driver = runFreeGamesMonteCarlo(MATHS, SPINS, SEED, DEFINITION.defaultLevel);
  assert.equal(totalsDifference(service, driver), null);

  const longest = Math.max(...service.lengths.map.keys());
  const sum = (c: Counts): number => [...c.map].reduce((total, [x, count]) => total + x * count, 0);
  console.log(
    `  ${n(SPINS)} base spins · ${n(service.triggers)} triggers · ${n(service.retriggers)} retriggers · ${n(service.freeSpins)} free games · ` +
      `longest feature ${String(longest)} · ${n(service.zeroWinEvents)} scatter-led lines, none sent`,
  );
  console.log(
    `  won, in hundredths of the total bet: base ${n(sum(service.baseHist))} · free ${n(service.freeLineWin)} · all ${n(sum(service.hist))} · ` +
      `0 differences · ${(performance.now() - started).toFixed(0)} ms`,
  );
  // "0 differences" means nothing if the run never met the thing compared.
  assert.ok(service.retriggers > 0 && longest > RULE.baseAward && service.zeroWinEvents > 0);
});

test(`the same at every bet level, ${n(SPINS_PER_LEVEL)} base spins each`, () => {
  MATHS.betLevels.forEach((_, level) => {
    const seed = SEED + 1n + BigInt(level);
    const service = playThroughTheService(SPINS_PER_LEVEL, seed, level);
    assert.equal(totalsDifference(service, runFreeGamesMonteCarlo(MATHS, SPINS_PER_LEVEL, seed, level)), null, `level ${String(level)}`);
    assert.ok(service.triggers > 0, `level ${String(level)} met no trigger`);
  });
});

test('spins ROLLED by the service itself (no forced stops) agree too', () => {
  // A player's spin takes the other branch: a seed, a generator, five draws.
  const seeds = new SeededRng('5a1e5eed');
  const player = new Player(spin, () => seeds.nextInt(0x1_0000_0000).toString(16) + seeds.nextInt(0x1_0000_0000).toString(16).padStart(8, '0'));
  const reference = new Reference();
  let free = 0;
  let level = 0;
  for (let i = 0; i < 20_000; i++) {
    if (player.owedAFreeRound) free++;
    else level = i % DEFINITION.betLevels.length;
    const out = player.play(level);
    assert.equal(out.forced, false);
    const { difference } = reference.check(out, level);
    if (difference !== null) assert.fail(`seed ${String(out.seed)}: ${difference}`);
  }
  console.log(`  20,000 rolled rounds, ${n(free)} of them free · 0 differences`);
  assert.ok(free > 0);
});

// --- the comparison can fail -------------------------------------------------

test('IT CAN FAIL: a retrigger worth 6 instead of 5, in memory, is seen in the totals', () => {
  const service = playThroughTheService(SPINS_PER_LEVEL, SEED, 0);
  assert.equal(totalsDifference(service, runFreeGamesMonteCarlo(MATHS, SPINS_PER_LEVEL, SEED, 0)), null);
  const difference = totalsDifference(service, runFreeGamesMonteCarlo(withFreeAward(MATHS, 6), SPINS_PER_LEVEL, SEED, 0));
  console.log(`  ${String(difference)}`);
  assert.notEqual(difference, null);
});

test('IT CAN FAIL: 9 × 3 paying 0.2 instead of 0.1, in memory, is flagged on exactly the rounds that pay it', () => {
  const changed = withPay(MATHS, '9', 3, 0.2);
  const plain = independentScorerInHundredths(changed);
  const rng = Xoshiro128StarStar.fromSeed(SEED);
  let flagged = 0;
  for (let i = 0; i < 10_000; i++) {
    const out = new Player(spin).play(0, STRIPS.map((strip) => rng.nextInt(strip.length)));
    const pays = out.events.some((e) => e.symbol === '9' && e.count === 3);
    const { difference } = new Reference().check(out, 0, changed, plain);
    assert.equal(difference !== null, pays, `stops [${out.reelStops.join(',')}]: ${String(difference)}`);
    if (pays) flagged++;
  }
  console.log(`  ${n(flagged)} of 10,000 flagged`);
  assert.ok(flagged > 0);
});
