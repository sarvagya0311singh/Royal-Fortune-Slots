// services/platform/src/slot/stateQuery.ts — STEP 89 (ARCHITECTURE §19.2;
// board ticket PL-1). `GET /slot/:gameId/state` · frame `slot.state`.
//
// Today: answers "what is this player's state in this game, and is their next
// round paid or free?" from the player's `game_state` row, or "no state, next
// round paid" when there is none: which is what every Synth Run player gets,
// always, because Synth Run never writes a row. The client asks it on entering a
// game (step 90: the slot cover waits for it). Later: Viking Raid's client code
// resumes pending free games from what this returns (VR-3).
//
// WHY A FILE OF ITS OWN, BESIDE `roundQuery.ts`: it is the same kind of thing (a
// read the client asks on its own, answered identically on both transports by
// one function the HTTP route and the socket frame both call), and putting it in
// `spinProxy.ts` would tie a plain read to the file that moves money.
//
// WHAT IT NEVER DOES: call the slot service (so it answers even while a Lambda
// is down, C77-7), take a lock, read inside the state, or name a game or a
// feature. The state goes out exactly as the slot service last wrote it.
import type { SlotStateResponse } from '@rfs/contracts';
import { NEXT_ROUND_PAID, SCHEMA_VERSION } from '@rfs/contracts';

import { slotServiceOrigin } from '../catalog/slotServices.js';
import type { Storage } from '../storage/index.js';
import { sessionRefusal } from '../player/sessionRefusal.js';
import { shortKey } from '../secrets.js';
import { createLogger } from '@rfs/server-log';

const log = createLogger('platform');

export interface StateQueryRequest {
  readonly gameId: string;
  readonly sessionId: string | null;
}

export interface StateQueryResult {
  readonly status: number;
  readonly body: unknown;
}

export async function queryGameState(request: StateQueryRequest, storage: Storage): Promise<StateQueryResult> {
  if (request.sessionId === null || request.sessionId === '') {
    return {
      status: 401,
      body: {
        error: 'no session: this request carried no x-session-id header',
        hint:
          "A game's state belongs to one player. Send the sessionId from POST /session/open in the " +
          'x-session-id header (the socket frame needs none: its session is the connection).',
      },
    };
  }
  const session = await storage.sessions.find(request.sessionId);
  if (session === undefined) {
    return {
      status: 401,
      body: await sessionRefusal(storage, request.sessionId, {
        error: `unknown session '${shortKey(request.sessionId)}'`,
        hint:
          'This platform has no open session with that id: it was released, or the platform restarted ' +
          'in memory. Open a new session with your playerId and ask again.',
      }),
    };
  }
  // The same 404 as the config and the spin: a game this platform has no slot
  // service address for does not exist here, even though this read never calls it.
  if (slotServiceOrigin(request.gameId) === undefined) {
    return {
      status: 404,
      body: {
        error: `no such game '${request.gameId}'`,
        hint: 'This platform knows of no slot service for that id. Check GET /games for the ids it does serve.',
      },
    };
  }
  const row = await storage.gameStates.find(session.playerId, request.gameId);
  const body: SlotStateResponse = {
    schemaVersion: SCHEMA_VERSION,
    gameId: request.gameId,
    state: row?.state ?? null,
    nextRound: row?.nextRound ?? NEXT_ROUND_PAID,
  };
  log.round(
    () =>
      `slot.state · ${request.gameId} · player ${session.playerId.slice(0, 8)} · ` +
      (row === undefined
        ? 'no row: no state, next round paid'
        : `${row.state === null ? 'no state' : 'a state'} · next round ${row.nextRound.kind === 'free' ? `FREE at ${row.nextRound.totalBet.toLocaleString('en-US')}` : 'paid'} · version ${row.lastRoundId}`),
  );
  return { status: 200, body };
}
