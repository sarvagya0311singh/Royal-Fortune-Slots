// services/platform/src/slot/spinProxy.ts — THE ROUND. §7.4 made real.
//
// Today: `POST /slot/:gameId/spin` — identify the caller, RESERVE the round,
// ask the slot service to roll and score, move the wallet, RECORD the round, and
// only then answer. Since step 30 the same act also checks the bet's gate
// against the player's level (403) and awards the spin's XP (`../levels.ts`). Later: at step 25 the browser's half of this becomes a
// socket frame and this file does not change at all; step 23 builds the client
// that retries into it.
//
// It is `configProxy.ts`'s shape, deliberately unchanged: a plain request object
// in, a plain `{status, body}` out, no `node:http`, testable with no server
// running. `/spin` is the second thing this platform proxies and there was no
// reason for it to look different.
//
// ===========================================================================
// 1 · SETTLING PRECEDES SENDING — the sentence this whole step exists to teach
// ===========================================================================
//
// The round is debited, evaluated, credited and RECORDED **before** the response
// leaves this process. The argument is three lines long and each one matters:
//
//   * **A client can never distinguish a lost REQUEST from a lost REPLY.** Both
//     are silence in the browser (§7.5). There is no header, no timeout value
//     and no amount of cleverness that separates them from the outside.
//   * **If the reply is lost AFTER settling, nothing is lost.** The client
//     re-sends the same `clientRoundId`, and this file returns the recorded
//     result. One debit, one roll, one record, two identical replies.
//   * **If the server sent FIRST and settled after, a crash in between loses
//     money with no record that anything happened** — and no amount of client
//     retry can recover it, because the retry would find no round, spin again,
//     and charge again for a spin the player already paid for. That state is
//     unrecoverable by construction: the only witness died with the process.
//
// The asymmetry is the whole point. Settling first can only ever cost a REPLY,
// which is retryable. Sending first can cost the LEDGER, which is not.
//
// `PLATFORM_CRASH_AFTER_SETTLE=1` puts a `process.exit` at exactly that seam so
// the claim can be demonstrated rather than believed. See `../config.ts`.
//
// ===========================================================================
// 2 · THE ORDER OF THE MONEY, AND WHERE IT DEPARTS FROM §7.4's DIAGRAM
// ===========================================================================
//
// §7.4's sequence diagram reads: open round · debit bet → `P→S spin { reelset,
// paytable, paylines, totalBet }` → credit win · settle. **This file cannot do
// that, and the reason is in the diagram's own label.**
//
// That label has the PLATFORM sending the maths and the bet AMOUNT. The platform
// has neither. §5's other diagram says `M -.->|read at load| S` — the maths is
// read by the SLOT service, which step 11 built — and `eslint.config.js` denies
// every `.ts` file in this repository any path into `games/`, so this process
// physically cannot open `betLevels.json`. A bet LEVEL is an index; what it
// costs in coins is a fact only the far side holds.
//
// So the debit cannot precede the call: the amount to debit is part of the
// call's ANSWER. The order here is:
//
//     reserve OPEN  ->  call the slot service  ->  check balance  ->  debit  ->
//     credit  ->  SETTLE  ->  send
//
// **Everything §7.4 guarantees survives exactly**: the round is opened first, so
// nothing can happen unrecorded; the wallet is moved and the round is settled
// before the reply is written. What changes is only the instant the wallet map
// is touched, and nothing can observe that instant — a crash before the debit
// leaves an OPEN round and an untouched wallet, which is precisely the state
// §7.6 calls recoverable.
//
// **THE TWO ALTERNATIVES, AND WHY NEITHER WAS TAKEN.** (a) The platform could
// cache each game's `betLevels` from the config it already proxies. That is a
// copy of the maths on the wrong side of §5.2, and a stale one the moment the
// slot service restarts on an edited ladder — a wrong debit that nothing would
// catch. (b) `SpinSource.join(gameId)` (§7.1) could store the ladder on the
// session at entry. Same staleness, plus a new failure mode (spin before join)
// and session state that step 15 has not designed yet. **Raised for the owner
// rather than settled quietly** — see `docs/steps/14-slot-service-spin.md`.
//
// ===========================================================================
// 3 · THE RACE THE RESERVATION EXISTS FOR
// ===========================================================================
//
// This is broken, and it is the shape everybody writes first:
//
// ```ts
// if (!rounds.has(id)) { await slotService.spin(); rounds.set(id, result) }
// ```
//
// Two concurrent requests both pass `has()` before either reaches `set()`, and
// both spin and both debit. **Node being single-threaded does not save you** —
// the `await` IS the yield point, and the second request runs its `has()` while
// the first is suspended waiting on a socket.
//
// Two mechanisms, answering two different questions:
//
//   * `rounds.reserve()` — a TEST-AND-SET in the repository, one call, no gap.
//     It answers *"has this round already happened?"* and it is the one that
//     survives a restart and (later) a second process.
//   * `inFlight` below — one promise per key, registered SYNCHRONOUSLY. It
//     answers *"what should I do while it is happening?"*, and the answer is
//     "await the same promise", so two simultaneous requests get **the same
//     object** and therefore byte-identical replies rather than one of them
//     getting a 409.
//
// The in-flight map is not state and is not a source of truth: it is empty on
// every restart, and losing it costs nothing, because the RECORD is what
// decides.
import type {
  LevelUpEvent,
  NextRound,
  SlotSpinOutcome,
  SlotSpinRequest,
  SpinRequest,
  SpinResult,
} from '@rfs/contracts';
import { NEXT_ROUND_PAID, SCHEMA_VERSION } from '@rfs/contracts';

import { slotServiceOrigin } from '../catalog/slotServices.js';
import { slotRequestInit } from './sigv4.js';
import { slotAnsweredWrongly, slotRefused, slotTimedOut, slotUnreachable } from './upstreamFailure.js';
import { CRASH_AFTER_SETTLE, CRASH_ENV, GAME_STATE_MAX_BYTES, isUpstreamTimeout, UPSTREAM_TIMEOUT_MS } from '../config.js';
import { award, progressFor, xpFor } from '../levels.js';
import type { Storage } from '../storage/index.js';
import { accountDeleted, sessionRefusal } from '../player/sessionRefusal.js'; // step 49
import { describeError, shortKey } from '../secrets.js';
// THE LOGGER (logging pass): `round` for the round's life — open, replay,
// refusal, release, settle — and `wallet` for every debit and credit with the
// balance either side. Every line carries the clientRoundId's first 8 characters,
// the same 8 the client prints, so a Chrome line and a terminal line pair by eye.
import { createLogger, rid } from '@rfs/server-log';

const log = createLogger('platform');

/** What the transport has already extracted. No headers, no socket, no Node. */
export interface SpinProxyRequest {
  readonly gameId: string;
  /** Exactly what arrived in the session header, or null if absent. */
  readonly sessionId: string | null;
  /** The parsed JSON body, unvalidated. Same reasoning as the slot side's `body`. */
  readonly body: unknown;
}

/** What to send. The caller decides how it travels. Same shape as `configProxy`'s. */
export interface SpinProxyResult {
  readonly status: number;
  readonly body: unknown;
}

/**
 * Rounds currently being settled, keyed by session + client id.
 *
 * STEP 29: STILL THE SESSION, deliberately. This table is consulted before the
 * first `await` (see `settleSpin`), and the session's PLAYER is not known until
 * `sessions.find` answers. So it joins concurrent duplicates arriving on one
 * session — the browser's own re-send, the case it was built for. The same id
 * sent concurrently from TWO sessions of one player is stopped one level down,
 * by `rounds.reserve`'s (player, id) key: the second finds the first OPEN and
 * is refused 409, never rolled and never charged.
 *
 * MODULE-LEVEL and deliberately NOT in `Storage`: a promise cannot be persisted,
 * and this table must not survive anything. If the process dies mid-round, the
 * OPEN record is what recovery reads (§7.6) — an in-flight entry that outlived
 * its process would be a promise nobody is ever going to resolve.
 *
 * Entries are removed when the round finishes, in a `finally`, so a failed spin
 * does not wedge an id forever. By then the record is either SETTLED or gone.
 */
const inFlight = new Map<string, Promise<SpinProxyResult>>();

/** The round key. NUL as the separator; `readSpinRequest` refuses a NUL in an id. */
function roundKey(sessionId: string, clientRoundId: string): string {
  return `${sessionId}\u0000${clientRoundId}`;
}

function bad(status: number, error: string, hint: string): SpinProxyResult {
  return { status, body: { error, hint } };
}

/** A validated spin request, or the refusal to send instead. */
interface GoodSpin {
  readonly clientRoundId: string;
  readonly betLevel: number;
  readonly forcedOffsets: readonly number[] | null;
}
type ParsedSpin = GoodSpin | { readonly error: SpinProxyResult };

/**
 * Settle one spin.
 *
 * **THIS FUNCTION IS NOT `async`, AND THAT IS THE POINT.** Everything down to
 * the `inFlight.set` runs synchronously, in one uninterruptible turn, because
 * there is no `await` in it. An `async` function would behave identically —
 * code before the first `await` also runs synchronously — but it would make the
 * guarantee depend on the reader knowing that rule, and on nobody ever adding an
 * innocuous `await` above the reservation. Written this way, adding one is a
 * compile error rather than a silent race.
 *
 * The slow work is in `runSpin`, below the yield point, where it belongs.
 */
export function settleSpin(request: SpinProxyRequest, storage: Storage): Promise<SpinProxyResult> {
  // -- 1. WHO IS ASKING (synchronous) --------------------------------------
  const sessionId = request.sessionId;
  if (sessionId === null || sessionId === '') {
    return Promise.resolve(
      bad(
        401,
        'no session: this request carried no x-session-id header',
        'A spin debits a wallet, and a wallet belongs to one player. Open a session first ' +
          '(POST /session/open) and send its sessionId in the x-session-id header.',
      ),
    );
  }

  // -- 2. THE BODY (synchronous) -------------------------------------------
  const parsed = readSpinRequest(request.body);
  if ('error' in parsed) return Promise.resolve(parsed.error);

  // -- 3. THE RESERVATION, BEFORE ANY `await` ------------------------------
  //
  // See §3 of this file's header. The `get` and the `set` below have nothing
  // between them, so no second request can arrive in the gap — there is no gap.
  const key = roundKey(sessionId, parsed.clientRoundId);
  const running = inFlight.get(key);
  if (running !== undefined) {
    // THE SAME PROMISE OBJECT, not a copy of its answer. Two concurrent
    // requests therefore serialise onto one settlement and receive identical
    // bytes — which is the half of idempotency sequential testing cannot see,
    // and the half that actually breaks in production.
    return running;
  }
  const settlement = runSpin(request, sessionId, parsed, storage).finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, settlement);
  return settlement;
}

/**
 * Narrow the body, field by field.
 *
 * **The platform validates only what IT uses**, and that is a shorter list than
 * it looks: the version, the id it keys a round by, and that a bet level is a
 * whole number at all. Whether `2` is a level on this machine is a fact about
 * `betLevels.json`, which lives on the other side of §5.2, so that refusal comes
 * back from the slot service and is passed through. Duplicating the check here
 * would mean the platform holding an opinion about a ladder it cannot read, and
 * the two opinions would diverge on the day the ladder changed.
 */
function readSpinRequest(body: unknown): ParsedSpin {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return {
      error: bad(
        400,
        'the spin request body is not a JSON object',
        'POST a SpinRequest: { "schemaVersion": 1, "clientRoundId": "<uuid>", "betLevel": 2 }.',
      ),
    };
  }
  const r = body as Partial<SpinRequest>;

  if (r.schemaVersion !== SCHEMA_VERSION) {
    return {
      error: bad(
        400,
        `spin request schemaVersion ${JSON.stringify(r.schemaVersion)} is not this platform's ${String(SCHEMA_VERSION)}`,
        'Every payload carries its version from the very first one (§12.0), requests included.',
      ),
    };
  }

  const id = r.clientRoundId;
  if (typeof id !== 'string' || id === '') {
    return {
      error: bad(
        400,
        `clientRoundId ${JSON.stringify(id)} is not an id`,
        'The client generates one per press of spin (§7.4). It is the ONLY thing standing ' +
          'between a retry and a double debit: send the same one twice and you get the same ' +
          'result back, debited once.',
      ),
    };
  }
  if (id.length > 128 || id.includes('\u0000')) {
    // Length, because it is a map key chosen by the caller and an unbounded one
    // is unbounded memory. NUL, because the round key joins two caller-visible
    // strings with it — belt and braces beside the repository's own note.
    return {
      error: bad(
        400,
        'clientRoundId is longer than 128 characters or contains a NUL byte',
        'It is an opaque id of at most 128 characters — a UUID is 36.',
      ),
    };
  }

  if (typeof r.betLevel !== 'number' || !Number.isInteger(r.betLevel)) {
    return {
      error: bad(
        400,
        `betLevel ${JSON.stringify(r.betLevel)} is not a whole number`,
        'betLevel is an INDEX into this game’s betLevels (§12.1), never an amount of coins — ' +
          'the server decides what a spin costs (§9.4). WHICH indexes exist is the slot ' +
          'service’s answer, not this one’s.',
      ),
    };
  }

  // FORWARDED WITHOUT AN OPINION. §8.7's gate is on the slot service, which is
  // the only process that could act on the field — see that service's
  // `config.ts` for why there is exactly one gate and why it refuses loudly.
  const forced: unknown = (r as { forcedOffsets?: unknown }).forcedOffsets;
  return {
    clientRoundId: id,
    betLevel: r.betLevel,
    forcedOffsets: forced === undefined || forced === null ? null : (forced as readonly number[]),
  };
}

/**
 * Everything after the yield point: the reservation, the roll, the money, the
 * record, and only then the answer.
 */
async function runSpin(
  request: SpinProxyRequest,
  sessionId: string,
  parsed: GoodSpin,
  storage: Storage,
): Promise<SpinProxyResult> {
  const session = await storage.sessions.find(sessionId);
  if (session === undefined) {
    // STEP 49 (debts 131, 133): the account-deleted body when that is why.
    return {
      status: 401,
      body: await sessionRefusal(storage, sessionId, {
        error: `unknown session '${shortKey(sessionId)}'`, // step 49: never echoed whole (debt 129)
        hint:
          'This platform has no record of that session. Part 1 keeps sessions in memory (§9.4), so ' +
          'restarting the platform service forgets every one of them — and with them every round ' +
          'record, so a retry after a platform restart would be a NEW spin.',
      }),
    };
  }

  const origin = slotServiceOrigin(request.gameId);
  if (origin === undefined) {
    return bad(
      404,
      `no such game '${request.gameId}'`,
      'This platform knows of no slot service for that id. Check GET /games for the ids it does ' +
        'serve. NOTE: this is NOT "the slot service is down" — nothing was called, because there ' +
        'was no address to call.',
    );
  }

  // -- THE RESERVATION -----------------------------------------------------
  //
  // One call. See `RoundRepository.reserve`: a `has` followed by a `set` cannot
  // be made correct in any implementation, so the interface does not offer one.
  const roundId = `r_${crypto.randomUUID()}`;
  const reservation = await storage.rounds.reserve({
    clientRoundId: parsed.clientRoundId,
    roundId,
    // STEP 29: the round is the PLAYER's — the key and the wallet — and the
    // session is recorded as the one that spun it.
    playerId: session.playerId,
    sessionId: session.id,
    gameId: request.gameId,
    betLevel: parsed.betLevel,
    forcedOffsets: parsed.forcedOffsets,
  });

  const id = rid(parsed.clientRoundId);

  if ('fenced' in reservation) {
    log.round(() => `[${id}] REFUSED 409 · a recovery query already answered UNKNOWN for this id (the fence) · nothing rolled, nothing debited`);
    // STEP 23: A RECOVERY QUERY ALREADY ANSWERED `UNKNOWN` FOR THIS ID. The
    // client was told the round never happened and returned the player's
    // untouched balance; running it now would make that answer false and
    // charge a spin the player was told was not taken. Nothing is rolled and
    // nothing is debited. This is how a late copy of the request — the
    // browser's own silent re-send (debt 46), or one delayed anywhere else —
    // is turned away.
    return bad(
      409,
      `round '${parsed.clientRoundId}' was declared UNKNOWN by a recovery query and is closed`,
      'GET /round answered UNKNOWN for this id, so it can no longer be played: nothing was ' +
        'rolled and nothing was debited. A new spin needs a new clientRoundId.',
    );
  }

  if (!reservation.created) {
    const known = reservation.round;
    if (known.state === 'SETTLED' && known.result !== null) {
      log.round(() => `[${id}] REPLAY of SETTLED ${known.result?.roundId ?? '?'} · the stored payload, no roll, no debit`);
      // THE REPLAY. The stored payload, not a recomputed one — see
      // `RoundRecord`. No second roll, no second debit, and the bytes are the
      // ones the client may already have half-received.
      return { status: 200, body: known.result };
    }
    log.round(() => `[${id}] REFUSED 409 · already OPEN and never settled · not re-rolled`);
    // OPEN, and not in this process's in-flight table — so the process that
    // opened it died before settling it. Answering 409 rather than rolling
    // again is the only safe move: this round may already have been paid for.
    return bad(
      409,
      `round '${parsed.clientRoundId}' is already open and was never settled`,
      'A previous attempt at this round reached this platform and did not finish. It was NOT ' +
        're-rolled, because a round that may already have been paid for must not be paid for ' +
        `twice. Ask GET /round?clientRoundId=${parsed.clientRoundId} for its state.`,
    );
  }

  // STEP 89 · §19.3 step 2 — DECIDE, WITHOUT A LOCK. The player's row in this
  // game, if any: its version (`lastRoundId`, or none) is what the settlement
  // re-checks under the locks (the owner's Q10: no lock is held across the AWS
  // call). A row whose next round is FREE makes this round FREE at the LOCKED
  // bet, and the client's `betLevel` is ignored (the owner's A77-3: the bet
  // controls are locked anyway, "that is only a safety net"). Otherwise PAID at
  // the client's level. Synth Run never has a row: every round paid, as before.
  const stateRow = await storage.gameStates.find(session.playerId, request.gameId);
  const locked = stateRow?.nextRound.kind === 'free' ? stateRow.nextRound : null;
  const free = locked !== null;
  const betLevel = locked !== null ? locked.betLevel : parsed.betLevel;

  log.round(
    () =>
      `[${id}] OPEN ${roundId} · ${request.gameId} · level ${String(betLevel)}` +
      (locked !== null
        ? ` · FREE at the locked bet ${locked.totalBet.toLocaleString('en-US')}` +
          (parsed.betLevel === locked.betLevel ? '' : ` (the client sent level ${String(parsed.betLevel)}, ignored)`)
        : '') +
      (parsed.forcedOffsets === null ? '' : ` · FORCED [${parsed.forcedOffsets.join(',')}]`) +
      ' · asking the slot service',
  );
  /** Every release, with its reason. Released first, then said. */
  const releaseRound = async (why: string): Promise<void> => {
    await storage.rounds.release(session.playerId, parsed.clientRoundId);
    log.round(() => `[${id}] RELEASED ${roundId} · ${why} · nothing rolled into the ledger, nothing debited`);
  };

  // ------ from here on, every exit either SETTLES or RELEASES the round ----
  try {
    // -- THE ROLL AND THE SCORE, on the far side of §5.2 -------------------
    const upstream = `${origin}/slot/${request.gameId}/spin`;
    // STEP 89 (§19.4): `free` and `state` are sent ONLY when they have a value,
    // so a Synth Run request is byte for byte what it was before.
    const ask: SlotSpinRequest = {
      schemaVersion: SCHEMA_VERSION,
      betLevel,
      ...(parsed.forcedOffsets === null ? {} : { forcedOffsets: parsed.forcedOffsets }),
      ...(free ? { free: true } : {}),
      ...(stateRow === undefined || stateRow.state === null ? {} : { state: stateRow.state }),
    };

    let response: Response;
    try {
      // STEP 23: A DEADLINE ON THE UPSTREAM (debt 11). `AbortSignal.timeout`
      // covers the headers AND the body read below, so a slot service that
      // accepts the connection and never finishes answering is given up on
      // at `UPSTREAM_TIMEOUT_MS` — before the client's own 8 s — rather than
      // held open forever with the round reserved. See `../config.ts`.
      //
      // STEP 35: THE BODY IS SERIALISED ONCE, HERE, and `slotRequestInit` hashes
      // and sends those same bytes — signed (SigV4) when AWS credentials are
      // configured. With none it returns method, Content-Type and this string,
      // which is exactly what this call passed before step 35.
      response = await fetch(upstream, {
        ...slotRequestInit('POST', upstream, JSON.stringify(ask)),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      });
    } catch (cause) {
      if (isUpstreamTimeout(cause)) {
        await releaseRound(`the slot service gave no answer in ${String(UPSTREAM_TIMEOUT_MS)} ms`);
        return upstreamTimedOut(request.gameId, upstream);
      }
      // STEP 42 (debt 111): the address and the cause go to the LOG; the body
      // says what happened and what to do (`upstreamFailure.ts`). Until step 42
      // the hint named the address — in production, the Lambda's Function URL.
      log.error(
        `[platform] slot service unreachable at ${upstream} — the game EXISTS (it has an address); is its ` +
          'process running? Locally: `pnpm slot`. THE ROUND WAS RELEASED: nothing rolled, nothing debited; ' +
          'the same clientRoundId may be sent again. The platform does not retry; the client recovers (step 23).',
        cause,
      );
      await releaseRound('the slot service could not be reached');
      return { status: 502, body: slotUnreachable(request.gameId, 'spin') };
    }

    if (!response.ok) {
      // The body read can time out too (the signal covers it). Caught here so
      // the round is RELEASED — nothing has been debited yet — rather than
      // escaping to the outer `catch`, which leaves a round OPEN on purpose
      // for the case where money may have moved.
      let detail: string;
      try {
        detail = await response.text();
      } catch (cause) {
        await releaseRound("the slot service's refusal could not be read");
        if (isUpstreamTimeout(cause)) return upstreamTimedOut(request.gameId, upstream);
        throw cause;
      }
      await releaseRound(`the slot service answered HTTP ${String(response.status)}`);
      // A 400 UPSTREAM IS THE CALLER'S FAULT, NOT A BAD GATEWAY. The slot
      // service answers 400 for a bet level that is not an index and for
      // forcedOffsets with the gate shut — both are facts about the REQUEST, and
      // dressing them as 502 would send the caller looking at a process that is
      // working perfectly. Every other upstream status is a 502.
      //
      // STEP 42 (debt 111): in BOTH branches the upstream's own body goes to the
      // log and never to the player. Until step 42 the 400 carried it as
      // `upstream` and the 502's hint quoted it with the address — and in
      // production a body can be AWS's ("Credential should be scoped to a valid
      // region."), not ours: nothing here can tell the two apart.
      log.error(
        `[platform] slot service ${upstream} returned HTTP ${String(response.status)}: ${detail} · ` +
          'the round was released; nothing was debited',
      );
      if (response.status === 400) {
        return {
          status: 400,
          body: {
            error: `the slot service for '${request.gameId}' refused this spin (HTTP 4xx)`,
            hint:
              'The maths refused the request itself (a bet level it does not have, forced ' +
              'offsets with its debug gate shut, or a stored game state it cannot use). Nothing was debited: the round was released, ' +
              'so this clientRoundId may be reused.',
          },
        };
      }
      return { status: 502, body: slotRefused(request.gameId, 'spin', response.status) };
    }

    let outcome: SlotSpinOutcome;
    try {
      outcome = (await response.json()) as SlotSpinOutcome;
    } catch (cause) {
      await releaseRound('the slot service answered with a body that could not be read as JSON');
      if (isUpstreamTimeout(cause)) return upstreamTimedOut(request.gameId, upstream);
      log.error(`[platform] slot service ${upstream} returned non-JSON (the round was released; nothing was debited):`, cause);
      return { status: 502, body: slotAnsweredWrongly(request.gameId, 'spin') };
    }

    const complaint = checkOutcome(outcome, request.gameId, upstream) ?? checkDeclaration(outcome, locked, request.gameId, upstream);
    if (complaint !== null) {
      await releaseRound("the slot service's outcome failed the platform's checks");
      return complaint;
    }

    // -- THE MONEY, THE PAYLOAD AND THE RECORD — ONE ACT (step 29) ---------
    //
    // `totalBet` came BACK from the maths (see §2 of this file's header). This
    // is the first line in the whole request that touches player data;
    // everything above it could have been done for a player who does not exist.
    //
    // UNTIL STEP 29 this was five calls: read the balance (the 402 check),
    // debit, credit, build the payload, settle. Step 28 made them atomic under
    // Postgres by holding the debit and credit as PENDING money on the
    // session's open round (debt 76's assumption). Step 29 put the wallet on the
    // player, whose several sessions could each pass the 402 check on the same
    // coins, so the owner chose the alternative step 28 recorded (Q3): the bet
    // and the win go INTO `settle`, which debits, credits, records the round
    // and its ledger entries as one act, and decides "can the wallet cover
    // it?" at the moment the money moves (under Postgres, a guarded UPDATE
    // under the wallet row's lock). Nothing here reads a balance and then acts
    // on it later.
    //
    // §12.2 in full, assembled HERE (storage does not learn the payload's
    // shape) from the two balances the settlement produced. `roundId` is THIS
    // platform's, not the slot service's — the maths keeps no ledger and has no
    // id to give. Both balances computed here and neither by the client (§7.5).
    //
    // STEP 30 — THE GATE AND THE XP JOIN THE SAME ACT (rulings 2 and 4). The
    // maths said which player level this bet opens at (`minPlayerLevel`, sent
    // back like `totalBet`); `settle` checks it against the level it reads under
    // the player row's lock, so the PLATFORM enforces the gate and the client
    // only predicts it. The XP is `xpFor(totalBet)` — one for one, the owner's
    // answer — and `award` moves the player's standing in the same transaction
    // as the money, so no crash can pay a round and not award its XP, or the
    // reverse. A `levelUp` is appended AFTER the slot service's `lineWin`s: the
    // maths' events stay in payline order, and the platform's comes last.
    //
    // STEP 89 (§19.3 steps 5.4–5.8) — A FREE ROUND takes no debit and earns no
    // XP (XP is coins staked, and a free round stakes none: D17); the service's
    // new state and its declaration about the NEXT round move in this same act.
    // `declared` (a state, or a free next round) upserts the player's row; with
    // neither, an existing row is reset and a missing one stays missing.
    const xpGained = free ? 0 : xpFor(outcome.totalBet);
    const newState: unknown = outcome.state ?? null;
    const next: NextRound = outcome.next ?? NEXT_ROUND_PAID;
    const outcomeOfSettle = await storage.rounds.settle(session.playerId, parsed.clientRoundId, {
      totalBet: outcome.totalBet,
      totalWin: outcome.totalWin,
      seed: outcome.seed,
      minPlayerLevel: outcome.minPlayerLevel,
      advance: (before) => (free ? before : award(before, xpGained)),
      gameState: {
        gameId: request.gameId,
        expectedVersion: stateRow?.lastRoundId ?? null,
        free,
        betLevel,
        declared: newState !== null || next.kind === 'free',
        state: newState,
        next,
      },
      result: ({ balanceAfterBet, balance }, { before, after }): SpinResult => {
        const levelUp: readonly LevelUpEvent[] =
          after.level > before.level ? [{ type: 'levelUp', from: before.level, to: after.level }] : [];
        return {
          schemaVersion: SCHEMA_VERSION,
          roundId,
          reelStops: outcome.reelStops,
          totalWin: outcome.totalWin,
          balanceAfterBet,
          balance,
          events: [...outcome.events, ...levelUp],
          xpGained,
          progress: progressFor(after),
          // STEP 89 (§19.4): always sent by this platform; a reader treats absence as false / null / paid.
          free,
          state: newState,
          nextRound: next,
        };
      },
    });

    // STEP 47: the account was DELETED between this spin's session check and its
    // settlement (another tab pressed YES). Nothing was written and no money
    // moved; the round is released, and the answer is the ended session's 401.
    if (!outcomeOfSettle.settled && outcomeOfSettle.refused === 'retired') {
      await releaseRound('the player was retired (DELETE ACCOUNT) while this spin was in flight');
      // STEP 49: with the contract's reason, so the client shows THIS ACCOUNT WAS DELETED.
      return { status: 401, body: accountDeleted() };
    }

    // STEP 89 (§19.3 step 5.2, §19.5; the owner's Q3 and Q10): ANOTHER ROUND IN
    // THIS GAME SETTLED BETWEEN THIS SPIN'S DECISION AND ITS SETTLEMENT (another
    // tab). This round was computed from a state that is no longer true, so it
    // must not settle: nothing was written, the round is released, and the
    // client asks `slot.state` for what is true now.
    if (!outcomeOfSettle.settled && outcomeOfSettle.refused === 'stateChanged') {
      await releaseRound(`the player's state in ${request.gameId} changed while this spin was in flight (another round settled first)`);
      return bad(
        409,
        `the player's state in '${request.gameId}' changed while this spin was in flight`,
        'STEP 89 (ARCHITECTURE §19.3): another round in this game settled between this spin being decided and ' +
          'being settled (a second tab), so this one was computed from a state that is no longer true. Nothing ' +
          `was rolled into a ledger and nothing was debited; the round was released. Ask GET /slot/${request.gameId}/state ` +
          '(frame slot.state) for the state now, then spin again with a NEW clientRoundId.',
      );
    }

    if (!outcomeOfSettle.settled && outcomeOfSettle.refused === 'locked') {
      const level = outcomeOfSettle.level;
      await releaseRound(`bet level ${String(parsed.betLevel)} opens at player level ${String(outcome.minPlayerLevel)} and this player is level ${String(level)}`);
      return bad(
        403,
        `bet level ${String(parsed.betLevel)} (${outcome.totalBet.toLocaleString('en-US')} coins) is locked: ` +
          `it opens at player level ${String(outcome.minPlayerLevel)}, and this player is level ${String(level)}`,
        'STEP 30: bet levels are gated by player level (games/<id>/math/betLevels.json, minPlayerLevels). ' +
          'The gate is enforced HERE, by the platform, whatever the client shows. Nothing was rolled into a ' +
          'ledger, nothing was debited and no XP was awarded; the round was released, so the same ' +
          'clientRoundId may be sent again at an open level.',
      );
    }

    if (!outcomeOfSettle.settled) {
      const held = outcomeOfSettle.balance;
      await releaseRound(`the wallet holds ${held.toLocaleString('en-US')} and the spin costs ${outcome.totalBet.toLocaleString('en-US')}`);
      return bad(
        402,
        `that spin costs ${outcome.totalBet.toLocaleString('en-US')} coins and this wallet holds ` +
          `${held.toLocaleString('en-US')}`,
        'Nothing was rolled into a ledger, nothing was debited, and the round was released — so ' +
          'the same clientRoundId may be sent again at a lower bet level. STEP 29: the bankroll is ' +
          "the PLAYER's and persists, so a new session no longer refills it. More coins will come " +
          'from a shop, which is not built (the client shows OUT OF COINS).',
      );
    }

    const result = outcomeOfSettle.round.result;
    if (result === null) throw new Error(`rounds: settle answered settled with no result for '${parsed.clientRoundId}'.`);
    const { balanceAfterBet, balance, progress } = result;
    // AFTER the commit, so these two lines describe money that moved — not
    // pending money a kill could still undo (debt 77's premise, removed by Q3).
    if (free) {
      log.wallet(() => `[${id}] FREE round · no debit · the locked bet ${outcome.totalBet.toLocaleString('en-US')} was not taken · balance ${balanceAfterBet.toLocaleString('en-US')}`);
    } else {
      log.wallet(() => `[${id}] debit ${outcome.totalBet.toLocaleString('en-US')} · ${(balanceAfterBet + outcome.totalBet).toLocaleString('en-US')} → ${balanceAfterBet.toLocaleString('en-US')}`);
    }
    if (outcome.totalWin > 0) {
      log.wallet(() => `[${id}] credit ${outcome.totalWin.toLocaleString('en-US')} · ${balanceAfterBet.toLocaleString('en-US')} → ${balance.toLocaleString('en-US')}`);
    }

    // ONE LINE PER SETTLED ROUND, AND IT EXISTS FOR THE SEED.
    //
    // §8.6: "every round records the seed it used." In part 1 the record is a
    // Map in a process, and NO endpoint exposes the seed — deliberately: the
    // client has no use for it (§12.2 does not carry it) and handing players
    // one would be publishing data for no reader. But a record that nothing can
    // ever read is not a record, it is a variable. This log line is what a
    // dispute is actually answered from, and it is the only thing in part 1 that
    // outlives the process.
    //
    // It is NOT the session id. That is the bearer credential for a wallet
    // (see `configProxy`'s SESSION_HEADER note on keeping it out of logs); the
    // round id identifies the round without identifying the player.
    log.round(
      () =>
        `[${id}] ${roundId} SETTLED · ${request.gameId} · ` +
        (free ? 'FREE · ' : '') +
        `bet ${String(outcome.totalBet)} · win ${String(outcome.totalWin)} · ` +
        `stops ${JSON.stringify(outcome.reelStops)} · ` +
        (outcome.seed === null
          ? `FORCED ${JSON.stringify(parsed.forcedOffsets)} (§8.7, no seed)`
          : `seed ${outcome.seed}`) +
        // STEP 30: the XP, on the round's own line — committed with it.
        ` · xp +${String(xpGained)} → level ${String(progress.level)} ` +
        (progress.xpToNext === null ? '(MAX, xp 0)' : `(${String(progress.xp)} / ${String(progress.xpToNext)})`) +
        // STEP 89: the declaration, never the state's contents (the platform does not read them).
        (next.kind === 'free' ? ` · next round FREE at ${next.totalBet.toLocaleString('en-US')}` : '') +
        (newState === null ? '' : ' · state stored'),
    );
    for (const event of result.events) {
      if (event.type === 'levelUp') {
        log.round(() => `[${id}] LEVEL UP ${String(event.from)} → ${String(event.to)} · appended to the payload's events by the platform`);
      }
    }

    if (CRASH_AFTER_SETTLE) {
      // The seam, made visible. Everything above has happened: the wallet has
      // moved and the round says SETTLED. Nothing below has: the client sees a
      // dropped socket, which is exactly what a lost reply looks like.
      log.error(
        `[platform] ${CRASH_ENV} — EXITING between settle and send.\n` +
          `  round ${roundId} (clientRoundId ${parsed.clientRoundId}) is SETTLED: ` +
          `bet ${String(outcome.totalBet)}, win ${String(outcome.totalWin)}, ` +
          `balance ${String(balance)}.\n` +
          '  The reply was never written. Re-send the same clientRoundId to collect it.',
      );
      process.exit(70);
    }

    return { status: 200, body: result };
  } catch (error) {
    // The round is OPEN and this process is still alive, so it can say so. It is
    // NOT released. Since step 29 the money moves inside `settle`'s one act, so
    // a throw from it means nothing was written — but a throw from AFTER it
    // (the crash seam's neighbours, a logging fault) would follow a commit, and
    // this catch cannot tell which. Releasing would then erase the only record
    // of a paid round. An OPEN round is recoverable (§7.6); a deleted one is not.
    log.error(`[platform] spin ${roundId} failed after its round was opened:`, describeError(error)); // step 49: scrubbed
    return bad(
      500,
      'that spin failed after its round was opened',
      `Round ${roundId} is left OPEN deliberately, because this platform can no longer tell ` +
        'whether the wallet moved. Ask GET /round?clientRoundId=' +
        `${parsed.clientRoundId}. It is NOT re-rolled on a retry.`,
    );
  }
}

/**
 * The slot service did not answer inside `UPSTREAM_TIMEOUT_MS`. Step 23.
 *
 * 504, not 502: the upstream was reached, or at least not refused, and did not
 * answer in time — which is what Gateway Timeout means, and it tells whoever
 * reads the log to look at a slow process rather than a dead one. The round has
 * already been RELEASED by the caller: nothing was rolled into the ledger and
 * nothing was debited, so the same clientRoundId may be sent again, and a
 * recovery query for it answers `UNKNOWN`.
 */
function upstreamTimedOut(gameId: string, upstream: string): SpinProxyResult {
  // STEP 42: the address stays in the log; the hint used to repeat it.
  log.error(
    `[platform] slot service ${upstream} gave no answer in ${String(UPSTREAM_TIMEOUT_MS)} ms (UPSTREAM_TIMEOUT_MS) · ` +
      'THE ROUND WAS RELEASED: nothing was rolled and nothing was debited',
  );
  return { status: 504, body: slotTimedOut(gameId, 'spin', UPSTREAM_TIMEOUT_MS) };
}

// STEP 42: `safeJson` (a never-throwing `JSON.parse`, used to quote the
// upstream's 400 body to the player) is gone with that quote; the body is
// logged as text.

/**
 * Is this actually a spin outcome, and from the game we asked?
 *
 * The same kind of check `configProxy` makes, for the same reason: a 200 with
 * the wrong body is the failure that gets blamed on the client, because the
 * client is where the missing field is finally noticed. **`gameId` matters more
 * here than it did there** — a config from the wrong service is visibly the
 * wrong machine, while a SPIN from the wrong service is five plausible numbers
 * and a payout that nothing downstream could ever question.
 */
function checkOutcome(
  outcome: SlotSpinOutcome,
  gameId: string,
  upstream: string,
): SpinProxyResult | null {
  // STEP 42 (debt 111): each refusal's REASON is logged with the address; the
  // player gets `slotAnsweredWrongly` — what happened and that nothing was
  // debited. Until step 42 each hint began "Asked <url>". The checks, and that
  // every one of them refuses rather than settles, are unchanged.
  const wrong = (why: string): SpinProxyResult => {
    log.error(`[platform] slot service ${upstream}: ${why} · the round was released; nothing was debited`);
    return { status: 502, body: slotAnsweredWrongly(gameId, 'spin') };
  };
  if (typeof outcome !== 'object' || outcome === null) {
    return wrong('answered with no outcome');
  }
  if (outcome.gameId !== gameId) {
    // Rolling a spin on a different game's maths and charging for it under this
    // id would be worse than refusing, because nothing downstream could tell.
    return wrong(`serves '${String(outcome.gameId)}', not '${gameId}'`);
  }
  if (!Number.isSafeInteger(outcome.minPlayerLevel) || outcome.minPlayerLevel < 1) {
    // STEP 30: FAIL CLOSED. A gate the platform was not told is a gate it cannot
    // enforce, and enforcing it is the platform's job (ruling 4) — so an outcome
    // without one is refused, never settled as if the bet were open.
    return wrong(
      "did not say which player level this bet opens at (step 30: every SlotSpinOutcome carries minPlayerLevel, from betLevels.json's minPlayerLevels)",
    );
  }
  if (
    !Number.isSafeInteger(outcome.totalBet) ||
    outcome.totalBet <= 0 ||
    !Number.isSafeInteger(outcome.totalWin) ||
    outcome.totalWin < 0 ||
    !Array.isArray(outcome.reelStops) ||
    !Array.isArray(outcome.events)
  ) {
    // THE ONLY NUMBER-SHAPED CHECK THIS FILE MAKES, and it is not arithmetic: it
    // refuses to hand a non-integer or a negative to the wallet. §9.1's
    // whole-coins rule is what makes every balance exact, and the wallet is the
    // last place that would notice it had been broken.
    return wrong('answered with numbers a wallet cannot take (§9.1: whole positive coins as plain integers; this platform refuses a payload, it does not repair one)');
  }
  return null;
}

/**
 * STEP 89 (§19.3 step 4) — THE DECLARATION, CHECKED LIKE THE MONEY. The platform
 * believes a slot service's `next` only about what it can check (a level that is
 * a whole index, a bet in whole coins above 0); a FREE round must have been
 * played at exactly the locked bet (under the owner's A77-4, "a game's bet ladder
 * only grows", this can never fail: a safety net, C77-24); and a new state may be
 * no larger than `GAME_STATE_MAX_BYTES` (the owner's Q2). Any failure is a slot
 * service that answered wrongly: the round is released, nothing debited, 502.
 * Never named: what the state means, or any feature.
 */
function checkDeclaration(
  outcome: SlotSpinOutcome,
  locked: Extract<NextRound, { kind: 'free' }> | null,
  gameId: string,
  upstream: string,
): SpinProxyResult | null {
  const wrong = (why: string): SpinProxyResult => {
    log.error(`[platform] slot service ${upstream}: ${why} · the round was released; nothing was debited`);
    return { status: 502, body: slotAnsweredWrongly(gameId, 'spin') };
  };
  const next: unknown = outcome.next;
  if (next !== undefined) {
    const n = next as { kind?: unknown; betLevel?: unknown; totalBet?: unknown };
    const wellFormed =
      typeof next === 'object' && next !== null && !Array.isArray(next) &&
      (n.kind === 'paid' ||
        (n.kind === 'free' &&
          typeof n.betLevel === 'number' && Number.isSafeInteger(n.betLevel) && n.betLevel >= 0 &&
          typeof n.totalBet === 'number' && Number.isSafeInteger(n.totalBet) && n.totalBet > 0));
    if (!wellFormed) {
      return wrong(`declared a next round the platform cannot check (${JSON.stringify(next)}): §19.3 accepts { kind: 'paid' } or { kind: 'free', betLevel: a whole index, totalBet: whole coins above 0 }`);
    }
  }
  if (locked !== null && outcome.totalBet !== locked.totalBet) {
    return wrong(`played a FREE round at ${String(outcome.totalBet)} coins, not at the locked bet ${String(locked.totalBet)} (§19.3 step 4)`);
  }
  if (outcome.state !== undefined && outcome.state !== null) {
    const bytes = Buffer.byteLength(JSON.stringify(outcome.state), 'utf8');
    if (bytes > GAME_STATE_MAX_BYTES) {
      return wrong(`returned a state of ${bytes.toLocaleString('en-US')} bytes, over the platform's limit of ${GAME_STATE_MAX_BYTES.toLocaleString('en-US')} (GAME_STATE_MAX_BYTES, the owner's Q2)`);
    }
  }
  return null;
}
