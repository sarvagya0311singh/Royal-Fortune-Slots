// services/platform/src/slot/upstreamFailure.ts — WHAT A PLAYER IS TOLD WHEN A
// SLOT SERVICE FAILS, written once for both callers. Step 42 (debt 111).
//
// Today: the error and hint bodies `configProxy.ts` and `spinProxy.ts` return
// when the call to a game's slot service fails — it could not be reached, it
// gave no answer in time, it refused (HTTP 4xx/5xx), or it answered something
// the platform will not use. Later: unchanged; a second game uses the same words.
//
// THE RULE (the owner's, step 42): the player sees WHAT HAPPENED and WHAT TO DO;
// the operator's log keeps THE DETAIL. A body may say that the slot service
// refused or could not be reached, give the HTTP CLASS (4xx / 5xx), and say
// whether anything was debited. It never carries the slot service's address
// (in production a Lambda Function URL), a host or port, the upstream's own
// body (in production AWS's message, e.g. "Credential should be scoped to a
// valid region."), or a stack. Until step 42 every one of these failures put
// `Asked <url>` and the upstream body into the hint — step 40 saw the Function
// URL reach the browser in D8.
//
// WHY ITS OWN FILE, beside the two callers rather than inside either: both
// proxies fail in the same four ways and must say the same thing; two copies of
// the wording would drift, and the leak would come back in whichever was
// edited last. It imports nothing — it only builds strings.

/** The shape every refusal already has (`SocketError` in @rfs/contracts). */
export interface PlayerFacingError {
  readonly error: string;
  readonly hint: string;
}

/** Which call failed: the game's rules on entry, or a spin. Decides the advice. */
export type SlotCall = 'config' | 'spin';

/** "4xx" / "5xx" — the class, never the upstream's own words. */
export function httpClass(status: number): string {
  return `${String(Math.floor(status / 100))}xx`;
}

/** What the player can do, and what it cost them (nothing, in every case here). */
function advice(call: SlotCall): string {
  return call === 'spin'
    ? 'Nothing was debited: the round was released, so you can spin again.'
    : 'Nothing was charged. Try opening the game again in a moment.';
}

/** The connection to the slot service failed (refused, reset, DNS). */
export function slotUnreachable(gameId: string, call: SlotCall): PlayerFacingError {
  return {
    error: `the slot service for '${gameId}' could not be reached`,
    hint: `The game's server is unreachable right now. ${advice(call)}`,
  };
}

/** No answer inside UPSTREAM_TIMEOUT_MS. */
export function slotTimedOut(gameId: string, call: SlotCall, ms: number): PlayerFacingError {
  return {
    error: `the slot service for '${gameId}' did not answer within ${ms.toLocaleString('en-US')} ms`,
    hint: `The game's server is too slow to answer right now. ${advice(call)}`,
  };
}

/** It answered with an HTTP error status. */
export function slotRefused(gameId: string, call: SlotCall, status: number): PlayerFacingError {
  return {
    error: `the slot service for '${gameId}' refused the request (HTTP ${httpClass(status)})`,
    hint: `The game's server turned this request down. ${advice(call)}`,
  };
}

/** It answered 200 with something the platform will not use (not JSON, wrong game, bad numbers). */
export function slotAnsweredWrongly(gameId: string, call: SlotCall): PlayerFacingError {
  return {
    error: `the slot service for '${gameId}' gave an answer the platform cannot use`,
    hint: `The game's server answered, but not with a valid ${call === 'spin' ? 'spin' : 'game'}. ${advice(call)}`,
  };
}
