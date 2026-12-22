// games/viking-raid/service/src/lambda.ts — THE LAMBDA ADAPTER: this service as a
// function AWS calls.
//
// Today: compiled and tested, and NOTHING packages or deploys it (Viking Raid is
// local only until its art ships). Later: the entry of `rfs-viking-raid` (§19.8).
//
// WHY THE FUNCTION URL SHAPE: a Function URL is an ordinary HTTPS origin, so the
// platform calls a deployed game the way it calls a local one, by address alone.
//
// The import of `handler.js` is STATIC, so the maths is read and checked while
// Lambda initialises. That is this service's startup there: a broken maths file
// fails the init and no spin is ever answered.

import { createLogger } from '@rfs/server-log';

import { GAME_ID } from './config.js';
import { handle } from './handler.js';

const log = createLogger(`slot:${GAME_ID}`);

/** The fields of a Function URL event this adapter reads. Declared here: a types package for four fields is a dependency for nothing. */
export interface FunctionUrlEvent {
  readonly rawPath?: string;
  readonly requestContext?: { readonly http?: { readonly method?: string } };
  readonly body?: string;
  readonly isBase64Encoded?: boolean;
}

/** What Lambda turns back into an HTTP response. */
export interface FunctionUrlResult {
  readonly statusCode: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** `index.ts`'s headers, minus Content-Length, which Lambda computes. */
const HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } as const;

/** The handler AWS calls. `async` because its runtime awaits it; nothing inside waits. Same body rules as `index.ts`. */
export async function handler(event: FunctionUrlEvent): Promise<FunctionUrlResult> {
  const method = event.requestContext?.http?.method ?? 'GET';
  const path = event.rawPath ?? '/';
  const started = performance.now();
  const reply = (statusCode: number, body: unknown): FunctionUrlResult => {
    log.http(() => `${method} ${path} → ${String(statusCode)} · ${String(Math.round(performance.now() - started))} ms (Lambda)`);
    return { statusCode, headers: HEADERS, body: JSON.stringify(body) };
  };

  let body: unknown;
  if (method === 'POST') {
    const raw = event.body ?? '';
    const text = event.isBase64Encoded === true ? Buffer.from(raw, 'base64').toString('utf8') : raw;
    try {
      body = text === '' ? undefined : JSON.parse(text);
    } catch (error) {
      return reply(400, { error: 'the request body is not valid JSON', hint: String(error) });
    }
  }
  const result = handle({ method, path, body });
  return reply(result.status, result.body);
}
