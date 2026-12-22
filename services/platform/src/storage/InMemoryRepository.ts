// services/platform/src/storage/InMemoryRepository.ts — the step 04
// implementation, kept beside step 28's database one.
//
// Today: Maps — players (step 29; numbered from 1 since step 46), sessions, wallets, rounds, fences.
// Everything is lost when the process restarts, and the boot line says so;
// `DATABASE_URL` unset mounts this one (step 28's ruling 1). Later: unchanged
// in shape — it is the column the Postgres implementation is compared against.
//
// STEP 29 — THE SAME RE-KEYING AS POSTGRES. Wallets by player; rounds and
// fences by (player, clientRoundId); `settle` carries the money and decides
// affordability in the same synchronous turn as the move (no `await` between
// the check and the write, so nothing can interleave). WHAT IT CANNOT DO, by
// design: survive a restart. After one, a browser's stored player id is
// unknown here, so it is handed a NEW player at the starting bankroll (owner's
// Q2: the server mints) — the memory column's answer to done-when 3 is "no",
// and step 29's test E names that rather than explaining it away.
//
// NOTHING OUTSIDE `src/storage/` MAY IMPORT THIS FILE. Not the routes, not
// `index.ts` at the service root — only `storage/index.ts`, which hands back
// the interface type. Step 04 checks that with a grep rather than trusting it.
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
// STEP 28: one line when a release takes fences with it (debt 55's lifetime).
import { createLogger, rid } from '@rfs/server-log';

import { NEW_PLAYER } from '../levels.js';
import type { Standing } from '../levels.js';

const log = createLogger('platform');

/**
 * The wallets, shared by the three repositories that touch them: `players`
 * opens one, `wallets` reads one, `rounds.settle` moves one. Keyed by PLAYER.
 */
type Balances = Map<string, Coins>;

/**
 * STEP 30: each player's level and XP, shared the same way — `players` makes
 * one, `players.standing` reads it, `rounds.settle` moves it beside the money.
 */
type Standings = Map<string, Standing>;

/**
 * STEP 89 (§19.1): each player's row in each game, keyed player + NUL + game.
 * Written only by `rounds.settle`; read by `gameStates.find`. The same shape and
 * the same checks as Postgres's `game_state` (step 28's rule): `checkGameStateRow`
 * is this Map's copy of the table's CHECK constraints.
 */
type GameStates = Map<string, GameStateRow>;

function gameStateKey(playerId: string, gameId: string): string {
  return `${playerId}\u0000${gameId}`;
}

/**
 * The in-memory copy of migration 009's CHECKs (`game_id <> ''`,
 * `game_state_lock`, the two ranges, `game_state_times`). A row that breaks one
 * THROWS, as the database's INSERT would: the spin proxy checks every declared
 * `next` before settling (§19.3 step 4), so reaching this is a programmer error.
 */
export function checkGameStateRow(row: GameStateRow): void {
  const n = row.nextRound;
  const fault =
    row.gameId === ''
      ? "game_id <> ''"
      : n.kind === 'free'
        ? !Number.isSafeInteger(n.betLevel) || n.betLevel < 0
          ? 'locked_bet_level >= 0'
          : !Number.isSafeInteger(n.totalBet) || n.totalBet <= 0
            ? 'locked_total_bet > 0'
            : null
        : n.kind !== 'paid'
          ? "next_round IN ('paid', 'free')"
          : null;
  const times = row.createdAt <= row.updatedAt ? null : 'game_state_times';
  if (fault !== null || times !== null) {
    throw new Error(`game_state: the row for player '${shortKey(row.playerId)}' in '${row.gameId}' breaks the check ${fault ?? times ?? ''}.`);
  }
}

class InMemoryGameStateRepository implements GameStateRepository {
  readonly #rows: GameStates;

  constructor(rows: GameStates) {
    this.#rows = rows;
  }

  find(playerId: string, gameId: string): Promise<GameStateRow | undefined> {
    return Promise.resolve(this.#rows.get(gameStateKey(playerId, gameId)));
  }
}

/** STEP 47: retired player id → when (epoch ms). Shared by players (writes) and rounds (reads). */
type Retired = Map<string, number>;

class InMemoryPlayerRepository implements PlayerRepository {
  readonly #players = new Map<string, Player>();
  readonly #balances: Balances;
  readonly #standings: Standings;

  /**
   * STEP 46: the last player number handed out. Only ever incremented, and
   * read-and-incremented in the same synchronous turn as the player is made, so
   * no two `create`s can share one. Like everything here it starts again at 1
   * after a restart — but so does every player, so no number is ever held by
   * two players this process knows.
   */
  #lastNumber = 0;

  /**
   * STEP 47: retired players, id → the moment (epoch ms). Kept with their name,
   * wallet and standing, exactly as Postgres keeps the row; `find` skips them.
   */
  readonly #retired: Retired;
  /** The other two repositories' halves of `retire`, handed in by `createInMemoryStorage`. */
  readonly #hasOpenRound: (playerId: string) => boolean;
  readonly #endSessionsOf: (playerId: string) => string[];

  constructor(
    balances: Balances,
    standings: Standings,
    retired: Retired,
    hasOpenRound: (playerId: string) => boolean,
    endSessionsOf: (playerId: string) => string[],
  ) {
    this.#balances = balances;
    this.#standings = standings;
    this.#retired = retired;
    this.#hasOpenRound = hasOpenRound;
    this.#endSessionsOf = endSessionsOf;
  }

  /**
   * STEP 47 — DELETE ACCOUNT, in ONE synchronous turn (so no settlement can land
   * in its middle): refuse while a round of this player is OPEN, otherwise mark
   * the player retired and end every session of theirs. Nothing is erased.
   */
  retire(id: string): Promise<RetireOutcome> {
    const player = this.#players.get(id);
    if (player === undefined || this.#retired.has(id)) return Promise.resolve({ retired: false, reason: 'unknown' });
    if (this.#hasOpenRound(id)) return Promise.resolve({ retired: false, reason: 'unfinished' });
    this.#retired.set(id, Date.now());
    const sessions = this.#endSessionsOf(id);
    return Promise.resolve({ retired: true, number: player.number, sessions });
  }

  /** The player, its wallet and (step 30) its level 1 in one synchronous turn. */
  create(opening: Coins): Promise<Player> {
    const player: Player = { id: crypto.randomUUID(), number: ++this.#lastNumber, createdAt: Date.now(), name: null, avatar: null };
    this.#players.set(player.id, player);
    this.#balances.set(player.id, opening);
    this.#standings.set(player.id, NEW_PLAYER);
    return Promise.resolve(player);
  }

  find(id: string): Promise<Player | undefined> {
    // STEP 47: a retired player's key is answered as unknown.
    return Promise.resolve(this.#retired.has(id) ? undefined : this.#players.get(id));
  }

  standing(id: string): Promise<Standing | undefined> {
    return Promise.resolve(this.#standings.get(id));
  }

  /** Step 31. The caller checked it; there is no second check here (no database to refuse it). */
  rename(id: string, name: string): Promise<boolean> {
    const player = this.#players.get(id);
    if (player === undefined) return Promise.resolve(false);
    this.#players.set(id, { ...player, name });
    return Promise.resolve(true);
  }

  /** Step 53. The caller checked it (`isAvatar`); no database here to check it again. */
  setAvatar(id: string, avatar: number): Promise<boolean> {
    const player = this.#players.get(id);
    if (player === undefined) return Promise.resolve(false);
    this.#players.set(id, { ...player, avatar });
    return Promise.resolve(true);
  }
}

class InMemorySessionRepository implements SessionRepository {
  readonly #sessions = new Map<string, Session>();
  /**
   * STEP 28: what else ends with a session. Today one thing — the fences its
   * recovery queries wrote (debt 55, the owner's ruling: a fence lives while
   * the session that wrote it does). STEP 29: NOT the wallet.
   */
  readonly #onRelease: (id: string) => void;
  /** STEP 49: every RELEASED session's player, so a 401 can later say "this account was deleted". */
  readonly #released = new Map<string, string>();
  readonly #isRetired: (playerId: string) => boolean;

  constructor(onRelease: (id: string) => void, isRetired: (playerId: string) => boolean) {
    this.#onRelease = onRelease;
    this.#isRetired = isRetired;
  }

  /** STEP 49: released, and its player retired. */
  endedByRetirement(id: string): Promise<boolean> {
    const playerId = this.#released.get(id);
    return Promise.resolve(playerId !== undefined && this.#isRetired(playerId));
  }

  /**
   * `transport` is accepted and not kept: a process that forgets every session
   * at a restart has no orphaned socket sessions to sweep at boot.
   */
  create(playerId: string, _transport: Transport): Promise<Session> {
    // randomUUID is in Node's standard library, so this costs no dependency.
    // Opaque and unordered on purpose — see the contract's note on sessionId.
    const session: Session = { id: crypto.randomUUID(), openedAt: Date.now(), playerId };
    this.#sessions.set(session.id, session);
    return Promise.resolve(session);
  }

  find(id: string): Promise<Session | undefined> {
    return Promise.resolve(this.#sessions.get(id));
  }

  release(id: string): Promise<void> {
    const session = this.#sessions.get(id);
    if (session !== undefined) this.#released.set(id, session.playerId);
    this.#sessions.delete(id);
    this.#onRelease(id);
    return Promise.resolve();
  }

  /** STEP 47: end every session of one player (their account was retired); their ids. */
  endAllOf(playerId: string): string[] {
    const ended = [...this.#sessions.values()].filter((s) => s.playerId === playerId).map((s) => s.id);
    for (const id of ended) {
      this.#released.set(id, playerId);
      this.#sessions.delete(id);
      this.#onRelease(id);
    }
    return ended;
  }
}

class InMemoryWalletRepository implements WalletRepository {
  readonly #balances: Balances;

  constructor(balances: Balances) {
    this.#balances = balances;
  }

  balance(playerId: string): Promise<Coins | undefined> {
    return Promise.resolve(this.#balances.get(playerId));
  }
}

class InMemoryRoundRepository implements RoundRepository {
  /**
   * Keyed by PLAYER and client id (step 29; by session before). See
   * `RoundRepository`'s note and `SpinRequest.clientRoundId`: the id is the
   * client's, so it is unique only within the player that chose it.
   */
  readonly #rounds = new Map<string, RoundRecord>();

  /**
   * Step 23: (player, id) pairs a recovery query declared `UNKNOWN`, each
   * mapped to the session that WROTE the fence — step 28's lifetime anchor
   * (`forgetFencesOf`). Kept apart from `#rounds` because a fenced id is not a
   * round (see `RoundRepository.fence`). Keyed by (player, id) since step 29;
   * by the id alone at step 27.
   */
  readonly #fenced = new Map<string, string>();

  readonly #balances: Balances;
  readonly #standings: Standings;
  readonly #retired: Retired;
  /** STEP 89: the rows of §19.1, written here and nowhere else. */
  readonly #gameStates: GameStates;

  constructor(balances: Balances, standings: Standings, retired: Retired, gameStates: GameStates) {
    this.#balances = balances;
    this.#standings = standings;
    this.#retired = retired;
    this.#gameStates = gameStates;
  }

  /** STEP 47: is any round of this player OPEN (reserved, not yet settled or released)? */
  hasOpenRound(playerId: string): boolean {
    const prefix = `${playerId}\u0000`;
    for (const [key, round] of this.#rounds) if (key.startsWith(prefix) && round.state === 'OPEN') return true;
    return false;
  }

  /**
   * `\u0000` as the separator, not `:` or `|`.
   *
   * A player id is a UUID and a `clientRoundId` is whatever the client sent —
   * an arbitrary string. With a printable separator, a client could send
   * `clientRoundId = "x|" + someoneElsesPlayerId + "|y"` and land on a key that
   * a different (player, id) pair also produces. Rather than rely on a NUL byte
   * never arriving, the spin proxy REJECTS a clientRoundId containing one. Two
   * guards, because a key collision between two players is a wallet bug that
   * would look like a race.
   */
  static #key(playerId: string, clientRoundId: string): string {
    return `${playerId}\u0000${clientRoundId}`;
  }

  /**
   * THE TEST-AND-SET. `get` and `set` with **no `await` between them**, so no
   * other task can run in the gap — because in this implementation there is no
   * gap. Behind a database the same guarantee is bought with a lock and a
   * unique constraint.
   */
  reserve(round: NewRound): Promise<RoundReservation> {
    const key = InMemoryRoundRepository.#key(round.playerId, round.clientRoundId);
    if (this.#fenced.has(key)) {
      // Step 23. Checked in the same synchronous turn as the `get` and the
      // `set` below, so a fence and a reservation cannot interleave.
      return Promise.resolve({ created: false, fenced: true });
    }
    const existing = this.#rounds.get(key);
    if (existing !== undefined) {
      return Promise.resolve({ created: false, round: existing });
    }
    const record: RoundRecord = {
      ...round,
      state: 'OPEN',
      openedAt: Date.now(),
      settledAt: null,
      totalBet: null,
      seed: null,
      result: null,
    };
    this.#rounds.set(key, record);
    return Promise.resolve({ created: true, round: record });
  }

  find(playerId: string, clientRoundId: string): Promise<RoundRecord | undefined> {
    return Promise.resolve(this.#rounds.get(InMemoryRoundRepository.#key(playerId, clientRoundId)));
  }

  /**
   * THE MONEY AND THE ROUND IN ONE SYNCHRONOUS TURN (step 29). The check
   * "can the wallet cover the bet?" and the move are adjacent with no `await`,
   * so two sessions of one player cannot both pass the check on the same coins
   * — the in-memory twin of Postgres's guarded `UPDATE … WHERE balance >= bet`.
   */
  settle(playerId: string, clientRoundId: string, settlement: RoundSettlement): Promise<RoundSettleOutcome> {
    const key = InMemoryRoundRepository.#key(playerId, clientRoundId);
    const existing = this.#rounds.get(key);
    // Both throws below are programmer errors, not player-reachable conditions.
    // Settling a round nobody reserved, or settling one twice, means the spin
    // proxy's ordering broke, and a repository that quietly accepted either
    // would hide the one bug that costs money.
    if (existing === undefined) {
      throw new Error(`rounds: no OPEN round '${clientRoundId}' for player '${shortKey(playerId)}'.`);
    }
    if (existing.state !== 'OPEN') {
      throw new Error(
        `rounds: round '${clientRoundId}' is already ${existing.state}; §7.4 is OPEN → SETTLED, once.`,
      );
    }
    const held = this.#balances.get(playerId);
    const before = this.#standings.get(playerId);
    if (held === undefined || before === undefined) {
      throw new Error(`wallet: no wallet or standing for player '${shortKey(playerId)}'.`);
    }
    // STEP 30: the gate first, as in Postgres — a locked bet is refused
    // whatever the wallet holds.
    // STEP 47: a retired account takes no money — checked first, as in Postgres.
    if (this.#retired.has(playerId)) return Promise.resolve({ settled: false, refused: 'retired' });
    // STEP 89 (§19.3 step 5.2): THE RE-CHECK, in Postgres's lock order (player,
    // then game_state, then the wallet): the row must still be the version the
    // decision read. Synth Run never has a row and always expects none.
    const gs = settlement.gameState;
    const rowKey = gs === undefined ? '' : gameStateKey(playerId, gs.gameId);
    const row = gs === undefined ? undefined : this.#gameStates.get(rowKey);
    if (gs !== undefined && (row?.lastRoundId ?? null) !== gs.expectedVersion) {
      return Promise.resolve({ settled: false, refused: 'stateChanged' });
    }
    if (gs?.free !== true && before.level < settlement.minPlayerLevel) {
      return Promise.resolve({ settled: false, refused: 'locked', level: before.level });
    }
    // STEP 89 (§19.3 step 5.4): a FREE round takes no debit, so it can never be
    // refused for funds; its win is credited as any other.
    const free = gs?.free === true;
    const debit = free ? 0 : settlement.totalBet;
    if (held < debit) {
      return Promise.resolve({ settled: false, refused: 'funds', balance: held });
    }
    const balanceAfterBet = held - debit;
    const balance = balanceAfterBet + settlement.totalWin;
    // STEP 30: the XP, in the same synchronous turn as the money (ruling 2).
    const after = settlement.advance(before);
    const result = settlement.result({ balanceAfterBet, balance }, { before, after });
    const settledAt = Date.now();
    // STEP 89 (§19.3 step 5.7): the row, checked like the table's CHECKs BEFORE
    // anything moves, so a bad row leaves the wallet untouched as a rolled-back
    // transaction would.
    let nextRow: GameStateRow | 'clear' | undefined;
    if (gs !== undefined && gs.declared) {
      nextRow = {
        playerId,
        gameId: gs.gameId,
        state: gs.state ?? null,
        nextRound: gs.next,
        lastRoundId: existing.roundId,
        createdAt: row?.createdAt ?? settledAt,
        updatedAt: settledAt,
      };
      checkGameStateRow(nextRow);
    } else if (gs !== undefined && row !== undefined) {
      nextRow = 'clear';
    }
    this.#balances.set(playerId, balance);
    this.#standings.set(playerId, after);
    if (nextRow === 'clear' && row !== undefined) {
      this.#gameStates.set(rowKey, { ...row, state: null, nextRound: { kind: 'paid' }, lastRoundId: existing.roundId, updatedAt: settledAt });
    } else if (nextRow !== undefined && nextRow !== 'clear') {
      this.#gameStates.set(rowKey, nextRow);
    }
    const settled: RoundRecord = {
      ...existing,
      betLevel: gs?.betLevel ?? existing.betLevel,
      state: 'SETTLED',
      settledAt,
      totalBet: settlement.totalBet,
      seed: settlement.seed,
      result,
    };
    this.#rounds.set(key, settled);
    return Promise.resolve({ settled: true, round: settled });
  }

  release(playerId: string, clientRoundId: string): Promise<void> {
    const key = InMemoryRoundRepository.#key(playerId, clientRoundId);
    const existing = this.#rounds.get(key);
    if (existing !== undefined && existing.state !== 'OPEN') {
      // A settled round is a fact. Nothing may delete one, and a caller that
      // tries has confused "this request failed" with "this round did not
      // happen" — which is precisely the confusion §7.5 is about.
      throw new Error(
        `rounds: refusing to release round '${clientRoundId}', which is ${existing.state}. ` +
          'Only a round that never reached the maths may be released.',
      );
    }
    this.#rounds.delete(key);
    return Promise.resolve();
  }

  /**
   * THE FENCE (step 23), scoped to the player and the id (step 29). The read
   * and the `set` happen with no `await` between them — the same test-and-set
   * argument as `reserve`.
   */
  fence(playerId: string, askingSessionId: string, clientRoundId: string): Promise<RoundFinding> {
    const key = InMemoryRoundRepository.#key(playerId, clientRoundId);
    const round = this.#rounds.get(key);
    if (round !== undefined) return Promise.resolve({ found: true, round });
    this.#fenced.set(key, askingSessionId);
    return Promise.resolve({ found: false });
  }

  /**
   * STEP 28 — DEBT 55's LIFETIME, THE OWNER's RULING: a fence lives while the
   * session that WROTE it does, and goes when that session is released. Not on
   * the interface: the session repository calls it, through
   * `createInMemoryStorage`'s wiring, exactly as the database version deletes
   * them in the release's transaction.
   */
  forgetFencesOf(sessionId: string): void {
    let removed = 0;
    for (const [key, asker] of this.#fenced) {
      if (asker === sessionId) {
        this.#fenced.delete(key);
        removed += 1;
        log.round(() => `[${rid(key.slice(key.indexOf('\u0000') + 1))}] fence removed · the session that wrote it (${sessionId.slice(0, 8)}) was released`);
      }
    }
    if (removed > 0) log.round(() => `fences · ${String(removed)} removed with session ${sessionId.slice(0, 8)} · ${String(this.#fenced.size)} remain`);
  }
}

/** Not exported past `storage/index.ts`. See that file. */
export function createInMemoryStorage(): Storage {
  const balances: Balances = new Map();
  const standings: Standings = new Map();
  const retired: Retired = new Map();
  const gameStates: GameStates = new Map();
  const rounds = new InMemoryRoundRepository(balances, standings, retired, gameStates);
  const sessions = new InMemorySessionRepository(
    (id) => {
      rounds.forgetFencesOf(id);
    },
    (playerId) => retired.has(playerId),
  );
  return {
    players: new InMemoryPlayerRepository(
      balances,
      standings,
      retired,
      (playerId) => rounds.hasOpenRound(playerId),
      (playerId) => sessions.endAllOf(playerId),
    ),
    sessions,
    wallets: new InMemoryWalletRepository(balances),
    rounds,
    gameStates: new InMemoryGameStateRepository(gameStates),
    // STEP 62: nothing to close — the Maps go with the process.
    close: () => Promise.resolve(),
  };
}
