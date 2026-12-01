// packages/contracts/test/playerName.test.ts — the name guard, the one rule the
// client predicts and the platform enforces. Step 46.
//
// Today: step 46's "guest" rule — the four names the owner's brief names, the
// capitals and spaces around them, and the default name itself — plus step 31's
// refusals, so a reordering of the checks shows up here. Later: every new rule
// for a name gets its cases here first.
//
// WHY HERE AND NOT IN THE PLATFORM: `checkPlayerName` lives in this package,
// which imports nothing, so this test needs no build. The platform's own copy
// of the rule IS this function.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { checkPlayerName, GUEST_NAME_PREFIX, PLAYER_NAME_MAX } from '../src/index.ts';

test('the brief\'s three refusals: "Guest", " GUEST7" and "guestly"', () => {
  for (const name of ['Guest', ' GUEST7', 'guestly']) {
    const checked = checkPlayerName(name);
    assert.equal(checked.ok, false, `${JSON.stringify(name)} should be refused`);
    if (!checked.ok) assert.equal(checked.reason, 'reserved', `${JSON.stringify(name)}: ${checked.error}`);
  }
});

test('the brief\'s acceptance: "Tiger"', () => {
  assert.deepEqual(checkPlayerName('Tiger'), { ok: true, name: 'Tiger' });
});

test('any capitals, after trimming', () => {
  for (const name of ['guest', 'GUEST', 'gUeSt', 'GuEsT1024', '  guest  ', ' Guest Star']) {
    const checked = checkPlayerName(name);
    assert.ok(!checked.ok && checked.reason === 'reserved', `${JSON.stringify(name)} should be refused as reserved`);
  }
});

test('the default name itself can never be chosen', () => {
  const checked = checkPlayerName(`${GUEST_NAME_PREFIX}1024`);
  assert.ok(!checked.ok && checked.reason === 'reserved');
});

test('"guest" anywhere but the start is fine', () => {
  for (const name of ['The Guest', 'Gues', 'Gu est', 'aguest', 'My guest 7']) {
    const checked = checkPlayerName(name);
    assert.ok(checked.ok, `${JSON.stringify(name)} should be accepted`);
  }
});

test('a long "guest…" name is told the reason it can never pass, not its length', () => {
  const checked = checkPlayerName(`guest${'x'.repeat(PLAYER_NAME_MAX)}`);
  assert.ok(!checked.ok && checked.reason === 'reserved');
});

test('step 31\'s refusals still come first, in their order', () => {
  const control = checkPlayerName('guest\u0000');
  assert.ok(!control.ok && control.reason === 'control', 'the control guard runs on the raw text first');
  const empty = checkPlayerName('   ');
  assert.ok(!empty.ok && empty.reason === 'empty');
  const long = checkPlayerName('x'.repeat(PLAYER_NAME_MAX + 1));
  assert.ok(!long.ok && long.reason === 'length');
  assert.deepEqual(checkPlayerName(42), { ok: false, reason: 'type', error: 'a name must be text' });
});
