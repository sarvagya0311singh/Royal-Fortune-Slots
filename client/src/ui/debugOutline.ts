// client/src/ui/debugOutline.ts — DEV ONLY. This file is not in the production
// bundle, and step 03's acceptance test B greps for the string below to prove
// it.
//
// Today: draws a dashed outline and a name label over every region the lobby
// holds open, so "the space is reserved" is something you can see rather than
// something you take on trust. Later: unchanged in shape — step 06's reserved
// jackpot strip is another region, and it gets outlined by the same call.
//
// It is a separate module, and that is the whole mechanism. main.ts reaches it
// through a DYNAMIC import inside `if (import.meta.env.DEV)`. Vite replaces
// that expression with the literal `false` in a production build, Rollup drops
// the dead branch, and with it the only edge into this module — so the module
// is never pulled into the graph and none of its bytes are emitted. A static
// import could not be dropped: an `import` at the top of a file happens whether
// or not the code that uses it is reachable.
//
// The alternative — shipping the flag and defaulting it off — would leave the
// step's claim asserted rather than measured, which is the same distinction the
// Pixi removal is built around.
import type { HeldRegion } from '../lobby/LobbyDomView';
import { lobby } from '../core/layout';
import type { Assets } from '../core/assets';

/** The class the outlines hang off, and the string test B greps for. */
const DEBUG_CLASS = 'rfs-debug-layout';

/** The outline colour, and the other string test B greps for. */
const OUTLINE_COLOUR = '#ff2d95';

/** The URL that turns it on: /?debug=layout */
function requested(): boolean {
  return new URLSearchParams(window.location.search).get('debug') === 'layout';
}

/**
 * Outline every held region — WITHOUT MOVING ANY OF THEM.
 *
 * Two independent reasons nothing can move, because one would be a promise and
 * two is a design:
 *
 * 1. `outline`, never `border`. A border is part of the box model and adds to
 *    an element's rendered size; an outline is drawn outside the box, takes
 *    part in no layout calculation, and cannot change a single rectangle.
 * 2. Every region is already `position: absolute` at a rectangle from
 *    core/layout.ts, so regions do not influence each other's geometry in the
 *    first place — there is no flow for an outline to disturb.
 *
 * The label is an absolutely-positioned child of an absolutely-positioned
 * parent, so it is out of flow for the same reason.
 */
export function installLayoutOutlines(regions: readonly HeldRegion[], assets: Assets): void {
  if (!requested()) return;

  const style = document.createElement('style');
  style.textContent = `
    .${DEBUG_CLASS} {
      outline: 1px dashed ${OUTLINE_COLOUR};
      outline-offset: -1px;
    }
    .${DEBUG_CLASS}-label {
      position: absolute;
      left: 4px;
      top: 3px;
      font: 500 10px Poppins, system-ui, sans-serif;
      letter-spacing: 0.04em;
      color: ${OUTLINE_COLOUR};
      pointer-events: none;
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);

  for (const region of regions) {
    region.el.classList.add(DEBUG_CLASS);
    const label = document.createElement('div');
    label.className = `${DEBUG_CLASS}-label`;
    // The measured size, not the intended one: if a region is ever the wrong
    // size, the label is where you find out.
    label.textContent = `${region.name}  ${String(region.rect.width)}×${String(region.rect.height)}`;
    region.el.appendChild(label);
  }

  // Print the thing the outlines cannot show you: that the band actually
  // closes. `bandCloses` is computed in core/layout.ts and throws there if it
  // ever stops being true, so reading it here is reporting, not re-checking.
  const { gridRight, gridBottom, heroBottom } = lobby.bandCloses;
  console.info(
    `[debug] layout outlines on — ${String(regions.length)} regions, ` +
      `band gap ${String(lobby.bandGap)}px throughout.\n` +
      `        grid right ${String(gridRight)} == content right, ` +
      `grid bottom ${String(gridBottom)} == hero bottom ${String(heroBottom)}.\n` +
      '        Remove ?debug=layout to turn them off; nothing should move.',
  );

  // A reserved region only works if the art that lands in it is the same size.
  // Step 03 resized the band and the tile together, but regenerating the atlas
  // needs Python 3.11 + Pillow, which this machine does not have — so the
  // committed manifest can be STALE relative to core/layout.ts. Warn here,
  // where someone is already looking at the layout, rather than letting step
  // 04 discover it as a tile that does not fill its slot.
  //
  // A warning and not a throw: the page must still run so the step can be
  // broken on purpose. Dev-only, like everything else in this file.
  const slot = lobby.tileSlots[0];
  if (slot !== undefined) {
    const art = assets.frameFor('lobby.tile.placeholder');
    if (art.width !== slot.width || art.height !== slot.height) {
      console.warn(
        `[debug] STALE ASSET: 'lobby.tile.placeholder' is ${String(art.width)}×` +
          `${String(art.height)} in the manifest but its reserved slot is ` +
          `${String(slot.width)}×${String(slot.height)}.\n` +
          '        tools/assetgen has been updated; the atlas has not been regenerated. ' +
          'See "Outstanding" in docs/steps/03-lobby-shell.md.',
      );
    }
  }
}
