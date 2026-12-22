// services/platform/test/catalog.test.ts — STEP 95: which games are in the lobby.
//
// Today: a game is offered only when this platform has its slot service's address,
// in the catalog's own order. So Viking Raid is in the local lobby, after Synth Run
// (Q9), and NOT in a platform configured as production is. Later: its release is an
// address in production's settings, and nothing else here changes.
//
// WHY CHILD PROCESSES: SLOT_SERVICES is read once, when the module loads.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const catalogWith = (services: string | undefined): string[] => {
  const env = { ...process.env };
  if (services === undefined) delete env.SLOT_SERVICES;
  else env.SLOT_SERVICES = services;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `import { CATALOG } from ${JSON.stringify(new URL('../dist/catalog/games.js', import.meta.url).href)}; console.log(JSON.stringify(CATALOG.map((g) => g.id)));`], { env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout) as string[];
};

test('AS PRODUCTION IS SET (Synth Run alone, any address), and by default: Viking Raid is NOT offered', () => {
  assert.deepEqual(catalogWith('synth-run=https://example.lambda-url.ap-southeast-2.on.aws'), ['synth-run']);
  assert.deepEqual(catalogWith(undefined), ['synth-run']);
});

test('LOCALLY, with both addresses (local.env): both, Synth Run first, whatever order they are written in', () => {
  const local = /^SLOT_SERVICES=(.+)$/m.exec(readFileSync(new URL('../local.env', import.meta.url), 'utf8'))?.[1]?.trim();
  assert.deepEqual(catalogWith(local), ['synth-run', 'viking-raid']);
  assert.deepEqual(catalogWith('viking-raid=http://b,synth-run=http://a'), ['synth-run', 'viking-raid']);
});
