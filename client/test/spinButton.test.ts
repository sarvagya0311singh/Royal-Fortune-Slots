// client/test/spinButton.test.ts — §10.4's hold, and the autoplay start it names.
// Step 59.
//
// Today: the owner's ruling of 2026-12-03 (step 59, option a): a hold in
// PRESENTING means autoplay, and autoplay turned on in PRESENTING starts its
// first spin at once (ending Stage B, as a tap there does). Also: every other
// cell of the hold row is unchanged, and the machine accepts SPIN_PRESSED from
// PRESENTING. Later: every new row or rule of §10.4 gets its cases here first.
//
// WHY THESE TWO FILES CAN BE TESTED IN NODE: `SpinButtonIntents.ts` imports only
// types and `core/timing.ts` (which imports nothing), and `Autoplay.ts` only a
// type. Neither reads `import.meta.env`, which only Vite provides (debt 127's
// reason the reels have no test). The machine is NOT the real `SpinFsm` (its log
// reads `import.meta.env`): it is a fake with the three things autoplay uses.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SpinFsm } from '../src/core/fsm/SpinFsm.ts';
import { transitions } from '../src/core/fsm/transitions.ts';
import type { SpinEvent, SpinState } from '../src/core/fsm/transitions.ts';
import { createAutoplay } from '../src/game/Autoplay.ts';
import { intentFor, SPIN_BUTTON_INTENTS } from '../src/game/SpinButtonIntents.ts';

test("the ruling: a hold in PRESENTING means autoplay (intentFor('hold', 'PRESENTING'))", () => {
  assert.equal(SPIN_BUTTON_INTENTS.hold.PRESENTING, 'AUTOPLAY');
  assert.deepEqual(intentFor('hold', 'PRESENTING', { autoplay: false }), { event: null, autoplay: true });
});

test('the rest of the hold row is unchanged: IDLE autoplay, every other state nothing', () => {
  assert.equal(SPIN_BUTTON_INTENTS.hold.IDLE, 'AUTOPLAY');
  for (const state of ['SPINNING', 'STOPPING', 'EVALUATING', 'ERROR', 'RECOVERING'] as const) {
    assert.equal(SPIN_BUTTON_INTENTS.hold[state], null, `hold in ${state}`);
  }
});

test('a tap is unchanged: in PRESENTING it still spins once; during autoplay any gesture turns autoplay off', () => {
  assert.deepEqual(intentFor('tap', 'PRESENTING', { autoplay: false }), { event: 'SPIN_PRESSED', autoplay: null });
  assert.deepEqual(intentFor('hold', 'PRESENTING', { autoplay: true }), { event: null, autoplay: false });
  assert.deepEqual(intentFor('tap', 'PRESENTING', { autoplay: true }), { event: null, autoplay: false });
});

test('the machine accepts SPIN_PRESSED from PRESENTING (the path autoplay now takes from there)', () => {
  assert.equal(transitions.PRESENTING.SPIN_PRESSED, 'SPINNING');
});

/** A machine with only what `createAutoplay` uses: its state, `send`, `onChange`. */
function fakeMachine(state: SpinState): { fsm: SpinFsm; sent: SpinEvent[] } {
  const sent: SpinEvent[] = [];
  const fake = {
    state,
    send(event: SpinEvent): void {
      sent.push(event);
    },
    onChange(): () => void {
      return () => undefined;
    },
  };
  return { fsm: fake as unknown as SpinFsm, sent };
}

test('autoplay turned on in PRESENTING fires its first SPIN_PRESSED at once', () => {
  const { fsm, sent } = fakeMachine('PRESENTING');
  const autoplay = createAutoplay(fsm, () => true);
  autoplay.start();
  assert.deepEqual(sent, ['SPIN_PRESSED']);
  assert.equal(autoplay.running(), true);
});

test('autoplay turned on in IDLE still fires at once; in a running round it waits', () => {
  const idle = fakeMachine('IDLE');
  createAutoplay(idle.fsm, () => true).start();
  assert.deepEqual(idle.sent, ['SPIN_PRESSED']);
  for (const state of ['SPINNING', 'STOPPING', 'EVALUATING'] as const) {
    const running = fakeMachine(state);
    const autoplay = createAutoplay(running.fsm, () => true);
    autoplay.start();
    assert.deepEqual(running.sent, [], `started in ${state}`);
    assert.equal(autoplay.running(), true);
  }
});

test('autoplay turned on in PRESENTING with a bet the player cannot afford fires nothing and turns off', () => {
  const { fsm, sent } = fakeMachine('PRESENTING');
  const autoplay = createAutoplay(fsm, () => false);
  autoplay.start();
  assert.deepEqual(sent, []);
  assert.equal(autoplay.running(), false);
});
