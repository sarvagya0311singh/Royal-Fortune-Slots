// games/viking-raid/service/test/process.test.ts — the two WRAPPERS: the service as
// a real process on a port, and as the function a Lambda would call.
//
// Today: `index.ts` is started as `pnpm slot:viking` starts it (the validator gate
// included), asked for one config and a few spins, and stopped; then again as
// `pnpm slot:viking:debug` does. `lambda.ts` is called directly with Function URL
// events. Later: unchanged.
//
// WHY ITS OWN FILE: every other test calls `spin()` in-process, so none of them
// would notice a service that does not start, does not parse a body, or starts with
// its debug gate open.
//
// THE PORT is 4110, the default, when it is free, so the default itself is proved.
// When it is taken (the owner's own `pnpm slot:viking` is running), a free port is
// used through PORT and the line printed says so. Only processes this test started
// are ever stopped.

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { test } from 'node:test';

import { handle } from '../dist/handler.js';
import { handler } from '../dist/lambda.js';
import { DEFINITION } from '../dist/math.js';
import type { Outcome } from './player.ts';

const SERVICE = join(import.meta.dirname, '..');
/** A trigger, traced in freeGames.test.ts: 8 free games. */
const TRIGGER = [16, 10, 6, 9, 9];

/** `port` if nothing listens on it, otherwise any free one. */
async function freePort(port: number): Promise<number> {
  const probe = createServer();
  const listening = await new Promise<boolean>((resolve) => {
    probe.once('error', () => { resolve(false); });
    probe.listen(port, () => { resolve(true); });
  });
  if (!listening) return freePort(0);
  const found = (probe.address() as AddressInfo).port;
  probe.close();
  await once(probe, 'close');
  return found;
}

/** Start the built service, run `use` against it, and stop it whatever happens. */
async function withService(args: readonly string[], use: (origin: string, output: () => string) => Promise<void>): Promise<void> {
  const port = await freePort(4110);
  const env: NodeJS.ProcessEnv = { ...process.env };
  // As a terminal with nothing set would start it: the gate and the log at their defaults.
  delete env.SLOT_DEBUG;
  delete env.LOG;
  delete env.PORT;
  if (port !== 4110) env.PORT = String(port);
  const child = spawn(process.execPath, [...args, 'dist/index.js'], { cwd: SERVICE, env });
  let output = '';
  child.stdout.on('data', (chunk: Buffer) => { output += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk: Buffer) => { output += chunk.toString('utf8'); });
  try {
    for (let waited = 0; !output.includes('then RESTART'); waited += 50) {
      if (child.exitCode !== null || waited > 20_000) throw new Error(`the service did not start:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    console.log(`  started on ${String(port)}${port === 4110 ? '' : ' (4110 was taken)'}`);
    await use(`http://localhost:${String(port)}`, () => output);
  } finally {
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'exit');
    }
  }
}

const post = (origin: string, body: string): Promise<Response> =>
  fetch(`${origin}/slot/viking-raid/spin`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });

test('the service starts behind the validator, answers a config and a spin, and refuses forced stops', async () => {
  await withService([], async (origin, output) => {
    assert.match(output(), /math validated — 46 rules, all pass/);
    assert.match(output(), /debug gate SHUT/);

    const config = await fetch(`${origin}/slot/viking-raid/config`);
    assert.equal(config.status, 200);
    assert.equal(config.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await config.json(), DEFINITION);

    const spun = await post(origin, JSON.stringify({ schemaVersion: 1, betLevel: 0 }));
    assert.equal(spun.status, 200);
    const out = (await spun.json()) as Outcome;
    assert.match(String(out.seed), /^[0-9a-f]{32}$/, 'a real round is rolled from 128 bits');
    assert.ok('state' in out && 'next' in out, 'both, in every reply');
    console.log(`  a rolled spin: seed ${String(out.seed)} · stops [${out.reelStops.join(',')}] · win ${String(out.totalWin)}`);

    const forced = await post(origin, JSON.stringify({ schemaVersion: 1, betLevel: 0, forcedOffsets: TRIGGER }));
    assert.equal(forced.status, 400);
    assert.match(((await forced.json()) as { error: string }).error, /debug gate is shut/);

    assert.equal((await post(origin, '{ not json')).status, 400);
    assert.equal((await fetch(`${origin}/slot/synth-run/config`)).status, 404);
  });
});

test('started with debug.env, it says so loudly and plays a forced trigger, then its first free game', async () => {
  await withService(['--env-file=debug.env'], async (origin, output) => {
    assert.match(output(), /\*\*\* DEBUG GATE OPEN/);
    const trigger = (await (await post(origin, JSON.stringify({ schemaVersion: 1, betLevel: 0, forcedOffsets: TRIGGER }))).json()) as Outcome;
    assert.deepEqual(trigger.next, { kind: 'free', betLevel: 0, totalBet: 100_000 });
    const free = await post(origin, JSON.stringify({ schemaVersion: 1, betLevel: 0, free: true, state: trigger.state, forcedOffsets: [0, 0, 0, 0, 0] }));
    assert.equal(free.status, 200);
    assert.equal(((await free.json()) as { state: { remaining: number } }).state.remaining, 7);
  });
});

test('the Lambda adapter gives the same answers, from Function URL events', async () => {
  const event = (method: string, path: string, body?: string, isBase64Encoded = false) => ({
    rawPath: path,
    requestContext: { http: { method } },
    ...(body === undefined ? {} : { body }),
    isBase64Encoded,
  });
  const config = await handler(event('GET', '/slot/viking-raid/config'));
  assert.equal(config.statusCode, 200);
  assert.equal(config.body, JSON.stringify(handle({ method: 'GET', path: '/slot/viking-raid/config' }).body));

  const request = JSON.stringify({ schemaVersion: 1, betLevel: 0 });
  for (const e of [event('POST', '/slot/viking-raid/spin', request), event('POST', '/slot/viking-raid/spin', Buffer.from(request).toString('base64'), true)]) {
    const spun = await handler(e);
    assert.equal(spun.statusCode, 200);
    const out = JSON.parse(spun.body) as Outcome;
    assert.equal(out.gameId, 'viking-raid');
    assert.ok('state' in out && 'next' in out);
  }
  assert.equal((await handler(event('POST', '/slot/viking-raid/spin', '{ not json'))).statusCode, 400);
  assert.equal((await handler(event('POST', '/slot/viking-raid/spin'))).statusCode, 400);
  assert.equal((await handler(event('GET', '/nowhere'))).statusCode, 404);
});
