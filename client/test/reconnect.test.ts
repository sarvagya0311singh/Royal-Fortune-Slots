// client/test/reconnect.test.ts — the automatic reconnect's rule, its numbers
// and the connection machine's new rows (step 62, debt 122).
//
// Today: which close codes reconnect by themselves (4003 and 1006 only; 4001,
// 4002 and every other code keep step 26's overlay), the backoff (0.5, 1, 2, 4,
// 8, 8 s … inside 30 s), and the table: DROPPED only from READY, RECONNECTING's
// three rows, CONNECTING / LOST / EXPIRED unchanged. Later: a change to any of
// these numbers or rows is a change to this file first.
//
// WHY THESE FILES CAN BE TESTED IN NODE: `reconnect.ts` imports only
// `@rfs/contracts`' constant and `connectionTransitions.ts` imports nothing. The
// machine that RUNS the attempts (`connection.ts`) reads `import.meta.env` and is
// proved in the browser and under Compose (the step doc).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CLOSE_ACCOUNT_DELETED, CLOSE_IDLE_EXPIRED, CLOSE_SERVER_RESTART } from '@rfs/contracts';

import { connectionTransitions, CONN_STATES } from '../src/core/net/connectionTransitions.ts';
import { attemptTimes, CLOSE_ABNORMAL, delayBefore, RECONNECT, reconnectsAutomatically } from '../src/core/net/reconnect.ts';

test('only a server restart (4003) and an abnormal close (1006) reconnect by themselves', () => {
  assert.equal(CLOSE_SERVER_RESTART, 4003);
  assert.equal(CLOSE_ABNORMAL, 1006);
  assert.equal(reconnectsAutomatically(CLOSE_SERVER_RESTART), true);
  assert.equal(reconnectsAutomatically(CLOSE_ABNORMAL), true);
  // Step 26's overlays, unchanged: idle timeout, deleted account, and every other close.
  for (const code of [CLOSE_IDLE_EXPIRED, CLOSE_ACCOUNT_DELETED, 1000, 1001, 1005, 1009, 1011]) {
    assert.equal(reconnectsAutomatically(code), false, `code ${String(code)}`);
  }
});

test('the backoff: 0.5, 1, 2, 4, 8 s, capped at 8 s; six attempts inside the 30 s window', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(delayBefore), [500, 1_000, 2_000, 4_000, 8_000, 8_000, 8_000]);
  assert.equal(RECONNECT.windowMs, 30_000);
  assert.deepEqual(attemptTimes(), [500, 1_500, 3_500, 7_500, 15_500, 23_500]);
  // The next one would start at 31.5 s: outside the window.
  assert.ok(23_500 + delayBefore(7) > RECONNECT.windowMs);
});

test('the machine: DROPPED only from READY; RECONNECTING → READY, itself, or LOST; the rest unchanged', () => {
  assert.equal(connectionTransitions.READY.DROPPED, 'RECONNECTING');
  assert.deepEqual(connectionTransitions.RECONNECTING, { SESSION_OPENED: 'READY', CLOSED: 'RECONNECTING', GAVE_UP: 'LOST' });
  for (const state of CONN_STATES) {
    if (state !== 'READY') assert.equal('DROPPED' in connectionTransitions[state], false, `${state} must not take DROPPED`);
  }
  // A close while CONNECTING (the page load, or the player's own RECONNECT) is still LOST.
  assert.deepEqual(connectionTransitions.CONNECTING, { SESSION_OPENED: 'READY', CLOSED: 'LOST' });
  assert.equal(connectionTransitions.READY.CLOSED, 'LOST');
  assert.equal(connectionTransitions.READY.EXPIRED, 'EXPIRED');
  assert.deepEqual(connectionTransitions.EXPIRED, { RECONNECT: 'CONNECTING' });
  assert.deepEqual(connectionTransitions.LOST, { RECONNECT: 'CONNECTING', RETRY: 'CONNECTING' });
});
