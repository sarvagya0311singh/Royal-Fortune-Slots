// client/src/core/session.ts — Tier 1, kernel. The player's session.
//
// Today: one call, `openSession(source)`, made once when the site loads, asked
// through whichever `LobbySource` `main.ts` mounted (step 25 — over HTTP it is
// `POST /session/open`; over the socket it is the first frame, and it binds the
// session to the connection). Since step 29 every open names the PLAYER this
// browser kept (`core/playerId.ts`) and keeps whichever player the platform
// answers with, so the session — still one per connection — opens onto the
// same wallet across a reload, a RECONNECT and a closed browser. Later: steps
// 30–31's XP and profile are the player's, found through the same id.
//
// IT IS KERNEL, AND THAT IS THE WHOLE REASON IT IS NOT IN lobby/. There is one
// session for the whole site: the lobby opens it, and the game screen at step
// 06 uses the SAME one — it does not open its own, because two sessions would
// be two wallets and the player would watch their balance change by walking
// between screens. A session client living under lobby/ would make that
// mistake the natural thing to do.
//
// Contrast the catalog, which is lobby-only by the same test: the game screen
// never asks what games exist.
//
// STEP 25: THE REQUEST MOVED OUT; THE COUNTER STAYED. This file used to send
// `POST /session/open` itself, which put it outside every seam (debt 17). The
// request now lives in the `LobbySource` implementations, one per transport.
// What stays here is the rule that is about the SITE rather than the wire: one
// session per page load, counted and said out loud.
import type { SessionOpenResponse } from '@rfs/contracts';
import type { LobbySource } from './LobbySource';
import { log } from './log';
import { keepPlayerId, readPlayerId } from './playerId';

/**
 * STEP 29: open a session AS THIS BROWSER's PLAYER, and keep the player the
 * platform answers with. The two open functions below differ only in what they
 * count; this is what both of them do on the wire.
 *
 * The platform MINTS player ids (owner's Q2). Sent nothing, or an id it does
 * not know, it answers with a NEW player and the starting bankroll, and that
 * new id replaces the kept one — said in the console, because it is the
 * moment a browser's bankroll was reset, and a balance that changes with no
 * explanation is the one thing this project refuses to ship.
 */
async function openAsPlayer(source: LobbySource, why: string): Promise<SessionOpenResponse> {
  const kept = readPlayerId();
  const opened = await source.openSession(kept);
  keepPlayerId(opened.playerId);
  if (import.meta.env.DEV) {
    // STEP 46: the player is named by the PUBLIC number. The id is the secret
    // key and is no longer printed here, not even in part.
    const who = String(opened.playerNumber);
    log.conn(() =>
      kept === opened.playerId
        ? `${why}: player ${who} RETURNING · balance ${opened.balance.toLocaleString('en-US')} (the player's wallet, kept by the server)`
        : kept === null
          ? `${why}: player ${who} NEW — this browser had no player id · balance ${opened.balance.toLocaleString('en-US')}`
          : `${why}: player ${who} NEW — the platform did not know ${kept.slice(0, 8)} (restarted in memory? database wiped?) · balance ${opened.balance.toLocaleString('en-US')}`,
    );
  }
  return opened;
}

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
 * How it travels is the source's business (`HttpLobbySource` explains why the
 * HTTP request is a POST).
 *
 * A second call is NOT blocked, and that is deliberate. Step 27 resumes a
 * session after a reconnect, and a hard guard written today would be the first
 * thing that step had to remove. It is made LOUD instead: the console names the
 * rule and the count, so the mistake is found by reading the console rather
 * than by noticing a balance that will not stay still.
 */
export async function openSession(source: LobbySource): Promise<SessionOpenResponse> {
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
  return openAsPlayer(source, 'session');
}

/** How many RECONNECTs have opened a session on this page (step 26). */
let reopens = 0;

/** The count above, for the debug handle. */
export function sessionReopenCount(): number {
  return reopens;
}

/**
 * RECONNECT's session (step 26). **Not `openSession`, and not counted against
 * its rule.** That rule — one session per page load — is about the mistake of
 * opening a session in a screen's `mount`, and it still holds: `openSession` is
 * still called exactly once. A RECONNECT is the other case its note foresaw
 * ("step 27 resumes a session after a reconnect, and a hard guard written today
 * would be the first thing that step had to remove"): the old connection and
 * its session are GONE (§7.2 released it on the server), so a new one is the
 * only way to play again. It is counted separately so the two can never be
 * confused in a log.
 *
 * **STEP 29: IT OPENS ONTO THE SAME PLAYER, SO THE SAME WALLET.** Until step 29
 * a RECONNECT's session started at the starting bankroll (step 26's ruling 1:
 * the wallet was the session's). It now names the player this browser kept,
 * and the platform answers with that player's balance — including any win
 * settled while the connection was down (debt 71, paid).
 */
export async function reopenSession(source: LobbySource): Promise<SessionOpenResponse> {
  reopens += 1;
  return openAsPlayer(source, 'RECONNECT session');
}
