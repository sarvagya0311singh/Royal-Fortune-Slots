// ---------------------------------------------------------------------------
// tools/slot-deploy — `pnpm deploy games/<id>`: package a game's slot service as a Lambda.
//
// TODAY. Given a game folder (`games/synth-run`), it writes `.lambda/<id>/`:
// the exact tree a Lambda would unpack, holding the service's Lambda adapter,
// every module that adapter can reach, the two workspace packages it imports,
// and the game's math folder. Then it invokes the packaged handler from a copy
// OUTSIDE the repository and refuses to finish unless it answers. LATER: phase
// 2 uploads this tree (zipped) per game; nothing here needs to change for a
// second game, because nothing here names one.
//
// IT DEPLOYS NOTHING. Row 24 stops at "packaged as a Lambda handler while still
// running locally". There is no AWS call, no zip and no credential anywhere in
// this file; `pnpm slot:lambda` (tools/lambda-local) is how the package runs.
//
// ===========================================================================
// THE DEPLOY-TIME GATE — debt 10
// ===========================================================================
//
// `pnpm slot` refuses invalid maths because `gate.ts` runs the validator before
// the service loads anything. A Lambda never runs `gate.ts`: "a Lambda has no
// start". So the protection moves, and this file is where it moves TO:
//
//   1. THE OLD PACKAGE IS DELETED FIRST, so a refusal leaves NOTHING behind —
//      not last week's good package sitting where a deploy would pick it up.
//   2. THE VALIDATOR RUNS ON THE REPO'S MATHS before anything is built or
//      copied. A failure prints its own report verbatim and stops here.
//   3. …build, copy…
//   4. THE VALIDATOR RUNS AGAIN ON THE COPY. The thing that ships is the thing
//      that was checked, byte for byte — not a folder that was checked a few
//      seconds before it was copied.
//   5. THE PACKAGE IS INVOKED. Module load is a Lambda's startup, and §9.3's
//      ceiling (built at step 22 for exactly this) fires there; a package
//      whose module load throws is deleted and the deploy fails.
//
// STEP 103 — TWO MORE, WHICH A RELEASE USED TO CHECK BY HAND, and any game gets:
//   6. EVERY MATHS FILE in the package is BYTE-EQUAL to the repository's, and none is
//      missing or extra.
//   7. THE GAME'S GOLDEN IS PLAYED BY THE PACKAGE ITSELF: the game's own golden files
//      (`service/test/`) are laid beside the packaged `dist/` in the copy outside the
//      repository, so what is hashed is the code and the maths that ship. A hash that
//      is not the recorded one refuses the package. The golden files are not packaged.
//
// WHY `gate.ts` AND THIS CANNOT DISAGREE. Both spawn the SAME program
// (`tools/math-validate/index.ts`) with the SAME flags on a math folder, and the
// validator reads nothing but that folder. Same program, same files, same
// verdict. They differ only in WHEN they run: `gate.ts` at every `pnpm slot`,
// this at every `pnpm deploy`. They could only disagree if one were given a
// different validator, which is why neither has its own copy of a rule.
//
// ===========================================================================
// WHAT GOES IN — computed, not listed
// ===========================================================================
//
// The package holds the modules `dist/lambda.js` can REACH, found by reading
// each module's imports with TypeScript's own `preProcessFile` (the root
// already depends on `typescript`; a regex would mistake an import written in a
// comment for a real one). So `index.js` and `gate.js` — the HTTP wrapper and
// the startup gate — are left out because nothing the Lambda runs imports them,
// not because a list says so, and the tool prints what it left behind.
//
// A workspace package (`@rfs/*`) is copied in under `node_modules/`. A
// THIRD-PARTY package is refused: copying one means deciding how its own
// dependencies come along, and that is a bundler — a decision nobody has made.
// A module under `client/` is refused by name: the slot service must never
// reach the client, and this is the last place that could notice if it did.
//
// WHY THE TREE IS `.lambda/<id>/<id>/…`. `config.ts` derives the game id and
// the math folder from the FOLDER the code sits in (`service/dist/` → two up →
// `<id>/`). Lambda unpacks into `/var/task`, so if the package's root were the
// game folder the id would come out as "task". The second `<id>/` keeps the
// derivation true inside Lambda with no code change — and the handler string is
// `<id>/service/dist/lambda.handler`.
//
// WHY `tools/` (and a script, like math-validate): it reads a game by PATH and
// never imports one, so the tier rule (eslint.config.js) holds; and the
// mathematician's folder is not where the tool that checks it lives.
// ---------------------------------------------------------------------------

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import ts from 'typescript';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VALIDATOR = join(REPO, 'tools', 'math-validate', 'index.ts');
const NODE_FLAGS = ['--disable-warning=ExperimentalWarning', '--experimental-strip-types'];

const arg = process.argv[2];
if (arg === undefined) {
  // STEP 103: no default. With two games, a bare `pnpm deploy` that quietly packaged one of
  // them would be the wrong one some day. The games offered are the folders that can be.
  const can = readdirSync(join(REPO, 'games')).filter((g) => existsSync(join(REPO, 'games', g, 'service', 'package.json')));
  console.error(`usage: pnpm deploy games/<id>   — one of: ${can.map((g) => `games/${g}`).join(' · ')}`);
  process.exit(2);
}

const GAME_DIR = resolve(REPO, arg);
const GAME_ID = basename(GAME_DIR);
const SERVICE_DIR = join(GAME_DIR, 'service');
const MATH_DIR = join(GAME_DIR, 'math');
const ENTRY = join(SERVICE_DIR, 'dist', 'lambda.js');
const OUT = join(REPO, '.lambda', GAME_ID);
const PKG_GAME = join(OUT, GAME_ID);
const PKG_SERVICE = join(PKG_GAME, 'service');
const HANDLER = `${GAME_ID}/service/dist/lambda.handler`;

const rel = (p: string): string => relative(REPO, p) || '.';
const say = (line: string): void => console.log(`[deploy] ${line}`);

/** Stop, saying so. Whatever was written so far is removed: a refusal leaves nothing. */
function refuse(why: string, detail = ''): never {
  rmSync(OUT, { recursive: true, force: true });
  console.error(`\n[deploy] REFUSED — ${why}`);
  if (detail !== '') console.error(detail);
  console.error(`[deploy] NOTHING WAS PACKAGED. ${rel(OUT)} does not exist.`);
  process.exit(1);
}

/** The validator, exactly as `gate.ts` runs it. Returns the rule count, or refuses. */
function validate(mathDir: string, label: string): string {
  const result = spawnSync(process.execPath, [...NODE_FLAGS, VALIDATOR, mathDir], { encoding: 'utf8' });
  if (result.error !== undefined) refuse(`could not run the validator: ${String(result.error)}`);
  if (result.status !== 0) {
    refuse(
      `the maths ${label} is INVALID. A Lambda has no start, so this is the last point at which ` +
        'invalid maths can be stopped before it serves a player.',
      result.stdout + result.stderr,
    );
  }
  return /(\d+) rules checked/.exec(result.stdout)?.[1] ?? '?';
}

// -- 1 · the old package goes first ------------------------------------------

if (existsSync(OUT)) {
  rmSync(OUT, { recursive: true, force: true });
  say(`removed the previous package at ${rel(OUT)}`);
}
if (!existsSync(join(SERVICE_DIR, 'package.json'))) refuse(`${rel(SERVICE_DIR)} is not a slot service package`);

// -- 2 · validate the repository's maths, before anything is built ----------

say(`validated ${rel(MATH_DIR)} — ${validate(MATH_DIR, `in ${rel(MATH_DIR)}`)} rules, all pass`);

// -- 3 · build the service and its workspace dependencies --------------------

const servicePkg = JSON.parse(readFileSync(join(SERVICE_DIR, 'package.json'), 'utf8')) as {
  name: string;
  version: string;
};
{
  // STEP 43 (debt 107): ON WINDOWS `pnpm` IS `pnpm.cmd`, a batch file, and
  // Node 22 refuses to spawn a .cmd/.bat without a shell (since the April 2024
  // security release; step 34 measured ENOENT/EINVAL here). So on win32 only,
  // the one fixed command line below — no user input in it — goes through
  // cmd.exe as a single string. Linux and Docker take exactly the call they
  // always took.
  const args = ['--filter', `${servicePkg.name}...`, 'build'];
  const result =
    process.platform === 'win32'
      ? spawnSync(`pnpm ${args.join(' ')}`, { cwd: REPO, encoding: 'utf8', shell: true })
      : spawnSync('pnpm', args, { cwd: REPO, encoding: 'utf8' });
  if (result.status !== 0) refuse('the build failed', result.stdout + result.stderr);
  say(`built ${servicePkg.name} and its workspace dependencies`);
}
if (!existsSync(ENTRY)) {
  refuse(`${rel(ENTRY)} does not exist — the service has no Lambda adapter (src/lambda.ts).`);
}

// -- the closure of the entry ------------------------------------------------

/** One file to copy: where it is, and where it goes inside the package. */
interface Planned {
  readonly from: string;
  readonly to: string;
}

const plan = new Map<string, Planned>();
const builtins = new Set<string>();
const workspacePackages = new Map<string, { root: string; name: string; version: string; main: string }>();

/** The nearest folder above `file` holding a package.json. */
function packageRootOf(file: string): string {
  let dir = dirname(file);
  while (!existsSync(join(dir, 'package.json'))) {
    const up = dirname(dir);
    if (up === dir) refuse(`${file} belongs to no package`);
    dir = up;
  }
  return dir;
}

function visit(file: string, destinationRoot: string, sourceRoot: string): void {
  if (plan.has(file)) return;
  if (rel(file).split(sep)[0] === 'client') {
    refuse(`the Lambda reaches ${rel(file)}. The slot service must never import the client.`);
  }
  plan.set(file, { from: file, to: join(destinationRoot, relative(sourceRoot, file)) });

  const imports = ts.preProcessFile(readFileSync(file, 'utf8'), true, true).importedFiles;
  for (const { fileName: specifier } of imports) {
    if (specifier.startsWith('node:') || isBuiltin(specifier)) {
      builtins.add(specifier);
      continue;
    }
    if (specifier.startsWith('.')) {
      const target = resolve(dirname(file), specifier);
      if (!existsSync(target)) refuse(`${rel(file)} imports ${specifier}, which does not exist`);
      visit(target, destinationRoot, sourceRoot);
      continue;
    }
    // A bare specifier: resolved the way Node will resolve it from this file.
    const resolved = createRequire(file).resolve(specifier);
    const root = packageRootOf(resolved);
    if (!root.startsWith(REPO + sep) || root.split(sep).includes('node_modules')) {
      refuse(
        `${rel(file)} imports '${specifier}', a third-party package. This tool copies WORKSPACE ` +
          'packages only; bringing a third-party one means deciding how its own dependencies ' +
          'travel, which is a bundler, and nobody has chosen one.',
      );
    }
    const meta = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      name: string;
      version: string;
      main: string;
    };
    workspacePackages.set(meta.name, { root, name: meta.name, version: meta.version, main: meta.main });
    visit(resolved, join(PKG_SERVICE, 'node_modules', ...meta.name.split('/')), root);
  }
}

visit(ENTRY, PKG_SERVICE, SERVICE_DIR);

// -- copy ----------------------------------------------------------------------

mkdirSync(PKG_SERVICE, { recursive: true });
for (const { from, to } of plan.values()) {
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
}

// Each package.json is WRITTEN, not copied: the originals carry build scripts,
// `workspace:*` ranges and comments that mean nothing inside a Lambda. What Node
// needs is the module type (and, for a dependency, where its entry is).
writeFileSync(
  join(PKG_SERVICE, 'package.json'),
  JSON.stringify({ name: servicePkg.name, version: servicePkg.version, private: true, type: 'module' }, null, 2) + '\n',
);
for (const p of workspacePackages.values()) {
  writeFileSync(
    join(PKG_SERVICE, 'node_modules', ...p.name.split('/'), 'package.json'),
    JSON.stringify({ name: p.name, version: p.version, private: true, type: 'module', main: p.main }, null, 2) + '\n',
  );
}

// The math folder: every .json, as the service reads them.
const PKG_MATH = join(PKG_GAME, 'math');
mkdirSync(PKG_MATH, { recursive: true });
for (const name of readdirSync(MATH_DIR).filter((f) => f.endsWith('.json')).sort()) {
  cpSync(join(MATH_DIR, name), join(PKG_MATH, name));
}

// -- 4 · validate WHAT SHIPS -------------------------------------------------

const rules = validate(PKG_MATH, `inside the package (${rel(PKG_MATH)})`);
say(`validated the PACKAGED copy ${rel(PKG_MATH)} — ${rules} rules, all pass`);

// -- 6 · the maths that ships IS the repository's, byte for byte (step 103) ---

{
  const jsons = (dir: string): string[] => readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  const [here, there] = [jsons(MATH_DIR), jsons(PKG_MATH)];
  if (here.join() !== there.join()) refuse(`the package holds the maths files ${there.join(', ')}; the repository holds ${here.join(', ')}`);
  const differs = here.filter((f) => !readFileSync(join(MATH_DIR, f)).equals(readFileSync(join(PKG_MATH, f))));
  if (differs.length > 0) refuse(`the packaged maths is not the repository's: ${differs.join(', ')} differ`);
  say(`the packaged maths is the repository's, byte for byte — ${String(here.length)} files`);
}

// -- the manifest --------------------------------------------------------------

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)],
  );
}

// null when git cannot answer — the program is missing (a Docker build: the
// image has no git) or there is no repository (.dockerignore leaves .git out).
// Step 34: before this, a missing git made `.stdout` undefined and `.trim()`
// threw AFTER the package was written, so the slot image could not build. The
// manifest then says "unknown" rather than inventing a commit or a clean tree.
const git = (args: string[]): string | null => {
  const result = spawnSync('git', args, { cwd: REPO, encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : null;
};
const head = git(['rev-parse', 'HEAD']);
const status = git(['status', '--porcelain']);

const leftBehind = readdirSync(join(SERVICE_DIR, 'dist'))
  .filter((f) => f.endsWith('.js'))
  .map((f) => join(SERVICE_DIR, 'dist', f))
  .filter((f) => !plan.has(f))
  .map((f) => basename(f))
  .sort();

const files = walk(OUT)
  .sort()
  .map((f) => {
    const bytes = readFileSync(f);
    return {
      path: relative(OUT, f).split(sep).join('/'),
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    };
  });

const manifest = {
  '// what this is':
    'Written by `pnpm deploy` (tools/slot-deploy). The package Lambda would unpack, and how to call it. ' +
    'Nothing in the package reads this file; tools/lambda-local reads `handler` from it.',
  handler: HANDLER,
  runtime: 'nodejs22.x',
  event: 'Function URL / API Gateway HTTP API, payload format 2.0',
  gameId: GAME_ID,
  validatorRules: Number(rules),
  builtFrom:
    head === null || status === null
      ? {
          commit: null,
          uncommittedChanges: null,
          unknownBecause: 'git could not answer here (no git program, or no .git folder — e.g. inside a Docker build)',
        }
      : { commit: head, uncommittedChanges: status !== '' },
  builtins: [...builtins].sort(),
  workspacePackages: [...workspacePackages.keys()].sort(),
  leftBehind,
  files,
};
writeFileSync(join(OUT, 'LAMBDA.json'), JSON.stringify(manifest, null, 2) + '\n');

// -- 5 · invoke the package, from OUTSIDE the repository --------------------
//
// A copy in the OS temp folder, so nothing can resolve back into the repo: a
// module the closure missed fails here rather than in AWS. A child process with
// a CLEAN environment — only PATH — so §8.7's SLOT_DEBUG cannot leak in from
// the shell that ran `pnpm deploy`, and the forced-offsets check below proves
// the gate is SHUT in the artefact as built.

const scratch = mkdtempSync(join(tmpdir(), `lambda-${GAME_ID}-`));
cpSync(OUT, scratch, { recursive: true });
const handlerFile = join(scratch, GAME_ID, 'service', 'dist', 'lambda.js');
const smoke = `
const { handler } = await import(${JSON.stringify(pathToFileURL(handlerFile).href)});
const ev = (method, path, body) => ({ version: '2.0', rawPath: path, requestContext: { http: { method } },
  body: body === undefined ? undefined : JSON.stringify(body), isBase64Encoded: false });
const config = await handler(ev('GET', '/slot/${GAME_ID}/config'));
const def = JSON.parse(config.body);
const spin = await handler(ev('POST', '/slot/${GAME_ID}/spin', { schemaVersion: 1, betLevel: def.defaultLevel }));
const forced = await handler(ev('POST', '/slot/${GAME_ID}/spin',
  { schemaVersion: 1, betLevel: def.defaultLevel, forcedOffsets: Array(def.grid.reels).fill(0) }));
console.log(JSON.stringify({ config: config.statusCode, gameId: def.gameId, spin: spin.statusCode,
  stops: JSON.parse(spin.body).reelStops, totalWin: JSON.parse(spin.body).totalWin, forced: forced.statusCode }));
`;
const run = spawnSync(process.execPath, ['--input-type=module', '-e', smoke], {
  cwd: scratch,
  env: { PATH: process.env.PATH ?? '' },
  encoding: 'utf8',
});
if (run.status !== 0) {
  rmSync(scratch, { recursive: true, force: true });
  refuse(
    "the packaged handler failed to load or to answer. Its module load is a Lambda's startup, " +
      'and a package whose startup throws would refuse every invocation in AWS.',
    run.stderr,
  );
}
const answered = JSON.parse(run.stdout.trim()) as {
  config: number;
  gameId: string;
  spin: number;
  stops: number[];
  totalWin: number;
  forced: number;
};
if (answered.config !== 200 || answered.spin !== 200 || answered.gameId !== GAME_ID) {
  refuse(`the packaged handler answered wrongly: ${run.stdout.trim()}`);
}
if (answered.forced !== 400) {
  refuse(
    `the packaged handler ACCEPTED forcedOffsets with a clean environment (status ${String(answered.forced)}). ` +
      '§8.7: a caller who can force offsets chooses their own payout; the gate must be shut unless ' +
      'SLOT_DEBUG=1 is set on the function.',
  );
}
say(
  `invoked the package from a copy outside the repo: config ${String(answered.config)} (${answered.gameId}) · ` +
    `spin ${String(answered.spin)} [${answered.stops.join(',')}] win ${answered.totalWin.toLocaleString('en-US')} · ` +
    `forcedOffsets ${String(answered.forced)} (debug gate shut)`,
);

// -- 7 · the game's golden, played BY THE PACKAGE (step 103) -----------------

{
  const TESTS = join(SERVICE_DIR, 'test');
  const needed = ['golden.ts', 'golden.json', 'print-golden.ts'].filter((f) => !existsSync(join(TESTS, f)));
  if (needed.length > 0) refuse(`${rel(TESTS)} has no ${needed.join(', ')}: a game without a golden cannot be proved unchanged`);
  const beside = join(scratch, GAME_ID, 'service', 'test');
  cpSync(TESTS, beside, { recursive: true });
  const golden = spawnSync(process.execPath, [...NODE_FLAGS, join(beside, 'print-golden.ts')], {
    cwd: scratch,
    env: { PATH: process.env.PATH ?? '' },
    encoding: 'utf8',
  });
  rmSync(scratch, { recursive: true, force: true });
  // Both hashes must SAY same: a printer that said nothing would otherwise pass.
  const same = (golden.stdout.match(/ {3}same$/gm) ?? []).length;
  if (golden.status !== 0 || same !== 2 || golden.stdout.includes('MOVED')) {
    refuse("the package does not play this game's golden: it is not the machine that was signed off.", golden.stdout + golden.stderr);
  }
  say("the package plays the game's golden — spin hash same, maths hash same");
}

// -- the listing -----------------------------------------------------------------

const total = files.reduce((n, f) => n + f.bytes, 0);
say(`PACKAGED ${rel(OUT)}/ — ${String(files.length)} files, ${total.toLocaleString('en-US')} bytes`);
for (const f of files) console.log(`  ${String(f.bytes).padStart(7)}  ${f.path}`);
console.log('           + LAMBDA.json (this listing, with every file\'s sha256 and the commit it was built from)');
say(`handler          ${HANDLER}`);
say(`node builtins    ${manifest.builtins.join(' ')}`);
say(`left behind      ${leftBehind.join(' ')}  (not reachable from lambda.js)`);
say(`run it locally   node ${NODE_FLAGS.join(' ')} tools/lambda-local/index.ts ${rel(OUT).split(sep).join('/')}   (on :4100, or PORT)`);
