// client/test/coverSequence.test.ts — the lobby cover's ORDER and L2's hold
// (step 72; the owner's ruling of 2026-12-11 for the return from a game, and
// L1/L2 of 2026-12-10).
//
// Today: on a virtual clock, with every step a promise the test resolves by
// hand: the cover goes up before the game is torn down; the lobby is revealed
// only after its pictures are decoded AND after the cover has been on screen
// 0.8 s; the background starts only after the reveal; and `holdCover` waits
// exactly the rest of the 0.8 s, counted from the cover's first painted frame,
// and not at all once it has passed. Later: a change to the order or to L2 is a
// change here first.
//
// WHY IT RUNS IN NODE: `core/coverSequence.ts` has no DOM; the cover itself
// (`ui/LoadingCover.ts`) is proved in the browser (the step doc).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { holdCover, runLobbyCover } from '../src/core/coverSequence.ts';
import type { Clock } from '../src/core/coverSequence.ts';
import { timing } from '../src/core/timing.ts';

/** A clock that moves only when the test moves it. */
function virtualClock() {
  let now = 0;
  const sleepers: { at: number; wake: () => void }[] = [];
  const clock: Clock = {
    now: () => now,
    wait: (ms) => new Promise((resolve) => sleepers.push({ at: now + ms, wake: resolve })),
  };
  const advanceTo = async (t: number): Promise<void> => {
    now = t;
    for (const s of sleepers.filter((x) => x.at <= t)) {
      sleepers.splice(sleepers.indexOf(s), 1);
      s.wake();
    }
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };
  return { clock, advanceTo, now: () => now };
}

/** A promise the test resolves by hand. */
function gate() {
  let open!: () => void;
  const p = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { p, open };
}

const flush = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

/** A whole return, every step logged with the virtual time it happened at. */
function aReturn() {
  const vc = virtualClock();
  const log: string[] = [];
  const at = (what: string) => log.push(`${what} @${String(vc.now())}`);
  const settled = gate();
  const pictures = gate();
  const painted = gate();
  let shownAt = -1;
  const done = runLobbyCover({
    show: () => at('cover shown'),
    leave: () => at('game torn down, lobby built'),
    settled: async () => {
      await settled.p;
      at('lobby settled');
      return ['a game'];
    },
    load: async () => {
      await pictures.p;
      at('pictures decoded');
    },
    hold: () => holdCover(painted.p, () => shownAt, vc.clock),
    reveal: () => at('REVEAL'),
    background: (games) => at(`background (${games.join(',')})`),
  });
  return {
    log,
    done,
    vc,
    settled,
    pictures,
    paint: (t: number) => {
      shownAt = t;
      painted.open();
    },
  };
}

test('the order: cover → game torn down → lobby settled → pictures decoded → 0.8 s → reveal → background', async () => {
  const r = aReturn();
  r.paint(16); // the cover's first painted frame
  await r.vc.advanceTo(100);
  r.settled.open();
  await flush();
  await r.vc.advanceTo(300);
  r.pictures.open();
  await flush();
  await r.vc.advanceTo(16 + timing.coverMinimumMs);
  await r.done;
  assert.deepEqual(r.log, [
    'cover shown @0',
    'game torn down, lobby built @0',
    'lobby settled @100',
    'pictures decoded @300',
    `REVEAL @${String(16 + timing.coverMinimumMs)}`,
    `background (a game) @${String(16 + timing.coverMinimumMs)}`,
  ]);
});

test('no reveal while the pictures are not decoded, however long the cover has been up', async () => {
  const r = aReturn();
  r.paint(16);
  r.settled.open();
  await flush();
  await r.vc.advanceTo(5_000);
  assert.ok(!r.log.some((l) => l.startsWith('REVEAL')), `revealed before the pictures: ${r.log.join(' | ')}`);
  r.pictures.open();
  await flush();
  await r.done;
  assert.equal(r.log.at(-2), 'REVEAL @5000');
});

test('no reveal before 0.8 s, even when everything was cached (the pictures "load" at once)', async () => {
  const r = aReturn();
  r.paint(16);
  r.settled.open();
  r.pictures.open();
  await flush();
  await r.vc.advanceTo(16 + timing.coverMinimumMs - 1);
  assert.ok(!r.log.some((l) => l.startsWith('REVEAL')), `revealed before ${String(timing.coverMinimumMs)} ms: ${r.log.join(' | ')}`);
  await r.vc.advanceTo(16 + timing.coverMinimumMs);
  await r.done;
  assert.equal(r.log.at(-2), `REVEAL @${String(16 + timing.coverMinimumMs)}`);
});

test('L2 counts from the cover’s first PAINTED frame, not from the order to show it', async () => {
  const vc = virtualClock();
  const painted = gate();
  let shownAt = -1;
  let held = false;
  void holdCover(painted.p, () => shownAt, vc.clock).then(() => (held = true));
  await vc.advanceTo(2_000); // nothing painted yet: no hold can end
  await flush();
  assert.equal(held, false);
  shownAt = 2_000;
  painted.open();
  await flush();
  await vc.advanceTo(2_000 + timing.coverMinimumMs - 1);
  assert.equal(held, false);
  await vc.advanceTo(2_000 + timing.coverMinimumMs);
  assert.equal(held, true);
});

test('the minimum is the one constant: 800 ms', () => {
  assert.equal(timing.coverMinimumMs, 800);
});
