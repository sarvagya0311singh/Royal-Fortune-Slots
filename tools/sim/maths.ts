// tools/sim/maths.ts — one game's maths, read from its math folder as DATA, in the shape both of the
// simulator's methods take.
//
// Today: reads games/<game>/math/*.json for Synth Run, and makes in-memory copies with one pay
// changed (`withPay`), which is how the report proves its check can fail without touching a file.
// Since step 85 it also owns the simulator's UNIT, hundredths of the total bet (`HUNDREDTHS`,
// `payInHundredths`), because that is where a pay is read: decimal pays (Q39 b) enter here.
// Since VR-2 (step 88) it also reads Viking Raid's folder through the same function: the symbol
// symbols.json marks `"scatter": true` and the free-games rule in `freeGames.json`, both optional so
// that Synth Run's folder (which has neither) loads into exactly the object it did before, and
// `withFreeAward`, the free games' in-memory can-fail copy.
//
// IT READS FILES; IT DOES NOT IMPORT THEM. eslint.config.js denies any import that reaches into
// games/, and a path handed to readFileSync is not an import: the rule step 09's validator and the
// slot service's own math.ts follow. It projects the files the way the slot service does
// (games/synth-run/service/src/math.ts): the one reelset, the grid's rows, the paylines in order,
// the paytable as written, and the single symbol whose `substitutes` is true as the wild. It is a
// second reader of the same files, not a copy of the service's code: the service is the backend's
// and is not importable from here (Q15 "a").

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * `paytable[symbol][count]`: the full line win as a multiplier of the TOTAL bet (§8.5), written as
 * it reads. Since step 85 (the owner's Q36 b, Q39 b) it may be a DECIMAL: 0.1 is a tenth of the
 * total bet. Until then every pay was a whole number.
 */
export type PaytableData = Readonly<Record<string, Readonly<Record<string, number>>>>;

/**
 * THE SIMULATOR'S UNIT (step 85): every win is counted in HUNDREDTHS of the total bet, so a pay of
 * 0.1× is 10, 2.3× is 230 and 50× is 5,000. Hundredths are the finest unit the owner's 0.1× and
 * 0.2× need (Q39 b), and they keep every count, sum and fraction a whole number (exact in BigInt),
 * as whole multiples did before. Everything PRINTED is converted back to × the total bet.
 */
export const HUNDREDTHS = 100;

/**
 * One pay as whole hundredths of the total bet: `Math.round(pay × 100)`, which removes the float
 * error of a decimal (2.3 × 100 = 229.99999999999997 in JavaScript, so 230). REFUSES, naming the
 * pay, anything that is not a hundredth exactly (0.125×, 0.001×): the simulator would have to round
 * it, and a rounded pay is not the pay in the file. Also refuses a negative or non-finite pay.
 * `what` names the pay in the message, for example "PIC1 × 5".
 */
export function payInHundredths(pay: number, what: string): number {
  if (typeof pay !== 'number' || !Number.isFinite(pay) || pay < 0) {
    throw new Error(`sim: pay ${what} = ${String(pay)} is not a pay (a number, zero or more).`);
  }
  const h = Math.round(pay * HUNDREDTHS);
  if (!Number.isSafeInteger(h) || Math.abs(pay * HUNDREDTHS - h) > 1e-9) {
    throw new Error(
      `sim: pay ${what} = ${String(pay)} is finer than a hundredth of the total bet (0.01×).\n` +
        '  The simulator counts every win in whole hundredths of the total bet (step 85, Q39 b);\n' +
        '  it refuses a pay it would have to round rather than measure a different game.',
    );
  }
  return h;
}

/** The largest single pay in `paytable`, in hundredths of the total bet (sizes a histogram). */
export function maxPayInHundredths(paytable: PaytableData): number {
  let max = 0;
  for (const [symbol, row] of Object.entries(paytable)) {
    for (const [count, pay] of Object.entries(row)) max = Math.max(max, payInHundredths(pay, `${symbol} × ${count}`));
  }
  return max;
}

/**
 * A game's FREE GAMES (VR-2, step 88), read from its math folder's `freeGames.json`: `minScatters`
 * or more scatters visible anywhere in a BASE spin award `baseAward` free games; the same during free
 * games award `freeAward` more, with no cap (the owner's Q5). Free games use the same reels, the
 * trigger's bet and no multiplier, and pay their line wins exactly as a base spin (Viking Raid's GDD
 * D12-D16), so nothing else needs describing. Synth Run has none and never will (GDD §2.1 row 14).
 */
export interface FreeGamesRule {
  /** The symbol id that counts; the same symbol symbols.json marks `"scatter": true`. */
  readonly scatter: string;
  /** Scatters visible in the 15 cells (at most one per reel) that trigger: 3. */
  readonly minScatters: number;
  /** Free games awarded by a trigger in a BASE spin: 8. */
  readonly baseAward: number;
  /** Free games added by a trigger DURING free games (a retrigger): 5. */
  readonly freeAward: number;
}

/** Everything the simulator needs about one game's maths. Every field is plain data. */
export interface GameMaths {
  /** Where it was read from, for the report. "(in memory)" for a test's toy or a changed copy. */
  readonly source: string;
  /** One strip per reel, in reel order: the game's single reelset. */
  readonly strips: readonly (readonly string[])[];
  /** The grid height: how many consecutive symbols a reel shows (§8.2). */
  readonly rows: number;
  /** One row index per reel, per line; `paylines[0]` is line 1 (§8.4). */
  readonly paylines: readonly (readonly number[])[];
  readonly paytable: PaytableData;
  /** The one substituting symbol (§8.3). */
  readonly wild: string;
  /** The bet ladder. RTP does not depend on it (§8.5); the Monte Carlo stakes one of them. */
  readonly betLevels: readonly number[];
  readonly defaultLevel: number;
  /**
   * VR-2: the one symbol symbols.json marks `"scatter": true`, if any. It pays nothing, is never a
   * wild and is never stood in for: a line it leads pays nothing, and it ends every other run.
   * ABSENT for Synth Run (its files predate the marker), so Synth Run's object is as before.
   */
  readonly scatter?: string;
  /** VR-2: the free-games rule from `freeGames.json`, if the game has one. Absent for Synth Run. */
  readonly freeGames?: FreeGamesRule;
}

function readJson(dir: string, name: string): Record<string, unknown> {
  const path = join(dir, name);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

function need<T>(file: Record<string, unknown>, field: string, name: string): T {
  const value = file[field];
  if (value === undefined) throw new Error(`sim: ${name} has no '${field}' field.`);
  return value as T;
}

/**
 * Read one game's math folder. Refuses a folder with more than one reelset, as the slot service
 * does: a spin is rolled on ONE set, and choosing which is a decision for the step that adds a
 * second, not a default picked here. (Viking Raid's free games spin the base set, GDD D14 a, so
 * VR-2 did not need a second.)
 */
export function loadGameMaths(mathDir: string): GameMaths {
  const symbols = readJson(mathDir, 'symbols.json');
  const paytable = readJson(mathDir, 'paytable.json');
  const paylines = readJson(mathDir, 'paylines.json');
  const strips = readJson(mathDir, 'reelStrips.json');
  const bets = readJson(mathDir, 'betLevels.json');
  const config = readJson(mathDir, 'config.json');

  const sets = Object.entries(strips).filter(
    ([name, value]) => name !== 'schemaVersion' && Array.isArray(value),
  );
  if (sets.length !== 1) {
    throw new Error(
      `sim: ${mathDir}/reelStrips.json has ${String(sets.length)} reelsets ` +
        `(${sets.map(([n]) => n).join(', ')}); this simulator rolls exactly one.`,
    );
  }

  const list = need<{ id: string; pays: boolean; substitutes: boolean; scatter?: boolean }[]>(symbols, 'symbols', 'symbols.json');
  const wilds = list.filter((s) => s.substitutes).map((s) => s.id);
  if (wilds.length !== 1) {
    throw new Error(`sim: symbols.json declares ${String(wilds.length)} substituting symbols, not 1.`);
  }

  // VR-2: the scatter marker (absent on every Synth Run symbol, which reads as "not a scatter") and
  // the free-games file (absent for Synth Run). Both are refused when they disagree, because the
  // simulator would otherwise measure a game the files do not describe.
  const scatters = list.filter((s) => s.scatter === true);
  if (scatters.length > 1) {
    throw new Error(`sim: symbols.json marks ${String(scatters.length)} symbols as the scatter, not at most 1.`);
  }
  const scatter = scatters[0];
  if (scatter !== undefined && (scatter.pays || scatter.substitutes)) {
    throw new Error(`sim: the scatter '${scatter.id}' must neither pay on a line nor substitute (GDD D10, D11).`);
  }
  if (scatter !== undefined && Object.hasOwn(need<PaytableData>(paytable, 'paytable', 'paytable.json'), scatter.id)) {
    throw new Error(`sim: the scatter '${scatter.id}' has a paytable row; a scatter pays nothing (GDD D10).`);
  }
  let freeGames: FreeGamesRule | undefined;
  if (existsSync(join(mathDir, 'freeGames.json'))) {
    freeGames = readFreeGames(readJson(mathDir, 'freeGames.json'), scatter?.id);
  }

  return {
    source: mathDir,
    strips: sets[0][1] as string[][],
    rows: need<{ rows: number }>(config, 'grid', 'config.json').rows,
    paylines: need<number[][]>(paylines, 'paylines', 'paylines.json'),
    paytable: need<PaytableData>(paytable, 'paytable', 'paytable.json'),
    wild: wilds[0],
    betLevels: need<number[]>(bets, 'betLevels', 'betLevels.json'),
    defaultLevel: need<number>(bets, 'defaultLevel', 'betLevels.json'),
    // Only when present, so Synth Run's object has exactly the fields it had before VR-2.
    ...(scatter === undefined ? {} : { scatter: scatter.id }),
    ...(freeGames === undefined ? {} : { freeGames }),
  };
}

/**
 * `freeGames.json`, checked as far as the simulator depends on it: the scatter it names is the one
 * symbols.json marks, and the counts are whole numbers in range. (The lead's validator is where the
 * full rules will live; this only refuses what would make a measurement wrong.)
 */
function readFreeGames(file: Record<string, unknown>, markedScatter: string | undefined): FreeGamesRule {
  const rule: FreeGamesRule = {
    scatter: need<string>(file, 'scatter', 'freeGames.json'),
    minScatters: need<number>(file, 'minScatters', 'freeGames.json'),
    baseAward: need<number>(file, 'baseAward', 'freeGames.json'),
    freeAward: need<number>(file, 'freeAward', 'freeGames.json'),
  };
  if (rule.scatter !== markedScatter) {
    throw new Error(
      `sim: freeGames.json names '${rule.scatter}' as the scatter, but symbols.json marks ` +
        `${markedScatter === undefined ? 'no symbol' : `'${markedScatter}'`}; the two must agree.`,
    );
  }
  for (const [field, v, min] of [
    ['minScatters', rule.minScatters, 1],
    ['baseAward', rule.baseAward, 1],
    ['freeAward', rule.freeAward, 0],
  ] as const) {
    if (!Number.isSafeInteger(v) || v < min) throw new Error(`sim: freeGames.json ${field} = ${String(v)} is not a whole number ≥ ${String(min)}.`);
  }
  return rule;
}

/**
 * VR-2's can-fail proof for the free games: an IN-MEMORY copy with the RETRIGGER award changed (5 →
 * another number). The file is never touched. Both methods must move together on it.
 */
export function withFreeAward(maths: GameMaths, freeAward: number): GameMaths {
  if (maths.freeGames === undefined) throw new Error('sim: this game has no free games to change.');
  if (!Number.isSafeInteger(freeAward) || freeAward < 0) throw new Error(`sim: a retrigger award of ${String(freeAward)} is not a count.`);
  return {
    ...maths,
    source: `${maths.source} (in memory: retrigger award = ${String(freeAward)})`,
    freeGames: { ...maths.freeGames, freeAward },
  };
}

/**
 * An IN-MEMORY copy of `maths` with exactly one pay changed. The file on disk is never touched:
 * this is how the report shows that its PASS line can fail (P6: Synth Run's maths is measured, not
 * tuned, so no file under games/synth-run/math may change).
 */
export function withPay(maths: GameMaths, symbol: string, count: number, value: number): GameMaths {
  const row = maths.paytable[symbol];
  if (row === undefined || row[String(count)] === undefined) {
    throw new Error(`sim: the paytable has no entry ${symbol} × ${String(count)} to change.`);
  }
  // Step 85: the new value may be a decimal (0.1); refused here, at once, if finer than 0.01×.
  payInHundredths(value, `${symbol} × ${String(count)}`);
  const paytable: Record<string, Record<string, number>> = {};
  for (const [s, r] of Object.entries(maths.paytable)) paytable[s] = { ...r };
  paytable[symbol][String(count)] = value;
  return {
    ...maths,
    source: `${maths.source} (in memory: ${symbol} × ${String(count)} = ${String(value)})`,
    paytable,
  };
}
