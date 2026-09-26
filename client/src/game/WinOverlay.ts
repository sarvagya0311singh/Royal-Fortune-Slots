// client/src/game/WinOverlay.ts — the static win frames. Step 19.
//
// Today: fifteen `overlay.winFrame` sprites, built once with the scene and
// hidden; `frame(cells)` shows one over each cell of ONE `lineWin` event, and
// `clear()` hides them all. Later: step 20's Stage A frames the UNION of every
// event's cells and Stage B steps through the events one at a time — both are
// calls to `frame` and `clear` from a caller that owns a clock. This file
// never owns a clock.
//
// ---------------------------------------------------------------------------
// WHY FIFTEEN, AND WHY A POOL
// ---------------------------------------------------------------------------
//
// Fifteen is the GRID's number — one per cell of a 5 × 3 window — and not a
// guess about how many step 20 will light at once. No payload can ask for more
// cells than the grid has, so no win can need a sixteenth sprite. Built once,
// toggled by `visible`, the same discipline as `ReelView`'s seven-sprite pool
// (§11.4: nothing allocated while the game is running): **nothing is created or
// destroyed when a win lands.** One Texture, shared by all fifteen, because
// they are all the same picture — and one Texture is one thing to destroy.
//
// ---------------------------------------------------------------------------
// WHERE THE PIXELS COME FROM — `core/layout.ts`, AND NOTHING ELSE
// ---------------------------------------------------------------------------
//
// `cells` is `[reel, row]` (§12.2), and a cell's centre is
// `(game.columnCentres[reel], game.rowCentres[row])`. That lookup is the whole
// conversion. No strip, no offset, no `%`, no payline table: which cells won is
// the payload's statement, and this file only asks the layout where they are.
// The frame is anchored [0.5, 0.5] in the manifest, so a centre is the point it
// is positioned at — the same convention as the symbols beneath it.
//
// ---------------------------------------------------------------------------
// ABOVE THE REELS, AND OUTSIDE EVERY REEL MASK
// ---------------------------------------------------------------------------
//
// The container is a sibling of the reels on the stage, never a child of a
// reel's masked column. Each reel's mask is one cell wide and the grid area
// high (`ReelView`), so a 178 × 180 frame would happen to fit inside it today —
// but only because the placeholder frame is exactly a cell. Replacement art with
// a glow one pixel wider would be clipped on every edge, and the clipping would
// look like a drawing mistake. Outside the masks, the frame is drawn as the
// artist drew it.
import { Container, Sprite } from 'pixi.js';
import type { Texture } from 'pixi.js';
import type { Assets } from '../core/assets';
import { game } from '../core/layout';
import { frameTexture } from '../ui/pixiAssets';

/** One frame per grid cell. The grid's number; see the header. */
const POOL_SIZE = game.columnCentres.length * game.rowCentres.length;

export interface WinOverlay {
  /** The container to put on the stage. Owned by this overlay. */
  readonly container: Container;
  /**
   * Show a frame over each of these cells and hide every other frame.
   * THROWS on a cell outside the grid: the payload named a cell that does not
   * exist, and quietly dropping it would frame a win that is not the one sent.
   */
  frame(cells: readonly (readonly [number, number])[]): void;
  /** Hide every frame. */
  clear(): void;
  /**
   * TEMPORARY DEBUG: every frame that is visible, MEASURED off the sprite —
   * its bounds' centre, its size and its scale — rather than read back from
   * the layout, so a test of "the frame is on the cell" is not the layout
   * compared with itself.
   */
  visibleFrames(): { x: number; y: number; width: number; height: number; scaleX: number; scaleY: number; masked: boolean }[];
  /** TEMPORARY DEBUG: how many sprites the pool holds, and how many Textures back them. */
  counts(): { sprites: number; textures: number };
  /** Destroy the fifteen sprites and the ONE Texture. The sheet is borrowed. */
  destroy(): void;
}

export async function createWinOverlay(shell: Assets): Promise<WinOverlay> {
  const frame = shell.frameFor('overlay.winFrame');
  const texture: Texture = await frameTexture(frame);

  const container = new Container();
  container.label = 'winOverlay';

  const sprites: Sprite[] = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const s = new Sprite(texture);
    s.label = `winOverlay.frame${String(i + 1)}`;
    // The manifest's anchor, never assumed — the rule every sprite follows.
    // NO SCALE IS SET: the texture carries the density, so the sprite is its
    // logical size already (`ui/pixiAssets.ts`). Nothing stretches.
    s.anchor.set(frame.anchor[0], frame.anchor[1]);
    s.visible = false;
    container.addChild(s);
    sprites.push(s);
  }

  const clear = (): void => {
    for (const s of sprites) s.visible = false;
  };

  return {
    container,

    frame(cells): void {
      if (cells.length > sprites.length) {
        throw new Error(
          `WinOverlay.frame: asked to frame ${String(cells.length)} cells and the grid has ` +
            `${String(sprites.length)}. The payload named more winning cells than exist.`,
        );
      }
      clear();
      cells.forEach(([reel, row], i) => {
        const x = game.columnCentres[reel];
        const y = game.rowCentres[row];
        if (!Number.isInteger(reel) || !Number.isInteger(row) || x === undefined || y === undefined) {
          throw new Error(
            `WinOverlay.frame: cell [${String(reel)}, ${String(row)}] is not in the ` +
              `${String(game.columnCentres.length)} × ${String(game.rowCentres.length)} grid. ` +
              '§12.2: cells are [reel, row], row 0 = top.',
          );
        }
        const s = sprites[i];
        s.position.set(x, y);
        s.visible = true;
      });
    },

    clear,

    visibleFrames() {
      return sprites
        .filter((s) => s.visible)
        .map((s) => {
          const b = s.getBounds();
          // An ancestor with a mask would clip the frame. Walked rather than
          // assumed, because "it is not inside the reel mask" is a claim.
          let masked = false;
          for (let node: Container | null = s; node !== null; node = node.parent) {
            if (node.mask) masked = true;
          }
          return {
            x: b.x + b.width / 2,
            y: b.y + b.height / 2,
            width: b.width,
            height: b.height,
            scaleX: s.scale.x,
            scaleY: s.scale.y,
            masked,
          };
        });
    },

    counts() {
      return { sprites: sprites.length, textures: new Set(sprites.map((s) => s.texture)).size };
    },

    destroy(): void {
      // THE SPRITES WITHOUT THEIR TEXTURE, THEN THE TEXTURE ONCE. Fifteen
      // sprites share one Texture, so `texture: true` on the sweep would
      // destroy it fifteen times. `false` on the Texture's own destroy: the
      // shell atlas underneath is `PixiAssets`'s, and the next entry expects it.
      container.destroy({ children: true, texture: false });
      texture.destroy(false);
    },
  };
}
