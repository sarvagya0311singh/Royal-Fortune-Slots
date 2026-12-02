// client/src/core/http.ts — Tier 1, kernel. Talking to the platform service.
//
// Today: the base URL, and one `requestJson` that fails in sentences. Later:
// step 25 replaces the transport with a socket — at which point this file is
// what gets a sibling, not what gets rewritten, because nothing above it knows
// it is HTTP.
//
// STEP 15 ADDED ONE OPTIONAL PARAMETER: `body`. `POST /slot/:id/spin` is the
// first request in the client that carries one. It is `unknown` and is
// `JSON.stringify`d here, with `Content-Type: application/json` set only when
// there is something to send — a GET that announced a content type would be
// describing a body it does not have, and it would turn two currently-simple
// requests into preflighted ones for nothing. (The spin POST preflights either
// way, because `X-Session-Id` is not safelisted; that cost was measured at step
// 12 and is paid once per entry, not once per spin, because the browser caches
// the preflight.)
//
// STEP 12 ADDED ONE OPTIONAL PARAMETER: `headers`. `GET /slot/:id/config` is
// the first request in the client that has to say WHO is asking — it returns a
// balance, which belongs to one player — and the session id travels in
// `X-Session-Id`. Two things follow, and both are deliberate:
//
//   • THE PARAMETER IS OPTIONAL AND THIS FILE ADDS NOTHING BY DEFAULT. It does
//     not reach into `core/session.ts` and attach the session id to every
//     request, which was the obvious-looking alternative. A transport that
//     silently authenticates makes it impossible to tell, by reading a caller,
//     whether a route is per-player or public — and `/games` genuinely is
//     public. The caller that needs identity says so.
//   • THE HEADER IS NOT SAFELISTED, so the browser PREFLIGHTS it: an `OPTIONS`
//     goes first and the GET is not sent at all unless the platform's
//     `Access-Control-Allow-Headers` names it. That is a real cost — one extra
//     round trip per game entry — and it is measured in step 12's doc rather
//     than assumed. The alternative, a query parameter, needs no preflight and
//     writes the session id into every access log forever.
//
// It names NO ROUTE. Callers name routes; this file only knows how to ask.
// That is what lets `core/session.ts` (site-wide) and `lobby/catalog.ts`
// (lobby-only) live in different places without duplicating the base URL or
// the error handling — which was the alternative, and the reason this file
// exists at all rather than the two callers each doing their own fetch.
//
// It is kernel because the session is a whole-site concern: the lobby opens it
// and the game screen (step 06+) uses the same one. Same argument that puts
// `SpinSource` in core/ rather than inside a game.

// THE `net` CHANNEL (logging pass): every request and its answer, summarised
// from what was SENT and what ARRIVED (`netSummary.ts`). This function is the
// client's one network seam, so one set of lines here covers every route.
import { log } from './log';
import { describeNoReply, describeReply, describeRequest, forConsole } from './netSummary';
import { isAccountDeleted, reportAccountDeleted } from './net/accountDeleted';

/**
 * Where the platform service lives.
 *
 * A literal, and the only one in the client — the same posture as
 * `core/assets.ts`'s single MANIFEST_URL. In development the client is served
 * from :5173 and the service from :4000; they are different origins, and the
 * service sends the CORS headers that make that legal (see the service's
 * `applyCors`, and the step doc for why it is solved there rather than with a
 * Vite proxy).
 *
 * `VITE_PLATFORM_URL` overrides it, because production will not be localhost
 * and a rebuild is the wrong way to change a hostname.
 */
const PLATFORM_URL: string = import.meta.env.VITE_PLATFORM_URL ?? 'http://localhost:4000';

/**
 * Fetch JSON from the platform service, or throw something worth reading.
 *
 * The error messages are the point. Step 02 learned this the hard way with the
 * asset manifest: a request that fails in an unhelpful way costs more time than
 * the feature took to write. Three distinct failures, three distinct sentences:
 *
 *   - the service is not running (fetch rejects — no response at all)
 *   - the service answered, but not with success (a status)
 *   - the service answered with something that is not JSON
 *
 * The first is overwhelmingly the common one during development and it is the
 * one a bare `TypeError: Failed to fetch` explains worst, so it names the URL
 * and says what to start.
 */
export async function requestJson<T>(
  path: string,
  method: 'GET' | 'POST' = 'GET',
  headers?: Readonly<Record<string, string>>,
  body?: unknown,
  /**
   * STEP 23: an optional way for the caller to ABANDON the request. The spin's
   * watchdog aborts it at 8 s so the browser cannot re-send it later (debt 46)
   * and no socket is left open. Absent, nothing changes.
   */
  signal?: AbortSignal,
): Promise<T> {
  const url = `${PLATFORM_URL}${path}`;
  const started = performance.now();
  if (import.meta.env.DEV) log.net(() => describeRequest(method, path, body));

  // THE CONTENT TYPE IS SET ONLY WHEN THERE IS A BODY, and the two are built
  // together so they cannot disagree. A request that declares JSON and sends
  // nothing is a request the platform's body reader waits on.
  const init: RequestInit =
    body === undefined
      ? { method, headers, signal }
      : {
          method,
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal,
        };

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (cause) {
    if (import.meta.env.DEV) log.net(() => describeNoReply(method, path, body, Math.round(performance.now() - started), signal?.aborted === true));
    // An ABANDONED request (step 23) is not "could not reach": say so, so a
    // console reader does not go looking for a dead platform.
    if (signal?.aborted === true) {
      throw new Error(`platform: ${method} ${url} was abandoned by the caller.`, { cause });
    }
    throw new Error(
      `platform: could not reach ${url}. Is the platform service running?\n` +
        '  pnpm --filter @rfs/platform start\n' +
        'A CORS rejection also lands here and looks identical — if the service ' +
        'IS running, check that its ALLOWED_ORIGINS covers this page’s origin, ' +
        'and that every header this request sends is in its ' +
        'Access-Control-Allow-Headers (a FAILED PREFLIGHT rejects the request ' +
        'before the service ever sees it, and reports exactly this way).',
      { cause },
    );
  }

  if (!response.ok) {
    // The service sends a JSON body with an `error` field even on 404 and 500,
    // so surface it rather than reporting a bare number.
    const detail = await response.text();
    if (import.meta.env.DEV) log.net(
      () => describeReply(method, path, body, response.status, Math.round(performance.now() - started), parsedOrText(detail)),
      () => forConsole(parsedOrText(detail)),
    );
    // STEP 49 (debt 133): an HTTP tab learns that its account was deleted from
    // the next refusal. Reported to the kernel's one listener point; the request
    // still rejects as before, so its caller's own handling is unchanged.
    if (isAccountDeleted(response.status, parsedOrText(detail))) reportAccountDeleted(`HTTP ${method} ${path.split('?')[0]} → 401 account_deleted`);
    throw new Error(
      `platform: ${method} ${url} returned HTTP ${String(response.status)}.\n  ${detail}`,
    );
  }

  const text = await response.text();
  let parsed: T;
  try {
    parsed = JSON.parse(text) as T;
  } catch {
    if (import.meta.env.DEV) log.net(() => `← ${String(response.status)} ${method} ${path.split('?')[0]}  a body that is NOT JSON: ${text.slice(0, 80)}`);
    throw new Error(
      `platform: ${method} ${url} returned a body that is not JSON:\n  ${text.slice(0, 200)}`,
    );
  }
  // OUTSIDE the try, so nothing the logger does can be mistaken for a bad body.
  if (import.meta.env.DEV) log.net(
    () => describeReply(method, path, body, response.status, Math.round(performance.now() - started), parsed),
    () => forConsole(parsed),
  );
  return parsed;
}

/**
 * Reject a payload whose schema version this client does not know.
 *
 * ARCHITECTURE §12.2: `schemaVersion` rides on every payload from the very
 * first one. This is the function that makes it worth carrying — a field
 * nothing checks is a field that has never done anything.
 *
 * It throws rather than warning, and only in this direction: an OLDER payload
 * than expected means the client is ahead of the server, which in development
 * means one of them was not restarted. Saying so immediately is cheaper than
 * debugging a missing field.
 */
export function assertSchemaVersion(what: string, got: number, expected: number): void {
  if (got !== expected) {
    throw new Error(
      `platform: ${what} arrived with schemaVersion ${String(got)}, ` +
        `but this client understands ${String(expected)}. ` +
        'The client and the platform service are out of step — rebuild and restart both.',
    );
  }
}

/** For the log only: an error body as the object it is, or the text it was. */
function parsedOrText(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
