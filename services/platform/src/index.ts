// @rfs/platform — the stateful service that owns money and identity
// (ARCHITECTURE §5.1). Sessions, the catalog, the wallet, and later the round
// records all live behind here.
//
// Today: two routes, `POST /session/open` and `GET /games`, over Node's own
// http module. Later: `/round` recovery (step 14), the WebSocket, the heartbeat
// and the idle timer (part 2, §7.2), and a database behind the same Repository
// interfaces (step 28).
//
// WHY NO FRAMEWORK, stated because CLAUDE.md requires a dependency to say what
// it replaces. Express would replace roughly twenty lines: a `switch` on
// method-and-path, a JSON writer, and a CORS header block. What it would add is
// a middleware model, a router, a body parser and a plugin ecosystem — none of
// which two routes need, all of which become the shape everything after is
// written into. The moment there is a real reason (a body to parse, a dozen
// routes, auth middleware) that reason gets written down and the dependency
// gets added. There isn't one yet.
//
// A NOTE ON THE `.js` EXTENSIONS below. `tsconfig.base.json` sets
// `moduleResolution: "Bundler"`, which permits extensionless relative imports —
// but this package is `"type": "module"` and actually RUNS under Node, whose
// ESM loader requires the extension. TypeScript maps `./x.js` back to `./x.ts`,
// so writing the extension satisfies both. The client, which is bundled by
// Vite, has no such constraint and does not write them.
import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type { GamesListResponse, SessionOpenResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

import { CATALOG } from './catalog/games.js';
import { ALLOWED_ORIGINS, PORT, STARTING_BANKROLL } from './config.js';
import { createStorage } from './storage/index.js';

// The interface, not the class. See storage/index.ts — nothing in this file
// can name the in-memory implementation, which is what makes step 28 a
// one-line change rather than a rewrite.
const storage = createStorage();

/**
 * CORS, and why it is here rather than a dev-server proxy.
 *
 * In development the client is served from :5173 and this service from :4000 —
 * different origins, so the browser preflights and blocks. Vite could proxy
 * around it, but that would (a) reverse step 01's "no vite.config.ts" decision
 * for a reason that is not about building, and (b) only fix development: in
 * production the client and this service are genuinely different origins and
 * the service needs these headers regardless. Fixing it where the problem
 * actually lives means dev and production take the same path.
 */
function applyCors(request: IncomingMessage, response: ServerResponse): void {
  const origin = request.headers.origin;
  if (origin !== undefined && ALLOWED_ORIGINS.includes(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    // Tells caches that the response body depends on who asked. Without it a
    // shared cache can hand one origin's allowed response to another origin.
    response.setHeader('Vary', 'Origin');
  }
  response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(text)),
    // This service's answers are per-session and per-deploy; nothing here is
    // safe to cache, and a cached /session/open would hand two players one
    // wallet.
    'Cache-Control': 'no-store',
  });
  response.end(text);
}

const server = createServer((request, response) => {
  applyCors(request, response);

  // Preflight. `POST /session/open` sends no body and no Content-Type today,
  // which makes it a "simple" request that browsers do not preflight — but the
  // first time it carries a body that changes, and a route that only works
  // until someone adds a field is a trap.
  if (request.method === 'OPTIONS') {
    response.writeHead(204).end();
    return;
  }

  // `request.url` is a path with an optional query string, never an absolute
  // URL, so splitting on '?' is enough and a URL parse would be theatre.
  const path = (request.url ?? '/').split('?')[0];

  if (request.method === 'POST' && path === '/session/open') {
    void openSession(response);
    return;
  }

  if (request.method === 'GET' && path === '/games') {
    const body: GamesListResponse = { schemaVersion: SCHEMA_VERSION, games: CATALOG };
    sendJson(response, 200, body);
    return;
  }

  // Named, so a typo'd path in a client says what it asked for rather than
  // producing an empty object three files away. Same discipline as the asset
  // loader's unknown-id error on the client side.
  sendJson(response, 404, {
    error: `no route for ${request.method ?? '?'} ${path}`,
    routes: ['POST /session/open', 'GET /games'],
  });
});

/**
 * Open a session and its wallet.
 *
 * The wallet is seeded here, at the moment the session is created, rather than
 * lazily on first use: a session without a wallet is a state nothing in the
 * system knows how to handle, and the way to make an impossible state
 * impossible is to never create it.
 */
async function openSession(response: ServerResponse): Promise<void> {
  try {
    const session = await storage.sessions.create();
    const balance = await storage.wallets.open(session.id, STARTING_BANKROLL);
    const body: SessionOpenResponse = {
      schemaVersion: SCHEMA_VERSION,
      sessionId: session.id,
      balance,
    };
    sendJson(response, 200, body);
  } catch (error) {
    // The client must be able to tell "the server said no" from "the server
    // said something I could not parse". A 500 with a JSON body does that;
    // letting the exception escape would drop the socket and look like a
    // network failure, which is a different problem with a different fix.
    console.error('[platform] /session/open failed:', error);
    sendJson(response, 500, { error: 'could not open a session' });
  }
}

server.listen(PORT, () => {
  console.log(`[platform] listening on http://localhost:${String(PORT)}`);
  console.log(`[platform] catalog: ${String(CATALOG.length)} game(s) — ${CATALOG.map((g) => g.id).join(', ')}`);
  console.log(`[platform] starting bankroll: ${STARTING_BANKROLL.toLocaleString('en-US')} coins`);
  console.log(`[platform] cors allows: ${ALLOWED_ORIGINS.join(', ')}`);
});
