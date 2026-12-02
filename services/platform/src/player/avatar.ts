// services/platform/src/player/avatar.ts — THE PLAYER's AVATAR, and THE PROFILE
// READ. Step 53 (debt 95).
//
// Today: `updateAvatar`, the decider behind `POST /player/avatar` and the
// `player.avatar` frame — identify the caller, check the avatar with the
// contract's `isAvatar` (1 to 8), store it, answer with what was stored; and
// `readProfile`, behind `GET /player` and the `player` frame — the session's
// player as stored NOW (name, number, avatar), which the profile panel asks for
// each time it opens, so a choice made in another tab shows there.
// Later: more avatars widen `AVATAR_COUNT` and `008_avatars.sql`'s range
// together; nothing here changes.
//
// WHY ITS OWN FILE, beside `name.ts` and in its shape: a plain request in, a
// plain `{ status, body }` out, no `node:http`, so `answers.ts` hands it to both
// transports. Not inside `name.ts`: a name is checked text, an avatar a choice
// from a list — two rules, two files. The read lives here because the avatar is
// what made it necessary (the name rode on the session alone until now).
//
// THE PLATFORM ENFORCES; THE CLIENT ONLY PREDICTS (step 31's rule): the client
// offers only 1..8, but `curl` can send anything, so this file refuses it, and
// the database refuses it a third time.
import type { PlayerAvatarResponse, PlayerProfileResponse } from '@rfs/contracts';
import { AVATAR_COUNT, isAvatar, SCHEMA_VERSION } from '@rfs/contracts';
import { createLogger } from '@rfs/server-log';

import type { Player } from '../storage/Repository.js';
import type { Storage } from '../storage/index.js';
import { defaultPlayerName } from './name.js';
import { sessionRefusal } from './sessionRefusal.js';
import { shortKey } from '../secrets.js';

const log = createLogger('platform');

/** What the transport has already extracted. */
export interface AvatarRequest {
  readonly sessionId: string | null;
  readonly body: unknown;
}

/** What to send. The same shape as every other decider's. */
export interface AvatarResult {
  readonly status: number;
  readonly body: unknown;
}

/** The session's ACTIVE player, or the refusal to send instead — `name.ts`'s two 401s and its 500. */
async function callerOf(sessionId: string | null, storage: Storage, what: string): Promise<{ player: Player } | { refusal: AvatarResult }> {
  if (sessionId === null || sessionId === '') {
    return {
      refusal: {
        status: 401,
        body: {
          error: 'no session: this request carried no x-session-id header',
          hint: `${what} belongs to one player. Send the sessionId from POST /session/open in the x-session-id header.`,
        },
      },
    };
  }
  const session = await storage.sessions.find(sessionId);
  if (session === undefined) {
    return {
      refusal: {
        status: 401,
        body: await sessionRefusal(storage, sessionId, {
          error: `unknown session '${shortKey(sessionId)}'`, // never echoed whole (debt 129)
          hint: 'This platform has no open session with that id. Open one with POST /session/open, sending your playerId.',
        }),
      },
    };
  }
  const player = await storage.players.find(session.playerId);
  if (player === undefined) {
    log.error(`[platform] session ${shortKey(session.id)} points at a player that does not exist`);
    return { refusal: { status: 500, body: { error: "that session's player does not exist" } } };
  }
  return { player };
}

/** Answer `POST /player/avatar`. Two 401s, a 400 for anything but 1..8, and the stored avatar. */
export async function updateAvatar(request: AvatarRequest, storage: Storage): Promise<AvatarResult> {
  const caller = await callerOf(request.sessionId, storage, 'An avatar');
  if ('refusal' in caller) return caller.refusal;
  const { player } = caller;

  const body = request.body as { schemaVersion?: unknown; avatar?: unknown } | null;
  if (typeof body !== 'object' || body === null || body.schemaVersion !== SCHEMA_VERSION) {
    return {
      status: 400,
      body: {
        error: `an avatar request is { "schemaVersion": ${String(SCHEMA_VERSION)}, "avatar": 1..${String(AVATAR_COUNT)} }`,
        hint: 'Every payload carries its version from the very first one (§12.0), requests included.',
      },
    };
  }
  if (!isAvatar(body.avatar)) {
    log.wallet(() => `player ${String(player.number)} · avatar REFUSED · ${JSON.stringify(body.avatar) ?? 'undefined'}`);
    return {
      status: 400,
      body: {
        error: `avatar must be a whole number from 1 to ${String(AVATAR_COUNT)}; got ${JSON.stringify(body.avatar) ?? 'nothing'}`,
        hint: 'Step 53: the player chooses one of the eight pictures the platform ships. Nothing was stored.',
      },
    };
  }

  const stored = await storage.players.setAvatar(player.id, body.avatar);
  if (!stored) {
    log.error(`[platform] player ${String(player.number)} vanished between the read and the write`);
    return { status: 500, body: { error: "that session's player does not exist" } };
  }
  log.wallet(() => `player ${String(player.number)} · avatar → ${String(body.avatar)}`);
  const answer: PlayerAvatarResponse = { schemaVersion: SCHEMA_VERSION, avatar: body.avatar, playerNumber: player.number };
  return { status: 200, body: answer };
}

/** Answer `GET /player`: the session's player as stored now. Two 401s, or the profile. */
export async function readProfile(sessionId: string | null, storage: Storage): Promise<AvatarResult> {
  const caller = await callerOf(sessionId, storage, 'A profile');
  if ('refusal' in caller) return caller.refusal;
  const { player } = caller;
  const answer: PlayerProfileResponse = {
    schemaVersion: SCHEMA_VERSION,
    name: player.name ?? defaultPlayerName(player.number),
    playerNumber: player.number,
    avatar: player.avatar,
  };
  return { status: 200, body: answer };
}
