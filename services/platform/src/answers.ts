// services/platform/src/answers.ts — THE SIX ANSWERS, ONCE, FOR BOTH TRANSPORTS (step 25).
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
import type { GamesListResponse, SessionOpenResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { createLogger } from '@rfs/server-log';

import { CATALOG } from './catalog/games.js';
import { STARTING_BANKROLL } from './config.js';
import { proxySlotConfig } from './slot/configProxy.js';
import { queryRound } from './slot/roundQuery.js';
import { settleSpin } from './slot/spinProxy.js';
import type { Storage } from './storage/index.js';
import { queryBalance } from './wallet/balanceQuery.js';

const log = createLogger('platform');

/** What every question resolves to, whichever transport carries it. */
export interface Answer {
  readonly status: number;
  readonly body: unknown;
}

/**
 * `POST /session/open` · frame `session.open`. Open a session and its wallet.
 *
 * The wallet is seeded here, at the moment the session is created, rather than
 * lazily on first use: a session without a wallet is a state nothing in the
 * system knows how to handle, and the way to make an impossible state
 * impossible is to never create it.
 */
export async function answerSessionOpen(storage: Storage): Promise<Answer> {
  try {
    const session = await storage.sessions.create();
    const balance = await storage.wallets.open(session.id, STARTING_BANKROLL);
    const body: SessionOpenResponse = {
      schemaVersion: SCHEMA_VERSION,
      sessionId: session.id,
      balance,
    };
    return { status: 200, body };
  } catch (error) {
    // The client must be able to tell "the server said no" from "the server
    // said something I could not parse". A 500 with a JSON body does that.
    log.error('[platform] /session/open failed:', error);
    return { status: 500, body: { error: 'could not open a session' } };
  }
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
    log.error('[platform] /slot/:gameId/config failed:', error);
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
    log.error('[platform] /slot/:gameId/spin failed:', error);
    return { status: 500, body: { error: 'could not settle that spin' } };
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
    log.error('[platform] /round failed:', error);
    return { status: 500, body: { error: 'could not read that round' } };
  }
}

/** `GET /balance` · frame `balance`. §7.5's ask. */
export async function answerBalance(storage: Storage, sessionId: string | null): Promise<Answer> {
  try {
    return await queryBalance({ sessionId }, storage);
  } catch (error) {
    log.error('[platform] /balance failed:', error);
    return { status: 500, body: { error: 'could not read that balance' } };
  }
}
