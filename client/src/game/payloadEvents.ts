// client/src/game/payloadEvents.ts — §12.4's dispatch, the half of it that is
// worth having with one event type. Step 19.
//
// Today: reads a `SpinResult`'s `events` list, keeps the `lineWin`s in the
// payload's own order and (step 30) the `levelUp`, and refuses anything else —
// loudly in development, quietly in production. Later: §12.4's handler
// registry, when the first GAME-owned event type exists (§10.5's `BONUS_PICK`
// or free spins) — not before.
//
// STEP 30 — `levelUp` IS A SECOND `case`, NOT THE REGISTRY's FIRST CUSTOMER.
// Step 19 expected `levelUp` to earn the registry. It does not (step 30's report
// (a), ARCHITECTURE §9.7 as corrected): the registry routes events the kernel
// does NOT recognise to a game's handler, and a level is the platform's — one
// across every slot, appended by the platform to every slot's payload. That is
// a kernel event, `lineWin`'s kind. So both event types this client knows are
// the kernel's, and the registry still has zero real cases to be designed from.
//
// ---------------------------------------------------------------------------
// WHY A SWITCH AND NOT §12.4's REGISTRY
// ---------------------------------------------------------------------------
//
// §12.4 describes a registry that hands any event the kernel does not
// recognise to the current game's handler. There is exactly ONE event type
// today, and CLAUDE.md is explicit that a mechanism built before two real
// cases exist to compare is a guess about what will vary — a registry, a hook
// list and a plugin lifecycle are all on its "do not" list. What is worth
// having NOW is §12.4's second bullet: *"in development, an unhandled event
// throws. A mistyped event name must not become a feature that silently does
// nothing."* That costs a `default:` branch, and it is below.
//
// ---------------------------------------------------------------------------
// WHY THIS IS ITS OWN FILE
// ---------------------------------------------------------------------------
//
// It is the ONE place the presentation reads the payload's events, and it
// imports nothing but a type. Pixi-free, so the fabricated-payload test can
// drive it without a renderer's opinion in the way; and not inside
// `GameScreen`, because that file already has the machine, the model and the
// scene, and §12.3's line is easiest to see when the thing reading the
// payload can be read on its own. **No paytable, no payline table, no strips,
// and no arithmetic: every number it hands on is one the server wrote.**
import type { LevelUpEvent, LineWinEvent, SpinResult } from '@rfs/contracts';
import { log } from '../core/log';

/**
 * What the presentation needs from one result: the total to print and the
 * winning lines to frame, both exactly as the payload stated them.
 */
export interface WinReading {
  /**
   * `result.totalWin`, COPIED, never summed. The sum of the events' `win`
   * fields equals it in every honest payload, and that is exactly why reading
   * the sum would be a bug nobody could see: it would be the client doing
   * arithmetic on money (§12.3) and getting the same answer until the day the
   * two disagreed. Test A hands in a payload where they disagree on purpose.
   */
  readonly totalWin: number;
  /** The `lineWin` events, in §12.2's order — "line 1 first". */
  readonly lineWins: readonly LineWinEvent[];
  /**
   * STEP 30. The `levelUp` events — at most one per round, appended by the
   * platform. The NUMBERS on the bar come from `result.progress`, never from
   * this event (§9.7: the client does not infer a level by comparing numbers,
   * and does not compute one from an event either); the event is what a banner,
   * a sound or a badge animation will hang on later.
   */
  readonly levelUps: readonly LevelUpEvent[];
}

/**
 * §12.4's DISPATCH. One `case` per event type the kernel knows; everything
 * else goes to `unhandledEvent`.
 */
export function readWins(result: Pick<SpinResult, 'totalWin' | 'events'>): WinReading {
  const lineWins: LineWinEvent[] = [];
  const levelUps: LevelUpEvent[] = [];
  for (const event of result.events) {
    switch (event.type) {
      case 'lineWin':
        lineWins.push(event);
        break;
      case 'levelUp':
        // STEP 30: the kernel's second event type. Kept, not played here —
        // `GameScreen` logs it beside the progress it arrived with.
        levelUps.push(event);
        break;
      default:
        // THE COMPILER SAYS THIS CANNOT HAPPEN — the contract types `events`
        // as `ResultEvent[]` — and that is precisely the case this branch
        // exists for: a newer server, or a mistyped `type`, puts something at
        // runtime that the types say cannot be there. Passed as `unknown`
        // because that is the truth about it once the types have been wrong.
        unhandledEvent(event as unknown);
    }
  }
  return { totalWin: result.totalWin, lineWins, levelUps };
}

/**
 * §12.4's two bullets, verbatim in behaviour: **throws in development** so a
 * mistyped event name cannot become a feature that silently does nothing;
 * **logged and ignored in production** so a payload from a newer server
 * cannot break an older client. The same posture `SpinFsm`'s `assertIsRow`
 * takes, and for the same reason.
 */
function unhandledEvent(event: unknown): void {
  const type = String((event as { type?: unknown }).type);
  const message =
    `[events] the spin result carried an event of type "${type}", which nothing in the ` +
    `client handles (${JSON.stringify(event)}). §12.4: a mistyped event must not become a ` +
    'feature that silently does nothing. Either the server is newer than this client, or the ' +
    'name is wrong. The handler registry that would route it arrives with the first ' +
    'game-owned event type — see docs/decisions.md (step 30).';
  if (import.meta.env.DEV) throw new Error(message);
  log.error(message);
}
