// client/src/core/serverText.ts — Tier 1, kernel. A value FROM THE SERVER, made
// safe to put in a live text field. Step 50.
//
// Today: a field written from a server answer shows "—" when the value is missing
// or not the kind it should be, and the console says ONCE per field: "the platform
// is older than this client". It happened: the profile's USER ID showed the word
// "undefined" against a platform from before step 46, which sends no
// `playerNumber`. Used by the profile (the name, the number) and the lobby (a
// game's name). Balances and wins do not need it: `formatCoins` and the top bar's
// model already refuse a non-integer loudly rather than print it.
// Later: every new field written from server data goes through one of these.
//
// THE RUNBOOK RULE IT BACKS (ARCHITECTURE's deployment section): when a release
// changes the contract, deploy the PLATFORM before the client — then the client
// never meets an older platform; this is for when that order was not kept.
//
// WHY ITS OWN FILE, in the kernel: the profile (ui/) and the lobby (lobby/) both
// need it, and it holds no DOM — it turns a value into a string and logs.
import { log } from './log';

/** What a field shows when the server did not send its value. */
export const MISSING = '—';

const warned = new Set<string>();

function missing(what: string, value: unknown): string {
  if (!warned.has(what)) {
    warned.add(what);
    log.warn(`[server] ${what} is missing or invalid (${value === undefined ? 'not sent' : JSON.stringify(value)}) — the platform is older than this client. Showing "${MISSING}". Deploy the platform before the client when a release changes the contract.`);
  }
  return MISSING;
}

/** A non-empty string, or "—" (warned once per `what`). */
export function textOrDash(value: unknown, what: string): string {
  return typeof value === 'string' && value !== '' ? value : missing(what, value);
}

/** A whole number ≥ 1, as plain digits, or "—" (warned once per `what`). */
export function countOrDash(value: unknown, what: string): string {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 ? String(value) : missing(what, value);
}

/** Which fields have warned on this page — the tests read it. */
export function serverTextWarnings(): readonly string[] {
  return [...warned];
}
