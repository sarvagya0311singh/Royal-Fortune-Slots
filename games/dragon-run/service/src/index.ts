// games/dragon-run/service/src/index.ts — THE THIN HTTP WRAPPER.
//
// §5.2: "In development it runs as its own process behind a thin HTTP wrapper,
// so the boundary is real and you can `curl` it directly."
//
// STEP 14 GAVE IT A BODY READER and nothing else structural. `POST /spin` is the
// first request in this project that carries one, so the wrapper learned to
// collect a stream, cap it and `JSON.parse` it — three facts about sockets, all
// of which a Lambda adapter would replace with its own. The handler still
// receives a plain object.
//
// THIS FILE IS THE PART THAT GETS DELETED FOR LAMBDA. Everything specific to
// being a long-running process on a port is here and only here: the port, the
// socket, the headers, the startup gate, the log lines. `handler.ts` is the
// function that ships. Since step 24 that is literal: `pnpm deploy` packages
// what `lambda.ts` reaches, this file is not among it, and the deploy prints it
// under "left behind". `pnpm slot` still runs this file, unchanged.
//
// ---------------------------------------------------------------------------
// NO FRAMEWORK — same reasoning as `services/platform`, restated because the
// answer has to survive being asked twice.
// ---------------------------------------------------------------------------
//
// Express would replace about fifteen lines here: a `switch` on method-and-path
// (which already lives in the handler, where it belongs), a JSON writer, and a
// 404. It would add a middleware model, a router, a body parser and a plugin
// ecosystem — and, worse for this service specifically, it would put a
// framework's request object at the seam. §5.2's Lambda shape depends on the
// handler taking a plain object; a framework at the boundary is a framework the
// Lambda adapter has to fake.
//
// ---------------------------------------------------------------------------
// NO CORS, AND THAT IS A DECISION RATHER THAN AN OMISSION.
// ---------------------------------------------------------------------------
//
// §5's diagram is `B → P → S`. The browser talks to the PLATFORM; the platform
// talks to this. Nothing in a browser calls this service, so there is no origin
// to allow — and adding the headers anyway would be permission for an
// architecture nobody has chosen. `services/platform` has CORS because a browser
// genuinely calls it, and the header block there is scoped to an allowlist for
// exactly that reason.
//
// If the client ends up calling this service directly, that is a change to §5's
// diagram and a decision to raise — not a header to add quietly. The question of
// who adds `balance` (see `@rfs/contracts`'s `SlotConfig`) is the same question
// wearing a different hat, and it is raised for the owner in step 11's doc.

import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { DEBUG_ENABLED, DEBUG_ENV, GAME_ID, PORT } from './config.js';
import { gateOrExit } from './gate.js';
// THE LOGGER (logging pass): `boot` for the banner, `http` for every request in
// and out. Faults go through `log.error`, text unchanged, always printed.
import { createLogger, LOG_SUMMARY } from '@rfs/server-log';

const log = createLogger(`slot:${GAME_ID}`);

// ---------------------------------------------------------------------------
// ORDER MATTERS HERE, and the dynamic import is why.
// ---------------------------------------------------------------------------
//
// `math.ts` reads the six JSON files at MODULE SCOPE (§5's "read at load"), and
// `handler.ts` imports it. A static `import { handle } from './handler.js'` at
// the top of this file would therefore run the projection BEFORE the line below
// — ES module initialisation completes every dependency before the importing
// module's body runs — and the gate would be checking maths that had already
// been loaded and would be served.
//
// So the gate runs first, and the handler is pulled in afterwards with a dynamic
// import and top-level `await`. The sequence is the point: VALIDATE, then LOAD,
// then LISTEN.
gateOrExit();

const { handle } = await import('./handler.js');
// STEP 22: `CEILING_SUMMARY` beside it. §9.3's assertion itself RUNS when
// `math.ts` is first evaluated — by the `handler.js` import on the line above,
// which imports it — so a failing one rejects that import and the process exits
// before `listen`: §9.3's "fails the service at startup", immediately after
// `gateOrExit`. The summary is only what the banner prints when it passed.
const { CEILING_SUMMARY, LOADED_SUMMARY } = await import('./math.js');

/**
 * Write a handler response to a socket.
 *
 * Every header this service sends is decided here, because every one of them is
 * about how the answer TRAVELS rather than what it says.
 *
 * `no-store`: this payload changes when the maths changes, and the URL carries
 * no version to bust a cache with. A cached config is a client playing a machine
 * that no longer exists — which is exactly the failure the restart-to-change
 * model is supposed to make visible.
 */
function send(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(text)),
    'Cache-Control': 'no-store',
  });
  response.end(text);
}

/**
 * A readable message for the one failure this service will actually hit.
 *
 * §13 row 11's done-when is "editing a JSON file and RESTARTING changes what the
 * endpoint returns", so RESTARTING IS THIS STEP'S WORKFLOW — and the commonest
 * way to get it wrong is to start a second copy without stopping the first.
 * Node's default for that is an eleven-line stack trace ending in `EADDRINUSE`,
 * which buries the one fact that matters: the old process is still serving the
 * OLD MATHS, so an edit will look like it did nothing.
 *
 * Found by making exactly that mistake while running this step's own test B.
 */
function explainListenFailure(error: NodeJS.ErrnoException): never {
  if (error.code === 'EADDRINUSE') {
    log.error(
      `[slot:${GAME_ID}] port ${String(PORT)} is already in use — another copy of this service ` +
        'is still running.\n' +
        '  THIS MATTERS MORE THAN IT LOOKS: the old process is still answering, and it holds the\n' +
        '  maths it read when IT started. An edit to games/' +
        GAME_ID +
        '/math/*.json will look like it\n' +
        '  did nothing, because you are still talking to the previous load.\n' +
        `  Stop it first:  lsof -ti:${String(PORT)} | xargs kill\n` +
        `  Or run this one elsewhere:  PORT=4101 pnpm slot`,
    );
    process.exit(1);
  }
  throw error;
}

/**
 * The largest request body this service will read. **A WRAPPER CONCERN.**
 *
 * A spin request is about sixty bytes. The cap exists because `request.on
 * ('data')` with no bound is an unbounded allocation controlled by whoever is
 * calling — a stream that never ends is a process that dies of memory rather
 * than of a 413. 64 KB is four orders of magnitude of headroom and still
 * nothing.
 *
 * It is in the WRAPPER and not in `handler.ts` because it is a fact about
 * sockets, and a Lambda adapter has its own limit and would ignore this one.
 */
const MAX_BODY_BYTES = 64 * 1024;

/** Collect a request body, or reject it. Sockets only — no parsing decisions. */
function readBody(request: IncomingMessage): Promise<string | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        // Destroying rather than merely resolving: a client that is still
        // sending must be stopped, not politely read to the end.
        resolve(null);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => { resolve(Buffer.concat(chunks).toString('utf8')); });
    request.on('error', () => { resolve(null); });
  });
}

const server = createServer((request, response) => {
  // `request.url` is a path with an optional query string, never an absolute
  // URL, so splitting on '?' is enough and a URL parse would be theatre. Same
  // line, same reason, as the platform service.
  const path = (request.url ?? '/').split('?')[0];
  const method = request.method ?? 'GET';

  // One `http` line per request, when the answer has gone. No round id: this
  // service is never told one (step 14's boundary). A spin is matched to the
  // platform's `round` line by the seed and stops on this service's `rng` line.
  const started = performance.now();
  response.on('finish', () => {
    log.http(() => `${method} ${path} → ${String(response.statusCode)} · ${String(Math.round(performance.now() - started))} ms`);
  });

  // A GET has no body and reading one would mean awaiting a stream that ends
  // immediately — an `await` per config request for nothing. The config route
  // is the hot one on entry, so the fast path stays synchronous, exactly as it
  // was at step 11.
  if (method !== 'POST') {
    const result = handle({ method, path });
    send(response, result.status, result.body);
    return;
  }

  // THE POST PATH. Read, parse, hand over. **The wrapper parses JSON; it does
  // not validate it** — "is this valid JSON" is a fact about the transport
  // (a truncated body, a wrong Content-Type), while "is this a spin request" is
  // a fact about the maths and belongs to `spin.ts`.
  void readBody(request).then((text) => {
    if (text === null) {
      send(response, 413, {
        error: `request body exceeded ${String(MAX_BODY_BYTES)} bytes, or the connection failed`,
        hint: 'A spin request is about sixty bytes.',
      });
      return;
    }
    let body: unknown;
    try {
      body = text === '' ? undefined : JSON.parse(text);
    } catch (error) {
      send(response, 400, {
        error: 'the request body is not valid JSON',
        hint: `${String(error)}. Sent ${String(Buffer.byteLength(text))} bytes.`,
      });
      return;
    }
    const result = handle({ method, path, body });
    send(response, result.status, result.body);
  });
});

server.on('error', explainListenFailure);

server.listen(PORT, () => {
  log.boot(() => `listening on http://localhost:${String(PORT)}`);
  log.boot(() => LOADED_SUMMARY);
  log.boot(() => CEILING_SUMMARY);
  log.boot(() => `GET /slot/${GAME_ID}/config`);
  log.boot(() => `POST /slot/${GAME_ID}/spin`);
  log.boot(() => LOG_SUMMARY);
  // THE BANNER SHOUTS WHEN THE GATE IS OPEN. The failure §8.7's gate guards
  // against is not "somebody turns it on" — that is the point of it — but
  // "somebody leaves it on", and a process nobody can tell the state of by
  // looking at its first three lines is exactly how that happens.
  if (DEBUG_ENABLED) {
    log.warn(
      `[slot:${GAME_ID}] *** DEBUG GATE OPEN (${DEBUG_ENV}) — forcedOffsets IS ACCEPTED ***\n` +
        '  A caller can choose this machine\u2019s reel stops, and five offsets are the entire\n' +
        '  spin (\u00a78.2). That is a caller who can choose their own payout. Development only.',
    );
  } else {
    log.boot(() => `debug gate SHUT — forcedOffsets is refused (open it with ${DEBUG_ENV})`);
  }
  log.boot(() => `maths read ONCE at load — edit games/${GAME_ID}/math/*.json then RESTART`);
});
