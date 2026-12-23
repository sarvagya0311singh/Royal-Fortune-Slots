// client/test/reels.test.ts — THE REELS, without a browser. Step 104 (debt 127).
//
// Today: the real `ReelSpin` drives the real `ReelView`, whose real Pixi sprites are read
// back (`readCells` says which picture each of the 35 really draws). Only three things are
// made up: the ticker, the art (each symbol has a named place on a sheet with no pixels) and
// the server's answer. For BOTH games' own strips: every landing shows the strip at the
// server's stops; a STOP before or after the answer still lands there (step 45's bug); and
// the blurred pictures come and go with the speed. Later: a third game's strips are covered
// the day its folder exists.
//
// WHAT IT CANNOT SEE: how it looks. No pixel is drawn here.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { Application } from 'pixi.js';
import { Cache, Texture, TextureSource } from 'pixi.js';

import type { Assets, SpriteFrame } from '../src/core/assets.ts';
import { game as layout } from '../src/core/layout.ts';
import { timing } from '../src/core/timing.ts';
import { ReelSpin } from '../src/game/ReelSpin.ts';
import { createReelView, REEL_PAD_ROWS, REEL_POOL_DEPTH } from '../src/game/ReelView.ts';

const GAMES = new URL('../../games/', import.meta.url);
const games = readdirSync(GAMES).filter((g) => existsSync(new URL(`${g}/math/reelStrips.json`, GAMES)));
const stripsOf = (g: string): string[][] => (JSON.parse(readFileSync(new URL(`${g}/math/reelStrips.json`, GAMES), 'utf8')) as { base: string[][] }).base;

/** What §8.2 says is on screen: row `r` of a reel resting at `stop` is the strip there, wrapping. */
const at = (strip: readonly string[], row: number): string => strip[((row % strip.length) + strip.length) % strip.length] ?? '?';

const FRAME = 1000 / 60;

/** A machine at rest on `from`, with a clock the test moves. */
async function machine(strips: readonly (readonly string[])[], from: readonly number[] = strips.map(() => 0)) {
  const symbols = [...new Set(strips.flat())];
  for (const sheet of ['sharp', 'blur']) {
    if (!Cache.has(sheet)) Cache.set(sheet, new Texture({ source: new TextureSource({ width: 180 * 64, height: 180, resolution: 1 }) }));
  }
  const places = new Map<string, readonly [string, number]>(symbols.flatMap((s, i) => [[`symbol.${s.toLowerCase()}`, ['sharp', i] as const] as const, [`symbol.blur.${s.toLowerCase()}`, ['blur', i] as const] as const]));
  const art = {
    frameFor(id: string): SpriteFrame {
      const [imageUrl, i] = places.get(id) ?? assert.fail(`no picture '${id}'`);
      return { imageUrl, x: i * 180, y: 0, width: 180, height: 180, scale: 1, anchor: [0.5, 0.5] } as unknown as SpriteFrame;
    },
  } as unknown as Assets;
  const view = await createReelView(art, symbols);
  const app = { ticker: { add() {}, remove() {}, deltaMS: 0 } } as unknown as Application;
  const spin = new ReelSpin(app, view, (reel, row) => at(strips[reel] ?? [], row), from, symbols);
  const cells = () => view.readCells();
  return {
    spin,
    cells,
    /** Every sprite of every reel, top to bottom: what is drawn. */
    drawn: (): string[][] => strips.map((_, reel) => cells().filter((c) => c.reel === reel).map((c) => c.symbol)),
    /** Move the clock by `ms`, a frame at a time. */
    run(ms: number, frame = FRAME): void {
      for (let left = ms; left > 1e-9; left -= frame) spin.advance(Math.min(frame, left));
    },
    /** Run until the reels rest; how long it took. */
    rest(frame = FRAME): number {
      let ms = 0;
      for (; spin.spinning(); ms += frame) {
        assert.ok(ms < 10_000, 'the reels never came to rest');
        spin.advance(frame);
      }
      return ms;
    },
  };
}
type Machine = Awaited<ReturnType<typeof machine>>;

/** All 35 sprites at rest: the strip at the stops, in place, and sharp. */
function assertShows(m: Machine, strips: readonly (readonly string[])[], stops: readonly number[], what: string): void {
  const want = strips.map((strip, reel) => Array.from({ length: REEL_POOL_DEPTH }, (_, slot) => at(strip, (stops[reel] ?? 0) - REEL_PAD_ROWS + slot)));
  assert.deepEqual(m.drawn(), want, `${what}: the cells are the strips at [${stops.join(',')}]`);
  assert.deepEqual([...m.spin.stops()], [...stops], `${what}: and the reels say so`);
  for (const c of m.cells()) {
    assert.equal(c.blurred, false, `${what}: reel ${String(c.reel + 1)} rests sharp`);
    if (c.row !== null) assert.equal(c.y + c.height / 2, layout.rowCentres[c.row], `${what}: reel ${String(c.reel + 1)} row ${String(c.row + 1)} rests on its centre`);
  }
}
const stopsAt = (strips: readonly (readonly string[])[], i: number): number[] => strips.map((s, reel) => (i * (reel + 1) + reel * 5) % s.length);

test('there are strips to test with: every game under games/, each reel its own length', () => {
  assert.ok(games.length >= 2, games.join());
  for (const g of games) assert.equal(stripsOf(g).length, 5);
  assert.notDeepEqual(stripsOf(games[0] ?? '').map((s) => s.length), stripsOf(games[1] ?? '').map((s) => s.length));
});

for (const g of games) {
  const strips = stripsOf(g);
  const longest = Math.max(...strips.map((s) => s.length));

  test(`${g}: EVERY LANDING SHOWS THE STRIPS AT THE SERVER'S STOPS: each stop of each reel, an answer at once or late`, async () => {
    const m = await machine(strips);
    const seen = strips.map(() => new Set<number>());
    for (let i = 0; i < longest * 2; i++) {
      const stops = i < longest ? strips.map((s) => i % s.length) : stopsAt(strips, i);
      stops.forEach((s, reel) => seen[reel]?.add(s));
      m.spin.start();
      m.run([0, 14, 600, 1_900][i % 4] ?? 0);
      let landed = false;
      const promise = m.spin.landOn(stops).then(() => { landed = true; });
      m.run(100);
      await Promise.resolve();
      assert.equal(landed, false, 'not landed before it has landed');
      m.rest();
      await promise;
      assertShows(m, strips, stops, `spin ${String(i)}`);
    }
    assert.deepEqual(seen.map((s) => s.size), strips.map((s) => s.length), 'every stop of every reel was landed on');
  });

  test(`${g}: the landing does not depend on the frame rate`, async () => {
    for (const frame of [1000 / 144, 1000 / 30, 100]) {
      const m = await machine(strips);
      m.spin.start();
      m.run(300, frame);
      void m.spin.landOn(stopsAt(strips, 7));
      m.rest(frame);
      assertShows(m, strips, stopsAt(strips, 7), `${frame.toFixed(1)} ms a frame`);
    }
  });

  test(`${g}: AN ARRIVAL, NOT A SNAP: a millisecond before it rests, each reel already shows what it will rest on, where it will rest`, async () => {
    // The reels are redrawn from the stops when the last one rests, which would hide a landing
    // that was a row out until that very frame: the player would see it jump.
    for (const stop of [null, 0, 700]) {
      const m = await machine(strips);
      const stops = stopsAt(strips, 13);
      m.spin.start();
      if (stop === 0) m.spin.requestStop();
      m.run(400);
      void m.spin.landOn(stops);
      if (stop === 700) {
        m.run(300);
        m.spin.requestStop();
      }
      let last = m.cells();
      while (m.spin.spinning()) {
        last = m.cells();
        m.spin.advance(1);
      }
      for (const now of m.cells().filter((c) => c.row !== null)) {
        const near = last.filter((c) => c.reel === now.reel && Math.abs(c.y - now.y) < 1);
        assert.deepEqual(near.map((c) => c.symbol), [now.symbol], `STOP ${String(stop)}: reel ${String(now.reel + 1)} row ${String((now.row ?? 0) + 1)}`);
      }
      assertShows(m, strips, stops, `STOP ${String(stop)}`);
    }
  });

  test(`${g}: STEP 45, A STOP PRESSED BEFORE THE ANSWER, after a spin answered late or at once: no throw, no picture changes at the answer, the right landing`, async () => {
    for (const [previous, answer] of [[950, 550], [1_041, 599], [0, 608], [14, 300], [1_900, 0]] as const) {
      const m = await machine(strips);
      const what = `the spin before was answered at ${String(previous)}, this one at ${String(answer)}`;
      m.spin.start();
      m.run(previous);
      void m.spin.landOn(stopsAt(strips, 3));
      m.rest();
      m.spin.start();
      assert.equal(m.spin.requestStop(), true);
      m.run(answer);
      const before = m.drawn();
      void m.spin.landOn(stopsAt(strips, 11));
      m.spin.advance(0);
      assert.deepEqual(m.drawn(), before, `${what}: the answer itself changes no picture`);
      assert.ok(m.rest() < timing.minSpin, `${what}: it stops early`);
      assertShows(m, strips, stopsAt(strips, 11), what);
      assert.equal(m.spin.wantsStop(), false, 'the STOP is spent with its spin');
    }
  });

  test(`${g}: A STOP PRESSED AFTER THE ANSWER: free-running, easing, or with some reels down: sooner, together, and the same landing`, async () => {
    const stops = stopsAt(strips, 9);
    const free = await machine(strips);
    free.spin.start();
    free.run(50);
    void free.spin.landOn(stops);
    const unstopped = free.rest();
    for (const wait of [10, 600, timing.minSpin - 150, timing.minSpin + timing.reelStagger + 20]) {
      const m = await machine(strips);
      m.spin.start();
      m.run(50);
      void m.spin.landOn(stops);
      m.run(wait);
      const down = m.spin.sample().filter((r) => r.landsAt !== null && 50 + wait >= r.landsAt).map((r) => r.reel);
      const still = () => m.cells().filter((c) => down.includes(c.reel)).map((c) => `${String(c.reel)} ${c.symbol} ${String(c.y)}`);
      const resting = still();
      assert.equal(m.spin.requestStop(), true);
      assert.equal(m.spin.requestStop(), false, 'once is enough');
      const landsAt = m.spin.sample().filter((r) => !down.includes(r.reel)).map((r) => r.landsAt);
      assert.equal(new Set(landsAt).size, 1, `STOP at +${String(wait)}: the reels still turning land together`);
      let more = 0;
      for (; m.spin.spinning(); more += FRAME) {
        m.spin.advance(FRAME);
        assert.deepEqual(still(), resting, `STOP at +${String(wait)}: a reel that is down stays down, to the pixel`);
      }
      assert.ok(wait + more < unstopped, `STOP at +${String(wait)}: sooner than without it`);
      assertShows(m, strips, stops, `STOP at +${String(wait)}`);
    }
  });

  test(`${g}: THE BLUR: sharp at rest, blurred at speed, each reel sharp again before it lands, and never another symbol`, async () => {
    const m = await machine(strips);
    assert.ok(m.cells().every((c) => !c.blurred), 'at rest: sharp');
    m.spin.start();
    const history: boolean[][] = [];
    const frame = (): void => {
      m.spin.advance(FRAME);
      const reels = m.spin.sample();
      const cells = m.cells();
      for (const r of reels) {
        const own = cells.filter((c) => c.reel === r.reel);
        assert.ok(own.every((c) => c.blurred === r.speed > timing.reel.blurAbove), `reel ${String(r.reel + 1)} at ${r.speed.toFixed(1)} rows a second`);
        assert.ok(own.every((c) => strips[r.reel]?.includes(c.symbol)), 'every sprite draws a symbol of its own strip');
      }
      history.push(reels.map((r) => r.blurred));
      // Before the answer a reel runs back along its own strip, so what it draws is known, blurred or not.
      if (history.length <= 30) {
        reels.forEach((r) => {
          const top = Math.floor(r.position);
          assert.deepEqual(m.drawn()[r.reel], Array.from({ length: REEL_POOL_DEPTH }, (_, slot) => at(strips[r.reel] ?? [], slot - REEL_PAD_ROWS - top)), `reel ${String(r.reel + 1)}: the same symbols, whichever sheet`);
        });
      }
    };
    for (let i = 0; i < 30; i++) frame();
    assert.ok(m.cells().every((c) => c.blurred), 'at full speed every sprite is blurred');
    void m.spin.landOn(stopsAt(strips, 5));
    while (m.spin.spinning()) frame();
    const sharpAgain = strips.map((_, reel) => history.map((h) => h[reel]).lastIndexOf(true) + 1);
    assert.deepEqual([...sharpAgain].sort((a, b) => a - b), sharpAgain, 'left to right');
    assert.ok(sharpAgain.every((i) => i < history.length), 'each before the end');
    for (const [reel] of strips.entries()) {
      const changes = history.filter((h, i) => i > 0 && h[reel] !== history[i - 1]?.[reel]).length;
      assert.ok(changes <= 4, `reel ${String(reel + 1)} does not flicker (${String(changes)} changes)`);
    }
    assertShows(m, strips, stopsAt(strips, 5), 'after the blur');
  });
}
