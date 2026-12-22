// services/platform/src/storage/PostgresRepository.ts — the step 28
// implementation: the same repositories, durable.
//
// Today: players (step 29; their level and XP, step 30), sessions, wallets,
// settled rounds and fences are rows in Postgres, behind exactly the interfaces `InMemoryRepository.ts`
// implements. `openPostgresStorage` connects, applies the pending numbered
// migrations (`migrate.ts`, step 29), takes this process's lease and sweeps the
// socket sessions of processes whose lease has expired (debt 78, step 29; made
// safe for overlapping processes at step 41, debt 122), and describes what it found. `storage/index.ts`
// chooses between the two implementations on `DATABASE_URL` (step 28's ruling
// 1); nothing outside `src/storage/` can tell which is mounted.
//
// NOTHING OUTSIDE `src/storage/` MAY IMPORT THIS FILE — `storage/index.ts`'s rule.
//
// ---------------------------------------------------------------------------
// STEP 29: THE UNIT OF WORK IS GONE, BECAUSE THE MONEY MOVED INTO `settle`
// ---------------------------------------------------------------------------
//
// Step 28 kept the spin proxy's four calls (`balance`, `debit`, `credit`,
// `settle`) and made them one transaction by holding the debit and credit as
// PENDING money on the session's open round. It assumed every wallet move made
// while a session had a round open belonged to that round (debt 76). Step 29
// put the wallet on the PLAYER, and a player has more than one session — the
// RECONNECT's beside the dropped one's, or two tabs — so one session's pending
// money was invisible to the other's affordability check. The owner chose the
// alternative step 28 recorded (Q3): `rounds.settle` carries `totalBet` and
// `totalWin`, and does the debit, the credit, the round and its ledger entries
// in ONE transaction. The debit is a GUARDED update —
//
//     UPDATE wallets SET balance = balance - bet + win
//      WHERE id = player AND balance >= bet RETURNING balance
//
// — so "can this player afford it?" is answered by the database, under the
// wallet row's lock, at the moment the money moves. Two sessions of one player
// settling at once are serialised by that lock and nothing else. There is no
// pending state anywhere, and no per-session serialisation in this process.
//
// What still lives in the process: an OPEN round (step 28's ruling Q2 — OPEN
// means "a live process is settling this", which no row can mean), and a
// per-(player, id) lock so `reserve` and `fence` on one id never interleave.
//
// The process serialises; the DATABASE refuses. Every guarantee is also a
// constraint (`migrations/001_schema.sql`, re-keyed by `002_players.sql`).
import { fileURLToPath } from 'node:url';

import pg from 'pg';

import { createLogger, rid } from '@rfs/server-log';

import { INSTANCE_LEASE_MS, INSTANCE_RENEW_MS } from '../config.js';
import type { Standing } from '../levels.js';

import { migrate } from './migrate.js';
import type { NextRound } from '@rfs/contracts';
import type {
  Coins,
  GameStateRepository,
  GameStateRow,
  NewRound,
  Player,
  PlayerRepository,
  RetireOutcome,
  RoundFinding,
  RoundRecord,
  RoundRepository,
  RoundReservation,
  RoundSettleOutcome,
  RoundSettlement,
  Session,
  SessionRepository,
  Storage,
  Transport,
  WalletRepository,
} from './Repository.js';
import { shortKey } from '../secrets.js'; // step 49: thrown messages carry no whole key

const log = createLogger('platform');

/**
 * BIGINT comes back from `pg` as a STRING by default, because a JavaScript
 * number cannot hold every int8. Money here is whole coins under §9.3's ceiling,
 * so a Number is exact — and a value past MAX_SAFE_INTEGER is refused loudly
 * rather than rounded, the same standard as §9.3's own assertion.
 */
pg.types.setTypeParser(20, (text: string) => {
  const n = Number(text);
  if (!Number.isSafeInteger(n)) {
    throw new Error(`storage: a BIGINT of ${text} is not a safe integer — §9.3's ceiling should make this impossible.`);
  }
  return n;
});

/** The platform's name in `pg_stat_activity` — the pool tests count connections by it. */
export const APPLICATION_NAME = 'rfs-platform';

/** Every table the platform needs after the migrations, or it refuses to start. */
const TABLES = ['schema_migrations', 'players', 'sessions', 'wallets', 'rounds', 'wallet_entries', 'fences', 'platform_instances', 'game_state'];

/** STEP 89: a `game_state` row as `pg` returns it (`json` parsed, `bigint` a Number by the parser above). */
interface GameStateDbRow {
  player_id: string;
  game_id: string;
  state: unknown;
  next_round: 'paid' | 'free';
  locked_bet_level: number | null;
  locked_total_bet: number | null;
  last_round_id: string;
  created_at: number;
  updated_at: number;
}

function toGameState(row: GameStateDbRow): GameStateRow {
  const nextRound: NextRound =
    row.next_round === 'free' && row.locked_bet_level !== null && row.locked_total_bet !== null
      ? { kind: 'free', betLevel: row.locked_bet_level, totalBet: row.locked_total_bet }
      : { kind: 'paid' };
  return {
    playerId: row.player_id,
    gameId: row.game_id,
    state: row.state ?? null,
    nextRound,
    lastRoundId: row.last_round_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** A round this process is settling. Never a row; see the header. */
interface OpenRound {
  readonly record: RoundRecord;
}

interface RoundRow {
  round_id: string;
  player_id: string;
  session_id: string;
  client_round_id: string;
  game_id: string;
  bet_level: number;
  opened_at: number;
  settled_at: number;
  total_bet: number;
  seed: string | null;
  forced_offsets: number[] | null;
  result: RoundRecord['result'];
}

function toRecord(row: RoundRow): RoundRecord {
  return {
    clientRoundId: row.client_round_id,
    roundId: row.round_id,
    playerId: row.player_id,
    sessionId: row.session_id,
    gameId: row.game_id,
    betLevel: row.bet_level,
    state: 'SETTLED',
    openedAt: row.opened_at,
    settledAt: row.settled_at,
    totalBet: row.total_bet,
    seed: row.seed,
    forcedOffsets: row.forced_offsets,
    result: row.result,
  };
}

/** One object holds the pool and the in-process state; the repositories are views of it. */
class PostgresStorage {
  readonly pool: pg.Pool;
  /** STEP 41: this process's row in `platform_instances`; every session it opens carries it. */
  readonly instanceId = crypto.randomUUID();
  /** OPEN rounds, keyed like the in-memory `#rounds`: player + NUL + clientRoundId. */
  readonly #open = new Map<string, OpenRound>();
  /** Per-(player, clientRoundId) mutex: `reserve` and `fence` on one id never interleave. */
  readonly #idLocks = new Map<string, Promise<unknown>>();

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  static key(playerId: string, clientRoundId: string): string {
    return `${playerId}\u0000${clientRoundId}`;
  }

  /** Run `work` with the (player, id) lock held. A chain of promises; nothing is ever polled. */
  async withIdLock<T>(playerId: string, clientRoundId: string, work: () => Promise<T>): Promise<T> {
    const key = PostgresStorage.key(playerId, clientRoundId);
    const before = this.#idLocks.get(key) ?? Promise.resolve();
    const mine = before.then(work, work);
    const tail = mine.catch(() => undefined);
    this.#idLocks.set(key, tail);
    try {
      return await mine;
    } finally {
      if (this.#idLocks.get(key) === tail) this.#idLocks.delete(key);
    }
  }

  async tx<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const out = await work(client);
      await client.query('COMMIT');
      return out;
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  openRound(playerId: string, clientRoundId: string): OpenRound | undefined {
    return this.#open.get(PostgresStorage.key(playerId, clientRoundId));
  }

  begin(record: RoundRecord): void {
    this.#open.set(PostgresStorage.key(record.playerId, record.clientRoundId), { record });
  }

  end(playerId: string, clientRoundId: string): void {
    this.#open.delete(PostgresStorage.key(playerId, clientRoundId));
  }

  /**
   * STEP 47: is any round of this player OPEN in this process — reserved and
   * not yet settled or released? `retire` refuses while one is. A round OPEN in
   * ANOTHER process (two overlapping deployments) is not visible here; for that
   * case `settle` refuses a retired player under the row lock instead.
   */
  hasOpenRound(playerId: string): boolean {
    const prefix = `${playerId}\u0000`;
    for (const key of this.#open.keys()) if (key.startsWith(prefix)) return true;
    return false;
  }
}

class PostgresPlayerRepository implements PlayerRepository {
  readonly #s: PostgresStorage;

  constructor(s: PostgresStorage) {
    this.#s = s;
  }

  /** The player and its wallet in ONE transaction: no crash can leave one without the other. */
  async create(opening: Coins): Promise<Player> {
    const id = crypto.randomUUID();
    const createdAt = Date.now();
    const number = await this.#s.tx(async (c) => {
      // STEP 46: the DATABASE picks the number (`006_player_numbers.sql`, an
      // identity column), so fifty players created at once are serialised by
      // the sequence and never by this process. The column list is unchanged
      // from step 29, which is what keeps 006 safe for old code too.
      const { rows } = await c.query<{ number: number }>(
        'INSERT INTO players (id, created_at) VALUES ($1, $2) RETURNING number',
        [id, createdAt],
      );
      // A player's wallet has the PLAYER's id as its own (`wallets_player_is_id`).
      await c.query('INSERT INTO wallets (id, player_id, opening, balance) VALUES ($1, $1, $2, $2)', [id, opening]);
      const assigned = rows[0]?.number;
      if (assigned === undefined) throw new Error('storage: INSERT … RETURNING number returned no row');
      return assigned;
    });
    return { id, number, createdAt, name: null, avatar: null };
  }

  async find(id: string): Promise<Player | undefined> {
    if (!UUID.test(id)) return undefined;
    // STEP 47: ACTIVE players only. A retired player's secret key is answered
    // exactly as an unknown one, so the browser that kept it gets a new guest.
    const { rows } = await this.#s.pool.query<{ id: string; number: number; created_at: number; name: string | null; avatar: number | null }>(
      "SELECT id, number, created_at, name, avatar FROM players WHERE id = $1 AND status = 'active'", // step 53: avatar
      [id],
    );
    const row = rows[0];
    return row === undefined ? undefined : { id: row.id, number: row.number, createdAt: row.created_at, name: row.name, avatar: row.avatar };
  }

  /** Step 31. `players_name_shape` refuses what `checkPlayerName` should already have refused. */
  async rename(id: string, name: string): Promise<boolean> {
    if (!UUID.test(id)) return false;
    const { rowCount } = await this.#s.pool.query('UPDATE players SET name = $2 WHERE id = $1', [id, name]);
    return (rowCount ?? 0) > 0;
  }

  /** Step 53. `players_avatar_range` refuses what `isAvatar` should already have refused. */
  async setAvatar(id: string, avatar: number): Promise<boolean> {
    if (!UUID.test(id)) return false;
    const { rowCount } = await this.#s.pool.query('UPDATE players SET avatar = $2 WHERE id = $1', [id, avatar]);
    return (rowCount ?? 0) > 0;
  }

  /**
   * STEP 47 — DELETE ACCOUNT, as ONE transaction, the player row LOCKED FIRST
   * (`FOR UPDATE`) — the order `settle` takes it in, so the two serialise on it
   * and never deadlock. Under the lock: refuse if a round of this player is OPEN
   * in this process; otherwise mark the row deleted, end every session of the
   * player and the fences those sessions wrote. Nothing is erased: the name, the
   * number, the rounds and the ledger rows all stay (migration 007).
   */
  async retire(id: string): Promise<RetireOutcome> {
    if (!UUID.test(id)) return { retired: false, reason: 'unknown' };
    const at = Date.now();
    const out = await this.#s.tx(async (c) => {
      const { rows } = await c.query<{ number: number }>(
        "SELECT number FROM players WHERE id = $1 AND status = 'active' FOR UPDATE",
        [id],
      );
      const row = rows[0];
      if (row === undefined) return { retired: false, reason: 'unknown' } as const;
      if (this.#s.hasOpenRound(id)) return { retired: false, reason: 'unfinished' } as const;
      // Both columns in ONE statement: `players_status_shape` refuses either alone.
      await c.query("UPDATE players SET status = 'deleted', deleted_at = $2 WHERE id = $1", [id, at]);
      const ended = await c.query<{ id: string }>(
        'UPDATE sessions SET released_at = $2 WHERE player_id = $1 AND released_at IS NULL RETURNING id',
        [id, at],
      );
      const sessions = ended.rows.map((r) => r.id);
      const fences = await deleteFencesOf(c, sessions);
      return { retired: true, number: row.number, sessions, fences } as const;
    });
    if (!out.retired) return out;
    if (out.fences.length > 0) log.round(() => `fences · ${String(out.fences.length)} removed with the sessions of retired player ${String(out.number)}`);
    return { retired: true, number: out.number, sessions: out.sessions };
  }

  /** Step 30. Committed only — a standing moves inside `settle`'s transaction and nowhere else. */
  async standing(id: string): Promise<Standing | undefined> {
    if (!UUID.test(id)) return undefined;
    const { rows } = await this.#s.pool.query<Standing>('SELECT level, xp FROM players WHERE id = $1', [id]);
    return rows[0];
  }
}

class PostgresSessionRepository implements SessionRepository {
  readonly #s: PostgresStorage;

  constructor(s: PostgresStorage) {
    this.#s = s;
  }

  async create(playerId: string, transport: Transport): Promise<Session> {
    const session: Session = { id: crypto.randomUUID(), openedAt: Date.now(), playerId };
    await this.#s.pool.query(
      // STEP 41: `instance_id` names the process holding the session, so a sweep
      // run by ANOTHER process can tell whether this one is still alive.
      'INSERT INTO sessions (id, opened_at, player_id, transport, instance_id) VALUES ($1, $2, $3, $4, $5)',
      [session.id, session.openedAt, playerId, transport, this.#s.instanceId],
    );
    return session;
  }

  async find(id: string): Promise<Session | undefined> {
    // A string that is not a UUID is not a session — answered as "unknown", the
    // same 401 the in-memory Map gives, rather than letting Postgres throw.
    if (!UUID.test(id)) return undefined;
    const { rows } = await this.#s.pool.query<{ id: string; opened_at: number; player_id: string }>(
      'SELECT id, opened_at, player_id FROM sessions WHERE id = $1 AND released_at IS NULL AND player_id IS NOT NULL',
      [id],
    );
    const row = rows[0];
    return row === undefined ? undefined : { id: row.id, openedAt: row.opened_at, playerId: row.player_id };
  }

  /**
   * MARKED, NOT DELETED (step 28's report (c)), and in the SAME transaction the
   * fences this session wrote go (debt 55's rule). STEP 29: nothing else. The
   * wallet is the player's and is not touched.
   */
  async release(id: string): Promise<void> {
    if (!UUID.test(id)) return;
    const removed = await this.#s.tx(async (c) => {
      await c.query('UPDATE sessions SET released_at = $2 WHERE id = $1 AND released_at IS NULL', [id, Date.now()]);
      return deleteFencesOf(c, [id]);
    });
    for (const fenced of removed) {
      log.round(() => `[${rid(fenced)}] fence removed · the session that wrote it (${id.slice(0, 8)}) was released`);
    }
    if (removed.length > 0) log.round(() => `fences · ${String(removed.length)} removed with session ${id.slice(0, 8)}`);
  }

  /** STEP 49: released, and its player retired — the one query a 401 needs to say why. */
  async endedByRetirement(id: string): Promise<boolean> {
    if (!UUID.test(id)) return false;
    const { rowCount } = await this.#s.pool.query(
      "SELECT 1 FROM sessions s JOIN players p ON p.id = s.player_id WHERE s.id = $1 AND s.released_at IS NOT NULL AND p.status = 'deleted'",
      [id],
    );
    return (rowCount ?? 0) > 0;
  }
}

/** Delete the fences these sessions wrote; return their ids. Used by `release` and by the boot sweep. */
async function deleteFencesOf(c: pg.PoolClient, sessionIds: readonly string[]): Promise<string[]> {
  if (sessionIds.length === 0) return [];
  const { rows } = await c.query<{ client_round_id: string }>(
    'DELETE FROM fences WHERE asking_session_id = ANY($1::uuid[]) RETURNING client_round_id',
    [sessionIds],
  );
  return rows.map((r) => r.client_round_id);
}

class PostgresWalletRepository implements WalletRepository {
  readonly #s: PostgresStorage;

  constructor(s: PostgresStorage) {
    this.#s = s;
  }

  /** The player's wallet's balance. Committed money only — there is no pending money any more. */
  async balance(playerId: string): Promise<Coins | undefined> {
    if (!UUID.test(playerId)) return undefined;
    const { rows } = await this.#s.pool.query<{ balance: number }>(
      'SELECT balance FROM wallets WHERE id = $1 AND player_id = $1',
      [playerId],
    );
    return rows[0]?.balance;
  }
}

class PostgresRoundRepository implements RoundRepository {
  readonly #s: PostgresStorage;

  constructor(s: PostgresStorage) {
    this.#s = s;
  }

  /**
   * THE TEST-AND-SET, under the (player, id) lock. OPEN in this process → that;
   * fenced → refused; settled → the record (the replay — from ANY session of
   * the player, since step 29). Otherwise open it in this process.
   */
  reserve(round: NewRound): Promise<RoundReservation> {
    return this.#s.withIdLock(round.playerId, round.clientRoundId, async () => {
      const open = this.#s.openRound(round.playerId, round.clientRoundId);
      if (open !== undefined) return { created: false, round: open.record };
      const fenced = await this.#s.pool.query(
        'SELECT 1 FROM fences WHERE player_id = $1 AND client_round_id = $2',
        [round.playerId, round.clientRoundId],
      );
      if ((fenced.rowCount ?? 0) > 0) return { created: false, fenced: true };
      const settled = await this.#settledRow(round.playerId, round.clientRoundId);
      if (settled !== undefined) return { created: false, round: settled };
      const record: RoundRecord = {
        ...round,
        state: 'OPEN',
        openedAt: Date.now(),
        settledAt: null,
        totalBet: null,
        seed: null,
        result: null,
      };
      this.#s.begin(record);
      return { created: true, round: record };
    });
  }

  async find(playerId: string, clientRoundId: string): Promise<RoundRecord | undefined> {
    return this.#s.openRound(playerId, clientRoundId)?.record ?? (await this.#settledRow(playerId, clientRoundId));
  }

  /**
   * ONE TRANSACTION: the gate, the guarded debit-and-credit, the XP, the round,
   * its ledger entries. The database checks the ledger at COMMIT
   * (`wallet_matches_ledger`). Nothing is visible until all of it is. A locked
   * bet or a wallet that cannot cover it writes NOTHING and answers `settled:
   * false` — the round stays OPEN in this process for the caller to release.
   *
   * STEP 30 — THE PLAYER ROW IS LOCKED FIRST (`FOR UPDATE`), and that is the
   * order in every settlement, so two sessions of one player settling at once
   * queue on the player row and never deadlock on the wallet. The level read
   * under that lock is the one the gate is checked against, and the one `award`
   * advances — so a level-up in one session is seen by the other's gate, and no
   * two settlements can both add XP to the same starting point.
   */
  async settle(playerId: string, clientRoundId: string, settlement: RoundSettlement): Promise<RoundSettleOutcome> {
    const open = this.#s.openRound(playerId, clientRoundId);
    if (open === undefined) {
      throw new Error(`rounds: no OPEN round '${clientRoundId}' for player '${shortKey(playerId)}'.`);
    }
    const settledAt = Date.now();
    const r = open.record;
    const { totalBet, totalWin } = settlement;
    // A THROW below means the transaction rolled back: nothing was written and
    // no money moved. The round is left in `#open`, so this process keeps
    // answering OPEN for it — it can say no more.
    const outcome = await this.#s.tx(async (c): Promise<RoundSettleOutcome> => {
      // STEP 30 · 1 — the player's standing, LOCKED for the rest of the act.
      const locked = await c.query<Standing & { status: string }>('SELECT level, xp, status FROM players WHERE id = $1 FOR UPDATE', [playerId]);
      const row = locked.rows[0];
      if (row === undefined) throw new Error(`rounds: player '${shortKey(playerId)}' does not exist to settle for.`);
      // STEP 47 — A RETIRED ACCOUNT TAKES NO MONEY, checked first, under the
      // lock `retire` also takes. Nothing has been written; COMMIT is a no-op.
      if (row.status !== 'active') return { settled: false, refused: 'retired' };
      // STEP 89 · §19.3 step 5.2 — THE GAME'S ROW, LOCKED SECOND (players →
      // game_state → wallets, C77-9), and THE RE-CHECK: it must still be the
      // version the decision read before the slot service was called. Every
      // settlement of this player queues on the player row above, so two
      // rounds that both read "no row" cannot both insert one: the second sees
      // the first's row here. Synth Run never has a row and expects none.
      const gs = settlement.gameState;
      let stateRow: { last_round_id: string } | undefined;
      if (gs !== undefined) {
        const found = await c.query<{ last_round_id: string }>(
          'SELECT last_round_id FROM game_state WHERE player_id = $1 AND game_id = $2 FOR UPDATE',
          [playerId, gs.gameId],
        );
        stateRow = found.rows[0];
        if ((stateRow?.last_round_id ?? null) !== gs.expectedVersion) return { settled: false, refused: 'stateChanged' };
      }
      const before: Standing = { level: row.level, xp: row.xp };
      // STEP 30 · 2 — THE GATE, before any money: a locked bet is refused
      // whatever the wallet holds. Nothing has been written; COMMIT is a no-op.
      if (gs?.free !== true && before.level < settlement.minPlayerLevel) {
        return { settled: false, refused: 'locked', level: before.level };
      }
      // STEP 89 · §19.3 step 5.4 — a FREE round debits nothing (so it can never
      // be refused for funds) and is still credited its win.
      const free = gs?.free === true;
      const debit = free ? 0 : totalBet;
      const moved = await c.query<{ balance: number }>(
        'UPDATE wallets SET balance = balance - $2 + $3 WHERE id = $1 AND player_id = $1 AND balance >= $2 RETURNING balance',
        [playerId, debit, totalWin],
      );
      const after = moved.rows[0];
      if (after === undefined) {
        // Nothing was written: the UPDATE matched no row. Commit is a no-op.
        const { rows } = await c.query<{ balance: number }>('SELECT balance FROM wallets WHERE id = $1 AND player_id = $1', [playerId]);
        const held = rows[0];
        if (held === undefined) throw new Error(`rounds: player '${shortKey(playerId)}' has no wallet to settle into.`);
        return { settled: false, refused: 'funds', balance: held.balance };
      }
      // STEP 30 · 3 — THE XP, in the same transaction as the money (ruling 2).
      // `advance` is pure (`levels.ts`'s `award`); this writes what it returns.
      const standing = settlement.advance(before);
      await c.query('UPDATE players SET level = $2, xp = $3 WHERE id = $1', [playerId, standing.level, standing.xp]);
      // The payload embeds both balances and the standing either side; they
      // exist only now, inside the act.
      const result = settlement.result(
        { balanceAfterBet: after.balance - totalWin, balance: after.balance },
        { before, after: standing },
      );
      // STEP 89: a free round records its LOCKED level and bet (`totalBet` is the
      // locked bet, checked by the proxy) and `free = true` (§19.1).
      const betLevel = gs?.betLevel ?? r.betLevel;
      await c.query(
        `INSERT INTO rounds (round_id, player_id, session_id, client_round_id, game_id, bet_level, opened_at, settled_at,
                             total_bet, seed, forced_offsets, result, free)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::json, $12::json, $13)`,
        [
          r.roundId, playerId, r.sessionId, clientRoundId, r.gameId, betLevel, r.openedAt, settledAt,
          totalBet, settlement.seed,
          r.forcedOffsets === null ? null : JSON.stringify(r.forcedOffsets),
          // The exact text the reply is made of. JSON (not JSONB) keeps it.
          JSON.stringify(result),
          free,
        ],
      );
      // STEP 89: a free round has NO debit entry (§19.1); `amount > 0` would refuse a 0 anyway.
      if (!free) {
        await c.query("INSERT INTO wallet_entries (round_id, wallet_id, kind, amount) VALUES ($1, $2, 'debit', $3)", [r.roundId, playerId, totalBet]);
      }
      if (totalWin > 0) {
        await c.query("INSERT INTO wallet_entries (round_id, wallet_id, kind, amount) VALUES ($1, $2, 'credit', $3)", [r.roundId, playerId, totalWin]);
      }
      // STEP 89 · §19.3 step 5.7 — THE GAME'S ROW, in the same transaction, AFTER
      // the round it names (its foreign key). Declared → upsert; an existing row
      // with nothing declared → reset to no state, next paid; no row and nothing
      // declared → nothing (Synth Run). The table's CHECKs refuse an impossible
      // row, which rolls the whole act back: no money moves.
      if (gs !== undefined && gs.declared) {
        const n = gs.next;
        await c.query(
          `INSERT INTO game_state (player_id, game_id, state, next_round, locked_bet_level, locked_total_bet, last_round_id, created_at, updated_at)
           VALUES ($1, $2, $3::json, $4, $5, $6, $7, $8, $8)
           ON CONFLICT (player_id, game_id) DO UPDATE SET
             state = EXCLUDED.state, next_round = EXCLUDED.next_round, locked_bet_level = EXCLUDED.locked_bet_level,
             locked_total_bet = EXCLUDED.locked_total_bet, last_round_id = EXCLUDED.last_round_id, updated_at = EXCLUDED.updated_at`,
          [
            playerId, gs.gameId,
            gs.state === null || gs.state === undefined ? null : JSON.stringify(gs.state),
            n.kind, n.kind === 'free' ? n.betLevel : null, n.kind === 'free' ? n.totalBet : null,
            r.roundId, settledAt,
          ],
        );
      } else if (gs !== undefined && stateRow !== undefined) {
        await c.query(
          `UPDATE game_state SET state = NULL, next_round = 'paid', locked_bet_level = NULL, locked_total_bet = NULL,
                  last_round_id = $3, updated_at = $4
            WHERE player_id = $1 AND game_id = $2`,
          [playerId, gs.gameId, r.roundId, settledAt],
        );
      }
      return {
        settled: true,
        round: { ...r, betLevel, state: 'SETTLED', settledAt, totalBet, seed: settlement.seed, result },
      };
    });
    if (outcome.settled) this.#s.end(playerId, clientRoundId);
    return outcome;
  }

  async release(playerId: string, clientRoundId: string): Promise<void> {
    if (this.#s.openRound(playerId, clientRoundId) === undefined && (await this.#settledRow(playerId, clientRoundId)) !== undefined) {
      throw new Error(
        `rounds: refusing to release round '${clientRoundId}', which is SETTLED. ` +
          'Only a round that never reached the maths may be released.',
      );
    }
    this.#s.end(playerId, clientRoundId);
  }

  /** The (player, id) read (debt 73), under the same lock as `reserve` so neither lands in the other's middle. */
  fence(playerId: string, askingSessionId: string, clientRoundId: string): Promise<RoundFinding> {
    return this.#s.withIdLock(playerId, clientRoundId, async () => {
      const open = this.#s.openRound(playerId, clientRoundId);
      if (open !== undefined) return { found: true, round: open.record };
      const settled = await this.#settledRow(playerId, clientRoundId);
      if (settled !== undefined) return { found: true, round: settled };
      // The latest asker owns the fence's lifetime (the in-memory Map's `set` does the same).
      await this.#s.pool.query(
        `INSERT INTO fences (player_id, client_round_id, asking_session_id, fenced_at) VALUES ($1, $2, $3, $4)
         ON CONFLICT (player_id, client_round_id) DO UPDATE SET asking_session_id = EXCLUDED.asking_session_id, fenced_at = EXCLUDED.fenced_at`,
        [playerId, clientRoundId, askingSessionId, Date.now()],
      );
      return { found: false };
    });
  }

  /** `wallet_id` is the player for every post-29 round, and is what `rounds_once` indexes. */
  async #settledRow(playerId: string, clientRoundId: string): Promise<RoundRecord | undefined> {
    if (!UUID.test(playerId)) return undefined;
    const { rows } = await this.#s.pool.query<RoundRow>(
      'SELECT * FROM rounds WHERE wallet_id = $1 AND client_round_id = $2',
      [playerId, clientRoundId],
    );
    const row = rows[0];
    return row === undefined ? undefined : toRecord(row);
  }
}

/** STEP 89 (§19.2): a plain read, no lock. Written only by `rounds.settle`. */
class PostgresGameStateRepository implements GameStateRepository {
  readonly #s: PostgresStorage;

  constructor(s: PostgresStorage) {
    this.#s = s;
  }

  async find(playerId: string, gameId: string): Promise<GameStateRow | undefined> {
    if (!UUID.test(playerId)) return undefined;
    const { rows } = await this.#s.pool.query<GameStateDbRow>(
      'SELECT * FROM game_state WHERE player_id = $1 AND game_id = $2',
      [playerId, gameId],
    );
    const row = rows[0];
    return row === undefined ? undefined : toGameState(row);
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Connect, apply the pending migrations in one transaction, check every table
 * is there, sweep the socket sessions a dead process left open, and hand back
 * the repositories. Throws — loudly, with what to do — if any of that fails;
 * `storage/index.ts` turns the throw into a refusal to start.
 */
export async function openPostgresStorage(databaseUrl: string): Promise<{ storage: Storage; describe: string }> {
  const migrationsDir = fileURLToPath(new URL('../../src/storage/migrations/', import.meta.url));

  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10, application_name: APPLICATION_NAME });
  // An idle client whose server went away emits 'error'; unhandled, it would
  // crash the process. Logged, and the pool replaces the client on next use.
  pool.on('error', (error) => {
    log.error('[platform] storage: an idle database connection failed:', error.message);
  });

  let recorded: readonly string[] = [];
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('rfs:schema'))");
      const report = await migrate(client, migrationsDir, (version, line) => {
        log.boot(() => `migration ${version} · ${line}`);
      });
      recorded = report.recorded;
      const { rows } = await client.query<{ name: string; present: boolean }>(
        'SELECT t AS name, to_regclass(t) IS NOT NULL AS present FROM unnest($1::text[]) AS t',
        [TABLES],
      );
      const absent = rows.filter((r) => !r.present).map((r) => r.name);
      if (absent.length > 0) throw new Error(`the migrations applied but these tables are absent: ${absent.join(', ')}`);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    await pool.end().catch(() => undefined);
    throw new Error(
      `storage: could not open Postgres at ${redact(databaseUrl)} and apply ${migrationsDir}: ` +
        `${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const s = new PostgresStorage(pool);
  // STEP 41: THE LEASE FIRST, THEN THE SWEEP. This process's own row exists
  // before any sweep runs, so no sweep — this one or another process's — can
  // read this process as dead. Then the renewal runs for as long as the process
  // does; `unref` so it never holds a stopping process open.
  await renewLease(s);
  const swept = await sweepOrphanedSockets(s);
  const renewal = setInterval(() => {
    void renewLease(s)
      .then(() => sweepOrphanedSockets(s))
      .catch((error: unknown) => {
        log.error('[platform] storage: the instance lease could not be renewed:', error instanceof Error ? error.message : String(error));
      });
  }, INSTANCE_RENEW_MS).unref();

  const { rows: [counts] } = await pool.query<{ players: number; retired: number; sessions: number; http_open: number; socket_open: number; rounds: number; fences: number }>(
    // STEP 47: RETIRED players are left out of the player count, and said apart.
    `SELECT (SELECT count(*) FROM players WHERE status = 'active')::bigint AS players,
            (SELECT count(*) FROM players WHERE status = 'deleted')::bigint AS retired,
            (SELECT count(*) FROM sessions)::bigint AS sessions,
            (SELECT count(*) FROM sessions WHERE released_at IS NULL AND transport = 'http')::bigint AS http_open,
            (SELECT count(*) FROM sessions WHERE released_at IS NULL AND transport = 'socket')::bigint AS socket_open,
            (SELECT count(*) FROM rounds)::bigint AS rounds,
            (SELECT count(*) FROM fences)::bigint AS fences`,
  );
  return {
    storage: {
      players: new PostgresPlayerRepository(s),
      sessions: new PostgresSessionRepository(s),
      wallets: new PostgresWalletRepository(s),
      rounds: new PostgresRoundRepository(s),
      gameStates: new PostgresGameStateRepository(s),
      // STEP 62 (debt 122): the end of a graceful shutdown. The renewal stops
      // first, so no renewal runs on an ended pool. The lease row is left to
      // expire as a killed process's would: this process's sockets were all
      // released before this is called, so another process's sweep finds none.
      close: async () => {
        clearInterval(renewal);
        await pool.end();
      },
    },
    describe:
      `postgres ${redact(databaseUrl)} · migrations ${recorded.join(', ')} · ` +
      `found ${String(counts?.players ?? 0)} player(s) (${String(counts?.retired ?? 0)} retired account(s) kept, not counted), ${String(counts?.sessions ?? 0)} session(s) ` +
      `(not released: ${String(counts?.http_open ?? 0)} http, ${String(counts?.socket_open ?? 0)} socket), ` +
      `${String(counts?.rounds ?? 0)} settled round(s), ${String(counts?.fences ?? 0)} fence(s) — they survived the last process · ` +
      `swept ${String(swept.sessions)} socket session(s) of process(es) whose lease had expired, and ${String(swept.fences)} fence(s) with them · ` +
      `this process is instance ${s.instanceId.slice(0, 8)}, lease ${INSTANCE_LEASE_MS.toLocaleString('en-US')} ms renewed every ${INSTANCE_RENEW_MS.toLocaleString('en-US')} ms`,
  };
}

/**
 * DEBT 78's RULE (owner's Q4, step 29): a fence lives while the session that
 * wrote it does — step 28's rule, kept — and a SOCKET session cannot outlive
 * the process that held its socket. Step 29 released, at boot, EVERY unreleased
 * socket session, on the premise that it "belonged to a process that died
 * without running its close handler (`kill -9`)". HTTP sessions are not swept:
 * an HTTP page can still be holding one, and nothing ends it.
 *
 * STEP 41 (debt 122): THAT PREMISE WAS FALSE ON RAILWAY. A new deployment boots
 * while the old one still serves its sockets, so the boot sweep released live
 * players' sessions (step 40 measured "swept 1" with a game connected). The rule
 * now: a socket session is released only when the process that opened it is
 * PROVABLY gone — its `platform_instances` lease has expired, or its row has
 * already been deleted by an earlier sweep. The sweep runs at boot and at every
 * renewal, so a `kill -9`'d process's sockets are released within about one
 * lease plus one renewal interval, with or without another boot.
 *
 * NOT SWEPT: a session whose `instance_id` is NULL — opened by pre-41 code,
 * whose process nothing can prove gone (migration 005's note). Expired instance
 * rows are deleted after their sessions are released, in the same transaction.
 */
async function sweepOrphanedSockets(s: PostgresStorage): Promise<{ sessions: number; fences: number }> {
  const at = Date.now();
  const out = await s.tx(async (c) => {
    const { rows } = await c.query<{ id: string }>(
      `UPDATE sessions SET released_at = $1
        WHERE released_at IS NULL AND transport = 'socket' AND instance_id IS NOT NULL
          AND instance_id NOT IN (SELECT id FROM platform_instances WHERE lease_until >= ${DB_NOW_MS})
        RETURNING id`,
      [at],
    );
    const ids = rows.map((r) => r.id);
    const fences = await deleteFencesOf(c, ids);
    await c.query(`DELETE FROM platform_instances WHERE lease_until < ${DB_NOW_MS}`);
    return { ids, fences };
  });
  for (const id of out.ids) {
    log.socket(() => `SWEPT · session ${id.slice(0, 8)} belonged to a process whose lease expired (its close handler never ran) · released now`);
  }
  return { sessions: out.ids.length, fences: out.fences.length };
}

/** The database's clock in ms — one clock for every process's lease, so no two machines must agree. */
const DB_NOW_MS = '(extract(epoch from clock_timestamp()) * 1000)::bigint';

/**
 * STEP 41: take or renew this process's lease. An UPSERT, so a process whose row
 * an earlier sweep deleted (it stalled longer than its lease and was read as
 * dead) simply takes a new one; its released sessions stay released and those
 * players reconnect — the cost of a stall longer than the lease, never money.
 */
async function renewLease(s: PostgresStorage): Promise<void> {
  await s.pool.query(
    `INSERT INTO platform_instances (id, started_at, lease_until) VALUES ($1, ${DB_NOW_MS}, ${DB_NOW_MS} + $2)
     ON CONFLICT (id) DO UPDATE SET lease_until = ${DB_NOW_MS} + $2`,
    [s.instanceId, INSTANCE_LEASE_MS],
  );
}

/** The URL without its password: a boot line is not a place for a credential. */
function redact(url: string): string {
  try {
    const u = new URL(url);
    if (u.password !== '') u.password = '***';
    return u.toString();
  } catch {
    return '(an unparseable DATABASE_URL)';
  }
}
