// games/viking-raid/service/test/definition.test.ts — what the config says, and what
// the service refuses to start on.
//
// Today: the payload against the files, read here a second time and independently;
// `gameData` exactly; and every load-time refusal of the free games' rule, on broken
// copies IN MEMORY (no maths file is touched). Later: a case for each new field.
//
// WHY ITS OWN FILE: the golden hashes rounds, not the config, and lists every module
// its process loads.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import type { PaytableWire } from '@rfs/contracts';

import { MATH_DIR, PORT } from '../dist/config.js';
import type { FreeGamesRule, SymbolEntry } from '../dist/math.js';
import { CEILING, DEFINITION, FREE_GAMES, freeGamesRule, ROWS, STRIPS, WILD } from '../dist/math.js';

const read = (name: string): Record<string, unknown> => JSON.parse(readFileSync(join(MATH_DIR, name), 'utf8')) as Record<string, unknown>;
const SYMBOLS = read('symbols.json').symbols as SymbolEntry[];
const PAYTABLE = read('paytable.json').paytable as PaytableWire;

test('the config is the maths files, field by field, and nothing else', () => {
  const bets = read('betLevels.json');
  assert.deepEqual(DEFINITION, {
    schemaVersion: 1,
    gameId: 'viking-raid',
    grid: read('config.json').grid,
    reelset: { base: read('reelStrips.json').base },
    paylines: read('paylines.json').paylines,
    paytable: PAYTABLE,
    symbols: SYMBOLS.map((s) => s.id),
    wilds: SYMBOLS.filter((s) => s.substitutes).map((s) => s.id),
    betLevels: bets.betLevels,
    defaultLevel: bets.defaultLevel,
    minPlayerLevels: bets.minPlayerLevels,
    gameData: DEFINITION.gameData, // the next test's
  });
});

test('gameData is the scatter, the minimum count and the two awards, from freeGames.json, and nothing else (GDD D31)', () => {
  const { scatter, minScatters, baseAward, freeAward } = read('freeGames.json');
  assert.deepEqual(DEFINITION.gameData, { scatter, minScatters, baseAward, freeAward });
});

test('the scatter is a symbol of the game, pays nothing, and is not the wild', () => {
  assert.ok(DEFINITION.symbols.includes(FREE_GAMES.scatter));
  assert.equal(DEFINITION.paytable[FREE_GAMES.scatter], undefined, 'no zero row anywhere');
  assert.notEqual(FREE_GAMES.scatter, WILD);
});

test('§9.3: the ceiling is 500 times the top bet, as betLevels.json records it', () => {
  assert.equal(CEILING.worstWin, 5_000_000_000);
  assert.equal(CEILING.lines * CEILING.maxMultiplier, 500);
});

test('the port is 4110 when PORT is not set', { skip: process.env.PORT !== undefined }, () => {
  assert.equal(PORT, 4110);
});

// --- the load-time refusals --------------------------------------------------

/** The real rule with some of its inputs replaced, given to the service's own check. */
function check(change: { rule?: Partial<FreeGamesRule>; symbols?: readonly SymbolEntry[]; paytable?: PaytableWire; strips?: readonly (readonly string[])[] }): FreeGamesRule {
  return freeGamesRule({ ...FREE_GAMES, ...change.rule }, change.symbols ?? SYMBOLS, change.paytable ?? PAYTABLE, change.strips ?? STRIPS, ROWS);
}

/** Reel 1 with its second scatter (position 39) moved to `to`, swapping what stood there. */
function reelOneWithSecondScatterAt(to: number): readonly (readonly string[])[] {
  const strip = [...STRIPS[0]];
  [strip[39], strip[to]] = [strip[to], strip[39]];
  return [strip, ...STRIPS.slice(1)];
}

const edit = (id: string, change: Partial<SymbolEntry>): SymbolEntry[] => SYMBOLS.map((s) => (s.id === id ? { ...s, ...change } : s));

test('the real rule passes its own check (so the refusals below are the changes, not the check)', () => {
  assert.deepEqual(check({}), FREE_GAMES);
});

test('two scatters that one window could show are refused, across the wrap too; three apart is allowed', () => {
  // Reel 1's scatters are at 18 and 39 of 42. A window is 3 rows: 1 or 2 apart can share one, 3 cannot.
  assert.equal(STRIPS[0][18], FREE_GAMES.scatter);
  assert.equal(STRIPS[0][39], FREE_GAMES.scatter);
  assert.throws(() => check({ strips: reelOneWithSecondScatterAt(19) }), /1 apart/);
  assert.throws(() => check({ strips: reelOneWithSecondScatterAt(20) }), /2 apart/);
  assert.doesNotThrow(() => check({ strips: reelOneWithSecondScatterAt(21) }));
  // The wrap: scatters at 0 and 40 are 2 apart going down the strip and round (40, 41, 0).
  const wrapped = STRIPS[0].map((s, i) => (i === 0 || i === 40 ? FREE_GAMES.scatter : s === FREE_GAMES.scatter ? 'A' : s));
  assert.throws(() => check({ strips: [wrapped, ...STRIPS.slice(1)] }), /2 apart/);
});

test('a scatter the files disagree about, or that pays or substitutes, is refused', () => {
  assert.throws(() => check({ rule: { scatter: 'HELMET' } }), /counts 'HELMET' but symbols.json marks 'SCATTER'/);
  assert.throws(() => check({ symbols: edit('SCATTER', { scatter: false }) }), /marks 0 symbols/);
  assert.throws(() => check({ symbols: edit('HELMET', { scatter: true }) }), /marks 2 symbols/);
  assert.throws(() => check({ symbols: edit('SCATTER', { pays: true }) }), /pay nothing/);
  assert.throws(() => check({ symbols: edit('SCATTER', { substitutes: true }) }), /pay nothing/);
  assert.throws(() => check({ paytable: { ...PAYTABLE, SCATTER: { '3': 0, '4': 0, '5': 0 } } }), /pay nothing/);
});

test('a count that is not a whole number of games is refused', () => {
  assert.throws(() => check({ rule: { minScatters: 0 } }), /minScatters is 0/);
  assert.throws(() => check({ rule: { baseAward: 7.5 } }), /baseAward is 7.5/);
  assert.throws(() => check({ rule: { freeAward: -1 } }), /freeAward is -1/);
});
