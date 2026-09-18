// client/src/game/ReelView.ts — the 3 × 5 grid on screen. Step 13.
//
// Today: five masked containers, seven sprites each, showing the symbols it is
// handed. Later: step 16 moves them — `y += speed × delta` on the ticker, the
// sprite leaving the bottom wrapping to the top and swapping its texture — and
// NOTHING IN THIS FILE'S SHAPE CHANGES FOR IT. The pool is seven deep and the
// mask exists today precisely so that step 16 is motion and not a rewrite.
//
// ---------------------------------------------------------------------------
// IT RENDERS IDS. IT HAS NEVER SEEN A STRIP. (§12.3)
// ---------------------------------------------------------------------------
//
// `setGrid` takes a rectangle of STRINGS — `["PIC2","A","PIC3", …]` — and draws
// them. There is no reelset in this file, no paytable, no payline table, no
// offset and no `%`. `SlotModel.gridAt` did that arithmetic on the other side of
// §12.3's line and handed the answer over.
//
// **DELETING EVERY MATHS IMPORT FROM THIS FILE BREAKS NOTHING, BECAUSE THERE
// ISN'T ONE.** That is step 19's acceptance test, arriving six steps early on
// the first presentation file that could plausibly have failed it. Check it by
// reading the imports below: Pixi, the layout, the manifest, and nothing else.
//
// ---------------------------------------------------------------------------
// THE FIRST `Graphics` IN THIS CODEBASE, AND WHY IT IS NOT A RULE BEING BROKEN
// ---------------------------------------------------------------------------
//
// Steps 06, 07 and 08 each recorded, as a measured fact, that `GameScene.ts`
// contains no `Graphics` call at all. §11.4 requires a masked container per reel
// and Pixi's only clipping mechanism is a mask, so this file has five.
//
// **CLAUDE.md's RULE IS ABOUT ART:** *"Nothing an artist will draw is ever a
// `Graphics` call."* The rule exists because a rectangle drawn in code is a
// stand-in for a picture that has not arrived — a placeholder that looks
// finished, gets shipped, and has to be deleted when the real asset lands. The
// reel frame is a `Sprite` for exactly that reason, even though an outline would
// have been three lines.
//
// A MASK IS NOT THAT. It is invisible geometry. No artist will ever draw it, it
// has no manifest id, it is never composited, and no future asset replaces it —
// its rectangle comes from `core/layout.ts` like every other rectangle in the
// client. The test the rule is really asking is *"would an artist be handed this
// to draw?"*, and the answer here is no in a way it is not for a reel frame.
//
// Stated at this length because the next person to open this file will see a
// `Graphics` call in a codebase that has proudly had none, and the alternative
// to writing it down is that they either delete it or copy it for the wrong
// reason.
//
// **WHAT THIS SETTLES FOR DEBT ITEM 5.** The Pixi top bar does not clip the
// profile ring's 1px overhang and the DOM bar does; that was deferred on the
// grounds that "the only Pixi mechanism is a mask, and a mask is a `Graphics`
// call — a decision, not a fix". **That argument no longer holds**, because this
// step takes the decision. Item 5 is still open and still the owner's — nothing
// on the top bar is touched here — but the reason it was parked has gone.
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import type { Assets } from '../core/assets';
import { game } from '../core/layout';
import { frameTexture } from '../ui/pixiAssets';

/**
 * Buffer rows above and below the visible three — §11.4's "3 visible, 2 buffer
 * rows above, 2 below", which is where the pool's seven comes from.
 *
 * SEVEN NOW RATHER THAN THREE NOW AND SEVEN AT STEP 16. §11.4 specifies seven,
 * so this is following a spec rather than building ahead — and a three-deep pool
 * would be rebuilt at step 16, which is the rework the number exists to avoid.
 * The four extra sprites are invisible today (the mask sees to that) and hold
 * real symbols rather than blanks, because a buffer holding nothing is a buffer
 * that has not been tested.
 */
const PAD_ROWS = 2;

/**
 * Sprites per reel — §11.4's seven.
 *
 * DERIVED FROM THE LAYOUT'S OWN ROW COUNT rather than written as `7`, so the
 * pool and the grid cannot disagree about how many rows are visible. Written as
 * `1 + 2 * PAD_ROWS` in the first draft, which is `5`, and the mismatch surfaced
 * immediately and by name — `ReelView.setGrid: reel 1 got 7 rows, expected 5` —
 * because `setGrid` checks the depth of what it is handed. That check was
 * written for a caller's mistake and caught the callee's instead, which is the
 * argument for having it.
 */
const POOL_DEPTH = game.rowCentres.length + 2 * PAD_ROWS;

/** What a caller needs to know about how deep a window to ask the model for. */
export const REEL_PAD_ROWS = PAD_ROWS;

/** One cell, read back off the live display objects. See `readCells`. */
export interface CellReading {
  readonly reel: number;
  /** 0-based index into the POOL. `PAD_ROWS` is the top visible row. */
  readonly slot: number;
  /** Visible row 0..2, or null for a buffer sprite outside the mask. */
  readonly row: number | null;
  /**
   * The symbol id this sprite is ACTUALLY showing, resolved by matching its
   * texture's frame rectangle against the manifest — never by reading back a
   * label this file wrote. See `readCells`.
   */
  readonly symbol: string;
  /**
   * Pixi's own identity for the Texture this sprite is pointing at.
   *
   * THE SAME CHECK STEP 06 INVENTED, POINTED AT A NEW TARGET. There it caught a
   * shared TextureSource that had been destroyed and silently REPLACED — which
   * reads `destroyed: false` and looks perfectly healthy. Here it answers the
   * question the step is graded on: after twenty offset changes there must still
   * be exactly TEN distinct uids across the thirty-five sprites, because a swap
   * assigns an existing Texture and an allocation would mint a new one.
   */
  readonly textureUid: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface ReelView {
  /** The container to put on the stage. Owned by this view, destroyed by it. */
  readonly container: Container;

  /**
   * Show this window. `[reel][row]`, `grid.rows + 2 × PAD_ROWS` rows deep, row
   * `PAD_ROWS` being the top visible one — exactly what `SlotModel.gridAt(o, 2)`
   * returns.
   *
   * **IT SWAPS TEXTURES AND ALLOCATES NOTHING.** No `new Sprite`, no
   * `new Texture`, no `addChild`. That is §11.4's "the sprite leaving the bottom
   * moves to the top and swaps its texture; nothing is created or destroyed
   * while spinning", and it is measurable: the display-object count and the
   * texture uids are constant across any number of calls.
   */
  setGrid(grid: readonly (readonly string[])[]): void;

  /**
   * TEMPORARY DEBUG: turn the masks off, so the buffer rows become visible.
   *
   * The mask is load-bearing from the moment the pool is seven deep even though
   * nothing moves — four of every seven sprites are outside the grid area and
   * would otherwise be on screen. This is how that is shown rather than claimed.
   * It goes away with the real debug overlay (§10.6, step 17).
   */
  setMasked(masked: boolean): void;

  /**
   * TEMPORARY DEBUG: what is on screen, read off the display objects.
   *
   * **IT RESOLVES EACH SPRITE'S SYMBOL FROM ITS TEXTURE'S FRAME RECTANGLE, NOT
   * FROM A LABEL.** A label would be this file reporting what it meant to draw;
   * the frame rectangle is what the GPU actually samples, and it is matched
   * against `frameFor(id)` read out of the manifest again at call time. So the
   * chain is display object → texture → sheet coordinates → manifest, and at no
   * point does this compare something to itself. That distinction is the whole
   * reason this method exists rather than a simpler one: this project has
   * already caught four checks that compared a thing to itself.
   */
  readCells(): readonly CellReading[];

  /** Release the sprites, the masks and the ten textures this view created. */
  destroy(): void;
}

/**
 * Build the grid. Nothing is drawn until `setGrid` is called.
 *
 * @param pack THIS GAME's pack, with the `symbols` atlas loaded.
 * @param symbols every symbol id the machine can show — §12.1's `symbols`, a
 *   FLAT LIST OF IDS and not the maths. One texture is prepared per entry, up
 *   front, so that a symbol which only appears at some offsets cannot fail three
 *   hundred spins later; and so that `setGrid` can be allocation-free.
 */
export async function createReelView(
  pack: Assets,
  symbols: readonly string[],
): Promise<ReelView> {
  const { columnCentres, rowCentres, cell, gridArea } = game;

  // THE ROW PITCH, DERIVED AND THEN CHECKED AGAINST THE LAYOUT'S OWN CENTRES.
  //
  // The pool needs positions for four rows `core/layout.ts` does not declare —
  // two above the grid and two below — so it extrapolates from the first row
  // centre by one pitch at a time. No coordinate is written here: the pitch is
  // `cell.height + cell.gap` and the origin is `rowCentres[0]`, both of which
  // are the layout's. What the check below adds is proof that the extrapolation
  // reproduces the layout's OTHER two centres exactly, so the invisible rows are
  // placed by the same rule as the visible ones. If it ever stops closing, the
  // buffers are somewhere the mask does not expect and step 16's motion would
  // stutter by however much they are out — silently.
  const pitch = cell.height + cell.gap;
  for (let row = 1; row < rowCentres.length; row++) {
    const derived = rowCentres[0] + row * pitch;
    if (derived !== rowCentres[row]) {
      throw new Error(
        `ReelView: the row pitch does not close. Extrapolating from row 0 at ` +
          `${String(rowCentres[0])} by ${String(pitch)} (cell ${String(cell.height)} + gap ` +
          `${String(cell.gap)}) gives ${String(derived)} for row ${String(row)}, but ` +
          `core/layout.ts says ${String(rowCentres[row])}. The pool's buffer rows are ` +
          'positioned by that extrapolation, so they would be misplaced by the difference.',
      );
    }
  }

  // ---------------------------------------------------------------------
  // THE TEN TEXTURES, one per symbol, SHARED BY ALL THIRTY-FIVE SPRITES.
  //
  // This is what makes a swap a swap. Thirty-five sprites pointing at ten
  // textures means `setGrid` is thirty-five assignments and no allocation; a
  // texture per sprite would make swapping impossible, because there would be
  // nothing to swap TO.
  //
  // It is also why this view owns its own `destroy` and is a SIBLING of the
  // scene's root rather than a child — see `GameScene.ts`. `root.destroy({
  // texture: true })` destroys each child's texture, and with ten textures
  // shared seven ways that is each of them destroyed up to seven times.
  //
  // THE SHEET UNDERNEATH IS BORROWED, NOT OWNED. `frameTexture` loads through
  // `PixiAssets`, so the decoded 2048px sheet is the cache's and outlives every
  // scene; these ten `Texture` objects are rectangles within it and are this
  // view's. Step 06's `textureSource: false` rule, applied to a sheet instead of
  // four loose images.
  const textures = new Map<string, Texture>();
  for (const symbol of symbols) {
    // BY MANIFEST ID, DERIVED FROM THE SYMBOL ID, AND CHECKED. `PIC1` →
    // `symbol.pic1`. It is a derivation and derivations go stale, which is why
    // every one of the ten is resolved HERE, at construction, rather than when a
    // symbol first happens to land on screen — a wild appears on four reels out
    // of five and could otherwise go a long time before anyone found out.
    // `frameFor` throws by name and says which atlas an id lives in, so a
    // mis-derived id fails with a sentence rather than a blank cell.
    textures.set(symbol, await frameTexture(pack.frameFor(manifestIdFor(symbol))));
  }

  // Every symbol is the same size and the same anchor — the manifest says so
  // for all ten, and `docs/ART-BRIEF.md` states it as a rule rather than a
  // coincidence. Read once from the first one rather than per sprite: thirty-five
  // identical lookups would not be more correct, and the ASSERTION below is what
  // actually guards it.
  const reference = pack.frameFor(manifestIdFor(symbols[0]));
  for (const symbol of symbols) {
    const f = pack.frameFor(manifestIdFor(symbol));
    if (f.anchor[0] !== reference.anchor[0] || f.anchor[1] !== reference.anchor[1]) {
      throw new Error(
        `ReelView: '${manifestIdFor(symbol)}' is anchored [${f.anchor.join(', ')}] but ` +
          `'${manifestIdFor(symbols[0])}' is [${reference.anchor.join(', ')}]. Every position ` +
          'in core/layout.ts is an anchor point, so the two centre arrays only mean "the ' +
          'middle of a cell" while every symbol shares one anchor.',
      );
    }
  }

  const container = new Container();
  container.label = 'reels';

  /** `[reel][slot]`, five reels of seven. Built once; never added to. */
  const pool: Sprite[][] = [];
  const masks: Graphics[] = [];

  for (let reel = 0; reel < columnCentres.length; reel++) {
    const column = new Container();
    column.label = `reel${String(reel + 1)}`;

    // THE MASK — one per reel, §11.4's "a masked container per reel".
    //
    // Its rectangle is the GRID AREA's height and ONE CELL's width, which
    // clips in both directions and each direction earns its keep:
    //
    //  - VERTICALLY it is what makes the pool's four buffer sprites invisible,
    //    today at rest and at step 16 while they scroll past.
    //  - HORIZONTALLY it matters even standing still: a symbol is 180 wide in a
    //    178 cell (docs/ART-BRIEF.md — "drawn on a 180x180 square; renderer
    //    centres it into the 178x180 cell"), so every symbol overhangs its cell
    //    by one pixel on each side. Unclipped, neighbouring symbols' overhangs
    //    would meet in the middle of the 6px gap.
    //
    // The height is the grid AREA's, not the three rows' — 554 against 540 —
    // and the 2px of slack at each end (§3, and `GRID_CLOSES`) is deliberate
    // design, so the declared rectangle is the right one to clip to.
    const mask = new Graphics();
    mask.label = `reel${String(reel + 1)}.mask`;
    mask.rect(
      columnCentres[reel] - cell.width / 2,
      gridArea.y,
      cell.width,
      gridArea.height,
    ).fill(0xffffff);
    column.addChild(mask);
    column.mask = mask;
    masks.push(mask);

    const sprites: Sprite[] = [];
    for (let slot = 0; slot < POOL_DEPTH; slot++) {
      // `Texture.EMPTY` until the first `setGrid`. A placeholder that draws
      // nothing is honest here in a way a placeholder picture would not be: the
      // sprite genuinely has no symbol yet, and Pixi's EMPTY is a global that is
      // never destroyed by anything.
      const s = new Sprite(Texture.EMPTY);
      s.label = `r${String(reel + 1)}s${String(slot)}`;
      // ANCHOR FROM THE MANIFEST, like every other sprite in the client —
      // `ui/pixiAssets.ts`'s `pixiSprite` reads it and this file must match,
      // because the positions below are CENTRES (`core/layout.ts`'s two arrays
      // are centres precisely because every symbol is anchored [0.5, 0.5]).
      // Read rather than written: a `0.5` typed here would be a size decision
      // in a file that is not allowed to make one.
      s.anchor.set(reference.anchor[0], reference.anchor[1]);
      s.position.set(columnCentres[reel], rowCentres[0] + (slot - PAD_ROWS) * pitch);
      column.addChild(s);
      sprites.push(s);
    }

    pool.push(sprites);
    container.addChild(column);
  }

  return {
    container,

    setGrid(grid): void {
      if (grid.length !== pool.length) {
        throw new Error(
          `ReelView.setGrid: got ${String(grid.length)} reels, expected ${String(pool.length)}.`,
        );
      }
      for (let reel = 0; reel < pool.length; reel++) {
        const column = grid[reel];
        if (column.length !== POOL_DEPTH) {
          throw new Error(
            `ReelView.setGrid: reel ${String(reel + 1)} got ${String(column.length)} rows, ` +
              `expected ${String(POOL_DEPTH)} (${String(rowCentres.length)} visible + ` +
              `${String(PAD_ROWS)} above + ${String(PAD_ROWS)} below, §11.4). Ask the model ` +
              `for gridAt(offsets, ${String(PAD_ROWS)}).`,
          );
        }
        for (let slot = 0; slot < POOL_DEPTH; slot++) {
          const texture = textures.get(column[slot]);
          if (texture === undefined) {
            throw new Error(
              `ReelView.setGrid: reel ${String(reel + 1)} row ${String(slot)} asks for symbol ` +
                `'${column[slot]}', which is not one of the ${String(textures.size)} this ` +
                "machine declared (§12.1's `symbols`). A strip holds a symbol the machine " +
                'does not list, or the grid came from a different game.',
            );
          }
          // THE ONE LINE THE STEP IS ABOUT. An assignment, not an allocation.
          pool[reel][slot].texture = texture;
        }
      }
    },

    setMasked(masked): void {
      for (let reel = 0; reel < pool.length; reel++) {
        const column = container.children[reel] as Container;
        column.mask = masked ? masks[reel] : null;
      }
    },

    readCells(): readonly CellReading[] {
      // The manifest, read AGAIN, right now — not the `textures` map above.
      // That is the point: this builds sheet-rectangle → symbol independently
      // of the forward map that drew them, so a forward map that put PIC2's
      // rectangle under `PIC1` is caught rather than confirmed.
      const bySheetRect = new Map<string, string>();
      for (const symbol of symbols) {
        const f = pack.frameFor(manifestIdFor(symbol));
        bySheetRect.set(`${String(f.x)},${String(f.y)}`, symbol);
      }

      const out: CellReading[] = [];
      for (let reel = 0; reel < pool.length; reel++) {
        for (let slot = 0; slot < POOL_DEPTH; slot++) {
          const s = pool[reel][slot];
          // `frameTexture` divides the sheet origin by the density lane's scale
          // (the two lanes are packed independently), so multiplying back is
          // what puts this in the same units the manifest reports.
          const key =
            `${String(s.texture.frame.x * reference.scale)},` +
            `${String(s.texture.frame.y * reference.scale)}`;
          const b = s.getBounds();
          const visible = slot >= PAD_ROWS && slot < PAD_ROWS + rowCentres.length;
          out.push({
            reel,
            slot,
            row: visible ? slot - PAD_ROWS : null,
            symbol: bySheetRect.get(key) ?? '(no symbol has that frame)',
            textureUid: s.texture.uid,
            x: b.x,
            y: b.y,
            width: b.width,
            height: b.height,
          });
        }
      }
      return out;
    },

    destroy(): void {
      // The sprites and the masks. `texture: false` — the thirty-five sprites
      // share ten textures, so letting the sweep destroy "each child's texture"
      // would destroy each of them up to seven times. They are destroyed once,
      // below, by the thing that made them.
      container.destroy({ children: true, texture: false });

      // THE TEN TEXTURES, WHICH ARE THIS VIEW'S. Each is a rectangle within the
      // shared sheet; destroying one releases the rectangle and NOT the decoded
      // image, which belongs to `PixiAssets` and which the next entry to this
      // game expects to still be there. Same distinction, same reason, as step
      // 06's `textureSource: false` — and the ten-lap test watches the sheet's
      // uid stay constant and its `destroyed` flag stay false across laps.
      for (const texture of textures.values()) texture.destroy(false);
      textures.clear();
    },
  };
}

/**
 * Symbol id → manifest id. `PIC1` → `symbol.pic1`.
 *
 * A DERIVATION, AND THE ONLY ONE IN THIS FILE. The alternative was a
 * hand-written table of ten pairs in the client, which would be a second place
 * the game's symbol names are stated and a second place they can be wrong — and
 * §6.4's rule is that nothing is loaded by PATH, which this obeys: the result is
 * a manifest id, looked up in the manifest, and a wrong one throws by name.
 *
 * It holds for all ten of Dragon Run's symbols (`PIC1`…`PIC4`, `A`, `K`, `Q`,
 * `10`, `9`, `WILD`) and is checked for every one of them at construction rather
 * than trusted. The moment a game ships a symbol whose manifest id is not its
 * lowercased self, this throws with the id it looked for — which is the right
 * failure, because the fix is a manifest convention and not a client change.
 */
function manifestIdFor(symbol: string): string {
  return `symbol.${symbol.toLowerCase()}`;
}
