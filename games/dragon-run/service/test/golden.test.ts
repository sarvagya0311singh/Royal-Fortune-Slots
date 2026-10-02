// games/dragon-run/service/test/golden.test.ts — §13 row 24's done-when, as a
// test: "changing reel code moves the hash; changing easing does not."
//
// Today: three tests. (1) Every module the golden run loads is the slot
// service's or one of its workspace packages — so `client/` (where easing
// lives) is SHOWN not to reach the hash, by listing what does. (2) The seed in
// `golden.json`, rolled 100,000 times through the production `spin()`, gives
// the committed spin hash against the committed maths hash. (3) A second run in
// the same process agrees with the first. Later: unchanged; phase 2's rebuilt
// slots are checked by their own copy.
//
// ---------------------------------------------------------------------------
// WHICH HASH IS CHECKED FIRST, AND WHY THE MESSAGES DIFFER
// ---------------------------------------------------------------------------
//
// The maths hash first. If THE DATA changed, the spin hash cannot be compared
// at all — a new strip gives new stops, and that is not a defect, it is a new
// machine — so the failure says so and says what to do. Only when the maths
// hash matches does a moved spin hash mean what debt 13 needs it to mean: same
// data, same seed, different behaviour, so THE CODE changed. An RNG refactor
// lands here, and it is correctly a failure: the golden pins the roll as well
// as the evaluation.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------
// RECORD EVERY MODULE THE GOLDEN LOADS — before it loads any.
// ---------------------------------------------------------------------------
//
// A synchronous resolve hook sees every specifier resolved from here on,
// including the ones `golden.ts` imports and the ones THEY import. It must be
// registered before `golden.ts` is imported, which is why the import below is
// dynamic: a static import would be resolved before this line ran.
const loaded = new Set<string>();
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    loaded.add(result.url);
    return result;
  },
});

const golden = await import('./golden.ts');

const REPO = resolve(import.meta.dirname, '..', '..', '..', '..');
const ALLOWED = [
  'games/dragon-run/service/dist/',
  'games/dragon-run/service/test/',
  'packages/contracts/',
  'packages/math-engine/',
  // The server logger (logging pass): `spin.ts` writes its `rng` line through it.
  // It reads only `process.env.LOG` — nothing that could move a hash.
  'packages/server-log/',
].map((p) => p.split('/').join(sep));

test('the golden loads only the slot service and its workspace packages — nothing from client/', () => {
  const files: string[] = [];
  const builtins: string[] = [];
  for (const url of loaded) {
    if (url.startsWith('node:')) builtins.push(url);
    else if (url.startsWith('file:')) files.push(relative(REPO, fileURLToPath(url)));
  }
  files.sort();
  builtins.sort();
  console.log(`  modules the golden loaded (${String(files.length)} files):`);
  for (const f of files) console.log(`    ${f}`);
  console.log(`  node builtins: ${builtins.join(' ')}`);

  const outside = files.filter((f) => !ALLOWED.some((root) => f.startsWith(root)));
  assert.deepEqual(
    outside,
    [],
    'the golden run loaded a file outside the slot service and its workspace packages. ' +
      'Whatever it is can now move the hash — if it is under client/, "changing easing does not ' +
      'move the hash" has stopped being true.',
  );
  assert.ok(files.some((f) => f.endsWith(`${sep}dist${sep}spin.js`)), 'the run never loaded spin.js');
});

test('the recorded seed reproduces the recorded hash against the recorded maths', () => {
  const recorded = golden.readGolden();
  const now = golden.runGolden(recorded.seed, recorded.spins);
  console.log(
    `  ${recorded.spins.toLocaleString('en-US')} spins in ${now.ms.toFixed(0)} ms · ` +
      `spin ${now.spinHash} · maths ${now.mathsHash}`,
  );

  assert.equal(
    now.mathsHash,
    recorded.mathsHash,
    `\nTHE MATHS CHANGED — ${golden.GOLDEN_FILE} was rolled against different data.\n` +
      `  maths hash  recorded ${recorded.mathsHash}\n` +
      `              now      ${now.mathsHash}\n` +
      `  spin hash   recorded ${recorded.spinHash}\n` +
      `              now      ${now.spinHash}  (${now.spinHash === recorded.spinHash ? 'same — the edit changed no outcome' : 'moved, as new data would'})\n` +
      '  A changed strip, multiplier or bet level is a NEW MACHINE, not a defect. If the edit was\n' +
      '  meant, paste BOTH new hashes into golden.json by hand (`pnpm golden` prints them) and say\n' +
      '  why in docs/decisions.md. If it was not, `git diff games/dragon-run/math` shows what moved.\n' +
      '  If THAT is empty, the record was edited instead: `git diff games/dragon-run/service/test/golden.json`.',
  );

  assert.equal(
    now.spinHash,
    recorded.spinHash,
    `\nTHE CODE CHANGED — same seed, same maths, different spins.\n` +
      `  spin hash   recorded ${recorded.spinHash}\n` +
      `              now      ${now.spinHash}\n` +
      `  maths hash  ${now.mathsHash} (unchanged)\n` +
      '  Something between the seed and the payout behaves differently: the RNG, the roll,\n' +
      '  spin(), or @rfs/math-engine. Even a "harmless" RNG refactor lands here, correctly: the\n' +
      '  golden pins the ROLL as well as the evaluation, so every recorded round would replay to\n' +
      '  a different screen. If the change was meant, it is a breaking change — record the new\n' +
      '  hash by hand and say why in docs/decisions.md.\n' +
      '  AND IF NOTHING CHANGED: the record itself may have — this message cannot tell a moved\n' +
      '  hash from an edited golden.json. `git diff games/dragon-run/service/test/golden.json` first.',
  );
});

test('a second run in the same process agrees — nothing carries over between runs', () => {
  const recorded = golden.readGolden();
  const first = golden.spinHash(recorded.seed, recorded.spins);
  const second = golden.spinHash(recorded.seed, recorded.spins);
  assert.equal(second, first, 'two runs of one seed in one process disagreed: something keeps state between spins');
});
