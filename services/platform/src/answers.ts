// services/platform/src/answers.ts — THE EIGHT ANSWERS, ONCE, FOR BOTH TRANSPORTS (step 25; the seventh, the name, step 31; the eighth, delete account, step 47).
//
// Today: one function per question the platform answers — open a session, list
// the games, a slot's config, a spin, a round's state, the balance — each
// returning a plain `{ status, body }`. `index.ts` writes one as an HTTP
// response; `socket.ts` writes the same one as a reply frame. Later: unchanged
// when a transport is added or removed; a seventh question is a seventh
// function here and one line in each transport.
//
// **WHY ITS OWN FILE, rather than left inside `index.ts` where five of them
// were.** Until step 25 there was one transport, and the "serve" functions in
// `index.ts` were four lines each: call the decider, write the answer, and catch
// the impossible case with a JSON 500. The socket needs exactly the same answers
// — including those 500s, word for word — because §7.1's claim is that the two
// transports are interchangeable, and a refusal that read differently over the
// socket would be a difference somebody has to explain. Copying six `try`/
// `catch` blocks into `socket.ts` would be two copies of every message, free to
// drift. So the deciding stays where it was (`slot/*`, `wallet/*`), the
// transport stays where it was (`index.ts`, now also `socket.ts`), and the thin
// layer between them — "ask the decider, and never let an exception escape as a
// dropped connection" — moved here.
//
// **THE `catch` IS FOR THE IMPOSSIBLE CASE**, as it always was: every decider
// already turns every failure it can foresee into a sentence. An exception that
// escaped would drop the connection, which looks to a client exactly like the
// network failing — a different problem with a different fix. Over the socket
// that is worse: it would reject every OTHER request in flight on the same
// connection, not just this one.
import type { GamesListResponse, SessionOpenRequest, SessionOpenResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { createLogger } from '@rfs/server-log';

import { CATALOG } from './catalog/games.js';
import { STARTING_BANKROLL } from './config.js';
import { progressFor } from './levels.js';
import { readProfile, updateAvatar } from './player/avatar.js'; // step 53
import { defaultPlayerName, updateName } from './player/name.js';
import { retirePlayer } from './player/retire.js';
import { proxySlotConfig } from './slot/configProxy.js';
import { queryRound } from './slot/roundQuery.js';
import { queryGameState } from './slot/stateQuery.js'; // step 89
import { settleSpin } from './slot/spinProxy.js';
import type { Storage, Transport } from './storage/index.js';
import { queryBalance } from './wallet/balanceQuery.js';
import { describeError } from './secrets.js';

const log = createLogger('platform');

/** What every question resolves to, whichever transport carries it. */
export interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/**
 * `POST /session/open` · frame `session.open`. Find or mint the PLAYER, then
 * open a session that points at it (step 29).
 *
 * **The player id is the browser's to keep and the SERVER's to mint** (owner's
 * Q2). A request naming a player this platform knows gets a session on that
 * player's wallet — the persistent bankroll. A request naming none, or one it
 * does not know (an in-memory platform after a restart, a wiped database, an id
 * that is not a UUID), gets a NEW player with the starting bankroll, and its id
 * comes back for the browser to keep instead. Nobody is ever refused a session
 * over their id: there is no login to fail (ruling 1).
 *
 * The wallet is opened by `players.create`, in the same act as the player —
 * "a player without a wallet is a state nothing in the system knows how to
 * handle, and the way to make an impossible state impossible is to never create
 * it" (this function's argument since step 04, moved one level up).
 *
 * `transport` is recorded on the session for debt 78's boot sweep (see
 * `SessionRepository.create`).
 */
export async function answerSessionOpen(storage: Storage, transport: Transport, body: unknown): Promise<Answer> {
  try {
    const asked = askedPlayerId(body);
    const known = asked === null ? undefined : await storage.players.find(asked);
    const player = known ?? (await storage.players.create(STARTING_BANKROLL));
    const session = await storage.sessions.create(player.id, transport);
    const balance = await storage.wallets.balance(player.id);
    if (balance === undefined) {
      log.error(`[platform] player ${String(player.number)} has no wallet — players.create's invariant broke`); // step 49: the number, not the key
      return { status: 500, body: { error: 'that player has no wallet' } };
    }
    // STEP 30: where the player stands, §9.7's three numbers. A player has ONE
    // level across every slot, so it travels with the session, not a config.
    const standing = await storage.players.standing(player.id);
    if (standing === undefined) {
      log.error(`[platform] player ${String(player.number)} has no standing — players.create's invariant broke`);
      return { status: 500, body: { error: 'that player has no level' } };
    }
    const progress = progressFor(standing);
    // ONE LINE ON THE `wallet` CHANNEL (the player is whose wallet this is):
    // which of the three cases this was, with ids cut to 8 characters — a player
    // id is a bearer token for a wallet and is never logged whole. STEP 46: the
    // player is named by their public NUMBER first; the id's 8 characters stay
    // beside it, once, because the round-recovery lines still name a player by
    // them and an operator needs one line that joins the two.
    log.wallet(() =>
      `player ${String(player.number)} (${player.id.slice(0, 8)}) · ` +
      (known !== undefined
        ? `RETURNING · balance ${balance.toLocaleString('en-US')}`
        : asked === null
          ? `NEW (the browser sent no player id) · balance ${balance.toLocaleString('en-US')}`
          : `NEW (the browser sent ${asked.slice(0, 8)}…, which this platform does not know) · balance ${balance.toLocaleString('en-US')}`) +
      ` · level ${String(progress.level)}` +
      ` · session ${session.id.slice(0, 8)} over ${transport}`,
    );
    const answer: SessionOpenResponse = {
      schemaVersion: SCHEMA_VERSION,
      sessionId: session.id,
      playerId: player.id,
      // STEP 46: the public number. Shown; never used to find anyone.
      playerNumber: player.number,
      balance,
      progress,
      // STEP 31: the chosen name, or a derived one until there is one —
      // `GUEST` and the player number since step 46.
      name: player.name ?? defaultPlayerName(player.number),
      // STEP 53: the chosen avatar, or null — the default picture.
      avatar: player.avatar,
    };
    return { status: 200, body: answer };
  } catch (error) {
    // The client must be able to tell "the server said no" from "the server
    // said something I could not parse". A 500 with a JSON body does that.
    log.error('[platform] /session/open failed:', describeError(error)); // step 49: scrubbed (debt 129)
    return { status: 500, body: { error: 'could not open a session' } };
  }
}

/**
 * The `playerId` a session-open body names, or `null`. Anything that is not a
 * `{ playerId: string }` — no body at all (a step-28 client), `null`, a number —
 * is "no id", which is a new player, never an error: the worst a malformed id
 * can do is cost its sender their own bankroll.
 */
function askedPlayerId(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const id = (body as SessionOpenRequest).playerId;
  return typeof id === 'string' && id !== '' ? id : null;
}

/** `GET /games` · frame `games`. Needs no session, and cannot fail. */
export function answerGames(): Answer {
  const body: GamesListResponse = { schemaVersion: SCHEMA_VERSION, games: CATALOG };
  return { status: 200, body };
}

/**
 * `GET /slot/:gameId/config` · frame `slot.config`.
 *
 * Note that a slot service being DOWN does not come through the `catch`; the
 * proxy handles that one itself and says so in a sentence, because it is the
 * failure that actually happens.
 */
export async function answerSlotConfig(
  storage: Storage,
  gameId: string,
  sessionId: string | null,
): Promise<Answer> {
  try {
    return await proxySlotConfig({ gameId, sessionId }, storage);
  } catch (error) {
    log.error('[platform] /slot/:gameId/config failed:', describeError(error)); // step 49: scrubbed (debt 129)
    return { status: 500, body: { error: 'could not assemble the slot config' } };
  }
}

/**
 * `POST /slot/:gameId/spin` · frame `slot.spin`.
 *
 * Every decision — the reservation, the ordering, the wallet, the round record,
 * the ways it can be refused — is in `slot/spinProxy.ts`. **This `catch` cannot
 * be the one that matters**: by the time an exception could escape
 * `settleSpin`, a round exists, and that file's own `try` leaves it OPEN and
 * says so, precisely because this one could not tell whether the wallet moved.
 */
export async function answerSpin(
  storage: Storage,
  gameId: string,
  sessionId: string | null,
  body: unknown,
): Promise<Answer> {
  try {
    return await settleSpin({ gameId, sessionId, body }, storage);
  } catch (error) {
    log.error('[platform] /slot/:gameId/spin failed:', describeError(error)); // step 49: scrubbed (debt 129)
    return { status: 500, body: { error: 'could not settle that spin' } };
  }
}

/**
 * STEP 89 (§19.2): `GET /slot/:gameId/state` · frame `slot.state`. A plain read
 * of the player's row in that game; never calls the slot service. The decisions
 * are in `slot/stateQuery.ts`.
 */
export async function answerSlotState(storage: Storage, gameId: string, sessionId: string | null): Promise<Answer> {
  try {
    return await queryGameState({ gameId, sessionId }, storage);
  } catch (error) {
    log.error('[platform] /slot/:gameId/state failed:', describeError(error));
    return { status: 500, body: { error: "could not read the player's state in that game" } };
  }
}

/** `GET /round?clientRoundId=` · frame `round`. §7.6's recovery question. */
export async function answerRound(
  storage: Storage,
  sessionId: string | null,
  clientRoundId: string | null,
): Promise<Answer> {
  try {
    return await queryRound({ sessionId, clientRoundId }, storage);
  } catch (error) {
    log.error('[platform] /round failed:', describeError(error)); // step 49: scrubbed (debt 129)
    return { status: 500, body: { error: 'could not read that round' } };
  }
}

/** `POST /player/name` · frame `player.name`. Step 31: the player chooses a name. */
export async function answerPlayerName(storage: Storage, sessionId: string | null, body: unknown): Promise<Answer> {
  try {
    return await updateName({ sessionId, body }, storage);
  } catch (error) {
    log.error('[platform] /player/name failed:', describeError(error)); // step 49: scrubbed (debt 129)
    return { status: 500, body: { error: 'could not store that name' } };
  }
}

/** `POST /player/avatar` · frame `player.avatar`. Step 53: the player chooses an avatar. */
export async function answerPlayerAvatar(storage: Storage, sessionId: string | null, body: unknown): Promise<Answer> {
  try {
    return await updateAvatar({ sessionId, body }, storage);
  } catch (error) {
    log.error('[platform] /player/avatar failed:', describeError(error));
    return { status: 500, body: { error: 'could not store that avatar' } };
  }
}

/** `GET /player` · frame `player`. Step 53: the session's player as stored now (the profile panel asks on open). */
export async function answerPlayerProfile(storage: Storage, sessionId: string | null): Promise<Answer> {
  try {
    return await readProfile(sessionId, storage);
  } catch (error) {
    log.error('[platform] /player failed:', describeError(error));
    return { status: 500, body: { error: 'could not read that player' } };
  }
}

/**
 * `POST /player/delete` · frame `player.delete`. Step 47: DELETE ACCOUNT — the
 * session's player is retired. `endedSessions` is for the transport alone (the
 * socket closes the player's other connections); it is never sent.
 */
export async function answerPlayerDelete(
  storage: Storage,
  sessionId: string | null,
  body: unknown,
): Promise<Answer & { readonly endedSessions?: readonly string[] }> {
  try {
    return await retirePlayer({ sessionId, body }, storage);
  } catch (error) {
    log.error('[platform] /player/delete failed:', describeError(error)); // step 49: scrubbed (debt 129)
    return { status: 500, body: { error: 'could not delete that account' } };
  }
}

/** `GET /balance` · frame `balance`. §7.5's ask. */
export async function answerBalance(storage: Storage, sessionId: string | null): Promise<Answer> {
  try {
    return await queryBalance({ sessionId }, storage);
  } catch (error) {
    log.error('[platform] /balance failed:', describeError(error)); // step 49: scrubbed (debt 129)
    return { status: 500, body: { error: 'could not read that balance' } };
  }
}
