// client/src/core/slotState.ts — Tier 1, kernel. STEP 90 (ARCHITECTURE §19.2,
// §19.6; board ticket PL-1): reading the player's STATE IN A GAME.
//
// Today: `readSlotState` turns the answer to `slot.state` (either transport)
// into a checked `SlotStateResponse`, and reads an OLDER platform's 404 (it has
// no such route or frame) as "no state, next round paid", logging that once per
// page (C77-21, §5.4's warning). `entryStateAfter` reads the same two facts off a
// spin result, where an older platform's reply has neither (D64-2: absent =
// none / paid). Nothing here reads INSIDE the state: it is the game's own (A77-1),
// and the kernel keeps it for the game's client code (VR-3's hook H1).
// Later: hook H1 hands what this returns to the game's client code; the kernel's
// generic reading of `nextRound` (locked bet controls, no prediction on a free
// round) is a later step, and reads `nextRound` from here.
//
// WHY A FILE OF ITS OWN, AND IN `core/`: both spin sources (HTTP and the
// socket) need the same checks and the same 404 rule, and the rule is generic:
// it names no game and no feature, so it is the kernel's. Kept out of `net/`
// because it decides no transport detail; it reads a payload. No DOM, so Node
// tests it (`client/test/slotState.test.ts`).
import type { NextRound, SlotStateResponse, SpinResult } from '@rfs/contracts';
import { NEXT_ROUND_PAID, SCHEMA_VERSION } from '@rfs/contracts';


/** "No state, next round paid": what a player with no row has, Synth Run's every answer, and an old platform's reading. */
export function noState(gameId: string): SlotStateResponse {
  return { schemaVersion: SCHEMA_VERSION, gameId, state: null, nextRound: NEXT_ROUND_PAID };
}

/** The HTTP status a platform refusal carried, read from the one message shape both transports throw. */
export function refusalStatus(error: unknown): number | null {
  const text = error instanceof Error ? error.message : String(error);
  if (!text.startsWith('platform:')) return null;
  const m = /returned HTTP (\d{3})/.exec(text);
  return m === null ? null : Number(m[1]);
}

/**
 * STEP 99 (the owner's Q66 a): what the win box says when a round was NEVER PLAYED
 * (recovery's UNKNOWN), chosen from how that round was DECLARED at its press. A free
 * round takes no bet, so "your bet was not taken" would be true and odd. It reads the
 * money fact alone and names no feature. Here, not in `GameScreen.ts`, so Node tests it.
 */
export function notPlayedNotice(declared: NextRound): string {
  return declared.kind === 'free' ? 'THE GAME WAS NOT PLAYED' : 'YOUR BET WAS NOT TAKEN';
}

/**
 * STEP 102 (the owner's Q75 a): the same choice, short, for the notice after a lost
 * connection (`ui/ConnectionOverlay.ts`), where it is one part of a longer line.
 */
export function notPlayedShort(declared: NextRound): string {
  return declared.kind === 'free' ? 'GAME NOT PLAYED' : 'BET NOT TAKEN';
}

let warnedOld = false;

/** For the tests: forget that the once-per-page warning was printed. */
export function resetSlotStateWarning(): void {
  warnedOld = false;
}

function isNextRound(v: unknown): v is NextRound {
  if (typeof v !== 'object' || v === null) return false;
  const n = v as { kind?: unknown; betLevel?: unknown; totalBet?: unknown };
  if (n.kind === 'paid') return true;
  return (
    n.kind === 'free' &&
    typeof n.betLevel === 'number' && Number.isInteger(n.betLevel) && n.betLevel >= 0 &&
    typeof n.totalBet === 'number' && Number.isInteger(n.totalBet) && n.totalBet > 0
  );
}

/**
 * Asks `slot.state` through `ask` (the source's transport) and checks the
 * answer. A 404 is an OLDER platform that has no `slot.state` (C77-21): read as
 * no state, next round paid, and said ONCE per page. Any other refusal rejects,
 * exactly as the config's does, so the screen's existing error path shows it.
 * (A game the platform does not know also answers 404 here, but its config's own
 * 404 fails the entry first, so nothing is hidden.)
 */
export async function readSlotState(gameId: string, ask: () => Promise<unknown>): Promise<SlotStateResponse> {
  let body: unknown;
  try {
    body = await ask();
  } catch (error) {
    if (refusalStatus(error) !== 404) throw error;
    if (!warnedOld) {
      warnedOld = true;
      // `console.warn`, which is all `log.warn` is (never filtered, `core/log.ts`): this file imports
      // nothing that reads Vite's env, so Node can test it (the convention of spinButton.test.ts).
      console.warn(
        `[slot.state] the platform answered 404: it is older than step 89 and has no slot.state. ` +
          `Read as "no state, next round paid" for '${gameId}' (C77-21); said once per page.`,
      );
    }
    return noState(gameId);
  }
  const s = body as Partial<SlotStateResponse>;
  // The same rule as `http.ts`'s `assertSchemaVersion`, written here so this file
  // imports no transport (and Node can test it: `http.ts` reads Vite's env on load).
  if (s.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`slot.state: schemaVersion ${String(s.schemaVersion)}, this client speaks ${String(SCHEMA_VERSION)}.`);
  }
  if (s.gameId !== gameId) {
    throw new Error(`slot.state: asked for '${gameId}' and the server answered for '${String(s.gameId)}'.`);
  }
  if (!isNextRound(s.nextRound)) {
    throw new Error(
      `slot.state: '${gameId}' answered a next round the client cannot read (${JSON.stringify(s.nextRound)}). ` +
        "§19.2: { kind: 'paid' } or { kind: 'free', betLevel, totalBet }.",
    );
  }
  return { schemaVersion: SCHEMA_VERSION, gameId, state: s.state ?? null, nextRound: s.nextRound };
}

/**
 * The player's state in this game AFTER a spin, from its result. A reply from
 * an older platform carries neither field: none, paid (D64-2). The client
 * computes nothing here: both facts are the server's.
 */
export function entryStateAfter(gameId: string, result: SpinResult): SlotStateResponse {
  return {
    schemaVersion: SCHEMA_VERSION,
    gameId,
    state: result.state ?? null,
    nextRound: isNextRound(result.nextRound) ? result.nextRound : NEXT_ROUND_PAID,
  };
}
