// services/platform/test/gameStatePg.test.ts — STEP 89 (ARCHITECTURE §19.1,
// §19.3; PL-1): migration 009 and the settlement, against a REAL Postgres.
//
// Today: runs ONLY when `RFS_TEST_DATABASE_URL` names a database it may write
// to (a throwaway one: it applies every migration and leaves its rows behind);
// otherwise every test here is SKIPPED, by name, so `pnpm test` needs no
// database. Step 89's record shows it run against a throwaway `postgres:17`
// container. It proves what the in-memory tests cannot:
//   - migration 009 applies, and `game_state`'s CHECKs, keys and foreign key
//     refuse every impossible row (the database's own answer, not a copy);
//   - a FREE round writes `rounds.free = true`, its LOCKED level and bet, and NO
//     debit entry, while the ledger trigger still balances the wallet;
//   - the check-twice 409 under the real row lock;
//   - a paid round of a game with no row (Synth Run) writes no row and `free = false`.
// Later: the same file grows with the table (a later column, a later CHECK).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import pg from 'pg';
import type { NextRound, SlotSpinOutcome, SpinResult } from '@rfs/contracts';

const URL_ = process.env.RFS_TEST_DATABASE_URL;
const skip = URL_ === undefined || URL_ === '' ? 'set RFS_TEST_DATABASE_URL to a THROWAWAY Postgres to run these' : false;

process.env.SLOT_SERVICES = 'test-game=http://slot.invalid';
const { settleSpin } = await import('../dist/slot/spinProxy.js');
const { openPostgresStorage } = await import('../dist/storage/PostgresRepository.js');

type Storage = Awaited<ReturnType<typeof openPostgresStorage>>['storage'];
let storage: Storage;
let db: pg.Pool;
const LADDER = [1000, 2000, 3000];
const FREE_AT_1: NextRound = { kind: 'free', betLevel: 1, totalBet: 2000 };

before(async () => {
  if (skip !== false) return;
  storage = (await openPostgresStorage(URL_ as string)).storage;
  db = new pg.Pool({ connectionString: URL_ });
});
after(async () => {
  if (skip !== false) return;
  await storage.close();
  await db.end();
});

function fakeService(answer: (req: Record<string, unknown>) => { win?: number; state?: unknown; next?: NextRound }, during?: () => Promise<void>): void {
  globalThis.fetch = (async (_i: string | URL | Request, init?: RequestInit) => {
    const req = JSON.parse(String(init?.body)) as Record<string, unknown>;
    if (during !== undefined) await during();
    const r = answer(req);
    const level = req.betLevel as number;
    const outcome: SlotSpinOutcome = {
      schemaVersion: 1, gameId: 'test-game', betLevel: level, totalBet: LADDER[level], minPlayerLevel: 1,
      reelStops: [0, 0, 0, 0, 0], totalWin: r.win ?? 0, events: [], seed: 's', forced: false,
      ...(r.state === undefined ? {} : { state: r.state }),
      ...(r.next === undefined ? {} : { next: r.next }),
    };
    return new Response(JSON.stringify(outcome), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

async function aPlayer(): Promise<{ sessionId: string; playerId: string }> {
  const player = await storage.players.create(50_000);
  const session = await storage.sessions.create(player.id, 'http');
  return { sessionId: session.id, playerId: player.id };
}
let n = 0;
const spin = (sessionId: string, betLevel: number, id = `pg-${String(Date.now())}-${String(++n)}`) =>
  settleSpin({ gameId: 'test-game', sessionId, body: { schemaVersion: 1, clientRoundId: id, betLevel } }, storage) as Promise<{ status: number; body: unknown }>;

test('migration 009 is applied: game_state exists and rounds.free defaults to false', { skip }, async () => {
  const { rows } = await db.query<{ version: string }>("SELECT version FROM schema_migrations WHERE version = '009'");
  assert.equal(rows.length, 1);
  const { rows: cols } = await db.query<{ column_default: string }>(
    "SELECT column_default FROM information_schema.columns WHERE table_name = 'rounds' AND column_name = 'free'",
  );
  assert.equal(cols[0]?.column_default, 'false');
});

test('a paid round in a game with no row (Synth Run): free = false, a debit entry, NO game_state row', { skip }, async () => {
  fakeService(() => ({ win: 0 }));
  const { sessionId, playerId } = await aPlayer();
  const r = await spin(sessionId, 0);
  assert.equal(r.status, 200);
  const roundId = (r.body as SpinResult).roundId;
  const { rows } = await db.query<{ free: boolean }>('SELECT free FROM rounds WHERE round_id = $1', [roundId]);
  assert.equal(rows[0]?.free, false);
  const { rows: e } = await db.query<{ kind: string }>('SELECT kind FROM wallet_entries WHERE round_id = $1', [roundId]);
  assert.deepEqual(e.map((x) => x.kind), ['debit']);
  const { rows: gs } = await db.query('SELECT 1 FROM game_state WHERE player_id = $1', [playerId]);
  assert.equal(gs.length, 0);
});

test('a FREE round: rounds.free = true at the LOCKED level and bet, NO debit entry, the win credited, the ledger balanced', { skip }, async () => {
  let call = 0;
  fakeService(() => (++call === 1 ? { state: { left: 1 }, next: FREE_AT_1 } : { win: 500, state: {}, next: { kind: 'paid' } }));
  const { sessionId, playerId } = await aPlayer();
  const trigger = (await spin(sessionId, 1)).body as SpinResult;
  const { rows: row1 } = await db.query('SELECT state, next_round, locked_bet_level, locked_total_bet, last_round_id FROM game_state WHERE player_id = $1', [playerId]);
  assert.deepEqual(row1[0], { state: { left: 1 }, next_round: 'free', locked_bet_level: 1, locked_total_bet: 2000, last_round_id: trigger.roundId });

  const free = await spin(sessionId, 2); // the client asks for level 2: ignored
  assert.equal(free.status, 200);
  const fr = free.body as SpinResult;
  assert.equal(fr.free, true);
  assert.equal(fr.balanceAfterBet, trigger.balance);
  assert.equal(fr.balance, trigger.balance + 500);
  const { rows } = await db.query<{ free: boolean; bet_level: number; total_bet: number }>('SELECT free, bet_level, total_bet FROM rounds WHERE round_id = $1', [fr.roundId]);
  assert.deepEqual(rows[0], { free: true, bet_level: 1, total_bet: 2000 });
  const { rows: e } = await db.query<{ kind: string }>('SELECT kind FROM wallet_entries WHERE round_id = $1 ORDER BY kind', [fr.roundId]);
  assert.deepEqual(e.map((x) => x.kind), ['credit'], 'no debit entry on a free round');
  const { rows: w } = await db.query<{ balance: number }>('SELECT balance FROM wallets WHERE id = $1', [playerId]);
  assert.equal(Number(w[0]?.balance), fr.balance);
  const { rows: row2 } = await db.query('SELECT state, next_round, locked_bet_level FROM game_state WHERE player_id = $1', [playerId]);
  assert.deepEqual(row2[0], { state: {}, next_round: 'paid', locked_bet_level: null });
});

test('CHECK TWICE under the real row lock: a round settled in between → 409, nothing written for the stale one', { skip }, async () => {
  fakeService(() => ({ state: { v: 1 } }));
  const { sessionId, playerId } = await aPlayer();
  await spin(sessionId, 0);
  let inner: { status: number } | undefined;
  let once = false;
  fakeService(() => ({ state: { v: 2 } }), async () => {
    if (once) return;
    once = true;
    inner = await spin(sessionId, 0, `pg-b-${String(Date.now())}`);
  });
  const outerId = `pg-a-${String(Date.now())}`;
  const outer = await spin(sessionId, 0, outerId);
  assert.equal(inner?.status, 200);
  assert.equal(outer.status, 409);
  const { rows } = await db.query('SELECT 1 FROM rounds WHERE client_round_id = $1', [outerId]);
  assert.equal(rows.length, 0, 'the stale round wrote nothing');
  const { rows: w } = await db.query<{ balance: number }>('SELECT balance FROM wallets WHERE id = $1', [playerId]);
  assert.equal(Number(w[0]?.balance), 50_000 - 2000, 'two debits (the first round and tab B), not three');
});

test("migration 009's constraints refuse every impossible row (the database's own answer)", { skip }, async () => {
  fakeService(() => ({ state: { k: 1 } }));
  const { sessionId, playerId } = await aPlayer();
  const roundId = ((await spin(sessionId, 0)).body as SpinResult).roundId; // a real row, created by the settlement
  const refuse = async (sql: string, params: unknown[], code: string, name?: RegExp) => {
    await assert.rejects(db.query(sql, params), (e: { code?: string; constraint?: string; message: string }) => {
      assert.equal(e.code, code, `${sql} → ${e.code ?? '?'} ${e.message}`);
      if (name !== undefined) assert.match(`${e.constraint ?? ''} ${e.message}`, name);
      return true;
    });
  };
  const upd = (set: string) => `UPDATE game_state SET ${set} WHERE player_id = $1 AND game_id = 'test-game'`;
  await refuse(upd("next_round = 'free'"), [playerId], '23514', /game_state_lock/); // free without a bet
  await refuse(upd('locked_bet_level = 0, locked_total_bet = 1000'), [playerId], '23514', /game_state_lock/); // paid with a bet
  await refuse(upd("next_round = 'free', locked_bet_level = -1, locked_total_bet = 1000"), [playerId], '23514', /locked_bet_level/);
  await refuse(upd("next_round = 'free', locked_bet_level = 0, locked_total_bet = 0"), [playerId], '23514', /locked_total_bet/);
  await refuse(upd("next_round = 'bonus'"), [playerId], '23514', /next_round|game_state_lock/); // breaks both; Postgres names one
  await refuse(upd('created_at = updated_at + 1'), [playerId], '23514', /game_state_times/);
  await refuse(upd("last_round_id = 'r_no_such_round'"), [playerId], '23503'); // the version must be a real round
  const ins = `INSERT INTO game_state (player_id, game_id, state, next_round, last_round_id, created_at, updated_at) VALUES ($1, $2, NULL, 'paid', $3, 1, 1)`;
  await refuse(ins, [playerId, '', roundId], '23514'); // game_id <> ''
  await refuse(ins, [playerId, 'test-game', roundId], '23505', /game_state_key/); // one row per (player, game)
  await refuse(ins, ['00000000-0000-0000-0000-000000000000', 'g', roundId], '23503'); // a real player
});
