// client/src/game/gameRegions.ts — the game screen's reserved rectangles, as a
// list the kernel's audit can read. Step 07.
//
// Today: turns `core/layout.ts`'s game numbers into eight named rectangles —
// the middle region, the reserved jackpot strip, the reel frame, the grid area,
// the fifteen symbol cells, the bottom bar and the win box — so that
// `?debug=layout` can outline them and `auditReservedSizes` can check the ones
// that have art. Later: step 13 draws symbols INSIDE the cells this file
// declares, and step 19's payline overlay reads the same centres. Neither of
// them adds a rectangle; they fill ones that already exist, which is the whole
// point of declaring them a step early.
//
// IT IS THE GAME SCREEN'S ANSWER TO `LobbyDomView`'s `#hold` CALLS, and it is a
// separate file for two reasons the lobby did not have:
//
//  1. THE LOBBY'S REGIONS ARE REAL PAGE ELEMENTS. Every lobby region is a div
//     that exists in a production build, holding space open so that filling it
//     later moves nothing. The game screen's regions are not elements at all —
//     the game is a canvas, and a rectangle inside a canvas is just four
//     numbers. So there is nothing for a view to hold, and the list is data.
//  2. IT MUST NOT BE IN THE RENDERER CHUNK. `GameScene.ts` would be the natural
//     home — it is the file that knows which picture goes where — but it is
//     reached only by the dynamic import that keeps Pixi off the lobby's
//     download, and the debug overlay is DOM. Putting the list here keeps it
//     reachable without a renderer.
//
// IT IMPORTS NO RENDERER AND NO DOM, and it draws nothing. Numbers in, numbers
// out. That is what lets `core/layoutAudit.ts` — which is kernel, and has never
// seen an HTMLElement — check every one of them.
//
// WHY THE ART IDS ARE HERE AND NOT IN core/layout.ts. Same rule as
// `LobbyDomView`: which picture goes in which rectangle is a SCREEN's decision,
// and layout.ts holds no art ids at all.
import { game, topBar } from '../core/layout';
import type { Rect } from '../core/layout';
import type { Assets } from '../core/assets';
import type { ReservedRegion } from '../core/layoutAudit';

/**
 * A rectangle from an anchor POSITION plus an art SIZE.
 *
 * USED FOR EXACTLY ONE REGION — the win box — and the fact that it is only one
 * is the interesting part. THIS FUNCTION IS THE TAUTOLOGY MACHINE: a rectangle
 * built out of the art's size can never disagree with the art's size, so
 * `auditReservedSizes` has nothing to say about it. Step 07's first cut built
 * five regions this way, and the audit reported "all 21 regions agree with
 * their art" while `jackpot.strip`'s height had been deliberately falsified in
 * the manifest. That measurement is in the step doc; it is why every §3
 * rectangle now carries its own size in `core/layout.ts`.
 *
 * THE WIN BOX IS THE EXCEPTION, AND IT IS NOT ARBITRARY. It is the only one of
 * these that §3 does not give — it is §1.5's, "320 × 50, centred in the bar" —
 * and step 06 deliberately kept its size out of layout.ts, because its position
 * is stored at its own [0.5, 0.5] anchor and the size cancels out of that
 * arithmetic entirely. So it has no declared size to audit against, and its
 * region below carries `artId: null`: there is nothing to check, and saying so
 * is better than a check that always passes.
 *
 * Returns null when the manifest does not carry the id, so a region whose art
 * has not arrived yet is left out rather than reported at a made-up size.
 */
function rectFromArt(
  assets: Assets,
  artId: string,
  at: { readonly x: number; readonly y: number },
): Rect | null {
  if (!assets.hasFrame(artId)) return null;
  const { width, height, anchor } = assets.frameFor(artId);
  return {
    x: at.x - anchor[0] * width,
    y: at.y - anchor[1] * height,
    width,
    height,
  };
}

/**
 * Every rectangle the game screen declares, in paint order, top to bottom.
 *
 * @param shell the shell pack. It is the ONLY pack this function needs, and the
 *   game's own pack is deliberately not a parameter: every rectangle below now
 *   comes from `core/layout.ts`, and the one that does not — the win box — is
 *   shell art. The two packs are still both needed to AUDIT these regions
 *   (`game.frame` is the game's; so was `jackpot.strip` until step 38), and that is the caller's
 *   job: `GameScreen` passes both to `installStageOutlines`.
 *
 * THE `artId` COLUMN IS THE INTERESTING ONE. It is what `auditReservedSizes`
 * checks: a region reserved at a size its art does not match is "nothing
 * stretches" already broken, one step before anyone sees it. Regions with `null`
 * are space rather than pictures and are deliberately unchecked.
 */
export function gameRegions(shell: Assets): ReservedRegion[] {
  const regions: ReservedRegion[] = [];

  const add = (label: string, rect: Rect | null, artId: string | null): void => {
    if (rect !== null) regions.push({ label, rect, artId });
  };

  // Space, not a picture: the whole band between the two bars. §3 gives it as
  // 1180 × 656 at (0, 66) — eight pixels taller than the LOBBY's middle, because
  // the game's bottom bar is 78 and the lobby's reserved band is 86.
  add('middle — 1180×656, the band between the bars', game.middle, null);

  // STEP 38: the jackpot strip's row ('jackpotStrip — reserved, not drawn in
  // v1', 936 × 44 at (122, 80), audited against `jackpot.strip`) was here. The
  // region was removed from core/layout.ts — there is no room above the new
  // frame — so the game screen now declares TWENTY regions, not twenty-one.

  // The frame's rectangle is 988 × 626 since step 38 (§3's 936 × 574 before),
  // declared in core/layout.ts. It is
  // also checked by `assertReelFrameSize`, which THROWS — so this audit entry is
  // the warning-level twin of a fatal check and will never be the first thing to
  // fire. It is here anyway because the outline has to be drawn at a rectangle,
  // and a rectangle the audit skips is one nobody would notice going wrong.
  add('reelFrame', game.reelFrame, 'game.frame');

  // Space: the frame inset by its border (36px since step 38; 10 before).
  // Everything below lives inside it, and `assertReelFrameSize` has already
  // proved at boot that it does.
  // STEP 107: and the size of the optional cover behind the reels, so a cover of another size
  // is reported. A pack without one is skipped, as every absent picture is. (The id is written
  // out, not imported from `backdrop.ts`: this file is in the lobby's bundle and that one draws with Pixi.)
  add(`gridArea — frame inset by ${String(game.framePadding)}`, game.gridArea, 'game.reelCover');

  // THE FIFTEEN CELLS, from §3's column and row centres. Row-major, so cell 1
  // is reel 1's top symbol. Nothing is drawn in any of them — step 13 owns that
  // — and they are declared now so that step 13 fills rectangles that were
  // checked against the design before any symbol existed to argue with.
  //
  // `overlay.winFrame` IS THE ART, AND THE SYMBOLS DELIBERATELY ARE NOT. A
  // symbol is 180 × 180 and a cell is 178 × 180: docs/ART-BRIEF.md says the art
  // is "drawn on a 180x180 square; renderer centres it into the 178x180 cell",
  // so auditing a cell against `symbol.pic1` would report a two-pixel mismatch
  // that is correct by design. `overlay.winFrame` is 178 × 180 — it is drawn
  // OVER a winning cell, so its size IS the cell's, and it is the only asset for
  // which that is true. It is in the shell pack and loaded, so this check runs.
  game.rowCentres.forEach((centreY, row) => {
    game.columnCentres.forEach((centreX, column) => {
      add(
        `cell r${String(row + 1)}c${String(column + 1)}`,
        {
          x: centreX - game.cell.width / 2,
          y: centreY - game.cell.height / 2,
          width: game.cell.width,
          height: game.cell.height,
        },
        'overlay.winFrame',
      );
    });
  });

  // 1180 × 78 at (0, 722) — §3, and every number of it already derived in
  // core/layout.ts from `stage` and GAME_BOTTOM_BAR_HEIGHT. Audited against
  // `bar.bg`, which is the same question `assertGameBarHeight` throws on.
  add("plate — a game's own text, 360×28 (step 93)", game.plate, null);

  add('bottomBar', game.bottomBar, 'bar.bg');

  // STEP 55: the chrome's four RESERVED SLOTS — space, not pictures, so no art to
  // check (`core/layout.ts`'s CHROME_SLOTS_CLEAR has already proved at load that
  // none touches a neighbour). Two in this bar, and the top bar's two, which the
  // game's Pixi bar holds open exactly as the lobby's DOM bar does.
  game.reservedSlots.forEach((slot, i) => {
    add(`bottom bar reserved slot ${String(i + 1)} — 64×50, empty`, slot, null);
  });
  topBar.reservedSlots.forEach((slot, i) => {
    add(`top bar reserved slot ${String(i + 1)} — 44×44, empty`, slot, null);
  });

  // §1.5's, not §3's, and the one region whose rectangle comes from the art —
  // so `artId` is null. See `rectFromArt` for why that is honesty rather than
  // an omission.
  add('winBox', rectFromArt(shell, 'bar.winBox', game.winBox), null);

  return regions;
}
