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

/** The page's left and right margin. Measured from the mock; see step 03. */
const GUTTER = 32;

/** The gap between the top bar and the first thing under it. */
const TOP_BAR_GAP = 14;

export const lobby = {
  gutter: GUTTER,
  topBarGap: TOP_BAR_GAP,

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
   *
   * y 126 is 10px under the badge; x 32 is the gutter.
   */
  heroColumn: { x: GUTTER, y: 126, width: 380, height: 560 } as Rect,

  /**
   * Reserved tile slots, BESIDE the hero rather than below it. There is no
   * "below": the hero ends at 686 and the middle ends at 714, and 28 pixels is
   * not a row. The design brief's word "rows" describes how tiles are arranged
   * INSIDE this grid, not a full-width band under the hero.
   *
   * 290 × 195 is an art size (`lobby.tile.placeholder`). The gutters between
   * them are not, and they are uneven — 28 from the hero, 20 between columns,
   * 25 between rows, 108 left over on the right. Written out literally rather
   * than derived from a pitch so that the lopsidedness is visible in the
   * source instead of hidden in arithmetic. Step 03's doc reports the numbers;
   * fixing them is not this step's decision.
   */
  tileSlots: [
    { x: 440, y: 126, width: 290, height: 195 },
    { x: 750, y: 126, width: 290, height: 195 },
    { x: 440, y: 346, width: 290, height: 195 },
    { x: 750, y: 346, width: 290, height: 195 },
  ] as readonly Rect[],
} as const;
