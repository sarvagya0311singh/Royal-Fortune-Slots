// services/platform/src/slot/configProxy.ts — THE PROXY. `B → P → S` made real.
//
// Today: `GET /slot/:gameId/config` — identify the caller, call that game's
// slot service, add `balance` from the caller's wallet, hand back a complete
// §12.1 `SlotConfig`. Later: `POST /slot/:gameId/spin` is the same shape with a
// body and a debit (step 14), and at step 25 the browser's half of this becomes
// a socket frame while THIS half does not change at all — which is most of why
// the proxy exists.
//
// ---------------------------------------------------------------------------
// WHY THE PLATFORM PROXIES AT ALL — the owner's ruling, recorded at the code.
// ---------------------------------------------------------------------------
//
// Step 11 raised three options for where `balance` is added. The owner chose
// "the platform proxies and injects", for four reasons:
//
//   1. §5's diagram is `B → P → S`. The browser never talks to the slot service.
//   2. §6.6 says the config arrives in ONE response. A client-side merge of a
//      definition and a balance would make it two.
//   3. §5.1 puts the wallet in the platform; §5.2 says the slot service touches
//      no player data. Only one of the two services can know a balance.
//   4. DECISIVE: §13 row 25 replaces browser↔platform HTTP with ONE site-wide
//      WebSocket carrying lobby AND slot traffic. A browser that also talked to
//      the slot service directly would force either a second socket or a hybrid
//      at step 25 — which is precisely what one socket was chosen to avoid.
//
// So the slot service keeps NO CORS and NO SESSION, exactly as step 11 left it.
//
// ---------------------------------------------------------------------------
// IT IS A SEPARATE FILE FROM `index.ts`, and the seam is the same one the slot
// service draws: `index.ts` owns the socket (method, path, headers, status
// codes) and this file owns the DECISION (who is asking, what to ask for, what
// to say when it goes wrong). It takes a plain object and returns a plain
// object, so it is testable with no server running and so step 25 can call it
// from a socket frame instead of from a request without touching a line of it.
import type { SlotConfig, SlotDefinition } from '@rfs/contracts';

import { slotServiceOrigin } from '../catalog/slotServices.js';
import { slotRequestInit } from './sigv4.js';
import { slotAnsweredWrongly, slotRefused, slotTimedOut, slotUnreachable } from './upstreamFailure.js';
import { isUpstreamTimeout, UPSTREAM_TIMEOUT_MS } from '../config.js';
import type { Storage } from '../storage/index.js';
import { sessionRefusal } from '../player/sessionRefusal.js'; // step 49
import { playerLabel, shortKey } from '../secrets.js';
// THE LOGGER (logging pass): this file's faults through `log.error`, text unchanged.
import { createLogger } from '@rfs/server-log';

const log = createLogger('platform');

/** What the transport has already extracted. No headers, no socket, no Node. */
export interface ConfigProxyRequest {
  readonly gameId: string;
  /** Exactly what arrived in the session header, or null if the header was absent. */
  readonly sessionId: string | null;
}

/** What to send. The caller decides how it travels. */
export interface ConfigProxyResult {
  readonly status: number;
  readonly body: unknown;
}

/**
 * The header the session id travels in.
 *
 * EXPORTED, because `index.ts` must name the same string in the CORS
 * `Access-Control-Allow-Headers` list and the client must send it. Two
 * spellings of one header is a bug that shows up only in the browser, only
 * after a preflight, and looks like "CORS is broken" rather than like a typo.
 *
 * WHY A HEADER RATHER THAN A QUERY PARAMETER, with its cost stated:
 *
 *   • A query parameter (`?session=…`) needs NO CORS change — it is part of the
 *     URL, so the request stays "simple" and the browser does not preflight. It
 *     costs one round trip less on every entry. And it puts the session id,
 *     which is the bearer credential for a wallet, into every access log, every
 *     browser history entry, every `Referer` header and every screenshot of a
 *     terminal. Those logs outlive the session.
 *   • A header keeps it out of all of those. It costs a PREFLIGHT: `X-Session-Id`
 *     is not one of the four CORS-safelisted request headers, so the browser
 *     sends `OPTIONS` first and will not send the GET at all unless the reply
 *     lists the header in `Access-Control-Allow-Headers`. That is one extra
 *     round trip, once per entry — MEASURED in step 12's doc rather than
 *     assumed, because "the preflight passes" is exactly the kind of thing that
 *     is true on localhost and false behind a proxy.
 *
 * Chosen: the header. The round trip is paid once per game entry, on a boot
 * that already waits on a code chunk and an asset pack; the log exposure would
 * be permanent and retroactive.
 */
export const SESSION_HEADER = 'x-session-id';

/**
 * Assemble the §12.1 `SlotConfig` for one player entering one game.
 *
 * FIVE OUTCOMES, FIVE DIFFERENT MESSAGES, and the separation is the point.
 * Step 06 established that an error box naming the wrong cause is worse than
 * one naming none; this is the same rule one layer down, where the caller is a
 * browser rather than a person. "That game does not exist" and "the slot
 * service did not answer" are the two that get confused, and they have
 * completely different fixes — add a catalog entry, versus start a process.
 *
 * NO RETRY, and NO FALLBACK BALANCE. Recovery is step 23 and a smaller version
 * of it written here is the thing that step would have to unpick. A guessed
 * balance is worse than an error: §7.5's whole argument is that the number on
 * screen is a prediction that a SERVER MESSAGE overwrites, and a server message
 * carrying a guess is the one thing that rule cannot survive.
 */
export async function proxySlotConfig(
  request: ConfigProxyRequest,
  storage: Storage,
): Promise<ConfigProxyResult> {
  // -- 1. WHO IS ASKING ----------------------------------------------------
  //
  // THE FIRST REQUEST IN THIS PROJECT THAT HAS TO KNOW. `/games` is the same
  // for everybody and `/session/open` creates the thing it answers about; this
  // one returns one player's balance, so an anonymous default is not a
  // degraded answer, it is a wrong one.
  if (request.sessionId === null || request.sessionId === '') {
    return {
      status: 401,
      body: {
        error: `no session: this request carried no ${SESSION_HEADER} header`,
        hint:
          'GET /slot/:gameId/config returns a balance, which belongs to one player. ' +
          'Open a session first (POST /session/open) and send its sessionId in the ' +
          `${SESSION_HEADER} header.`,
      },
    };
  }

  const session = await storage.sessions.find(request.sessionId);
  if (session === undefined) {
    return {
      status: 401,
      body: await sessionRefusal(storage, request.sessionId, {
        // The id is echoed back deliberately. It is opaque to the client, so
        // "the one I sent" is the only way the client can tell a typo'd header
        // from a session this service has forgotten — which after a platform
        // restart is EVERY session, because part 1 persists nothing (§9.4).
        error: `unknown session '${shortKey(request.sessionId)}'`, // step 49: never echoed whole (debt 129)
        hint:
          'This platform has no record of that session. Part 1 keeps sessions in memory ' +
          '(§9.4), so restarting the platform service forgets every one of them — reload ' +
          'the page to open a new one.',
      }),
    };
  }

  // -- 2. WHERE THAT GAME'S SERVICE IS -------------------------------------
  //
  // Before the wallet read, because "that game does not exist" is a fact about
  // the request and should not depend on the caller's wallet being findable.
  const origin = slotServiceOrigin(request.gameId);
  if (origin === undefined) {
    return {
      status: 404,
      body: {
        error: `no such game '${request.gameId}'`,
        hint:
          'This platform knows of no slot service for that id. Check GET /games for the ' +
          'ids it does serve. NOTE: this is NOT "the slot service is down" — nothing was ' +
          'called, because there was no address to call.',
      },
    };
  }

  // -- 3. THE DEFINITION, FROM THE SLOT SERVICE ----------------------------
  //
  // THE PATH IS NOT REWRITTEN. The platform exposes `/slot/:id/config` and the
  // slot service answers `/slot/:id/config` — step 11 chose that deliberately,
  // on the grounds that a proxy that rewrites paths is a proxy that can rewrite
  // them wrongly. The line below is the whole of the "rewriting": an origin is
  // prepended, and nothing is edited.
  const upstream = `${origin}/slot/${request.gameId}/config`;

  let response: Response;
  try {
    // STEP 23: THE SAME DEADLINE AS THE SPIN ROUTE (debt 11). A config request
    // is what the game screen waits on at entry; one held open forever by a
    // stuck slot service would leave the screen loading with no failure to
    // show. `AbortSignal.timeout` covers the headers and the body read below.
    // STEP 35: signed (SigV4) when AWS credentials are configured; with none,
    // `slotRequestInit` adds nothing and this is the call it always was.
    response = await fetch(upstream, {
      ...slotRequestInit('GET', upstream, undefined),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (cause) {
    if (isUpstreamTimeout(cause)) return configTimedOut(request.gameId, upstream);
    // IT IS A SECOND PROCESS AND IT WILL BE DOWN. This is the failure that
    // actually happens in development, and the one most easily mistaken for a
    // missing game, so it names the process and the command that starts it.
    // STEP 42 (debt 111): the address and the cause go to the LOG only; the
    // body says what happened and what to do (`upstreamFailure.ts`). Until
    // step 42 the hint read "Nothing answered at <url> … Start it with
    // `pnpm slot`" — in production, the Lambda's Function URL, in the browser.
    log.error(
      `[platform] slot service unreachable at ${upstream} — the game EXISTS (it has an address); ` +
        'is its process running? Locally: `pnpm slot`. No retry, no cached copy of the maths.',
      cause,
    );
    return { status: 502, body: slotUnreachable(request.gameId, 'config') };
  }

  if (!response.ok) {
    let detail: string;
    try {
      detail = await response.text();
    } catch (cause) {
      if (isUpstreamTimeout(cause)) return configTimedOut(request.gameId, upstream);
      throw cause;
    }
    // The upstream body verbatim — IN THE LOG. Step 11's slot service answers a
    // misroute with "this service serves 'synth-run', not 'tiger-gold'", the
    // sentence that diagnoses a wrong SLOT_SERVICES entry, so it is kept whole,
    // for the operator. STEP 42 (debt 111): until then it was ALSO sent to the
    // browser as `upstream: { status, body }` with "Asked <url>" — in production
    // the Function URL and AWS's own message, in the player's hands.
    log.error(
      `[platform] slot service ${upstream} returned HTTP ${String(response.status)}: ${detail} ` +
        "(that address comes from this platform's SLOT_SERVICES)",
    );
    return { status: 502, body: slotRefused(request.gameId, 'config', response.status) };
  }

  let definition: SlotDefinition;
  try {
    definition = (await response.json()) as SlotDefinition;
  } catch (cause) {
    if (isUpstreamTimeout(cause)) return configTimedOut(request.gameId, upstream);
    log.error(`[platform] slot service ${upstream} returned non-JSON:`, cause);
    return { status: 502, body: slotAnsweredWrongly(request.gameId, 'config') };
  }

  // A 200 with the wrong body is the failure that gets blamed on the client,
  // because the client is where the missing field is finally noticed. One
  // field is enough to tell "a slot service answered" from "something else is
  // listening on that port" — and `gameId` is the one that also catches a
  // SLOT_SERVICES entry pointing at the wrong game's service.
  if (typeof definition !== 'object' || typeof definition.gameId !== 'string') {
    log.error(
      `[platform] slot service ${upstream} answered with no gameId — JSON that is not a SlotDefinition ` +
        '(§12.1). Something other than a slot service may be listening on that address.',
    );
    return { status: 502, body: slotAnsweredWrongly(request.gameId, 'config') };
  }
  if (definition.gameId !== request.gameId) {
    // Serving its maths under this id would be worse than refusing: the client
    // would render the wrong machine and never know.
    log.error(
      `[platform] slot service ${upstream} serves '${definition.gameId}', not '${request.gameId}' — ` +
        "this platform's SLOT_SERVICES address points at a different game's service.",
    );
    return { status: 502, body: slotAnsweredWrongly(request.gameId, 'config') };
  }

  // -- 4. THE ONE FIELD THE SLOT SERVICE CANNOT KNOW -----------------------
  //
  // Read AFTER the upstream call, not before, so the number is as fresh as the
  // response it travels in. §5.1 and §9.4: the wallet lives here, and this is
  // the only line in the assembly that touches player data. Step 29: the
  // PLAYER's wallet — the session only points at it.
  const balance = await storage.wallets.balance(session.playerId);
  if (balance === undefined) {
    // A player with no wallet is a state `players.create` is written to make
    // impossible (it opens the wallet in the same act). Reaching here means
    // that invariant broke, which is a defect in this service and not
    // something the caller did — hence 500, and hence no advice.
    log.error(`[platform] ${await playerLabel(storage, session.playerId)} has no wallet — players.create's invariant broke`); // step 49: never the whole key
    return {
      status: 500,
      body: { error: "that session's player has no wallet" },
    };
  }

  // EVERY FIELD FROM THE DEFINITION, PLUS ONE. The spread is safe here and
  // nowhere else in this file: `definition` is what the slot service chose to
  // put on the wire, already projected field by field on its side (step 11), so
  // spreading it forwards exactly what it published. `schemaVersion` is NOT
  // re-stamped with this service's constant — it is the SLOT service's claim
  // about the shape of the maths it just sent, and overwriting it would hide a
  // version skew between the two services behind a platform that always agrees
  // with itself.
  //
  // STEP 64: `wilds` (the owner's ruling R3) travels by this same spread. An
  // OLDER slot service sends none, and none is forwarded: no empty list is
  // invented here, because "this slot service has no wild" (`[]`) and "this
  // slot service is too old to say" (absent) must stay distinguishable to the
  // client (test/configProxy.test.ts).
  const config: SlotConfig = { ...definition, balance };
  return { status: 200, body: config };
}

/**
 * The slot service did not answer the config request inside
 * `UPSTREAM_TIMEOUT_MS`. Step 23, debt 11. 504 for `spinProxy`'s reason: a slow
 * process, not a dead one. Nothing is held and nothing is released — a config
 * request reserves nothing.
 */
function configTimedOut(gameId: string, upstream: string): ConfigProxyResult {
  // STEP 42: the address stays in the log; the hint used to repeat it.
  log.error(`[platform] slot service ${upstream} gave no answer in ${String(UPSTREAM_TIMEOUT_MS)} ms (UPSTREAM_TIMEOUT_MS)`);
  return { status: 504, body: slotTimedOut(gameId, 'config', UPSTREAM_TIMEOUT_MS) };
}
