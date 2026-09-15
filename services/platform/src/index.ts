// @rfs/platform — the stateful service that owns money and identity
// (ARCHITECTURE §5.1). Sessions, the catalog, the wallet, and later the round
// records all live behind here.
//
// Today: three routes — `POST /session/open`, `GET /games`, and (step 12)
// `GET /slot/:gameId/config`, which is the first route that PROXIES: it calls
// the game's own slot service (§5.2) and adds `balance` from the caller's
// wallet. Later: `POST /slot/:gameId/spin` (step 14), `/round` recovery (step
// 14), the WebSocket, the heartbeat and the idle timer (part 2, §7.2), and a
// database behind the same Repository interfaces (step 28).
//
// THE PROXY'S DECISIONS ARE NOT IN THIS FILE. `slot/configProxy.ts` takes a
// plain `{gameId, sessionId}` and returns a plain `{status, body}`; this file
// extracts those two strings from a socket and writes the answer back. Same
// seam the slot service draws between `handler.ts` and its own `index.ts`, and
// for the same reason: at step 25 the browser's half becomes a socket frame,
// and the half that decides must not have to change for that.
//
// WHY NO FRAMEWORK, stated because CLAUDE.md requires a dependency to say what
// it replaces. Express would replace roughly twenty lines: a `switch` on
// method-and-path, a JSON writer, and a CORS header block. What it would add is
// a middleware model, a router, a body parser and a plugin ecosystem — none of
// which three routes need, all of which become the shape everything after is
// written into. Step 12's proxy route was the first real test of that position
// and it held: the `:gameId` segment is one regex, and `fetch` is in Node's
// standard library, so proxying cost no dependency at all. The moment there is a real reason (a body to parse, a dozen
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
import { slotServiceCount } from './catalog/slotServices.js';
import { ALLOWED_ORIGINS, PORT, STARTING_BANKROLL } from './config.js';
import { proxySlotConfig, SESSION_HEADER } from './slot/configProxy.js';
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
  // `X-Session-Id` ADDED AT STEP 12, and it is what makes the preflight pass.
  // It is not one of the four CORS-safelisted request headers, so the browser
  // sends `OPTIONS` before `GET /slot/:id/config` and will not send the GET at
  // all unless this list names it. The cost of putting the session id in a
  // header rather than in the query string is exactly this line plus that round
  // trip — the reasoning is in `slot/configProxy.ts`'s `SESSION_HEADER`.
  //
  // Named from the proxy's constant rather than typed again: two spellings of
  // one header fail only in a browser, only after a preflight, and look like
  // "CORS is broken" rather than like a typo.
  response.setHeader('Access-Control-Allow-Headers', `Content-Type, ${SESSION_HEADER}`);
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

  // THE PROXY ROUTE — `GET /slot/:gameId/config` (step 12).
  //
  // THE PATH IS THE SLOT SERVICE'S OWN, UNCHANGED. Step 11 built
  // `GET /slot/dragon-run/config` partly on the argument that a matching path
  // makes the proxy a pass-through with nothing to rewrite; this is that
  // argument being cashed. The alternative considered was `/games/:id/config`,
  // for consistency with `GET /games` above — defensible, and rejected for two
  // reasons. It would make the proxy strip a segment and build a different one
  // (a rewrite, which can be wrong), and `/games/...` is ALREADY a meaningful
  // prefix elsewhere in this system: `client/vite.config.ts` serves a game's
  // ART under `/games/<id>/assets/**`. Two servers using one prefix for two
  // unrelated things is a trap for whoever reads a URL without the port.
  const slotConfig = /^\/slot\/([^/]+)\/config$/.exec(path);
  if (request.method === 'GET' && slotConfig !== null) {
    // Node lowercases incoming header names, which is why `SESSION_HEADER` is
    // spelled lowercase. Its type is `string | string[] | undefined` because
    // some headers may legally repeat; a REPEATED session header is not a
    // session, so anything that is not a single string becomes `null` and the
    // proxy answers with the missing-session message rather than guessing which
    // of two ids the caller meant.
    const raw = request.headers[SESSION_HEADER];
    const sessionId = typeof raw === 'string' ? raw : null;
    void serveSlotConfig(response, slotConfig[1], sessionId);
    return;
  }

  // Named, so a typo'd path in a client says what it asked for rather than
  // producing an empty object three files away. Same discipline as the asset
  // loader's unknown-id error on the client side.
  sendJson(response, 404, {
    error: `no route for ${request.method ?? '?'} ${path}`,
    routes: ['POST /session/open', 'GET /games', 'GET /slot/:gameId/config'],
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

/**
 * Answer `GET /slot/:gameId/config`.
 *
 * FOUR LINES, and that is the measure of whether the seam is in the right
 * place: everything that could be decided differently lives in
 * `slot/configProxy.ts`, and everything here is about a socket.
 *
 * The `catch` is the same shape as `/session/open`'s and exists for the same
 * reason: letting an exception escape drops the socket, which looks to a client
 * exactly like the network failing — a different problem with a different fix.
 * Note that a slot service being DOWN does not come through here; the proxy
 * handles that one itself and says so in a sentence, because it is the failure
 * that actually happens.
 */
async function serveSlotConfig(
  response: ServerResponse,
  gameId: string,
  sessionId: string | null,
): Promise<void> {
  try {
    const result = await proxySlotConfig({ gameId, sessionId }, storage);
    sendJson(response, result.status, result.body);
  } catch (error) {
    console.error('[platform] /slot/:gameId/config failed:', error);
    sendJson(response, 500, { error: 'could not assemble the slot config' });
  }
}

server.listen(PORT, () => {
  console.log(`[platform] listening on http://localhost:${String(PORT)}`);
  console.log(`[platform] catalog: ${String(CATALOG.length)} game(s) — ${CATALOG.map((g) => g.id).join(', ')}`);
  console.log(`[platform] starting bankroll: ${STARTING_BANKROLL.toLocaleString('en-US')} coins`);
  console.log(`[platform] cors allows: ${ALLOWED_ORIGINS.join(', ')} (+ ${SESSION_HEADER} header)`);
  // THE COUNT, NOT THE ADDRESSES. See `catalog/slotServices.ts` — the whole
  // point of proxying is that a slot service's address is not public, and a
  // startup banner is a public place. The number is enough to catch a
  // SLOT_SERVICES that parsed to nothing.
  console.log(
    `[platform] slot services configured: ${String(slotServiceCount())} ` +
      '(addresses deliberately not printed)',
  );
});
