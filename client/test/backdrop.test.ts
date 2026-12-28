// client/test/backdrop.test.ts — WHAT IS BEHIND THE REELS, AND IN WHICH ORDER. Step 107.
//
// Today: the real `drawBackdrop` fills a real Pixi container from a made-up pack, once with
// the optional cover and once without, and the container is read back. Then both games' REAL
// manifests: a game's cover, if it has one, is exactly the reel grid. Later: another picture
// behind the reels gets its line here.
//
// WHAT IT CANNOT SEE: that the reels are above all this, and how it looks. The reels are added
// in `GameScene`, which needs a browser; step 107 compared screenshots, pixel by pixel.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { Cache, Container, Texture, TextureSource } from 'pixi.js';

import type { Assets, SpriteFrame } from '../src/core/assets.ts';
import { game as layout } from '../src/core/layout.ts';
import { drawBackdrop, REEL_COVER } from '../src/game/backdrop.ts';
import { gameRegions } from '../src/game/gameRegions.ts';

const SIZES: Record<string, readonly [number, number]> = {
  'game.bg': [1180, 800],
  'game.frame': [layout.reelFrame.width, layout.reelFrame.height],
  [REEL_COVER]: [layout.gridArea.width, layout.gridArea.height],
};

/** A pack holding `ids`; asking it for any other picture fails the test, as the real one throws. */
function packOf(ids: readonly string[]): Assets {
  return {
    hasFrame: (id: string) => ids.includes(id),
    frameFor(id: string): SpriteFrame {
      const [width, height] = (ids.includes(id) ? SIZES[id] : undefined) ?? assert.fail(`asked for '${id}', which this pack does not have`);
      if (!Cache.has(id)) Cache.set(id, new Texture({ source: new TextureSource({ width, height, resolution: 1 }) }));
      return { imageUrl: id, x: 0, y: 0, width, height, scale: 1, anchor: [0, 0] } as unknown as SpriteFrame;
    },
  } as unknown as Assets;
}
async function drawn(ids: readonly string[]) {
  const root = new Container();
  await drawBackdrop(root, packOf(ids));
  return root.children.map((c) => ({ id: c.label, x: c.x, y: c.y, width: c.width, height: c.height, alpha: c.alpha, visible: c.visible }));
}

test('A PACK WITH THE COVER: background, cover, frame, from the back to the front', async () => {
  assert.deepEqual((await drawn(['game.bg', 'game.frame', REEL_COVER])).map((s) => s.id), ['game.bg', REEL_COVER, 'game.frame']);
});

test('the cover lies on the reel grid exactly, unscaled, its opacity left to the picture', async () => {
  const cover = (await drawn(['game.bg', 'game.frame', REEL_COVER])).find((s) => s.id === REEL_COVER);
  assert.deepEqual(cover, { id: REEL_COVER, ...layout.gridArea, alpha: 1, visible: true });
});

test('A PACK WITHOUT ONE: the two pictures it always had, where they were, and the cover is never asked for', async () => {
  const frame = layout.reelFrame;
  assert.deepEqual(await drawn(['game.bg', 'game.frame']), [
    { id: 'game.bg', x: 0, y: 0, width: 1180, height: 800, alpha: 1, visible: true },
    { id: 'game.frame', x: frame.x, y: frame.y, width: frame.width, height: frame.height, alpha: 1, visible: true },
  ]);
});

test("every game's own cover, if its pack has one, is the size of the reel grid, and the screen's audit checks it", () => {
  const GAMES = new URL('../../games/', import.meta.url);
  let covers = 0;
  for (const g of readdirSync(GAMES)) {
    const file = new URL(`${g}/assets/manifest.json`, GAMES);
    if (!existsSync(file)) continue;
    const { assets } = JSON.parse(readFileSync(file, 'utf8')) as { assets: { id: string; w: number; h: number; anchor: number[] }[] };
    for (const a of assets.filter((one) => one.id === REEL_COVER)) {
      covers++;
      assert.deepEqual([a.w, a.h, a.anchor], [layout.gridArea.width, layout.gridArea.height, [0, 0]], g);
    }
  }
  assert.ok(covers > 0, 'no game has a cover: this test checked nothing');
  const shell = { hasFrame: () => true, frameFor: () => ({ width: 320, height: 50, anchor: [0.5, 0.5] }) } as unknown as Assets;
  assert.deepEqual(gameRegions(shell).filter((r) => r.artId === REEL_COVER).map((r) => r.rect), [layout.gridArea]);
});
