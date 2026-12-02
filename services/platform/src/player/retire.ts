// services/platform/src/player/retire.ts — DELETE ACCOUNT: the decider behind
// `POST /player/delete` and the `player.delete` frame. Step 47.
//
// Today: identify the caller by their session, ask storage to RETIRE that
// session's player (`players.retire`: one act, the player row locked first), and
// answer — 200 with the retired number, 409 while a round of theirs is still
// being settled, 401 for no session or an ended one. It also hands the
// transport the ids of the sessions that were ended, so the socket can close
// the player's OTHER connections (another tab) rather than leave them talking
// to a session that no longer exists. Later: unchanged when sign-in arrives;
// a signed-in account would be retired the same way.
//
// WHY ITS OWN FILE, beside `name.ts` and in its shape: a plain request in, a
// plain `{ status, body }` out, no `node:http`, so `answers.ts` hands it to both
// transports and `curl` reproduces the socket. It is player data, so it lives
// in `player/`, not in `slot/` or `wallet/`.
//
// RETIRED, NOT ERASED (the owner's ruling): see `007_player_status.sql`.
//
// THE LOG NAMES THE NUMBER, NEVER THE NAME (the owner's ruling). A name is what
// a person chose to be called; the log of a deletion is the one place it should
// not be repeated. The number is public by design (step 46).
import type { PlayerDeleteResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { createLogger } from '@rfs/server-log';

import type { Storage } from '../storage/index.js';
import { accountDeleted, sessionRefusal } from './sessionRefusal.js'; // step 49
import { shortKey } from '../secrets.js';

const log = createLogger('platform');

/** What the transport has already extracted. */
export interface RetireRequest {
  readonly sessionId: string | null;
  readonly body: unknown;
}

/**
 * What to send — and, on success, which sessions ended with the account, for
 * the transport (never sent: a session id is a credential).
 */
export interface RetireResult {
  readonly status: number;
  readonly body: unknown;
  readonly endedSessions?: readonly string[];
}

/** Answer `POST /player/delete`. Two 401s, a 400, a 409, and the retired number. */
export async function retirePlayer(request: RetireRequest, storage: Storage): Promise<RetireResult> {
  if (request.sessionId === null || request.sessionId === '') {
    return {
      status: 401,
      body: {
        error: 'no session: this request carried no x-session-id header',
        hint: 'An account belongs to one player. Send the sessionId from POST /session/open in the x-session-id header.',
      },
    };
  }
  const session = await storage.sessions.find(request.sessionId);
  if (session === undefined) {
    return {
      status: 401,
      body: await sessionRefusal(storage, request.sessionId, {
        error: `unknown session '${shortKey(request.sessionId)}'`, // step 49: never echoed whole (debt 129)
        hint: 'This platform has no open session with that id — it was never opened, or it ended (an account deleted from another tab ends every session of it).',
      }),
    };
  }

  const body = request.body as { schemaVersion?: unknown } | null;
  if (typeof body !== 'object' || body === null || body.schemaVersion !== SCHEMA_VERSION) {
    return {
      status: 400,
      body: {
        error: `a delete request is { "schemaVersion": ${String(SCHEMA_VERSION)} }`,
        hint: 'Every payload carries its version from the very first one (§12.0), requests included. Nothing was deleted.',
      },
    };
  }

  // The player's public number, for the refusal's log line (the success line
  // has it from `retire`). One read, as `name.ts` does; not the money path.
  const player = await storage.players.find(session.playerId);
  const outcome = await storage.players.retire(session.playerId);
  if (!outcome.retired && outcome.reason === 'unfinished') {
    log.wallet(() => `player ${player === undefined ? '?' : String(player.number)} · DELETE REFUSED · a round of this player's is still being settled`);
    return {
      status: 409,
      body: {
        error: "a round of this player's is still being settled, so the account was not deleted",
        hint: 'STEP 47: an account is retired only when none of its spins is in flight, from any tab. Nothing changed. Try again once the reels have landed.',
      },
    };
  }
  if (!outcome.retired) {
    // The session was found a moment ago, so its player was active then: a
    // second tab retired it in between. The same answer an ended session gets.
    log.wallet(() => `session ${session.id.slice(0, 8)} · DELETE · its player was already retired`);
    return { status: 401, body: accountDeleted() }; // step 49: with the contract's reason
  }

  log.wallet(
    () =>
      `player ${String(outcome.number)} · ACCOUNT DELETED (retired: the row, its rounds and its ledger stay) · ` +
      `${String(outcome.sessions.length)} session(s) ended`,
  );
  const answer: PlayerDeleteResponse = { schemaVersion: SCHEMA_VERSION, deleted: true, playerNumber: outcome.number };
  return { status: 200, body: answer, endedSessions: outcome.sessions };
}
