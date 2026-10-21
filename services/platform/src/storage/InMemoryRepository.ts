// services/platform/src/storage/InMemoryRepository.ts — the step 04
// implementation, and the one step 28 replaces.
//
// Today: three Maps (sessions, wallets and — since step 14 — rounds).
// Everything is lost when the process restarts, and that is
// correct for part 1 — ARCHITECTURE §9.4 gives every session a fresh bankroll
// and nothing is supposed to survive. Later: step 28 writes a database class
// against the same interfaces and deletes nothing here except the line in
// `index.ts` that chooses between them.
//
// NOTHING OUTSIDE `src/storage/` MAY IMPORT THIS FILE. Not the routes, not
// `index.ts` at the service root — only `storage/index.ts`, which hands back
// the interface type. That constraint is the whole value of the exercise, so
// step 04 checks it with a grep rather than trusting it.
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
// STEP 28: one line when a release takes fences with it (debt 55's lifetime).
import { createLogger, rid } from '@rfs/server-log';

const log = createLogger('platform');

class InMemorySessionRepository implements SessionRepository {
  readonly #sessions = new Map<string, Session>();
  /**
   * STEP 28: what else ends with a session. Today one thing — the fences its
   * recovery queries wrote (debt 55, the owner's ruling: a fence lives while
   * the session that wrote it does). Handed in by `createInMemoryStorage`, the
   * one place that holds all three repositories.
   */
  readonly #onRelease: (id: string) => void;

  constructor(onRelease: (id: string) => void) {
    this.#onRelease = onRelease;
  }

  create(): Promise<Session> {
    // randomUUID is in Node's standard library, so this costs no dependency.
    // Opaque and unordered on purpose — see the contract's note on sessionId.
    const session: Session = { id: crypto.randomUUID(), openedAt: Date.now() };
    this.#sessions.set(session.id, session);
    return Promise.resolve(session);
  }

  find(id: string): Promise<Session | undefined> {
    return Promise.resolve(this.#sessions.get(id));
  }

  release(id: string): Promise<void> {
    this.#sessions.delete(id);
    this.#onRelease(id);
    return Promise.resolve();
  }
}

class InMemoryWalletRepository implements WalletRepository {
  readonly #balances = new Map<string, Coins>();

  open(sessionId: string, opening: Coins): Promise<Coins> {
    this.#balances.set(sessionId, opening);
    return Promise.resolve(opening);
  }

  close(sessionId: string): Promise<void> {
    this.#balances.delete(sessionId);
    return Promise.resolve();
  }

  balance(sessionId: string): Promise<Coins | undefined> {
    return Promise.resolve(this.#balances.get(sessionId));
  }

  credit(sessionId: string, amount: Coins): Promise<Coins> {
    return this.#move(sessionId, amount);
  }

  debit(sessionId: string, amount: Coins): Promise<Coins> {
    return this.#move(sessionId, -amount);
  }

  /**
   * The one place a balance changes, so there is one place to look when one is
   * wrong. Throws on an unknown session and on a debit that would go negative:
   * both are programmer errors here, not player-reachable conditions, and a
   * wallet that silently clamps to zero is how a missing bet check survives to
   * production.
   */
  #move(sessionId: string, delta: Coins): Promise<Coins> {
    const current = this.#balances.get(sessionId);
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
    this.#balances.set(sessionId, next);
    return Promise.resolve(next);
  }
}

class InMemoryRoundRepository implements RoundRepository {
  /**
   * Keyed by session AND client id. See `RoundRepository`'s note and
   * `SpinRequest.clientRoundId`: the id is the client's, so it is unique only
   * within the session that chose it.
   */
  readonly #rounds = new Map<string, RoundRecord>();

  /**
   * Step 23: round ids a recovery query declared `UNKNOWN`. Kept apart from
   * `#rounds` because a fenced id is not a round (see `RoundRepository.fence`).
   *
   * **STEP 28: A MAP, id → the session that WROTE the fence**, because that
   * session's release is now when the fence goes (`forgetFencesOf`, debt 55).
   *
   * **STEP 27: KEYED BY THE ID ALONE**, where step 23 keyed it like `#rounds`.
   * An `UNKNOWN` answered to a RECONNECT's new session has to close the id in the
   * session that minted it too, and the platform cannot know which that was —
   * there is no record. So a fenced id is refused in every session.
   */
  readonly #fenced = new Map<string, string>();

  /**
   * Step 27: which sessions hold a round under each `clientRoundId` — the index
   * `fence` reads to answer on the id alone. Kept beside `#rounds` by `reserve`
   * and `release`, the two methods that add and remove a record; `settle`
   * replaces a record under the same key and changes neither.
   */
  readonly #sessionsById = new Map<string, Set<string>>();

  /**
   * `\u0000` as the separator, not `:` or `|`.
   *
   * A session id is a UUID and a `clientRoundId` is whatever the client sent —
   * an arbitrary string. With a printable separator, a client could send
   * `clientRoundId = "x|" + someoneElsesSessionId + "|y"` and land on a key that
   * a different (session, id) pair also produces. A NUL byte cannot appear in a
   * JSON string that survived `JSON.parse` as a plain key here... and rather
   * than rely on that, the spin proxy REJECTS a clientRoundId containing one.
   * Two guards, because a key collision between two players is a wallet bug that
   * would look like a race.
   */
  static #key(sessionId: string, clientRoundId: string): string {
    return `${sessionId}\u0000${clientRoundId}`;
  }

  /**
   * THE TEST-AND-SET. `get` and `set` with **no `await` between them**, so no
   * other task can run in the gap — because in this implementation there is no
   * gap. The method is not `async`; it returns an already-resolved promise, so
   * the decision is taken synchronously by the time the caller has a promise at
   * all.
   *
   * That is what makes the interface's guarantee real here. Behind a database it
   * becomes `INSERT … ON CONFLICT DO NOTHING RETURNING *`, which is the same
   * guarantee bought a different way.
   */
  reserve(round: NewRound): Promise<RoundReservation> {
    const key = InMemoryRoundRepository.#key(round.sessionId, round.clientRoundId);
    if (this.#fenced.has(round.clientRoundId)) {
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
    const holders = this.#sessionsById.get(round.clientRoundId) ?? new Set<string>();
    holders.add(round.sessionId);
    this.#sessionsById.set(round.clientRoundId, holders);
    return Promise.resolve({ created: true, round: record });
  }

  find(sessionId: string, clientRoundId: string): Promise<RoundRecord | undefined> {
    return Promise.resolve(this.#rounds.get(InMemoryRoundRepository.#key(sessionId, clientRoundId)));
  }

  settle(
    sessionId: string,
    clientRoundId: string,
    settlement: RoundSettlement,
  ): Promise<RoundRecord> {
    const key = InMemoryRoundRepository.#key(sessionId, clientRoundId);
    const existing = this.#rounds.get(key);
    // Both throws below are programmer errors, not player-reachable conditions —
    // the same standard the wallet's `#move` sets. Settling a round nobody
    // reserved, or settling one twice, means the spin proxy's ordering broke,
    // and a repository that quietly accepted either would hide the one bug that
    // costs money.
    if (existing === undefined) {
      throw new Error(`rounds: no OPEN round '${clientRoundId}' for session '${sessionId}'.`);
    }
    if (existing.state !== 'OPEN') {
      throw new Error(
        `rounds: round '${clientRoundId}' is already ${existing.state}; §7.4 is OPEN → SETTLED, once.`,
      );
    }
    const settled: RoundRecord = {
      ...existing,
      state: 'SETTLED',
      settledAt: Date.now(),
      totalBet: settlement.totalBet,
      seed: settlement.seed,
      result: settlement.result,
    };
    this.#rounds.set(key, settled);
    return Promise.resolve(settled);
  }

  release(sessionId: string, clientRoundId: string): Promise<void> {
    const key = InMemoryRoundRepository.#key(sessionId, clientRoundId);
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
    const holders = this.#sessionsById.get(clientRoundId);
    holders?.delete(sessionId);
    if (holders?.size === 0) this.#sessionsById.delete(clientRoundId);
    return Promise.resolve();
  }

  /**
   * THE FENCE (step 23), WIDENED (step 27). Every read and the `add` happen with
   * no `await` between them — the same test-and-set argument as `reserve`, so
   * the two cannot interleave: whichever runs first decides, and the other sees
   * its result.
   */
  fence(askingSessionId: string, clientRoundId: string): Promise<RoundFinding> {
    const own = this.#rounds.get(InMemoryRoundRepository.#key(askingSessionId, clientRoundId));
    if (own !== undefined) return Promise.resolve({ found: 'own', round: own });
    const holders = [...(this.#sessionsById.get(clientRoundId) ?? [])];
    if (holders.length > 1) return Promise.resolve({ found: 'ambiguous', sessions: holders.length });
    if (holders.length === 1) {
      const other = this.#rounds.get(InMemoryRoundRepository.#key(holders[0], clientRoundId));
      if (other !== undefined) return Promise.resolve({ found: 'another-session', round: other });
    }
    this.#fenced.set(clientRoundId, askingSessionId);
    return Promise.resolve({ found: 'nowhere' });
  }

  /**
   * STEP 28 — DEBT 55's LIFETIME, THE OWNER's RULING: a fence lives while the
   * session that WROTE it does (the one whose recovery query was answered
   * `UNKNOWN`), and goes when that session is released. Not on the interface:
   * the session repository calls it, through `createInMemoryStorage`'s wiring,
   * exactly as the database version deletes them in the release's transaction.
   */
  forgetFencesOf(sessionId: string): void {
    let removed = 0;
    for (const [id, asker] of this.#fenced) {
      if (asker === sessionId) {
        this.#fenced.delete(id);
        removed += 1;
        log.round(() => `[${rid(id)}] fence removed · the session that wrote it (${sessionId.slice(0, 8)}) was released`);
      }
    }
    if (removed > 0) log.round(() => `fences · ${String(removed)} removed with session ${sessionId.slice(0, 8)} · ${String(this.#fenced.size)} remain`);
  }
}

/** Not exported past `storage/index.ts`. See that file. */
export function createInMemoryStorage(): Storage {
  const rounds = new InMemoryRoundRepository();
  return {
    sessions: new InMemorySessionRepository((id) => {
      rounds.forgetFencesOf(id);
    }),
    wallets: new InMemoryWalletRepository(),
    rounds,
  };
}
