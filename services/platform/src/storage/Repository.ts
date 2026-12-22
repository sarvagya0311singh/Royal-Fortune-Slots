// services/platform/src/storage/Repository.ts — the interfaces, and only the
// interfaces.
//
// Today: PLAYERS (step 29; their level and XP, step 30), sessions, wallets,
// and — since step 14 — ROUND RECORDS, which since step 23 can also FENCE an id
// that has no record (`RoundRepository.fence`). Step 30 added the bet gate and
// the XP to `settle`, the one act in which a player's money already moved. Step 04 wrote sessions and wallets and promised
// rounds by name; step 28 put a database behind all of them without changing a
// signature.
//
// STEP 29 — THE WALLET BELONGS TO THE PLAYER; THE SESSION ONLY POINTS AT IT.
// Until now the session owned the money (§9.4: "session ends" and "bankroll
// resets" were one event), and §7.3's promise that the balance "survives every
// disconnect" could not be true while §7.2 released the session on every close
// (step 26 measured the conflict). The signatures changed accordingly, and this
// time callers changed with them — no zero-diff rule governs step 29:
//
//   * `PlayerRepository` is new. A player is created WITH its wallet, in one
//     step, so "a player with no wallet" is a state nothing can produce.
//   * `Session` carries `playerId`. A session is the connection's and still
//     ends (`release`); it no longer takes anything with it but its fences.
//   * `WalletRepository` is keyed by player and is READ-ONLY: `balance`. Its
//     `open` moved into `players.create`; `close` was deleted (a wallet that
//     closes with a session is the bug ruling 2 removes); `debit` and `credit`
//     were deleted because money now moves inside `rounds.settle` (owner's Q3,
//     below).
//   * Rounds and fences are keyed by (player, clientRoundId), not (session, id).
//
// THE POINT OF THE FILE. An interface written after a second implementation
// exists is a description; one written before is a bet. Nothing outside
// `src/storage/` ever names a concrete class — `storage/index.ts` is the only
// export surface, and step 04's acceptance test is a grep rather than a promise.
//
// WHAT IS DELIBERATELY NOT HERE: the catalog. A list of games is static
// configuration, the same for every player and every process, and it does not
// need to survive a restart because it is not state — it is the program. It
// lives in `src/catalog/`.

import type { NextRound, SpinResult } from '@rfs/contracts';

import type { Standing } from '../levels.js';

/** Whole coins (§9.1). A player's spendable balance. */
export type Coins = number;

/** Which transport opened a session. Step 29, for debt 78's boot sweep (see `SessionRepository`). */
export type Transport = 'http' | 'socket';

/**
 * A player. Step 29. Anonymous: an id the browser keeps, and — since step 31 —
 * a display name it may choose. No login, no email (ruling 1). The id is a
 * bearer token for the wallet, minted by the SERVER (owner's Q2).
 */
export interface Player {
  /**
   * The SECRET key (step 46's name for it): the only thing the browser sends,
   * a bearer token for the wallet, never shown to anyone.
   */
  readonly id: string;
  /**
   * STEP 46. The PUBLIC player number — 1, 2, 3 … in creation order, assigned
   * by storage at `create` and never reused, however many players are deleted.
   * Safe to show and to log. It identifies NOTHING on its own: nothing looks a
   * player up by it, so a guessed number gets nobody's wallet.
   */
  readonly number: number;
  /** Epoch milliseconds. */
  readonly createdAt: number;
  /**
   * STEP 31. The name the player chose, or `null` until they choose one — shown
   * meanwhile as one derived from the player number, `GUEST1024` (step 46;
   * from the id before it) — `player/name.ts`. Already checked by
   * `checkPlayerName` when it was stored; the database checks it again.
   */
  readonly name: string | null;
  /**
   * STEP 53. The avatar the player chose, 1 to 8 (`AVATAR_COUNT`), or `null`
   * for the default picture. Already checked by `isAvatar` when it was stored;
   * the database checks it again (`008_avatars.sql`).
   */
  readonly avatar: number | null;
}

/**
 * Players. Step 29.
 *
 * `create` makes the player AND its wallet, seeded with `opening`, as one
 * atomic act. `answers.ts` used to open a wallet right after creating a session
 * "because a session without a wallet is a state nothing knows how to handle";
 * the same reasoning now applies one level up, and behind a database "right
 * after" is a window a crash can land in. One call has no window.
 */
export interface PlayerRepository {
  /** STEP 46: the new player's `number` is the next one storage has never handed out. */
  create(opening: Coins): Promise<Player>;
  /**
   * `undefined` for an id that is unknown — or not shaped like one. BY THE
   * SECRET KEY ONLY (step 46): there is deliberately no `findByNumber`.
   * STEP 47: ACTIVE players only — a retired player's key is unknown.
   */
  find(id: string): Promise<Player | undefined>;
  /**
   * STEP 30. The player's level and the XP into it (§9.7), as the row holds
   * them — a new player is `{ level: 1, xp: 0 }`. Read-only from outside
   * storage, like the wallet: a standing moves only inside `rounds.settle`,
   * with the round that earned it (ruling 2).
   */
  standing(id: string): Promise<Standing | undefined>;
  /**
   * STEP 31. Store a name the caller has ALREADY checked (`checkPlayerName`).
   * `false` when no such player exists. Not unique: two players may share one.
   */
  rename(id: string, name: string): Promise<boolean>;
  /**
   * STEP 53. Store an avatar the caller has ALREADY checked (`isAvatar`).
   * `false` when no such player exists. `rename`'s twin.
   */
  setAvatar(id: string, avatar: number): Promise<boolean>;
  /**
   * STEP 47 — DELETE ACCOUNT. RETIRE the player, as ONE act: lock the player
   * row, refuse if a round of theirs is still being settled, otherwise mark the
   * row deleted (with the moment) and end every session of theirs. Nothing is
   * erased — the name, the number, the rounds and the ledger stay — and from
   * then on `find` treats the secret key as unknown. Retiring is the only way a
   * player stops being found; there is no un-retire.
   */
  retire(id: string): Promise<RetireOutcome>;
}

/**
 * STEP 47. What `retire` did.
 *
 *   retired     done: the player's number, and the ids of the sessions that
 *               were ended with it (a transport closes their connections).
 *   unfinished  a round of this player's is OPEN — being settled right now —
 *               so NOTHING was written. Refused rather than waited for: the
 *               player sees why and presses YES again after the reels land.
 *   unknown     no ACTIVE player has this id (already retired, or never was).
 */
export type RetireOutcome =
  | { readonly retired: true; readonly number: number; readonly sessions: readonly string[] }
  | { readonly retired: false; readonly reason: 'unfinished' | 'unknown' };

/** One connection's session. Opaque to the client; a record to the server. */
export interface Session {
  readonly id: string;
  /** Epoch milliseconds. */
  readonly openedAt: number;
  /** Step 29. Whose wallet this session spends. Every session has one. */
  readonly playerId: string;
}

/**
 * Sessions — the CONNECTION's (§7.3: "the connection session is ephemeral. It
 * dies with the socket. A fresh one is free.").
 *
 * Every method is async even though the in-memory implementation answers
 * instantly: a database cannot be synchronous, and step 28 slotted one in
 * behind these signatures for exactly that reason.
 */
export interface SessionRepository {
  /**
   * Open a session for a player. `transport` is recorded because a SOCKET
   * session cannot outlive the process holding its socket, and step 29's rule
   * for debt 78 releases every socket session a dead process left open. An
   * HTTP session has no connection to die with, so it is not swept. STEP 41
   * (debt 122): "dead" is now PROVED, not assumed — the Postgres implementation
   * records which process opened the session and sweeps it only when that
   * process's lease has expired (`PostgresRepository.ts`). The in-memory
   * implementation has nothing to sweep: its sessions die with its process.
   */
  create(playerId: string, transport: Transport): Promise<Session>;
  find(id: string): Promise<Session | undefined>;
  /**
   * END a session (step 26). After this, `find` returns `undefined` for the id,
   * so every decider answers it with the same 401 a never-opened id gets.
   * Releasing an unknown id is not an error.
   *
   * **STEP 29: IT TOUCHES NO MONEY.** It used to be followed by
   * `wallets.close`, which ended the bankroll with the connection — step 26's
   * conflict between §7.2 and §7.3, and debt 71's lost win. The player's wallet
   * is untouched by any session ending. What does go with the session: the
   * fences it wrote (step 28's ruling on debt 55, kept).
   */
  release(id: string): Promise<void>;
  /**
   * STEP 49 (debts 131, 133): did this session END because its player was
   * RETIRED (DELETE ACCOUNT)? `true` for a released session whose player's status
   * is 'deleted' — however it was released, by whichever process. `false` for an
   * open session, an unknown id, or a living player's. It lets a 401 say "this
   * account was deleted" instead of "unknown session".
   */
  endedByRetirement(id: string): Promise<boolean>;
}

/**
 * Wallets — ONE PER PLAYER (step 29), and read-only from outside storage.
 *
 * There is no setter, and since step 29 no `debit` or `credit` either: the only
 * way money moves is `rounds.settle`, which moves it together with the round
 * that justifies it (owner's ruling Q3 at step 29, closing debt 76). A wallet
 * is opened by `players.create` and is never closed.
 */
export interface WalletRepository {
  balance(playerId: string): Promise<Coins | undefined>;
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
   * **Unique per PLAYER (step 29; per session before), not globally** — see
   * `RoundRepository` below, where every method takes a player id alongside it.
   */
  readonly clientRoundId: string;
  /** The SERVER's id, in the `SpinResult`. Assigned once, at reservation. */
  readonly roundId: string;
  /** Whose round — whose WALLET it settles into. Half of the key (step 29). */
  readonly playerId: string;
  /**
   * Which session SPUN it. History, not ownership, since step 29: a round
   * belongs to its player, and any of that player's sessions can find it.
   */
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
  readonly playerId: string;
  readonly sessionId: string;
  readonly gameId: string;
  readonly betLevel: number;
  readonly forcedOffsets: readonly number[] | null;
}

/** The two balances a settlement produced (§12.2): after the bet, and after the win. */
export interface SettledMoney {
  readonly balanceAfterBet: Coins;
  readonly balance: Coins;
}

/**
 * What settlement fills in. Everything that was unknown at reservation —
 * INCLUDING THE MONEY, since step 29.
 *
 * **WHY `settle` CARRIES THE MONEY NOW (owner's Q3, step 29; debt 76).** Step
 * 28 kept `wallets.debit` / `credit` as separate calls and made them atomic
 * with the round by an implicit unit of work: while a SESSION had a round open,
 * its moves were held as pending and written by `settle`. That rested on "every
 * wallet move made while a session has a round open belongs to that round" —
 * and step 29 broke it, not with a top-up (step 28's guess) but with a SECOND
 * SESSION ON THE SAME WALLET: a RECONNECT's session while the dropped one's
 * round still settles, or a second tab. Each session's pending money was
 * invisible to the other's 402 check. So the money moved in here, the
 * alternative step 28 recorded: the bet and the win are numbers on the
 * settlement, and the implementation debits, credits, records the round and its
 * ledger entries as ONE act — in Postgres one transaction whose debit is a
 * guarded `UPDATE … WHERE balance >= bet`, so the affordability check is the
 * database's and no pending state exists anywhere.
 *
 * **`result` is a FUNCTION of the two balances**, because the payload embeds
 * them (§12.2) and they are only known inside the act that moves the money. The
 * spin proxy still assembles the payload — storage does not learn its shape —
 * and the stored bytes are the bytes that are sent.
 */
export interface RoundSettlement {
  readonly totalBet: Coins;
  readonly totalWin: Coins;
  readonly seed: string | null;
  /**
   * STEP 30 — THE GATE. The player level this bet opens at, from the maths'
   * answer (`SlotSpinOutcome.minPlayerLevel`). Checked against the level read
   * INSIDE the act, under the player row's lock, so the platform — not the
   * client — enforces it (ruling 4). Below it: nothing is written and the answer
   * is `refused: 'locked'`.
   */
  /* STEP 95 (the owner's Q54 a): NOT asked on a FREE round (`gameState.free`): it stakes
     nothing, and it is owed at the bet that won it, whatever happens to the ladder later. */
  readonly minPlayerLevel: number;
  /**
   * STEP 30 — THE XP, IN THE SAME ACT AS THE MONEY (ruling 2). A PURE function
   * from the standing before this round to the standing after it (`levels.ts`'s
   * `award`, closed over the spin's `xpGained`). Storage calls it on the row it
   * has locked and writes what it returns in the same transaction as the debit,
   * the credit and the round — so a crash between paying a round and awarding
   * its XP is impossible, not unlikely. Storage learns no XP rule, as it learns
   * no payload shape.
   */
  readonly advance: (before: Standing) => Standing;
  /**
   * Builds the stored and sent payload from what only the act knows: the two
   * balances and (step 30) the standing before and after, from which the proxy
   * reads `progress` and whether a level was crossed.
   */
  readonly result: (money: SettledMoney, standing: { readonly before: Standing; readonly after: Standing }) => SpinResult;
  /**
   * STEP 89 (§19.3) — THE GAME'S STATE, CHECKED TWICE AND MOVED IN THE SAME ACT.
   * Storage learns no feature; these are the generic facts the spin proxy hands
   * it. Absent on every caller that predates step 89, which then behaves exactly
   * as before (a paid round, no row read, none written).
   */
  readonly gameState?: GameStateSettlement;
}

/**
 * STEP 89 (§19.3 steps 2, 5.2, 5.4, 5.5 and 5.7). What a settlement needs to
 * know about the player's row in this game.
 */
export interface GameStateSettlement {
  /** The game the round is in: the row's second key. */
  readonly gameId: string;
  /**
   * THE VERSION THE DECISION READ (§19.3 step 2), without a lock, before the
   * slot service was called: the row's `lastRoundId`, or `null` when there was
   * no row. Re-read UNDER THE LOCK at settlement; if it differs, another round in
   * this game settled in between and this one was computed from a state that is
   * no longer true: nothing is written, `refused: 'stateChanged'` (the 409).
   */
  readonly expectedVersion: string | null;
  /**
   * FREE: the decision found `next_round = 'free'`. No debit is taken (the win
   * is still credited), the round row records `free = true` and its locked bet,
   * and no debit entry is written. `totalBet` on the settlement is the LOCKED
   * bet, already checked against the row by the proxy (§19.3 step 4).
   */
  readonly free: boolean;
  /** The bet level the round row records: the LOCKED level on a free round, the client's otherwise. */
  readonly betLevel: number;
  /**
   * WHAT THE SERVICE DECLARED (§19.3 step 5.7): its new state (`null` = none)
   * and the next round's money facts. `declared` is true when the outcome
   * carried a non-null state or a free `next`: the row is then upserted. When
   * false, an existing row is reset to `state` NULL and `next_round` paid, and a
   * missing row stays missing (Synth Run: never a row).
   */
  readonly declared: boolean;
  readonly state: unknown;
  readonly next: NextRound;
}

/** STEP 89: one player's row in one game (§19.1), as storage hands it back. */
export interface GameStateRow {
  readonly playerId: string;
  readonly gameId: string;
  /** The opaque state, exactly as the service wrote it; `null` = none. */
  readonly state: unknown;
  readonly nextRound: NextRound;
  /** The round that last wrote this row: its version. */
  readonly lastRoundId: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

/**
 * STEP 89 (§19.2). A plain read, NO LOCK: `slot.state` answers from it, and the
 * spin's decision reads the version from it before calling the slot service. The
 * row is WRITTEN only by `rounds.settle`, inside the round's own transaction, so
 * this repository has no write method: there is no other way for a state to move.
 */
export interface GameStateRepository {
  find(playerId: string, gameId: string): Promise<GameStateRow | undefined>;
}

/**
 * The answer to `settle`. `settled: false` means NOTHING was written and the
 * round is still OPEN (the caller releases it), for one of two reasons, each
 * decided where its data is:
 *
 *   'locked'  (step 30) the player's level is below the bet's gate — the 403.
 *             Checked FIRST: a locked bet is refused whatever the wallet holds.
 *   'funds'   the wallet could not cover `totalBet` — the 402 (step 29).
 */
export type RoundSettleOutcome =
  | { readonly settled: true; readonly round: RoundRecord }
  /**
   * STEP 47. The player was RETIRED (DELETE ACCOUNT) after this round was
   * reserved — a spin from another tab that passed its session check a moment
   * before the retirement ended that session. Checked under the same player-row
   * lock as the gate, FIRST: a retired account takes no money in or out.
   */
  | { readonly settled: false; readonly refused: 'retired' }
  | { readonly settled: false; readonly refused: 'locked'; readonly level: number }
  | { readonly settled: false; readonly refused: 'funds'; readonly balance: Coins }
  /**
   * STEP 89 (§19.3 step 5.2, the owner's Q10 and Q3). The player's row in this
   * game is no longer the version the spin's decision read: another round in
   * this game (another tab) settled in between. Checked under the row lock,
   * after the player row and before any money. Nothing written; the 409.
   */
  | { readonly settled: false; readonly refused: 'stateChanged' };

/**
 * The answer to `reserve`: whether THIS call created the round, and the record
 * that now exists either way — or, since step 23, that the id is FENCED.
 *
 * `created` is the whole point of the method. A caller that had to ask "does it
 * exist?" and then "create it" would have two calls and therefore a gap.
 *
 * `fenced` (step 23): a recovery query already answered `UNKNOWN` for this id,
 * so the round is closed without ever having happened. There is no record to
 * return, and the caller must refuse the spin — see `fence`.
 */
export type RoundReservation =
  | { readonly created: true; readonly round: RoundRecord }
  | { readonly created: false; readonly round: RoundRecord }
  | { readonly created: false; readonly fenced: true };

/**
 * The answer to `fence`: did the asking PLAYER play a round under this id?
 *
 * Step 27 had four answers — the asker's own session, exactly one other
 * session, several other sessions (refused), nowhere — because it looked across
 * sessions by the id alone. **Step 29 scoped the read to the player and the id**
 * (debt 73), and the middle two collapsed: every session of a player sees that
 * player's rounds, the (player, id) pair is unique, and another player's round
 * is simply not found.
 *
 *   found    this player's round, OPEN or SETTLED.
 *   nowhere  this player has no round under the id, and it is now FENCED for
 *            this player — see `fence`.
 */
export type RoundFinding =
  | { readonly found: true; readonly round: RoundRecord }
  | { readonly found: false };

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
 * Every method takes `playerId` as well as `clientRoundId`, and that pair is
 * the key — the session's until step 29. See `SpinRequest.clientRoundId` in
 * `@rfs/contracts` for why the id is scoped rather than global (a global key
 * lets one player's replay of another's id return that other player's balance)
 * and why the scope moved from the session to the player (keyed by session, the
 * same id from a player's new session would be a second charge to one wallet).
 * The READ (`fence`) has the same key since step 29; step 27 had widened it to
 * the id alone.
 */
export interface RoundRepository {
  /**
   * Create this round if it does not exist, and say which happened. Atomic.
   * Never mutates an existing record.
   */
  reserve(round: NewRound): Promise<RoundReservation>;
  /** Read one. `undefined` when this player has no such round — including when another player does. */
  find(playerId: string, clientRoundId: string): Promise<RoundRecord | undefined>;
  /**
   * `OPEN → SETTLED` AND THE MONEY, as one act (step 29): debit `totalBet`,
   * credit `totalWin`, record the round and its ledger entries — or, if the
   * wallet cannot cover the bet, none of it (`settled: false`).
   */
  settle(
    playerId: string,
    clientRoundId: string,
    settlement: RoundSettlement,
  ): Promise<RoundSettleOutcome>;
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
  release(playerId: string, clientRoundId: string): Promise<void>;

  /**
   * CLOSE A ROUND ID THAT HAS NO RECORD, SO THAT IT CAN NEVER HAPPEN. Atomic.
   * Step 23, on the owner's ruling.
   *
   * Returns the record if one exists — the caller reports it (`SETTLED`,
   * `OPEN`) and nothing is fenced. Otherwise it marks the id FENCED and returns
   * `null`, and every later `reserve` of that id answers `{ fenced: true }`.
   * Fencing an already-fenced id is a no-op, so the query that calls it stays
   * idempotent.
   *
   * **WHY IT EXISTS: `UNKNOWN` WAS AN OBSERVATION, AND IT HAS TO BE A PROMISE.**
   * Step 23's test A2 swallowed a spin request, recovery asked and was told
   * `UNKNOWN`, the client returned the untouched balance and said "your bet was
   * not taken" — and then the browser silently re-sent the abandoned POST
   * (debt 46) and the platform ran it as a fresh spin and charged it. §7.6's
   * `UNKNOWN` ("it never reached the server") is only safe if the request can
   * never arrive AFTER the answer. The fence makes that true on the server,
   * which is the only place it can be made true: a request delayed anywhere in
   * the network arrives to find the id closed.
   *
   * **IT IS A MARK, NOT A THIRD `RoundState`.** Step 14 kept `OPEN → SETTLED` as
   * the only two states "so the two states in the architecture are the only
   * two that exist". A fenced id is not a round — it has no bet, no game, no
   * roundId, no seed — so it is not written as a `RoundRecord` with fields made
   * up. `find` still answers `undefined` for it, and the round query still
   * answers `UNKNOWN`, which is now simply true for ever.
   *
   * THE RACE, BOTH WAYS. Fence first: a spin that arrives afterwards is refused
   * at `reserve`, rolled nowhere and debited nothing. Reserve first: the fence
   * finds the record and returns it, and the query answers `OPEN` (the round
   * is still settling) until it settles or is released. There is no order in
   * which a round is both reported `UNKNOWN` and then charged.
   *
   * ---------------------------------------------------------------------------
   * STEP 27 WIDENED IT; STEP 29 SCOPED IT TO THE PLAYER.
   * ---------------------------------------------------------------------------
   *
   * Step 27: a socket drop released the session, so the RECONNECT's new session
   * asked about a round its old session played; scoped to the asking session
   * this found nothing, fenced the id and answered `UNKNOWN` about a round that
   * was taken and paid. So it looked in any session by the id alone — argued as
   * an idempotency key with no account behind it, and recorded as debt 73.
   *
   * Step 29: there is an account. The read is (player, id): every session of
   * the player finds the round, another player's id is `nowhere`. The FENCE is
   * the (player, id) pair's too: a late copy of the spin can only be a spend by
   * the same player, because spending is keyed by player (`reserve`).
   *
   * `askingSessionId` is not part of the key. It is the fence's LIFETIME: a
   * fence lives while the session that wrote it does (step 28's ruling on debt
   * 55), and step 29's boot sweep ends socket sessions a dead process left open
   * (debt 78).
   *
   * One method rather than a `find` beside a `fence`, for this interface's own
   * reason: "look, and fence if nothing" as two calls would have a gap between
   * them for a `reserve` to land in.
   */
  fence(playerId: string, askingSessionId: string, clientRoundId: string): Promise<RoundFinding>;
}

/** Everything the service persists, handed over as one object. */
export interface Storage {
  /** Added at step 29. */
  readonly players: PlayerRepository;
  readonly sessions: SessionRepository;
  readonly wallets: WalletRepository;
  /** Added at step 14. Step 04 named it here before it existed. */
  readonly rounds: RoundRepository;
  /** STEP 89 (§19.1–§19.2): each player's state in each game, read only; `rounds.settle` writes it. */
  readonly gameStates: GameStateRepository;
  /**
   * STEP 62 (debt 122): the last thing a graceful shutdown does, after every
   * socket is closed and every session released. Postgres stops its lease
   * renewal and ends its pool; the in-memory Maps have nothing to close. Nothing
   * may be asked of this storage afterwards.
   */
  close(): Promise<void>;
}
