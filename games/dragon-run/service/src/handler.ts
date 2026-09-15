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
// The test for whether the seam is in the right place: if a change to how the
// response TRAVELS forces an edit here, the seam has moved and should be moved
// back. Headers, status-code-to-socket mapping and caching are all "how it
// travels" and all live in the wrapper.
//
// It does NOT evaluate anything. This endpoint returns data; `@rfs/math-engine`
// is not called on the serving path and this package does not depend on it.
// Step 14's `POST /slot/dragon-run/spin` is where the engine arrives, and it
// arrives as a second branch in the switch below.

import type { SlotDefinition } from '@rfs/contracts';

import { DEFINITION } from './math.js';

/**
 * A request, reduced to what this service actually reads.
 *
 * Deliberately NOT a full HTTP request. There is no `headers` field because
 * nothing reads one, and no `body` because a GET has none — **step 14 adds
 * `body` when `POST /spin` needs it**, and adding it now would be a field with
 * no reader, which is the thing CLAUDE.md names as a guess.
 */
export interface ServiceRequest {
  readonly method: string;
  /** Path only, no query string. The wrapper strips it. */
  readonly path: string;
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

/** The one route this step builds, and the shape step 14's neighbour takes. */
const CONFIG_PATH = `/slot/${DEFINITION.gameId}/config`;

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
 * Step 14's neighbour is `POST /slot/dragon-run/spin`, same prefix.
 */
export function handle(request: ServiceRequest): ServiceResponse {
  if (request.method === 'GET' && request.path === CONFIG_PATH) {
    // The frozen constant built at load. Not rebuilt, not re-read, not copied.
    const body: SlotDefinition = DEFINITION;
    return { status: 200, body };
  }

  // A path that looks like a slot config but names a different game. Answered
  // separately from a plain 404 because the two mean different things: this one
  // means "you reached the wrong service", and saying so is the difference
  // between a five-minute fix and an afternoon.
  const misroute = /^\/slot\/([^/]+)\/config$/.exec(request.path);
  if (request.method === 'GET' && misroute !== null) {
    return {
      status: 404,
      body: {
        error: `this service serves '${DEFINITION.gameId}', not '${misroute[1]}'`,
        hint: 'each slot has its own service (§5.2); check which port you called.',
        routes: [`GET ${CONFIG_PATH}`],
      },
    };
  }

  // Named, so a typo'd path says what it asked for rather than producing an
  // empty object three files away. Same standard step 04 set for the platform.
  return {
    status: 404,
    body: {
      error: `no route for ${request.method} ${request.path}`,
      routes: [`GET ${CONFIG_PATH}`],
    },
  };
}
