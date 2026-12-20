// ---------------------------------------------------------------------------
// tools/math-validate — the checker for a game's math folder (`games/<id>/math/`; every game with no argument, step 88).
//
// WHAT IT IS. A program that reads the six JSON files in a game's math folder
// and refuses the ones that break a rule. It is run by `pnpm math:validate`.
//
// WHAT IT IS NOT, and this is the line that matters most:
//
//     IT EVALUATES NOTHING.
//
// There is no window(), no readLine(), no evaluateSpin(), no wild
// substitution, no line scoring and no RNG anywhere in this file. Those are
// `packages/math-engine`, step 10. This program reads strips; it must never
// spin them. The day it grows a function that decides what a grid paid, the
// repository has two evaluators free to disagree, and the one nobody runs is
// the one that will be wrong.
//
// WHY IT LIVES IN `tools/`. Three reasons, in order of weight:
//   1. `tools/` is already the home of exactly this kind of program —
//      `tools/assetgen/verify.py` checks the ASSET data the same way this
//      checks the MATH data. Same job, same place, and the pair is now
//      discoverable as a pair.
//   2. `games/*/math/**` belongs to the mathematician in the ownership map
//      (ARCHITECTURE §3). A checker that lived inside the folder it checks
//      would be owned by the person whose work it exists to catch.
//   3. `packages/` is for code that ships or is imported. Nothing imports
//      this; it is a command.
//
// WHY IT READS FILES AND NEVER IMPORTS THEM. `import … from '…/games/…'` is a
// TIER VIOLATION — the ESLint rule in `eslint.config.js` denies `**/games/**`
// to every .ts file in the repository, deny-by-default, no exceptions yet.
// This program uses `readFileSync` with a path, which is a path and not a
// module specifier, so the import graph never sees a game. Same distinction
// step 06 made when it fetched a game's asset manifest over HTTP. There is a
// second, independent reason: a validator that imported its subject could not
// report "this file is not valid JSON", because it would have died loading it.
//
// WHY NO SCHEMA LIBRARY (ajv, zod, valibot). THE DELIVERABLE IS THE ERROR
// MESSAGE. ARCHITECTURE §13's done-when for this step is about what this
// program SAYS when it rejects a wild planted in strip 1, and a JSON-Schema
// validator would say:
//
//     data/base/0/12 must NOT be equal to one of the allowed values
//
// which is true, useless, and — worse — says nothing about WHY reel 1 may not
// hold a wild. The rule is load-bearing: it is what guarantees exactly one
// reading per payline (§8.3). A message that does not carry that reason lets
// the next person "fix" the data by planting the wild somewhere the schema
// does not look. Half these rules are not schema at all — "the symbol that
// substitutes must not pay", "a paytable row must ascend with count" — and
// would need custom keywords or refinements anyway, i.e. hand-written checks
// with a library wrapped around them. This is the same reasoning that put bare
// `node:http` under the platform service and a ~60-line router in the client:
// a dependency earns its place by replacing something, and here it would
// replace clear sentences with generic ones.
//
// HOW IT REPORTS. It collects every failure and prints them all, rather than
// throwing on the first. One run tells you everything that is wrong with the
// data; a fail-fast checker makes you run it once per mistake. Exit code is 1
// if anything failed, 0 otherwise.
// ---------------------------------------------------------------------------

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

/**
 * The folder to check. One optional argument so a second game needs no edit.
 *
 * `resolve`, NOT `join` — and this was a real bug, found by the step's own
 * watched-failure runs rather than by reading the code. `join(REPO, '/abs/path')`
 * CONCATENATES; it does not treat the absolute argument as absolute. The
 * validator then looked for the six files inside the repo under a mangled path,
 * found none, and reported six confident "this file is missing" failures about
 * files that were sitting there. A checker that reports a wrong reason is worse
 * than one that crashes, so it is worth the sentence: `resolve` returns the
 * argument unchanged when it is already absolute.
 */
/*
 * STEP 88 · WITH NO ARGUMENT, EVERY GAME. `pnpm math:validate` used to check
 * only `games/synth-run/math`; a second game (Viking Raid, VR-2) would then have
 * been checked only by whoever remembered to type its path. Now no argument
 * means "every `games/<id>/math` folder", each validated by this same program
 * in its own child process (the rules below are top-level code with module
 * state, written for one folder; a child per folder keeps them that way), and
 * the exit code is 1 if any folder fails. With a path it behaves exactly as
 * before: the slot service's start gate and `pnpm deploy` always pass one.
 */
if (process.argv[2] === undefined) {
  const gamesDir = join(REPO, 'games');
  const folders = readdirSync(gamesDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(gamesDir, d.name, 'math')))
    .map((d) => join('games', d.name, 'math'))
    .sort();
  let worst = 0;
  for (const folder of folders) {
    const child = spawnSync(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), folder], {
      cwd: REPO,
      stdio: 'inherit',
    });
    worst = Math.max(worst, child.status ?? 1);
  }
  console.log(`math-validate · ${folders.length} game folder(s): ${folders.join(', ')} · ${worst === 0 ? 'all pass' : 'FAILED (above)'}`);
  process.exit(worst);
}

const MATH_DIR = resolve(REPO, process.argv[2]);

const SCHEMA_VERSION = 1;

// --- failure collection ----------------------------------------------------

interface Failure {
  rule: string;
  where: string;
  message: string;
}

const failures: Failure[] = [];
const passed: string[] = [];

/**
 * At most this many failures are PRINTED per rule; the rest are counted.
 *
 * Found by running it, not by designing it. Changing `grid.reels` from 5 to 6
 * breaks one thing — the grid — and produced FIFTY identical L2 messages plus
 * three L5s, burying the three other deliberate edits in the same run. A
 * checker that prints fifty lines for one mistake has the same defect as one
 * that stops at the first: you cannot see what is wrong. Three is enough to
 * show that it is a pattern rather than a one-off, and the suppressed count is
 * always printed so nothing is silently hidden.
 */
const MAX_PER_RULE = 3;
const suppressed = new Map<string, number>();

/**
 * `check` is the whole reporting mechanism. `message` is a SENTENCE, present
 * tense, naming the rule and the reason — not "expected X got Y". It is only
 * built when the check fails, so an explanation can be as long as it needs to
 * be without costing anything on a clean run.
 */
function check(rule: string, where: string, ok: boolean, message: () => string): boolean {
  if (ok) {
    if (!passed.includes(rule)) passed.push(rule);
    return true;
  }
  const shown = failures.filter((f) => f.rule === rule).length;
  if (shown < MAX_PER_RULE) failures.push({ rule, where, message: message() });
  else suppressed.set(rule, (suppressed.get(rule) ?? 0) + 1);
  return false;
}

// --- reading ---------------------------------------------------------------

/**
 * Reads one file. A missing or malformed file is a failure like any other and
 * returns `null`, so the remaining rules can still run against the files that
 * did load — you find out about all six problems at once, not one per run.
 */
function readJson(name: string): unknown | null {
  const path = join(MATH_DIR, name);
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    failures.push({
      rule: 'F1 · the six files exist',
      where: name,
      message:
        `\`${relative(REPO, path)}\` is missing. ARCHITECTURE §3 lists six files in a game's ` +
        `math folder — reelStrips, paylines, paytable, betLevels, symbols, config — and §12.1 ` +
        `assembles SlotConfig from all six. A missing one is not a smaller game; it is a game ` +
        `the slot service cannot describe.`,
    });
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch (e) {
    failures.push({
      rule: 'F1 · the six files exist',
      where: name,
      message: `\`${relative(REPO, path)}\` is not valid JSON: ${(e as Error).message}`,
    });
    return null;
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
/** STEP 85: a paytable value — any finite number above zero, a decimal included (Q36 b, Q39 b). */
const isPay = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

const symbolsFile = readJson('symbols.json');
const paytableFile = readJson('paytable.json');
const paylinesFile = readJson('paylines.json');
const stripsFile = readJson('reelStrips.json');
const betsFile = readJson('betLevels.json');
const configFile = readJson('config.json');

// `readJson` only ever reports failures, so F1 has to be registered as CHECKED
// when it passes — a rule that is invisible on a clean run is a rule nobody can
// confirm ran at all, which is the failure mode `verify.py` and the ten-lap
// hash both had to be rescued from earlier in this project.
check(
  'F1 · all six files exist and parse',
  'games/*/math',
  failures.length === 0,
  () => '',
);

// --- F · every file carries schemaVersion, from the first version -----------

for (const [name, file] of [
  ['symbols.json', symbolsFile],
  ['paytable.json', paytableFile],
  ['paylines.json', paylinesFile],
  ['reelStrips.json', stripsFile],
  ['betLevels.json', betsFile],
  ['config.json', configFile],
] as const) {
  if (file === null) continue;
  check(
    'F2 · every file declares schemaVersion',
    name,
    isObj(file) && file.schemaVersion === SCHEMA_VERSION,
    () =>
      `\`${name}\` does not declare \`"schemaVersion": ${SCHEMA_VERSION}\` (found ` +
      `${isObj(file) ? JSON.stringify(file.schemaVersion) : 'a non-object'}). ` +
      `ARCHITECTURE §12.2's closing line: versioning goes on before there are any consumers, ` +
      `because adding it to a contract that already has live ones is the miserable kind of ` +
      `change. It costs one integer today.`,
  );
}

// --- SYMBOLS · the authority on what a symbol is ----------------------------

interface Symbol_ {
  id: string;
  pays: boolean;
  substitutes: boolean;
  /** STEP 88 (VR-2): optional; absent = false. Synth Run's file has none. Checked by S6–S7. */
  scatter?: unknown;
}

const symbols: Symbol_[] = [];
let symbolIds = new Set<string>();

if (isObj(symbolsFile)) {
  const raw = symbolsFile.symbols;
  if (
    check(
      'S1 · symbols.json holds a list of symbols',
      'symbols.json',
      Array.isArray(raw) && raw.length > 0,
      () => `\`symbols.json\` has no \`symbols\` array. It is the authority every other file in this folder names symbols against; without it nothing else can be checked.`,
    )
  ) {
    const list = raw as unknown[];
    check(
      'S2 · every symbol declares id, pays and substitutes',
      'symbols.json',
      list.every(
        (s) =>
          isObj(s) &&
          typeof s.id === 'string' &&
          s.id.length > 0 &&
          typeof s.pays === 'boolean' &&
          typeof s.substitutes === 'boolean',
      ),
      () =>
        `Every entry in \`symbols\` needs a non-empty string \`id\` and boolean \`pays\` and ` +
        `\`substitutes\`. Those two booleans are the DATA form of §8.3 — they exist so the ` +
        `wild rule can be checked rather than remembered — and an entry missing one is a ` +
        `symbol whose paying behaviour nothing can verify. ` +
        `Offenders: ${JSON.stringify(list.filter((s) => !(isObj(s) && typeof s.id === 'string' && typeof s.pays === 'boolean' && typeof s.substitutes === 'boolean')))}`,
    );
    for (const s of list) if (isObj(s) && typeof s.id === 'string') symbols.push(s as unknown as Symbol_);

    const ids = symbols.map((s) => s.id);
    symbolIds = new Set(ids);
    check(
      'S3 · symbol ids are unique',
      'symbols.json',
      symbolIds.size === ids.length,
      () =>
        `Duplicate symbol id(s): ${[...new Set(ids.filter((v, i) => ids.indexOf(v) !== i))].join(', ')}. ` +
        `Ids are how the strips, the paytable and the payload all name the same thing (design ` +
        `brief §2, "a string id and never an array index"); two entries under one id means the ` +
        `paytable row that wins is whichever the reader happens to reach first.`,
    );

    const subs = symbols.filter((s) => s.substitutes);
    check(
      'S4 · exactly one symbol substitutes',
      'symbols.json',
      subs.length === 1,
      () =>
        `${subs.length} symbols are marked \`"substitutes": true\` (${subs.map((s) => s.id).join(', ') || 'none'}). ` +
        `Synth Run has exactly one substitute, WILD (design brief §2, listed unchanged in the ` +
        `errata). More than one is a second wild nobody designed; none means §8.3's ` +
        `substitution has nothing to substitute.`,
    );
    for (const s of subs) {
      check(
        'S5 · the symbol that substitutes never pays',
        'symbols.json',
        s.pays === false,
        () =>
          `\`${s.id}\` is marked \`"substitutes": true\` AND \`"pays": true\`. ARCHITECTURE §8.3: ` +
          `WILD substitutes for any of the nine paying symbols and NEVER PAYS ON ITS OWN. A wild ` +
          `that pays is a line that can be read two ways — as a run of the wild and as a run of ` +
          `whatever it stands in for — which is precisely the ambiguity design brief rev 2 §6.2 ` +
          `debated and the errata deleted.`,
      );
    }
  }
}

const paying = symbols.filter((s) => s.pays).map((s) => s.id);
const nonPaying = symbols.filter((s) => !s.pays).map((s) => s.id);
const wildId = symbols.find((s) => s.substitutes)?.id ?? 'WILD';

// --- CONFIG · the grid ------------------------------------------------------

let reels = 0;
let rows = 0;

if (isObj(configFile)) {
  const grid = configFile.grid;
  if (
    check(
      'G1 · config.json declares a grid of positive integers',
      'config.json',
      isObj(grid) && isInt(grid.reels) && isInt(grid.rows) && (grid.reels as number) > 0 && (grid.rows as number) > 0,
      () =>
        `\`config.json\` needs \`"grid": { "reels": <positive integer>, "rows": <positive integer> }\` ` +
        `(found ${JSON.stringify(grid)}). The grid is the shape every other file in this folder is ` +
        `cut to — a payline has \`reels\` entries and a spin reads \`rows\` symbols from each strip ` +
        `(§8.2) — so with no grid there is nothing to check the other files against.`,
    )
  ) {
    reels = (grid as Record<string, number>).reels;
    rows = (grid as Record<string, number>).rows;
  }
}

// --- PAYLINES ---------------------------------------------------------------

let paylines: number[][] = [];

if (isObj(paylinesFile)) {
  const raw = paylinesFile.paylines;
  if (
    check(
      'L1 · paylines.json holds exactly 50 paylines',
      'paylines.json',
      Array.isArray(raw) && raw.length === 50,
      () =>
        `Found ${Array.isArray(raw) ? raw.length : 'no'} paylines; Synth Run has FIFTY FIXED ` +
        `paylines (§8.4, Appendix A). The count is not cosmetic: it is one of the two numbers in ` +
        `§9.3's ceiling assertion (50 lines × 8 for PIC1 five-of-a-kind = a 400× cap since step 86; ` +
        `2,500× while PIC1 × 5 was 50), and ` +
        `every line is always staked, so changing it changes what a bet buys.`,
    )
  ) {
    paylines = raw as number[][];
  }

  paylines.forEach((line, i) => {
    check(
      'L2 · every payline has one entry per reel',
      'paylines.json',
      Array.isArray(line) && reels > 0 && line.length === reels,
      () =>
        `Line ${i + 1} has ${Array.isArray(line) ? line.length : 'no'} entries; config.json says ` +
        `the grid is ${reels} reels wide, so a payline is ${reels} row indices, one per reel. A ` +
        `short line would be scored against a reel it does not name.`,
    );
    check(
      'L3 · every payline entry is a row index on the grid',
      'paylines.json',
      Array.isArray(line) && rows > 0 && line.every((v) => isInt(v) && v >= 0 && v < rows),
      () =>
        `Line ${i + 1} is ${JSON.stringify(line)}; config.json says the grid has ${rows} rows, so ` +
        `every entry must be an integer in 0..${rows - 1} (row 0 = top, §8.4). A value outside ` +
        `that range points at a cell the reels never render.`,
    );
  });

  const seen = new Map<string, number>();
  paylines.forEach((line, i) => {
    const key = JSON.stringify(line);
    const first = seen.get(key);
    if (first === undefined) seen.set(key, i + 1);
    else
      check(
        'L4 · no two paylines are the same',
        'paylines.json',
        false,
        () =>
          `Line ${i + 1} is identical to line ${first}: ${key}. A duplicated line is not a ` +
          `harmless copy — every line is staked, so the same shape pays twice on the same cells ` +
          `and the player is charged for one line and paid for two. This is exactly the defect ` +
          `the owner's reference sheet had at positions 14 and 15.`,
      );
  });
  check('L4 · no two paylines are the same', 'paylines.json', true, () => '');

  if (paylines.length >= 3 && rows === 3) {
    const straight = (r: number) => Array.from({ length: reels }, () => r);
    const want: [number, number[]][] = [
      [1, straight(1)],
      [2, straight(0)],
      [3, straight(2)],
    ];
    for (const [n, expect] of want) {
      check(
        'L5 · lines 1, 2 and 3 are the middle, top and bottom rows',
        'paylines.json',
        JSON.stringify(paylines[n - 1]) === JSON.stringify(expect),
        () =>
          `Line ${n} is ${JSON.stringify(paylines[n - 1])}; it must be ${JSON.stringify(expect)}. ` +
          `§8.4 and ERRATA §6.1: line 1 is the MIDDLE row, line 2 the top, line 3 the bottom — ` +
          `the standard slot convention and what the owner's reference sheet shows. Design brief ` +
          `rev 2 had line 1 as the top row and was corrected.`,
      );
    }
  }
}

// --- REEL STRIPS ------------------------------------------------------------

const reelsets: [string, string[][]][] = [];

if (isObj(stripsFile)) {
  for (const [name, value] of Object.entries(stripsFile)) {
    if (name === 'schemaVersion' || !Array.isArray(value)) continue;
    reelsets.push([name, value as string[][]]);
  }
  check(
    'R1 · reelStrips.json holds at least one reelset',
    'reelStrips.json',
    reelsets.length > 0,
    () =>
      `No reelset found. §8.1: the file is keyed by SET name — \`{ "base": [ … ] }\` — so a ` +
      `free-spins reelset later is a new key rather than a new file format.`,
  );

  for (const [setName, strips] of reelsets) {
    check(
      'R2 · a reelset holds one strip per reel',
      `reelStrips.json · ${setName}`,
      reels > 0 && strips.length === reels,
      () =>
        `Reelset "${setName}" has ${strips.length} strips; config.json says the grid is ${reels} ` +
        `reels wide. A spin is one offset per reel (§8.2), so a reelset with the wrong number of ` +
        `strips describes a machine with a different number of reels than the paylines cross.`,
    );

    strips.forEach((strip, r) => {
      if (
        !check(
          'R3 · every strip is long enough to fill the window',
          `reelStrips.json · ${setName} · reel ${r + 1}`,
          Array.isArray(strip) && rows > 0 && strip.length >= rows,
          () =>
            `Reel ${r + 1} of "${setName}" holds ${Array.isArray(strip) ? strip.length : 'no'} ` +
            `symbols; the grid shows ${rows} rows, so a strip shorter than ${rows} cannot fill ` +
            `its column even once. Note what is NOT checked: the five strips are not required to ` +
            `be the same length. §8.1 keeps \`% n\` PER REEL precisely so volatility can be tuned ` +
            `one reel at a time later.`,
        )
      )
        return;

      const unknown = [...new Set(strip.filter((s) => !symbolIds.has(s)))];
      check(
        'R4 · every symbol on a strip exists in symbols.json',
        `reelStrips.json · ${setName} · reel ${r + 1}`,
        unknown.length === 0,
        () =>
          `Reel ${r + 1} of "${setName}" contains ${unknown.map((s) => JSON.stringify(s)).join(', ')}, ` +
          `which symbols.json does not declare. symbols.json is the authority on what a symbol is; ` +
          `an id that exists only on a strip is a symbol with no paytable row, no art id and no ` +
          `way for the evaluator to know whether it pays. Known ids: ${[...symbolIds].join(', ')}.`,
      );

      const repeats = strip
        .map((s, i) => [i, s, strip[(i + 1) % strip.length]] as const)
        .filter(([, a, b]) => a === b);
      check(
        'R5 · no symbol repeats in an adjacent position, including across the wrap',
        `reelStrips.json · ${setName} · reel ${r + 1}`,
        repeats.length === 0,
        () =>
          `Reel ${r + 1} of "${setName}" repeats a symbol at ${repeats
            .map(([i, a]) => `position ${i}→${(i + 1) % strip.length} (${a})`)
            .join(', ')}. §8.1 and Appendix B both state this property of the strips. It is a ` +
          `property of the DATA rather than a correctness rule — a deliberate tuning pass could ` +
          `choose to break it — so if you meant this, change this check knowingly rather than ` +
          `deleting the line from the strip.`,
      );
    });

    // ---- THE RULE THAT IS NOT MERELY SCHEMA --------------------------------
    if (strips.length > 0 && Array.isArray(strips[0])) {
      const at = strips[0]
        .map((s, i) => [i, s] as const)
        .filter(([, s]) => s === wildId)
        .map(([i]) => i);
      check(
        `R6 · ${wildId} NEVER APPEARS IN REEL 1's STRIP`,
        `reelStrips.json · ${setName} · reel 1`,
        at.length === 0,
        () =>
          `\`${wildId}\` appears in reel 1 of "${setName}" at position${at.length > 1 ? 's' : ''} ` +
          `${at.join(', ')}.\n\n` +
          // THE THREE MAGNITUDES BELOW COME FROM `ERRATA-design-brief.md` §6.2 AND THE
          // TWO MUST STAY PAIRED. They were 28× / 45× / 2,250× in both places until the
          // maintenance pass after step 14 found them to be rev 2's FLAT-FORMULA figures
          // — computed under `lineWin = count × totalBet`, the formula the same errata
          // replaces at §5.2. Recomputed from `paytable.json` (§8.5) they were 36× / 215×
          // / 10,750×. STEP 83 (2026-12-14) tuned §8.5's table (RTP 639 % → 93.4 %), so
          // they are recomputed again: A[4] = 3 plus the other eight [3] = 5 + 2 + 2 + 2
          // + 1 + 1 + 1 + 1 = 15 gives 18×; the nine [5] = 50 + 3 × 20 + 5 × 7 = 145×;
          // × 50 lines = 7,250×. STEP 86 (SR-3, 2026-12-15) retuned the table again
          // (every [3] = 0.1, PIC1 3 / 8, PIC2-PIC4 1.5 / 4, royals 0.5 / 1): A[4] = 0.5
          // plus the other eight [3] = 8 × 0.1 = 0.8 gives 1.3×; the nine [5] = 8 + 3 × 4
          // + 5 × 1 = 25×; × 50 lines = 1,250×. (Step 83's: 18× / 145× / 7,250×.)
          //
          // This message is what an OPERATOR reads when the maths is broken, which is
          // why the numbers being right matters more here than in a document: a figure
          // quoted at the moment a service refuses to start is the figure that gets
          // believed. If §8.5's table is ever retuned, recompute these — they are
          // `A[4] + sum(other eight [3])`, `sum(all nine [5])`, and that times 50.
          `        THIS IS THE RULE THE WHOLE EVALUATOR RESTS ON, so here is why, not just what.\n\n` +
          `        Scoring reads the symbol under the payline on reel 1 and counts how far that\n` +
          `        symbol (or a wild standing in for it) runs rightwards — §8.3. Because reel 1\n` +
          `        holds no wild, that first symbol ALONE decides what the line is a run of, and\n` +
          `        there is EXACTLY ONE candidate combination per line.\n\n` +
          `        Put a wild on reel 1 and a leading wild can stand in for any of the nine paying\n` +
          `        symbols, so one line has NINE readings at once. \`W W W A K\` would pay a\n` +
          `        four-of-a-kind of A and a three-of-a-kind of all eight other symbols — 1.3× the\n` +
          `        bet from a single line, and five leading wilds would pay 25× on one line and\n` +
          `        1,250× across all fifty. Design brief rev 2 §6.2 debated which of those readings\n` +
          `        to pay; ERRATA §6.2 DELETED the question rather than answering it, because with\n` +
          `        no wild on reel 1 there is only ever one reading and nothing to filter.\n\n` +
          `        So this is not balance and it is not taste. Every win in this game is checkable\n` +
          `        by hand only while it holds. ARCHITECTURE Appendix B: "The validator must fail\n` +
          `        if WILD ever appears in strip 1." That is this check.\n\n` +
          `        Reels 2–5 are where wilds belong. Move it there.`,
      );
    }

    const missingWild = strips
      .map((strip, r) => [r, Array.isArray(strip) && strip.includes(wildId)] as const)
      .filter(([r, has]) => r > 0 && !has)
      .map(([r]) => r + 1);
    check(
      `R7 · ${wildId} appears on every reel from 2 onwards`,
      `reelStrips.json · ${setName}`,
      missingWild.length === 0,
      () =>
        `Reel${missingWild.length > 1 ? 's' : ''} ${missingWild.join(', ')} of "${setName}" ` +
        `hold${missingWild.length > 1 ? '' : 's'} no \`${wildId}\`. §8.1 and Appendix B: reel 1 ` +
        `has none and reels 2–5 have two each. A reel with no wild is not merely rarer — it ` +
        `truncates every line at that reel for every symbol the wild would have bridged, which ` +
        `silently removes whole four- and five-of-a-kind outcomes rather than making them less ` +
        `likely.`,
    );
  }
}

// --- PAYTABLE ---------------------------------------------------------------

const COUNTS = ['3', '4', '5'];
let maxMultiplier = 0;
/** STEP 85: every legal pay and where it is, for C2 (each pay × each bet level is a whole coin). */
const pays: { at: string; v: number }[] = [];

if (isObj(paytableFile)) {
  const table = paytableFile.paytable;
  if (
    check(
      'P1 · paytable.json holds a paytable',
      'paytable.json',
      isObj(table),
      () =>
        `\`paytable.json\` has no \`paytable\` object. §12.1's shape is ` +
        `\`paytable[symbol][count]\` — keyed by symbol, then by how many landed.`,
    )
  ) {
    const rowsBySymbol = table as Record<string, unknown>;

    const unknown = Object.keys(rowsBySymbol).filter((s) => !symbolIds.has(s));
    check(
      'P2 · every paytable symbol exists in symbols.json',
      'paytable.json',
      unknown.length === 0,
      () =>
        `The paytable has a row for ${unknown.map((s) => JSON.stringify(s)).join(', ')}, which ` +
        `symbols.json does not declare. A row for a symbol that does not exist can never be ` +
        `reached and will sit there looking like a live value. Known ids: ${[...symbolIds].join(', ')}.`,
    );

    const missing = paying.filter((s) => !(s in rowsBySymbol));
    check(
      'P3 · every paying symbol has a paytable row',
      'paytable.json',
      missing.length === 0,
      () =>
        `${missing.join(', ')} ${missing.length > 1 ? 'are' : 'is'} marked \`"pays": true\` in ` +
        `symbols.json but ${missing.length > 1 ? 'have' : 'has'} no paytable row. §8.5 writes out ` +
        `all 27 entries deliberately, even though whole rows repeat, so the evaluator reads ` +
        `\`paytable[symbol][count]\` and never learns that values are shared — a missing row would ` +
        `make a real three-of-a-kind pay nothing at all.`,
    );

    const wrongly = nonPaying.filter((s) => s in rowsBySymbol);
    check(
      'P4 · a symbol that does not pay has NO paytable row',
      'paytable.json',
      wrongly.length === 0,
      () =>
        `${wrongly.join(', ')} ${wrongly.length > 1 ? 'have' : 'has'} a paytable row but ` +
        `symbols.json marks ${wrongly.length > 1 ? 'them' : 'it'} \`"pays": false\`. ` +
        `${wrongly.includes(wildId) ? `\`${wildId}\` SUBSTITUTES; IT DOES NOT PAY (§8.3). ` : ''}` +
        `The two files would now disagree about the same symbol, and the disagreement is the ` +
        `dangerous kind: the evaluator would find a value, use it, and pay a combination the ` +
        `design says cannot exist. Delete the row, or change \`pays\` in symbols.json and mean it.`,
    );

    for (const [sym, row] of Object.entries(rowsBySymbol)) {
      if (!isObj(row)) {
        check('P5 · a paytable row has entries for exactly 3, 4 and 5', `paytable.json · ${sym}`, false, () =>
          `The row for \`${sym}\` is not an object. §12.1: \`paytable[symbol][count]\`.`);
        continue;
      }
      const keys = Object.keys(row).sort();
      check(
        'P5 · a paytable row has entries for exactly 3, 4 and 5',
        `paytable.json · ${sym}`,
        JSON.stringify(keys) === JSON.stringify(COUNTS),
        () =>
          `The row for \`${sym}\` has counts ${keys.join(', ')}; it must have exactly 3, 4 and 5. ` +
          `Three of a kind is the shortest paying run (§8.3, \`run >= 3\`) and five is the grid's ` +
          `width, so anything else is either a run that can never be scored or one the evaluator ` +
          `will look up and not find.`,
      );

      const vals = COUNTS.map((c) => row[c]);
      // STEP 85 (the owner's Q36 b and Q39 b, 2026-12-15): a multiplier may be a DECIMAL
      // fraction of the total bet (0.1 = a tenth). Until step 85 this rule was 'P6 · every
      // paytable value is a positive integer', because whole multipliers made every win exact
      // with no rounding rule; the owner reversed that. Exactness is now C2's job below: it
      // checks every pay against every bet level, so a decimal that cannot land on a whole
      // coin is still refused, with the pay and the bet named.
      check(
        'P6 · every paytable value is a number greater than zero',
        `paytable.json · ${sym}`,
        vals.every((v) => isPay(v)),
        () =>
          `The row for \`${sym}\` is ${JSON.stringify(row)}. Every multiplier must be a number ` +
          `greater than zero: a multiple of the TOTAL BET, which may be a decimal such as 0.1 ` +
          `(§8.5 as amended at step 85, the owner's Q36 b). A zero or negative value is a ` +
          `combination that pays nothing or takes money; a string such as "0.1" is not a number ` +
          `and the evaluator would multiply it wrongly.`,
      );

      check(
        'P7 · a paytable row increases with count',
        `paytable.json · ${sym}`,
        vals.every((v) => isPay(v)) &&
          (vals[0] as number) < (vals[1] as number) &&
          (vals[1] as number) < (vals[2] as number),
        () =>
          `The row for \`${sym}\` is 3→${vals[0]}, 4→${vals[1]}, 5→${vals[2]}, which does not ` +
          `strictly increase. Landing one more matching symbol cannot be worth less; a row that ` +
          `falls means the player is punished for a better outcome, and it would be invisible on ` +
          `screen — the win box would simply show a smaller number for a longer line.`,
      );

      vals.forEach((v, i) => {
        if (!isPay(v)) return;
        maxMultiplier = Math.max(maxMultiplier, v);
        pays.push({ at: `${sym} × ${COUNTS[i]}`, v });
      });
    }

    // NOT CHECKED, DELIBERATELY: that PIC2/PIC3/PIC4 agree with one another, or
    // that the five royals do. §8.5 writes the repetition out on purpose so that
    // "giving Q its own numbers later stays a JSON edit, not a code change" — a
    // check here would turn that intended edit into a build failure.
  }
}

// --- BET LEVELS -------------------------------------------------------------

let betLevels: number[] = [];
let defaultLevel: unknown = undefined;

if (isObj(betsFile)) {
  const raw = betsFile.betLevels;
  defaultLevel = betsFile.defaultLevel;

  if (
    check(
      'B1 · betLevels.json holds a ladder of positive whole coins',
      'betLevels.json',
      Array.isArray(raw) && raw.length > 0 && raw.every((v) => isInt(v) && v > 0),
      () =>
        `\`betLevels\` is ${JSON.stringify(raw)}. Every level must be a positive integer: money ` +
        `in this game is WHOLE COINS as plain JavaScript integers, no decimals and no BigInt ` +
        `(§9.1). A fractional or zero stake breaks the one property the whole money design rests ` +
        `on — that every arithmetic result is exact.`,
    )
  ) {
    betLevels = raw as number[];
  }

  const notAscending = betLevels
    .map((v, i) => [i, v] as const)
    .filter(([i, v]) => i > 0 && v <= betLevels[i - 1]);
  check(
    'B2 · bet levels ascend strictly',
    'betLevels.json',
    notAscending.length === 0,
    () =>
      `The ladder is ${JSON.stringify(betLevels)}; level${notAscending.length > 1 ? 's' : ''} at ` +
      `index ${notAscending.map(([i]) => i).join(', ')} do${notAscending.length > 1 ? '' : 'es'} ` +
      `not exceed the one before. The stepper is a \`−\`/\`+\` pair walking this array (§9.4), so ` +
      `an out-of-order or duplicated entry makes \`+\` lower the bet or do nothing, with no ` +
      `visible cause. Strict ascent also settles duplicates without a second check.`,
  );

  check(
    'B3 · defaultLevel is a valid index into betLevels',
    'betLevels.json',
    isInt(defaultLevel) && (defaultLevel as number) >= 0 && (defaultLevel as number) < betLevels.length,
    () =>
      `\`defaultLevel\` is ${JSON.stringify(defaultLevel)}; it must be an integer index in ` +
      `0..${betLevels.length - 1}. It is an INDEX INTO the ladder, not a coin amount — that is ` +
      `why it lives in this file rather than config.json, so the index and the array it indexes ` +
      `cannot be edited apart. A bad index means a new session opens at an undefined bet.`,
  );

  // --- THE GATE (step 30) ----------------------------------------------------
  //
  // `minPlayerLevels` is the player level each bet level opens at — one per
  // entry, beside the ladder it gates (step 30's ruling 3). The PLATFORM enforces
  // it (the slot service sends each spin's gate back, as it sends `totalBet`);
  // these three rules are what make the numbers enforceable at all.
  const gates: unknown = betsFile.minPlayerLevels;
  const gatesOk = check(
    'B4 · minPlayerLevels gives every bet level a player level of at least 1',
    'betLevels.json',
    Array.isArray(gates) &&
      gates.length === betLevels.length &&
      gates.every((v) => isInt(v) && (v as number) >= 1),
    () =>
      `\`minPlayerLevels\` is ${JSON.stringify(gates)} beside a ladder of ${betLevels.length} ` +
      `levels. It must be an array of the SAME length — one gate per bet level, read by index ` +
      `exactly as \`betLevels\` is — holding whole numbers of 1 or more, because a player's ` +
      `level starts at 1 (§9.7). A missing entry is a bet nobody can say who may place, and the ` +
      `platform refuses a spin whose gate it was not told.`,
  );

  if (gatesOk) {
    const g = gates as number[];
    const falls = g.map((v, i) => [i, v] as const).filter(([i, v]) => i > 0 && v < g[i - 1]);
    check(
      'B5 · a higher bet never opens before a lower one',
      'betLevels.json',
      falls.length === 0,
      () =>
        `\`minPlayerLevels\` is ${JSON.stringify(g)}; at index ${falls.map(([i]) => i).join(', ')} ` +
        `a bigger bet opens at a LOWER player level than the bet below it. The stepper walks the ` +
        `ladder one step at a time (§9.4), so a locked rung below an open one would be a wall the ` +
        `player could never climb past — the open bet above it unreachable by \`+\`.`,
    );

    const atDefault = isInt(defaultLevel) ? g[defaultLevel as number] : undefined;
    check(
      'B6 · the default bet is open to a brand-new player',
      'betLevels.json',
      atDefault === 1,
      () =>
        `The default bet is index ${JSON.stringify(defaultLevel)} ` +
        `(${(betLevels[defaultLevel as number] ?? NaN).toLocaleString('en-US')} coins), and ` +
        `\`minPlayerLevels\` opens it at player level ${JSON.stringify(atDefault)}. Every new ` +
        `player is level 1 and every game opens on the default bet, so a default locked above 1 ` +
        `means EVERY NEW PLAYER ARRIVES UNABLE TO USE THEIR OWN DEFAULT BET (step 30's trap). ` +
        `Open that rung at 1, or move \`defaultLevel\` to a rung that is.`,
    );
  }
}

// --- CROSS-FILE · §9.3's ceiling -------------------------------------------
//
// The DATA form of ARCHITECTURE §9.3. It reads three files at once: the number
// of paylines, the largest paytable multiplier and the largest bet level. The
// runtime assertion that refuses to start the service is step 22's and lives in
// the math module; this is only the check that the numbers on disk could not
// produce an unsafe integer. Two different things, deliberately.

if (betLevels.length > 0 && maxMultiplier > 0 && paylines.length > 0) {
  const maxBet = betLevels[betLevels.length - 1];
  const maxTotal = paylines.length * maxMultiplier;
  // Rounded first (step 85): with a decimal top multiplier the product can carry float
  // error, and the engine pays the rounded coin (Q39 b), so that is the number to bound.
  const worst = Math.round(maxBet * maxTotal);
  check(
    'C1 · the largest theoretical win stays an exact integer',
    'betLevels.json × paytable.json × paylines.json',
    Number.isSafeInteger(worst),
    () =>
      `maxBet ${maxBet.toLocaleString('en-US')} × (${paylines.length} lines × ${maxMultiplier} ` +
      `top multiplier = ${maxTotal.toLocaleString('en-US')}) = ${worst.toLocaleString('en-US')}, ` +
      `which exceeds Number.MAX_SAFE_INTEGER (${Number.MAX_SAFE_INTEGER.toLocaleString('en-US')}). ` +
      `§9.1: money is plain JavaScript integers, exact only below that bound. Past it, addition ` +
      `silently stops being addition and a balance can be wrong by a coin with nothing thrown. ` +
      `§9.3 fixes the maximum bet at just under 22,517,998,136,852 for the current paytable ` +
      `(step 86, top multiplier 8; it was 3,602,879,701,896 while it was 50). ` +
      `Lower a bet level, or lower the top multiplier — the two are not independent.`,
  );
}

// --- CROSS-FILE · every pay × every bet level is a whole coin (step 85) -------
//
// The owner's Q39 b: pays are decimals and a line win is rounded to the NEAREST coin. The rounding
// is there to remove JavaScript's float error (2.3 × 100,000 = 229,999.99999999997, measured) and
// for nothing else: it must never decide a real win. This rule proves it on the data, for every
// pay and every rung of the ladder: the product, before rounding, is within a millionth of a coin
// of a whole number. A pay of 0.15 on a bet of 100,050 (15,007.5 coins) fails here, naming both,
// instead of quietly paying 15,008. It also covers a FUTURE bet level: a rung that does not divide
// by 100 fails against a pay such as 0.01.

const EPSILON_COINS = 1e-6;
if (betLevels.length > 0 && pays.length > 0) {
  const inexact: string[] = [];
  for (const bet of betLevels) {
    for (const { at, v } of pays) {
      const raw = v * bet;
      if (Math.abs(raw - Math.round(raw)) > EPSILON_COINS) {
        inexact.push(`${at} = ${String(v)} × bet ${bet.toLocaleString('en-US')} = ${String(raw)}`);
      }
    }
  }
  check(
    'C2 · every pay × every bet level is a whole coin before rounding',
    'betLevels.json × paytable.json',
    inexact.length === 0,
    () =>
      `${String(inexact.length)} pay × bet product${inexact.length > 1 ? 's are' : ' is'} not a whole ` +
      `coin: ${inexact.slice(0, 5).join('; ')}${inexact.length > 5 ? '; and more' : ''}. The engine rounds a ` +
      `line win to the nearest coin (§8.5 as amended at step 85, the owner's Q39 b) ONLY to remove ` +
      `JavaScript's float error; a product that is really a fraction of a coin would be paid by the ` +
      `rounding instead of by the maths. Change the pay (a multiple of 0.01 always lands on a whole ` +
      `coin while every bet level divides by 100) or the bet level.`,
  );
}

// --- STEP 88 · THE SCATTER, FREE GAMES, THE LADDER, THE RTP TARGET ----------
//
// Added for Viking Raid (VR-2, gate 2), from the schema the mathematician
// proposed in docs/handoffs/2026-12-20-mathematician-VR-2.md. Every rule below
// except B7 applies ONLY to a folder that has a scatter, a `freeGames.json` or a
// `math-spec.json`; Synth Run has none of the three, so its 35 rules and their
// results are exactly what they were. Like everything above, these rules READ
// POSITIONS AND COUNT; they score nothing (the file's first rule). FG7's
// probability is counting copies on a strip, not evaluating a spin.

/** Reads an OPTIONAL file: absent → `undefined`, no failure; present but malformed → a failure and `null`. */
function readOptionalJson(name: string): unknown | null | undefined {
  const path = join(MATH_DIR, name);
  if (!existsSync(path)) return undefined;
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown;
  } catch (e) {
    failures.push({ rule: 'F3 · an optional file, when present, parses', where: name, message: `\`${relative(REPO, path)}\` is not valid JSON: ${(e as Error).message}` });
    return null;
  }
}

const freeGamesFile = readOptionalJson('freeGames.json');
const mathSpecFile = readOptionalJson('math-spec.json');

// S6 · S7 — the scatter, marked in data.
const badMarks = symbols.filter((s) => s.scatter !== undefined && typeof s.scatter !== 'boolean');
const scatters = symbols.filter((s) => s.scatter === true);
if (badMarks.length > 0 || scatters.length > 0) {
  check(
    'S6 · at most one symbol is the scatter, marked with a boolean',
    'symbols.json',
    badMarks.length === 0 && scatters.length <= 1,
    () =>
      `${scatters.length} symbol(s) carry \`"scatter": true\` (${scatters.map((s) => s.id).join(', ') || 'none'})` +
      `${badMarks.length > 0 ? ` and ${badMarks.map((s) => s.id).join(', ')} carr${badMarks.length > 1 ? 'y' : 'ies'} a \`scatter\` that is not a boolean` : ''}. ` +
      `Viking Raid's GDD (D3) has ONE scatter, the red shield; \`scatter\` is a boolean so the ` +
      `simulator, the service and this validator find it from data, never from a name in code. ` +
      `Absent means false.`,
  );
}
const scatter = scatters.length === 1 ? scatters[0] : undefined;
if (scatter !== undefined) {
  check(
    'S7 · the scatter never pays and the wild never stands in for it',
    'symbols.json',
    scatter.pays === false && scatter.substitutes === false,
    () =>
      `\`${scatter.id}\` is the scatter but is marked \`"pays": ${String(scatter.pays)}\`, \`"substitutes": ${String(scatter.substitutes)}\`. ` +
      `GDD D10: the scatter pays nothing (it only triggers free games, so P4 then refuses a ` +
      `paytable row for it). GDD D11: the wild never replaces the scatter, and §8.3's wild ` +
      `substitutes for PAYING symbols only, so a scatter must be neither a paying symbol nor the ` +
      `substitute. A scatter that paid on lines would be read two ways, as a line and as a trigger.`,
  );
}

// FG — the free-games file (VR-2). Present ⇔ the game has a scatter.
/** The owner's numbers (GDD Q3, Q4, D12; brief "8 free games"; gate 1: "5 MORE, not 8"). */
const DECIDED_FREE_GAMES = { minScatters: 3, baseAward: 8, freeAward: 5 } as const;
/** The only non-text fields the file may hold. Any other number or object is refused (FG6): no field may cap free games (Q5). */
const FREE_GAMES_FIELDS = new Set(['schemaVersion', 'scatter', 'minScatters', 'baseAward', 'freeAward']);

if (freeGamesFile !== undefined || scatter !== undefined) {
  const fg = isObj(freeGamesFile) ? freeGamesFile : null;
  check(
    'FG1 · freeGames.json declares the scatter and three whole-number counts',
    'freeGames.json',
    fg !== null &&
      fg.schemaVersion === SCHEMA_VERSION &&
      typeof fg.scatter === 'string' &&
      isInt(fg.minScatters) && (fg.minScatters as number) >= 1 &&
      isInt(fg.baseAward) && (fg.baseAward as number) >= 1 &&
      isInt(fg.freeAward) && (fg.freeAward as number) >= 0,
    () =>
      fg === null
        ? `${scatter !== undefined ? `symbols.json marks \`${scatter.id}\` as the scatter, but ` : ''}\`freeGames.json\` is ${freeGamesFile === undefined ? 'missing' : 'not a JSON object'}. ` +
          `A scatter exists only to trigger free games (GDD D10); without the file nothing says how many, ` +
          `so the service could not play them and the simulator could not price them.`
        : `\`freeGames.json\` needs \`"schemaVersion": 1\`, \`scatter\` (a symbol id), and the whole numbers ` +
          `\`minScatters\` (≥ 1), \`baseAward\` (≥ 1) and \`freeAward\` (≥ 0); found ` +
          `${JSON.stringify({ schemaVersion: fg.schemaVersion, scatter: fg.scatter, minScatters: fg.minScatters, baseAward: fg.baseAward, freeAward: fg.freeAward })}. ` +
          `A free game is a whole spin: half an award is not a number of spins.`,
  );
  if (fg !== null) {
    check(
      'FG2 · freeGames.json names the symbol marked as the scatter',
      'freeGames.json × symbols.json',
      scatter !== undefined && fg.scatter === scatter.id,
      () =>
        `\`freeGames.json\` names \`${String(fg.scatter)}\` but symbols.json marks ` +
        `${scatter === undefined ? 'no symbol' : `\`${scatter.id}\``} with \`"scatter": true\`. The two must agree: ` +
        `symbols.json says what the symbol IS (so the line rules can treat it), freeGames.json what it ` +
        `DOES. A disagreement is a trigger counted on one symbol and lines broken on another.`,
    );
    check(
      'FG3 · the free-games counts are the owner\'s: 3 scatters, 8 games, 5 more',
      'freeGames.json',
      fg.minScatters === DECIDED_FREE_GAMES.minScatters &&
        fg.baseAward === DECIDED_FREE_GAMES.baseAward &&
        fg.freeAward === DECIDED_FREE_GAMES.freeAward,
      () =>
        `Found minScatters ${String(fg.minScatters)}, baseAward ${String(fg.baseAward)}, freeAward ${String(fg.freeAward)}; ` +
        `decided: 3, 8, 5. The owner's brief: "When three scatter symbols land, the player gets 8 free ` +
        `games"; at gate 1 (2026-12-12): "3 or more scatters DURING free games give 5 MORE free games, ` +
        `not 8", and "4 or 5 scatters give the same as 3" (GDD Q3, Q4, D12). These are not tuning ` +
        `knobs: the mathematician balances with the scatter's frequency (Q5), never with the awards. ` +
        `Changing one is the owner's decision; then change this rule with it.`,
    );
    const extra = Object.entries(fg).filter(([k, v]) => typeof v !== 'string' && !FREE_GAMES_FIELDS.has(k)).map(([k]) => k);
    check(
      'FG6 · freeGames.json holds no other setting, so nothing can cap free games',
      'freeGames.json',
      extra.length === 0,
      () =>
        `\`freeGames.json\` holds ${extra.map((k) => `\`${k}\``).join(', ')}, which is not one of ` +
        `${[...FREE_GAMES_FIELDS].join(', ')} (text fields are notes and are allowed). The owner, Q5: "NO ` +
        `SAFETY CEILING on free games, ever." A setting this validator does not know could be a cap ` +
        `(a maximum, a limit on retriggers) that the service would obey and nothing else would check.`,
    );
  }

  // FG4 · FG5 · FG7 — the scatter on the strips.
  if (scatter !== undefined && rows > 0) {
    for (const [setName, strips] of reelsets) {
      strips.forEach((strip, r) => {
        if (!Array.isArray(strip)) return;
        const n = strip.length;
        const at = strip.map((s, i) => [i, s] as const).filter(([, s]) => s === scatter.id).map(([i]) => i);
        const close: string[] = [];
        for (let a = 0; a < at.length; a++) {
          for (let b = a + 1; b < at.length; b++) {
            const gap = Math.min((at[b] - at[a]) % n, (at[a] - at[b] + n) % n);
            if (gap < rows) close.push(`${at[a]} and ${at[b]} (${gap} apart)`);
          }
        }
        check(
          `FG4 · ${scatter.id} never appears twice in any ${rows}-row window of a strip, wrap-around included`,
          `reelStrips.json · ${setName} · reel ${r + 1}`,
          close.length === 0,
          () =>
            `Reel ${r + 1} of "${setName}" holds \`${scatter.id}\` at positions ${close.join('; ')} of ${n}. ` +
            `A window shows ${rows} consecutive positions (§8.2, with wrap-around), so two scatters closer ` +
            `than ${rows} can both be in view. GDD D9 (owner, gate 1): "at most one scatter per reel", so ` +
            `that "three scatters" always means three reels, which is also what the simulator's exact ` +
            `formula assumes (a reel shows the scatter with probability ${rows} × copies ÷ length).`,
        );
      });
      const reelsWith = strips.filter((s) => Array.isArray(s) && s.includes(scatter.id)).length;
      const need = isObj(freeGamesFile) && isInt(freeGamesFile.minScatters) ? (freeGamesFile.minScatters as number) : DECIDED_FREE_GAMES.minScatters;
      check(
        `FG5 · ${scatter.id} is on enough reels to trigger free games`,
        `reelStrips.json · ${setName}`,
        reelsWith >= need,
        () =>
          `\`${scatter.id}\` is on ${reelsWith} reel(s) of "${setName}"; ${need} scatters are needed for free games, ` +
          `and at most one shows per reel (D9), so free games could never trigger.`,
      );
      if (isObj(freeGamesFile) && isInt(freeGamesFile.freeAward) && isInt(freeGamesFile.minScatters)) {
        // P(a reel shows the scatter) = rows × copies ÷ length (exact under FG4); P(min or more) by
        // the Poisson-binomial sum, in floating point: this guards a factor of ~25 from the edge
        // today (5p = 0.041), not a last digit; the simulator gives the exact fraction.
        const q = strips.map((s) => (Array.isArray(s) && s.length > 0 ? (rows * s.filter((x) => x === scatter.id).length) / s.length : 0));
        let dist = [1];
        for (const qr of q) {
          const next = new Array<number>(dist.length + 1).fill(0);
          dist.forEach((pk, k) => {
            next[k] += pk * (1 - qr);
            next[k + 1] += pk * qr;
          });
          dist = next;
        }
        const p = dist.slice(freeGamesFile.minScatters as number).reduce((a, b) => a + b, 0);
        const award = freeGamesFile.freeAward as number;
        check(
          'FG7 · the expected number of free games per trigger is finite',
          `freeGames.json × reelStrips.json · ${setName}`,
          award * p < 1,
          () =>
            `freeAward ${award} × P(${String(freeGamesFile.minScatters)} or more scatters on a spin) ${p.toFixed(6)} = ` +
            `${(award * p).toFixed(4)}, which is not below 1. With no cap (Q5), a feature of free games then ` +
            `has an INFINITE expected length (E = baseAward ÷ (1 − freeAward × p)): every feature would ` +
            `on average never end. Make the scatter rarer (fewer copies, longer strips).`,
        );
      }
    }
  }
}

// B7 — the decided ladder (step 82, the owner's 2026-12-13 reset; GDD D2 a: Viking Raid takes the
// same). Applies to EVERY game: Synth Run's ladder is the decided one, so it passes unchanged.
// BL-1 (the owner's later rework) will change this constant on purpose; until then a different
// ladder in any game is a mistake, not a design.
const DECIDED_LADDER = {
  betLevels: [100_000, 200_000, 300_000, 500_000, 750_000, 1_000_000, 2_000_000, 3_000_000, 5_000_000, 10_000_000],
  defaultLevel: 0,
  minPlayerLevels: [1, 1, 1, 2, 3, 4, 5, 6, 8, 10],
} as const;
if (isObj(betsFile)) {
  const same =
    JSON.stringify(betsFile.betLevels) === JSON.stringify(DECIDED_LADDER.betLevels) &&
    betsFile.defaultLevel === DECIDED_LADDER.defaultLevel &&
    JSON.stringify(betsFile.minPlayerLevels) === JSON.stringify(DECIDED_LADDER.minPlayerLevels);
  check(
    'B7 · the bet ladder is the decided one (step 82), the same for every slot',
    'betLevels.json',
    same,
    () =>
      `Found betLevels ${JSON.stringify(betsFile.betLevels)}, defaultLevel ${JSON.stringify(betsFile.defaultLevel)}, ` +
      `minPlayerLevels ${JSON.stringify(betsFile.minPlayerLevels)}. Decided (the owner, 2026-12-13, step 82, ` +
      `"for every slot"; Viking Raid's GDD D2 a, "Synth Run's bet ladder"): ${JSON.stringify(DECIDED_LADDER)}. ` +
      `The rework is BL-1, the owner's; until it is decided, a different ladder is a mistake. And from ` +
      `now on a live level's value never changes (Q4): a pending free game holds its bet forever.`,
  );
}

// MS1 — math-spec.json's RTP target (§15.2's RTP contract), when a game has one.
if (mathSpecFile !== undefined) {
  const t = isObj(mathSpecFile) && isObj(mathSpecFile.target_rtp) ? mathSpecFile.target_rtp : null;
  check(
    'MS1 · math-spec.json declares an RTP target band between 0 and 1',
    'math-spec.json',
    isObj(mathSpecFile) &&
      mathSpecFile.schemaVersion === SCHEMA_VERSION &&
      t !== null &&
      typeof t.min === 'number' && typeof t.max === 'number' &&
      t.min > 0 && t.min <= t.max && t.max < 1,
    () =>
      `\`math-spec.json\` needs \`"schemaVersion": 1\` and \`"target_rtp": { "min": <number>, "max": <number> }\` ` +
      `with 0 < min ≤ max < 1 (found ${JSON.stringify(t)}). It is the RTP contract §15.2 checks a game's ` +
      `measured RTP against; the owner's band is 93 %–94 % (P5), written 0.93 and 0.94.`,
  );
}

// --- report ----------------------------------------------------------------

const rel = relative(REPO, MATH_DIR) || MATH_DIR;
console.log(`math-validate · ${rel}\n`);

if (failures.length === 0) {
  console.log(`  ${passed.length} rules checked, all pass.\n`);
  for (const r of passed) console.log(`  ok   ${r}`);
  console.log('');
  process.exit(0);
}

for (const f of failures) {
  console.log(`  FAIL  ${f.rule}`);
  console.log(`        in ${f.where}`);
  console.log(`        ${f.message}\n`);
  const more = suppressed.get(f.rule);
  if (more !== undefined && failures.filter((x) => x.rule === f.rule).indexOf(f) === MAX_PER_RULE - 1) {
    console.log(`        … and ${more} further failure${more > 1 ? 's' : ''} of this same rule, not printed.\n`);
  }
}
const total = failures.length + [...suppressed.values()].reduce((a, b) => a + b, 0);
console.log(
  `  ${total} failure${total > 1 ? 's' : ''} across ` +
    `${new Set(failures.map((f) => f.rule)).size} rule${new Set(failures.map((f) => f.rule)).size > 1 ? 's' : ''}. ` +
    `The math folder is NOT valid and the slot service must not serve it.\n`,
);
process.exit(1);
