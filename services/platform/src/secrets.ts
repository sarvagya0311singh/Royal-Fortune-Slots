// services/platform/src/secrets.ts — KEEP THE TWO BEARER CREDENTIALS OUT OF EVERY
// LINE THE PLATFORM WRITES. Step 49 (debt 129).
//
// Today: the player key (the player UUID, the secret since step 46) and the
// session id are both bearer credentials — whoever holds one spends that wallet.
// Neither may appear WHOLE in a log line, an error message, a response or a
// socket frame, with two exceptions that are the point of having them: the
// session-open answer (it hands the browser its key and its session) and the
// requests the browser sends back. This file has the three tools every other
// file uses: `shortKey` (the house's 8-character prefix, as every log line has
// always used), `playerLabel` (the public player NUMBER, step 46, when there is a
// player to read it from), and `scrub` / `describeError` for text the platform
// did not write itself — a database error's DETAIL can quote a whole row.
// Later: unchanged; a new credential (a sign-in token) is one more pattern here.
//
// WHY ITS OWN FILE: the rule is one rule for every decider and both transports,
// and the "catch-all" error lines live in three files (`answers.ts`,
// `socket.ts`, `slot/spinProxy.ts`). A helper per file would be three readings.
import type { Storage } from './storage/index.js';

/** A key or a session id, cut to the house's 8 characters (and marked cut). Short input is shown as is. */
export function shortKey(id: string): string {
  return id.length > 8 ? `${id.slice(0, 8)}…` : id;
}

/** Anything shaped like a UUID — the form both credentials take. */
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** Text with every UUID in it cut to its 8-character prefix. */
export function scrub(text: string): string {
  return text.replace(UUID, (whole) => shortKey(whole));
}

/**
 * An error as text that is safe to log: its stack (or message) and, for a
 * database error, its `detail` and `constraint` — every UUID cut by `scrub`.
 * Used where an error object USED to be handed to the logger whole: Node prints
 * every own property of one, and `pg` puts the failing row in `detail`.
 */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return scrub(String(error));
  const extra = error as Error & { detail?: unknown; constraint?: unknown };
  const parts = [error.stack ?? `${error.name}: ${error.message}`];
  if (typeof extra.detail === 'string') parts.push(`DETAIL: ${extra.detail}`);
  if (typeof extra.constraint === 'string') parts.push(`constraint: ${extra.constraint}`);
  return scrub(parts.join('\n'));
}

/**
 * "player 1024" — the public number — for a log line that has only the key. One
 * read, on paths that are already errors; falls back to the 8-character prefix
 * when no active player has that key (a retired one, or a broken invariant).
 */
export async function playerLabel(storage: Storage, playerId: string): Promise<string> {
  const player = await storage.players.find(playerId).catch(() => undefined);
  return player === undefined ? `player ${shortKey(playerId)}` : `player ${String(player.number)}`;
}
