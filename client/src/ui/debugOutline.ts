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
import { auditReservedSizes, describeMismatch } from '../core/layoutAudit';

/** The class the outlines hang off, and the string test B greps for. */
const DEBUG_CLASS = 'rfs-debug-layout';

/** The outline colour, and the other string test B greps for. */
const OUTLINE_COLOUR = '#ff2d95';

/** The URL that turns it on: /?debug=layout */
function requested(): boolean {
  return new URLSearchParams(window.location.search).get('debug') === 'layout';
}

/**
 * The <style> block is appended to <head> once per PAGE, not once per call.
 *
 * Added at step 05, because that is the step that made this function run more
 * than once: the router rebuilds the lobby on every return to it, so without
 * this flag a lap of lobby → game → lobby would leave a second identical style
 * tag behind, then a third. Harmless to look at and exactly the kind of "it
 * only grows in dev" leak that step 06 is graded on not having.
 */
let styleInstalled = false;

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

  if (!styleInstalled) {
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
    styleInstalled = true;
  }

  for (const region of regions) {
    region.el.classList.add(DEBUG_CLASS);
    const label = document.createElement('div');
    label.className = `${DEBUG_CLASS}-label`;
    // The measured size, not the intended one: if a region is ever the wrong
    // size, the label is where you find out.
    label.textContent = `${region.label}  ${String(region.rect.width)}×${String(region.rect.height)}`;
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

  // "NOTHING STRETCHES" (CLAUDE.md), checked rather than remembered.
  //
  // Every reserved region is compared against the art that will fill it. A
  // region whose size does not match its asset is that rule already broken one
  // step early: either the art gets scaled to fit, or it sits in a slot it does
  // not fill. Catching it here means step 04 cannot discover it as "the tile
  // looks wrong" — the class of bug is caught on every load, on every step.
  //
  // A warning and not a throw: a mismatch usually means the art pipeline is one
  // step behind the layout, and the page must still run so the step can be
  // broken on purpose. The anchor check in main.ts is the one that throws,
  // because a wrong anchor is a code defect rather than a stale asset.
  const mismatches = auditReservedSizes(regions, assets);
  if (mismatches.length === 0) {
    console.info(
      `[debug] region sizes: all ${String(regions.length)} regions agree with their art ` +
        '(or have none, or have art this manifest does not carry).',
    );
  } else {
    console.warn(
      `[debug] STALE ASSET — ${String(mismatches.length)} reserved region(s) do not match ` +
        'their art:\n' +
        mismatches.map((m) => `        ${describeMismatch(m)}`).join('\n') +
        '\n        Nothing stretches (CLAUDE.md): a region and its asset must be the ' +
        'same size.\n        See "Outstanding" in docs/steps/03-lobby-shell.md.',
    );
  }
}
