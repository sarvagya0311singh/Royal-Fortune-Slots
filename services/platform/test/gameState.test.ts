// services/platform/test/gameState.test.ts — STEP 89 (ARCHITECTURE §19; PL-1).
//
// Today: the platform's half of §19, proved against a FAKE slot service (every
// `fetch` answered by the test) and the in-memory storage, which has the same
// shape and the same checks as Postgres (step 28's rule; the Postgres half is
// `gameStatePg.test.ts`). What it proves:
//   - a service that sends none of the new fields (Synth Run's live Lambda) is
//     treated exactly as before: every round paid, no row, the request byte for
//     byte what it was, the reply gaining only free: false, state: null, paid;
//   - a service that declares a FREE next round: the platform stores it, answers
//     it on `slot.state`, then takes NO debit at the LOCKED bet whatever the
//     client sends, awards no XP, and hands the state back unchanged;
//   - the check-twice 409 (another round settled between decision and settle);
//   - recovery returns the stored result with its state and declaration;
//   - every refused declaration (a malformed next round, a free round at the
//     wrong bet, a state over the size limit) releases the round, nothing moved;
//   - the in-memory copy of migration 009's CHECKs refuses impossible rows.
// Later: Viking Raid's real service replaces the fake in its own tests (VR-3).
//
// NO GAME IS NAMED: the fake is `test-game`, as in configProxy.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { NextRound, SlotSpinOutcome, SlotStateResponse, SpinResult } from '@rfs/contracts';

process.env.SLOT_SERVICES = 'test-game=http://slot.invalid';
const { settleSpin } = await import('../dist/slot/spinProxy.js');
const { queryGameState } = await import('../dist/slot/stateQuery.js');
const { queryRound } = await import('../dist/slot/roundQuery.js');
const { createInMemoryStorage, checkGameStateRow } = await import('../dist/storage/InMemoryRepository.js');

type Storage = ReturnType<typeof createInMemoryStorage>;
const LADDER = [1000, 2000, 3000];
const OPENING = 50_000;

/** What the fake slot service answers for one request. */
interface Reply {
  readonly win?: number;
  readonly state?: unknown;
  readonly next?: unknown;
  /** Override the bet it reports (to play a free round at the wrong bet). */
  readonly totalBet?: number;
}

/**
 * Installs a fake slot service: every spin request is recorded (parsed), and
 * answered by `answer(request)`. `during` runs INSIDE the call, before the
 * answer, to let another round settle in between (the second tab).
 */
function fakeService(answer: (req: Record<string, unknown>) => Reply, during?: () => Promise<void>): Record<string, unknown>[] {
  const asked: Record<string, unknown>[] = [];
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    const req = JSON.parse(String(init?.body)) as Record<string, unknown>;
    asked.push(req);
    if (during !== undefined) await during();
    const r = answer(req);
    const level = req.betLevel as number;
    const outcome: SlotSpinOutcome & Record<string, unknown> = {
      schemaVersion: 1,
      gameId: 'test-game',
      betLevel: level,
      totalBet: r.totalBet ?? LADDER[level],
      minPlayerLevel: 1,
      reelStops: [0, 0, 0, 0, 0],
      totalWin: r.win ?? 0,
      events: [],
      seed: 'seed',
      forced: false,
      ...(r.state === undefined ? {} : { state: r.state }),
      ...(r.next === undefined ? {} : { next: r.next as NextRound }),
    };
    return new Response(JSON.stringify(outcome), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  return asked;
}

async function aPlayer(): Promise<{ storage: Storage; sessionId: string; playerId: string }> {
  const storage = createInMemoryStorage();
  const player = await storage.players.create(OPENING);
  const session = await storage.sessions.create(player.id, 'http');
  return { storage, sessionId: session.id, playerId: player.id };
}

let n = 0;
const spin = (storage: Storage, sessionId: string, betLevel: number, clientRoundId = `id-${String(++n)}`) =>
  settleSpin({ gameId: 'test-game', sessionId, body: { schemaVersion: 1, clientRoundId, betLevel } }, storage) as Promise<{ status: number; body: unknown }>;
const stateOf = async (storage: Storage, sessionId: string): Promise<SlotStateResponse> =>
  ((await queryGameState({ gameId: 'test-game', sessionId }, storage)) as { body: SlotStateResponse }).body;

const FREE_AT_0: NextRound = { kind: 'free', betLevel: 0, totalBet: 1000 };

test('a service that sends NONE of the new fields (Synth Run today): paid, no row, the request unchanged, the reply gains free/state/nextRound', async () => {
  const asked = fakeService(() => ({ win: 500 }));
  const { storage, sessionId, playerId } = await aPlayer();
  const r = await spin(storage, sessionId, 1);
  assert.equal(r.status, 200);
  assert.deepEqual(asked[0], { schemaVersion: 1, betLevel: 1 }, 'byte for byte the pre-89 request: no free, no state');
  const result = r.body as SpinResult;
  assert.equal(result.balanceAfterBet, OPENING - 2000);
  assert.equal(result.balance, OPENING - 2000 + 500);
  assert.equal(result.xpGained, 2000);
  assert.equal(result.free, false);
  assert.equal(result.state, null);
  assert.deepEqual(result.nextRound, { kind: 'paid' });
  assert.equal(await storage.gameStates.find(playerId, 'test-game'), undefined, 'no row is ever created');
  assert.deepEqual(await stateOf(storage, sessionId), { schemaVersion: 1, gameId: 'test-game', state: null, nextRound: { kind: 'paid' } });
});

test('a declared FREE next round: stored, answered by slot.state, then played with NO debit at the LOCKED bet, no XP, the state handed back', async () => {
  let call = 0;
  const asked = fakeService(() => {
    call++;
    if (call === 1) return { win: 300, state: { left: 2 }, next: FREE_AT_0 }; // the trigger, a paid round at level 0
    if (call === 2) return { win: 700, state: { left: 1 }, next: FREE_AT_0 }; // a free round
    return { win: 0, state: {}, next: { kind: 'paid' } }; // the last free round
  });
  const { storage, sessionId } = await aPlayer();

  const trigger = (await spin(storage, sessionId, 0)).body as SpinResult;
  assert.equal(trigger.free, false);
  assert.equal(trigger.balance, OPENING - 1000 + 300);
  assert.deepEqual(trigger.nextRound, FREE_AT_0);
  assert.deepEqual(trigger.state, { left: 2 });
  const s = await stateOf(storage, sessionId);
  assert.deepEqual(s.state, { left: 2 });
  assert.deepEqual(s.nextRound, FREE_AT_0);

  // The client sends level 2 (3,000 coins): ignored, the locked level 0 is played (A77-3).
  const free = await spin(storage, sessionId, 2);
  assert.equal(free.status, 200);
  assert.deepEqual(asked[1], { schemaVersion: 1, betLevel: 0, free: true, state: { left: 2 } });
  const fr = free.body as SpinResult;
  assert.equal(fr.free, true);
  assert.equal(fr.balanceAfterBet, trigger.balance, 'NO debit');
  assert.equal(fr.balance, trigger.balance + 700, 'the win is credited');
  assert.equal(fr.xpGained, 0, 'no XP on a free round (D17)');
  assert.deepEqual(fr.progress, trigger.progress);

  const last = (await spin(storage, sessionId, 0)).body as SpinResult;
  assert.equal(last.free, true);
  assert.deepEqual(last.nextRound, { kind: 'paid' });
  assert.deepEqual(last.state, {}, "a state of {} is the game's to send and is stored as a state");
  const after = await stateOf(storage, sessionId);
  assert.deepEqual(after, { schemaVersion: 1, gameId: 'test-game', state: {}, nextRound: { kind: 'paid' } });

  // The next round is paid again, at the client's level.
  fakeService(() => ({ win: 0 }));
  const paid = (await spin(storage, sessionId, 1)).body as SpinResult;
  assert.equal(paid.free, false);
  assert.equal(paid.balanceAfterBet, last.balance - 2000);
});

test('an existing row with NOTHING declared is reset to no state, next paid (§19.3 step 5.7)', async () => {
  let call = 0;
  fakeService(() => (++call === 1 ? { state: { x: 1 } } : {}));
  const { storage, sessionId, playerId } = await aPlayer();
  await spin(storage, sessionId, 0);
  assert.deepEqual((await storage.gameStates.find(playerId, 'test-game'))?.state, { x: 1 });
  await spin(storage, sessionId, 0);
  const row = await storage.gameStates.find(playerId, 'test-game');
  assert.ok(row !== undefined, 'the row is KEPT (C77-2)');
  assert.equal(row.state, null);
  assert.deepEqual(row.nextRound, { kind: 'paid' });
});

test('CHECK TWICE: another round settles between the decision and the settlement → 409, released, nothing moved', async () => {
  const { storage, sessionId, playerId } = await aPlayer();
  // Give the player a row first, so both tabs read the same version.
  fakeService(() => ({ state: { v: 1 } }));
  await spin(storage, sessionId, 0);
  const balanceBefore = await storage.wallets.balance(playerId);
  const version = (await storage.gameStates.find(playerId, 'test-game'))?.lastRoundId;

  let inner: { status: number; body: unknown } | undefined;
  let once = false;
  fakeService(
    () => ({ win: 0, state: { v: 2 } }),
    async () => {
      if (once) return;
      once = true;
      inner = await spin(storage, sessionId, 0, 'tab-b'); // the second tab, settled while tab A waits on its service
    },
  );
  const outer = await spin(storage, sessionId, 0, 'tab-a');
  assert.equal(inner?.status, 200, 'tab B settled');
  assert.equal(outer.status, 409, "tab A's round was computed from a stale state");
  assert.match((outer.body as { hint: string }).hint, /slot\/test-game\/state/);
  assert.equal(await storage.wallets.balance(playerId), (balanceBefore ?? 0) - 1000, 'only tab B was debited');
  assert.notEqual((await storage.gameStates.find(playerId, 'test-game'))?.lastRoundId, version);
  // Tab A's round was RELEASED: its id is free to be sent again.
  assert.equal(await storage.rounds.find(playerId, 'tab-a'), undefined);
});

test('two tabs, a game with NO row (Synth Run): neither is ever refused 409', async () => {
  const { storage, sessionId, playerId } = await aPlayer();
  let inner: { status: number } | undefined;
  let once = false;
  fakeService(
    () => ({ win: 0 }),
    async () => {
      if (once) return;
      once = true;
      inner = await spin(storage, sessionId, 0, 'b');
    },
  );
  const outer = await spin(storage, sessionId, 0, 'a');
  assert.equal(inner?.status, 200);
  assert.equal(outer.status, 200);
  assert.equal(await storage.wallets.balance(playerId), OPENING - 2000);
});

test('RECOVERY: the same clientRoundId replays the stored result with its state and declaration; GET /round carries them too', async () => {
  fakeService(() => ({ win: 100, state: { left: 8 }, next: FREE_AT_0 }));
  const { storage, sessionId } = await aPlayer();
  const first = await spin(storage, sessionId, 0, 'lost-reply');
  const again = await spin(storage, sessionId, 0, 'lost-reply');
  assert.equal(again.status, 200);
  assert.deepEqual(again.body, first.body);
  assert.deepEqual((again.body as SpinResult).nextRound, FREE_AT_0);
  const q = (await queryRound({ sessionId, clientRoundId: 'lost-reply' }, storage)) as { body: { state: string; result: SpinResult } };
  assert.equal(q.body.state, 'SETTLED');
  assert.deepEqual(q.body.result.state, { left: 8 });
});

for (const [name, reply, why] of [
  ['a malformed next round', { next: { kind: 'free', betLevel: 0 } }, 'no totalBet'],
  ['a free next round at a fractional bet', { next: { kind: 'free', betLevel: 0, totalBet: 10.5 } }, 'not whole coins'],
  ['a next round of an unknown kind', { next: { kind: 'bonus' } }, 'neither paid nor free'],
  ['a state over the size limit', { state: { pad: 'x'.repeat(16_384) } }, 'GAME_STATE_MAX_BYTES'],
] as const) {
  test(`REFUSED: ${name} (${why}) → 502, released, nothing moved, no row`, async () => {
    fakeService(() => reply as Reply);
    const { storage, sessionId, playerId } = await aPlayer();
    const r = await spin(storage, sessionId, 0, 'refused');
    assert.equal(r.status, 502);
    assert.equal(await storage.wallets.balance(playerId), OPENING);
    assert.equal(await storage.gameStates.find(playerId, 'test-game'), undefined);
    assert.equal(await storage.rounds.find(playerId, 'refused'), undefined, 'released');
  });
}

test('REFUSED: a FREE round the service played at a bet other than the locked one → 502, nothing moved', async () => {
  let call = 0;
  fakeService(() => (++call === 1 ? { state: { left: 1 }, next: FREE_AT_0 } : { totalBet: 2000 }));
  const { storage, sessionId, playerId } = await aPlayer();
  await spin(storage, sessionId, 0);
  const before = await storage.wallets.balance(playerId);
  const r = await spin(storage, sessionId, 0, 'wrong-bet');
  assert.equal(r.status, 502);
  assert.equal(await storage.wallets.balance(playerId), before);
  assert.deepEqual((await storage.gameStates.find(playerId, 'test-game'))?.nextRound, FREE_AT_0, 'the free round is still due');
});

test('a FREE round is never refused for funds, even with an empty wallet', async () => {
  let call = 0;
  fakeService(() => (++call === 1 ? { next: { kind: 'free', betLevel: 2, totalBet: 3000 } } : {}));
  const storage = createInMemoryStorage();
  const player = await storage.players.create(3000);
  const session = await storage.sessions.create(player.id, 'http');
  const t = (await spin(storage, session.id, 2)).body as SpinResult;
  assert.equal(t.balance, 0);
  const free = await spin(storage, session.id, 2);
  assert.equal(free.status, 200);
  assert.equal((free.body as SpinResult).free, true);
  const paid = await spin(storage, session.id, 0);
  assert.equal(paid.status, 402, 'the next PAID round is refused as before');
});

test('slot.state: 401 with no session or an unknown one, 404 for a game with no slot service', async () => {
  const { storage, sessionId } = await aPlayer();
  assert.equal((await queryGameState({ gameId: 'test-game', sessionId: null }, storage)).status, 401);
  assert.equal((await queryGameState({ gameId: 'test-game', sessionId: 'nope' }, storage)).status, 401);
  assert.equal((await queryGameState({ gameId: 'no-such-game', sessionId }, storage)).status, 404);
});

test("the in-memory copy of migration 009's CHECKs refuses impossible rows", () => {
  const ok = { playerId: 'p', gameId: 'g', state: null, nextRound: { kind: 'paid' as const } as NextRound, lastRoundId: 'r', createdAt: 1, updatedAt: 2 };
  assert.doesNotThrow(() => checkGameStateRow(ok));
  assert.doesNotThrow(() => checkGameStateRow({ ...ok, nextRound: FREE_AT_0 }));
  for (const [bad, check] of [
    [{ ...ok, gameId: '' }, /game_id <> ''/],
    [{ ...ok, nextRound: { kind: 'free', betLevel: -1, totalBet: 1000 } }, /locked_bet_level >= 0/],
    [{ ...ok, nextRound: { kind: 'free', betLevel: 0, totalBet: 0 } }, /locked_total_bet > 0/],
    [{ ...ok, nextRound: { kind: 'other' } }, /next_round IN/],
    [{ ...ok, createdAt: 3, updatedAt: 2 }, /game_state_times/],
  ] as const) {
    assert.throws(() => checkGameStateRow(bad as never), check);
  }
});
test('THE LEVEL GATE IS NOT ASKED on a free round (Q54 a), and is on every paid one', async () => {
  // A free round owed at a bet the player's level does not open: a later ladder could make it so.
  let gate = 1;
  let call = 0;
  fakeService(() => (++call === 1 ? { next: { kind: 'free', betLevel: 2, totalBet: 3000 } } : { win: 10 }));
  const answers = globalThis.fetch;
  globalThis.fetch = (async (...a: Parameters<typeof fetch>) => {
    const o = (await (await answers(...a)).json()) as Record<string, unknown>;
    return new Response(JSON.stringify({ ...o, minPlayerLevel: gate }), { status: 200 });
  }) as typeof fetch;
  const { storage, sessionId, playerId } = await aPlayer();
  await spin(storage, sessionId, 2);
  gate = 9;
  const free = await spin(storage, sessionId, 2);
  assert.equal(free.status, 200, 'owed, so played');
  assert.equal((free.body as SpinResult).free, true);
  const before = await storage.wallets.balance(playerId);
  const paid = await spin(storage, sessionId, 2);
  assert.equal(paid.status, 403, 'a PAID round at the same bet is refused as before');
  assert.equal(await storage.wallets.balance(playerId), before);
});
