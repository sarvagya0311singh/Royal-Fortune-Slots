// tools/sim/maths.ts — one game's maths, read from its math folder as DATA, in the shape both of the
// simulator's methods take.
//
// Today: reads games/<game>/math/*.json for Synth Run, and makes in-memory copies with one pay
// changed (`withPay`), which is how the report proves its check can fail without touching a file.
// Later: Viking Raid's math folder through the same function (VR-2).
//
// IT READS FILES; IT DOES NOT IMPORT THEM. eslint.config.js denies any import that reaches into
// games/, and a path handed to readFileSync is not an import: the rule step 09's validator and the
// slot service's own math.ts follow. It projects the files the way the slot service does
// (games/synth-run/service/src/math.ts): the one reelset, the grid's rows, the paylines in order,
// the paytable as written, and the single symbol whose `substitutes` is true as the wild. It is a
// second reader of the same files, not a copy of the service's code: the service is the backend's
// and is not importable from here (Q15 "a").

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** `paytable[symbol][count]`: the full line win as a multiple of the TOTAL bet (§8.5). */
export type PaytableData = Readonly<Record<string, Readonly<Record<string, number>>>>;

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
 * second (Viking Raid's free games, VR-2), not a default picked here.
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

  const list = need<{ id: string; substitutes: boolean }[]>(symbols, 'symbols', 'symbols.json');
  const wilds = list.filter((s) => s.substitutes).map((s) => s.id);
  if (wilds.length !== 1) {
    throw new Error(`sim: symbols.json declares ${String(wilds.length)} substituting symbols, not 1.`);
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
  const paytable: Record<string, Record<string, number>> = {};
  for (const [s, r] of Object.entries(maths.paytable)) paytable[s] = { ...r };
  paytable[symbol][String(count)] = value;
  return {
    ...maths,
    source: `${maths.source} (in memory: ${symbol} × ${String(count)} = ${String(value)})`,
    paytable,
  };
}
