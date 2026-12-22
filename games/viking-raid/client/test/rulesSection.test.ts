// games/viking-raid/client/test/rulesSection.test.ts — STEP 97: the FREE GAMES section
// follows the game's data, and the do-nothing `attach` does nothing.
//
// Today: reads the real settings from math/freeGames.json and the real pack from
// assets/manifest.json, so no expected number is a copy kept here. Later: `attach`'s
// test is replaced by VR-3's own. WHY HERE: `pnpm --filter @rfs/client test` runs
// games/*/client/test, and the code under test is this game's.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { GameKernel, SlotStateResponse, SpinResult } from '../../../../client/src/core/gameClient.ts';
import { attach, rulesSection } from '../index.ts';

const json = (path: string): unknown => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));
const { scatter, minScatters, baseAward, freeAward } = json('math/freeGames.json') as { scatter: string; minScatters: number; baseAward: number; freeAward: number };
/** Exactly what the service sends (service/test/definition.test.ts holds it to these four). */
const REAL = { scatter, minScatters, baseAward, freeAward };

test('the real data gives the owner\'s section, word for word', () => {
  assert.deepEqual(rulesSection(REAL), {
    picture: `symbol.thumb.${scatter.toLowerCase()}`,
    title: 'FREE GAMES',
    sentences: [
      `${String(minScatters)} or more ${scatter} symbols anywhere give ${String(baseAward)} FREE GAMES.`,
      `${String(minScatters)} or more during free games give ${String(freeAward)} MORE.`,
      'Free games play at the bet that won them. No bet is taken.',
    ],
  });
});

test('every number and the symbol\'s name FOLLOW THE DATA', () => {
  assert.deepEqual(rulesSection({ scatter: 'RUNE', minScatters: 4, baseAward: 11, freeAward: 7 }), {
    picture: 'symbol.thumb.rune',
    title: 'FREE GAMES',
    sentences: ['4 or more RUNE symbols anywhere give 11 FREE GAMES.', '4 or more during free games give 7 MORE.', 'Free games play at the bet that won them. No bet is taken.'],
  });
});

test('free games that never add more say nothing about more', () => {
  const sentences = rulesSection({ ...REAL, freeAward: 0 })?.sentences ?? [];
  assert.equal(sentences.length, 2);
  assert.ok(sentences.every((s) => !s.includes('MORE')));
});

test("the picture is in this game's own pack, at a thumb's size", () => {
  const { assets } = json('assets/manifest.json') as { assets: { id: string; w: number; h: number }[] };
  const picture = assets.find((a) => a.id === rulesSection(REAL)?.picture);
  assert.deepEqual([picture?.w, picture?.h], [120, 120]);
});

test('no gameData (an older service): no section, and no fault', () => {
  assert.equal(rulesSection(undefined), null);
});

test('gameData that is there but wrong throws, naming what is wrong: never a guessed rule', () => {
  for (const bad of [null, 8, 'x']) assert.throws(() => rulesSection(bad), /not an object/);
  for (const bad of [undefined, '', 3]) assert.throws(() => rulesSection({ ...REAL, scatter: bad }), /scatter = /);
  for (const key of ['minScatters', 'baseAward', 'freeAward']) {
    for (const bad of [undefined, null, '8', 2.5, -1]) assert.throws(() => rulesSection({ ...REAL, [key]: bad }), new RegExp(`${key} = `));
  }
  for (const key of ['minScatters', 'baseAward']) assert.throws(() => rulesSection({ ...REAL, [key]: 0 }), new RegExp(`${key} = 0`));
});

test('attach does nothing yet: it calls nothing the kernel offers, and shows a round as any round', () => {
  const calls: string[] = [];
  const kernel = new Proxy({} as GameKernel, { get: (_t, name) => () => { calls.push(String(name)); } });
  const entry = { state: {}, nextRound: { kind: 'free', betLevel: 1, totalBet: 200_000 } } as unknown as SlotStateResponse;
  const client = attach(kernel);
  client.entered(entry);
  client.roundStarted();
  assert.equal(client.landed({ free: true } as unknown as SpinResult), null);
  client.rested(entry);
  assert.deepEqual(calls, []);
});
