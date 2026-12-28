// client/src/game/backdrop.ts — WHAT STANDS BEHIND THE REELS, in one order. Step 107.
//
// Today: puts the game's background, the cover behind its reels (when its pack has one)
// and the reel frame into the scene. THE ORDER, from the back:
//
//     game.bg  →  game.reelCover  →  game.frame  →  the reels
//
// so the cover darkens the background and nothing else: not the frame's wood and not a
// symbol. The reels come later, in `GameScene`, as a sibling ABOVE the container this
// fills. Later: another picture behind the reels is a line here, in its place in that order.
//
// WHY ITS OWN FILE: the order is the whole point, and `GameScene` cannot run without a
// browser. This can, so `client/test/backdrop.test.ts` reads the order back.
//
// THE COVER IS OPTIONAL AND THE KERNEL ASKS THE PACK, never which game this is. A game
// without one gets exactly the two pictures it had before: no request, no sprite, no warning.
import type { Container } from 'pixi.js';
import type { Assets } from '../core/assets';
import { game } from '../core/layout';
import { pixiSprite } from '../ui/pixiAssets';

/** The optional picture: the size of the reel grid, partly transparent. */
export const REEL_COVER = 'game.reelCover';

export async function drawBackdrop(root: Container, pack: Assets): Promise<void> {
  root.addChild(await pixiSprite(pack, 'game.bg', game.background));
  if (pack.hasFrame(REEL_COVER)) root.addChild(await pixiSprite(pack, REEL_COVER, game.gridArea));
  root.addChild(await pixiSprite(pack, 'game.frame', game.reelFrame));
}
