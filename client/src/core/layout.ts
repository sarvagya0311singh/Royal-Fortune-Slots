// client/src/core/layout.ts — Tier 1, kernel. THE ONLY PLACE A COORDINATE LIVES.
//
// Today: the 1180 × 66 top bar and one anchor position per element on it,
// measured from docs/reference/mock-lobby.png. Later: step 07 grows this into
// the full 1180 × 800 rectangle set from design brief §3, plus scale-to-fit and
// letterboxing. None of that is here yet — no canvas maths, no resize logic.
//
// It exists as its own kernel file rather than inside the top bar because the
// Pixi view at step 08 reads these same numbers. Two views, one set of
// coordinates, so the bar cannot drift out of position between the lobby and
// the game screen (ARCHITECTURE §6.3).
//
// POSITIONS ONLY. Every element's SIZE comes from assets/manifest.json, because
// a button's size is an art change, not a code change (§6.4) — and two sources
// of truth for one number is how they end up disagreeing. The only sizes here
// are for boxes that have no asset to ask: the balance text area and the level
// caption.
//
// Each position is the asset's OWN ANCHOR POINT, not its top-left corner. Most
// bar assets are anchored [0.5, 0.5], so their position is their centre; the
// level track and fill are anchored [0, 0.5], so theirs is the left-middle. The
// view reads the anchor from the manifest and does the arithmetic — nothing
// here needs to know which is which.

/** A position in bar-local logical pixels, at the asset's own anchor point. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A text box: where the text sits, and how wide it may be. */
export interface TextBox extends Point {
  /** Room the text may occupy before step 21's fitText has to shrink it. */
  readonly maxWidth: number;
}

export const topBar = {
  /** Design brief §3: the bar is 1180 × 66 at (0, 0) of the 1180 × 800 stage. */
  width: 1180,
  height: 66,

  home: { x: 40, y: 33 },
  profileRing: { x: 104, y: 33 },
  avatar: { x: 104, y: 33 },

  balancePill: { x: 261, y: 33 },
  coin: { x: 160, y: 33 },
  // Centred at 301 because that is where the mock puts it: the pill spans
  // 136–386 and the coin sits at its left, so the number is not centred in the
  // pill, it is centred in what the coin leaves behind.
  balanceText: { x: 301, y: 33, maxWidth: 186 } as TextBox,

  store: { x: 590, y: 33 },
  storeIcon: { x: 528, y: 33 },
  // The label is live text on top of the pill art, never baked into it, so it
  // can change or be translated without new art.
  storeLabel: { x: 604, y: 33 },

  levelBadge: { x: 760, y: 33 },
  // Anchored [0, 0.5] in the manifest, so this is the track's LEFT edge.
  levelTrack: { x: 790, y: 33 },
  // Left-aligned under the track. y 49 is measured: the caption occupies rows
  // 46–53 of the bar in the mock.
  levelCaption: { x: 791, y: 49, maxWidth: 200 } as TextBox,

  menu: { x: 1140, y: 33 },
} as const;

// ---------------------------------------------------------------------------
// THE LOBBY (step 03)
//
// Regions, not elements. Every entry below is a rectangle the lobby holds open;
// what eventually sits inside one is somebody else's problem. Today the hero
// column and the four tile slots are EMPTY — step 04 fetches the catalog and
// fills them — and the bottom band is reserved space, not a bar.
//
// The two spacing numbers are different KINDS of number and are named that way
// on purpose, because collapsing them into one phrase is what put a wrong 16 in
// the design brief:
//   GUTTER      the page's left/right margin — a property of the stage
//   TOP_BAR_GAP the gap below the top bar — component-to-component spacing
// ---------------------------------------------------------------------------

/** A held rectangle in stage coordinates: top-left corner plus a size. */
export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The logical stage. Everything below is expressed inside it (§6.0). */
export const stage = { width: 1180, height: 800 } as const;

/**
 * The lobby's reserved bottom band — 86px, design brief §1.2 and §1.6.
 *
 * NOT the game screen's bottom bar, which is 78px at (0, 722) and is a
 * different element with a different asset (`bar.bg`). The two are easy to
 * confuse and the step doc works the arithmetic out in full.
 *
 * It is a named constant because the middle's height is DERIVED from it below.
 * Set it to 0 and the middle grows into the space — which is the only way the
 * reservation is provably real rather than a rectangle that happens to be the
 * right size.
 */
const LOBBY_BOTTOM_BAR_HEIGHT = 86;

/** The page's left and right margin — a property of the STAGE. */
const GUTTER = 32;

/** The gap between the top bar and the first thing under it. */
const TOP_BAR_GAP = 14;

/**
 * THE gap inside the middle band. One constant, not three.
 *
 * Step 03's first cut carried `mock.py`'s numbers verbatim and inherited its
 * defects: a 32px left margin against a 108px right one, gaps of 28 / 20 / 25
 * that disagreed with each other, and 145px of dead height. Those were drawn by
 * eye. Every space between two things in the band is now this one number, and
 * the band closes exactly — see BAND_CLOSES below, which refuses to load if it
 * ever stops closing.
 */
const BAND_GAP = 20;

/**
 * The gap between the MOST POPULAR badge and the band beneath it.
 *
 * DELIBERATELY NOT `BAND_GAP`, AND NOT TO BE "TIDIED" INTO IT. This gap sits
 * between the badge and the band; BAND_GAP is the spacing *inside* the band.
 * They are two different measurements that happen to be near each other, and
 * unifying them would be a coincidence dressed up as a rule — the next person
 * to change one would silently move the other.
 */
const BADGE_GAP = 10;

/**
 * The band's top edge, and the one number in this file that is WRITTEN rather
 * than derived: 80 (badge top) + 36 (the badge) + 10 (BADGE_GAP) = 126.
 *
 * The 36 is `lobby.badge.popular`'s height, and it lives in the MANIFEST — a
 * size is art (§6.4, and step 02's decision). Deriving this would mean either
 * holding a copy of a number this file does not own, or reaching into the
 * manifest, which would make layout.ts asynchronous and stop it being the file
 * you can read top to bottom and know where everything is. Neither is worth it.
 *
 * SO IT IS GUARDED INSTEAD. `assertLayoutAnchors` in core/layoutAudit.ts
 * re-does this addition against the real manifest at boot and refuses to run if
 * it no longer holds. A literal that cannot silently go stale is a different
 * thing from a literal nobody checks.
 */
const BAND_TOP = 126;

/**
 * The reserved sizes of the band's two kinds of region.
 *
 * These are REGION sizes — how much space the layout holds open — not art
 * sizes, which is why they can live here without contradicting step 02's
 * "positions only" decision. Step 03 draws neither a hero nor a tile; these
 * rectangles are empty.
 *
 * They do have to AGREE with the art, though, and at step 04 that becomes
 * checkable: when the tile view reads `lobby.tile.placeholder` from the
 * manifest, its size must equal TILE_REGION. If it does not, one of the two is
 * wrong and step 04 should refuse to render rather than letting a tile sit in a
 * slot it does not fill.
 */
const HERO_REGION = { width: 380, height: 560 } as const;
const TILE_REGION = { width: 348, height: 270 } as const;

/** Two columns of tiles, two rows. */
const TILE_COLUMNS = 2;
const TILE_ROWS = 2;

// Everything below is computed. Nothing is pasted.
const CONTENT_LEFT = GUTTER; //                                             32
const CONTENT_RIGHT = stage.width - GUTTER; //                            1148
const GRID_LEFT = CONTENT_LEFT + HERO_REGION.width + BAND_GAP; //           432
const COLUMN_PITCH = TILE_REGION.width + BAND_GAP; //                       368
const ROW_PITCH = TILE_REGION.height + BAND_GAP; //                         290
const GRID_WIDTH = TILE_COLUMNS * TILE_REGION.width + (TILE_COLUMNS - 1) * BAND_GAP; // 716
const GRID_HEIGHT = TILE_ROWS * TILE_REGION.height + (TILE_ROWS - 1) * BAND_GAP; //     560

/**
 * The band closes, in both axes, or this module refuses to load.
 *
 * Not decoration. The entire promise of step 03 is that step 04 drops tiles in
 * and NOTHING MOVES — and space reserved at the wrong size does not do that.
 * These two equalities are what "reserved correctly" actually means:
 *
 *   the grid's right edge  == the content box's right edge  (margins 32 / 32)
 *   the grid's bottom edge == the hero's bottom edge        (no dead height)
 *
 * Change BAND_GAP or a region size to something that does not close, and the
 * page fails immediately with the arithmetic in the message, rather than
 * quietly going lopsided again the way the mock did.
 */
const BAND_CLOSES = (() => {
  const gridRight = GRID_LEFT + GRID_WIDTH;
  const gridBottom = BAND_TOP + GRID_HEIGHT;
  const heroBottom = BAND_TOP + HERO_REGION.height;
  if (gridRight !== CONTENT_RIGHT || gridBottom !== heroBottom) {
    throw new Error(
      'layout: the lobby band no longer closes.\n' +
        `  grid right  = ${String(gridRight)}, content right = ${String(CONTENT_RIGHT)}\n` +
        `  grid bottom = ${String(gridBottom)}, hero bottom   = ${String(heroBottom)}\n` +
        'Both pairs must be equal, or the reserved space is the wrong size and ' +
        'step 04 will move things when it fills it.',
    );
  }
  return { gridRight, gridBottom, heroBottom };
})();

export const lobby = {
  gutter: GUTTER,
  topBarGap: TOP_BAR_GAP,
  /** Exported so a view can label it, and so there is visibly ONE of them. */
  bandGap: BAND_GAP,
  /** Exported so the boot-time anchor check can re-do BAND_TOP's arithmetic. */
  badgeGap: BADGE_GAP,

  /**
   * Everything between the two bars. HEIGHT IS DERIVED, never typed: it is
   * whatever the stage has left after the top bar and the reserved band.
   */
  middle: {
    x: 0,
    y: topBar.height,
    width: stage.width,
    height: stage.height - topBar.height - LOBBY_BOTTOM_BAR_HEIGHT,
  } as Rect,

  /** Reserved, empty, and drawn by nothing. Its Y is derived too. */
  bottomBar: {
    x: 0,
    y: stage.height - LOBBY_BOTTOM_BAR_HEIGHT,
    width: stage.width,
    height: LOBBY_BOTTOM_BAR_HEIGHT,
  } as Rect,

  /**
   * The MOST POPULAR badge, at its own anchor point. The asset is 176 × 36
   * anchored [0.5, 0.5], so this is its centre: (32 + 88, 80 + 18).
   */
  popularBadge: { x: 120, y: 98 },

  /**
   * The featured / MOST POPULAR region — 380 × 560, EMPTY until step 04.
   *
   * 380 × 560 is `lobby.hero.dragon-run`'s size in docs/ART-BRIEF.md, which
   * owns every asset's exact size. It supersedes design brief §1.2's "230px
   * wide column" — the same element, an early number the art overtook.
   */
  heroColumn: { x: CONTENT_LEFT, y: BAND_TOP, ...HERO_REGION } as Rect,

  /**
   * NOTE: there is deliberately no `tileGrid` region exported. The four slots
   * below are what the page holds; a rectangle around them would be a region
   * nothing occupies and nothing checks. It gets added when something needs it.
   *
   * The grid as a whole is still verified — that is what BAND_CLOSES does.
   */

  /**
   * The four reserved tile slots, DERIVED from the pitch. Empty until step 04.
   * Row-major, so slot 1 and 2 are the top row.
   */
  tileSlots: Array.from({ length: TILE_ROWS * TILE_COLUMNS }, (_, i): Rect => {
    const row = Math.floor(i / TILE_COLUMNS);
    const column = i % TILE_COLUMNS;
    return {
      x: GRID_LEFT + column * COLUMN_PITCH,
      y: BAND_TOP + row * ROW_PITCH,
      ...TILE_REGION,
    };
  }) as readonly Rect[],

  /** What BAND_CLOSES proved, so a debug view can print it. */
  bandCloses: BAND_CLOSES,
} as const;
