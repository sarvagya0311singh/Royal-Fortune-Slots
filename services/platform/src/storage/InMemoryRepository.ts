// services/platform/src/storage/InMemoryRepository.ts — the step 04
// implementation, and the one step 28 replaces.
//
// Today: two Maps. Everything is lost when the process restarts, and that is
// correct for part 1 — ARCHITECTURE §9.4 gives every session a fresh bankroll
// and nothing is supposed to survive. Later: step 28 writes a database class
// against the same interfaces and deletes nothing here except the line in
// `index.ts` that chooses between them.
//
// NOTHING OUTSIDE `src/storage/` MAY IMPORT THIS FILE. Not the routes, not
// `index.ts` at the service root — only `storage/index.ts`, which hands back
// the interface type. That constraint is the whole value of the exercise, so
// step 04 checks it with a grep rather than trusting it.
import type { Coins, Session, SessionRepository, Storage, WalletRepository } from './Repository.js';

class InMemorySessionRepository implements SessionRepository {
  readonly #sessions = new Map<string, Session>();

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
}

class InMemoryWalletRepository implements WalletRepository {
  readonly #balances = new Map<string, Coins>();

  open(sessionId: string, opening: Coins): Promise<Coins> {
    this.#balances.set(sessionId, opening);
    return Promise.resolve(opening);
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

/** Not exported past `storage/index.ts`. See that file. */
export function createInMemoryStorage(): Storage {
  return {
    sessions: new InMemorySessionRepository(),
    wallets: new InMemoryWalletRepository(),
  };
}
