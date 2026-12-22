// games/viking-raid/service/src/handler.ts — THE FUNCTION: a plain request in, a
// plain answer out (§5.2).
//
// Today: the two routes, the config and the spin. Later: unchanged. It knows no
// port, socket or header, because two wrappers share it: `index.ts` (a process on a
// port) and `lambda.ts` (a function AWS calls).

import { DEFINITION } from './math.js';
import { spin } from './spin.js';

/** A request, reduced to what this service reads. */
export interface ServiceRequest {
  readonly method: string;
  /** Path only, no query string. */
  readonly path: string;
  /** Parsed JSON, or `undefined`. `unknown` because it is whatever a caller sent; `spin.ts` checks it. */
  readonly body?: unknown;
}

/** An answer, reduced to what this service decides. How it travels is the wrapper's. */
export interface ServiceResponse {
  readonly status: number;
  readonly body: unknown;
}

const CONFIG_PATH = `/slot/${DEFINITION.gameId}/config`;
const SPIN_PATH = `/slot/${DEFINITION.gameId}/spin`;
const ROUTES = [`GET ${CONFIG_PATH}`, `POST ${SPIN_PATH}`];

/**
 * The game id is in the path of a service that serves one game, so that a request
 * sent to the wrong game's service is refused by name. A spin rolled on the wrong
 * maths would be five plausible numbers and a payout, and nothing downstream could
 * tell.
 */
export function handle(request: ServiceRequest): ServiceResponse {
  if (request.method === 'GET' && request.path === CONFIG_PATH) return { status: 200, body: DEFINITION };
  if (request.method === 'POST' && request.path === SPIN_PATH) return spin(request.body);

  const misroute = /^\/slot\/([^/]+)\/(?:config|spin)$/.exec(request.path);
  if (misroute !== null && misroute[1] !== DEFINITION.gameId) {
    return {
      status: 404,
      body: {
        error: `this service serves '${DEFINITION.gameId}', not '${misroute[1]}'`,
        hint: 'each slot has its own service (§5.2); check which port you called.',
        routes: ROUTES,
      },
    };
  }
  return { status: 404, body: { error: `no route for ${request.method} ${request.path}`, routes: ROUTES } };
}
