// games/viking-raid/service/src/index.ts — THE HTTP WRAPPER: this service as a
// process on a port.
//
// Today: `pnpm slot:viking` runs it on :4110, for local and Compose runs. Later:
// unchanged; a Lambda uses `lambda.ts` instead. Everything about sockets, headers
// and starting is here and only here.
//
// No CORS headers: the browser talks to the platform, never to this (§5).

import { createServer } from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { createLogger, LOG_SUMMARY } from '@rfs/server-log';

import { DEBUG_ENABLED, DEBUG_ENV, GAME_ID, PORT } from './config.js';
import { gateOrExit } from './gate.js';

const log = createLogger(`slot:${GAME_ID}`);

// VALIDATE, then LOAD, then LISTEN. `math.ts` reads the files when it is first
// imported, so the imports below are dynamic: a static one would load the maths
// before the gate had run.
gateOrExit();
const { handle } = await import('./handler.js');
const { CEILING_SUMMARY, LOADED_SUMMARY } = await import('./math.js');

/** `no-store`: the answer changes when the maths does, and the URL carries no version. */
function send(response: ServerResponse, status: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': String(Buffer.byteLength(text)),
    'Cache-Control': 'no-store',
  });
  response.end(text);
}

/** A spin request is a few hundred bytes with its state. A stream with no bound is memory a caller controls. */
const MAX_BODY_BYTES = 64 * 1024;

/** The body as text, or `null` when it is too large or the connection failed. */
function readBody(request: IncomingMessage): Promise<string | null> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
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
  const path = (request.url ?? '/').split('?')[0];
  const method = request.method ?? 'GET';
  const started = performance.now();
  response.on('finish', () => {
    log.http(() => `${method} ${path} → ${String(response.statusCode)} · ${String(Math.round(performance.now() - started))} ms`);
  });

  if (method !== 'POST') {
    const result = handle({ method, path });
    send(response, result.status, result.body);
    return;
  }
  // "Is this JSON" is about the transport and is answered here; "is this a spin
  // request" is `spin.ts`'s.
  void readBody(request).then((text) => {
    if (text === null) {
      send(response, 413, { error: `request body exceeded ${String(MAX_BODY_BYTES)} bytes, or the connection failed` });
      return;
    }
    let body: unknown;
    try {
      body = text === '' ? undefined : JSON.parse(text);
    } catch (error) {
      send(response, 400, { error: 'the request body is not valid JSON', hint: String(error) });
      return;
    }
    const result = handle({ method, path, body });
    send(response, result.status, result.body);
  });
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code !== 'EADDRINUSE') throw error;
  log.error(
    `[slot:${GAME_ID}] port ${String(PORT)} is already in use: another copy of this service is probably still running,\n` +
      '  and it answers with the maths IT loaded, so an edit would look like it did nothing.\n' +
      '  Stop it first (Ctrl+C in its terminal), or set PORT to run this one elsewhere.',
  );
  process.exit(1);
});

server.listen(PORT, () => {
  log.boot(() => `listening on http://localhost:${String(PORT)}`);
  log.boot(() => LOADED_SUMMARY);
  log.boot(() => CEILING_SUMMARY);
  log.boot(() => `GET /slot/${GAME_ID}/config · POST /slot/${GAME_ID}/spin`);
  log.boot(() => LOG_SUMMARY);
  // SHOUTED, because the danger is not opening the gate but leaving it open.
  if (DEBUG_ENABLED) {
    log.warn(
      `[slot:${GAME_ID}] *** DEBUG GATE OPEN (${DEBUG_ENV}) — forcedOffsets IS ACCEPTED ***\n` +
        '  A caller can choose the reel stops, and so their own payout and free games. Development only.',
    );
  } else {
    log.boot(() => `debug gate SHUT — forcedOffsets is refused (open it with ${DEBUG_ENV})`);
  }
  log.boot(() => `maths read ONCE at load — edit games/${GAME_ID}/math/*.json then RESTART`);
});
