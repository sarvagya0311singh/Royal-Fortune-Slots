// games/dragon-run/service/src/lambda.ts — THE LAMBDA ADAPTER (step 24).
//
// Today: `handler(event)` turns an AWS Lambda **Function URL** event (the
// same "payload format 2.0" an API Gateway HTTP API sends) into the plain
// `ServiceRequest` `handler.ts` takes, and the `ServiceResponse` back into the
// `{statusCode, headers, body}` Lambda returns. `pnpm deploy` packages this
// file and what it imports; `pnpm slot:lambda` runs that package locally. Later:
// the file AWS runs when phase 2 deploys the slot per-game (§5.3). Nothing in it
// changes for that — a real Function URL sends this exact shape.
//
// WHY ITS OWN FILE, beside `index.ts` rather than instead of it. `index.ts` is
// "how a request travels when this is a process on a port"; this is "how a
// request travels when this is a function AWS calls". Both are WRAPPERS around
// the same `handle()`, which is the seam step 11 drew for exactly this moment:
// neither wrapper decides anything about the maths, and `handle()` did not
// change by one line to gain a second caller.
//
// WHY THE FUNCTION URL SHAPE, NOT A CUSTOM EVENT (the owner's ruling). The
// platform already proxies to this service over HTTP (`SLOT_SERVICES` names an
// origin). A Function URL is an HTTPS origin, so the platform's proxy works
// against a deployed Lambda by changing that one setting — no AWS SDK in the
// platform, no second transport. A custom `{method, path, body}` event would
// have made the adapter five lines and the platform's half a rewrite.
//
// ---------------------------------------------------------------------------
// MODULE LOAD IS THIS FUNCTION'S STARTUP — and it is where §9.3 fires.
// ---------------------------------------------------------------------------
//
// The import of `handler.js` below is STATIC, so `math.ts` runs while Lambda
// INITIALISES the module — before the first event — exactly as it runs before
// `listen` in `index.ts`. A ceiling breach (or a missing file, or a second
// wild) throws there, the init fails, and every invocation is refused. That is
// §9.3's "fails the service at startup" in the only form a Lambda has.
//
// What does NOT come along: `gate.ts`. It spawns the repo's validator, which is
// not in the package — "a Lambda has no start" (debt 10). Its job moves to
// BUILD time: `pnpm deploy` runs the same validator before it packages anything
// and again on the copy it packaged. See `tools/slot-deploy/index.ts`.

import { handle } from './handler.js';
// THE LOGGER (logging pass): one `http` line per invocation, as `index.ts` writes
// one per request. In AWS these lines would reach the function's log stream.
import { createLogger } from '@rfs/server-log';
import { GAME_ID } from './config.js';

const log = createLogger(`slot:${GAME_ID}`);

/**
 * The fields of a Function URL event this adapter reads. Declared here rather
 * than taken from `@types/aws-lambda`: that package would be a dependency for
 * five optional fields, and declaring them says exactly which ones matter.
 * Everything AWS sends besides these (headers, cookies, the request context's
 * other forty fields) is ignored, as `index.ts` ignores the same things.
 */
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

/**
 * Every header this adapter sends. The same two `index.ts` sends, for the same
 * reasons — minus `Content-Length`, which Lambda computes itself.
 */
const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
} as const;

function reply(statusCode: number, body: unknown): FunctionUrlResult {
  return { statusCode, headers: HEADERS, body: JSON.stringify(body) };
}

/**
 * The handler AWS calls. `async` because Lambda's Node runtime awaits it;
 * nothing inside waits on anything.
 *
 * The body rules are `index.ts`'s, restated: a GET's body is not read, an empty
 * body is `undefined`, and text that is not JSON is a 400 here — "is this valid
 * JSON" is a fact about the transport, "is this a spin request" is `spin.ts`'s.
 * There is no size cap: a Function URL refuses a request over 6 MB before this
 * code runs, which is the transport's own limit doing the wrapper's job.
 */
export async function handler(event: FunctionUrlEvent): Promise<FunctionUrlResult> {
  const method = event.requestContext?.http?.method ?? 'GET';
  const path = event.rawPath ?? '/';
  const started = performance.now();
  const answered = (result: FunctionUrlResult): FunctionUrlResult => {
    log.http(() => `${method} ${path} → ${String(result.statusCode)} · ${String(Math.round(performance.now() - started))} ms (Lambda)`);
    return result;
  };

  if (method !== 'POST') {
    const result = handle({ method, path });
    return answered(reply(result.status, result.body));
  }

  const raw = event.body ?? '';
  const text = event.isBase64Encoded === true ? Buffer.from(raw, 'base64').toString('utf8') : raw;
  let body: unknown;
  try {
    body = text === '' ? undefined : JSON.parse(text);
  } catch (error) {
    return answered(reply(400, {
      error: 'the request body is not valid JSON',
      hint: `${String(error)}. Sent ${String(Buffer.byteLength(text))} bytes.`,
    }));
  }
  const result = handle({ method, path, body });
  return answered(reply(result.status, result.body));
}
