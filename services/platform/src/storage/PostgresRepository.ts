// services/platform/src/storage/PostgresRepository.ts — the step 28
// implementation: the same three repositories, durable.
//
// Today: sessions, wallets, settled rounds and fences are rows in Postgres
// (`schema.sql`, applied by `openPostgresStorage` at startup), behind exactly the
// interfaces `InMemoryRepository.ts` implements. `storage/index.ts` chooses
// between the two on `DATABASE_URL` (owner's ruling 1); nothing outside
// `src/storage/` can tell which is mounted. Later: step 29 moves the wallet off
// the session (a persistent bankroll), which is a schema change and the moment a
// migration mechanism earns its place (ruling 4).
//
// NOTHING OUTSIDE `src/storage/` MAY IMPORT THIS FILE — `storage/index.ts`'s rule.
//
// ---------------------------------------------------------------------------
// THE ONE THING THIS FILE DOES THAT THE IN-MEMORY ONE DOES NOT: A UNIT OF WORK
// ---------------------------------------------------------------------------
//
// The spin proxy settles a round in four calls — `wallets.balance` (the 402
// check), `wallets.debit`, `wallets.credit`, `rounds.settle` — and ruling 2 wants
// the money and the round in ONE transaction, so that a `kill -9` between them is
// impossible rather than unlikely. The calls cannot be merged without changing
// calling code (done-when 1). The owner's ruling at step 28: an IMPLICIT unit of
// work, here, and the calling code stays as it is.
//
//   * `reserve` opens the round IN THIS PROCESS (an OPEN round is not a row —
//     the owner's other ruling: OPEN means "a live process is settling this").
//   * Rounds are SERIALISED PER SESSION: a session has at most one OPEN round in
//     this process, and a second `reserve` for the same session waits for the
//     first to settle or be released. That is what makes the next line sound.
//   * `wallets.debit` / `credit` for that session do NOT write. They add to the
//     OPEN round's pending debit/credit and return the balance it will have.
//     `wallets.balance` includes them.
//   * `rounds.settle` writes the round, its ledger entries and the new balance in
//     ONE transaction. A crash anywhere before COMMIT leaves nothing at all: no
//     round, no debit — so the round is UNKNOWN after a restart, and that is true.
//   * `rounds.release` throws the pending money away; none of it was written.
//
// **WHAT THIS ASSUMES, SAID PLAINLY (debt 76).** Every wallet move for a session,
// made while that session has a round OPEN, belongs to that round. True of every
// caller today (`spinProxy.ts` is the only one that moves money). A future caller
// that credits a session for another reason while a round is open — a step-29
// top-up, say — would be folded into the round's transaction and ledger entry.
// A wallet move with NO round open is refused outright, because the schema has
// nowhere to put money that no round moved (`wallet_entries_round`).
//
// The process serialises; the DATABASE refuses. Every guarantee the code above
// keeps is also a constraint in `schema.sql`, and step 28's test E shows each
// one refusing a violation written straight at the database.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import pg from 'pg';

import { createLogger, rid } from '@rfs/server-log';

import type {
  Coins,
  NewRound,
  RoundFinding,
  RoundRecord,
  RoundRepository,
  RoundReservation,
  RoundSettlement,
  Session,
  SessionRepository,
  Storage,
  WalletRepository,
} from './Repository.js';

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

/** The platform's name in `pg_stat_activity` — test H counts connections by it. */
export const APPLICATION_NAME = 'rfs-platform';

/** A round this process is settling. Never a row; see the header. */
interface OpenRound {
  readonly record: RoundRecord;
  /** Pending, not written: added by `wallets.debit` / `credit`, written by `settle`. */
  debit: Coins;
  credit: Coins;
  /** Resolves when the round settles, is released, or its settle fails — the session's next round waits on it. */
  readonly done: Promise<void>;
  readonly finish: () => void;
}

interface RoundRow {
  round_id: string;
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

/** One object holds the pool and the in-process state; the three repositories are views of it. */
class PostgresStorage {
  readonly pool: pg.Pool;
  /** OPEN rounds, keyed like the in-memory `#rounds`: session + NUL + clientRoundId. */
  readonly #open = new Map<string, OpenRound>();
  /** The one OPEN round each session has in this process — the unit of work's anchor. */
  readonly #openBySession = new Map<string, string>();
  /** Per-clientRoundId mutex: `reserve` and `fence` on one id never interleave. */
  readonly #idLocks = new Map<string, Promise<unknown>>();

  constructor(pool: pg.Pool) {
    this.pool = pool;
  }

  static key(sessionId: string, clientRoundId: string): string {
    return `${sessionId}\u0000${clientRoundId}`;
  }

  /** Run `work` with the id's lock held. A chain of promises; nothing is ever polled. */
  async withIdLock<T>(clientRoundId: string, work: () => Promise<T>): Promise<T> {
    const before = this.#idLocks.get(clientRoundId) ?? Promise.resolve();
    const mine = before.then(work, work);
    const tail = mine.catch(() => undefined);
    this.#idLocks.set(clientRoundId, tail);
    try {
      return await mine;
    } finally {
      if (this.#idLocks.get(clientRoundId) === tail) this.#idLocks.delete(clientRoundId);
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

  // ── the unit of work ───────────────────────────────────────────────────────

  openRoundOf(sessionId: string): OpenRound | undefined {
    const key = this.#openBySession.get(sessionId);
    return key === undefined ? undefined : this.#open.get(key);
  }

  openRound(sessionId: string, clientRoundId: string): OpenRound | undefined {
    return this.#open.get(PostgresStorage.key(sessionId, clientRoundId));
  }

  /** Every OPEN round in this process under this id, in any session. */
  openRoundsWithId(clientRoundId: string): OpenRound[] {
    return [...this.#open.values()].filter((o) => o.record.clientRoundId === clientRoundId);
  }

  /** Wait until the session has no OPEN round in this process. Rounds per session are serial. */
  async sessionFree(sessionId: string): Promise<void> {
    for (let current = this.openRoundOf(sessionId); current !== undefined; current = this.openRoundOf(sessionId)) {
      log.round(() => `[${rid(current?.record.clientRoundId)}] session ${sessionId.slice(0, 8)} has this round open · the next round of the session WAITS for it (one unit of work per session)`);
      await current.done;
    }
  }

  begin(record: RoundRecord): void {
    let finish: () => void = () => undefined;
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const key = PostgresStorage.key(record.sessionId, record.clientRoundId);
    this.#open.set(key, { record, debit: 0, credit: 0, done, finish });
    this.#openBySession.set(record.sessionId, key);
  }

  /**
   * The round is no longer this session's unit of work. `keepVisible` leaves it
   * answering OPEN (a settle that FAILED: nothing was written, and this process
   * can say no more than "not settled"); otherwise it is gone.
   */
  end(sessionId: string, clientRoundId: string, keepVisible: boolean): void {
    const key = PostgresStorage.key(sessionId, clientRoundId);
    const open = this.#open.get(key);
    if (open === undefined) return;
    if (!keepVisible) this.#open.delete(key);
    if (this.#openBySession.get(sessionId) === key) this.#openBySession.delete(sessionId);
    open.finish();
  }
}

class PostgresSessionRepository implements SessionRepository {
  readonly #s: PostgresStorage;

  constructor(s: PostgresStorage) {
    this.#s = s;
  }

  async create(): Promise<Session> {
    const session: Session = { id: crypto.randomUUID(), openedAt: Date.now() };
    await this.#s.pool.query('INSERT INTO sessions (id, opened_at) VALUES ($1, $2)', [session.id, session.openedAt]);
    return session;
  }

  async find(id: string): Promise<Session | undefined> {
    // A string that is not a UUID is not a session — answered as "unknown", the
    // same 401 the in-memory Map gives, rather than letting Postgres throw.
    if (!UUID.test(id)) return undefined;
    const { rows } = await this.#s.pool.query<{ id: string; opened_at: number }>(
      'SELECT id, opened_at FROM sessions WHERE id = $1 AND released_at IS NULL',
      [id],
    );
    const row = rows[0];
    return row === undefined ? undefined : { id: row.id, openedAt: row.opened_at };
  }

  /**
   * MARKED, NOT DELETED (report (c)): the row stays, with `released_at`, so the
   * rounds that name it are still found by step 27's cross-session read. And in
   * the SAME transaction, the fences this session wrote go (debt 55, the owner's
   * ruling: a fence lives while the session that wrote it does).
   */
  async release(id: string): Promise<void> {
    if (!UUID.test(id)) return;
    const removed = await this.#s.tx(async (c) => {
      await c.query('UPDATE sessions SET released_at = $2 WHERE id = $1 AND released_at IS NULL', [id, Date.now()]);
      const { rows } = await c.query<{ client_round_id: string }>(
        'DELETE FROM fences WHERE asking_session_id = $1 RETURNING client_round_id',
        [id],
      );
      return rows.map((r) => r.client_round_id);
    });
    for (const fenced of removed) {
      log.round(() => `[${rid(fenced)}] fence removed · the session that wrote it (${id.slice(0, 8)}) was released`);
    }
    if (removed.length > 0) log.round(() => `fences · ${String(removed.length)} removed with session ${id.slice(0, 8)}`);
  }
}

class PostgresWalletRepository implements WalletRepository {
  readonly #s: PostgresStorage;

  constructor(s: PostgresStorage) {
    this.#s = s;
  }

  async open(sessionId: string, opening: Coins): Promise<Coins> {
    await this.#s.pool.query('INSERT INTO wallets (session_id, opening, balance) VALUES ($1, $2, $2)', [sessionId, opening]);
    return opening;
  }

  /** The durable balance, plus whatever the session's OPEN round has pending. */
  async balance(sessionId: string): Promise<Coins | undefined> {
    if (!UUID.test(sessionId)) return undefined;
    const { rows } = await this.#s.pool.query<{ balance: number }>(
      'SELECT balance FROM wallets WHERE session_id = $1 AND closed_at IS NULL',
      [sessionId],
    );
    const row = rows[0];
    if (row === undefined) return undefined;
    const open = this.#s.openRoundOf(sessionId);
    return open === undefined ? row.balance : row.balance - open.debit + open.credit;
  }

  credit(sessionId: string, amount: Coins): Promise<Coins> {
    return this.#move(sessionId, amount);
  }

  debit(sessionId: string, amount: Coins): Promise<Coins> {
    return this.#move(sessionId, -amount);
  }

  async close(sessionId: string): Promise<void> {
    if (!UUID.test(sessionId)) return;
    // Its last balance stays on the row: what a released session ended on is
    // now a fact someone can read (debt 71's 940,000 was not).
    await this.#s.pool.query('UPDATE wallets SET closed_at = $2 WHERE session_id = $1 AND closed_at IS NULL', [sessionId, Date.now()]);
  }

  /**
   * PENDING, NOT WRITTEN — the unit of work (header). The same throws as the
   * in-memory `#move`: an unknown wallet and an overdraft are programmer errors.
   */
  async #move(sessionId: string, delta: Coins): Promise<Coins> {
    const open = this.#s.openRoundOf(sessionId);
    if (open === undefined) {
      throw new Error(
        `wallet: session '${sessionId}' has no round in flight in this process, so this move ` +
          'has no round to belong to and cannot be written (schema: wallet_entries_round — every coin that moves names its round).',
      );
    }
    const current = await this.balance(sessionId);
    if (current === undefined) {
      throw new Error(`wallet: no wallet for session '${sessionId}'.`);
    }
    const next = current + delta;
    if (next < 0) {
      throw new Error(
        `wallet: session '${sessionId}' has ${String(current)} coins; ` +
          `a change of ${String(delta)} would leave ${String(next)}.`,
      );
    }
    if (delta < 0) open.debit -= delta;
    else open.credit += delta;
    return next;
  }
}

class PostgresRoundRepository implements RoundRepository {
  readonly #s: PostgresStorage;

  constructor(s: PostgresStorage) {
    this.#s = s;
  }

  /**
   * THE TEST-AND-SET, under the id's lock. OPEN in this process → that; fenced →
   * refused; settled → the record (the replay). Otherwise wait for the session's
   * current round (one unit of work per session) and open this one.
   */
  reserve(round: NewRound): Promise<RoundReservation> {
    return this.#s.withIdLock(round.clientRoundId, async () => {
      const open = this.#s.openRound(round.sessionId, round.clientRoundId);
      if (open !== undefined) return { created: false, round: open.record };
      const fenced = await this.#s.pool.query('SELECT 1 FROM fences WHERE client_round_id = $1', [round.clientRoundId]);
      if ((fenced.rowCount ?? 0) > 0) return { created: false, fenced: true };
      const settled = await this.#settledRow(round.sessionId, round.clientRoundId);
      if (settled !== undefined) return { created: false, round: settled };
      await this.#s.sessionFree(round.sessionId);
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

  async find(sessionId: string, clientRoundId: string): Promise<RoundRecord | undefined> {
    return this.#s.openRound(sessionId, clientRoundId)?.record ?? (await this.#settledRow(sessionId, clientRoundId));
  }

  /**
   * ONE TRANSACTION: the round, its ledger entries, the wallet's new balance.
   * The database checks the ledger at COMMIT (`wallet_matches_ledger`). Nothing
   * is visible until all of it is.
   */
  async settle(sessionId: string, clientRoundId: string, settlement: RoundSettlement): Promise<RoundRecord> {
    const open = this.#s.openRound(sessionId, clientRoundId);
    if (open === undefined) {
      throw new Error(`rounds: no OPEN round '${clientRoundId}' for session '${sessionId}'.`);
    }
    const settledAt = Date.now();
    const r = open.record;
    try {
      await this.#s.tx(async (c) => {
        await c.query(
          `INSERT INTO rounds (round_id, session_id, client_round_id, game_id, bet_level, opened_at, settled_at,
                               total_bet, seed, forced_offsets, result)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::json, $11::json)`,
          [
            r.roundId, sessionId, clientRoundId, r.gameId, r.betLevel, r.openedAt, settledAt,
            settlement.totalBet, settlement.seed,
            r.forcedOffsets === null ? null : JSON.stringify(r.forcedOffsets),
            // The exact text the reply is made of. JSON (not JSONB) keeps it.
            JSON.stringify(settlement.result),
          ],
        );
        if (open.debit > 0) {
          await c.query("INSERT INTO wallet_entries (round_id, session_id, kind, amount) VALUES ($1, $2, 'debit', $3)", [r.roundId, sessionId, open.debit]);
        }
        if (open.credit > 0) {
          await c.query("INSERT INTO wallet_entries (round_id, session_id, kind, amount) VALUES ($1, $2, 'credit', $3)", [r.roundId, sessionId, open.credit]);
        }
        const moved = await c.query(
          'UPDATE wallets SET balance = balance - $2 + $3 WHERE session_id = $1 AND closed_at IS NULL',
          [sessionId, open.debit, open.credit],
        );
        if (moved.rowCount !== 1) throw new Error(`rounds: session '${sessionId}' has no open wallet to settle into.`);
      });
    } catch (error) {
      // NOTHING WAS WRITTEN (the transaction rolled back), so the money did not
      // move. The round keeps answering OPEN in this process — it can say no
      // more — but stops blocking the session's next round.
      this.#s.end(sessionId, clientRoundId, true);
      throw error;
    }
    this.#s.end(sessionId, clientRoundId, false);
    return { ...r, state: 'SETTLED', settledAt, totalBet: settlement.totalBet, seed: settlement.seed, result: settlement.result };
  }

  async release(sessionId: string, clientRoundId: string): Promise<void> {
    if (this.#s.openRound(sessionId, clientRoundId) === undefined && (await this.#settledRow(sessionId, clientRoundId)) !== undefined) {
      throw new Error(
        `rounds: refusing to release round '${clientRoundId}', which is SETTLED. ` +
          'Only a round that never reached the maths may be released.',
      );
    }
    // Its pending money, if any, was never written; it goes with it.
    this.#s.end(sessionId, clientRoundId, false);
  }

  /** Step 27's widened lookup, under the id's lock so a `reserve` cannot land in the middle. */
  fence(askingSessionId: string, clientRoundId: string): Promise<RoundFinding> {
    return this.#s.withIdLock(clientRoundId, async () => {
      const ownOpen = this.#s.openRound(askingSessionId, clientRoundId);
      if (ownOpen !== undefined) return { found: 'own', round: ownOpen.record };
      const own = await this.#settledRow(askingSessionId, clientRoundId);
      if (own !== undefined) return { found: 'own', round: own };

      const others = new Map<string, RoundRecord>();
      for (const o of this.#s.openRoundsWithId(clientRoundId)) others.set(o.record.sessionId, o.record);
      const { rows } = await this.#s.pool.query<RoundRow>('SELECT * FROM rounds WHERE client_round_id = $1', [clientRoundId]);
      for (const row of rows) others.set(row.session_id, toRecord(row));
      others.delete(askingSessionId);
      if (others.size > 1) return { found: 'ambiguous', sessions: others.size };
      const [other] = others.values();
      if (other !== undefined) return { found: 'another-session', round: other };

      // The latest asker owns the fence's lifetime (the in-memory Map's `set` does the same).
      await this.#s.pool.query(
        `INSERT INTO fences (client_round_id, asking_session_id, fenced_at) VALUES ($1, $2, $3)
         ON CONFLICT (client_round_id) DO UPDATE SET asking_session_id = EXCLUDED.asking_session_id, fenced_at = EXCLUDED.fenced_at`,
        [clientRoundId, askingSessionId, Date.now()],
      );
      return { found: 'nowhere' };
    });
  }

  async #settledRow(sessionId: string, clientRoundId: string): Promise<RoundRecord | undefined> {
    if (!UUID.test(sessionId)) return undefined;
    const { rows } = await this.#s.pool.query<RoundRow>(
      'SELECT * FROM rounds WHERE session_id = $1 AND client_round_id = $2',
      [sessionId, clientRoundId],
    );
    const row = rows[0];
    return row === undefined ? undefined : toRecord(row);
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Connect, apply `schema.sql` in one transaction, check every table is there,
 * and hand back the three repositories. Throws — loudly, with what to do — if
 * any of that fails; `storage/index.ts` turns the throw into a refusal to start.
 */
export async function openPostgresStorage(databaseUrl: string): Promise<{ storage: Storage; describe: string }> {
  const schemaPath = fileURLToPath(new URL('../../src/storage/schema.sql', import.meta.url));
  let schema: string;
  try {
    schema = readFileSync(schemaPath, 'utf8');
  } catch {
    throw new Error(`storage: the schema file is missing (looked for ${schemaPath}). It ships in src/storage/schema.sql.`);
  }

  const pool = new pg.Pool({ connectionString: databaseUrl, max: 10, application_name: APPLICATION_NAME });
  // An idle client whose server went away emits 'error'; unhandled, it would
  // crash the process. Logged, and the pool replaces the client on next use.
  pool.on('error', (error) => {
    log.error('[platform] storage: an idle database connection failed:', error.message);
  });

  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('rfs:schema'))");
      await client.query(schema);
      const { rows } = await client.query<{ name: string; present: boolean }>(
        `SELECT t AS name, to_regclass(t) IS NOT NULL AS present
           FROM unnest(ARRAY['sessions','wallets','rounds','wallet_entries','fences']) AS t`,
      );
      const absent = rows.filter((r) => !r.present).map((r) => r.name);
      if (absent.length > 0) throw new Error(`the schema applied but these tables are absent: ${absent.join(', ')}`);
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
      `storage: could not open Postgres at ${redact(databaseUrl)} and apply ${schemaPath}: ` +
        `${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const { rows: [counts] } = await pool.query<{ sessions: number; rounds: number; fences: number; open_sessions: number }>(
    `SELECT (SELECT count(*) FROM sessions)::bigint AS sessions,
            (SELECT count(*) FROM sessions WHERE released_at IS NULL)::bigint AS open_sessions,
            (SELECT count(*) FROM rounds)::bigint AS rounds,
            (SELECT count(*) FROM fences)::bigint AS fences`,
  );
  const s = new PostgresStorage(pool);
  return {
    storage: {
      sessions: new PostgresSessionRepository(s),
      wallets: new PostgresWalletRepository(s),
      rounds: new PostgresRoundRepository(s),
    },
    describe:
      `postgres ${redact(databaseUrl)} · schema applied · found ${String(counts?.sessions ?? 0)} session(s) ` +
      `(${String(counts?.open_sessions ?? 0)} not released), ${String(counts?.rounds ?? 0)} settled round(s), ` +
      `${String(counts?.fences ?? 0)} fence(s) — they survived the last process`,
  };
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
