// @rfs/platform — the stateful service that owns money and identity
// (ARCHITECTURE §5.1). Sessions, the catalog, the wallet, and later the round
// records all live behind here.
//
// Today: six routes — `POST /session/open`, `GET /games`, `GET
// /slot/:gameId/config` (step 12, the first route that PROXIES), step 14's
// two: `POST /slot/:gameId/spin`, which settles a round, and `GET
// /round?clientRoundId=`, which reports one — and step 22's `GET /balance`,
// which reads the wallet (§7.5's "ask, never revert"). Later: the WebSocket, the heartbeat
// and the idle timer (part 2, §7.2), and a database behind the same Repository
// interfaces (step 28).
//
// THE PROXY'S DECISIONS ARE NOT IN THIS FILE. `slot/configProxy.ts` takes a
// plain `{gameId, sessionId}` and returns a plain `{status, body}`; this file
// extracts those two strings from a socket and writes the answer back. Same
// seam the slot service draws between `handler.ts` and its own `index.ts`, and
// for the same reason: at step 25 the browser's half becomes a socket frame,
// and the half that decides must not have to change for that.
//
// **STEP 14 ADDED TWO MORE DECIDERS AND NO NEW KIND OF CODE HERE**:
// `slot/spinProxy.ts` (settle a round) and `slot/roundQuery.ts` (report one),
// both the same plain-in / plain-out shape. What this file genuinely gained is
// transport: reading a request BODY, and reading a QUERY STRING — the first
// route that needs either. Both are facts about HTTP, which is why they are
// here and not there.
//
// WHY NO FRAMEWORK, stated because CLAUDE.md requires a dependency to say what
// it replaces. Express would replace roughly twenty lines: a `switch` on
// method-and-path, a JSON writer, and a CORS header block. What it would add is
// a middleware model, a router, a body parser and a plugin ecosystem — none of
// which these routes need, all of which become the shape everything after is
// written into. Step 12's proxy route was the first real test of that position
// and it held: the `:gameId` segment is one regex, and `fetch` is in Node's
// standard library, so proxying cost no dependency at all.
//
// **STEP 14 MET ONE OF THE CONDITIONS THIS NOTE NAMED, AND THE ANSWER IS STILL
// NO — which is why the note is updated rather than quietly left.** The line
// above used to end "the moment there is a real reason (A BODY TO PARSE, a
// dozen routes, auth middleware) that reason gets written down". There is now a
// body to parse. It cost `readBody` and four lines of `JSON.parse` below,
// around thirty lines including the comments and the 64 KB cap — and `body-
// parser` would have replaced about twelve of them while bringing a middleware
// chain that every future route would then be written into. The size cap is the
// only part with a real decision in it, and a framework's default (100 KB) would
// have been a number nobody in this repository chose.
//
// The conditions that would still change the answer are unchanged: a dozen
// routes, or authentication middleware. Two routes and one body is not either.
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
import { ALLOWED_ORIGINS, CRASH_AFTER_SETTLE, CRASH_ENV, PORT, STARTING_BANKROLL } from './config.js';
import { proxySlotConfig, SESSION_HEADER } from './slot/configProxy.js';
import { queryRound } from './slot/roundQuery.js';
import { settleSpin } from './slot/spinProxy.js';
import { createStorage } from './storage/index.js';
import { queryBalance } from './wallet/balanceQuery.js';
// THE LOGGER (logging pass): `http` for every request in and out, `boot` for the
// banner. Errors go through `log.error` with their text unchanged and always print.
import { createLogger, LOG_SUMMARY, rid } from '@rfs/server-log';

const log = createLogger('platform');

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

/**
 * The largest request body this service will read. **A TRANSPORT CONCERN**, and
 * the same number and the same argument as the slot service's.
 *
 * `request.on('data')` with no bound is an unbounded allocation controlled by
 * whoever is calling. A spin request is about a hundred bytes; 64 KB is four
 * orders of magnitude of headroom and still nothing.
 */
const MAX_BODY_BYTES = 64 * 1024;

/** Collect a request body, or `null` if it was too big or the socket failed. */
function readBody(request: IncomingMessage): Promise<string | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        // Destroyed rather than merely resolved: a client that is still sending
        // must be stopped, not politely read to the end.
        resolve(null);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    request.on('error', () => {
      resolve(null);
    });
  });
}

/**
 * One query parameter, or `null` if it is absent OR REPEATED.
 *
 * `?clientRoundId=a&clientRoundId=b` is not a round id, and picking the first
 * or the last would be guessing which of two ids the caller meant. Exactly the
 * rule step 12 applied to a repeated session header, restated because it is the
 * same class of mistake in a different place.
 *
 * `URLSearchParams` rather than a split: it decodes percent-escapes, and a
 * `clientRoundId` is an opaque client-chosen string that may legally contain
 * one.
 */
function oneParam(url: string, name: string): string | null {
  const q = url.indexOf('?');
  if (q === -1) return null;
  const all = new URLSearchParams(url.slice(q + 1)).getAll(name);
  return all.length === 1 ? all[0] : null;
}

/** Read the session header, refusing a repeated one. See step 12's note. */
function sessionOf(request: IncomingMessage): string | null {
  const raw = request.headers[SESSION_HEADER];
  return typeof raw === 'string' ? raw : null;
}

const server = createServer((request, response) => {
  applyCors(request, response);

  // ONE `http` LINE PER REQUEST, written when the response has gone. A listener
  // on `finish` changes nothing about the answer; the line is built only if the
  // channel is on. The round id is the query's, for `/round`; a spin's id is on
  // its `round` lines, which read the body.
  const started = performance.now();
  response.on('finish', () => {
    log.http(() => {
      const q = /[?&]clientRoundId=([^&]*)/.exec(request.url ?? '');
      return (
        `${request.method ?? '?'} ${(request.url ?? '/').split('?')[0]} → ${String(response.statusCode)} · ` +
        `${String(Math.round(performance.now() - started))} ms` +
        (q === null ? '' : ` · [${rid(decodeURIComponent(q[1]))}]`)
      );
    });
  });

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

  // THE ROUND-STATE QUERY — `GET /round?clientRoundId=` (step 14).
  //
  // NO `:gameId` SEGMENT, deliberately, unlike its two neighbours. A round is
  // this platform's ledger entry (§5.1) and nothing is proxied — the slot
  // service has never heard of it — so a game id in the path would be a segment
  // nothing reads and a second place the round could be looked for. The
  // clientRoundId alone, scoped to the session, identifies it.
  //
  // **THE QUERY STRING IS READ FROM `request.url`, NOT FROM `path`.** `path`
  // above has it stripped. This is the first route in the project that needs it.
  if (request.method === 'GET' && path === '/round') {
    void serveRoundState(
      response,
      sessionOf(request),
      oneParam(request.url ?? '', 'clientRoundId'),
    );
    return;
  }

  // THE BALANCE — `GET /balance` (step 22). §7.5's question with no round in
  // it: the client asks this after a FAILED spin, because the optimistic debit
  // has already put an unconfirmed number on screen. Why it is not the round
  // query above is in `wallet/balanceQuery.ts`. A GET carrying the session
  // header is preflighted like the config route, and `applyCors` already names
  // the header, so it costs no CORS change.
  if (request.method === 'GET' && path === '/balance') {
    void serveBalance(response, sessionOf(request));
    return;
  }

  // THE SPIN — `POST /slot/:gameId/spin` (step 14). Same path shape as the
  // config route and for the same reason: the slot service answers this exact
  // path, so the only "rewriting" the proxy does is prepending an origin.
  const slotSpin = /^\/slot\/([^/]+)\/spin$/.exec(path);
  if (request.method === 'POST' && slotSpin !== null) {
    const gameId = slotSpin[1];
    const sessionId = sessionOf(request);
    // THE BODY IS READ BEFORE ANYTHING DECIDES ANYTHING. A route that answered
    // 401 without draining the stream would leave a half-sent request in the
    // socket and the connection unusable for keep-alive.
    void readBody(request).then((text) => {
      if (text === null) {
        sendJson(response, 413, {
          error: `request body exceeded ${String(MAX_BODY_BYTES)} bytes, or the connection failed`,
          hint: 'A spin request is about a hundred bytes.',
        });
        return;
      }
      let body: unknown;
      try {
        body = text === '' ? undefined : JSON.parse(text);
      } catch (error) {
        // "Is this valid JSON" is a fact about the transport; "is this a spin
        // request" is a fact about the round, and belongs to spinProxy.ts.
        sendJson(response, 400, {
          error: 'the request body is not valid JSON',
          hint: `${String(error)}. Sent ${String(Buffer.byteLength(text))} bytes.`,
        });
        return;
      }
      void serveSpin(response, gameId, sessionId, body);
    });
    return;
  }

  // Named, so a typo'd path in a client says what it asked for rather than
  // producing an empty object three files away. Same discipline as the asset
  // loader's unknown-id error on the client side.
  sendJson(response, 404, {
    error: `no route for ${request.method ?? '?'} ${path}`,
    routes: [
      'POST /session/open',
      'GET /games',
      'GET /slot/:gameId/config',
      'POST /slot/:gameId/spin',
      'GET /round?clientRoundId=',
      'GET /balance',
    ],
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
    log.error('[platform] /session/open failed:', error);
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
    log.error('[platform] /slot/:gameId/config failed:', error);
    sendJson(response, 500, { error: 'could not assemble the slot config' });
  }
}

/**
 * Answer `POST /slot/:gameId/spin`.
 *
 * FOUR LINES AGAIN, and that is still the measure of whether the seam is in the
 * right place. Every decision — the reservation, the ordering, the wallet, the
 * round record, the six ways it can be refused — is in `slot/spinProxy.ts`.
 *
 * **The `catch` here cannot be the one that matters.** By the time an exception
 * could escape `settleSpin`, a round exists; that file's own `try` leaves it
 * OPEN and says so, precisely because this one could not tell whether the wallet
 * had moved. This catch is for the impossible case, and it answers with JSON
 * rather than dropping the socket for the same reason as its two neighbours: a
 * dropped socket looks to a client exactly like the network failing, which is a
 * different problem with a different fix.
 */
async function serveSpin(
  response: ServerResponse,
  gameId: string,
  sessionId: string | null,
  body: unknown,
): Promise<void> {
  try {
    const result = await settleSpin({ gameId, sessionId, body }, storage);
    sendJson(response, result.status, result.body);
  } catch (error) {
    log.error('[platform] /slot/:gameId/spin failed:', error);
    sendJson(response, 500, { error: 'could not settle that spin' });
  }
}

/** Answer `GET /round?clientRoundId=`. §7.6's recovery question. */
async function serveRoundState(
  response: ServerResponse,
  sessionId: string | null,
  clientRoundId: string | null,
): Promise<void> {
  try {
    const result = await queryRound({ sessionId, clientRoundId }, storage);
    sendJson(response, result.status, result.body);
  } catch (error) {
    log.error('[platform] /round failed:', error);
    sendJson(response, 500, { error: 'could not read that round' });
  }
}

/** Answer `GET /balance`. §7.5's ask. Same four-line shape as its neighbours. */
async function serveBalance(response: ServerResponse, sessionId: string | null): Promise<void> {
  try {
    const result = await queryBalance({ sessionId }, storage);
    sendJson(response, result.status, result.body);
  } catch (error) {
    log.error('[platform] /balance failed:', error);
    sendJson(response, 500, { error: 'could not read that balance' });
  }
}

server.listen(PORT, () => {
  log.boot(() => `listening on http://localhost:${String(PORT)}`);
  log.boot(() => `catalog: ${String(CATALOG.length)} game(s) — ${CATALOG.map((g) => g.id).join(', ')}`);
  log.boot(() => `starting bankroll: ${STARTING_BANKROLL.toLocaleString('en-US')} coins`);
  log.boot(() => `cors allows: ${ALLOWED_ORIGINS.join(', ')} (+ ${SESSION_HEADER} header)`);
  log.boot(() => LOG_SUMMARY);
  // THE COUNT, NOT THE ADDRESSES. See `catalog/slotServices.ts` — the whole
  // point of proxying is that a slot service's address is not public, and a
  // startup banner is a public place. The number is enough to catch a
  // SLOT_SERVICES that parsed to nothing.
  log.boot(
    () => `slot services configured: ${String(slotServiceCount())} (addresses deliberately not printed)`,
  );
  // THE FAULT INJECTOR SHOUTS WHEN IT IS ARMED, for the same reason the slot
  // service's debug gate does: the failure to guard against is not somebody
  // turning it on, it is somebody leaving it on. This one cannot pay anybody
  // anything — the worst it can do is stop this process — but a service that
  // exits after every spin and does not say why is an afternoon lost.
  if (CRASH_AFTER_SETTLE) {
    log.warn(
      `[platform] *** ${CRASH_ENV} — THIS PROCESS WILL EXIT AFTER THE NEXT SETTLED SPIN ***\n` +
        '  The round will be recorded and the wallet moved; the reply will never be written.\n' +
        '  That is §7.4 being demonstrated rather than believed. Development only.',
    );
  }
});
