// games/viking-raid/client/test/freeGames.test.ts — STEP 98 (VR-3): what the player sees,
// moment by moment, on the service's own states.
//
// Today: a whole feature, every way into and out of one, and the states that cannot be
// shown. Later: a case for each new thing the free games show. WHY HERE:
// `pnpm --filter @rfs/client test` runs games/*/client/test.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { TIMES } from '../config.ts';
import { attach } from '../index.ts';
import { BET, CASES, FREE, PAID, play } from './fakeKernel.ts';

mock.timers.enable({ apis: ['setTimeout'] });
const wait = (ms: number): void => { mock.timers.tick(ms); };

const inBase = () => {
  const g = play(attach);
  g.enter(null, PAID);
  return g;
};
/** In a feature, with START pressed. */
const started = () => {
  const g = inBase();
  g.round(CASES.trigger, false);
  g.close();
  return g;
};

test('THE BASE GAME is left alone: nothing held, nothing shown, a round shown as any round', () => {
  for (const state of [null, {}]) {
    const g = play(attach);
    g.enter(state, PAID);
    assert.equal(g.round(CASES.nothing, false), null);
    wait(10_000);
    assert.deepEqual(g.now(), { plate: null, held: false, box: null, popup: null, popups: 0, asked: 0, autoplayStopped: 0 });
  }
});

test('THE TRIGGER: autoplay off and the controls held AS IT LANDS; its own win, all symbols together; then START, and nothing until it is pressed', () => {
  const g = inBase();
  g.start();
  const landing = g.land(CASES.trigger, false);
  assert.deepEqual(landing, { stageAOnly: true, winBox: null, insteadOfLoss: 'FREE GAMES' });
  assert.deepEqual([g.now().autoplayStopped, g.now().held, g.now().popup], [1, true, null]);

  g.rest(CASES.trigger);
  const { popup, plate } = g.now();
  assert.equal(plate, 'FREE GAMES REMAINING: 8');
  assert.deepEqual([popup?.title, popup?.lines], ['FREE GAMES', ['8 FREE GAMES', 'AT YOUR BET OF 500,000']]);
  assert.ok(popup !== null && 'button' in popup && popup.button === 'START');
  wait(60_000);
  assert.equal(g.now().asked, 0);
  g.close();
  assert.equal(g.now().asked, 1);
});

test('a round that WON NOTHING is seen before the popup covers it; the trigger, a retrigger and the last game', () => {
  const after = (g: ReturnType<typeof play>, title: string): void => {
    assert.equal(g.now().popup, null, `${title}: not at once`);
    assert.equal(g.now().held, true);
    wait(TIMES.beforePopupAfterNoWin - 1);
    assert.equal(g.now().popup, null);
    wait(1);
    assert.equal(g.now().popup?.title, title);
  };
  const g = inBase();
  g.round(CASES.triggerNoWin, false);
  after(g, 'FREE GAMES');
  g.close();
  g.round(CASES.retriggerNoWin, true);
  after(g, '5 MORE FREE GAMES');

  const last = play(attach);
  last.enter(CASES.oneLeft.state, FREE);
  last.round(CASES.lastNothing, true);
  after(last, 'FEATURE COMPLETED');
});

test('A FREE GAME: the counter drops AS IT STARTS, the running figure stays up and rolls from one server figure to the next, and the next game follows by itself', () => {
  const g = started();
  g.start();
  assert.equal(g.now().plate, 'FREE GAMES REMAINING: 7');
  assert.equal(g.now().box, 'FREE GAMES WIN 100000', "it starts at the trigger spin's win (D42)");
  assert.deepEqual(g.land(CASES.freeWin, true), { stageAOnly: true, winBox: { label: 'FREE GAMES WIN', from: 100_000, to: 5_150_000 }, insteadOfLoss: null });
  assert.equal(g.now().asked, 1, 'not before it is over on screen');
  g.rest(CASES.freeWin);
  assert.deepEqual([g.now().plate, g.now().asked, g.now().popup, g.now().held], ['FREE GAMES REMAINING: 7', 2, null, true]);
});

test('a free game that wins nothing keeps the running figure up', () => {
  const g = started();
  g.start();
  assert.deepEqual(g.land(CASES.oneLeft, true)?.winBox, { label: 'FREE GAMES WIN', from: 100_000, to: 100_000 });
});

test('A RETRIGGER: the counter goes up as it lands, the popup closes itself, then the next game', () => {
  const g = started();
  g.start();
  g.land(CASES.retrigger, true);
  assert.equal(g.now().plate, 'FREE GAMES REMAINING: 10');
  g.rest(CASES.retrigger);
  const { popup } = g.now();
  assert.deepEqual([popup?.title, popup?.lines], ['5 MORE FREE GAMES', ['FREE GAMES REMAINING: 10']]);
  assert.ok(popup !== null && 'closeAfterMs' in popup && popup.closeAfterMs === TIMES.retriggerPopup);
  assert.equal(g.now().asked, 1);
  g.close();
  assert.equal(g.now().asked, 2);
  assert.equal(g.now().autoplayStopped, 1, 'only the trigger had an autoplay to stop');
});

test('A RETRIGGER ON THE LAST GAME: 0, then 5, and the feature is not over', () => {
  const g = play(attach);
  g.enter(CASES.oneLeft.state, FREE);
  g.start();
  assert.equal(g.now().plate, 'FREE GAMES REMAINING: 0');
  g.land(CASES.retriggerOnLast, true);
  g.rest(CASES.retriggerOnLast);
  assert.equal(g.now().plate, 'FREE GAMES REMAINING: 5');
  assert.equal(g.now().popup?.title, '5 MORE FREE GAMES');
  g.close();
  assert.equal(g.now().asked, 2);
});

test("THE END: the free games' own total, then COLLECT lets go and the box shows the combined win", () => {
  const g = play(attach);
  g.enter(CASES.oneLeft.state, FREE);
  g.round(CASES.lastWin, true);
  const { popup } = g.now();
  assert.deepEqual([popup?.title, popup?.lines], ['FEATURE COMPLETED', ['TOTAL WIN', '5,050,000']]);
  assert.ok(popup !== null && 'button' in popup && popup.button === 'COLLECT');
  assert.deepEqual([g.now().held, g.now().plate, g.now().asked], [true, 'FREE GAMES REMAINING: 0', 1], 'held until COLLECT (D28)');
  g.close();
  assert.deepEqual([g.now().held, g.now().plate, g.now().box, g.now().asked], [false, null, 'COMBINED WIN 5150000', 1]);
  g.start();
  assert.deepEqual([g.now().box, g.now().plate], [null, null], 'the next paid spin is an ordinary one');
});

test('a feature that won nothing says 0', () => {
  const g = play(attach);
  g.enter(CASES.lastNothing.state, PAID);
  assert.deepEqual(g.now().popup?.lines, ['TOTAL WIN', '0']);
});

test('ANY RETURN goes straight in, with no popup, even when the last round was the trigger or a retrigger (START left unpressed)', () => {
  for (const [r, left] of [[CASES.trigger, 8], [CASES.retrigger, 10], [CASES.freeWin, 7]] as const) {
    const g = play(attach);
    g.enter(r.state, FREE);
    wait(10_000);
    assert.deepEqual([g.now().popups, g.now().asked, g.now().held, g.now().plate], [0, 1, true, `FREE GAMES REMAINING: ${String(left)}`]);
  }
});

test('A RETURN TO A FINISHED FEATURE: FEATURE COMPLETED at once, with the same totals (Q52 a, Q61)', () => {
  const g = play(attach);
  g.enter(CASES.lastWin.state, PAID);
  assert.deepEqual([g.now().popup?.lines[1], g.now().held, g.now().box, g.now().asked], ['5,050,000', true, 'FREE GAMES WIN 5150000', 0]);
  g.close();
  assert.deepEqual([g.now().held, g.now().box], [false, 'COMBINED WIN 5150000']);
});

test("A GAME THAT WAS NEVER PLAYED: the counter goes back to the server's word, no popup again, and it is asked for again", () => {
  const g = started();
  g.start();
  assert.equal(g.now().plate, 'FREE GAMES REMAINING: 7');
  g.enter(CASES.trigger.state, FREE);
  assert.deepEqual([g.now().plate, g.now().popups, g.now().asked, g.now().held], ['FREE GAMES REMAINING: 8', 1, 2, true]);
});

test('ANOTHER TAB finished the feature, or finished it and spun on: this one shows the end, or lets go', () => {
  const shown = started();
  shown.start();
  shown.enter(CASES.lastWin.state, PAID);
  assert.equal(shown.now().popup?.title, 'FEATURE COMPLETED');

  const gone = started();
  gone.start();
  gone.enter({}, PAID);
  assert.deepEqual([gone.now().held, gone.now().plate, gone.now().popup, gone.now().asked], [false, null, null, 1]);
});

test('A PAID SPIN NEVER PLAYED, AFTER COLLECT: the same feature is not shown twice in one visit, and a different one is', () => {
  const g = play(attach);
  g.enter(CASES.lastWin.state, PAID);
  g.close();
  g.start();
  g.enter(CASES.lastWin.state, PAID);
  assert.deepEqual([g.now().popups, g.now().held, g.now().plate], [1, false, null]);
  g.enter(CASES.lastNothing.state, PAID);
  assert.equal(g.now().popups, 2);
});

test('EVERY COIN FIGURE IS THE ONE SENT, never a sum: figures that do not add up are shown as they are', () => {
  const odd = (remaining: number, featureWin: number, combinedWin: number) => ({ v: 1, remaining, betLevel: 3, totalBet: BET, awarded: 0, triggerWin: 1, featureWin, combinedWin, complete: remaining === 0 });
  const g = play(attach);
  g.enter(odd(1, 20, 7_000), FREE);
  g.start();
  assert.equal(g.now().box, 'FREE GAMES WIN 7000');
  const r = { state: odd(0, 300, 90_000), next: PAID, win: 5 };
  assert.deepEqual(g.land(r, true)?.winBox, { label: 'FREE GAMES WIN', from: 7_000, to: 90_000 });
  g.rest(r);
  assert.equal(g.now().popup?.lines[1], '300');
  g.close();
  assert.equal(g.now().box, 'COMBINED WIN 90000');
});

test('A STATE THAT CANNOT BE READ throws, saying why, before anything is held; the kernel then plays on with SPIN', () => {
  const good = CASES.freeWin.state as Record<string, unknown>;
  const bad: readonly (readonly [unknown, typeof PAID, RegExp])[] = [
    ['free games', PAID, /not an object/],
    [[good], FREE, /not an object/],
    [{ ...good, v: 2 }, FREE, /version is 2/],
    [{ ...good, remaining: '7' }, FREE, /remaining is not/],
    [{ ...good, awarded: -1 }, FREE, /awarded is not/],
    [{ ...good, featureWin: 0.5 }, FREE, /featureWin is not/],
    [{ ...good, combinedWin: undefined }, FREE, /combinedWin is not/],
    [good, PAID, /says games are left/],
    [{ ...good, remaining: 0, complete: true }, FREE, /says no games are left/],
    [{ ...good, complete: true }, FREE, /says no games are left/],
    [{ ...good, remaining: 0 }, PAID, /says games are left/],
    [{}, FREE, /holds no feature/],
    [null, FREE, /holds no feature/],
  ];
  for (const [state, next, because] of bad) {
    const g = play(attach);
    assert.throws(() => { g.enter(state, next); }, because);
    assert.deepEqual([g.now().held, g.now().plate, g.now().asked], [false, null, 0]);
    assert.throws(() => inBase().land({ state, next, win: 0 }, false), because);
  }
});

test('one game is a GAME, and a thousand has its comma', () => {
  const g = inBase();
  const won = (n: number) => ({ state: { ...(CASES.trigger.state as object), remaining: n, awarded: n }, next: FREE, win: 1 });
  g.round(won(1), false);
  assert.equal(g.now().popup?.lines[0], '1 FREE GAME');
  g.close();
  g.round(won(1_000), true);
  assert.deepEqual([g.now().popup?.title, g.now().plate], ['1,000 MORE FREE GAMES', 'FREE GAMES REMAINING: 1,000']);
});
