// services/platform/src/storage/Repository.ts — the interfaces, and only the
// interfaces.
//
// Today: sessions and wallets, which is all the per-player state that exists.
// Later: round records (step 14), and at step 28 a database implementation
// slotted in behind these same signatures — ARCHITECTURE §14 says that swap
// must be "one new class and no changes anywhere else".
//
// THE POINT OF THE FILE. An interface written after a second implementation
// exists is a description; one written before is a bet. This is the bet, and
// it is only worth anything if nothing outside `src/storage/` ever names a
// concrete class — which is why `storage/index.ts` is the only export surface
// and why step 04's acceptance test is a grep rather than a promise.
//
// WHAT IS DELIBERATELY NOT HERE: the catalog. A list of games is static
// configuration, the same for every player and every process, and it does not
// need to survive a restart because it is not state — it is the program. It
// lives in `src/catalog/` and it will not move behind a Repository at step 28.
// Putting it here would make "what does the database own?" a harder question
// for no benefit.

/** Whole coins (§9.1). A player's spendable balance. */
export type Coins = number;

/** One player's session. Opaque to the client; a record to the server. */
export interface Session {
  readonly id: string;
  /** Epoch milliseconds. Part 2's idle timer (§7.2) reads this; nothing does yet. */
  readonly openedAt: number;
}

/**
 * Sessions.
 *
 * Every method is async even though the in-memory implementation answers
 * instantly. That is not ceremony: a database implementation cannot be
 * synchronous, and an interface that is synchronous today forces every caller
 * to change shape at step 28 — which is exactly the rewrite the interface
 * exists to prevent. The cost is an `await` that resolves immediately.
 */
export interface SessionRepository {
  create(): Promise<Session>;
  find(id: string): Promise<Session | undefined>;
}

/**
 * Wallets, keyed by session.
 *
 * `credit` and `debit` rather than a `setBalance`, because the server decides
 * money (§9.4) and a setter would let a caller compute a balance and hand it
 * over — which is the arithmetic the architecture keeps on one side of the
 * wire. Neither is called in step 04; they exist because designing them now,
 * while there is no caller to accommodate, is the only time the shape is free.
 */
export interface WalletRepository {
  /** Open a wallet for a session, seeded with the starting bankroll. */
  open(sessionId: string, opening: Coins): Promise<Coins>;
  balance(sessionId: string): Promise<Coins | undefined>;
  credit(sessionId: string, amount: Coins): Promise<Coins>;
  debit(sessionId: string, amount: Coins): Promise<Coins>;
}

/** Everything the service persists, handed over as one object. */
export interface Storage {
  readonly sessions: SessionRepository;
  readonly wallets: WalletRepository;
}
