// client/src/core/playerId.ts — Tier 1, kernel. THE ONE THING THE BROWSER KEEPS (step 29).
//
// Today: reads and writes the player id the platform minted for this browser,
// in `localStorage["rfs.player"]`. `core/session.ts` sends it with every
// session open and stores whatever id comes back. Later: unchanged by steps 30
// and 31 — XP, a name and an avatar are the PLAYER's, on the server, found
// through this same id; nothing more is kept here.
//
// WHY ITS OWN FILE rather than two lines in `session.ts`: storage access can
// THROW (below), and that failure has to be absorbed in exactly one place and
// said once. A `localStorage` call scattered into the session code would be a
// second place a refused storage could crash the page.
//
// WHY `localStorage` (step 29's report (c)):
//   * it survives a reload, a new tab AND a closed browser — done-when 1;
//   * `sessionStorage` dies with the tab (and Chrome's "continue where you left
//     off" can bring it back after a browser close, which would make that test
//     pass by accident — the new-tab test is what tells them apart);
//   * a server-set cookie would need credentialed CORS on every request and
//     the drop proxy forwarding `Cookie`, and is invisible in the page.
// It is per ORIGIN: `localhost:5173` and `127.0.0.1:5173` are two players.
//
// WHAT HAPPENS WHEN IT IS LOST — said, not hidden (ruling 1):
//   * private window: works, and is wiped when the last private window closes
//     → a new player each private session;
//   * cleared site data, another browser, another profile, another device
//     → a new player;
//   * REFUSED (Chrome "block all cookies", some policies): merely touching
//     `window.localStorage` throws `SecurityError`. Caught here: the page plays
//     on, as a new player on every load, and the console says why once.
// A new player starts at the starting bankroll. The old player's wallet stays
// on the server, correct and unreachable — there is no login to recover it.
//
// THE ID IS A BEARER TOKEN for a wallet. It is sent only in `session.open` and
// is never logged whole — eight characters, like every id in this project.
import { log } from './log';

/** The key, beside `rfs.log` (`core/log.ts`) — the only other thing this site stores. */
const KEY = 'rfs.player';

/** Said once per page, not on every read. */
let refusedSaid = false;

function refused(what: string, error: unknown): void {
  if (refusedSaid) return;
  refusedSaid = true;
  log.error(
    `[player] this browser refused ${what} localStorage (${error instanceof Error ? error.name : String(error)}), ` +
      'so the player id cannot be kept: every page load will be a NEW player with the starting bankroll. ' +
      'Allow site data for this origin to keep one.',
  );
}

/** The id this browser was given last time, or `null` (first visit, or storage lost or refused). */
export function readPlayerId(): string | null {
  try {
    const id = window.localStorage.getItem(KEY);
    return id === null || id === '' ? null : id;
  } catch (error) {
    refused('reading', error);
    return null;
  }
}

/**
 * STEP 47: FORGET the id `retired` — DELETE ACCOUNT's START A NEW GAME. The
 * platform has already retired that player (it would answer the id with a new
 * guest anyway); removing it means the next session open sends none, so the
 * browser never again presents the old key.
 *
 * ONLY IF IT IS STILL THE ONE KEPT. Another tab of this browser may already have
 * reconnected as a new guest and kept THAT id; wiping it would make the next load
 * a third player. A browser keeps one player, so this tab then becomes that one.
 * A refused removal is said once and ignored: the platform's answer is the same.
 */
export function forgetPlayerId(retired: string): void {
  if (readPlayerId() !== retired) return;
  try {
    window.localStorage.removeItem(KEY);
  } catch (error) {
    refused('clearing', error);
  }
}

/** Keep the id the platform answered with. A refused write is said once and otherwise ignored. */
export function keepPlayerId(id: string): void {
  try {
    window.localStorage.setItem(KEY, id);
  } catch (error) {
    refused('writing', error);
  }
}
