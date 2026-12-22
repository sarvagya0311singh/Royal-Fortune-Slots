// games/viking-raid/service/test/breaks.ts — PROOF THAT THE TESTS CAN FAIL: the
// service broken on purpose, one way at a time, and the tests that must notice.
//
//     node --disable-warning=ExperimentalWarning --experimental-strip-types test/breaks.ts
//     … test/breaks.ts cap wild        only these
//
// Today: runs the tests clean, then once per break, and fails if a named test did
// not fail, or if some test was failed by no break at all. Later: a new test gets a
// line here. Run by hand after `pnpm -r build`; it is not part of `pnpm test`, which
// it would make several times slower.
//
// NOTHING ON DISK IS CHANGED. A break is a text replacement made in memory while
// Node loads the BUILT module (a load hook, passed to each test process through
// NODE_OPTIONS), so an interrupted run cannot leave the service broken.
//
// WHY A FILE and not a paragraph in a note: a proof somebody did once says nothing
// about tomorrow's tests.

import { execFile } from 'node:child_process';
import { registerHooks } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

type TestFile = 'definition' | 'freeGames' | 'golden' | 'parity' | 'process';

interface Break {
  readonly id: string;
  /** The built file, and the text replaced in it (which must be there exactly once). */
  readonly file: string;
  readonly from: string;
  readonly to: string;
  readonly run: readonly TestFile[];
  /** Part of the name of each test that must fail. */
  readonly fails: readonly string[];
}

const BREAKS: readonly Break[] = [
  // -- config.js
  { id: 'port', file: 'config.js', from: '?? 4110', to: '?? 4100', run: ['definition'], fails: ['the port is 4110'] },
  { id: 'gate-open', file: 'config.js', from: "process.env.SLOT_DEBUG === '1'", to: 'true', run: ['process'], fails: ['refuses forced stops'] },
  { id: 'gate-stuck', file: 'config.js', from: "process.env.SLOT_DEBUG === '1'", to: 'false', run: ['process'], fails: ['started with debug.env'] },
  // -- math.js
  { id: 'zero-row', file: 'math.js', from: 'paytable: PAYTABLE,', to: 'paytable: { ...PAYTABLE, SCATTER: { 3: 0, 4: 0, 5: 0 } },', run: ['definition'], fails: ['the config is the maths files', 'pays nothing, and is not the wild'] },
  { id: 'game-data', file: 'math.js', from: 'gameData: FREE_GAMES', to: 'gameData: { ...FREE_GAMES, cap: 20 }', run: ['definition'], fails: ['gameData is the scatter'] },
  { id: 'ceiling', file: 'math.js', from: 'maxBet * lines * maxMultiplier', to: 'maxBet * maxMultiplier', run: ['definition'], fails: ['the ceiling is 500 times'] },
  { id: 'spacing', file: 'math.js', from: 'gap < rows', to: 'gap < rows - 1', run: ['definition'], fails: ['two scatters that one window'] },
  { id: 'spacing-wrap', file: 'math.js', from: 'gap < rows', to: 'k < at.length - 1 && gap < rows', run: ['definition'], fails: ['two scatters that one window'] },
  { id: 'rule-changed', file: 'math.js', from: 'minScatters: rule.minScatters,', to: 'minScatters: rule.minScatters + 1,', run: ['definition'], fails: ['the real rule passes'] },
  { id: 'two-names', file: 'math.js', from: 'rule.scatter !== scatter.id', to: 'false', run: ['definition'], fails: ['a scatter the files disagree about'] },
  { id: 'bad-count', file: 'math.js', from: 'rule[key] < least', to: 'rule[key] < least - 1', run: ['definition'], fails: ['a count that is not a whole number'] },
  { id: 'default-level', file: 'math.js', from: "field('betLevels.json', 'defaultLevel')", to: '1', run: ['parity'], fails: ["the simulator's reading"] },
  { id: 'one-copy', file: 'math.js', from: 'return REELSETS[names[0]];', to: "return REELSETS[names[0]].map((s, r) => (r === 0 ? s.map((x, i) => (i === 39 ? '9' : x)) : s));", run: ['freeGames'], fails: ["SECOND scatter"] },
  { id: 'spec-hashed', file: 'math.js', from: "'freeGames.json',\n];", to: "'freeGames.json',\n    'math-spec.json',\n];", run: ['golden'], fails: ['the recorded seed gives', 'the maths hash covers'] },
  // -- freeGames.js
  { id: 'needs-four', file: 'freeGames.js', from: 'round.scatters >= FREE_GAMES.minScatters', to: 'round.scatters > FREE_GAMES.minScatters', run: ['freeGames'], fails: ['A TRIGGER:', 'A RETRIGGER:', 'at every level'] },
  { id: 'needs-two', file: 'freeGames.js', from: 'round.scatters >= FREE_GAMES.minScatters', to: 'round.scatters >= FREE_GAMES.minScatters - 1', run: ['freeGames'], fails: ['two scatters are not enough'] },
  { id: 'exactly-three', file: 'freeGames.js', from: 'round.scatters >= FREE_GAMES.minScatters', to: 'round.scatters === FREE_GAMES.minScatters', run: ['freeGames'], fails: ['4 and 5 scatters'] },
  { id: 'wild', file: 'freeGames.js', from: 'symbol === FREE_GAMES.scatter', to: "symbol === FREE_GAMES.scatter || symbol === 'WILD'", run: ['freeGames'], fails: ['a wild beside a scatter'] },
  { id: 'null-state', file: 'freeGames.js', from: 'return { state: {}, next', to: 'return { state: null, next', run: ['freeGames', 'golden'], fails: ["a new player's first spin", 'the recorded seed gives'] },
  { id: 'trigger-uses-one', file: 'freeGames.js', from: 'FREE_GAMES.baseAward, FREE_GAMES.baseAward', to: 'FREE_GAMES.baseAward - 1, FREE_GAMES.baseAward', run: ['freeGames'], fails: ['A TRIGGER:'] },
  { id: 'eight-more', file: 'freeGames.js', from: 'enough ? FREE_GAMES.freeAward', to: 'enough ? FREE_GAMES.baseAward', run: ['freeGames', 'parity', 'golden'], fails: ['A RETRIGGER:', 'every round and every total agree', 'the same at every bet level', 'ROLLED by the service', 'a retrigger worth 6', 'the recorded seed gives'] },
  { id: 'last-game-ends', file: 'freeGames.js', from: 'playing.remaining - 1 + awarded', to: '(playing.remaining === 1 ? 0 : playing.remaining - 1 + awarded)', run: ['freeGames', 'parity', 'golden'], fails: ['A RETRIGGER ON THE LAST GAME', 'every round and every total agree', 'the recorded seed gives'] },
  { id: 'cap', file: 'freeGames.js', from: 'playing.remaining - 1 + awarded', to: 'Math.min(playing.remaining - 1 + awarded, 100)', run: ['freeGames'], fails: ['nothing caps a feature'] },
  { id: 'win-not-added', file: 'freeGames.js', from: 'playing.featureWin + round.totalWin', to: 'playing.featureWin', run: ['freeGames'], fails: ['a free game uses one'] },
  { id: 'complete-dropped', file: 'freeGames.js', from: 'state: { v: STATE_VERSION', to: 'state: remaining === 0 ? {} : { v: STATE_VERSION', run: ['freeGames'], fails: ['THE LAST FREE GAME'] },
  { id: 'state-grows', file: 'freeGames.js', from: 'complete: remaining === 0 }', to: "complete: remaining === 0, log: 'x'.repeat(100) }", run: ['freeGames', 'golden'], fails: ['the state never grows', 'the recorded seed gives'] },
  { id: 'null-refused', file: 'freeGames.js', from: 'raw === undefined || raw === null', to: 'raw === undefined', run: ['freeGames'], fails: ['the four requests that agree'] },
  { id: 'sum-unchecked', file: 'freeGames.js', from: '|| combinedWin !== triggerWin + featureWin', to: '', run: ['freeGames'], fails: ['refused: a broken state'] },
  // -- spin.js
  { id: 'not-cleared', file: 'spin.js', from: '= afterRound(pending,', to: "= read.feature !== null && pending === null && scatters < 3 ? { state: read.feature, next: { kind: 'paid' } } : afterRound(pending,", run: ['freeGames'], fails: ['the paid spin after a completed feature'] },
  { id: 'bet-kept', file: 'spin.js', from: 'const totalBet = levels[level];', to: 'const totalBet = read.feature?.totalBet ?? levels[level];', run: ['freeGames'], fails: ['a paid spin after a feature'] },
  { id: 'bet-ignored', file: 'spin.js', from: 'const totalBet = levels[level];', to: 'const totalBet = levels[0];', run: ['freeGames', 'parity'], fails: ['at every level', 'the same at every bet level'] },
  { id: 'gate-misstated', file: 'spin.js', from: 'DEFINITION.minPlayerLevels[level]', to: '(free ? 1 : DEFINITION.minPlayerLevels[level])', run: ['freeGames'], fails: ['a free game uses one'] },
  { id: 'scatter-scored', file: 'spin.js', from: 'scatter: FREE_GAMES.scatter,', to: '', run: ['freeGames', 'parity'], fails: ['a scatter-led line', 'flagged on exactly the rounds'] },
  { id: 'remembers', file: 'spin.js', from: 'new SeededRng(seed)', to: '(globalThis.kept ??= new SeededRng(seed))', run: ['freeGames', 'golden'], fails: ['A LOST REPLY REPLAYED', 'a second run in the same process'] },
  { id: 'seed-lost', file: 'spin.js', from: 'seed,\n        forced,', to: 'seed: null,\n        forced,', run: ['freeGames'], fails: ['records the seed that rolled it'] },
  { id: 'free-unowed', file: 'spin.js', from: 'if (free && pending === null)', to: 'if (false)', run: ['freeGames'], fails: ['refused: a free round'] },
  { id: 'paid-while-owed', file: 'spin.js', from: 'if (!free && pending !== null)', to: 'if (false)', run: ['freeGames'], fails: ['refused: a paid round'] },
  { id: 'bet-unlocked', file: 'spin.js', from: 'pending !== null && level !== pending.betLevel', to: 'false', run: ['freeGames'], fails: ['refused: a free game at another bet'] },
  { id: 'shared-length', file: 'spin.js', from: 'value >= n)', to: 'value >= 42)', run: ['freeGames'], fails: ['refused: a malformed request'] },
  { id: 'unsafe-total', file: 'spin.js', from: '!Number.isSafeInteger(state.combinedWin)', to: 'false', run: ['freeGames'], fails: ['a total that would leave'] },
  { id: 'reaches-out', file: 'spin.js', from: "import { SCHEMA_VERSION } from '@rfs/contracts';", to: "import '../../../../tools/sim/prng.ts'; import { SCHEMA_VERSION } from '@rfs/contracts';", run: ['golden'], fails: ['the golden loads only'] },
  // -- rng.js, lambda.js
  { id: 'rng', file: 'rng.js', from: 'i < 12', to: 'i < 11', run: ['golden'], fails: ['the recorded seed gives'] },
  { id: 'base64', file: 'lambda.js', from: "Buffer.from(raw, 'base64')", to: "Buffer.from(raw, 'utf8')", run: ['process'], fails: ['the Lambda adapter'] },
];

const active = process.env.VIKING_BREAK;
if (active !== undefined) {
  breakThisProcess(active);
} else {
  await main(process.argv.slice(2));
}

/** Inside a test process: replace the text as the built module is loaded. */
function breakThisProcess(id: string): void {
  const b = BREAKS.find((x) => x.id === id);
  if (b === undefined) throw new Error(`breaks: no break is called '${id}'`);
  registerHooks({
    load(url, context, nextLoad) {
      const loaded = nextLoad(url, context);
      if (!url.endsWith(`/viking-raid/service/dist/${b.file}`)) return loaded;
      const source = typeof loaded.source === 'string' ? loaded.source : Buffer.from(loaded.source as Uint8Array).toString('utf8');
      const text = source.replaceAll('\r\n', '\n');
      // A break that no longer matches the source would prove nothing: loudly refused.
      if (text.split(b.from).length !== 2) throw new Error(`BREAK DOES NOT APPLY: '${b.from}' is not in ${b.file} exactly once`);
      return { ...loaded, source: text.replace(b.from, () => b.to) };
    },
  });
}

interface Result {
  readonly passed: readonly string[];
  readonly failed: readonly string[];
  readonly output: string;
}

/** Run some test files in their own processes, with one break or none. */
function runTests(files: readonly TestFile[], id?: string): Promise<Result> {
  const self = pathToFileURL(import.meta.filename).href;
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (id !== undefined) {
    env.VIKING_BREAK = id;
    env.NODE_OPTIONS = `--disable-warning=ExperimentalWarning --experimental-strip-types --import=${self}`;
  }
  const args = ['--disable-warning=ExperimentalWarning', '--experimental-strip-types', '--test', '--test-reporter=tap', ...files.map((f) => `test/${f}.test.ts`)];
  return new Promise((resolve) => {
    execFile(process.execPath, args, { cwd: join(import.meta.dirname, '..'), env, maxBuffer: 64 * 1024 * 1024 }, (_error, stdout, stderr) => {
      const names = (pattern: RegExp): string[] => [...stdout.matchAll(pattern)].map((m) => m[1].replaceAll('\\', ''));
      resolve({ passed: names(/^ok \d+ - (.*?)(?: # .*)?$/gm), failed: names(/^not ok \d+ - (.*)$/gm), output: stdout + stderr });
    });
  });
}

async function main(only: readonly string[]): Promise<void> {
  const chosen = only.length === 0 ? BREAKS : BREAKS.filter((b) => only.includes(b.id));
  const clean = await runTests(['definition', 'freeGames', 'golden', 'parity', 'process']);
  console.log(`clean: ${String(clean.passed.length)} tests pass, ${String(clean.failed.length)} fail`);
  if (clean.failed.length > 0 || clean.passed.length === 0) {
    console.log(clean.output);
    process.exit(1);
  }

  let bad = 0;
  const caught = new Set<string>();
  const one = async (b: Break): Promise<void> => {
    const { failed, output } = await runTests(b.run, b.id);
    const missing = b.fails.filter((part) => !failed.some((name) => name.includes(part)));
    const applied = !output.includes('BREAK DOES NOT APPLY');
    if (missing.length > 0 || !applied) bad++;
    for (const name of failed) caught.add(name);
    console.log(
      `${missing.length === 0 && applied ? 'caught' : 'MISSED'}  ${b.id.padEnd(17)} ${b.file.padEnd(13)} ${String(failed.length).padStart(2)} failed` +
        (applied ? '' : ' · the break did not apply') +
        (missing.length === 0 ? '' : ` · did not fail: ${missing.join(' | ')}`),
    );
  };
  // The process tests start a server on one port, so those run one at a time.
  const alone = chosen.filter((b) => b.run.includes('process'));
  const together = chosen.filter((b) => !b.run.includes('process'));
  const worker = async (): Promise<void> => {
    for (let b = together.shift(); b !== undefined; b = together.shift()) await one(b);
  };
  await Promise.all([worker(), worker(), worker(), worker(), (async () => { for (const b of alone) await one(b); })()]);

  const never = clean.passed.filter((name) => !caught.has(name));
  if (only.length === 0) {
    console.log(never.length === 0 ? `every one of the ${String(clean.passed.length)} tests was failed by at least one break` : `NEVER FAILED:\n  ${never.join('\n  ')}`);
    if (never.length > 0) bad++;
  }
  process.exit(bad === 0 ? 0 : 1);
}
