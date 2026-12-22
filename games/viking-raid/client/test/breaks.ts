// games/viking-raid/client/test/breaks.ts — STEP 98: PROOF THAT THE FREE GAMES' TESTS CAN
// FAIL. From the repository's root:
//   node --disable-warning=ExperimentalWarning --experimental-strip-types games/viking-raid/client/test/breaks.ts
//
// Today: breaks the source one place at a time, runs freeGames.test.ts on each, and says
// which tests noticed. It exits 1 if a break goes unnoticed, or if a test never failed.
// Later: a new rule brings its break. Not part of `pnpm test` (it is not a *.test.ts).
//
// WHY ITS OWN FILE, AND IN MEMORY: each break is made while Node loads the module, so the
// files on disk are never broken, even if the run is stopped halfway.
import { spawnSync } from 'node:child_process';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

type File = 'freeGames' | 'state' | 'config';
const BREAKS: readonly (readonly [name: string, file: File, from: string, to: string])[] = [
  ['autoplay-not-stopped', 'freeGames', 'kernel.stopAutoplay();', ''],
  ['autoplay-stopped-every-game', 'freeGames', '      // A FREE GAME. The', '      kernel.stopAutoplay(); // The'],
  ['held-only-at-rest', 'freeGames', 'kernel.stopAutoplay();\n        kernel.holdControls(true);', 'kernel.stopAutoplay();'],
  ['base-round-changed', 'freeGames', "if (now.at === 'base') return null;", "if (now.at === 'base') return { stageAOnly: true, winBox: null, insteadOfLoss: null };"],
  ['trigger-line-by-line', 'freeGames', 'stageAOnly: true, winBox: null', 'stageAOnly: false, winBox: null'],
  ['trigger-loss-message', 'freeGames', 'insteadOfLoss: COPY.triggerWithNoWin', 'insteadOfLoss: null'],
  ['free-line-by-line', 'freeGames', 'stageAOnly: true,\n        winBox: {', 'stageAOnly: false,\n        winBox: {'],
  ['drops-late', 'freeGames', 'playing.remaining - 1', 'playing.remaining'],
  ['running-not-kept-up', 'freeGames', 'kernel.showTotal(COPY.runningLabel, playing.combinedWin);', ''],
  ['rolls-from-0', 'freeGames', 'from: playing?.combinedWin ?? combinedWin', 'from: 0'],
  ['running-without-trigger', 'freeGames', 'const { combinedWin } = now.feature;', 'const combinedWin = now.feature.featureWin;'],
  ['running-is-a-sum', 'freeGames', 'to: combinedWin }', 'to: (playing?.combinedWin ?? 0) + result.totalWin }'],
  ['retrigger-raised-late', 'freeGames', 'kernel.setPlate(COPY.remaining(now.feature.remaining));', ''],
  ['popup-covers-no-win', 'freeGames', 'after?.wonNothing === true', 'after?.wonNothing === undefined'],
  ['popup-always-waits', 'freeGames', 'if (after?.wonNothing === true) setTimeout', 'if (after !== null) setTimeout'],
  ['return-shows-start', 'freeGames', 'after === null || feature.awarded === 0', 'feature.awarded === 0'],
  ['no-popups', 'freeGames', 'after === null || feature.awarded === 0', 'after !== null || feature.awarded === 0'],
  ['retrigger-as-trigger', 'freeGames', 'else if (after.free)', 'else if (!after.free)'],
  ['start-starts-nothing', 'freeGames', 'closed: nextGame }, after);\n  };', 'closed: () => undefined }, after);\n  };'],
  ['retrigger-stops-feature', 'freeGames', 'closeAfterMs: TIMES.retriggerPopup, closed: nextGame', 'closeAfterMs: TIMES.retriggerPopup, closed: () => undefined'],
  ['games-do-not-follow', 'freeGames', 'feature.awarded === 0) nextGame();', 'feature.awarded === 0) return;'],
  ['released-before-collect', 'freeGames', 'open({\n        ...COPY.completed', 'release();\n      open({\n        ...COPY.completed'],
  ['total-with-trigger', 'freeGames', 'COPY.completed(feature.featureWin)', 'COPY.completed(feature.combinedWin)'],
  ['collect-keeps-hold', 'freeGames', 'collected = feature;\n          release();', 'collected = feature;'],
  ['collect-shows-feature-only', 'freeGames', 'COPY.combinedLabel, feature.combinedWin', 'COPY.combinedLabel, feature.featureWin'],
  ['return-box-empty', 'freeGames', 'kernel.showTotal(COPY.runningLabel, feature.combinedWin);', ''],
  ['collected-shown-twice', 'freeGames', 'collected = feature;', ''],
  ['any-feature-collected', 'freeGames', 'collected.featureWin === feature.featureWin && collected.combinedWin === feature.combinedWin', 'collected.remaining === 0'],
  ['gone-elsewhere-held', 'freeGames', "if (now.at === 'base') {\n      release();", "if (now.at === 'base') {"],
  ['base-still-playing', 'freeGames', "playing = now.at === 'playing' ? now.feature : null;", "if (now.at === 'playing') playing = now.feature;"],
  ['null-refused', 'state', 'state === undefined || state === null ||', ''],
  ['free-without-feature', 'state', "return next.kind === 'paid' ? { at: 'base' } : fail(", "return next.kind !== 'x' as string ? { at: 'base' } : fail("],
  ['version-ignored', 'state', 's.v !== VERSION', 's.v === null'],
  ['anything-counts', 'state', "typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value", 'true ? value as number'],
  ['array-read', 'state', "typeof state !== 'object' || Array.isArray(state)", "typeof state !== 'object'"],
  ['free-but-complete', 'state', 's.complete !== false || feature.remaining === 0', 'false'],
  ['paid-but-pending', 'state', 's.complete !== true || feature.remaining !== 0', 'false'],
  ['one-games', 'config', "n === 1 ? 'GAME'", "n === 0 ? 'GAME'"],
  ['no-commas', 'config', 'REMAINING: ${formatCoins(n)}', 'REMAINING: ${String(n)}'],
  ['bet-is-the-award', 'config', 'formatCoins(totalBet)', 'formatCoins(awarded)'],
];

const chosen = process.env.RFS_BREAK;
if (chosen !== undefined) {
  // THE CHILD: this file is `--import`ed before the test, and breaks one module as it loads.
  const found = BREAKS.find(([name]) => name === chosen);
  if (found === undefined) throw new Error(`no break is called ${chosen}`);
  const [, file, from, to] = found;
  registerHooks({
    load(url, context, nextLoad) {
      const loaded = nextLoad(url, context);
      if (!url.endsWith(`/viking-raid/client/${file}.ts`)) return loaded;
      const source = Buffer.from(loaded.source as Uint8Array).toString('utf8').replaceAll('\r\n', '\n');
      if (source.split(from).length !== 2) throw new Error(`break ${chosen}: its text is not in ${file}.ts exactly once`);
      return { ...loaded, source: source.replace(from, () => to) };
    },
  });
} else {
  const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
  const strip = ['--disable-warning=ExperimentalWarning', '--experimental-strip-types'];
  const run = (name?: string): { readonly failed: string[]; readonly passed: string[]; readonly out: string } => {
    const hooks = ['../../../../client/test/extensionless.mjs', ...(name === undefined ? [] : ['./breaks.ts'])].flatMap((p) => ['--import', new URL(p, import.meta.url).href]);
    const env = { ...process.env, ...(name === undefined ? {} : { RFS_BREAK: name }) };
    const { stdout, stderr } = spawnSync(process.execPath, [...strip, ...hooks, '--test-reporter=tap', here('./freeGames.test.ts')], { env, encoding: 'utf8' });
    const names = (mark: string): string[] => [...stdout.matchAll(new RegExp(`^${mark} \\d+ - (.*)$`, 'gm'))].map((m) => m[1]);
    return { failed: names('not ok'), passed: names('ok'), out: stdout + stderr };
  };

  const whole = run();
  if (whole.failed.length > 0 || whole.passed.length === 0) throw new Error(`the tests must pass before anything is broken:\n${whole.out}`);
  const neverFailed = new Set(whole.passed);
  const missed: string[] = [];
  for (const [name] of BREAKS) {
    const { failed, passed, out } = run(name);
    // Every test must still have RUN: a break that stops the file loading proves nothing.
    if (failed.length + passed.length !== whole.passed.length) throw new Error(`break ${name} did not run the tests:\n${out}`);
    for (const test of failed) neverFailed.delete(test);
    if (failed.length === 0) missed.push(name);
    console.log(`${failed.length === 0 ? 'MISSED' : 'caught'}  ${name.padEnd(28)} ${failed.map((t) => t.slice(0, 45)).join(' | ')}`);
  }
  console.log(`\n${String(BREAKS.length - missed.length)} of ${String(BREAKS.length)} caught · tests that never failed: ${neverFailed.size === 0 ? 'none' : [...neverFailed].join(' | ')}`);
  if (missed.length > 0 || neverFailed.size > 0) process.exitCode = 1;
}
