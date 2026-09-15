// games/dragon-run/service/src/index.ts — THE THIN HTTP WRAPPER.
//
// §5.2: "In development it runs as its own process behind a thin HTTP wrapper,
// so the boundary is real and you can `curl` it directly."
//
// THIS FILE IS THE PART THAT GETS DELETED FOR LAMBDA. Everything specific to
// being a long-running process on a port is here and only here: the port, the
// socket, the headers, the startup gate, the log lines. `handler.ts` is the
// function that ships.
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
import type { ServerResponse } from 'node:http';

import { GAME_ID, PORT } from './config.js';
import { gateOrExit } from './gate.js';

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
const { LOADED_SUMMARY } = await import('./math.js');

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
    console.error(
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

const server = createServer((request, response) => {
  // `request.url` is a path with an optional query string, never an absolute
  // URL, so splitting on '?' is enough and a URL parse would be theatre. Same
  // line, same reason, as the platform service.
  const path = (request.url ?? '/').split('?')[0];

  // THE WHOLE OF THE WRAPPER'S JOB, in two lines: map the socket onto the
  // handler's plain-object request, and map its plain-object response back.
  const result = handle({ method: request.method ?? 'GET', path });
  send(response, result.status, result.body);
});

server.on('error', explainListenFailure);

server.listen(PORT, () => {
  console.log(`[slot:${GAME_ID}] listening on http://localhost:${String(PORT)}`);
  console.log(`[slot:${GAME_ID}] ${LOADED_SUMMARY}`);
  console.log(`[slot:${GAME_ID}] GET /slot/${GAME_ID}/config`);
  console.log(
    `[slot:${GAME_ID}] maths read ONCE at load — edit games/${GAME_ID}/math/*.json then RESTART`,
  );
});
