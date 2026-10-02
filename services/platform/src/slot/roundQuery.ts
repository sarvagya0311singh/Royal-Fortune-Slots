// services/platform/src/slot/roundQuery.ts — `GET /round?clientRoundId=`.
// §7.6's recovery question, answered.
//
// Today: reads one round record and says SETTLED, OPEN or UNKNOWN, with the
// wallet's current balance in every case. Since step 23 it has its client —
// `RECOVERING` asks it after a spin fails or times out (`client/src/game/
// Recovery.ts`) — and it FENCES an id it answers `UNKNOWN` for, so that answer
// can never be made false by the same request arriving late (see
// `RoundRepository.fence`). The timeout, `ERROR` and `RECOVERING` are all on
// the client side; the fence is the one piece of step 23 that had to be here.
//
// **IT IS BUILT AT STEP 14 BECAUSE THE RECORD IS BUILT AT STEP 14.** An endpoint
// written next to the thing it reports cannot report a field the record does not
// keep; one written nine steps later discovers that the record was shaped for
// something else. `RoundRecord`'s comment names the two questions it was shaped
// against, and this file is the second of them.
//
// ---------------------------------------------------------------------------
// IT IS A SEPARATE FILE FROM `spinProxy.ts`, AND NOT A PROXY AT ALL.
// ---------------------------------------------------------------------------
//
// `configProxy` and `spinProxy` both call a slot service. This one calls
// nothing: a round is the PLATFORM's ledger entry (§5.1), and the maths has
// never heard of it. Putting it in `spinProxy.ts` would have made that file the
// place where "anything to do with spinning" lives, which is a folder rule
// rather than a reason. It sits under `slot/` because a round is slot traffic,
// and beside the file that writes what it reads.
//
// ---------------------------------------------------------------------------
// WHY ANOTHER SESSION'S ROUND IS `UNKNOWN` AND NOT `403`
// ---------------------------------------------------------------------------
//
// `clientRoundId` is scoped to a session (see `SpinRequest.clientRoundId`), so
// `rounds.find(sessionId, id)` simply does not see another player's round —
// the answer falls out of the key rather than being a check that could be
// forgotten. What it MEANS is the decision:
//
//   * From the asking session's point of view the round genuinely is unknown.
//     It has no such round. That is not a euphemism; it is the fact.
//   * "That exists but is not yours" would confirm the existence of another
//     player's round to anyone willing to guess ids, and §7.6's contract has no
//     state to put it in — a client written against two answers would meet a
//     third.
//   * The balance returned is always the ASKER'S OWN, so a probe learns nothing
//     but its own wallet.
import type { RoundStateResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

import type { Storage } from '../storage/index.js';
// THE `round` CHANNEL (logging pass): every recovery query, and the fence it sets.
import { createLogger, rid } from '@rfs/server-log';

const log = createLogger('platform');

/** What the transport has already extracted. No headers, no socket, no Node. */
export interface RoundQueryRequest {
  readonly sessionId: string | null;
  /** The `clientRoundId` query parameter, or null if it was absent or repeated. */
  readonly clientRoundId: string | null;
}

/** What to send. Same shape as the two proxies'. */
export interface RoundQueryResult {
  readonly status: number;
  readonly body: unknown;
}

/**
 * Answer `GET /round?clientRoundId=`.
 *
 * **Every answer carries the balance**, including `UNKNOWN`, and that is the
 * endpoint's real job rather than a convenience. §7.5: on a failed request the
 * client ASKS the server what the balance is and never reverts, because
 * reverting is a guess that is wrong in exactly the case that costs a player
 * money. An `UNKNOWN` without a balance would leave the client with nothing to
 * show and force it back to guessing.
 */
export async function queryRound(
  request: RoundQueryRequest,
  storage: Storage,
): Promise<RoundQueryResult> {
  if (request.sessionId === null || request.sessionId === '') {
    return {
      status: 401,
      body: {
        error: 'no session: this request carried no x-session-id header',
        hint:
          'A round belongs to one player, and this answer carries that player’s balance. ' +
          'Send the sessionId from POST /session/open in the x-session-id header.',
      },
    };
  }
  if (request.clientRoundId === null || request.clientRoundId === '') {
    return {
      status: 400,
      body: {
        error: 'no clientRoundId: GET /round?clientRoundId=<the id you sent with the spin>',
        hint:
          'Recovery asks a precise question rather than guessing (§7.6): every spin carries its ' +
          'own id, so "what happened to MY round" is answerable and "what happened" is not.',
      },
    };
  }

  const session = await storage.sessions.find(request.sessionId);
  if (session === undefined) {
    return {
      status: 401,
      body: {
        error: `unknown session '${request.sessionId}'`,
        hint:
          'Part 1 keeps sessions in memory (§9.4), so restarting the platform forgets every ' +
          'session AND every round record. After a platform restart there is nothing to recover.',
      },
    };
  }

  const balance = await storage.wallets.balance(session.id);
  if (balance === undefined) {
    log.error(`[platform] session ${session.id} has no wallet — /session/open's invariant broke`);
    return { status: 500, body: { error: 'that session has no wallet' } };
  }

  // The key is (session, id), so another session's round is simply not found.
  //
  // STEP 23: `fence`, NOT `find`. It returns the record exactly as `find` did
  // when there is one; when there is none it CLOSES the id before answering
  // `UNKNOWN`, so the answer cannot be made false afterwards by the same
  // request arriving late (see `RoundRepository.fence`). This is the one GET in
  // the platform that writes, and it writes idempotently: asking twice fences
  // once and answers `UNKNOWN` twice.
  const round = await storage.rounds.fence(session.id, request.clientRoundId);

  if (round === null) {
    log.round(() => `[${rid(request.clientRoundId)}] query → UNKNOWN · the id is now FENCED: a late copy of the spin will be refused 409 · balance ${balance.toLocaleString('en-US')}`);
    const body: RoundStateResponse = {
      schemaVersion: SCHEMA_VERSION,
      state: 'UNKNOWN',
      clientRoundId: request.clientRoundId,
      balance,
    };
    return { status: 200, body };
  }

  if (round.state === 'SETTLED' && round.result !== null) {
    log.round(() => `[${rid(request.clientRoundId)}] query → SETTLED ${round.roundId} · the stored result goes back · balance ${balance.toLocaleString('en-US')}`);
    const body: RoundStateResponse = {
      schemaVersion: SCHEMA_VERSION,
      state: 'SETTLED',
      clientRoundId: round.clientRoundId,
      roundId: round.roundId,
      // The STORED payload. §7.6: "the spin did happen. Land the reels on those
      // offsets, play the presentation, show that balance." Recomputing it here
      // would be a second answer to a question already answered once.
      result: round.result,
      balance,
    };
    return { status: 200, body };
  }

  log.round(() => `[${rid(request.clientRoundId)}] query → OPEN ${round.roundId} · not settled yet; the client will ask again`);
  // OPEN. §7.4's lifecycle has two states and a process can die between them, so
  // this is a real answer and not an internal one — see `RoundStateResponse`.
  const body: RoundStateResponse = {
    schemaVersion: SCHEMA_VERSION,
    state: 'OPEN',
    clientRoundId: round.clientRoundId,
    roundId: round.roundId,
    balance,
  };
  return { status: 200, body };
}
