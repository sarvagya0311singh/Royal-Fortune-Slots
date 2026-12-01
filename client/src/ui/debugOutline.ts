// client/src/ui/debugOutline.ts — DEV ONLY. This file is not in the production
// bundle, and step 03's acceptance test B greps for the string below to prove
// it.
//
// Today: draws a dashed outline and a name label over every region EITHER SCREEN
// declares, so "the space is reserved" is something you can see rather than
// something you take on trust. Later: unchanged in shape — step 13's symbols go
// inside cells that are already outlined here.
//
// TWO ENTRY POINTS, ONE MECHANISM. Step 07 added the second:
//
//   installLayoutOutlines(regions, assets)          the LOBBY (step 03)
//   installStageOutlines(host, regions, assets)     the GAME SCREEN (step 07)
//
// The difference is who owns the elements, and it is a real one rather than a
// naming accident. The lobby's regions ARE page elements — divs that exist in a
// production build, holding space open — so the outline is a class added to
// something that was already there. The game screen is a CANVAS: its regions are
// four numbers each and there is nothing to add a class to, so the second
// function makes its own throwaway divs over the canvas and deletes them with
// the screen. Everything after that — the style block, the outline, the label,
// the size audit — is the same code running on the same `ReservedRegion` shape.
//
// WHY THE GAME'S OUTLINES ARE DOM AND NOT `Graphics`. Three reasons, in the
// order they decided it. (1) This module is DEV-ONLY and is dropped from the
// production bundle; a `Graphics` outline would have to live in `GameScene.ts`,
// which is not. (2) CLAUDE.md's "nothing an artist will draw is ever a Graphics
// call" is about game art, and a debug outline is not — but `GameScene.ts`
// currently contains no `Graphics` at all, and a file with none is easier to
// keep that way than a file with one exception. (3) The useful one: a DOM
// rectangle at a logical coordinate and a Pixi sprite at the same logical
// coordinate land in the same place ONLY IF the two are being scaled identically
// — which is exactly what §6.0 promises and what step 07 has to prove. Drawing
// the outlines in DOM makes every game-screen outline a live cross-check of the
// canvas against the page.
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
import { game, lobby } from '../core/layout';
import type { Assets } from '../core/assets';
import type { ReservedRegion } from '../core/layoutAudit';
import { auditReservedSizes, describeMismatch } from '../core/layoutAudit';
import { log } from '../core/log';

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

  const { gridRight, gridBottom, heroBottom } = lobby.bandCloses;
  outline(
    regions,
    [assets],
    `        grid right ${String(gridRight)} == content right, ` +
      `grid bottom ${String(gridBottom)} == hero bottom ${String(heroBottom)}.`,
  );
}

/**
 * The GAME SCREEN's declared rectangles, outlined over its canvas. Step 07.
 *
 * Takes rectangles rather than elements, because the game screen has none —
 * see the header. It builds one `pointer-events: none` div per region inside
 * `host` and hands the same list to the same code the lobby uses.
 *
 * `pointer-events: none` IS LOAD-BEARING HERE AND IS NOT IN THE LOBBY. The
 * lobby's regions are real elements that clicks are supposed to reach: a tile is
 * a child of its slot. These divs sit ON TOP OF A CANVAS, and a canvas that
 * cannot be clicked while the outlines are on would make `?debug=layout` change
 * the game's behaviour — which is the one thing a debug flag must never do.
 *
 * NOTHING IS RETURNED AND NOTHING HAS TO BE UNDONE. Every div is a child of the
 * screen's own host element, which `GameScreen.teardown` removes wholesale, so
 * the outlines disappear with the screen they describe. That is the same
 * property `LobbyDomView.destroy` gives the lobby's.
 */
export function installStageOutlines(
  host: HTMLElement,
  regions: readonly ReservedRegion[],
  packs: readonly Assets[],
): void {
  if (!requested()) return;

  const held: HeldRegion[] = regions.map((region) => {
    const el = document.createElement('div');
    el.style.position = 'absolute';
    el.style.left = `${String(region.rect.x)}px`;
    el.style.top = `${String(region.rect.y)}px`;
    el.style.width = `${String(region.rect.width)}px`;
    el.style.height = `${String(region.rect.height)}px`;
    // See above: the canvas underneath must stay clickable.
    el.style.pointerEvents = 'none';
    el.dataset.region = region.label;
    host.appendChild(el);
    return { ...region, el };
  });

  const { slackX, slackY, spanWidth, spanHeight } = game.gridCloses;
  outline(
    held,
    packs,
    `        grid ${String(spanWidth)}×${String(spanHeight)} in a ` +
      `${String(game.gridArea.width)}×${String(game.gridArea.height)} area, ` +
      `slack ${String(slackX)}/${String(slackY)} absorbed by centring.\n` +
      `        column centres [${game.columnCentres.join(', ')}], ` +
      `row centres [${game.rowCentres.join(', ')}] — design brief §3.`,
  );
}

/**
 * The PROFILE PANEL's declared rectangles, outlined inside the panel. Step 31.
 *
 * `installStageOutlines`'s shape — one `pointer-events: none` div per region
 * inside `host` — with the panel's own closing line rather than the game
 * grid's. The panel is built once per page, so its outlines are too: they are
 * children of the panel's root and are seen whenever the panel is open.
 */
export function installPanelOutlines(
  host: HTMLElement,
  regions: readonly ReservedRegion[],
  packs: readonly Assets[],
  /** STEP 47: which layer, for the printed line — the profile panel, or the popup. */
  what = 'profile panel',
): void {
  if (!requested()) return;
  const held: HeldRegion[] = regions.map((region) => {
    const el = document.createElement('div');
    el.style.position = 'absolute';
    el.style.left = `${String(region.rect.x)}px`;
    el.style.top = `${String(region.rect.y)}px`;
    el.style.width = `${String(region.rect.width)}px`;
    el.style.height = `${String(region.rect.height)}px`;
    el.style.pointerEvents = 'none';
    el.dataset.outline = 'profile';
    host.appendChild(el);
    return { ...region, el };
  });
  const reserved = regions.filter((r) => r.label.includes('RESERVED')).length;
  outline(
    held,
    packs,
    `        ${what}: ${String(regions.length)} regions, ${String(reserved)} of them RESERVED for later; ` +
      'every region inside its container, none overlapping (checked at load and at build).',
  );
}

/**
 * The shared half: outline every region, label it, and audit its size.
 *
 * `closes` is the one line that differs between the two screens — what each one
 * proved about itself in `core/layout.ts` and wants printed. It is passed in
 * rather than branched on, so this function never learns which screen it is on.
 */
function outline(
  regions: readonly HeldRegion[],
  packs: readonly Assets[],
  closes: string,
): void {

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

  // Print the thing the outlines cannot show you: that the numbers actually
  // close. Both `lobby.bandCloses` and `game.gridCloses` are computed in
  // core/layout.ts and throw there if they ever stop being true, so reading them
  // here is reporting, not re-checking.
  if (import.meta.env.DEV) log.scene(
    () =>
      `[debug] layout outlines on — ${String(regions.length)} regions.\n` +
      `${closes}\n` +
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
  const mismatches = auditReservedSizes(regions, packs);
  if (mismatches.length === 0) {
    if (import.meta.env.DEV) log.scene(
      () =>
        `[debug] region sizes: all ${String(regions.length)} regions agree with their art ` +
        '(or have none, or have art this manifest does not carry).',
    );
  } else {
    log.warn(
      `[debug] STALE ASSET — ${String(mismatches.length)} reserved region(s) do not match ` +
        'their art:\n' +
        mismatches.map((m) => `        ${describeMismatch(m)}`).join('\n') +
        '\n        Nothing stretches (CLAUDE.md): a region and its asset must be the ' +
        'same size.\n        See "Outstanding" in docs/steps/03-lobby-shell.md.',
    );
  }
}
