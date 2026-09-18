// services/platform/src/storage/Repository.ts — the interfaces, and only the
// interfaces.
//
// Today: sessions, wallets, and — since step 14 — ROUND RECORDS. Step 04 wrote
// the first two and promised the third by name; this is that promise being kept,
// and the promise's real test was whether keeping it required changing the first
// two. It did not: `SessionRepository` and `WalletRepository` are byte-identical
// to step 04's, and `Storage` gained one field.
//
// Later: at step 28 a database implementation slotted in behind these same
// signatures — ARCHITECTURE §14 says that swap must be "one new class and no
// changes anywhere else".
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

import type { SpinResult } from '@rfs/contracts';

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

// ===========================================================================
// ROUNDS — step 14. §7.4's `OPEN → SETTLED`, and the idempotency key.
// ===========================================================================

/**
 * §7.4: "Every spin creates a round record that goes `OPEN → SETTLED`."
 *
 * There is no `VOID` and no `FAILED`. A round that never reached the maths is
 * REMOVED rather than marked (see `release`), so the two states in the
 * architecture are the only two that exist on disk — a third state invented
 * here would be a third state step 23's recovery has to answer for.
 */
export type RoundState = 'OPEN' | 'SETTLED';

/**
 * One round.
 *
 * **WHAT IT HOLDS IS CHOSEN AGAINST TWO QUESTIONS, and nothing else was kept:**
 *
 *   1. *Can it answer a replay?* — `result`, which is the exact `SpinResult`
 *      that was sent the first time. A replay recomputed from the stops would be
 *      a second answer to a question already answered, and the two could differ
 *      the moment anything about assembly changes. Storing the ANSWER rather
 *      than the ingredients is the only shape where a retry cannot drift.
 *   2. *Can it reproduce the spin?* — `seed` (§8.6) plus `betLevel` and
 *      `gameId`. Those three plus the game's math files regenerate the five
 *      offsets exactly. `forcedOffsets` is kept for the rounds where nothing was
 *      rolled, so a §8.7 round is identifiable as one rather than looking like a
 *      round whose seed went missing.
 *
 * **What is deliberately NOT here.** No grid, no events outside `result`, no
 * timing, no client IP, no user agent: every one of them is derivable, or is
 * data nothing has asked for. A record that stores what might be useful later is
 * a record nobody can say the meaning of.
 *
 * **`totalBet` is nullable and that is not laziness.** The platform does not
 * hold the bet ladder — it is `games/<id>/math/betLevels.json`, on the far side
 * of §5.2 — so what a spin COSTS is not known at the moment the round is
 * reserved. It is filled in at settlement, from the slot service's answer. A
 * non-null `totalBet` on an OPEN round would be a number the platform invented.
 */
export interface RoundRecord {
  /**
   * The CLIENT's id (§7.4), and the idempotency key.
   *
   * **Unique per SESSION, not globally** — see `RoundRepository` below, where
   * every method takes a session id alongside it.
   */
  readonly clientRoundId: string;
  /** The SERVER's id, in the `SpinResult`. Assigned once, at reservation. */
  readonly roundId: string;
  /** Whose round. Half of the key, and the reason another session cannot read it. */
  readonly sessionId: string;
  /** Which game. A session may enter more than one over its life. */
  readonly gameId: string;
  /** An index into that game's `betLevels` — never an amount. */
  readonly betLevel: number;
  readonly state: RoundState;
  /** Epoch ms, at reservation. */
  readonly openedAt: number;
  /** Epoch ms, at settlement; `null` while OPEN. */
  readonly settledAt: number | null;
  /** Whole coins, from the slot service. `null` while OPEN — see above. */
  readonly totalBet: number | null;
  /** §8.6's recorded seed, or `null` when the offsets were forced or not yet rolled. */
  readonly seed: string | null;
  /** §8.7's offsets when this round was forced, `null` otherwise. */
  readonly forcedOffsets: readonly number[] | null;
  /** The exact payload sent the first time. `null` while OPEN. */
  readonly result: SpinResult | null;
}

/** What a reservation needs before anything slow has happened. */
export interface NewRound {
  readonly clientRoundId: string;
  readonly roundId: string;
  readonly sessionId: string;
  readonly gameId: string;
  readonly betLevel: number;
  readonly forcedOffsets: readonly number[] | null;
}

/** What settlement fills in. Everything that was unknown at reservation. */
export interface RoundSettlement {
  readonly totalBet: number;
  readonly seed: string | null;
  readonly result: SpinResult;
}

/**
 * The answer to `reserve`: whether THIS call created the round, and the record
 * that now exists either way.
 *
 * `created` is the whole point of the method. A caller that had to ask "does it
 * exist?" and then "create it" would have two calls and therefore a gap.
 */
export interface RoundReservation {
  readonly created: boolean;
  readonly round: RoundRecord;
}

/**
 * Round records. Step 04 named this file's third repository and step 14 wrote it.
 *
 * ===========================================================================
 * `reserve` IS A TEST-AND-SET, AND THAT IS THE ENTIRE DESIGN OF THIS INTERFACE.
 * ===========================================================================
 *
 * The obvious shape — `has(id)` then `put(id, record)` — cannot be made correct,
 * and it cannot be fixed by the implementation either. Any caller of a two-call
 * interface writes this:
 *
 * ```ts
 * if (!(await rounds.has(id))) {        // ← both requests pass here
 *   const result = await spin();        // ← the yield point
 *   await rounds.put(id, result);       // ← both requests arrive here
 * }
 * ```
 *
 * and two concurrent requests with the same id both spin and both debit. **Node
 * being single-threaded does not save you**: `await` is a yield, and the second
 * request's `has` runs while the first is suspended inside `spin()`. Behind a
 * database the same shape is a SELECT and an INSERT with a window between them.
 *
 * So the interface offers no way to write it. One call decides, and the caller
 * is told which side of the decision it landed on. In memory that is a `Map`
 * check and set with no `await` between them; behind Postgres it is
 * `INSERT … ON CONFLICT DO NOTHING RETURNING`. **The atomicity is a property of
 * the SIGNATURE, which is the only place it can be guaranteed for both.**
 *
 * Every method takes `sessionId` as well as `clientRoundId`, and that pair is
 * the key. See `SpinRequest.clientRoundId` in `@rfs/contracts` for why the id is
 * scoped rather than global — in one sentence: it is chosen by a client this
 * server does not control, so a global key lets one player's replay of another's
 * id return that other player's balance.
 */
export interface RoundRepository {
  /**
   * Create this round if it does not exist, and say which happened. Atomic.
   * Never mutates an existing record.
   */
  reserve(round: NewRound): Promise<RoundReservation>;
  /** Read one. `undefined` when this session has no such round — including when another session does. */
  find(sessionId: string, clientRoundId: string): Promise<RoundRecord | undefined>;
  /** `OPEN → SETTLED`, with everything that was unknown at reservation. */
  settle(
    sessionId: string,
    clientRoundId: string,
    settlement: RoundSettlement,
  ): Promise<RoundRecord>;
  /**
   * Remove an OPEN round, so that the id can be used again.
   *
   * **Only legal on a round the caller reserved in this same call and then could
   * not carry through** — the slot service refused it, or was not there. The
   * round genuinely did not happen: no offsets, no debit, nothing to recover. A
   * `VOID` state instead would give step 23 a third answer to handle and §7.6
   * two, and would leave the client's id permanently spent on a spin it never
   * got.
   *
   * It is NOT a rollback of a settled round, and there is no method that is.
   */
  release(sessionId: string, clientRoundId: string): Promise<void>;
}

/** Everything the service persists, handed over as one object. */
export interface Storage {
  readonly sessions: SessionRepository;
  readonly wallets: WalletRepository;
  /** Added at step 14. Step 04 named it here before it existed. */
  readonly rounds: RoundRepository;
}
