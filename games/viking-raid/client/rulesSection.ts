// games/viking-raid/client/rulesSection.ts — STEP 97 (GDD D31; the owner's Q60 a):
// THE FREE GAMES SECTION on the paytable's RULES page, as words made from data.
//
// Today: turns the slot definition's `gameData` (the service's four free-games
// settings, ARCHITECTURE §19.4) into the section the kernel draws under the wild's.
// Later: unchanged, unless the owner changes the rule or the words.
//
// WHY ITS OWN FILE: it is about the GAME, not about a round. `attach` (index.ts) will
// hold the free games' screens, and this must still answer if that code is dropped.
//
// NO NUMBER AND NO SYMBOL'S NAME IS TYPED HERE: they are the server's, so the page
// cannot disagree with the game that is played.
import type { SupplyRulesSection } from '../../../client/src/core/gameClient';

/** What this game's service sends as `gameData` (`FreeGamesRule`, service/src/math.ts). */
interface FreeGamesData {
  readonly scatter: string;
  readonly minScatters: number;
  readonly baseAward: number;
  readonly freeAward: number;
}

/** The data, or a throw naming the field that is wrong. The bounds are the service's own. */
function read(gameData: unknown): FreeGamesData {
  const fail = (what: string): never => {
    throw new Error(`viking-raid: the slot definition's gameData ${what}, so the free games' rules cannot be written from it.`);
  };
  if (gameData === null || typeof gameData !== 'object') return fail(`is ${JSON.stringify(gameData)}, not an object`);
  const data = gameData as Readonly<Record<string, unknown>>;
  const count = (key: string, least: number): number => {
    const value = data[key];
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= least
      ? value
      : fail(`has ${key} = ${String(JSON.stringify(value))}, not a whole number from ${String(least)} up`);
  };
  const { scatter } = data;
  if (typeof scatter !== 'string' || scatter === '') return fail(`has scatter = ${String(JSON.stringify(scatter))}, not a symbol's name`);
  return { scatter, minScatters: count('minScatters', 1), baseAward: count('baseAward', 1), freeAward: count('freeAward', 0) };
}

/**
 * NO `gameData` AT ALL → no section, quietly: an older service sends none, and that is
 * not a fault. `gameData` that is THERE BUT WRONG → a throw: the kernel logs it, shows
 * no section and still opens the paytable. Never a guess: a rule with a number missing
 * or made up would be a false promise about the game.
 */
export const rulesSection: SupplyRulesSection = (gameData) => {
  if (gameData === undefined) return null;
  const { scatter, minScatters, baseAward, freeAward } = read(gameData);
  const least = String(minScatters);
  return {
    // The reels' convention for a symbol's thumb: its id in lower case.
    picture: `symbol.thumb.${scatter.toLowerCase()}`,
    title: 'FREE GAMES',
    sentences: [
      `${least} or more ${scatter} symbols anywhere give ${String(baseAward)} FREE GAMES.`,
      // The service allows 0 (free games that never add more): then there is nothing to say.
      ...(freeAward > 0 ? [`${least} or more during free games give ${String(freeAward)} MORE.`] : []),
      'Free games play at the bet that won them. No bet is taken.',
    ],
  };
};
