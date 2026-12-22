// client/test/gameSeam.test.ts — STEP 93 (ARCHITECTURE §6.7): the seam's rules, in
// Node, with a fake screen and the stand-in game client.
//
// Today: a game with NO client code is told nothing and holds nothing (Synth
// Run); each of the six calls does what §6.7 says; a round is requested only while
// the server says free, only at rest, connected, revealed and with no popup open;
// a request after a failure waits out the backoff; a game that throws is dropped
// and the player's controls come back. Later: a rule added to the seam starts here.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { AttachGameClient, GameKernel, GamePopup, SlotStateResponse, SpinResult } from '../src/core/gameClient.ts';
import { game, paytableContent, stage, topBar } from '../src/core/layout.ts';
import { createGameSeam, suppliedRules } from '../src/game/GameSeam.ts';
import type { SeamPorts } from '../src/game/GameSeam.ts';
import { attach as stub, rulesSection as stubRules } from './fixtures/gameClientStub.ts';

const FREE = { kind: 'free', betLevel: 1, totalBet: 200_000 } as const;
const PAID = { kind: 'paid' } as const;
const entry = (state: unknown, nextRound: SlotStateResponse['nextRound']): SlotStateResponse => ({ schemaVersion: 1, gameId: 'test-game', state, nextRound });
const result = (state: unknown, free: boolean, nextRound: SlotStateResponse['nextRound'] = FREE): SpinResult => ({
  schemaVersion: 1, roundId: 'r', reelStops: [0, 0, 0, 0, 0], totalWin: 0, balanceAfterBet: 1, balance: 1, events: [],
  xpGained: 0, progress: { level: 1, xp: 0, xpToNext: 1 }, free, state, nextRound,
});
const flush = async (): Promise<void> => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

/** A screen that records everything, with a clock the test moves. */
function screen(attach: AttachGameClient | null) {
  const log: string[] = [];
  const s = { idle: true, ready: true, plate: null as string | null, popup: null as { view: GamePopup; press: () => void } | null, box: null as string | null };
  let now = 0;
  const timers: { at: number; run: () => void }[] = [];
  const ports: SeamPorts = {
    idle: () => s.idle,
    ready: () => s.ready,
    startRound: () => {
      log.push('START');
      s.idle = false;
    },
    stopAutoplay: () => log.push('autoplay off'),
    controlsChanged: () => log.push(`held ${String(seam.held)}`),
    setPlate: (text) => {
      s.plate = text;
    },
    showPopup: (view, press) => {
      s.popup = { view, press };
      log.push(`popup ${view.title}`);
    },
    hidePopup: () => {
      s.popup = null;
    },
    showTotal: (label, coins) => {
      s.box = `${label} ${String(coins)}`;
    },
    after: (ms, run) => {
      const t = { at: now + ms, run };
      timers.push(t);
      return () => {
        const i = timers.indexOf(t);
        if (i >= 0) timers.splice(i, 1);
      };
    },
    soon: queueMicrotask,
    warn: (m) => log.push(`WARN ${m.slice(0, 60)}`),
  };
  const seam = createGameSeam(attach, ports, [500, 1000, 2000]);
  const tick = async (ms: number): Promise<void> => {
    now += ms;
    for (const t of timers.filter((x) => x.at <= now)) {
      timers.splice(timers.indexOf(t), 1);
      t.run();
    }
    await flush();
  };
  /** One round, as the screen plays it. */
  const round = (r: SpinResult) => {
    s.idle = false;
    seam.roundStarted();
    const landing = seam.landed(r, entry(r.state, r.nextRound ?? PAID));
    s.idle = true;
    seam.rested(entry(r.state, r.nextRound ?? PAID));
    return landing;
  };
  /** Read through a call: each press changes it, and a property read would keep the last check's type. */
  const popup = () => s.popup;
  return { seam, s, log, tick, round, timers, popup };
}

test('a game with NO client code (Synth Run): nothing held, nothing shown, no landing changed, no round started', async () => {
  const { seam, s, log, round } = screen(null);
  seam.enter(entry(null, PAID));
  seam.revealed();
  assert.equal(round(result(null, false, PAID)), null);
  await flush();
  assert.deepEqual({ attached: seam.attached, held: seam.held, log, plate: s.plate, popup: s.popup, box: s.box }, { attached: false, held: false, log: [], plate: null, popup: null, box: null });
});

test('ANY RETURN (D29, D39): straight into the free rounds, no popup, controls held, the plate up, and NOT before the reveal', async () => {
  const { seam, s, log } = screen(stub);
  seam.enter(entry({ left: 4, running: 900 }, FREE));
  await flush();
  assert.equal(s.plate, 'ROUNDS LEFT: 4');
  assert.equal(seam.held, true);
  assert.ok(!log.includes('START'), 'the cover is still up');
  seam.revealed();
  await flush();
  assert.equal(log.filter((l) => l === 'START').length, 1);
  assert.equal(s.popup, null);
  seam.roundStarted();
  assert.equal(s.plate, 'ROUNDS LEFT: 3', 'the counter drops as the round starts (D38)');
  assert.equal(s.box, 'RUNNING 900');
});

test('A WHOLE FEATURE: trigger → START popup → free rounds by themselves → more → the end popup → released', async () => {
  const { seam, s, log, round, tick, popup } = screen(stub);
  seam.enter(entry(null, PAID));
  seam.revealed();
  const trigger = round(result({ left: 2, running: 300, added: 2 }, false));
  assert.deepEqual(trigger, { stageAOnly: true, winBox: null, insteadOfLoss: 'ROUNDS WON' });
  assert.ok(log.includes('autoplay off'));
  await flush();
  assert.equal(popup()?.view.title, 'ROUNDS WON');
  assert.deepEqual(popup()?.view.lines, ['2 ROUNDS', 'AT 200,000']);
  assert.ok(!log.includes('START'), 'nothing happens until START is pressed (D19)');
  popup()?.press();
  await flush();
  assert.equal(log.filter((l) => l === 'START').length, 1);

  const more = round(result({ left: 3, running: 800, added: 2 }, true));
  assert.deepEqual(more?.winBox, { label: 'RUNNING', from: 300, to: 800 });
  await flush();
  assert.equal(popup()?.view.title, '2 MORE');
  assert.equal(log.filter((l) => l === 'START').length, 1, 'not under the popup');
  await tick(1200); // it closes by itself (D22)
  assert.equal(popup(), null);
  assert.equal(log.filter((l) => l === 'START').length, 2);

  round(result({ left: 0, running: 1000, added: 0 }, true, PAID));
  await flush();
  assert.equal(popup()?.view.title, 'DONE');
  assert.equal(seam.held, true, 'held until the button (D28)');
  popup()?.press();
  await flush();
  assert.deepEqual({ held: seam.held, plate: s.plate, box: s.box }, { held: false, plate: null, box: 'TOTAL 1000' });
  assert.equal(log.filter((l) => l === 'START').length, 2, 'the next round is PAID: only the player starts it');
});

const raw = (use: (k: GameKernel) => void): AttachGameClient => (k) => ({ entered: () => { use(k); }, roundStarted: () => {}, landed: () => null, rested: () => { k.requestFreeRound(); } });

test('requestFreeRound is IGNORED while the server says the next round is paid', async () => {
  const { seam, log } = screen(raw((k) => { k.requestFreeRound(); }));
  seam.enter(entry(null, PAID));
  seam.revealed();
  await flush();
  assert.ok(!log.includes('START'));
  assert.ok(log.some((l) => l.startsWith('WARN')));
});

test('a request made WHILE A POPUP IS OPEN waits until it closes', async () => {
  const { seam, s, log, popup } = screen(raw((k) => {
    k.popup({ title: 'P', lines: [], button: 'OK', closed: () => {} });
    k.requestFreeRound();
  }));
  seam.enter(entry({}, FREE));
  seam.revealed();
  await flush();
  assert.equal(s.popup?.view.title, 'P');
  assert.ok(!log.includes('START'), 'nothing spins behind a popup');
  popup()?.press();
  await flush();
  assert.equal(log.filter((l) => l === 'START').length, 1);
});

test('a request WAITS for the connection, then starts once', async () => {
  const { seam, s, log } = screen(raw((k) => { k.requestFreeRound(); }));
  s.ready = false;
  seam.enter(entry({}, FREE));
  seam.revealed();
  await flush();
  assert.ok(!log.includes('START'));
  s.ready = true;
  seam.connectionReady();
  seam.connectionReady();
  assert.equal(log.filter((l) => l === 'START').length, 1);
});

test('A FAILED ROUND: the next request waits out the backoff, longer each time, and a landed round resets it', async () => {
  const { seam, s, log, tick } = screen(raw((k) => { k.requestFreeRound(); }));
  seam.enter(entry({}, PAID));
  seam.revealed();
  const starts = (): number => log.filter((l) => l === 'START').length;
  for (const [i, ms] of [500, 1000, 2000, 2000].entries()) {
    seam.roundFailed();
    s.idle = true;
    seam.rested(entry({}, FREE));
    await tick(ms - 1);
    assert.equal(starts(), i, `no start before ${String(ms)} ms`);
    await tick(1);
    assert.equal(starts(), i + 1);
  }
  seam.landed(result({}, true), entry({}, FREE));
  s.idle = true;
  seam.rested(entry({}, FREE));
  await flush();
  assert.equal(starts(), 5, 'at once again');
});

test('A ROUND NEVER PLAYED: the game is told `entered` again: no popup again, and the round is asked for again', async () => {
  const { seam, s, log, round, tick, popup } = screen(stub);
  seam.enter(entry(null, PAID));
  seam.revealed();
  round(result({ left: 3, running: 0, added: 3 }, false));
  popup()?.press();
  await flush();
  const popups = (): number => log.filter((l) => l.startsWith('popup')).length;
  assert.equal(popups(), 1);
  seam.roundStarted();
  assert.equal(s.plate, 'ROUNDS LEFT: 2');
  seam.roundFailed();
  s.idle = true;
  seam.rested(entry({ left: 3, running: 0, added: 3 }, FREE));
  assert.equal(s.plate, 'ROUNDS LEFT: 3', "back to the server's word");
  await tick(500);
  assert.equal(popups(), 1, 'the same state is not news');
  assert.equal(log.filter((l) => l === 'START').length, 2);
});

test('ANOTHER TAB PLAYED THE LAST ROUND: this tab lets go of the controls instead of waiting for ever', async () => {
  const { seam, s, log } = screen(stub);
  seam.enter(entry({ left: 1, running: 500 }, FREE));
  seam.revealed();
  await flush();
  seam.roundStarted();
  seam.roundFailed(); // refused 409: the state moved on
  s.idle = true;
  seam.rested(entry({}, PAID)); // what slot.state says now
  await flush();
  assert.deepEqual({ held: seam.held, plate: s.plate, popup: s.popup }, { held: false, plate: null, popup: null });
  assert.equal(log.filter((l) => l === 'START').length, 1);
});

test('A GAME THAT THROWS is dropped: controls released, plate and popup gone, later moments safe', async () => {
  const bad: AttachGameClient = (k) => ({
    entered: () => {
      k.holdControls(true);
      k.setPlate('X');
      k.popup({ title: 'P', lines: [], button: 'OK', closed: () => {} });
    },
    roundStarted: () => {},
    landed: () => {
      throw new Error('game bug');
    },
    rested: () => {
      throw new Error('must never run');
    },
  });
  const { seam, s, round, log } = screen(bad);
  seam.enter(entry({}, FREE));
  assert.equal(seam.held, true);
  assert.equal(round(result({}, true)), null, 'shown as any round');
  assert.deepEqual({ attached: seam.attached, held: seam.held, plate: s.plate, popup: s.popup }, { attached: false, held: false, plate: null, popup: null });
  assert.equal(log.filter((l) => l.startsWith('WARN')).length, 1);
  assert.equal(seam.nextRound().kind, 'free', "the server's word is kept: the rounds are still owed");
});

test('LEAVING: a timed popup and a waiting request never fire afterwards', async () => {
  const { seam, s, log, tick, timers } = screen(stub);
  seam.enter(entry({ left: 1, running: 0 }, FREE));
  seam.revealed();
  await flush();
  const before = log.length;
  seam.landed(result({ left: 3, running: 0, added: 2 }, true), entry({}, FREE));
  s.idle = true;
  seam.rested(entry({ left: 3, running: 0, added: 2 }, FREE));
  seam.destroy();
  assert.equal(timers.length, 0);
  await tick(10_000);
  assert.deepEqual(log.slice(before), ['autoplay off', 'popup 2 MORE']);
});

test('the plate sits between the top bar and the reel frame, touching neither (GDD D20, §8.4)', () => {
  assert.ok(game.plate.y > topBar.height, 'below the top bar');
  assert.ok(game.plate.y + game.plate.height < game.reelFrame.y, 'above the frame');
  assert.equal(game.plate.x * 2 + game.plate.width, stage.width, 'centred');
});

// STEP 97 (Q60 a): the RULES section a game's client code supplies.
const page = { hasPicture: (id: string): boolean => id === 'symbol.thumb.x', maxSentences: paytableContent.rules.supplied.sentences.length };

test('RULES: the section is the game\'s own, and its sentences FOLLOW THE DATA it is handed', () => {
  const none = (m: string): void => { assert.fail(m); };
  const of = (rounds: number) => suppliedRules(stubRules, { picture: 'symbol.thumb.x', rounds }, page, none);
  assert.deepEqual(of(8), { picture: 'symbol.thumb.x', title: 'ROUNDS', sentences: ['This game gives 8 rounds.'] });
  assert.deepEqual(of(9)?.sentences, ['This game gives 9 rounds.']);
});

test('RULES: a game with no client code, or whose code has no section, shows none, and nothing is logged', () => {
  const none = (m: string): void => { assert.fail(m); };
  assert.equal(suppliedRules(null, { picture: 'symbol.thumb.x', rounds: 8 }, page, none), null);
  assert.equal(suppliedRules(stubRules, undefined, page, none), null);
});

test('RULES: a section that cannot be drawn costs the game its section, says why once, and throws nothing', () => {
  const said: string[] = [];
  const warn = (_m: string, error?: unknown): void => { said.push(error instanceof Error ? error.message : String(error)); };
  const section = (picture: string, n: number) => () => ({ picture, title: 'T', sentences: Array.from({ length: n }, () => 's') });
  assert.equal(suppliedRules(() => { throw new Error('broken'); }, {}, page, warn), null);
  assert.equal(suppliedRules(section('symbol.thumb.y', 1), {}, page, warn), null, 'a picture the pack has not got');
  assert.equal(suppliedRules(section('symbol.thumb.x', 4), {}, page, warn), null, 'more lines than the page holds');
  assert.equal(suppliedRules(section('symbol.thumb.x', 0), {}, page, warn), null, 'no line at all');
  assert.equal(said.length, 4);
  assert.match(said[0] ?? '', /broken/);
  assert.notEqual(suppliedRules(section('symbol.thumb.x', 3), {}, page, warn), null, 'three is the most');
});
