// services/platform/src/wallet/balanceQuery.ts — `GET /balance`. §7.5's
// question, answered: what is this session's balance?
//
// Today: reads one wallet and returns its balance. The client asks it exactly
// once per FAILED spin, because the optimistic debit (step 22) has already put a
// prediction on screen and a failed request leaves that prediction unconfirmed.
// Later: at step 25 the same question travels as a socket frame and this file
// does not change — it is `roundQuery.ts`'s plain-in / plain-out shape for that
// reason.
//
// ---------------------------------------------------------------------------
// WHY IT DID NOT EXIST BEFORE STEP 22
// ---------------------------------------------------------------------------
//
// Nothing had ever needed to ask. Until the client predicted the debit on the
// press, a failed spin left the displayed balance untouched — and untouched was
// right, because the only number on screen had come from the server. The
// optimistic debit is what creates a number the server never said, so the step
// that creates it is the step that must be able to replace it.
//
// ---------------------------------------------------------------------------
// WHY NOT `GET /round?clientRoundId=`, which ALSO carries the balance
// ---------------------------------------------------------------------------
//
// It does, in every answer — `roundQuery.ts` puts it there on purpose. But that
// endpoint answers a different question: what did ROUND X do? It needs a round
// id to ask, and its `state` is what §7.6's recovery acts on (step 23). Asking
// it here and ignoring `state` would be borrowing the recovery query to answer
// the wallet question, and step 23 would then inherit a caller that reads half
// of a response. The owner's ruling (step 22): a separate, minimal route.
//
// It lives under `wallet/` rather than `slot/` because nothing about it is slot
// traffic: no game id, no round, nothing proxied. §9.4 said "the platform
// service session owns the balance"; since step 29 the PLAYER does, and the
// session only points at it — so this reads `session.playerId`'s wallet.
import type { BalanceResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

import type { Storage } from '../storage/index.js';
import { sessionRefusal } from '../player/sessionRefusal.js'; // step 49
import { playerLabel, shortKey } from '../secrets.js';
// THE LOGGER (logging pass): this file's faults through `log.error`, text unchanged.
import { createLogger } from '@rfs/server-log';

const log = createLogger('platform');

/** What the transport has already extracted. No headers, no socket, no Node. */
export interface BalanceQueryRequest {
  /** Exactly what arrived in the session header, or null if absent or repeated. */
  readonly sessionId: string | null;
}

/** What to send. Same shape as the proxies' and `roundQuery`'s. */
export interface BalanceQueryResult {
  readonly status: number;
  readonly body: unknown;
}

/**
 * Answer `GET /balance`.
 *
 * Three refusals and one answer, and every refusal is one `roundQuery` already
 * makes for the same reason — a balance belongs to one session, so a request
 * that names none, or names one this process has forgotten, has no wallet to
 * read.
 */
export async function queryBalance(
  request: BalanceQueryRequest,
  storage: Storage,
): Promise<BalanceQueryResult> {
  if (request.sessionId === null || request.sessionId === '') {
    return {
      status: 401,
      body: {
        error: 'no session: this request carried no x-session-id header',
        hint:
          'A balance belongs to one player. Send the sessionId from POST /session/open in the ' +
          'x-session-id header.',
      },
    };
  }

  const session = await storage.sessions.find(request.sessionId);
  if (session === undefined) {
    return {
      status: 401,
      body: await sessionRefusal(storage, request.sessionId, {
        error: `unknown session '${shortKey(request.sessionId)}'`, // step 49: never echoed whole (debt 129)
        hint:
          'This platform has no open session with that id: it was released (its socket closed), or ' +
          'the platform restarted in memory. The balance belongs to the PLAYER (step 29) — open a ' +
          'new session with POST /session/open, sending your playerId, and ask again.',
      }),
    };
  }

  const balance = await storage.wallets.balance(session.playerId);
  if (balance === undefined) {
    log.error(`[platform] ${await playerLabel(storage, session.playerId)} has no wallet — players.create's invariant broke`); // step 49: never the whole key
    return { status: 500, body: { error: "that session's player has no wallet" } };
  }

  const body: BalanceResponse = { schemaVersion: SCHEMA_VERSION, balance };
  return { status: 200, body };
}
