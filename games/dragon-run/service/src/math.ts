// games/dragon-run/service/src/math.ts — the six JSON files, READ ONCE AT LOAD,
// projected into ARCHITECTURE §12.1's shape.
//
// ---------------------------------------------------------------------------
// READ AT LOAD. ONCE. THIS IS STRUCTURAL.
// ---------------------------------------------------------------------------
//
// §5's diagram says `M -.->|read at load| S`, and the arrow is the design, not a
// performance note. Three things follow from it:
//
//   1. §13 row 11's done-when — "editing a JSON file and RESTARTING changes what
//      the endpoint returns" — only means something if NOT restarting changes
//      nothing. A service that re-read the files per request would satisfy that
//      sentence by accident while describing a different system.
//   2. §5.2's Lambda shape depends on it. A Lambda's container is reused across
//      invocations; work done at module scope happens once per cold start and is
//      free thereafter. Per-request file I/O in a handler is the thing that makes
//      a Lambda slow and the thing that makes it non-deterministic.
//   3. The maths a round was evaluated against must not be able to change
//      halfway through a round.
//
// So the projection happens HERE, at module scope, and `PROJECTION` below is a
// frozen constant. The handler reads it; nothing recomputes it.
//
// ---------------------------------------------------------------------------
// IT READS FILES; IT DOES NOT IMPORT THEM.
// ---------------------------------------------------------------------------
//
// `eslint.config.js` denies `**/games/**` to every `.ts` file in the repository,
// deny-by-default — including files that are themselves inside `games/`. A path
// handed to `readFileSync` is not a module specifier, so the import graph never
// sees a game. Same distinction step 06 drew for the asset manifest over HTTP,
// step 09's validator uses, and step 10's fixture tests use.
//
// There is a second reason here, and it is the stronger one: `import … with
// { type: 'json' }` would be resolved and CACHED by the module loader, which
// would make "restart to pick up an edit" depend on a loader's caching rules
// rather than on the process lifetime. `readFileSync` at module scope says
// exactly what it does.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { GridSize, PaytableWire, ReelSets, SlotDefinition } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

import { GAME_ID, MATH_DIR } from './config.js';

/** Read one of the six. A failure here must stop the process, not degrade it. */
function readMathFile(name: string): Record<string, unknown> {
  const path = join(MATH_DIR, name);
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    throw new Error(
      `slot-service: cannot read ${path}\n` +
        '  ARCHITECTURE §3 lists six files in a game’s math folder and §12.1 assembles the\n' +
        '  config from all of them. A missing one is not a smaller game; it is a game this\n' +
        `  service cannot describe. (${String(error)})`,
    );
  }
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch (error) {
    throw new Error(`slot-service: ${path} is not valid JSON. (${String(error)})`);
  }
}

/**
 * Pull one field out of a math file, or fail naming both the file and the field.
 *
 * The math files carry explanatory string fields — `note`, `provenance`,
 * `checkThatMustNotBeHere` — that step 09 put there on purpose. **None of them
 * crosses the wire.** Naming each field explicitly rather than spreading the
 * parsed object is what keeps that true: a new note added to a JSON file cannot
 * accidentally become part of a contract.
 */
function field<T>(file: Record<string, unknown>, name: string, fileName: string): T {
  const value = file[name];
  if (value === undefined) {
    throw new Error(`slot-service: ${fileName} has no '${name}' field.`);
  }
  return value as T;
}

const symbolsFile = readMathFile('symbols.json');
const paytableFile = readMathFile('paytable.json');
const paylinesFile = readMathFile('paylines.json');
const stripsFile = readMathFile('reelStrips.json');
const betsFile = readMathFile('betLevels.json');
const configFile = readMathFile('config.json');

/**
 * Every reelset, keyed by set name.
 *
 * A reelset is a key whose value is an ARRAY — the same rule step 09's
 * validator uses to walk the file, chosen there so that adding a `note` string
 * to the file does not invent a reelset. Restating the rule in the same words
 * rather than hardcoding `'base'` is what lets a free-spins reelset arrive as a
 * new key and reach the client with no code change (§8.1).
 */
function projectReelSets(): ReelSets {
  const out: Record<string, readonly (readonly string[])[]> = {};
  for (const [name, value] of Object.entries(stripsFile)) {
    if (name === 'schemaVersion' || !Array.isArray(value)) continue;
    out[name] = value as readonly (readonly string[])[];
  }
  if (Object.keys(out).length === 0) {
    throw new Error(
      'slot-service: reelStrips.json declares no reelset.\n' +
        '  §8.1: the file is keyed by SET name — { "base": [ … ] }.',
    );
  }
  return out;
}

/**
 * §12.1's `symbols` is a FLAT ARRAY OF IDS. `symbols.json` holds objects.
 *
 * **What is dropped: `pays` and `substitutes`** — and nothing known needs them
 * on the wire. The client does not evaluate (§12.3, and step 19's acceptance
 * test is that deleting every paytable import from the presentation folder
 * breaks nothing), so it has no use for knowing which symbol substitutes. The
 * evaluator that DOES need it runs server-side at step 14 and reads
 * `symbols.json` directly, on this side of the boundary.
 *
 * Sending them anyway would be building ahead, and it would hand the client the
 * one fact (`substitutes`) from which a browser-side evaluator could be written
 * — which is precisely what §9.1–§9.2 removed from the design.
 */
function projectSymbolIds(): readonly string[] {
  const list = field<{ id: string }[]>(symbolsFile, 'symbols', 'symbols.json');
  return list.map((s) => s.id);
}

/**
 * The whole payload except the balance.
 *
 * Frozen because it is served to every caller: a handler that could mutate it
 * would be a handler with state, and §5.2 says this service has none. Frozen
 * one level — deep-freezing the strips and the paytable would walk several
 * thousand entries at every cold start to guard against a mutation the handler
 * never attempts, and `JSON.stringify` does not mutate.
 */
export const DEFINITION: SlotDefinition = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  gameId: GAME_ID,
  grid: field<GridSize>(configFile, 'grid', 'config.json'),
  reelset: projectReelSets(),
  paylines: field<readonly (readonly number[])[]>(paylinesFile, 'paylines', 'paylines.json'),
  paytable: field<PaytableWire>(paytableFile, 'paytable', 'paytable.json'),
  symbols: projectSymbolIds(),
  betLevels: field<readonly number[]>(betsFile, 'betLevels', 'betLevels.json'),
  defaultLevel: field<number>(betsFile, 'defaultLevel', 'betLevels.json'),
});

/** For the wrapper's startup log — the one place that reports what was loaded. */
export const LOADED_SUMMARY = [
  `game ${DEFINITION.gameId}`,
  `grid ${String(DEFINITION.grid.reels)}×${String(DEFINITION.grid.rows)}`,
  `reelsets ${Object.keys(DEFINITION.reelset).join(', ')}`,
  `${String(DEFINITION.paylines.length)} paylines`,
  `${String(DEFINITION.symbols.length)} symbols`,
  `${String(DEFINITION.betLevels.length)} bet levels`,
].join(' · ');
