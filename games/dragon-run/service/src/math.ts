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

// ===========================================================================
// WHAT THE EVALUATOR NEEDS AND THE WIRE DOES NOT CARRY (step 14)
// ===========================================================================
//
// `DEFINITION` above is the PAYLOAD — §12.1's projection, deliberately lossy.
// Step 11 dropped `symbols.json`'s `pays`/`substitutes` flags from it and wrote
// down why: "the evaluator that DOES need it runs server-side at step 14 and
// reads symbols.json directly, on this side of the boundary." This is that step,
// and these two exports are that sentence being cashed. Both are read from the
// SAME parsed files above — nothing is re-read — so the payload and the
// evaluator cannot be looking at different maths.

/**
 * The one symbol that substitutes (§8.3). `"WILD"` in Dragon Run.
 *
 * **Read from the data, never typed as a literal.** `@rfs/math-engine`'s
 * `evaluateSpin` takes `wild` as an argument precisely so that no shared module
 * names one game's symbol (§4: "any `if` in the kernel naming a game or a
 * feature is a bug"). Hardcoding `'WILD'` here would move that bug one file
 * outward rather than removing it, and it would silently diverge the day a game
 * calls its wild something else.
 *
 * It fails at LOAD, not at spin time, if the file does not declare exactly one
 * substituting symbol: a machine with two wilds or none is not a machine whose
 * lines can be scored (§8.3 depends on there being exactly one candidate
 * combination per line), and the same rule is already checked by step 09's
 * validator — which the startup gate runs before this module is even imported.
 * The duplication is deliberate: the gate proves the FILES are sane, this proves
 * the PROJECTION read them the way the gate did.
 */
export const WILD: string = (() => {
  const list = field<{ id: string; pays: boolean; substitutes: boolean }[]>(
    symbolsFile,
    'symbols',
    'symbols.json',
  );
  const subs = list.filter((s) => s.substitutes);
  if (subs.length !== 1) {
    throw new Error(
      `slot-service: symbols.json declares ${String(subs.length)} substituting symbols.\n` +
        '  §8.3 scores a line from the symbol on reel 1 and substitutes exactly one id for it.\n' +
        '  With none, nothing ever substitutes; with two, a line has more than one reading and\n' +
        '  ERRATA §6.2 deleted the question of which to pay rather than answering it.',
    );
  }
  return subs[0].id;
})();

/**
 * The five strips this service spins, in reel order.
 *
 * **IT REFUSES RATHER THAN GUESSES WHEN THERE ARE TWO REELSETS** — the same
 * ruling `SlotModel.gridAt` took on the client at step 13, for the same reason.
 * §8.1 keys `reelStrips.json` by set name so that a free-spins reelset later is
 * a new key; §12.2's `SpinResult` carries `reelStops` and **no set name**. So
 * the day a second reelset exists, a payload of five offsets stops identifying a
 * screen, and something has to say which set they index. Picking `base` here
 * would answer that question silently, in the wrong file, at the wrong step.
 *
 * It fails at LOAD for the same reason `WILD` does: a service that cannot decide
 * which reels it spins should refuse to start, not refuse a player's spin.
 */
export const STRIPS: readonly (readonly string[])[] = (() => {
  const names = Object.keys(DEFINITION.reelset);
  if (names.length !== 1) {
    throw new Error(
      `slot-service: reelStrips.json declares ${String(names.length)} reelsets ` +
        `(${names.join(', ')}), and a spin has to be rolled on one of them.\n` +
        '  §12.2’s SpinResult carries reelStops and NO reelset name, so a second set means\n' +
        '  the payload can no longer say which screen it describes. That is a contract change\n' +
        '  and a decision for the step that adds free spins — not a default picked here.',
    );
  }
  return DEFINITION.reelset[names[0]];
})();

/** The grid height, from `config.json`. One name, so `spin.ts` holds no literal 3. */
export const ROWS: number = DEFINITION.grid.rows;
