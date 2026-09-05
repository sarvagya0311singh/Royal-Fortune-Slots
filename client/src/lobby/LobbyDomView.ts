// client/src/lobby/LobbyDomView.ts — the lobby page, in plain DOM.
//
// Today: the 1180 × 800 page with every region either filled or held open —
// the background, the MOST POPULAR badge, and four empty reserved rectangles
// (the hero column, the tile slots, the bottom band). Later: step 04 fills the
// hero column and the tile slots from the platform service's catalog, and step
// 05 mounts and unmounts this view through the router.
//
// It has its own folder, beside ui/topbar/, because the lobby is a SCREEN and
// the top bar is a component that appears on two screens. The bar's files are
// shared; nothing in here ever will be.
//
// THE RULE THIS FILE EXISTS TO KEEP (ARCHITECTURE §6.1): it imports no
// renderer. Not pixi.js, not core/app.ts, not transitively. A visitor who never
// opens a game downloads no game engine — and that is not a claim, it is
// checked by listing the built bundle. Step 03's doc has the before and after.
//
// It draws nothing. Every visible thing is a manifest id; every reserved region
// is an empty div at a rectangle from core/layout.ts, with no background, no
// border and no content in a production build.
import { lobby, stage } from '../core/layout';
import type { Rect } from '../core/layout';
import type { Assets } from '../core/assets';
import type { ReservedRegion } from '../core/layoutAudit';
import { applyBackground, applySprite } from '../ui/domAssets';

/**
 * A region the layout holds open, the element holding it, and the art that will
 * eventually fill it.
 *
 * It satisfies the kernel's `ReservedRegion`, which is what lets
 * `auditReservedSizes` check it without the kernel knowing what a DOM element
 * is. `artId` is declared HERE rather than in core/layout.ts on purpose: which
 * picture goes in which rectangle is a screen's decision, and layout.ts holds
 * no art ids at all.
 */
export interface HeldRegion extends ReservedRegion {
  readonly el: HTMLElement;
}

/** An absolutely-positioned box at a layout rectangle. Nothing else. */
function box(rect: Rect): HTMLDivElement {
  const el = document.createElement('div');
  el.style.position = 'absolute';
  el.style.left = `${String(rect.x)}px`;
  el.style.top = `${String(rect.y)}px`;
  el.style.width = `${String(rect.width)}px`;
  el.style.height = `${String(rect.height)}px`;
  return el;
}

/**
 * Position an element so `point` lands on the asset's own anchor.
 *
 * The same arithmetic TopBarDomView does, and deliberately not shared with it:
 * three lines duplicated is cheaper than a `place()` utility that two screens
 * would then both be constrained by. It moves into a shared helper the first
 * time a third caller needs it, not before.
 */
function placeSprite(el: HTMLElement, assets: Assets, id: string, point: { x: number; y: number }) {
  const { width, height, anchor } = assets.frameFor(id);
  el.style.position = 'absolute';
  el.style.left = `${String(point.x - anchor[0] * width)}px`;
  el.style.top = `${String(point.y - anchor[1] * height)}px`;
}

export class LobbyDomView {
  readonly #root: HTMLDivElement;
  /** Every region held open, in the order they are declared. Read by the
   *  dev-only outline installer — and by nothing in a production build. */
  readonly #regions: HeldRegion[] = [];

  constructor(mount: HTMLElement, assets: Assets) {
    const root = document.createElement('div');
    root.id = 'lobby';
    root.style.position = 'absolute';
    root.style.left = '0';
    root.style.top = '0';
    // The fixed logical stage (§6.0). It does NOT scale to the window, so in a
    // narrow window the right-hand side is simply cut off. That is correct
    // today: scale-to-fit with letterboxing is step 07, and a lobby that
    // reflowed would be a different lobby from the one the game screen shares
    // a top bar with.
    root.style.width = `${String(stage.width)}px`;
    root.style.height = `${String(stage.height)}px`;
    root.style.overflow = 'hidden';

    // The background is a loose JPG with an @2x twin, so the browser picks the
    // lane rather than this module (see applyBackground). Never a path — the id
    // is the only thing this file knows about the file.
    applyBackground(root, assets, 'lobby.bg');

    // The one piece of art on the page. The row underneath it is empty.
    const badge = document.createElement('div');
    applySprite(badge, assets, 'lobby.badge.popular');
    placeSprite(badge, assets, 'lobby.badge.popular', lobby.popularBadge);
    root.appendChild(badge);

    // ---------------------------------------------------------------------
    // The held regions. Every one is EMPTY. In a production build each is an
    // absolutely-positioned div with no paint at all — which is exactly what
    // "reserved space is built, not left out" means: the space exists, and
    // nothing occupies it.
    //
    // They are positioned absolutely from layout.ts rather than laid out by
    // flow, so no region can push another. That is what makes turning the dev
    // outlines off a no-op structurally, rather than something to hope for.
    // ---------------------------------------------------------------------
    // The second argument is the art that will fill the region, or null for a
    // region that is space rather than a picture. It is what the size audit
    // checks against; null means there is deliberately nothing to check.
    this.#hold(root, 'middle', lobby.middle, null);
    this.#hold(root, 'heroColumn — MOST POPULAR, tiles at step 04', lobby.heroColumn,
      // In the GAME's pack, not the shell manifest — the client does not load
      // it until step 12, so the audit skips it until then rather than
      // reporting an absence as a mismatch.
      'lobby.hero.dragon-run');
    lobby.tileSlots.forEach((slot, i) => {
      this.#hold(root, `tileSlot ${String(i + 1)}`, slot, 'lobby.tile.placeholder');
    });
    // No asset, and that is the point: the reserved band is space, and nothing
    // is drawn in it in v1 (design brief §1.6).
    this.#hold(root, 'bottomBar — reserved, empty in v1', lobby.bottomBar, null);

    mount.appendChild(root);
    this.#root = root;
  }

  #hold(parent: HTMLElement, label: string, rect: Rect, artId: string | null): void {
    const el = box(rect);
    el.dataset.region = label;
    parent.appendChild(el);
    this.#regions.push({ label, rect, el, artId });
  }

  /** The held regions, for the dev-only outline installer. */
  regions(): readonly HeldRegion[] {
    return this.#regions;
  }

  /** The page root, so step 05's router can put the outlines' class on it. */
  root(): HTMLElement {
    return this.#root;
  }

  /** Step 05 calls this on leaving the lobby. Nothing to unsubscribe yet. */
  destroy(): void {
    this.#root.remove();
  }
}
