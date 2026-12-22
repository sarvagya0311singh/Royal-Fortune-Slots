// games/viking-raid/client/state.ts — STEP 98 (VR-3): WHERE THE PLAYER STANDS in the
// free games, read from what the server sent.
//
// Today: turns the opaque state and the server's word on the next round into one of
// three answers (no feature, games still to play, all played). Later: a new display
// field of the service's is read here.
//
// WHY ITS OWN FILE: it is the only code that knows the state's shape (the service's
// `FeatureState`, service/src/freeGames.ts). A game's client code may not import the
// service, so the few fields the screen uses are named again here.
import type { NextRound } from '../../../client/src/core/gameClient';

/** The fields the screen shows. Every coin figure is the server's, added up there. */
export interface Feature {
  /** Free games left AFTER the round that sent this. */
  readonly remaining: number;
  /** What that round awarded; 0 = nothing. On a return it may be old news. */
  readonly awarded: number;
  /** The free games' own wins: FEATURE COMPLETED's TOTAL WIN (D37). */
  readonly featureWin: number;
  /** Those and the trigger spin's win: the running figure (D42), and after COLLECT. */
  readonly combinedWin: number;
}

export type Standing =
  | { readonly at: 'base' }
  | { readonly at: 'playing'; readonly feature: Feature; readonly totalBet: number }
  | { readonly at: 'completed'; readonly feature: Feature };

/** The format this code reads (the service's STATE_VERSION). */
const VERSION = 1;

/**
 * `{}`, `null` (never spun here) and a missing state all mean "no feature".
 *
 * A STATE THAT IS THERE BUT CANNOT BE READ, or that disagrees with the server's own word
 * on the next round, THROWS. The kernel then logs why, lets go of the controls and plays
 * on without this code, and the SPIN button still plays every free game owed at the locked
 * bet (ARCHITECTURE §6.7). Guessing instead could hold the controls for a feature that
 * never ends, or show a player a figure nobody sent.
 */
export function standing(state: unknown, next: NextRound): Standing {
  const fail = (what: string): never => {
    throw new Error(`viking-raid: the free games' state cannot be shown: ${what}. The state: ${String(JSON.stringify(state))}`);
  };
  const none = state === undefined || state === null || (typeof state === 'object' && !Array.isArray(state) && Object.keys(state).length === 0);
  if (none) return next.kind === 'paid' ? { at: 'base' } : fail('the next round is free, but it holds no feature');
  if (typeof state !== 'object' || Array.isArray(state)) return fail('it is not an object');

  const s = state as Readonly<Record<string, unknown>>;
  if (s.v !== VERSION) return fail(`its version is ${String(JSON.stringify(s.v))}, not ${String(VERSION)}`);
  const whole = (key: keyof Feature): number => {
    const value = s[key];
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : fail(`${key} is not a whole number from 0 up`);
  };
  const feature: Feature = { remaining: whole('remaining'), awarded: whole('awarded'), featureWin: whole('featureWin'), combinedWin: whole('combinedWin') };

  if (next.kind === 'free') {
    if (s.complete !== false || feature.remaining === 0) return fail('the next round is free, but it says no games are left');
    return { at: 'playing', feature, totalBet: next.totalBet };
  }
  if (s.complete !== true || feature.remaining !== 0) return fail('the next round is paid, but it says games are left');
  return { at: 'completed', feature };
}
