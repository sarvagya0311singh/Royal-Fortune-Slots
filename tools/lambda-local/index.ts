// ---------------------------------------------------------------------------
// tools/lambda-local — `pnpm slot:lambda`: run a PACKAGED slot service locally.
//
// TODAY. Reads `.lambda/<id>/LAMBDA.json` (written by `pnpm deploy`), imports
// the handler it names FROM THE PACKAGE — not from the repo's `src/` or
// `dist/` — and serves it on :4100 by turning each HTTP request into a Function
// URL event and each result back into an HTTP response. The platform proxies to
// it exactly as it proxies to `pnpm slot`, so the browser plays through the
// packaged artefact. LATER: nothing; in AWS the real runtime does this job and
// this file is never deployed.
//
// WHY IT EXISTS: row 24's "packaged as a Lambda handler WHILE STILL RUNNING
// LOCALLY". `pnpm slot` runs the service as a process; this runs the PACKAGE
// as a function. If the two ever behave differently, the package is wrong, and
// this is the only way to find that out without an AWS account.
//
// WHY IN `tools/` AND NOT IN THE PACKAGE: it stands in for AWS's runtime, which
// is not part of the function. Shipping it would ship a second HTTP wrapper —
// the very file (`index.ts`) the package was built to leave behind.
//
// IT MIMICS THE ONE BEHAVIOUR THAT MATTERS MOST: A FAILED INIT. A Lambda whose
// module load throws does not "refuse to start"; it has no start. It refuses
// EVERY invocation, with a 502 from the Function URL and the error in the logs.
// So that is what this does: the init error is printed once, and every request
// is answered 502 for as long as it runs. That is debt 10's difference from
// `pnpm slot`, made visible.
// ---------------------------------------------------------------------------

import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const arg = process.argv[2];
if (arg === undefined) {
  console.error('usage: pnpm slot:lambda   (or: node tools/lambda-local/index.ts .lambda/<id>)');
  process.exit(2);
}
const PACKAGE = resolve(REPO, arg);
const MANIFEST = join(PACKAGE, 'LAMBDA.json');
if (!existsSync(MANIFEST)) {
  console.error(
    `[lambda-local] ${relative(REPO, MANIFEST)} does not exist — there is no package to run.\n` +
      '  Build it first:  pnpm deploy games/<id>\n' +
      '  (If `pnpm deploy` refused, that refusal is why: a refused deploy leaves nothing behind.)',
  );
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')) as { handler: string; gameId: string };

// "synth-run/service/dist/lambda.handler" → the file, and the export's name.
const dot = manifest.handler.lastIndexOf('.');
const FILE = join(PACKAGE, `${manifest.handler.slice(0, dot)}.js`);
const EXPORT = manifest.handler.slice(dot + 1);
const PORT = Number(process.env.PORT ?? 4100);
const tag = `[lambda-local:${manifest.gameId}]`;

type Handler = (event: unknown) => Promise<{ statusCode: number; headers?: Record<string, string>; body?: string }>;

// THE INIT — Lambda's "startup". Awaited once; a rejection is kept, not retried.
let fn: Handler | null = null;
let initError: unknown = null;
try {
  const mod = (await import(pathToFileURL(FILE).href)) as Record<string, unknown>;
  if (typeof mod[EXPORT] !== 'function') throw new Error(`${FILE} has no exported function '${EXPORT}'`);
  fn = mod[EXPORT] as Handler;
} catch (error) {
  initError = error;
}

/** The Function URL's own answer when the function cannot run. */
function runtimeFailure(response: import('node:http').ServerResponse): void {
  const text = JSON.stringify({ Message: 'Internal Server Error' });
  response.writeHead(502, { 'Content-Type': 'application/json', 'Content-Length': String(Buffer.byteLength(text)) });
  response.end(text);
}

const server = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on('data', (c: Buffer) => chunks.push(c));
  request.on('end', () => {
    void (async () => {
      const method = request.method ?? 'GET';
      const [rawPath, rawQueryString = ''] = (request.url ?? '/').split('?');
      if (fn === null) {
        console.error(`${tag} ${method} ${rawPath} → 502 (the function failed to initialise)`);
        runtimeFailure(response);
        return;
      }
      const text = Buffer.concat(chunks).toString('utf8');
      // A Function URL event, payload format 2.0 — the fields `lambda.ts` reads,
      // plus the ones a real one always carries, so the shape is honest.
      const event = {
        version: '2.0',
        routeKey: '$default',
        rawPath,
        rawQueryString,
        headers: request.headers,
        requestContext: { http: { method, path: rawPath, protocol: 'HTTP/1.1', sourceIp: '127.0.0.1' } },
        body: text === '' ? undefined : text,
        isBase64Encoded: false,
      };
      try {
        const result = await fn(event);
        const body = result.body ?? '';
        response.writeHead(result.statusCode, {
          ...result.headers,
          'Content-Length': String(Buffer.byteLength(body)),
        });
        response.end(body);
      } catch (error) {
        console.error(`${tag} ${method} ${rawPath} → the handler threw:`, error);
        runtimeFailure(response);
      }
    })();
  });
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `${tag} port ${String(PORT)} is in use — is \`pnpm slot\` still running? Only one slot service can ` +
        `answer the platform at a time. Stop it: lsof -ti:${String(PORT)} | xargs kill`,
    );
    process.exit(1);
  }
  throw error;
});

server.listen(PORT, () => {
  console.log(`${tag} serving the PACKAGE ${relative(REPO, FILE)} → ${EXPORT}, on http://localhost:${String(PORT)}`);
  console.log(`${tag} a stand-in for AWS's runtime (HTTP → Function URL event); not part of the package`);
  if (initError !== null) {
    console.error(`${tag} INIT FAILED — every invocation will be answered 502, as a Function URL would:\n`);
    console.error(initError);
  } else {
    console.log(`${tag} init ok — the module loaded, so §9.3's ceiling and the maths projection passed`);
    console.log(
      `${tag} debug gate ${process.env.SLOT_DEBUG === '1' ? 'OPEN (SLOT_DEBUG=1 on this "function")' : 'shut'}`,
    );
  }
});
