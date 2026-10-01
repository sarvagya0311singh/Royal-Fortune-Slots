// games/dragon-run/service/src/handler.ts — THE FUNCTION. §5.2's "the function
// IS the handler".
//
// ---------------------------------------------------------------------------
// THE SEAM, stated once and precisely, because step 24 packages across it.
// ---------------------------------------------------------------------------
//
//   handler.ts   PURE. Request in, response out. Imports nothing from
//                `node:http`, knows no port, no socket, no headers, no CORS,
//                no process. THIS IS WHAT SHIPS TO LAMBDA.
//
//   index.ts     The HTTP wrapper. Binds a port, maps `IncomingMessage` onto
//                `ServiceRequest`, writes headers, runs the startup gate.
//                THIS IS THE FILE THAT GETS DELETED FOR LAMBDA, and replaced by
//                whatever adapter the runtime wants.
//
//   lambda.ts    THAT ADAPTER (step 24). A Function URL event in, `handle()`,
//                `{statusCode, headers, body}` out. `pnpm deploy` packages it
//                and everything it reaches — which is this file, `spin.ts`,
//                `math.ts`, `rng.ts`, `config.ts`, and NOT `index.ts` or
//                `gate.ts`. This file did not change to gain a second caller.
//
// The test for whether the seam is in the right place: if a change to how the
// response TRAVELS forces an edit here, the seam has moved and should be moved
// back. Headers, status-code-to-socket mapping and caching are all "how it
// travels" and all live in the wrapper.
//
// STEP 14 ADDED THE SECOND BRANCH, exactly where step 11 said it would: the
// config route still evaluates nothing, and `POST /slot/<id>/spin` hands its
// body to `spin.ts`, which rolls and calls `@rfs/math-engine`. This file gained
// a route and a `body` field and no new kind of responsibility — which is the
// test of whether step 11 drew the seam in the right place.

import type { SlotDefinition } from '@rfs/contracts';

import { DEFINITION } from './math.js';
import { spin } from './spin.js';

/**
 * A request, reduced to what this service actually reads.
 *
 * Deliberately NOT a full HTTP request. There is still no `headers` field,
 * because nothing reads one — and there is still no session, no origin and no
 * cookie, because §5.2 says this service touches no player data.
 *
 * **`body` arrived at step 14**, which is the step step 11 promised it to: it is
 * `POST /slot/<id>/spin` that needs one. It is OPTIONAL and typed `unknown`.
 *
 *   * Optional, because a GET genuinely has no body, and a required field the
 *     wrapper fills with `undefined` for every GET is a lie told to satisfy a
 *     type.
 *   * `unknown` rather than `SlotSpinRequest`, because at this seam it really is
 *     unknown: it is whatever JSON a caller sent. Typing it as the contract here
 *     would move the validation into a cast and make every field below it a
 *     claim rather than a check. `spin.ts` narrows it, field by field, and
 *     answers 400 for each way it can be wrong.
 */
export interface ServiceRequest {
  readonly method: string;
  /** Path only, no query string. The wrapper strips it. */
  readonly path: string;
  /** Parsed JSON, or `undefined` for a request that carried none. See above. */
  readonly body?: unknown;
}

/**
 * A response, reduced to what this service actually decides.
 *
 * **The handler decides WHAT; the wrapper decides how it travels.** So there is
 * no `headers` here: `Content-Type`, `Content-Length` and `Cache-Control` are
 * identical for every response this service can produce, and putting them in
 * the handler would make the pure half know about transport.
 */
export interface ServiceResponse {
  readonly status: number;
  readonly body: unknown;
}

/** The two routes. Same prefix, same id-in-the-path argument below. */
const CONFIG_PATH = `/slot/${DEFINITION.gameId}/config`;
const SPIN_PATH = `/slot/${DEFINITION.gameId}/spin`;

/** Listed in every 404, so a typo'd path says what this service does answer. */
const ROUTES = [`GET ${CONFIG_PATH}`, `POST ${SPIN_PATH}`];

/**
 * WHY THE GAME ID IS IN THE PATH OF A SERVICE THAT SERVES ONE GAME.
 *
 * §13 row 11 names `GET /slot/dragon-run/config`, and ARCHITECTURE wins — but
 * it earns the redundancy twice over:
 *
 *   1. **The platform proxies this** (§5's `P → S`). If the platform exposes
 *      `/slot/:id/config` and this service answers the same path, the proxy is
 *      a pass-through with nothing to rewrite. A service answering `/config`
 *      would make the platform strip a segment, and a proxy that rewrites paths
 *      is a proxy that can rewrite them wrongly.
 *   2. **A misrouted request fails loudly instead of serving the wrong game's
 *      maths.** `GET /slot/tiger-gold/config` sent to Dragon Run's service is a
 *      deployment mistake, and the id in the path is the only thing that can
 *      catch it. Without the id there is no way to tell a misroute from a hit —
 *      which is the same failure shape as step 01's SPA-fallback trap, where a
 *      missing asset and a real one were indistinguishable to a loader.
 *
 * Step 14's neighbour is `POST /slot/dragon-run/spin`, same prefix, and both
 * arguments hold for it unchanged — the platform proxies it without rewriting a
 * path, and a spin misrouted to the wrong game's service is answered rather than
 * silently rolled on the wrong maths. **That second one matters more for a spin
 * than for a config**: a config served from the wrong service is visibly the
 * wrong machine, whereas a SPIN served from the wrong service is five plausible
 * numbers and a payout, and nothing downstream could ever tell.
 */
export function handle(request: ServiceRequest): ServiceResponse {
  if (request.method === 'GET' && request.path === CONFIG_PATH) {
    // The frozen constant built at load. Not rebuilt, not re-read, not copied.
    const body: SlotDefinition = DEFINITION;
    return { status: 200, body };
  }

  // THE SPIN — `POST /slot/<id>/spin` (step 14).
  //
  // The handler does not validate the body; it routes. Every way a spin request
  // can be wrong — a bad version, a bet level that is not an index, forced
  // offsets with the gate shut — is a sentence `spin.ts` writes, because those
  // are facts about the MATHS and this file knows none.
  if (request.method === 'POST' && request.path === SPIN_PATH) {
    return spin(request.body);
  }

  // A path that looks like a slot config but names a different game. Answered
  // separately from a plain 404 because the two mean different things: this one
  // means "you reached the wrong service", and saying so is the difference
  // between a five-minute fix and an afternoon.
  // `(config|spin)` rather than `config`: a spin sent to the wrong game's
  // service is the misroute that costs money, so it gets the same named answer.
  const misroute = /^\/slot\/([^/]+)\/(?:config|spin)$/.exec(request.path);
  if (misroute !== null) {
    return {
      status: 404,
      body: {
        error: `this service serves '${DEFINITION.gameId}', not '${misroute[1]}'`,
        hint: 'each slot has its own service (§5.2); check which port you called.',
        routes: ROUTES,
      },
    };
  }

  // Named, so a typo'd path says what it asked for rather than producing an
  // empty object three files away. Same standard step 04 set for the platform.
  return {
    status: 404,
    body: {
      error: `no route for ${request.method} ${request.path}`,
      routes: ROUTES,
    },
  };
}
