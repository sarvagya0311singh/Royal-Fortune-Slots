// games/viking-raid/client/config.ts — STEP 98 (VR-3): EVERY WORD AND EVERY TIME of the
// free games' screens, in one place.
//
// Today: the copy the owner approves at gate 3, and two times. Later: he changes a word
// or a time here and nowhere else. The RULES section's words are not here: they are made
// from the server's data (rulesSection.ts).
//
// WHY ITS OWN FILE: freeGames.ts says WHEN a thing shows; this says what it says.
import { formatCoins } from '../../../client/src/core/money';

/** Wall-clock milliseconds. Turbo shortens the reels and the wins, not these: they are for reading. */
export const TIMES = {
  /** The retrigger's popup closes itself after this (GDD D22). */
  retriggerPopup: 2000,
  /**
   * A round that WON NOTHING is over the instant its reels stop. When a popup follows it,
   * the popup waits this long, so the player sees the scatters (or the last game) before
   * the dark cover. A round that won needs no wait: its winning symbols were just shown.
   */
  beforePopupAfterNoWin: 1000,
} as const;

/** A count of games. The commas are money.ts's, so a very long feature still reads right. */
const games = (n: number, more = ''): string => `${formatCoins(n)} ${more}FREE ${n === 1 ? 'GAME' : 'GAMES'}`;

const remaining = (n: number): string => `FREE GAMES REMAINING: ${formatCoins(n)}`;

export const COPY = {
  /** The plate above the reels (D20). */
  remaining,

  /** The win box during the free games: the trigger spin's win is in this figure (D42). */
  runningLabel: 'FREE GAMES WIN',
  /** The win box after COLLECT. Not TOTAL WIN: the popup has just used that for a smaller figure (D37). */
  combinedLabel: 'COMBINED WIN',
  /** The win box on a triggering spin that won nothing (the owner's Q62). */
  triggerWithNoWin: 'FREE GAMES',

  start: (awarded: number, totalBet: number) => ({
    title: 'FREE GAMES',
    lines: [games(awarded), `AT YOUR BET OF ${formatCoins(totalBet)}`],
    button: 'START',
  }),
  retrigger: (awarded: number, left: number) => ({
    title: games(awarded, 'MORE '),
    lines: [remaining(left)],
  }),
  /** The owner's own words, all three. */
  completed: (featureWin: number) => ({
    title: 'FEATURE COMPLETED',
    lines: ['TOTAL WIN', formatCoins(featureWin)],
    button: 'COLLECT',
  }),
} as const;
