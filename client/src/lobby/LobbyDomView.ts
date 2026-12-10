// client/src/lobby/LobbyDomView.ts — the lobby page, in plain DOM.
//
// Today: the 1180 × 800 page with every region either filled or held open —
// the background, the MOST POPULAR badge, and four reserved rectangles (the
// hero column, the tile slots, the bottom band). Since step 39 the FIRST
// catalog entry is FEATURED: its key art fills the hero column as a button,
// and the remaining entries fill the tile slots, each clickable. Later:
// whatever the lobby grows is another region here, built the same way.
//
// STEP 39: NO GAME IS NAMED HERE. The featured card's art is found by
// CONVENTION — the id `lobby.hero.<catalog id>` in that game's own pack
// (`heroArtId` below) — so a different first entry, or a second game, needs no
// change to this file. (Until step 39 the hero region carried the literal id
// `lobby.hero.synth-run` as its audit art: a game named in the lobby. Gone.)
//
// IT IS STILL ONLY A VIEW. It is built and destroyed by `LobbyScreen`, which is
// the lobby's lifecycle — when this exists, what it is fed, and what happens to
// it when the player leaves. This file makes DOM out of layout rectangles and
// manifest ids and knows nothing about time, the network, or the URL. A tile
// click is REPORTED, not acted on: it calls the `onSelectGame` it was handed
// and has no idea that choosing a game changes the address bar.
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
import { lobby, stage, topBar } from '../core/layout';
import type { Rect } from '../core/layout';
import type { Assets } from '../core/assets';
import type { GameCatalogEntry } from '@rfs/contracts';
import type { ReservedRegion } from '../core/layoutAudit';
import { applyBackground, applySprite } from '../ui/domAssets';
import { log } from '../core/log';
import { textOrDash } from '../core/serverText';
import { createLine, TEXT } from '../ui/Panel';

/** STEP 54: the badge's words — live text since kit 3 (the art draws none). */
const POPULAR_COPY = 'MOST POPULAR';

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

/**
 * STEP 39 — the lobby key art's manifest id for a catalog entry, BY CONVENTION:
 * `lobby.hero.<id>`, looked up in that game's OWN pack (docs/ART-BRIEF.md). The
 * one place the convention is written; `LobbyScreen` asks it too, so the view
 * and the screen cannot disagree about which id is missing.
 */
export function heroArtId(gameId: string): string {
  return `lobby.hero.${gameId}`;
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
  /** Kept so `renderCatalog` can draw tiles after the fetch resolves. */
  readonly #assets: Assets;
  /** Every region held open, in the order they are declared. Read by the
   *  dev-only outline installer — and by nothing in a production build. */
  readonly #regions: HeldRegion[] = [];
  /** What the player chose. Reported outward; never interpreted here. */
  readonly #onSelectGame: (gameId: string) => void;
  /** One entry per listener `#tile` added, so `destroy` can remove exactly
   *  those and the count of what was added is a number rather than a claim. */
  #teardowns: (() => void)[] = [];

  constructor(mount: HTMLElement, assets: Assets, onSelectGame: (gameId: string) => void) {
    const root = document.createElement('div');
    root.id = 'lobby';
    root.style.position = 'absolute';
    root.style.left = '0';
    root.style.top = '0';
    // The fixed logical stage (§6.0). ALWAYS 1180 × 800 LOGICAL PIXELS — step 07
    // did not change that and never will; what changed is what those pixels are
    // worth on screen. Until step 07 they were CSS pixels and the right-hand
    // side was simply cut off in a narrow window; now `#stage-root`, this
    // element's parent, carries one `transform: scale()` and the whole stage is
    // contained in the window with letterbox slack.
    //
    // NOT ONE LINE OF THIS FILE CHANGED FOR THAT, and the absence is the
    // evidence for §6.0's design. The lobby still reflows for nothing, still
    // reads every rectangle from core/layout.ts, and is scaled by exactly the
    // same number the game's canvas is because it is a sibling of it inside the
    // one element that carries the transform. A lobby that scaled itself would
    // be a second number, and two numbers are what drift.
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
    // STEP 54: THE WORDS ARE LIVE TEXT. Kit 3's badge draws none (the house rule),
    // so MOST POPULAR is a line in the badge, in the display face, white, as the
    // kit's lobby mock shows (the owner's ruling). It starts at
    // `lobby.popularBadgeLabel.size` and only shrinks, to the badge's width (the
    // manifest's) less `lobby.popularBadgeLabel.inset` each side.
    const badgeArt = assets.frameFor('lobby.badge.popular');
    const badgeLabel = createLine(
      badge,
      { x: lobby.popularBadgeLabel.inset, y: 0, width: badgeArt.width - 2 * lobby.popularBadgeLabel.inset, height: badgeArt.height },
      lobby.popularBadgeLabel.size,
      'center',
      POPULAR_COPY,
      TEXT.button,
    );
    badgeLabel.el.dataset.part = 'popular-label';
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
    // STEP 39 REVERSES STEP 04's RULING (docs/decisions.md keeps both lines).
    // Step 04: "The hero stays EMPTY … 'MOST POPULAR' is a ranking claim, and
    // there is one game to rank — a featured slot naming the only entry says
    // nothing." The owner has since ruled that the FIRST catalog entry is
    // FEATURED here — a stand-in for popularity until there is data for it —
    // because its key art was shown nowhere (debt 119). The region is held
    // EMPTY at construction and filled by `renderCatalog` once the catalog and
    // that game's pack have arrived; its audit art is set then, by convention,
    // because which game is featured is not known until the catalog says so.
    this.#hold(root, 'heroColumn — MOST POPULAR / featured', lobby.heroColumn, null);
    lobby.tileSlots.forEach((slot, i) => {
      this.#hold(root, `tileSlot ${String(i + 1)}`, slot, 'lobby.tile.placeholder');
    });
    // No asset, and that is the point: the reserved band is space, and nothing
    // is drawn in it in v1 (design brief §1.6).
    this.#hold(root, 'bottomBar — reserved, empty in v1', lobby.bottomBar, null);
    // STEP 55: the top bar's two RESERVED SLOTS, in the lobby's audit list (the DOM
    // bar draws nothing in them). Their `?debug=layout` outlines lie UNDER the DOM
    // bar — `#lobby` is its own layer (z-index 0) below `#top-bar` (1) — so the game
    // screen's outline (over the canvas) is where they are seen; the load-time check
    // in core/layout.ts (CHROME_SLOTS_CLEAR) holds them on both screens. No presses.
    topBar.reservedSlots.forEach((slot, i) => {
      this.#hold(root, `top bar reserved slot ${String(i + 1)} — 44×44, empty`, slot, null);
      this.#regions[this.#regions.length - 1].el.style.pointerEvents = 'none';
    });

    mount.appendChild(root);
    this.#root = root;
    this.#assets = assets;
    this.#onSelectGame = onSelectGame;
  }

  #hold(parent: HTMLElement, label: string, rect: Rect, artId: string | null): void {
    const el = box(rect);
    el.dataset.region = label;
    parent.appendChild(el);
    this.#regions.push({ label, rect, el, artId });
  }

  /**
   * Fill the reserved tile slots from the server's catalog.
   *
   * Called once, after `/games` resolves — the page is already on screen by
   * then, so a slow or dead service leaves step 03's shell standing rather
   * than a blank page.
   *
   * EVERY ENTRY RENDERS THE SAME WAY: the generic placeholder art, the entry's
   * `name` as its label. There is no per-game art lookup and no per-game
   * branch, and that absence is what makes the step's headline test true —
   * adding a game to the server's catalog adds a tile here with no client
   * change. The moment this function asks "which game is this?", that stops
   * being true.
   *
   * Entries beyond the reserved slots are DROPPED, loudly. The alternative is
   * growing the grid, which would move the bottom bar and break the promise
   * that reserved space does not shift — a layout decision, not something a
   * server response gets to make.
   */
  renderCatalog(games: readonly GameCatalogEntry[], featuredArt: Assets | null = null): void {
    // STEP 39 — THE FIRST ENTRY IS FEATURED when its key art arrived: it goes
    // in the hero column and gets NO tile (owner's ruling 2). `featuredArt` is
    // that game's own pack, already checked by `LobbyScreen` to carry
    // `heroArtId(first.id)`. Null — no catalog, no pack, no such id — means no
    // featured card: every entry is a tile, exactly as before step 39.
    const first = games[0];
    const featured = first !== undefined && featuredArt !== null ? first : null;
    if (featured !== null && featuredArt !== null) this.#feature(featured, featuredArt);
    const tiled = featured === null ? games : games.slice(1);

    const slots = this.#regions.filter((r) => r.label.startsWith('tileSlot'));

    if (tiled.length > slots.length) {
      log.warn(
        `[lobby] the catalog has ${String(tiled.length)} games for tiles but the layout reserves ` +
          `${String(slots.length)} tile slots. Showing the first ${String(slots.length)}; ` +
          'the rest need more reserved space in core/layout.ts, which is a layout change.',
      );
    }

    tiled.slice(0, slots.length).forEach((game, i) => {
      const slot = slots[i];
      if (slot === undefined) return;
      slot.el.appendChild(this.#tile(game));
      slot.el.dataset.gameId = game.id;
    });
  }

  /**
   * STEP 39 — the featured card: the game's key art filling the hero column,
   * as a <button> that reports the game's id exactly as a tile does.
   *
   * THE ART IS DRAWN AT ITS EXACT SIZE. `applyBackground` paints the loose file
   * on the lane `core/assets.ts` chose, so a DPR-2 screen gets the 760 × 1120 @2x
   * file in a 380 × 560 box (STEP 68: no longer `image-set`, and so no re-pick on
   * zoom — see `applyBackground`), once the loader has decoded it. The button fills
   * the held region (`inset: 0`), whose 380 × 560 comes from core/layout.ts;
   * the region's audit art is now set to this id, so `?debug=layout` checks the
   * two agree. NO TEXT is printed over it — the name is in the picture — and
   * the accessible name is the catalog's `name`.
   *
   * HOVER, PRESS AND THE IDLE GLOW ARE CSS (`.lobby-featured` in index.html):
   * a `translateY` and a `filter`, with transitions — never a scale. The two
   * offsets come from `lobby.featuredCard` in core/layout.ts, handed to the CSS
   * as custom properties, so no coordinate is written anywhere else. The glow
   * is a STAND-IN on the real art until an artist supplies hover art (debt).
   *
   * A REAL <button>, with the browser's own focus indicator left alone: Tab,
   * Enter and Space work because nothing here takes them away. One listener,
   * removed in `destroy`, like a tile's.
   */
  #feature(game: GameCatalogEntry, art: Assets): void {
    const region = this.#regions.find((r) => r.label.startsWith('heroColumn'));
    if (region === undefined) return;
    const artId = heroArtId(game.id);

    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'lobby-featured';
    el.setAttribute('aria-label', game.name);
    el.style.padding = '0';
    el.style.border = 'none';
    el.style.backgroundColor = 'transparent';
    el.style.cursor = 'pointer';
    el.style.position = 'absolute';
    el.style.inset = '0';
    el.style.setProperty('--rfs-featured-lift', `${String(-lobby.featuredCard.hoverLift)}px`);
    el.style.setProperty('--rfs-featured-pressed', `${String(-lobby.featuredCard.pressedLift)}px`);
    applyBackground(el, art, artId);

    const onClick = () => {
      this.#onSelectGame(game.id);
    };
    el.addEventListener('click', onClick);
    this.#teardowns.push(() => {
      el.removeEventListener('click', onClick);
    });

    region.el.appendChild(el);
    region.el.dataset.gameId = game.id;
    // The region's audit art, set NOW that the game is known — by convention.
    const i = this.#regions.indexOf(region);
    this.#regions[i] = { ...region, artId };
  }

  /**
   * One tile: the placeholder art at the slot's exact size, the name over it,
   * and a click that reports the game's id.
   *
   * A <button>, for the same reason the top bar's five are: it is focusable,
   * it answers Enter and Space, and it is reachable without a mouse — none of
   * which a div with a click listener is. It carries the same three-line reset
   * `spriteButton` uses (no padding, no border, transparent) so that being a
   * button changes nothing about how it looks.
   *
   * STILL NO HOVER STATE and no per-game branch. The art is the same generic
   * placeholder for every entry; only the name and the id differ, which is what
   * keeps step 04's headline test true.
   */
  #tile(game: GameCatalogEntry): HTMLElement {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'lobby-tile';
    // NO data-game-id here: `renderCatalog` already puts it on the SLOT, and
    // two elements carrying the same id is two places for it to be wrong.
    el.setAttribute('aria-label', game.name);
    el.style.padding = '0';
    el.style.border = 'none';
    el.style.background = 'transparent';
    el.style.cursor = 'pointer';
    // Fills the reserved slot exactly. Never sized here: the slot's rectangle
    // comes from core/layout.ts and the art's size from the manifest, and the
    // audit already proves those two agree.
    el.style.position = 'absolute';
    el.style.inset = '0';
    applySprite(el, this.#assets, 'lobby.tile.placeholder');

    const label = document.createElement('div');
    label.className = 'lobby-tile-name';
    label.textContent = textOrDash(game.name, "a game's name (GameCatalogEntry.name)"); // step 50: never "undefined"
    el.appendChild(label);

    // Captured in a named const so `destroy` can remove the SAME function
    // reference. An inline arrow here would be unremovable, which is the usual
    // way a "cleaned up" listener quietly survives.
    const onClick = () => {
      this.#onSelectGame(game.id);
    };
    el.addEventListener('click', onClick);
    this.#teardowns.push(() => {
      el.removeEventListener('click', onClick);
    });

    return el;
  }

  /** The held regions, for the dev-only outline installer. */
  regions(): readonly HeldRegion[] {
    return this.#regions;
  }

  /** The page root, so step 05's router can put the outlines' class on it. */
  root(): HTMLElement {
    return this.#root;
  }

  /**
   * Undo the constructor: every tile listener removed, then every node.
   *
   * Removing `#root` alone would already drop the listeners along with the
   * elements they sit on — they are all inside the subtree. The explicit list
   * is here anyway for two reasons: it makes "teardown removed what mount
   * added" a number you can print rather than a property of the DOM you have
   * to know about, and it is the habit step 06 needs, where the listeners are
   * on the Pixi ticker and on `window` and are NOT inside anything that
   * disappears.
   */
  destroy(): void {
    for (const undo of this.#teardowns) undo();
    this.#teardowns = [];
    this.#root.remove();
  }

  /** How many listeners are still registered. Read by the teardown test. */
  listenerCount(): number {
    return this.#teardowns.length;
  }
}
