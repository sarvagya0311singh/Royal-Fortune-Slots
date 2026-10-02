// client/src/core/session.ts — Tier 1, kernel. The player's session.
//
// Today: one call, `openSession()`, made once when the site loads. Later: the
// session id travels on every spin request (step 14), survives a reconnect
// (step 27), and carries a real profile (step 29).
//
// IT IS KERNEL, AND THAT IS THE WHOLE REASON IT IS NOT IN lobby/. There is one
// session for the whole site: the lobby opens it, and the game screen at step
// 06 uses the SAME one — it does not open its own, because two sessions would
// be two wallets and the player would watch their balance change by walking
// between screens. A session client living under lobby/ would make that
// mistake the natural thing to do.
//
// Contrast `lobby/catalog.ts`, which is lobby-only by the same test: the game
// screen never asks what games exist.
import type { SessionOpenResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { assertSchemaVersion, requestJson } from './http';
import { log } from './log';

/**
 * How many times `openSession` has been called on this page load.
 *
 * ONE, for the life of the page. It is counted rather than trusted because
 * step 05 is what makes a second call easy to write by accident: the router
 * mounts and tears down screens, and the obvious-looking place to open a
 * session is inside a screen's `mount`. Doing that would open a fresh wallet
 * every time the player walked back to the lobby, and the symptom — a balance
 * that resets when you change screens — points at the top bar rather than at
 * the cause. A counter turns an invariant into something the owner can read.
 */
let opens = 0;

/** The count above, for the acceptance test and the debug handle. */
export function sessionOpenCount(): number {
  return opens;
}

/**
 * Open a session and get the wallet's balance. CALL IT ONCE PER PAGE LOAD.
 *
 * POST, not GET, because it CREATES something — a session and a wallet. A GET
 * that has side effects is the kind of thing a browser prefetcher or a retry
 * turns into two wallets.
 *
 * A second call is NOT blocked, and that is deliberate. Step 27 resumes a
 * session after a reconnect, and a hard guard written today would be the first
 * thing that step had to remove. It is made LOUD instead: the console names the
 * rule and the count, so the mistake is found by reading the console rather
 * than by noticing a balance that will not stay still.
 */
export async function openSession(): Promise<SessionOpenResponse> {
  opens += 1;
  if (opens > 1) {
    log.error(
      `[session] openSession() has now been called ${String(opens)} times on this page load. ` +
        'There is ONE session for the whole site (see the header of this file): the lobby ' +
        'opens it and the game screen uses the same one. A second call is a second wallet, ' +
        'and the player would watch their balance change by walking between screens. ' +
        'It is almost certainly being called from a screen\u2019s mount() instead of from main.ts.',
    );
  }
  const body = await requestJson<SessionOpenResponse>('/session/open', 'POST');
  assertSchemaVersion('/session/open', body.schemaVersion, SCHEMA_VERSION);
  return body;
}
