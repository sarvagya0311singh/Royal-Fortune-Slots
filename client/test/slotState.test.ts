// client/test/slotState.test.ts — STEP 90 (ARCHITECTURE §19.2, §19.6; PL-1).
//
// Today, without a browser:
//   - THE SLOT COVER CANNOT REVEAL BEFORE THE STATE ARRIVES: `slotEntryArrived`,
//     the one wait `GameScreen.#boot` does before anything of the game is built,
//     stays pending while `slot.state` is pending, even with the chunk, the pack
//     and the config all in; and the state is a required part of its input;
//   - an OLDER platform's 404 reads as "no state, next round paid", warned ONCE
//     per page (C77-21); any other refusal still rejects;
//   - an answer for another game, or a next round it cannot read, is refused;
//   - a spin result from an older platform (no new fields) reads as none / paid
//     (D64-2), and a new one's fields are taken exactly as sent;
//   (The net layer's pass-through of a spin reply's new fields is proved live, in
//   the browser: both sources return the reply's body as it came, and the socket
//   and HTTP sources import `log.ts`, which reads Vite's env, so Node cannot load them.)
// Later: the game's client code (VR-3) reads what these return.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SlotStateResponse, SpinResult } from '@rfs/contracts';

import { slotEntryArrived } from '../src/core/coverSequence.ts';
import { entryStateAfter, noState, readSlotState, refusalStatus, resetSlotStateWarning, notPlayedNotice, notPlayedShort } from '../src/core/slotState.ts';

function gate<T>() {
  let open!: (v: T) => void;
  const p = new Promise<T>((resolve) => {
    open = resolve;
  });
  return { p, open };
}
const flush = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

test('THE COVER WAITS FOR THE STATE: nothing after the entry wait can start while slot.state is pending', async () => {
  const state = gate<SlotStateResponse>();
  let arrived = false;
  const entry = slotEntryArrived({
    module: Promise.resolve('chunk'),
    pack: Promise.resolve('pack'),
    config: Promise.resolve('config'),
    state: state.p,
  }).then((e) => {
    arrived = true;
    return e;
  });
  await flush();
  assert.equal(arrived, false, 'the chunk, the pack and the config are in, the state is not: the cover must still be up');
  state.open(noState('synth-run'));
  const e = await entry;
  assert.equal(arrived, true);
  assert.deepEqual(e, { module: 'chunk', pack: 'pack', config: 'config', state: noState('synth-run') });
});

test('the entry wait also still waits for the config (L1–L8 unchanged)', async () => {
  const config = gate<string>();
  let arrived = false;
  void slotEntryArrived({ module: Promise.resolve(1), pack: Promise.resolve(2), config: config.p, state: Promise.resolve(noState('g')) }).then(() => {
    arrived = true;
  });
  await flush();
  assert.equal(arrived, false);
  config.open('c');
  await flush();
  assert.equal(arrived, true);
});

test('a refused slot.state fails the entry like a refused config does (the screen shows its error box)', async () => {
  await assert.rejects(
    slotEntryArrived({ module: Promise.resolve(1), pack: Promise.resolve(2), config: Promise.resolve(3), state: Promise.reject(new Error('platform: WS slot.state #3 to ws://x returned HTTP 500.')) }),
    /HTTP 500/,
  );
});

test('AN OLDER PLATFORM (404): "no state, next round paid", warned once per page, on both transports\' messages', async () => {
  resetSlotStateWarning();
  const warned: unknown[][] = [];
  const realWarn = console.warn;
  console.warn = (...args: unknown[]) => warned.push(args);
  try {
    const http404 = () => Promise.reject(new Error('platform: GET http://localhost:4000/slot/synth-run/state returned HTTP 404.\n  {"error":"no route"}'));
    const ws404 = () => Promise.reject(new Error("platform: WS slot.state #4 to ws://localhost:4000/socket returned HTTP 404.\n  {\"error\":\"no frame type 'slot.state'\"}"));
    assert.deepEqual(await readSlotState('synth-run', http404), noState('synth-run'));
    assert.deepEqual(await readSlotState('synth-run', ws404), noState('synth-run'));
    assert.deepEqual(await readSlotState('synth-run', http404), noState('synth-run'));
  } finally {
    console.warn = realWarn;
  }
  assert.equal(warned.length, 1, 'said ONCE per page, not once per entry');
  assert.match(String(warned[0]?.[0]), /older than step 89/);
});

test('any OTHER refusal still rejects (401, 500, no reply)', async () => {
  for (const msg of ['platform: GET /x returned HTTP 401.', 'platform: WS slot.state returned HTTP 500.', 'TypeError: Failed to fetch']) {
    await assert.rejects(readSlotState('g', () => Promise.reject(new Error(msg))));
  }
  assert.equal(refusalStatus(new Error('TypeError: Failed to fetch')), null);
  assert.equal(refusalStatus(new Error('platform: x returned HTTP 404.')), 404);
});

test('a good answer is taken as sent; another game, an old schema, or an unreadable next round is refused', async () => {
  const free = { schemaVersion: 1, gameId: 'g', state: { opaque: [1, 2] }, nextRound: { kind: 'free', betLevel: 3, totalBet: 500_000 } };
  assert.deepEqual(await readSlotState('g', () => Promise.resolve(free)), free);
  await assert.rejects(readSlotState('g', () => Promise.resolve({ ...free, gameId: 'other' })), /answered for 'other'/);
  await assert.rejects(readSlotState('g', () => Promise.resolve({ ...free, schemaVersion: 2 })), /schemaVersion/);
  await assert.rejects(readSlotState('g', () => Promise.resolve({ ...free, nextRound: { kind: 'free', betLevel: 3 } })), /cannot read/);
  await assert.rejects(readSlotState('g', () => Promise.resolve({ ...free, nextRound: undefined })), /cannot read/);
});

const RESULT: SpinResult = {
  schemaVersion: 1, roundId: 'r_1', reelStops: [0, 0, 0, 0, 0], totalWin: 0, balanceAfterBet: 900, balance: 900,
  events: [], xpGained: 100, progress: { level: 1, xp: 100, xpToNext: 1000 },
};

test('a spin result from an OLDER platform (none of the new fields) reads as no state, next round paid (D64-2)', () => {
  assert.deepEqual(entryStateAfter('synth-run', RESULT), noState('synth-run'));
});

test("a new spin result's state and declaration are taken exactly as the server sent them", () => {
  const r = { ...RESULT, free: true, state: { anything: 'the game wrote' }, nextRound: { kind: 'free' as const, betLevel: 0, totalBet: 100_000 } };
  assert.deepEqual(entryStateAfter('g', r), { schemaVersion: 1, gameId: 'g', state: { anything: 'the game wrote' }, nextRound: r.nextRound });
});

// STEP 99 (the owner's Q66 a): the win box when a round was never played.
test('A ROUND NEVER PLAYED: a paid one keeps YOUR BET WAS NOT TAKEN; a free one, which takes no bet, says THE GAME WAS NOT PLAYED', () => {
  assert.equal(notPlayedNotice({ kind: 'paid' }), 'YOUR BET WAS NOT TAKEN');
  assert.equal(notPlayedNotice({ kind: 'free', betLevel: 2, totalBet: 300_000 }), 'THE GAME WAS NOT PLAYED');
});

// STEP 102 (the owner's Q75 a): the same choice in the notice after a lost connection.
test('A ROUND LOST WITH THE CONNECTION: a paid one keeps BET NOT TAKEN; a free one says GAME NOT PLAYED and speaks of no bet', () => {
  assert.equal(notPlayedShort({ kind: 'paid' }), 'BET NOT TAKEN');
  assert.equal(notPlayedShort({ kind: 'free', betLevel: 2, totalBet: 300_000 }), 'GAME NOT PLAYED');
});
