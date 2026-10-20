// services/platform/src/slot/roundQuery.ts — `GET /round?clientRoundId=`.
// §7.6's recovery question, answered.
//
// Today: reads one round record and says SETTLED, OPEN or UNKNOWN, with the
// asker's wallet's current balance in every case — since step 27 finding the
// round by its `clientRoundId` in ANY session, not only the asker's (below). Since step 23 it has its client —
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
// STEP 27: ANOTHER SESSION'S ROUND IS FOUND, NOT `UNKNOWN` — AND WHY THAT IS NOT A LEAK
// ---------------------------------------------------------------------------
//
// Until step 27 this section was titled "why another session's round is
// UNKNOWN and not 403": the lookup was keyed by (session, id), so another
// session's round was simply not seen, and from the asker's point of view it
// was unknown. Step 26 made that false in the one case §7.6 exists for. A
// socket drop RELEASES the session, so the RECONNECT's new session is the only
// party left to ask — and it was told `UNKNOWN`, "it never reached the
// server", about a round that had settled and paid 940,000, and the query
// FENCED it (step 27's report (a), measured). That is §7.6's answer turned into
// a lie by a scope.
//
// So the round is found by its `clientRoundId` in any session
// (`RoundRepository.fence`), and the argument for why that is safe:
//
//   * The id is minted by the client, a fresh `crypto.randomUUID()` per press
//     (122 random bits), sent only here, and echoed only to the connection
//     that asked. The only party that has ever held it is the one asking.
//     Knowing it is what holding an idempotency key looks like — step 14 built
//     it as one.
//   * What made "that exists but is not yours" a leak was GUESSING ids, and a
//     UUID is not guessable. A client that mints guessable ids exposes only its
//     own rounds.
//   * IDENTIFICATION, NOT INHERITANCE. The record is read and nothing else
//     happens: no money moves, nothing of the old session passes to the
//     asker, and the balance in every answer is still the ASKER'S OWN.
//   * Spending is not widened: `reserve` keeps the (session, id) key.
//
// What it is NOT is how a production idempotency key is usually scoped — to an
// account. There is no account until step 29, and the session is the only
// principal; scoping to it made the round unreachable exactly when it was
// needed. Step 29 should re-scope this read to the PLAYER.
//
// Two answers are new. `SETTLED` carries `sameSession: false` when the round
// was another session's, because its payload's two balances are then a closed
// wallet's (see the contract). And an id held by MORE than one other session —
// only possible when a client reuses ids — is refused 409 rather than answered
// with one of them picked.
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

  // STEP 23: `fence`, NOT `find`. It returns the record exactly as `find` did
  // when there is one; when there is none it CLOSES the id before answering
  // `UNKNOWN`, so the answer cannot be made false afterwards by the same
  // request arriving late (see `RoundRepository.fence`). This is the one GET in
  // the platform that writes, and it writes idempotently: asking twice fences
  // once and answers `UNKNOWN` twice.
  //
  // STEP 27: it looks in the asker's session, then in any ONE other session,
  // and only then fences — for every session (see this file's header).
  const finding = await storage.rounds.fence(session.id, request.clientRoundId);

  if (finding.found === 'ambiguous') {
    log.round(() => `[${rid(request.clientRoundId)}] query → REFUSED 409 · not this session's, and ${String(finding.sessions)} other sessions used this id · nothing picked, nothing fenced`);
    return {
      status: 409,
      body: {
        error: `round '${request.clientRoundId}' is not this session's, and ${String(finding.sessions)} other sessions used that id`,
        hint:
          'A clientRoundId is a fresh UUID per press (§7.4). Two sessions holding the same one means ' +
          'a client reused an id, and answering with either round would be a guess about which.',
      },
    };
  }

  if (finding.found === 'nowhere') {
    log.round(() => `[${rid(request.clientRoundId)}] query → UNKNOWN · found in no session · the id is now FENCED in every session: a late copy of the spin will be refused 409 · balance ${balance.toLocaleString('en-US')}`);
    const body: RoundStateResponse = {
      schemaVersion: SCHEMA_VERSION,
      state: 'UNKNOWN',
      clientRoundId: request.clientRoundId,
      balance,
    };
    return { status: 200, body };
  }

  const round = finding.round;
  const sameSession = finding.found === 'own';
  // The log names WHERE it was found, because that is the step's whole change.
  const where = sameSession
    ? ''
    : ` · found in ANOTHER session (${round.sessionId.slice(0, 8)}) by its clientRoundId — identification, not inheritance`;

  if (round.state === 'SETTLED' && round.result !== null) {
    const stored = round.result;
    log.round(() => `[${rid(request.clientRoundId)}] query → SETTLED ${round.roundId}${where} · the stored result goes back · ${sameSession ? '' : `its balances are that session's (afterBet ${stored.balanceAfterBet.toLocaleString('en-US')} → ${stored.balance.toLocaleString('en-US')}), sameSession false · `}this session's balance ${balance.toLocaleString('en-US')}`);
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
      sameSession,
    };
    return { status: 200, body };
  }

  log.round(() => `[${rid(request.clientRoundId)}] query → OPEN ${round.roundId}${where} · not settled yet; the client will ask again`);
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
