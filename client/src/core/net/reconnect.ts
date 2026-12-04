// client/src/core/net/reconnect.ts — WHEN AND HOW OFTEN THE PAGE RECONNECTS BY
// ITSELF (step 62, debt 122).
//
// Today: which socket closes the page answers by reconnecting on its own — the
// platform's `CLOSE_SERVER_RESTART` (4003: a redeploy, a restart) and an
// ABNORMAL close (1006: no close frame — a killed process, an older platform
// that has no 4003, a dropped network) — and the backoff it does it with: the
// numbers, in one place, with their reasons. `connection.ts` runs the attempts;
// this file only answers "whether", "how long before attempt n" and "is there
// still time". Later: the numbers move here if they are ever tuned, and nowhere
// else.
//
// THIS REVERSES STEP 26's "NEVER SILENTLY" FOR THESE TWO CLOSES ONLY (the
// owner's ruling, 2026-12-03): a redeploy is the platform's doing, not the
// player's, so it should not cost the player a tap. It is still NOT silent: the
// win box says RECONNECTING and SPIN is dark the whole time (`GameScreen`).
// Every other close — the idle timeout (4001), a deleted account (4002), a close
// the page did not expect for any other reason — keeps step 26's overlay and
// its tap, unchanged.
//
// WHY ITS OWN FILE: no DOM, no Vite and no logging, so the numbers and the rule
// are tested in Node (`client/test/reconnect.test.ts`); `connection.ts` reads
// `import.meta.env` and cannot be.
import { CLOSE_SERVER_RESTART } from '@rfs/contracts';

/** The WebSocket close code a browser reports when no close frame arrived. */
export const CLOSE_ABNORMAL = 1006;

/**
 * THE NUMBERS (the owner's brief: "about 0.5 s, 1 s, 2 s, 4 s … capped, for
 * about 30 s in all").
 *
 * - `firstDelayMs` 500: on Railway the NEW deployment is already serving when
 *   the old one is told to stop (its docs: SIGTERM is sent "once the new
 *   deployment is online"), so the first attempt usually lands; half a second
 *   lets the old process finish closing first.
 * - `factor` 2, `maxDelayMs` 8,000: doubling spares a platform that is really
 *   down from a storm of attempts; the cap keeps the gaps short enough that a
 *   platform back after 10–20 s is found within a few seconds of returning.
 * - `windowMs` 30,000: the same 30 s §7.2's heartbeat allows a silent pipe.
 *   After it, the page stops trying and shows step 26's CONNECTION LOST.
 *
 * Attempts therefore start 0.5, 1.5, 3.5, 7.5, 15.5 and 23.5 s after the close
 * (six of them); a seventh would start at 31.5 s, outside the window.
 */
export const RECONNECT = {
  firstDelayMs: 500,
  factor: 2,
  maxDelayMs: 8_000,
  windowMs: 30_000,
} as const;

/** Does a close with this code reconnect by itself? 4003 and 1006 only. */
export function reconnectsAutomatically(code: number): boolean {
  return code === CLOSE_SERVER_RESTART || code === CLOSE_ABNORMAL;
}

/** The wait before attempt `n` (1-based), measured from the previous attempt's failure or the close. */
export function delayBefore(n: number): number {
  return Math.min(RECONNECT.firstDelayMs * RECONNECT.factor ** (n - 1), RECONNECT.maxDelayMs);
}

/** When each attempt starts, in ms after the close, if every earlier one failed at once. */
export function attemptTimes(): number[] {
  const times: number[] = [];
  let at = 0;
  for (let n = 1; ; n += 1) {
    at += delayBefore(n);
    if (at > RECONNECT.windowMs) return times;
    times.push(at);
  }
}
