// services/platform/src/player/name.ts — THE PLAYER's NAME: the default the
// platform derives, and the one question that changes it. Step 31.
//
// Today: `defaultPlayerName` (`GUEST1024`, from the player NUMBER since step 46;
// `PLAYER 4F2A`, from the secret id, before it) and `updateName`, the
// decider behind `POST /player/name` and the `player.name` frame — identify the
// caller, run the name through the contract's `checkPlayerName` (debt 16's
// control-character guard first), store it, and answer with what was stored.
// Later: unchanged when the profile grows; a chosen avatar would be a sibling
// field, decided the same way.
//
// WHY ITS OWN FILE, in the shape of `wallet/balanceQuery.ts`: a plain request
// in, a plain `{ status, body }` out, no `node:http`, so `answers.ts` can hand
// it to both transports and `curl` reproduces the socket. The name is player
// data, so it lives beside the wallet's query and not in the slot folder.
//
// THE PLATFORM ENFORCES; THE CLIENT ONLY PREDICTS. The client runs the same
// `checkPlayerName` before sending (so a refusal shows at once), but a rule only
// the client knows is a rule `curl` walks through — step 30's argument for the
// gate, applied to text. And the database refuses the same shapes a third time
// (`004_names.sql`), in case this file is ever bypassed. STEP 46's "guest"
// rule is the exception: it is enforced HERE and predicted by the client, but
// the database does not check it — `006_player_numbers.sql` says why.
import type { PlayerNameResponse } from '@rfs/contracts';
import { checkPlayerName, GUEST_NAME_PREFIX, SCHEMA_VERSION } from '@rfs/contracts';
import { createLogger } from '@rfs/server-log';

import type { Storage } from '../storage/index.js';
import { sessionRefusal } from './sessionRefusal.js'; // step 49
import { shortKey } from '../secrets.js';

const log = createLogger('platform');

/**
 * What a player is called until they choose: `GUEST` and their public player
 * number — `GUEST1024`. Derived on every read rather than stored, so no row is
 * written for a player who never opens the panel (step 31's reason, kept).
 *
 * STEP 46 (the owner's ruling). Until then it was `PLAYER` and the first four
 * characters of the player id, which put a piece of the SECRET key on screen.
 * The number is public by design. No space and no comma: it is a label, not a
 * quantity — the one recorded exception to the full-comma rule. And it does NOT
 * pass `checkPlayerName` (`reserved`), on purpose: nobody can choose it.
 */
export function defaultPlayerName(playerNumber: number): string {
  return `${GUEST_NAME_PREFIX}${String(playerNumber)}`;
}

/** What the transport has already extracted. */
export interface NameUpdateRequest {
  readonly sessionId: string | null;
  readonly body: unknown;
}

/** What to send. The same shape as every other decider's. */
export interface NameUpdateResult {
  readonly status: number;
  readonly body: unknown;
}

/** Answer `POST /player/name`. Two 401s, the 400s the contract's check gives, and the stored name. */
export async function updateName(request: NameUpdateRequest, storage: Storage): Promise<NameUpdateResult> {
  if (request.sessionId === null || request.sessionId === '') {
    return {
      status: 401,
      body: {
        error: 'no session: this request carried no x-session-id header',
        hint: 'A name belongs to one player. Send the sessionId from POST /session/open in the x-session-id header.',
      },
    };
  }
  const session = await storage.sessions.find(request.sessionId);
  if (session === undefined) {
    return {
      status: 401,
      body: await sessionRefusal(storage, request.sessionId, {
        error: `unknown session '${shortKey(request.sessionId)}'`, // step 49: never echoed whole (debt 129)
        hint: 'This platform has no open session with that id. Open one with POST /session/open, sending your playerId.',
      }),
    };
  }

  const body = request.body as { schemaVersion?: unknown; name?: unknown } | null;
  if (typeof body !== 'object' || body === null || body.schemaVersion !== SCHEMA_VERSION) {
    return {
      status: 400,
      body: {
        error: `a name request is { "schemaVersion": ${String(SCHEMA_VERSION)}, "name": "…" }`,
        hint: 'Every payload carries its version from the very first one (§12.0), requests included.',
      },
    };
  }

  // STEP 46: read the player first, by the session's SECRET key, for its public
  // number — the log lines print it, and the answer carries it. Names are not
  // the money path, so one more read here costs nothing that matters.
  const player = await storage.players.find(session.playerId);
  if (player === undefined) {
    log.error(`[platform] session ${session.id.slice(0, 8)} points at player ${session.playerId.slice(0, 8)}, which does not exist`);
    return { status: 500, body: { error: "that session's player does not exist" } };
  }

  const checked = checkPlayerName(body.name);
  if (!checked.ok) {
    log.wallet(() => `player ${String(player.number)} · name REFUSED · ${checked.error}`);
    return {
      status: 400,
      body: {
        error: checked.error,
        hint:
          'Step 31: a name is 1 to 16 characters, surrounding spaces trimmed, with no character nobody can see. ' +
          `Step 46: it may not start with "${GUEST_NAME_PREFIX}" in any capitals. Nothing was stored.`,
      },
    };
  }

  const stored = await storage.players.rename(session.playerId, checked.name);
  if (!stored) {
    log.error(`[platform] session ${session.id.slice(0, 8)} points at player ${session.playerId.slice(0, 8)}, which does not exist`);
    return { status: 500, body: { error: "that session's player does not exist" } };
  }
  // The name is shown to the player and printed whole: it is not a credential.
  log.wallet(() => `player ${String(player.number)} · name → ${JSON.stringify(checked.name)}`);
  const answer: PlayerNameResponse = { schemaVersion: SCHEMA_VERSION, name: checked.name, playerNumber: player.number };
  return { status: 200, body: answer };
}
