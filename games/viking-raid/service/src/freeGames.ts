// games/viking-raid/service/src/freeGames.ts — VIKING RAID'S OWN FEATURE: the free
// games, as three pure functions over one small state (ARCHITECTURE §19).
//
//     countScatters(grid)            how many scatters are in view
//     readState(raw)                 the state handed back, checked in full
//     afterRound(playing, round)     the state after a round, and the next round
//
// Today: 3 or more scatters in a base spin award 8 free games, 3 or more during
// free games add 5, nothing caps them, and the totals are kept for the screen.
// Later: a new display need of the client's is a new field here.
//
// WHY ITS OWN FILE: `spin.ts` rolls and scores a spin and `math.ts` reads the
// files; this is the only code that knows what a free game IS. The platform and
// the kernel never do: they see an opaque state and `next`.
//
// THE SERVICE REMEMBERS NOTHING (§5.2). Everything a free game needs travels in
// the request and the reply; the platform keeps it in between, unread.

import type { NextRound } from '@rfs/contracts';
import { NEXT_ROUND_PAID } from '@rfs/contracts';

import { DEFINITION, FREE_GAMES } from './math.js';

/** The state's format version. Pending free games never expire (GDD D29), so an old state must stay readable. */
export const STATE_VERSION = 1;

/**
 * A feature, in progress or just completed (the owner's Q55 a). FIXED SIZE: counters
 * and totals, never a list of games, however long the feature runs.
 *
 * The totals are for the SCREEN. The money is each round's own `totalWin`, which the
 * platform credits round by round; nothing here is ever credited again (GDD D37).
 * The service adds them up so that the client adds nothing.
 */
export interface FeatureState {
  readonly v: number;
  /** Free games left to play after this round. */
  readonly remaining: number;
  /** The locked bet: the trigger spin's level (an index) ... */
  readonly betLevel: number;
  /** ... and its value in whole coins. */
  readonly totalBet: number;
  /** Free games THIS round awarded: the base award on a trigger, the free award on a retrigger, otherwise 0. */
  readonly awarded: number;
  /** The trigger spin's own line wins. */
  readonly triggerWin: number;
  /** The free games' line wins so far. */
  readonly featureWin: number;
  /** `triggerWin + featureWin`. */
  readonly combinedWin: number;
  /** True on the reply to the LAST free game, and until the next paid spin (the owner's Q52 a). */
  readonly complete: boolean;
}

/** What every reply carries: a feature, or `{}` when nothing is pending or uncollected (Q51 a). Never null, never absent. */
export type GameState = FeatureState | Readonly<Record<string, never>>;

/**
 * Scatters in view, anywhere in the visible cells. Only the scatter counts: the
 * wild never stands in for it (GDD D11). `math.ts` has checked that no window can
 * show two of one strip, so this is also the number of reels showing one.
 */
export function countScatters(grid: readonly (readonly string[])[]): number {
  let count = 0;
  for (const reel of grid) for (const symbol of reel) if (symbol === FREE_GAMES.scatter) count++;
  return count;
}

const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

/** The state a request carried: a feature, `null` for none, or why it cannot be used. */
export type ReadState = { readonly feature: FeatureState | null } | { readonly broken: string };

/**
 * Read the state the platform handed back. ABSENT (a player's first spin here),
 * `null` (§19.4: "holds no state") and `{}` all mean "no feature".
 *
 * Anything else must be a whole, self-consistent feature. It came from this service
 * by way of a database, so a state that fails is a defect somewhere, and it is
 * REFUSED, never repaired: a guess here would be a guess about what a player is
 * owed. The awards themselves are not checked against today's 8 and 5, because a
 * pending feature outlives a retune (the owner's Q56 a). A field this version does
 * not know is ignored.
 */
export function readState(raw: unknown): ReadState {
  if (raw === undefined || raw === null) return { feature: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) return { broken: 'it is not a JSON object' };
  if (Object.keys(raw).length === 0) return { feature: null };

  const s = raw as Partial<Record<keyof FeatureState, unknown>>;
  if (s.v !== STATE_VERSION) return { broken: `its version v is ${JSON.stringify(s.v)}, not ${String(STATE_VERSION)}` };
  const { remaining, betLevel, totalBet, awarded, triggerWin, featureWin, combinedWin, complete } = s;
  if (!isCount(remaining)) return { broken: `remaining is ${JSON.stringify(remaining)}, not a whole number from 0 up` };
  if (!isCount(awarded)) return { broken: `awarded is ${JSON.stringify(awarded)}, not a whole number from 0 up` };
  if (!isCount(betLevel) || betLevel >= DEFINITION.betLevels.length) return { broken: `betLevel is ${JSON.stringify(betLevel)}, not a level on this machine` };
  if (!isCount(totalBet) || totalBet !== DEFINITION.betLevels[betLevel]) {
    return { broken: `totalBet is ${JSON.stringify(totalBet)}, but level ${String(betLevel)} is ${String(DEFINITION.betLevels[betLevel])} coins` };
  }
  if (!isCount(triggerWin)) return { broken: `triggerWin is ${JSON.stringify(triggerWin)}, not whole coins` };
  if (!isCount(featureWin)) return { broken: `featureWin is ${JSON.stringify(featureWin)}, not whole coins` };
  if (!isCount(combinedWin) || combinedWin !== triggerWin + featureWin) {
    return { broken: `combinedWin is ${JSON.stringify(combinedWin)}, not triggerWin + featureWin = ${String(triggerWin + featureWin)}` };
  }
  if (complete !== (remaining === 0)) {
    return { broken: `complete is ${JSON.stringify(complete)} with ${String(remaining)} free games left` };
  }
  return { feature: { v: STATE_VERSION, remaining, betLevel, totalBet, awarded, triggerWin, featureWin, combinedWin, complete } };
}

/** What `spin.ts` found out about one round. */
export interface PlayedRound {
  readonly betLevel: number;
  readonly totalBet: number;
  /** This round's own line wins, in coins. */
  readonly totalWin: number;
  readonly scatters: number;
}

/**
 * The state after a round and the declaration about the next one (§19.4), always
 * together so they cannot disagree.
 *
 * @param playing the feature this round was a free game of, or `null` for a PAID
 *   round. A paid round passes `null` even when a completed feature was still in the
 *   state: that is how the next paid spin clears it (Q52 a).
 */
export function afterRound(playing: FeatureState | null, round: PlayedRound): { readonly state: GameState; readonly next: NextRound } {
  const enough = round.scatters >= FREE_GAMES.minScatters;

  if (playing === null) {
    if (!enough) return { state: {}, next: NEXT_ROUND_PAID };
    // THE TRIGGER. Its spin uses none of the games it awards.
    return feature(round, FREE_GAMES.baseAward, FREE_GAMES.baseAward, round.totalWin, 0);
  }
  // A FREE GAME uses one, then adds what it awards. No maximum (Q5), and a
  // retrigger on the last game goes from 0 to the award (GDD D38).
  const awarded = enough ? FREE_GAMES.freeAward : 0;
  return feature(round, playing.remaining - 1 + awarded, awarded, playing.triggerWin, playing.featureWin + round.totalWin);
}

/** Assemble a feature's state and its declaration. The bet is the round's own, which is the locked one. */
function feature(
  { betLevel, totalBet }: PlayedRound,
  remaining: number,
  awarded: number,
  triggerWin: number,
  featureWin: number,
): { readonly state: FeatureState; readonly next: NextRound } {
  const combinedWin = triggerWin + featureWin;
  return {
    state: { v: STATE_VERSION, remaining, betLevel, totalBet, awarded, triggerWin, featureWin, combinedWin, complete: remaining === 0 },
    next: remaining > 0 ? { kind: 'free', betLevel, totalBet } : NEXT_ROUND_PAID,
  };
}
