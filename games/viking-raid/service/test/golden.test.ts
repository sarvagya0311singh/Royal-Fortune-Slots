// games/viking-raid/service/test/golden.test.ts — the machine has not changed: the
// recorded seed still gives the recorded spins, free games included.
//
// Today: four tests. (1) The run loads only this service and its workspace packages,
// so nothing under client/ or tools/ can move the hash. (2) The recorded seed gives
// the recorded spin hash against the recorded maths hash. (3) A second run agrees.
// (4) The maths hash covers what the service reads and nothing else. Later: unchanged.
//
// THE MATHS HASH IS COMPARED FIRST. If the DATA moved, the spins moving is not a
// defect, and the message says so. Only when the maths is the same does a moved spin
// hash mean the CODE changed.
//
// Its own process (node --test gives every file one), with the debug gate as the
// caller's environment has it: nothing here forces a stop.

import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { relative, resolve, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Records every module loaded from here on, so it must run before `golden.ts` is
// imported: hence the dynamic import below.
const loaded = new Set<string>();
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier, context);
    loaded.add(result.url);
    return result;
  },
});

const golden = await import('./golden.ts');
const { MATH_DIR } = await import('../dist/config.js');
const { MATH_FILES } = await import('../dist/math.js');

const REPO = resolve(import.meta.dirname, '..', '..', '..', '..');
const ALLOWED = [
  'games/viking-raid/service/dist/',
  'games/viking-raid/service/test/',
  'packages/contracts/',
  'packages/math-engine/',
  'packages/server-log/',
].map((p) => p.split('/').join(sep));

test('the golden loads only this service and its workspace packages', () => {
  const files = [...loaded].filter((url) => url.startsWith('file:')).map((url) => relative(REPO, fileURLToPath(url))).sort();
  console.log(`  modules the golden loaded: ${files.join(' · ')}`);
  assert.deepEqual(files.filter((f) => !ALLOWED.some((root) => f.startsWith(root))), [], 'a file outside the service can now move the hash');
  assert.ok(files.some((f) => f.endsWith(`${sep}dist${sep}spin.js`)), 'the run never loaded spin.js');
});

test('the recorded seed gives the recorded spins, against the recorded maths', () => {
  const recorded = golden.readGolden();
  const now = golden.runGolden(recorded.seed, recorded.spins);
  console.log(
    `  ${recorded.spins.toLocaleString('en-US')} paid spins and ${now.run.freeGames.toLocaleString('en-US')} free games ` +
      `(${String(now.run.triggers)} triggers, ${String(now.run.retriggers)} retriggers) in ${now.ms.toFixed(0)} ms · ` +
      `spin ${now.spinHash} · maths ${now.mathsHash}`,
  );
  // A hash over a run with no feature in it would say nothing about the free games.
  assert.ok(now.run.triggers > 0 && now.run.retriggers > 0, 'the run met no trigger or no retrigger, so it does not cover the free games');

  assert.equal(
    now.mathsHash,
    recorded.mathsHash,
    '\nTHE MATHS CHANGED: the files this service reads are not the ones golden.json was recorded against.\n' +
      `  spin hash   recorded ${recorded.spinHash}\n              now      ${now.spinHash}\n` +
      '  Viking Raid\u2019s maths is FROZEN at gate 2, so this needs the owner\u2019s word. If he gave it, paste both new\n' +
      '  hashes into golden.json by hand (`pnpm golden:viking` prints them) and say why in docs/decisions.md.\n' +
      '  If not, `git diff games/viking-raid/math` shows what moved.',
  );
  assert.equal(
    now.spinHash,
    recorded.spinHash,
    '\nTHE CODE CHANGED: the same seed and the same maths give different rounds.\n' +
      '  Something between the seed and the reply behaves differently: the RNG, the roll, the scoring, the free\n' +
      '  games, the state or `next`. Every recorded round would replay differently. If it was meant, record the\n' +
      '  new hash by hand and say why in docs/decisions.md. (Or golden.json itself was edited: `git diff` it.)',
  );
});

test('a second run in the same process agrees: the service keeps nothing between rounds', () => {
  const { seed, spins } = golden.readGolden();
  assert.equal(golden.runSpins(seed, spins).hash, golden.runSpins(seed, spins).hash);
});

test('the maths hash covers every file in the folder except math-spec.json, which no spin reads (Q50 a)', () => {
  const folder = readdirSync(MATH_DIR).filter((f) => f.endsWith('.json')).sort();
  assert.deepEqual(folder.filter((f) => !(MATH_FILES as readonly string[]).includes(f)), ['math-spec.json']);
});
