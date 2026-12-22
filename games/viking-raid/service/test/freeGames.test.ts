// games/viking-raid/service/test/freeGames.test.ts — the free games case by case, on
// stops found BY HAND on the frozen strips.
//
// Today: every edge the feature has (the trigger, the retrigger, the last game, the
// scatter beside a wild, the cleared state, the replay) and every refusal. Later: a
// case for each new rule. Every stop is traced in its comment, so a case can be
// checked against `reelStrips.json` without running anything, and `view()` asserts
// the traced screen, so a case that stopped being what it says fails first.
//
// WHY ITS OWN FILE, beside the parity test: that one says the service and the
// simulator agree on a hundred thousand spins; if both misread a rule, it passes.
// This one says what the rule IS, in figures worked out by a person.
//
// The debug gate is opened for THIS process only, before the service is loaded.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { FeatureState } from '../dist/freeGames.js';
import { featureOf, Player } from './player.ts';
import type { Outcome } from './player.ts';

process.env.SLOT_DEBUG = '1';
process.env.LOG = 'off';
const { DEFINITION, STRIPS } = await import('../dist/math.js');
const { spin } = await import('../dist/spin.js');

/** Level 3 is 500,000 coins, opened at player level 2: not the default, so a reply that used a default would show. */
const LEVEL = 3;
const BET = 500_000;

// ===========================================================================
// THE SCREENS. Reel r at stop s shows strip[s], strip[s+1], strip[s+2], top first.
// ===========================================================================

interface Screen {
  readonly stops: readonly number[];
  /** The three rows as they read across, traced by hand. */
  readonly rows: readonly [string, string, string];
  readonly win: number;
}

// Scatters on reels 1, 4 and 5. Row 1 starts A A, and reel 3 shows A on rows 0 and 2,
// so lines 16 [1,1,0,1,1] and 17 [1,1,2,1,1] are A × 3 (reel 4's row 1 is 9): 2 × 0.1.
const TRIGGER: Screen = {
  stops: [16, 10, 6, 9, 9],
  rows: ['HELMET AXE A 10 RAVEN', 'A A AXE 9 K', 'SCATTER AXE A SCATTER SCATTER'],
  win: 100_000,
};
// The same, with reel 1 on its SECOND scatter (position 39). HELMET, 10 and the
// scatter lead; reel 2 shows only AXE and A, so nothing pays.
const TRIGGER_SECOND_COPY: Screen = {
  stops: [37, 10, 6, 9, 9],
  rows: ['HELMET AXE A 10 RAVEN', '10 A AXE 9 K', 'SCATTER AXE A SCATTER SCATTER'],
  win: 0,
};
// TRIGGER with reel 5 moved off its scatter: two are not enough. The two A lines stay.
const TWO_SCATTERS: Screen = {
  stops: [16, 10, 6, 9, 0],
  rows: ['HELMET AXE A 10 WILD', 'A A AXE 9 AXE', 'SCATTER AXE A SCATTER 9'],
  win: 100_000,
};
// No scatter, no win: reel 2 shows neither AXE, A nor a wild.
const NOTHING: Screen = {
  stops: [0, 0, 0, 0, 0],
  rows: ['AXE RAVEN LONGSHIP WILD WILD', 'A Q K HELMET AXE', 'AXE RAVEN LONGSHIP RAVEN 9'],
  win: 0,
};
// One scatter. Line 12 [0,1,1,1,0]: HELMET WILD WILD HELMET WILD = HELMET × 5 = 10.
// Line 1 [1,1,1,1,1]: A WILD WILD, then HELMET = A × 3 = 0.1. Line 13 [2,1,1,1,2]:
// SCATTER WILD WILD, led by the scatter: nothing, and no event. 10.1 × 500,000.
const SCATTER_LED: Screen = {
  stops: [16, 3, 3, 0, 0],
  rows: ['HELMET Q K WILD WILD', 'A WILD WILD HELMET AXE', 'SCATTER 10 AXE RAVEN 9'],
  win: 5_050_000,
};
// TWO scatters (reels 1 and 4) and four wilds, one of them directly under reel 4's
// scatter. Line 12: HELMET WILD WILD SCATTER WILD: the run ENDS at the scatter, so
// HELMET × 3 = 0.5, though a wild follows. Line 1: A WILD WILD SCATTER = A × 3 = 0.1.
// Line 13: SCATTER WILD WILD SCATTER 9: led by the scatter, nothing.
const WILDS_AROUND: Screen = {
  stops: [16, 3, 3, 10, 0],
  rows: ['HELMET Q K 9 WILD', 'A WILD WILD SCATTER AXE', 'SCATTER 10 AXE WILD 9'],
  win: 300_000,
};
// Scatters on reels 1, 2, 4 and 5.
const FOUR_SCATTERS: Screen = {
  stops: [16, 17, 6, 9, 9],
  rows: ['HELMET LONGSHIP A 10 RAVEN', 'A K AXE 9 K', 'SCATTER SCATTER A SCATTER SCATTER'],
  win: 0,
};
// All five, on the bottom, the middle and the top row: line 3, 1 or 2 is five
// scatters across, the line the engine would throw on if it were ever scored.
const FIVE_SCATTERS: readonly Screen[] = [
  { stops: [16, 17, 17, 9, 9], rows: ['HELMET LONGSHIP RAVEN 10 RAVEN', 'A K Q 9 K', 'SCATTER SCATTER SCATTER SCATTER SCATTER'], win: 0 },
  { stops: [17, 18, 18, 10, 10], rows: ['A K Q 9 K', 'SCATTER SCATTER SCATTER SCATTER SCATTER', 'K AXE 10 WILD WILD'], win: 0 },
  { stops: [18, 19, 19, 11, 11], rows: ['SCATTER SCATTER SCATTER SCATTER SCATTER', 'K AXE 10 WILD WILD', 'Q A 9 AXE HELMET'], win: 0 },
];

/** The screen at these stops, read from the strips here and not by the service. */
function view(stops: readonly number[]): string[] {
  return [0, 1, 2].map((row) => STRIPS.map((strip, reel) => strip[(stops[reel] + row) % strip.length]).join(' '));
}

/** Play one traced screen; check it is the screen traced, and that it paid what was worked out. */
function play(player: Player, screen: Screen): Outcome {
  assert.deepEqual(view(screen.stops), screen.rows, `the screen at [${screen.stops.join(',')}] is not the one traced`);
  const out = player.play(LEVEL, screen.stops);
  assert.deepEqual(out.reelStops, screen.stops);
  assert.equal(out.totalWin, screen.win, `the win at [${screen.stops.join(',')}]`);
  assert.equal(out.events.reduce((sum, e) => sum + e.win, 0), out.totalWin, 'the events add up to the win');
  assert.ok(out.events.every((e) => e.type === 'lineWin' && e.win > 0 && e.symbol !== 'SCATTER'), 'only real line wins are events');
  assert.equal(out.totalBet, BET);
  assert.equal(out.minPlayerLevel, 2, "always the played level's own gate (Q54 a)");
  return out;
}

const PAID = { kind: 'paid' };
const FREE = { kind: 'free', betLevel: LEVEL, totalBet: BET };

/** The state expected, from the figures that differ. */
const state = (remaining: number, awarded: number, triggerWin: number, featureWin: number): FeatureState => ({
  v: 1,
  remaining,
  betLevel: LEVEL,
  totalBet: BET,
  awarded,
  triggerWin,
  featureWin,
  combinedWin: triggerWin + featureWin,
  complete: remaining === 0,
});

/** A player who has just won 8 free games on TRIGGER and played `played` of them on NOTHING. */
function inAFeature(played: number): Player {
  const player = new Player(spin);
  play(player, TRIGGER);
  for (let i = 0; i < played; i++) play(player, NOTHING);
  return player;
}

// ===========================================================================
// The base game
// ===========================================================================

test("a new player's first spin carries no state, and the reply carries {} and paid", () => {
  const player = new Player(spin);
  assert.ok(!('state' in player.request(LEVEL)) && !('free' in player.request(LEVEL)));
  const out = play(player, NOTHING);
  assert.deepEqual(out.state, {});
  assert.deepEqual(out.next, PAID);
});

test('the bet is the level asked for on a paid spin, at every level', () => {
  DEFINITION.betLevels.forEach((coins, level) => {
    const out = new Player(spin).play(level, TRIGGER.stops);
    assert.equal(out.totalBet, coins);
    assert.equal(out.totalWin, coins / 5, 'TRIGGER pays 0.2');
    assert.equal(out.minPlayerLevel, DEFINITION.minPlayerLevels[level]);
    assert.deepEqual(out.next, { kind: 'free', betLevel: level, totalBet: coins });
  });
});

test('two scatters are not enough', () => {
  const out = play(new Player(spin), TWO_SCATTERS);
  assert.deepEqual(out.state, {});
  assert.deepEqual(out.next, PAID);
});

test('a scatter-led line with wilds behind it pays nothing, sends no event and does not throw', () => {
  const out = play(new Player(spin), SCATTER_LED);
  assert.deepEqual(out.events.map((e) => [e.line, e.symbol, e.count, e.win]), [[1, 'A', 3, 50_000], [12, 'HELMET', 5, 5_000_000]]);
  assert.deepEqual(out.state, {}, 'one scatter');
});

test('a wild beside a scatter does not count as one, and does not carry a run past it', () => {
  const out = play(new Player(spin), WILDS_AROUND);
  assert.deepEqual(out.state, {}, 'two scatters and four wilds are two scatters');
  assert.deepEqual(out.next, PAID);
  assert.deepEqual(out.events.map((e) => [e.line, e.symbol, e.count, e.win]), [[1, 'A', 3, 50_000], [12, 'HELMET', 3, 250_000]]);
});

// ===========================================================================
// The trigger
// ===========================================================================

test('A TRIGGER: 3 scatters in a base spin give 8, at its bet; its own win is kept apart from the free games', () => {
  const out = play(new Player(spin), TRIGGER);
  assert.deepEqual(out.state, state(8, 8, 100_000, 0));
  assert.deepEqual(out.next, FREE);
});

test("a trigger from reel 1's SECOND scatter is the same trigger", () => {
  assert.equal(STRIPS[0].indexOf('SCATTER'), 18, 'the first copy');
  assert.equal(STRIPS[0].lastIndexOf('SCATTER'), 39, 'the second, the one in view here');
  assert.deepEqual(play(new Player(spin), TRIGGER_SECOND_COPY).state, state(8, 8, 0, 0));
});

test('4 and 5 scatters give the same as 3, on any row, in the base game and during free games', () => {
  for (const screen of [FOUR_SCATTERS, ...FIVE_SCATTERS]) {
    const player = new Player(spin);
    assert.deepEqual(play(player, screen).state, state(8, 8, 0, 0));
    assert.deepEqual(play(player, screen).state, state(12, 5, 0, 0)); // 8 − 1 + 5
  }
});

// ===========================================================================
// During the free games
// ===========================================================================

test('a free game uses one, pays its own line wins, and adds them to the two running totals', () => {
  const player = inAFeature(0);
  const out = play(player, SCATTER_LED);
  assert.deepEqual(out.state, state(7, 0, 100_000, 5_050_000));
  assert.deepEqual(out.next, FREE);
});

test('A RETRIGGER: 3 scatters during free games give 5 more, not 8', () => {
  const out = play(inAFeature(2), TRIGGER);
  assert.deepEqual(out.state, state(10, 5, 100_000, 100_000)); // 6 left, − 1 + 5
  assert.deepEqual(out.next, FREE);
});

test('THE LAST FREE GAME: complete, the totals kept, the next round paid', () => {
  const player = inAFeature(7);
  assert.deepEqual(player.state, state(1, 0, 100_000, 0));
  const out = play(player, SCATTER_LED);
  assert.deepEqual(out.state, state(0, 0, 100_000, 5_050_000));
  assert.equal(featureOf(out).complete, true);
  assert.deepEqual(out.next, PAID);
});

test('A RETRIGGER ON THE LAST GAME: from 0 to 5, and not complete', () => {
  const out = play(inAFeature(7), TRIGGER);
  assert.deepEqual(out.state, state(5, 5, 100_000, 100_000));
  assert.equal(featureOf(out).complete, false);
  assert.deepEqual(out.next, FREE);
});

test('nothing caps a feature: 200 retriggers in a row are all paid out', () => {
  const player = inAFeature(0);
  for (let i = 1; i <= 200; i++) assert.equal(featureOf(play(player, TRIGGER)).remaining, 8 + 4 * i);
  let games = 200;
  while (player.owedAFreeRound) {
    play(player, NOTHING);
    games++;
  }
  assert.equal(games, 8 + 5 * 200);
  assert.deepEqual(player.state, state(0, 0, 100_000, 200 * 100_000));
});

test('the state never grows with the feature: under 200 bytes at the top bet after 1,000 games', () => {
  const player = new Player(spin);
  player.play(9, TRIGGER.stops);
  for (let i = 0; i < 1000; i++) player.play(9, i % 2 === 0 ? TRIGGER.stops : SCATTER_LED.stops);
  const bytes = Buffer.byteLength(JSON.stringify(player.state));
  console.log(`  ${String(bytes)} bytes: ${JSON.stringify(player.state)}`);
  assert.ok(bytes < 200);
});

// ===========================================================================
// After the feature
// ===========================================================================

test('the paid spin after a completed feature clears it, or starts a new one with none of its figures', () => {
  const cleared = inAFeature(8);
  assert.equal((cleared.state as FeatureState).complete, true);
  assert.equal(cleared.request(LEVEL).state, cleared.state, 'the platform still sends it: it stays until this spin (Q52 a)');
  assert.deepEqual(play(cleared, NOTHING).state, {});

  const again = inAFeature(7);
  play(again, SCATTER_LED); // the last game, with a win
  assert.deepEqual(play(again, TRIGGER).state, state(8, 8, 100_000, 0));
});

test('a paid spin after a feature may be at another bet', () => {
  const player = inAFeature(8);
  assert.equal(player.play(0, NOTHING.stops).totalBet, 100_000);
});

// ===========================================================================
// Stateless: a lost reply, replayed
// ===========================================================================

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

test('A LOST REPLY REPLAYED: the same request gives the same reply, whatever was played in between', () => {
  const player = inAFeature(2);
  // Frozen, so a service that wrote on what it was handed would throw.
  const forced = deepFreeze(player.request(LEVEL, TRIGGER.stops));
  const rolled = deepFreeze(player.request(LEVEL));
  const seed = (): string => '5eed';

  const first = [spin(forced), spin(rolled, seed)];
  play(player, SCATTER_LED);
  play(new Player(spin), TRIGGER);
  const second = [spin(forced), spin(rolled, seed)];

  assert.equal(first[0].status, 200);
  assert.equal(first[1].status, 200);
  assert.deepEqual(second, first);
});

test('a rolled round records the seed that rolled it, and a forced one records none', () => {
  const body = spin({ schemaVersion: 1, betLevel: 0 }, () => 'abc123').body as Outcome;
  assert.equal(body.seed, 'abc123');
  assert.equal(body.forced, false);
  const forced = spin({ schemaVersion: 1, betLevel: 0, forcedOffsets: body.reelStops }).body as Outcome;
  assert.equal(forced.seed, null);
  assert.equal(forced.forced, true);
  assert.deepEqual({ ...forced, seed: null, forced: null }, { ...body, seed: null, forced: null }, 'the same stops are the same round');
});

// ===========================================================================
// Refusals: 400, for the reason named, and nothing played
// ===========================================================================

const PENDING: FeatureState = state(3, 0, 100_000, 50_000);
const DONE: FeatureState = state(0, 0, 100_000, 50_000);

function refused(request: Record<string, unknown>, because: RegExp): void {
  let drawn = 0;
  const response = spin({ schemaVersion: 1, betLevel: LEVEL, ...request }, () => {
    drawn++;
    return '1';
  });
  assert.equal(response.status, 400, `${JSON.stringify(request)} was answered ${JSON.stringify(response.body)}`);
  assert.match((response.body as { error: string }).error, because);
  assert.equal(drawn, 0, 'nothing may be rolled for a refused round');
}

test('the four requests that agree with their state are played (so the refusals below are the disagreement)', () => {
  const ok = (request: Record<string, unknown>): void => {
    assert.equal(spin({ schemaVersion: 1, betLevel: LEVEL, forcedOffsets: NOTHING.stops, ...request }).status, 200);
  };
  ok({ free: true, state: PENDING });
  ok({ state: DONE });
  ok({ state: {} });
  ok({ free: false, state: null });
});

test('refused: a free round when no free games are left', () => {
  for (const s of [undefined, null, {}, DONE]) refused({ free: true, ...(s === undefined ? {} : { state: s }) }, /holds no free games/);
});

test('refused: a paid round while free games are waiting', () => {
  refused({ state: PENDING }, /3 free games are waiting/);
  refused({ free: false, state: PENDING }, /3 free games are waiting/);
});

test('refused: a free game at another bet than the locked one', () => {
  refused({ free: true, state: PENDING, betLevel: LEVEL + 1 }, /locked to bet level 3, not 4/);
  refused({ free: true, state: PENDING, betLevel: 0 }, /locked to bet level 3, not 0/);
});

test('refused: a broken state, on a free round and on a paid one, each for its own reason', () => {
  const broken: readonly (readonly [unknown, RegExp])[] = [
    ['free games', /not a JSON object/],
    [7, /not a JSON object/],
    [[PENDING], /not a JSON object/],
    [{ remaining: 3 }, /its version v is undefined/],
    [{ ...PENDING, v: 2 }, /its version v is 2/],
    [{ ...PENDING, remaining: -1 }, /remaining is -1/],
    [{ ...PENDING, remaining: 2.5 }, /remaining is 2.5/],
    [{ ...PENDING, remaining: '3' }, /remaining is "3"/],
    [{ ...PENDING, awarded: undefined }, /awarded is undefined/],
    [{ ...PENDING, betLevel: 10 }, /betLevel is 10/],
    [{ ...PENDING, totalBet: 400_000 }, /totalBet is 400000, but level 3 is 500000/],
    [{ ...PENDING, triggerWin: 0.5 }, /triggerWin is 0.5/],
    [{ ...PENDING, featureWin: -50_000 }, /featureWin is -50000/],
    [{ ...PENDING, combinedWin: 150_001 }, /combinedWin is 150001/],
    [{ ...PENDING, complete: true }, /complete is true with 3 free games left/],
    [{ ...DONE, complete: false }, /complete is false with 0 free games left/],
  ];
  for (const [s, because] of broken) {
    refused({ free: true, state: s }, because);
    refused({ state: s }, because);
  }
});

test('refused: a malformed request', () => {
  assert.equal(spin(undefined).status, 400);
  assert.equal(spin([]).status, 400);
  refused({ schemaVersion: 2 }, /schemaVersion 2/);
  for (const betLevel of [-1, 10, 1.5, '3', null]) refused({ betLevel }, /is not a level on this machine/);
  for (const free of [1, 'true', null]) refused({ free, state: PENDING }, /not true or false/);
  for (const forcedOffsets of [[0, 0, 0, 0], 'x', [0, 0, 0, 0, 0, 0]]) refused({ forcedOffsets }, /not a list of 5 stops/);
  // Each reel's own length: 41 is reel 1's last stop, and 23 is one past reel 4's.
  refused({ forcedOffsets: [42, 0, 0, 0, 0] }, /not a stop on reel 1/);
  refused({ forcedOffsets: [41, 38, 38, 23, 22] }, /not a stop on reel 4/);
  assert.equal(spin({ schemaVersion: 1, betLevel: 0, forcedOffsets: [41, 38, 38, 22, 22] }).status, 200);
});

test('a total that would leave the exact integers is refused with a 500, never sent wrong', () => {
  const featureWin = Number.MAX_SAFE_INTEGER - 100_000;
  const full = { ...PENDING, featureWin, combinedWin: Number.MAX_SAFE_INTEGER };
  const request = { schemaVersion: 1, betLevel: LEVEL, free: true, state: full };
  assert.equal(spin({ ...request, forcedOffsets: NOTHING.stops }).status, 200, 'at the limit, and no win: still exact');
  assert.equal(spin({ ...request, forcedOffsets: TRIGGER.stops }).status, 500);
});
