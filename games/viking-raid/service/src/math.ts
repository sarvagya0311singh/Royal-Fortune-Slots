// games/viking-raid/service/src/math.ts — the seven maths files, READ ONCE AT LOAD:
// the config the client receives (§12.1), and what the evaluator and the free
// games need.
//
// Today: `DEFINITION` (the payload), `STRIPS`, `ROWS`, `WILD`, `FREE_GAMES` (the
// scatter and the owner's 3 / 8 / 5) and §9.3's ceiling. Later: nothing
// structural; a retune is a change to the files and a restart.
//
// EVERY NUMBER COMES FROM games/viking-raid/math/, frozen at gate 2. None is typed
// here. Anything this file cannot make sense of stops the process at load: a wrong
// maths file must never reach a player's spin. `gate.ts` runs the full validator
// before this module is loaded, but a Lambda has no gate, so the rules the scoring
// depends on are checked again here.
//
// The files are read with `readFileSync`, not imported: nothing may import from
// games/ (eslint's tier rule), and "restart to pick up an edit" must depend on the
// process, not on a module cache.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { GridSize, PaytableWire, ReelSets, SlotDefinition } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

import { GAME_ID, MATH_DIR } from './config.js';

/**
 * THE FILES THIS SERVICE READS, and the only list of them. `field` accepts no
 * other name, and the golden's maths hash covers exactly this list (the owner's Q50
 * a), so a file the service starts reading cannot be left out of the hash.
 * `math-spec.json` is not here: it records measurements, and no spin reads it.
 */
export const MATH_FILES = [
  'symbols.json',
  'paytable.json',
  'paylines.json',
  'reelStrips.json',
  'betLevels.json',
  'config.json',
  'freeGames.json',
] as const;
type MathFile = (typeof MATH_FILES)[number];

type Json = Readonly<Record<string, unknown>>;

function readMathFile(name: MathFile): Json {
  const path = join(MATH_DIR, name);
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as Json;
  } catch (error) {
    throw new Error(`slot-service: cannot read ${path} as JSON, and this game cannot be described without it. (${String(error)})`);
  }
}

const FILES = Object.fromEntries(MATH_FILES.map((name) => [name, readMathFile(name)])) as Readonly<Record<MathFile, Json>>;

/**
 * One named field, or a failure naming the file and the field. The files also hold
 * notes; naming each field is what keeps every note off the wire.
 */
function field<T>(name: MathFile, key: string): T {
  const value = FILES[name][key];
  if (value === undefined) throw new Error(`slot-service: ${name} has no '${key}' field.`);
  return value as T;
}

/** One entry of `symbols.json`. */
export interface SymbolEntry {
  readonly id: string;
  readonly pays: boolean;
  readonly substitutes: boolean;
  readonly scatter?: boolean;
}

const SYMBOLS = field<readonly SymbolEntry[]>('symbols.json', 'symbols');
const GRID = field<GridSize>('config.json', 'grid');
const PAYTABLE = field<PaytableWire>('paytable.json', 'paytable');

/** Every reelset, keyed by name: a key whose value is an array (the validator's own rule, so a note is never a reelset). */
const REELSETS: ReelSets = Object.fromEntries(
  Object.entries(FILES['reelStrips.json']).filter(([, value]) => Array.isArray(value)),
) as ReelSets;

/**
 * The five strips every spin rolls, paid and free: the free games use the base
 * reels (GDD D14). Exactly one reelset, or the service does not start: `reelStops`
 * travels with no set name, so a second set would make every payload ambiguous.
 */
export const STRIPS: readonly (readonly string[])[] = (() => {
  const names = Object.keys(REELSETS);
  if (names.length !== 1) {
    throw new Error(`slot-service: reelStrips.json declares ${String(names.length)} reelsets (${names.join(', ')}); this game spins exactly one (GDD D14).`);
  }
  return REELSETS[names[0]];
})();

/** The grid height. One name, so `spin.ts` holds no literal 3. */
export const ROWS: number = GRID.rows;

/** The one symbol that substitutes (§8.3), read from the data and never named in code. */
export const WILD: string = (() => {
  const wilds = SYMBOLS.filter((s) => s.substitutes);
  if (wilds.length !== 1) {
    throw new Error(`slot-service: symbols.json declares ${String(wilds.length)} substituting symbols; §8.3 scores a line with exactly one.`);
  }
  return wilds[0].id;
})();

// ===========================================================================
// THE FREE GAMES' RULE: the scatter, and the three counts
// ===========================================================================

/** `freeGames.json`'s four settings. The owner's numbers; there is no fifth, so nothing caps a feature (Q5). */
export interface FreeGamesRule {
  /** The symbol counted anywhere in the visible cells. */
  readonly scatter: string;
  /** This many or more start the free games, and add to them (four or five count as three, GDD D12). */
  readonly minScatters: number;
  /** Free games awarded in a base spin. */
  readonly baseAward: number;
  /** Free games added during free games. */
  readonly freeAward: number;
}

/**
 * The rule, checked against the rest of the maths. A function of its arguments, and
 * exported, only so that a test can hand it broken copies and see each refusal; the
 * service calls it once, below, on the real files.
 *
 * THE SPACING CHECK IS THE ONE THAT MATTERS MOST. Reel 1 holds TWO scatters. The
 * service counts scatters in the visible cells, and "three scatters" means three
 * reels (GDD D9) only while no window can show two of one strip. Two copies can both
 * be seen when they are fewer than `rows` positions apart, the wrap included.
 */
export function freeGamesRule(
  rule: FreeGamesRule,
  symbols: readonly SymbolEntry[],
  paytable: PaytableWire,
  strips: readonly (readonly string[])[],
  rows: number,
): FreeGamesRule {
  const fail = (why: string): never => {
    throw new Error(`slot-service: the free games' rule does not hold together: ${why}`);
  };
  const marked = symbols.filter((s) => s.scatter === true);
  if (marked.length !== 1) fail(`symbols.json marks ${String(marked.length)} symbols as the scatter, not 1 (GDD D3).`);
  const [scatter] = marked;
  if (rule.scatter !== scatter.id) fail(`freeGames.json counts '${rule.scatter}' but symbols.json marks '${scatter.id}'.`);
  if (scatter.pays || scatter.substitutes || paytable[scatter.id] !== undefined) {
    fail(`'${scatter.id}' must pay nothing and stand in for nothing (GDD D10, D11).`);
  }
  // The same bounds as the validator's FG1. The VALUES (3, 8, 5) are its FG3's to pin, not this file's.
  for (const [key, least] of [['minScatters', 1], ['baseAward', 1], ['freeAward', 0]] as const) {
    if (!Number.isSafeInteger(rule[key]) || rule[key] < least) fail(`freeGames.json's ${key} is ${JSON.stringify(rule[key])}, not a whole number from ${String(least)} up.`);
  }
  strips.forEach((strip, reel) => {
    const at = strip.flatMap((s, i) => (s === scatter.id ? [i] : []));
    at.forEach((position, k) => {
      if (at.length < 2) return;
      // To the NEXT copy going down the strip; the last one's next is the first, round the wrap.
      const gap = (at[(k + 1) % at.length] - position + strip.length) % strip.length;
      if (gap < rows) {
        fail(`reel ${String(reel + 1)} holds '${scatter.id}' twice within ${String(rows)} rows (${String(gap)} apart, from position ${String(position)}), so one window could show both (GDD D9).`);
      }
    });
  });
  return Object.freeze({ scatter: rule.scatter, minScatters: rule.minScatters, baseAward: rule.baseAward, freeAward: rule.freeAward });
}

export const FREE_GAMES: FreeGamesRule = freeGamesRule(
  {
    scatter: field<string>('freeGames.json', 'scatter'),
    minScatters: field<number>('freeGames.json', 'minScatters'),
    baseAward: field<number>('freeGames.json', 'baseAward'),
    freeAward: field<number>('freeGames.json', 'freeAward'),
  },
  SYMBOLS,
  PAYTABLE,
  STRIPS,
  ROWS,
);

// ===========================================================================
// THE PAYLOAD
// ===========================================================================

/**
 * §12.1's config, without the balance (the platform's). Frozen: it is served to
 * every caller, and this service holds no state.
 *
 * `gameData` (§19.4) is what the RULES section says about the free games (GDD D31):
 * the scatter and the three counts, so no screen ever has them typed in.
 */
export const DEFINITION: SlotDefinition = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  gameId: GAME_ID,
  grid: GRID,
  reelset: REELSETS,
  paylines: field<readonly (readonly number[])[]>('paylines.json', 'paylines'),
  paytable: PAYTABLE,
  symbols: SYMBOLS.map((s) => s.id),
  wilds: [WILD],
  betLevels: field<readonly number[]>('betLevels.json', 'betLevels'),
  defaultLevel: field<number>('betLevels.json', 'defaultLevel'),
  minPlayerLevels: field<readonly number[]>('betLevels.json', 'minPlayerLevels'),
  gameData: FREE_GAMES,
});

/** For the startup banner: what was loaded. */
export const LOADED_SUMMARY = [
  `game ${DEFINITION.gameId}`,
  `grid ${String(GRID.reels)}×${String(GRID.rows)}`,
  `strips ${STRIPS.map((s) => String(s.length)).join('/')}`,
  `${String(DEFINITION.paylines.length)} paylines`,
  `${String(DEFINITION.symbols.length)} symbols`,
  `${String(DEFINITION.betLevels.length)} bet levels`,
  `free games: ${String(FREE_GAMES.minScatters)}+ ${FREE_GAMES.scatter} give ${String(FREE_GAMES.baseAward)}, then ${String(FREE_GAMES.freeAward)} more`,
].join(' · ');

// ===========================================================================
// §9.3 — THE CEILING ASSERTION
// ===========================================================================
//
//     maxBet × lines × the largest pay  <  Number.MAX_SAFE_INTEGER
//
// Money is plain integers, exact only below that bound. All three numbers are read
// from the data, so a bigger pay or a bigger bet is caught at load, before a spin.
// It bounds ONE spin, and every free game is one spin. A whole feature has no
// ceiling (the owner's Q5); its running totals are checked in `freeGames.ts`.

/** What the assertion derived, and from where. */
export interface Ceiling {
  readonly lines: number;
  readonly maxMultiplier: number;
  readonly maxMultiplierAt: string;
  readonly maxBet: number;
  /** The largest win one spin of this maths could ever pay, in coins. */
  readonly worstWin: number;
}

export const CEILING: Ceiling = (() => {
  const lines = DEFINITION.paylines.length;
  let maxMultiplier = 0;
  let maxMultiplierAt = '(none)';
  for (const [symbol, row] of Object.entries(PAYTABLE)) {
    for (const [count, multiplier] of Object.entries(row)) {
      if (multiplier > maxMultiplier) {
        maxMultiplier = multiplier;
        maxMultiplierAt = `${symbol} × ${count}`;
      }
    }
  }
  const maxBet = Math.max(...DEFINITION.betLevels);
  const worstWin = maxBet * lines * maxMultiplier;
  if (!(worstWin < Number.MAX_SAFE_INTEGER)) {
    const n = (v: number): string => v.toLocaleString('en-US');
    throw new Error(
      `slot-service: §9.3's CEILING ASSERTION FAILED: ${n(maxBet)} (betLevels.json) × ${n(lines)} lines × ` +
        `${n(maxMultiplier)} (paytable.json, ${maxMultiplierAt}) = ${n(worstWin)}, not below ${n(Number.MAX_SAFE_INTEGER)}.\n` +
        '  Past that a win can be wrong by a coin with nothing thrown, so the service refuses to start.',
    );
  }
  return { lines, maxMultiplier, maxMultiplierAt, maxBet, worstWin };
})();

/** One line for the startup banner. */
export const CEILING_SUMMARY =
  `§9.3 ceiling, one spin · ${CEILING.maxBet.toLocaleString('en-US')} × ${String(CEILING.lines)} lines × ` +
  `${String(CEILING.maxMultiplier)} (${CEILING.maxMultiplierAt}) = ${CEILING.worstWin.toLocaleString('en-US')} ` +
  `< ${Number.MAX_SAFE_INTEGER.toLocaleString('en-US')}`;
