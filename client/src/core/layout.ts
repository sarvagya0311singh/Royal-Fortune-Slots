// client/src/core/layout.ts — Tier 1, kernel. THE ONLY PLACE A COORDINATE LIVES.
//
// Today: the 1180 × 66 top bar and one anchor position per element on it
// (step 02), the lobby's reserved regions (step 03), the four rectangles the
// game shell draws (step 06), and — as of step 07 — EVERY REMAINING RECTANGLE
// FROM DESIGN BRIEF §3: the game screen's middle region, the reserved jackpot
// strip, the grid area inside the reel frame, the symbol cell, and the five
// column centres and three row centres. §1.5's bottom-bar controls arrive with
// the step that builds each: the spin button (15), the turbo toggle (18) and
// the bet stepper (22) are here; the info button is not built yet. Those are
// §1.5, not §3, and §3 is complete.
//
// NOTHING IN THIS FILE SCALES ANYTHING, AND THAT IS STILL TRUE AT STEP 07.
// Scale-to-fit and the letterbox live in `core/stageFit.ts`, which imports
// `stage` from here and is the only module that knows what a browser window is.
// This file stays pure, synchronous and unit-free: 1180 × 800 logical pixels,
// every one of them, whatever the window is doing.
//
// It exists as its own kernel file rather than inside the top bar because the
// Pixi view at step 08 reads these same numbers. Two views, one set of
// coordinates, so the bar cannot drift out of position between the lobby and
// the game screen (ARCHITECTURE §6.3).
//
// POSITIONS FOR ELEMENTS, SIZES FOR REGIONS. An ELEMENT's size comes from
// assets/manifest.json, because a button's size is an art change, not a code
// change (§6.4) — and two sources of truth for one number is how they end up
// disagreeing. A REGION is different: it is space the layout holds open, its
// size is the design's decision rather than the art's, and it is written here
// and then REQUIRED to agree with whatever art eventually fills it. Step 03
// drew that line (HERO_REGION, TILE_REGION) and step 07 applies it to §3's
// rectangles. The game section's header works it through.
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

/**
 * STEP 55 — THE BALANCE's GEOMETRY, from the owner's approved wireframe
 * (2026-12-03, https://claude.ai/artifact/AtQ72dYpyyrsVDnExb3XnA). Two art sizes are
 * written here because the text's room is DERIVED from them — `topbar.coin` 34 and
 * `topbar.balancePill` 250 × 52 — and `assertChromeArt` (core/layoutAudit.ts) holds
 * them to the manifest at boot, the BAND_TOP remedy.
 *
 *   pill   centre (269, 33): spans 269 − 125 = 144 … 269 + 125 = 394 (was 261: 136 … 386)
 *   coin   centre (170, 33): the pill's LEFT rounded end is a 26 px radius (52 / 2) about
 *          x 144 + 26 = 170, so the coin sits concentric with it (was 160)
 *   text   room from the coin's right edge + 8 = 170 + 17 + 8 = 195
 *               to the pill's right end − 16 = 394 − 16 = 378
 *          → 183 wide, centred at (195 + 378) / 2 = 286.5; it only shrinks to fit
 */
const BALANCE_PILL = { x: 269, y: 33, width: 250, height: 52 } as const;
const COIN = { x: 170, y: 33, size: 34 } as const;
const BALANCE_TEXT_LEFT = COIN.x + COIN.size / 2 + 8; //                     195
const BALANCE_TEXT_RIGHT = BALANCE_PILL.x + BALANCE_PILL.width / 2 - 16; //   378

export const topBar = {
  /** Design brief §3: the bar is 1180 × 66 at (0, 0) of the 1180 × 800 stage. */
  width: 1180,
  height: 66,

  /**
   * `topbar.bg`'s own anchor point — (0, 0), the top-left of the stage.
   *
   * ADDED AT STEP 08, and it is a coordinate MOVING INTO this file rather than a
   * new one being invented. `TopBarDomView` wrote `left: '0'` and `top: '0'` as
   * literals from step 02; the Pixi view needs the same point, and two views
   * each writing their own `0` is precisely the drift `game.background` is
   * already written here to prevent — "no coordinate appears anywhere except
   * core/layout.ts has no exception for the easy ones".
   */
  background: { x: 0, y: 0 },

  home: { x: 40, y: 33 },
  profileRing: { x: 104, y: 33 },
  avatar: { x: 104, y: 33 },

  balancePill: { x: BALANCE_PILL.x, y: BALANCE_PILL.y }, // step 55: 269 (was 261)
  /**
   * STEP 52 (debt 40): `topbar.balance.glow`'s TOP-LEFT, so its 290 x 92 is centred
   * on the 250 x 52 pill above: (261 − 145, 33 − 46). Its centre is transparent; the
   * pill and its number show through.
   */
  balanceGlow: { x: BALANCE_PILL.x - 290 / 2, y: BALANCE_PILL.y - 92 / 2 }, // step 55: follows the pill
  coin: { x: COIN.x, y: COIN.y }, // step 55: 170 (was 160), concentric with the pill's left end
  // Centred at 301 because that is where the mock puts it: the pill spans
  // 136–386 and the coin sits at its left, so the number is not centred in the
  // pill, it is centred in what the coin leaves behind.
  //
  // maxWidth WAS 186 UNTIL STEP 21, and it was wrong in a way nothing could see
  // until something shrank to it. 186 centred on 301 reaches x 394, and the
  // pill ENDS at 386 — so the first string `fitText` shrank to exactly 186
  // (`100,000,000,000,000`, at 16.6 px) ran 7.98 px off the pill's right end
  // while every "fits in maxWidth" check passed. Corrected on the owner's
  // ruling to the widest box centred on the mock's 301 that stays INSIDE the
  // pill: 2 × (386 − 301) = 170. It also stays 39 px clear of the coin, which
  // ends at 177. The full-size crossover moves from one trillion to one
  // hundred billion, which is what §9.5 said it would be.
  //
  // STEP 55 (the owner's approved layout): the room is now DERIVED — from the
  // coin's right edge + 8 to the pill's right end − 16 (see BALANCE_PILL above):
  // 195 … 378, 183 wide, the text centred at 286.5. Both bars read this one box, so
  // the lobby's DOM bar and the game's Pixi bar fit and place it the same way.
  balanceText: {
    x: (BALANCE_TEXT_LEFT + BALANCE_TEXT_RIGHT) / 2,
    y: 33,
    maxWidth: BALANCE_TEXT_RIGHT - BALANCE_TEXT_LEFT,
  } as TextBox,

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

  /**
   * STEP 55 — TWO RESERVED SLOTS, 44 × 44, centres (438, 33) and (1054, 33): held
   * open, drawn by nothing, for buttons the platform will add. `CHROME_SLOTS_CLEAR`
   * below refuses to load if one leaves the bar or touches a neighbour.
   */
  reservedSlots: [
    { x: 438 - 22, y: 33 - 22, width: 44, height: 44 },
    { x: 1054 - 22, y: 33 - 22, width: 44, height: 44 },
  ] as readonly Rect[],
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
  popularBadge: { x: 222, y: 98 },
  // STEP 55: x 222 (was 120) — 32 + 380 / 2, centred over the hero column (the
  // owner's approved layout); y unchanged. The step-03 note above gave 32 + 88.
  //
  // STEP 55: `lobby.playButton` STAYS UNPLACED. The tiles are empty placeholders
  // and PLAY would lead nowhere; it goes on a tile when that tile has a real game.

  /**
   * STEP 54 — MOST POPULAR IS LIVE TEXT on the badge (kit 3 draws no word). It
   * starts at `size` px (RFS Display, measured from kit 3's `mock-1-lobby.png`:
   * capitals about 9 px tall at @1x) and only shrinks, to the badge's width (the
   * manifest's 176) less `inset` each side — 144 today. A size and a padding, not a
   * rectangle: the badge's art is the box.
   */
  popularBadgeLabel: { size: 13, inset: 16 },

  /**
   * The featured / MOST POPULAR region — 380 × 560. EMPTY from step 04 until
   * step 39, which puts the first catalog entry's key art in it.
   *
   * 380 × 560 is every game's `lobby.hero.<id>` size in docs/ART-BRIEF.md, which
   * owns every asset's exact size. It supersedes design brief §1.2's "230px
   * wide column" — the same element, an early number the art overtook.
   */
  heroColumn: { x: CONTENT_LEFT, y: BAND_TOP, ...HERO_REGION } as Rect,

  /**
   * STEP 39 — the FEATURED card that now fills `heroColumn` (the first catalog
   * entry's key art, `lobby.hero.<id>`). Two vertical offsets, in logical
   * pixels, both UPWARD (applied as a negative `translateY`):
   *
   *   hoverLift    4 — how far the card rises while the pointer is over it.
   *   pressedLift  1 — where it sits while pressed: it SINKS BACK from 4 to 1,
   *                    not below its resting place, so a press never pushes the
   *                    art over the region's bottom edge.
   *
   * They are positions, so they live here and nowhere else; the CSS reads them
   * as custom properties the view sets from these numbers. NOTHING SCALES: the
   * card is always the art's exact 380 × 560 — only its y moves.
   */
  featuredCard: { hoverLift: 4, pressedLift: 1 },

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

// ---------------------------------------------------------------------------
// THE GAME SCREEN (step 06)
//
// STEP 06 WROTE FOUR RECTANGLES — the ones it actually draws — and said the
// rest was step 07's. This is step 07, and §3 IS NOW COMPLETE below: the middle
// region, the reserved jackpot strip, the grid area, the symbol cell and the
// column and row centres have joined them. Most of those are drawn by NOTHING,
// and are declared anyway, for the reason `assets/manifest.json` declares roles
// ahead of use (§12.5): a number that arrives with the code that needs it is a
// number nobody checked against the design first.
//
// What is still deliberately absent is §1.5's — the bet stepper, the spin
// button and the turbo toggle. Those are bottom-bar CONTROLS with behaviour,
// and they are §1.5 rather than §3; steps 15 and 18 own them.
//
// WHAT A SPRITE READS, AND WHAT A REGION READS — the distinction step 07 had to
// make explicit, because this section now holds both kinds of number.
//
// A SPRITE reads only a POSITION from here and its SIZE from the manifest,
// which is step 02's rule and is what makes "nothing stretches" structural
// rather than remembered: there is no size here for `GameScene` to scale a
// sprite to, and it does not set one.
//
// A REGION is a rectangle the layout HOLDS OPEN, and it needs a size. Step 03
// already drew this line for the lobby — "these are REGION sizes … not art
// sizes, which is why they can live here without contradicting step 02's
// positions-only decision" (HERO_REGION, TILE_REGION) — and §3's rectangles are
// the same kind of thing. So REEL_FRAME, CELL and the grid (and, until step 38, JACKPOT_STRIP_SIZE)
// area carry sizes, every one of them design brief §3's own number.
//
// THE PRICE OF THAT IS THAT THEY MUST BE CHECKED, and they are, in two places:
// GRID_CLOSES below refuses to load if the numbers stop agreeing with each
// other or with §3's two centre lists, and `core/layoutAudit.ts` re-checks them
// against the real art at boot. The alternative — reading each size out of the
// manifest instead — was tried this step and measured failing: a rectangle
// derived FROM the art can never disagree WITH the art, so the audit passed
// while `jackpot.strip` was deliberately wrong. See docs/steps/07-layout-config.md.
//
// The one number here that is ART rather than §3 is GAME_BOTTOM_BAR_HEIGHT, and
// it is written because two positions derive from it. It is guarded the way
// BAND_TOP is.
// ---------------------------------------------------------------------------

/**
 * The GAME screen's bottom bar — 78px, design brief §1.5 and §3, at (0, 722).
 *
 * NOT `LOBBY_BOTTOM_BAR_HEIGHT`, which is 86. THE TWO ARE DIFFERENT BARS and
 * this file is where that stops being confusable: the lobby's 86px band is
 * reserved space with no asset at all (nothing is drawn in it in v1), and the
 * game's 78px bar is a real element with real art (`bar.bg`). Every "78 at
 * y 722" citation in the documents is this one; every "86" is the other. They
 * sit eleven lines apart, separately named, so nobody can unify them by
 * accident. `docs/ART-BRIEF.md` still describes only one bottom bar — that
 * correction is owner debt item 5 and is not made here.
 */
const GAME_BOTTOM_BAR_HEIGHT = 78;

/**
 * The reel frame: 988 × 626 at (96, 96) — STEP 38, the real Synth Run frame.
 *
 * STEP 38: THE FRAME GREW AND THE GRID DID NOT. The owner's frame art is
 * 988 × 626 (@1x) with a 36px border and the column dividers painted in. The
 * grid area inside it is UNCHANGED at 916 × 554: 988 − 2 × 36 = 916 and
 * 626 − 2 × 36 = 554. It is centred on the stage across (1180 − 988) / 2 = 96,
 * and sits 30px below the 66px top bar, ending at 96 + 626 = 722 — exactly the
 * top of the 78px bottom bar. Through derivation alone the grid area moves from
 * (132, 144) to (132, 132): the columns stay put, every row moves up 12px.
 * `ERRATA-design-brief.md` carries the supersession of §3's frame size and
 * position. (The jackpot strip that sat above the old frame has no room above
 * this one, and its reserved region is gone — see JACKPOT below.)
 *
 * What follows is the step-07 / centring record, kept as it was written:
 *
 * The reel frame: 936 × 574 at (122, 134).
 *
 * X 94 -> 122, AND THIS IS THE ONE NUMBER IN THIS FILE THAT DOES NOT MATCH THE
 * DESIGN BRIEF. §3 says 94; the owner has ruled that 94 is wrong, and
 * `ERRATA-design-brief.md` carries the supersession — which is where §3's
 * numbers are allowed to be overruled and this file is not (see GRID_CLOSES).
 *
 * WHY. A 936-wide frame at x 94 on an 1180 stage leaves 94 on the left and 150
 * on the right, which puts the MIDDLE reel column's centre at 562 while the win
 * box that reports its wins is centred at 590. The reels sat 28px left of the
 * box reporting them. Centred, x is 122, the gaps are 122/122, and the column
 * centres become 222 / 406 / 590 / 774 / 958 — the middle column landing exactly
 * on the stage centre, exactly under the win box, and exactly on the background
 * art's radial burst, whose focus `tools/assetgen/scene.py:74` puts at
 * `1180 × 0.5 = 590`. Three things that should coincide now do.
 *
 * Step 07's doc called this "three sources agree" (§3, `mock.py`, `layout.ts`).
 * It was ONE source: `mock.py` and this file were both populated FROM the brief,
 * so they agreed with it by construction rather than by measurement. The
 * background was the only independent witness and it says 590.
 *
 * THE SIZE is a REGION size rather than an art size — exactly the distinction step 03 drew for HERO_REGION and
 * TILE_REGION: "how much space the layout holds open", written by §3, and then
 * REQUIRED to agree with the art. It is what the grid area is derived from, and
 * the agreement is checked at boot by `assertReelFrameSize`.
 *
 * The alternative — reading 936 × 574 out of the manifest wherever it is needed
 * — was tried this step and rejected on a measurement, not on taste: a
 * rectangle derived from the art can never DISAGREE with the art, so auditing
 * it against the art asks whether a number equals itself. Step 07's doc has the
 * console output of that tautology passing while the manifest was deliberately
 * wrong.
 */
const REEL_FRAME = { x: 96, y: 96, width: 988, height: 626 } as const;

// JACKPOT — REMOVED AT STEP 38 (the owner's ruling 6). Until step 37 this file
// held `JACKPOT_STRIP_SIZE` (936 × 44, design brief §3) and `MIDDLE_PADDING_V`
// (14, §3's middle-row vertical padding, which existed only to put the strip's
// top edge at 66 + 14 = 80), and `game.jackpotStrip` reserved 936 × 44 at
// (122, 80) above the frame. The step-38 frame starts at y 96 — 30px below the
// top bar — so there is no room for a 44px strip above it. The region, its two
// constants and its audit row are gone; the `jackpot.strip` placeholder asset
// stays in the pack, unused, and "the jackpot strip has no place on screen" is
// a debt (docs/decisions.md, step 38).

/**
 * The band between the reel frame's outer edge and the grid area — 36 SINCE
 * STEP 38: the real frame's border is 36px at @1x (72 at @2x), and 36 is what
 * keeps the grid area at §3's 916 × 554 inside a 988 × 626 frame. It was §3's
 * "Grid area (frame padding 10)" until then; the errata carries the change.
 *
 * (Step 07's wording, kept:) The gold band between the reel frame's outer edge
 * and the grid area — design brief §3, "Grid area (frame padding 10)".
 *
 * It is a LAYOUT number and not an art size: it is how far inside the frame the
 * first cell starts. The grid area IS derived from it here — REEL_FRAME inset by
 * 10 on all four sides — so the relation closes in this file, and GRID_CLOSES
 * checks the result against §3's own 916 × 554.
 *
 * What this file cannot check is whether REEL_FRAME still matches the art.
 * `assertReelFrameSize` in core/layoutAudit.ts does that at boot, and it is the
 * third instance of the pattern BAND_TOP established and GAME_BOTTOM_BAR_HEIGHT
 * repeated. It is the check that catches an artist redrawing `game.frame`: a
 * frame 8px taller leaves the grid area where it is, and all fifteen symbol
 * cells end up sitting wrong against the frame's border with nothing else noticing.
 */
const FRAME_PADDING = 36;

/**
 * The symbol cell and the space between cells — design brief §3,
 * "Symbol cell 178 × 180, 6px gap".
 *
 * A SIZE IN A POSITIONS-ONLY FILE, AND IT BELONGS HERE. A cell is not an asset:
 * the symbol ART is 180 × 180 (docs/ART-BRIEF.md, and the game pack's manifest
 * says so for all ten), and it is DELIBERATELY two pixels wider than the cell it
 * goes in — "drawn on a 180x180 square; renderer centres it into the 178x180
 * cell". So there is no manifest entry whose size this could be read from, and
 * asking `symbol.pic1` would give the wrong answer by two pixels. The one asset
 * that IS exactly a cell is `overlay.winFrame` (178 × 180), which is why the
 * game screen's reserved-region audit checks the cells against that one.
 */
const CELL = { width: 178, height: 180 } as const;
const CELL_GAP = 6;

/**
 * The grid area — 916 × 554 at (132, 132) SINCE STEP 38: 96 + 36 = 132 in both
 * axes, 988 − 72 = 916, 626 − 72 = 554. The SIZE is §3's and did not move; the
 * origin moved up 12px with the new frame and its 36px border.
 *
 * (Before step 38:) The grid area — 916 × 554 at (132, 144). Design brief §3
 * gives the SIZE ("Grid area (frame padding 10) 916 × 554"); its origin was
 * (104, 144) there and followed the frame to (132, 144).
 *
 * NOTHING HERE IS WRITTEN. It is the reel frame inset by the padding, in all
 * four numbers: 122 + 10 = 132, 134 + 10 = 144, 936 − 20 = 916, 574 − 20 = 554.
 * §3's 916 × 554 is UNCHANGED by the centring — the frame moved, it did not
 * resize — and GRID_CLOSES still checks the derivation against it.
 */
const GRID_AREA = {
  x: REEL_FRAME.x + FRAME_PADDING,
  y: REEL_FRAME.y + FRAME_PADDING,
  width: REEL_FRAME.width - 2 * FRAME_PADDING,
  height: REEL_FRAME.height - 2 * FRAME_PADDING,
} as const;

/**
 * THE GRID CLOSES, or this module refuses to load. BAND_CLOSES for the game.
 *
 * Design brief §3 states the cells, the gap, the grid area and the column and
 * row centres as four independent facts, plus a fifth sentence: "There is 2px
 * of slack horizontally and vertically inside the grid area; centre the grid to
 * absorb it." Four facts and a rule is four chances to disagree. This derives
 * the centres from the first three and checks them against the fourth, so the
 * brief's own numbers are verified rather than pasted:
 *
 *   5 cells + 4 gaps = 5×178 + 4×6 = 914, in a 916 grid area  -> 2px slack
 *   3 rows  + 2 gaps = 3×180 + 2×6 = 552, in a 554 grid area  -> 2px slack
 *   centred: first column centre = 132 + 1 + 89  = 222
 *            first row centre    = 132 + 1 + 90  = 223   (235 before step 38)
 *
 * If a cell size, a gap, the frame padding or the grid area ever changes so
 * that the centres move, the page fails immediately with the arithmetic in the
 * message.
 *
 * THE EXPECTED LISTS BELOW ARE THE ERRATA'S, NOT THE BRIEF'S RAW TEXT, and the
 * distinction is the whole reason this guard is worth having. §3 as written
 * gives [194, 378, 562, 746, 930]; the frame-centring maintenance pass moved the
 * frame to x 122 and this guard REFUSED TO LOAD, printing both lists, before a
 * single pixel moved. It was then told the new truth in the same pass that wrote
 * the supersession into `ERRATA-design-brief.md`. That ordering is the point: a
 * number here may only disagree with the brief when the errata says so.
 *
 * `tools/assetgen/mock.py`'s COLX was updated to match in the same pass. It is
 * NOT an independent witness and step 07's doc was wrong to call it one — it was
 * populated from the brief, as this file was. The independent witness is the
 * background art, whose burst focus is at x 590 (`scene.py:74`), and it agrees
 * with the centred frame.
 */
const GRID_CLOSES = (() => {
  // §3 states the grid area as 916 × 554 in its own right. It is DERIVED above
  // from the frame and the padding, so this is the brief checking the
  // derivation rather than the derivation being copied from the brief.
  const BRIEF_GRID_AREA = { width: 916, height: 554 };
  if (
    GRID_AREA.width !== BRIEF_GRID_AREA.width ||
    GRID_AREA.height !== BRIEF_GRID_AREA.height
  ) {
    throw new Error(
      'layout: the derived grid area no longer matches design brief §3.\n' +
        `  derived = ${String(GRID_AREA.width)}×${String(GRID_AREA.height)} ` +
        `(frame ${String(REEL_FRAME.width)}×${String(REEL_FRAME.height)} ` +
        `less ${String(FRAME_PADDING)}px of padding on each side)\n` +
        `  §3 says = ${String(BRIEF_GRID_AREA.width)}×${String(BRIEF_GRID_AREA.height)}\n` +
        'Either REEL_FRAME or FRAME_PADDING changed, or §3 needs an errata entry.',
    );
  }

  const spanWidth = 5 * CELL.width + 4 * CELL_GAP;
  const spanHeight = 3 * CELL.height + 2 * CELL_GAP;
  const slackX = GRID_AREA.width - spanWidth;
  const slackY = GRID_AREA.height - spanHeight;

  if (slackX < 0 || slackY < 0) {
    throw new Error(
      'layout: the 3×5 grid no longer fits its grid area.\n' +
        `  5 cells + 4 gaps = ${String(spanWidth)}, grid area width  = ${String(GRID_AREA.width)}\n` +
        `  3 rows  + 2 gaps = ${String(spanHeight)}, grid area height = ${String(GRID_AREA.height)}\n` +
        'A cell, the gap, or the grid area is wrong — design brief §3.',
    );
  }

  // "Centre the grid to absorb it" (§3). Half of 2 is 1; a slack that was ever
  // odd would put every centre on a half pixel, which is why this is division
  // and not a hard-coded 1.
  const originX = GRID_AREA.x + slackX / 2;
  const originY = GRID_AREA.y + slackY / 2;

  const columnCentres = Array.from(
    { length: 5 },
    (_, i) => originX + i * (CELL.width + CELL_GAP) + CELL.width / 2,
  );
  const rowCentres = Array.from(
    { length: 3 },
    (_, j) => originY + j * (CELL.height + CELL_GAP) + CELL.height / 2,
  );

  // The AUTHORITATIVE lists — §3 as amended by ERRATA-design-brief.md. Written
  // out so the derivation is checked against the document rather than trusted.
  // THE ONLY PLACE THESE LITERALS APPEAR.
  //
  // Columns: §3 said [194, 378, 562, 746, 930]; superseded when the frame was
  // centred at x 122. Rows: §3's own [235, 421, 607] until STEP 38, when the
  // new frame (988 × 626 at (96, 96), 36px border) moved the grid area up 12px;
  // the errata's step-38 entry carries [223, 409, 595]. The columns did not move
  // at step 38 — the frame grew by 26px on each side and its border by 26px.
  const BRIEF_COLUMNS = [222, 406, 590, 774, 958];
  const BRIEF_ROWS = [223, 409, 595];

  const disagree = (a: readonly number[], b: readonly number[]): boolean =>
    a.length !== b.length || a.some((v, i) => v !== b[i]);

  if (disagree(columnCentres, BRIEF_COLUMNS) || disagree(rowCentres, BRIEF_ROWS)) {
    throw new Error(
      'layout: the derived grid centres no longer match the design.\n' +
        `  columns derived    = [${columnCentres.join(', ')}]\n` +
        `  the design says    = [${BRIEF_COLUMNS.join(', ')}]\n` +
        `  rows    derived    = [${rowCentres.join(', ')}]\n` +
        `  the design says    = [${BRIEF_ROWS.join(', ')}]\n` +
        '  ("the design" = design brief §3 AS AMENDED BY ERRATA-design-brief.md. ' +
        'Both lists are\n  the errata\'s: §3 says columns [194, 378, 562, 746, 930] ' +
        '(superseded when the frame\n  was centred at x 122) and rows [235, 421, 607] ' +
        '(superseded by step 38\'s frame).)\n' +
        'One of the cell size, the gap, the frame padding or the frame origin has ' +
        'changed.\nEither the change is wrong, or the errata needs another entry — ' +
        'this file is not\nallowed to decide which.',
    );
  }

  return { spanWidth, spanHeight, slackX, slackY, columnCentres, rowCentres };
})();

export const game = {
  /**
   * The background, `game.bg` — 1180 × 800, the whole logical canvas, at the
   * origin. Design brief §3's first row. It is listed even though (0, 0) is the
   * least interesting coordinate in the file, because the alternative is a
   * `0, 0` written in the scene, and "no coordinate appears anywhere except
   * core/layout.ts" has no exception for the easy ones.
   */
  background: { x: 0, y: 0 },

  /**
   * The reel frame, `game.frame`. SINCE STEP 38: 988 × 626 at (96, 96), with a
   * 36px border before the grid area at (132, 132) — see REEL_FRAME. Before:
   * 936 × 574 at (122, 134), with 10px of gold
   * band before the grid area at (132, 144). The SIZE was design brief §3's and
   * `docs/ART-BRIEF.md`'s; the X IS THE ERRATA'S — §3 said 94. See REEL_FRAME
   * above for the alignment evidence.
   *
   * STEP 06 SAID putting the grid area and the cells here would be "reserving
   * space for something with no way to check it". Step 07 found the way to
   * check it — GRID_CLOSES above derives the centres from the cells and the
   * padding and refuses to load if they stop matching §3's own two lists — so
   * `gridArea`, `cell`, `columnCentres` and `rowCentres` are now below. STILL
   * NOTHING IS DRAWN INSIDE THE FRAME: step 13 owns the symbols.
   *
   * STEP 07 REPORTED THE ASYMMETRY AND DECLINED TO FIX IT — correctly, because
   * §3 was listed in the errata as entirely unchanged and a step is not allowed
   * to overrule the brief on its own. The owner has since ruled. The frame is
   * centred, the errata carries the supersession, and the report that raised it
   * is docs/maintenance/frame-centring-and-doc-debt.md.
   */
  reelFrame: { ...REEL_FRAME } as Rect,

  /**
   * STEP 93 (ARCHITECTURE §6.7; GDD D20, §8.4) — THE ONE REGION A GAME'S OWN CLIENT
   * CODE MAY WRITE IN: a plate above the reels. 360 × 28 in the 30-pixel strip
   * between the top bar (it ends at 66) and the reel frame (it starts at 96): one
   * pixel clear of each, centred, so it touches neither the frame's border nor a
   * symbol. The picture on it is the game's own (`game.plate`, 360 × 28, 720 × 56
   * at @2x), when its pack has one; the text is live and shrinks to fit.
   * A PROPOSAL until gate 3, when the frontend and the owner see it with art.
   */
  plate: { x: (stage.width - 360) / 2, y: 67, width: 360, height: 28 } as Rect,
  /** The plate's text: its room each side, and the size it starts at. */
  plateText: { inset: 14, size: 17 },

  /**
   * The bottom bar, `bar.bg` — design brief §3, "1180 × 78 (0, 722)".
   *
   * Its Y is DERIVED, never typed — 800 − 78 = 722, which is the number §3
   * gives. Typing 722 would let the bar's height and its position disagree;
   * deriving it means changing the height moves the bar, which is what "the bar
   * sits on the bottom edge" means.
   *
   * IT BECAME A FULL RECT AT STEP 07, like `lobby.bottomBar` already was, and
   * neither of its two new numbers is new: the width is `stage.width` and the
   * height is `GAME_BOTTOM_BAR_HEIGHT`, which this file already held and already
   * guards. `GameScene` still reads only its x and y — a Rect is a Point with
   * two more fields — and the game screen's reserved-region audit reads all
   * four.
   */
  bottomBar: {
    x: 0,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT,
    width: stage.width,
    height: GAME_BOTTOM_BAR_HEIGHT,
  } as Rect,

  /**
   * The win box, `bar.winBox` — design brief §1.5 item 3, "320 × 50, **centred
   * in the bar**".
   *
   *   x = 1180 / 2      = 590
   *   y = 800 − 78 / 2  = 761
   *
   * THE BOX'S OWN 320 × 50 DOES NOT APPEAR, and its absence is the file's rule
   * working rather than an omission. This position, like every position in this
   * file, is THE ASSET'S OWN ANCHOR POINT (see the header) — and `bar.winBox`
   * is anchored [0.5, 0.5] in the manifest, so its anchor point is its centre,
   * and the centre of a box centred in the bar is just the centre of the bar.
   * The size cancels. Writing the top-left instead would have required holding
   * a copy of an art size here to subtract half of, which is the thing step 02
   * decided this file must never do.
   *
   * It was written as a top-left first, and the page said so: the box rendered
   * 160 left and 25 up — exactly half its own width and height — because the
   * sprite anchored its centre at a point meant for its corner. Cross-checked
   * against `tools/assetgen/mock.py`, the structural authority the lobby's
   * 86-vs-78 question was settled with: `game_screen()` blits `bar.winBox`
   * CENTRED at (590, 761). Identical.
   */
  winBox: {
    x: stage.width / 2,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2,
  },

  /**
   * How far the win box's text keeps from each end of the box, so `fitText`
   * shrinks it before it reaches the art's rounded ends. Step 21.
   *
   * 20, BORROWED ON THE OWNER'S RULING: no document gives the win box a text
   * inset, and the only padding design brief §1.5 gives any text box in the
   * bottom bar is the bet value's — "padding 0 20". The text may therefore use
   * `bar.winBox`'s width minus 20 at each end: 320 − 40 = 280 today.
   *
   * A PADDING, NOT A SIZE, which is why it can live here: the box's own 320
   * still comes from the manifest, and the scene subtracts this from it. If
   * the art changes width, the text room follows it without an edit here.
   */
  winBoxTextInset: 20,

  /**
   * The spin button, `bar.spin.idle` — design brief §1.5 item 5.
   *
   * ARRIVED AT STEP 15, which is the step that first puts a pressable thing on
   * this screen. The file's header says §1.5's controls arrive "when the step
   * that builds them arrives"; this is one of them arriving, and the other four
   * (the info button, the bet stepper's three pieces, the turbo toggle) still
   * have not.
   *
   * Y IS DERIVED AND IS THE WIN BOX'S OWN: both sit on the bar's centre line,
   * so writing it twice would be two numbers that can drift. X IS A DESIGN
   * NUMBER and its provenance is `tools/assetgen/mock.py`, which blits
   * `bar.spin.idle` centred at (1030, 761) — the same structural authority the
   * win box's centring and the lobby's 86-vs-78 question were settled with.
   * Design brief §1.5 gives the button's SHAPE (a pill, height 56) and not its
   * x, so the mockup is the only place the horizontal position exists.
   *
   * LIKE EVERY POSITION IN THIS FILE THIS IS THE ASSET'S OWN ANCHOR POINT, and
   * `bar.spin.idle` is anchored [0.5, 0.5] in the manifest — so this is the
   * button's CENTRE and its 180 × 64 does not appear here. A reader who wants
   * to check it can: 1030 + 90 = 1120, which leaves 60px to the stage's right
   * edge. Writing a top-left instead would have required holding a copy of an
   * art size here to subtract half of, which is the thing step 02 decided this
   * file must never do — and the mistake step 07 actually made with the win box
   * before catching it on screen.
   *
   * IT IS DELIBERATELY NOT IN `gameRegions.ts`, so the game screen still
   * declares TWENTY regions rather than twenty-one (it was twenty-one, and this
   * line said twenty-two, until step 38 removed the jackpot strip's region). That list is the
   * RESERVED-space audit — rectangles held open so that filling them later
   * moves nothing — and this one is now filled rather than reserved. A region
   * for it would also be built by `rectFromArt`, which that file calls "the
   * tautology machine": a rectangle made out of the art's size can never
   * disagree with the art's size, so it would add a row to the table and no
   * check at all.
   */
  spinButton: {
    x: 1030,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2,
  },

  /**
   * The turbo toggle, `bar.turbo.off` / `bar.turbo.on` — design brief §1.5
   * item 4. Arrived at step 18.
   *
   * **IT IS ITS OWN BUTTON AND NOT A MODE OF THE SPIN BUTTON**, and the brief
   * says so in those words: *"64 × 50. Its own separate toggle button, not a
   * mode of the spin button."* `ARCHITECTURE.md` does not contradict this — it
   * is simply silent on the control, discussing turbo only as a time scale
   * (§10.5, §11.1, §11.3) and never as an affordance. Silence is not conflict,
   * so the brief governs and no errata entry is needed.
   *
   * X IS A DESIGN NUMBER with exactly the provenance `spinButton`'s 1030 has —
   * `tools/assetgen/mock.py`'s `game_screen()`:
   *
   *     blit(c,S['bar.turbo.off'],860,cy); blit(c,S['bar.spin.idle'],1030,cy)
   *
   * One line, both buttons, the same `cy`. The mockup is the only place either
   * horizontal position exists, because §1.5 gives the controls' ORDER and
   * SIZES and not their x.
   *
   * Y IS DERIVED AND IS THE SPIN BUTTON'S OWN EXPRESSION, character for
   * character — `cy` in the mockup is 761 for both, and
   * `800 − 78 / 2 = 761`. Writing 761 here, or writing `game.spinButton.y`
   * here, would each be a second place the bar's centre line is stated. The
   * arithmetic is repeated rather than referenced so that the two positions are
   * visibly derived from the same two constants rather than one being defined
   * in terms of the other.
   *
   * LIKE EVERY POSITION IN THIS FILE THIS IS THE ASSET'S OWN ANCHOR POINT.
   * `bar.turbo.off` is anchored [0.5, 0.5] in the manifest, so this is the
   * button's CENTRE and its 64 × 50 does not appear here.
   *
   * IT IS DELIBERATELY NOT IN `gameRegions.ts`, for `spinButton`'s reason
   * exactly: that list is the RESERVED-space audit, and this space is now
   * FILLED rather than reserved. The game screen declares TWENTY (twenty-one before step 38)
   * regions.
   */
  /**
   * STEP 54 — THE SPIN BUTTON's LABEL SIZE. Kit 3's spin art draws no word, so
   * SPIN / STOP / AUTO are live text (`bitmapfont.bold`) centred on `spinButton`.
   * 26 is the size it STARTS at, measured from kit 3's `mock-2-game-idle.png`
   * (SPIN's capitals are about 18 px tall at @1x, Poppins Bold's cap height is
   * 0.7 em). It only ever shrinks: to the button's width (the manifest's 180)
   * less `modal.buttonInset` each side — 148 today.
   */
  spinLabelSize: 26,

  turboToggle: {
    x: 860,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2,
  },

  /**
   * THE BET STEPPER — design brief §1.5 item 2, `[− 44×46] [ value, padding 0
   * 20 ] [+ 44×46]`, "value shown with a `TOTAL BET` caption". Arrived at step
   * 22. Three sprites and two lines of live text.
   *
   * X IS A DESIGN NUMBER, AND ITS PROVENANCE IS `tools/assetgen/mock.py`'s
   * `game_screen()`, exactly as `spinButton`'s 1030 and `turboToggle`'s 860:
   *
   *     blit(c,S['bar.betMinus'],94,cy); blit(c,S['bar.betValue'],186,cy); blit(c,S['bar.betPlus'],278,cy)
   *     d.text((186,cy-6),"20,000",font=f(FONT_UI,17),…)
   *     d.text((186,cy+13),"TOTAL BET",font=f(FONT_UIM,9),…)
   *
   * §1.5 gives the stepper's ORDER, its height and its padding, not its x, so
   * the mockup is the only place a horizontal position exists. The three
   * centres tile with no gap at all: 94 + 22 = 116 = 186 − 70, and 186 + 70 =
   * 256 = 278 − 22 — the pieces butt edge to edge, which is §1.5's bracket
   * notation drawn literally.
   *
   * Y IS DERIVED — the bar's centre line, the same expression as `spinButton`
   * and `turboToggle`, repeated rather than referenced for their reason.
   *
   * LIKE EVERY POSITION IN THIS FILE, THESE ARE THE ASSETS' OWN ANCHOR POINTS.
   * All three are anchored [0.5, 0.5] in the manifest, so these are centres and
   * neither 44 × 46 nor 140 × 46 appears here.
   *
   * THEY ARE DELIBERATELY NOT IN `gameRegions.ts`, for `spinButton`'s reason:
   * that list is the RESERVED-space audit, and this space is now FILLED. The
   * game screen declares TWENTY regions (twenty-one before step 38).
   */
  betMinus: {
    x: 94,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2,
  },
  betValue: {
    x: 186,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2,
  },
  betPlus: {
    x: 278,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2,
  },

  /**
   * The two lines of text on `bar.betValue`, at mock.py's `cy − 6` and `cy + 13`
   * (the value, 17 px, and `TOTAL BET`, 9 px — the sizes live in `GameScene`,
   * beside `IDLE_MESSAGE_SIZE`, because this file holds positions).
   *
   * **`TOTAL BET` IS LIVE TEXT BECAUSE IT IS NOT IN THE ART.** Step 22's report
   * cropped `bar.betValue` out of the @2x shell atlas: it is an empty inset box,
   * one colour per row across its middle, no glyphs — `ui.py:138`'s
   * `inset_box`. mock.py draws the caption with `d.text` for the same reason.
   * Contrast `bar.spin.*`, whose manifest note is "label baked in".
   *
   * Offsets from the centre line, written once each; the centre line itself is
   * the same derived expression again.
   */
  /**
   * STEP 55 — THE INFO BUTTON, `bar.info`, centre (40, 761): the wireframe puts it at
   * the bar's left end, 18 … 62 (18 px from the stage edge, as `topbar.home`), before
   * the bet stepper (72 …). Inert this step (it logs a click); step 58 gives it the
   * paytable. The bar's centre line, as every control here.
   */
  infoButton: {
    x: 40,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2,
  },

  /**
   * STEP 55 — TWO RESERVED SLOTS in the bar, 64 × 50 (the turbo toggle's size),
   * centres (365, 761) and (789, 761): held open, drawn by nothing. Checked by
   * `CHROME_SLOTS_CLEAR` below, and outlined by `?debug=layout` (gameRegions.ts).
   */
  reservedSlots: [
    { x: 365 - 32, y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2 - 25, width: 64, height: 50 },
    { x: 789 - 32, y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2 - 25, width: 64, height: 50 },
  ] as readonly Rect[],

  betValueText: {
    x: 186,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2 - 6,
  },
  betCaption: {
    x: 186,
    y: stage.height - GAME_BOTTOM_BAR_HEIGHT / 2 + 13,
  },

  /**
   * How far the bet value keeps from each end of its box — design brief §1.5
   * item 2's own "padding 0 20", and the number step 21 BORROWED for
   * `winBoxTextInset`. Here it is not borrowed: this is the box the brief wrote
   * it for. Room = `bar.betValue`'s manifest width − 2 × 20 = 100 today.
   *
   * A PADDING, NOT A SIZE, like `winBoxTextInset`: the 140 stays in the manifest.
   */
  betValueTextInset: 20,

  // -------------------------------------------------------------------------
  // EVERYTHING BELOW ARRIVED AT STEP 07, AND NOTHING DRAWS ANY OF IT.
  //
  // They are declared ahead of use, the way assets/manifest.json declares roles
  // ahead of use (§12.5). The reason is the same: a coordinate that arrives
  // with the code that needs it is a coordinate nobody checked against the
  // design first — and by then the code is the thing being reviewed, so the
  // number gets waved through. GRID_CLOSES above checks every one of these
  // against design brief §3 at module load, today, with nothing on screen.
  //
  // They are VISIBLE without being drawn: `?debug=layout` on a game route
  // outlines each of them, exactly as it outlines the lobby's seven regions.
  // -------------------------------------------------------------------------

  /**
   * The game screen's middle region — design brief §3, "1180 × 656 (0, 66)".
   *
   * NOT `lobby.middle`, WHICH IS 1180 × 648, and the eight pixels are the whole
   * reason both exist. Each is the stage minus the top bar minus ITS OWN bottom
   * bar, and the two bottom bars are different elements: the lobby reserves an
   * 86px band with no art at all, the game screen has a 78px bar with real art.
   * Both heights are derived here, never typed, so neither can drift from the
   * bar it belongs to. (§3's table gives the 656 because §3 describes the GAME
   * screen; the lobby's 648 comes from §1.2 and §1.6. `docs/ART-BRIEF.md` still
   * describes a single bottom bar — owner debt item 5, not corrected here.)
   */
  middle: {
    x: 0,
    y: topBar.height,
    width: stage.width,
    height: stage.height - topBar.height - GAME_BOTTOM_BAR_HEIGHT,
  } as Rect,

  // `jackpotStrip` (936 × 44 at (122, 80), reserved and drawn by nothing) was
  // here until step 38. Removed — no room above the new frame. See JACKPOT
  // near the top of this section.

  /**
   * The grid area — 916 × 554 at (132, 132) since step 38 (it was (132, 144)),
   * design brief §3's size, the reel frame inset by its 36px border. The
   * 3 × 5 grid lives inside this and nothing else does, but for the optional cover BEHIND
   * it, `game.reelCover`, which is exactly this size (step 107, `game/backdrop.ts`).
   */
  gridArea: { ...GRID_AREA } as Rect,

  /** The symbol cell, 178 × 180, and the 6px gap between cells. §3. */
  cell: { ...CELL, gap: CELL_GAP },

  /**
   * The five column centres and the three row centres — design brief §3's two
   * bullet lists, DERIVED and then checked against them (see GRID_CLOSES).
   *
   * CENTRES AND NOT CORNERS, because every symbol asset is anchored [0.5, 0.5]
   * in the manifest, so a centre is the point a sprite is positioned at — the
   * same convention as every other position in this file. Step 13's reel
   * renderer reads exactly these two arrays and computes no coordinate of its
   * own; `%` wrapping and strip lengths never reach it (§4.4).
   */
  columnCentres: GRID_CLOSES.columnCentres as readonly number[],
  rowCentres: GRID_CLOSES.rowCentres as readonly number[],

  /**
   * The inset from the reel frame's outer edge to the grid area. Exported so
   * the boot-time check can re-do "grid area = frame inset by 10" against the
   * real manifest — nothing positions anything with it.
   */
  framePadding: FRAME_PADDING,

  /** What GRID_CLOSES proved, so the debug overlay can print it. */
  gridCloses: GRID_CLOSES,

  /**
   * The one written art size above, exported ONLY so the boot-time check can
   * re-do the arithmetic against the manifest. Nothing draws from it — a
   * sprite's size comes from the manifest, always.
   */
  guarded: { bottomBarHeight: GAME_BOTTOM_BAR_HEIGHT },
} as const;

// ---------------------------------------------------------------------------
// STEP 55 — THE CHROME's RESERVED SLOTS ARE CLEAR, or this module refuses to load.
//
// Each bar's slots must sit inside the bar and touch NOTHING: no neighbour, no other
// slot. The neighbours are the bars' elements at their layout positions with their
// ART sizes — declared here (`CHROME_ART`), because this file must stay synchronous,
// and held to the manifest at boot by `assertChromeArt` (core/layoutAudit.ts), the
// BAND_TOP remedy. Text boxes are rectangles too (the balance's room, the level
// caption's line). A slot moved onto a neighbour fails the page at load with both
// rectangles in the message.
// ---------------------------------------------------------------------------

/** The bars' elements' ART sizes and anchors, declared for the check below; `assertChromeArt` holds them to the manifest. */
export const CHROME_ART: Readonly<Record<string, { readonly width: number; readonly height: number; readonly anchor: readonly [number, number] }>> = {
  'topbar.home': { width: 44, height: 44, anchor: [0.5, 0.5] },
  'topbar.profile.ring': { width: 68, height: 68, anchor: [0.5, 0.5] },
  'topbar.balancePill': { width: BALANCE_PILL.width, height: BALANCE_PILL.height, anchor: [0.5, 0.5] },
  'topbar.coin': { width: COIN.size, height: COIN.size, anchor: [0.5, 0.5] },
  'topbar.store': { width: 200, height: 52, anchor: [0.5, 0.5] },
  'topbar.levelBadge': { width: 44, height: 44, anchor: [0.5, 0.5] },
  'topbar.levelTrack': { width: 200, height: 14, anchor: [0, 0.5] },
  'topbar.menu': { width: 44, height: 44, anchor: [0.5, 0.5] },
  'bar.info': { width: 44, height: 46, anchor: [0.5, 0.5] },
  'bar.betMinus': { width: 44, height: 46, anchor: [0.5, 0.5] },
  'bar.betValue': { width: 140, height: 46, anchor: [0.5, 0.5] },
  'bar.betPlus': { width: 44, height: 46, anchor: [0.5, 0.5] },
  'bar.winBox': { width: 320, height: 50, anchor: [0.5, 0.5] },
  'bar.turbo.off': { width: 64, height: 50, anchor: [0.5, 0.5] },
  'bar.spin.idle': { width: 180, height: 56, anchor: [0.5, 0.5] },
};

/** An element's rectangle: its art (declared above) placed at its anchor point. */
function artRect(id: string, at: Point): Rect {
  const a = CHROME_ART[id];
  return { x: at.x - a.anchor[0] * a.width, y: at.y - a.anchor[1] * a.height, width: a.width, height: a.height };
}

/** Each bar's slots and the neighbours they must not touch, in STAGE coordinates. */
export function chromeSlotGroups(): readonly { readonly name: string; readonly bar: Rect; readonly slots: readonly Rect[]; readonly neighbours: readonly (readonly [string, Rect])[] }[] {
  const t = topBar;
  return [
    {
      name: 'top bar',
      bar: { x: 0, y: 0, width: t.width, height: t.height },
      slots: t.reservedSlots,
      neighbours: [
        ['home', artRect('topbar.home', t.home)],
        ['profile ring', artRect('topbar.profile.ring', t.profileRing)],
        ['balance pill', artRect('topbar.balancePill', t.balancePill)],
        ['store', artRect('topbar.store', t.store)],
        ['level badge', artRect('topbar.levelBadge', t.levelBadge)],
        ['level track', artRect('topbar.levelTrack', t.levelTrack)],
        // The caption's line: left-aligned from its x, as wide as its room, 14 tall about its y.
        ['level caption', { x: t.levelCaption.x, y: t.levelCaption.y - 7, width: t.levelCaption.maxWidth, height: 14 }],
        ['menu', artRect('topbar.menu', t.menu)],
      ],
    },
    {
      name: 'game bottom bar',
      bar: game.bottomBar,
      slots: game.reservedSlots,
      neighbours: [
        ['info', artRect('bar.info', game.infoButton)],
        ['bet minus', artRect('bar.betMinus', game.betMinus)],
        ['bet value', artRect('bar.betValue', game.betValue)],
        ['bet plus', artRect('bar.betPlus', game.betPlus)],
        ['win box', artRect('bar.winBox', game.winBox)],
        ['turbo', artRect('bar.turbo.off', game.turboToggle)],
        ['spin', artRect('bar.spin.idle', game.spinButton)],
      ],
    },
  ];
}

/** STEP 55: what the check proved — each slot's gaps to its nearest neighbours, for the debug view and the step doc. */
export const CHROME_SLOTS_CLEAR = (() => {
  const overlap = (a: Rect, b: Rect): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  const inside = (r: Rect, box: Rect): boolean =>
    r.x >= box.x && r.y >= box.y && r.x + r.width <= box.x + box.width && r.y + r.height <= box.y + box.height;
  const gaps: string[] = [];
  for (const group of chromeSlotGroups()) {
    group.slots.forEach((slot, i) => {
      const name = `${group.name} reserved slot ${String(i + 1)}`;
      if (!inside(slot, group.bar)) throw new Error(`layout: the ${name} ${JSON.stringify(slot)} leaves the bar ${JSON.stringify(group.bar)}.`);
      const others: (readonly [string, Rect])[] = [...group.neighbours, ...group.slots.filter((_, j) => j !== i).map((r, j) => [`reserved slot ${String(j + 1)}`, r] as const)];
      for (const [other, rect] of others) {
        if (overlap(slot, rect)) {
          throw new Error(`layout: the ${name} ${JSON.stringify(slot)} overlaps the ${other} ${JSON.stringify(rect)} — reserved space that collides is not reserved.`);
        }
      }
      const left = Math.max(...others.filter(([, r]) => r.x + r.width <= slot.x).map(([, r]) => r.x + r.width));
      const right = Math.min(...others.filter(([, r]) => r.x >= slot.x + slot.width).map(([, r]) => r.x));
      gaps.push(`${name}: x ${String(slot.x)}…${String(slot.x + slot.width)}, ${String(slot.x - left)} px clear on the left, ${String(right - slot.x - slot.width)} on the right`);
    });
  }
  return gaps;
})();

// STEP 52: `connectionOverlay` and `outOfCoinsPopup` (their win-box positions since
// steps 26 and 29) were removed here: both overlays are built on the kit now and
// take every position from `modal` below.

/**
 * THE PROFILE PANEL — step 31's pop-up, REDESIGNED AT STEP 47 to the owner's
 * mocks. Platform UI, not slot UI: it opens from the top bar's avatar ring over
 * the lobby and over any game screen. A DOM layer over the stage.
 *
 * THE BODY STAYS 800 × 600 AT (190, 100), centred: (1180 − 800) / 2, (800 − 600) / 2.
 * Every other rectangle below is RELATIVE — to the body, or to the card, field
 * or button it sits in (each says which) — so moving the panel is one line.
 * Every rectangle is DECLARED with its size, not taken from the art, so the
 * audit (`ui/profileRegions.ts`, `?debug=layout`) has a size to hold the art to.
 *
 *   header       800 × 72 at (0, 0)          `profile.header`; PROFILE, left-aligned, live
 *   close        48 × 48 at (744, 12)        `ui.button.close` — 12 px in from the top and right
 *   left card    400 × 404 at (40, 96)       `profile.card.left`
 *     ring        168 × 168 at (116, 16)     centred: (400 − 168) / 2 = 116
 *     avatar      136 × 136 at (132, 32)     centred in the ring: 116 + (168 − 136) / 2
 *     fields      360 × 56 at x 20, y 200 / 264 / 328 — USERNAME · USER ID · LEVEL
 *     message     360 × 20 at (20, 384)      the band under the last field (below)
 *   right card   304 × 404 at (456, 96)      `profile.card.right`; STEP 53: its TABS — the avatar
 *                                            chooser, shown, and four reserved for later (below)
 *   DELETE ACCOUNT 320 × 64 at (240, 520)    `ui.button.wide.danger`, centred: (800 − 320) / 2
 *
 * WHERE THE NAME'S MESSAGE GOES (NAME SAVED / NOT SAVED …), the brief left to
 * this step. The left card's fixed geometry leaves ONE free band: the 20 px
 * between the last field's bottom (328 + 56 = 384) and the card's (404). It is
 * inside the card the name belongs to, it is as wide as the fields, and it moves
 * nothing. 20 px holds one line at 14 px, which `fitText` shrinks further if it
 * must. The USERNAME field's `error` state marks WHICH field the message is about.
 */
const PROFILE_BODY: Rect = { x: (stage.width - 800) / 2, y: (stage.height - 600) / 2, width: 800, height: 600 };

/** The left card's three fields, top to bottom (card-relative). */
const PROFILE_FIELD = (i: number): Rect => ({ x: 20, y: 200 + i * 64, width: 360, height: 56 });

/**
 * STEP 53: the right card's TAB AREA (card-relative) — the card less a 16 px
 * inset, where every tab draws. One tab shows at a time, so tabs share it; each
 * tab's own regions are TAB-relative and must close inside it.
 */
const PROFILE_TAB: Rect = { x: 16, y: 16, width: 272, height: 372 };

/**
 * STEP 53: one avatar CHOICE (tab-relative), 80 × 80 (`ui.avatar.choice`). The
 * mock's rows of 3, 3, 2, each row centred in the 272 px tab: three 80 px rings
 * 10 px apart are 260 wide → x 6, 96, 186; two are 170 → x 51, 141. Rows 95 apart
 * from y 48, as the mock measures (@2x centres y 400, 590, 780 → card 104, 199, 294).
 */
const AVATAR_CHOICE = (x: number, y: number): Rect => ({ x, y, width: 80, height: 80 });

export const profilePanel = {
  /** The panel's body, on the STAGE. The only stage coordinate in the panel. */
  body: PROFILE_BODY,
  /** Body-relative. */
  header: { x: 0, y: 0, width: 800, height: 72 },
  /** Body-relative: PROFILE, left-aligned in the header, stopping 32 px before the close button. */
  title: { x: 32, y: 0, width: 680, height: 72 },
  /** Body-relative. */
  close: { x: 744, y: 12, width: 48, height: 48 },
  /** Body-relative. */
  leftCard: { x: 40, y: 96, width: 400, height: 404 },
  /** Left-card-relative. Its centre is transparent; the avatar shows through. */
  ring: { x: 116, y: 16, width: 168, height: 168 },
  /** Left-card-relative, centred in the ring. The slot a chooser would fill (debt 95). */
  avatar: { x: 132, y: 32, width: 136, height: 136 },
  /** Left-card-relative. USERNAME (editable) · USER ID (the player number) · LEVEL. */
  fields: { username: PROFILE_FIELD(0), userId: PROFILE_FIELD(1), level: PROFILE_FIELD(2) },
  /**
   * FIELD-relative. STEP 48 (the owner's ruling, as the mocks show): the label is
   * a small line at the TOP-LEFT, the value (or the name's input) under it, both
   * left-aligned, inside the art's visible box — the field art is 360 × 56 with
   * 10 px of glow each side, so its solid outline is x 10..350, y 10..46
   * (measured on the final art). Step 47 had them side by side.
   */
  fieldLabel: { x: 22, y: 15, width: 316, height: 10 },
  fieldValue: { x: 22, y: 26, width: 316, height: 18 },
  /**
   * BODY-relative since step 48 (left-card-relative at step 47): what happened to
   * the last name edit, one line, under the left card. Step 47 put it in the
   * card's bottom band (card y 384..404); the final card art's visible border
   * runs through that band (its solid outline ends at card y 394), so the line
   * now sits in the body's gap between the card (art ends at body y 500) and
   * DELETE ACCOUNT (from 520), as wide as the card.
   */
  message: { x: 40, y: 500, width: 400, height: 20 },
  /** Body-relative. */
  rightCard: { x: 456, y: 96, width: 304, height: 404 },
  /** Body-relative. */
  deleteButton: { x: 240, y: 520, width: 320, height: 64 },
  /** BUTTON-relative: the trash icon left of the label, vertically centred: (64 − 28) / 2 = 18. */
  deleteIcon: { x: 36, y: 18, width: 28, height: 28 },
  /** BUTTON-relative: the label's room, right of the icon. */
  deleteLabel: { x: 76, y: 0, width: 220, height: 64 },
  /** The type sizes the panel's lines START at; `fitText` only ever shrinks them (§1.5). */
  type: { title: 30, label: 9, value: 15, message: 14, button: 20 },
  /**
   * STEP 53 — THE RIGHT CARD's TABS (right-card-relative `tabArea`; every other
   * rectangle here TAB-relative). Step 31's five reserved regions were rows of
   * one card; the chooser needs the whole card, so each became a TAB with the
   * whole area: `avatar` is built and shown; the other four are RESERVED for
   * later — built, empty, hidden — each with one `content` region. No tab strip
   * is drawn: one tab exists to show, and a strip is art nobody has drawn yet.
   */
  tabArea: PROFILE_TAB,
  tabs: {
    /** THE AVATAR CHOOSER: CHOOSE AVATAR (live, RFS Display) and eight choices, rows of 3, 3, 2. */
    avatar: {
      title: { x: 0, y: 4, width: 272, height: 36 },
      choices: [
        AVATAR_CHOICE(6, 48), AVATAR_CHOICE(96, 48), AVATAR_CHOICE(186, 48),
        AVATAR_CHOICE(6, 143), AVATAR_CHOICE(96, 143), AVATAR_CHOICE(186, 143),
        AVATAR_CHOICE(51, 238), AVATAR_CHOICE(141, 238),
      ],
    },
    /** RESERVED · lifetime numbers: spins, biggest win, time played. */
    stats: { content: { x: 0, y: 0, width: 272, height: 372 } },
    /** RESERVED · badges and milestones. */
    achievements: { content: { x: 0, y: 0, width: 272, height: 372 } },
    /** RESERVED · the player's own settings: sound, turbo by default, notifications. */
    settings: { content: { x: 0, y: 0, width: 272, height: 372 } },
    /** RESERVED · recent rounds — the player's own ledger, readable. */
    history: { content: { x: 0, y: 0, width: 272, height: 372 } },
  },
  /** CHOICE-relative: the 64 × 64 thumbnail centred in the 80 × 80 ring: (80 − 64) / 2 = 8. Drawn UNDER the ring (its hole is clear). */
  choiceThumb: { x: 8, y: 8, width: 64, height: 64 },
  /** The chooser's title size (RFS Display); `fitText` only shrinks it. */
  chooserType: { title: 22 },
} as const;

/** STEP 53: the reserved tabs' names, in order — `ProfilePanel.ts` builds one hidden element each. */
export const RESERVED_TABS = ['stats', 'achievements', 'settings', 'history'] as const;

/**
 * THE POPUP — step 47's DELETE ACCOUNT confirmation and its "deleted" screen,
 * and the shape every LATER popup is meant to reuse (connection lost, out of
 * coins, level up: debts 67, 84, 92). `modal.plate`, 560 × 400, centred on the
 * STAGE: ((1180 − 560) / 2, (800 − 400) / 2) = (310, 200). Everything else is
 * PLATE-relative.
 *
 *   title     the band: the plate's top 72 px; live text, centred, 32 px in each side
 *   icon      96 × 88 at (232, 92)           centred: (560 − 96) / 2 = 232
 *   message   480 × 64 at (40, 196)          one line, shrinks to fit
 *   pair      NO 200 × 64 at (60, 300) · YES at (300, 300) — 40 px apart, centred
 *   single    one 320 × 64 button at (120, 300), centred
 */
export const modal = {
  /** On the stage. */
  plate: { x: (stage.width - 560) / 2, y: (stage.height - 400) / 2, width: 560, height: 400 },
  /**
   * Plate-relative. STEP 48: y 10..72, the title band's VISIBLE part — the final
   * plate's solid outline starts 10 px in (its glow margin), and the band's divider
   * is at 72 — so the title is centred in what the player sees, as the mock is.
   */
  title: { x: 32, y: 10, width: 496, height: 62 },
  icon: { x: 232, y: 92, width: 96, height: 88 },
  message: { x: 40, y: 196, width: 480, height: 64 },
  left: { x: 60, y: 300, width: 200, height: 64 },
  right: { x: 300, y: 300, width: 200, height: 64 },
  single: { x: 120, y: 300, width: 320, height: 64 },
  /** STEP 52: one SMALL button, centred: (560 − 200) / 2 = 180 (out of coins' and level up's OK). */
  singleSmall: { x: 180, y: 300, width: 200, height: 64 },
  /**
   * STEP 52: TWO lines in the message's place, for a popup that says two things
   * (the connection overlay's state and its instruction; the balance and the bet).
   */
  lines: [
    { x: 40, y: 196, width: 480, height: 32 },
    { x: 40, y: 228, width: 480, height: 32 },
  ],
  /**
   * STEP 52 — LEVEL UP (the kit's mock): the icon where every popup has it, the
   * new level LARGE under it, then the line and, when a bet opens, a second line.
   */
  levelUp: {
    big: { x: 40, y: 180, width: 480, height: 54 },
    line1: { x: 40, y: 236, width: 480, height: 30 },
    line2: { x: 40, y: 266, width: 480, height: 28 },
  },
  /**
   * STEP 52: `ui.levelup.burst` (880 x 630), on the STAGE, centred on the plate's
   * centre (590, 400): above the dark cover, behind the plate, its rays around it.
   */
  burst: { x: (stage.width - 880) / 2, y: (stage.height - 630) / 2, width: 880, height: 630 },
  /** A button's label room: the button less this inset each side. */
  buttonInset: 16,
  type: { title: 28, message: 22, button: 22, line: 19, big: 50 },
} as const;

/**
 * STEP 57 — THE SETTINGS POPUP (☰), from the owner's approved wireframe. It sits on
 * `modal.plate` at the modal's usual place; everything here is PLATE-relative.
 *
 *   title    SETTINGS, centred in the band's visible part like every popup's, but
 *            narrowed to 60 … 500 so it ends where the close button starts (the
 *            usual 32 … 528 would run under the X): (560 − 440) / 2 = 60
 *   close    `ui.button.close` 48 × 48 at (500, 12)
 *   rows     480 × 56 at (40, 96), (40, 164), (40, 232) — row 1 is SOUND (`ui.row`),
 *            rows 2 and 3 are RESERVED: held, audited, drawn by nothing
 *   toggle   `ui.toggle.off` / `.on` 96 × 44 at (412, 102): inside row 1, 6 px from its
 *            top and 12 px from its right end (40 + 480 − 412 − 96 = 12)
 *   label    SOUND, ROW-relative: 20 px in, up to 20 px before the toggle
 *            (412 − 40 − 20 = 352), the row's full height; it only shrinks
 */
const SETTINGS_ROW = (y: number): Rect => ({ x: 40, y, width: 480, height: 56 });

export const settingsPopup = {
  title: { x: 60, y: 10, width: 440, height: 62 },
  close: { x: 500, y: 12, width: 48, height: 48 },
  rows: [SETTINGS_ROW(96), SETTINGS_ROW(164), SETTINGS_ROW(232)] as readonly Rect[],
  /** Plate-relative, as the wireframe gives it. */
  toggle: { x: 412, y: 102, width: 96, height: 44 },
  /** ROW-relative. */
  label: { x: 20, y: 0, width: 332, height: 56 },
  /** The type sizes the lines START at; they only shrink. The title is `modal.type.title`. */
  type: { label: 20 },
} as const;

/**
 * STEP 58 — THE PAYTABLE's FRAME (the `i` button), from the owner's approved
 * wireframe. PLATFORM UI: it names no game; the game's content is a later step.
 * `ui.panel` (800 × 600) at (190, 100) on the stage — the profile panel's body,
 * centred: (1180 − 800) / 2, (800 − 600) / 2. Everything else BODY-relative:
 *
 *   title    PAYTABLE, live, LEFT-aligned in 32 … 712 × 10 … 72 (the band's visible
 *            part, as the profile's title; 32 px before the close)
 *   close    `ui.button.close` 48 × 48 at (744, 8). STEP 66, THE OWNER's CORRECTION
 *            (2026-12-04): its gap to the plate's VISIBLE edge is the same above and to
 *            the right. Measured from the art: the plate's edge is 10 px in on every
 *            side (790 on the right); the X's disc is 10 … 38 × 10 … 37.5 inside its
 *            48 × 48. Right gap 790 − (744 + 38) = 8; top gap (8 + 10) − 10 = 8. It was
 *            at y 12: a top gap of 12 against a right gap of 8
 *   tabs     `ui.tab` 160 × 44 at y 88: PAYS x 40, LINES 216, RULES 392 (16 px apart)
 *   reserved a fourth tab region, 192 × 44 at (568, 88): held, not drawn (40 + 720 = 760)
 *   inset    `ui.panel.inset` 720 × 372 at (40, 148) — EMPTY until its content step
 *   pager    `ui.button.arrow.left` at (40, 536), `.right` at (712, 536), 48 × 48;
 *            the caption between them, 240 × 48 at (280, 536): "PAGE 1 / 1"
 */
const PAYTABLE_TAB = (x: number): Rect => ({ x, y: 88, width: 160, height: 44 });

export const paytable = {
  /** On the stage. */
  body: { x: (stage.width - 800) / 2, y: (stage.height - 600) / 2, width: 800, height: 600 } as Rect,
  title: { x: 32, y: 10, width: 680, height: 62 },
  close: { x: 744, y: 8, width: 48, height: 48 },
  tabs: { pays: PAYTABLE_TAB(40), lines: PAYTABLE_TAB(216), rules: PAYTABLE_TAB(392) },
  reservedTab: { x: 568, y: 88, width: 192, height: 44 },
  inset: { x: 40, y: 148, width: 720, height: 372 },
  arrowLeft: { x: 40, y: 536, width: 48, height: 48 },
  arrowRight: { x: 712, y: 536, width: 48, height: 48 },
  caption: { x: 280, y: 536, width: 240, height: 48 },
  /** TAB-relative: a tab's label room, the tab less `modal.buttonInset` (16) each side. */
  tabLabel: { x: 16, y: 0, width: 128, height: 44 },
  /** The sizes the lines START at (measured from kit 3's `mock-5-paytable.png`); they only shrink. */
  type: { title: 30, tab: 18, caption: 18 },
} as const;

/** STEP 58: the paytable's tabs, in order. PAYS is selected on open. */
export const PAYTABLE_TABS = ['pays', 'lines', 'rules'] as const;

/**
 * STEP 66 — THE PAYTABLE's CONTENT, inside `paytable.inset` (720 × 372) with 20 px
 * padding: 680 × 332 usable. `content` is INSET-relative; every rectangle below it
 * is CONTENT-relative unless it says otherwise. Text is live and only shrinks.
 *
 * PAYS (R2, R4)
 *   caption   0 … 680 × 0 … 32: "WINS AT YOUR TOTAL BET OF 1,000"
 *   columns   one per symbol, 128 wide, at most 5. "Spread evenly": the 680 is cut
 *             into n equal slots, floor(680 / n), the slots centred
 *             ((680 − n × slot) / 2, floored), a column centred in its slot.
 *             5 columns: slot 136, x = 4 + 136 i. 4 columns: slot 170, x = 21 + 170 i.
 *             Height 120 (thumb) + 12 + 3 × 32 (rows) = 228, centred in the 300
 *             below the caption: 32 + (300 − 228) / 2 = 68.
 *   column    COLUMN-relative: the thumb 120 × 120 at (4, 0); rows 128 × 32 at
 *             y 132, 164, 196
 *   row       ROW-relative: the count ("5") 16 wide at x 4 (under the thumb's left
 *             edge); the coins LEFT-aligned from x 26, 6 px after the count's box (about 10 after the digit's ink), to
 *             124 (the thumb's right edge). STEP 66, THE OWNER's CORRECTION (2026-12-04):
 *             the coins were right-aligned in 36 … 124, which left a wide gap after a
 *             short value; now every value starts at the same x, close to its count
 * LINES (R4)
 *   slots     25 of 136 × 66, 5 columns × 5 rows, in reading order: x = 136 c,
 *             y = 1 + 66 r (5 × 136 = 680; 5 × 66 = 330, centred in 332)
 *   slot      SLOT-relative: the number 98 × 20 at (19, 2), over the diagram
 *             98 × 40 at (19, 24): (136 − 98) / 2 = 19; 24 + 40 = 64 ≤ 66
 *   diagram   DIAGRAM-relative: cell (reel, row) 18 × 12 at (20 reel, 14 row) —
 *             2 px gaps: 4 × 20 + 18 = 98, 2 × 14 + 12 = 40
 * RULES (R3)
 *   thumb     the wild's, 120 × 120 at (40, 40)
 *   name      456 × 40 at (184, 40): 40 + 120 + 24 = 184, 184 + 456 = 640 (40 from the right)
 *   sentences 456 × 32 at (184, 96), (184, 136), (184, 176)
 *   supplied  STEP 97 (Q60 a): one section the GAME's own client code supplies, below
 *             the wild's (which ends at 208 and does not move). The frontend's proposal:
 *             thumb 120 × 120 at (40, 210), the wild's column; name 496 × 32 at (184, 222);
 *             sentences 496 × 24 at y 258, 282, 306. Across: 184 + 496 = 680, the content's
 *             width. Down: 222 + 32 + 4 + 3 × 24 = 330 = the thumb's bottom (210 + 120), in
 *             332. They start at 16, not 18: at 18 in 456 px each line shrank by itself and
 *             three lines had three sizes; at 16 the widest of Viking Raid's is 470 px
 */
const PAYTABLE_PAD = 20;
const PAYS_COLUMN_W = 128;
const PAYS_ROW = (y: number): Rect => ({ x: 0, y, width: PAYS_COLUMN_W, height: 32 });
const RULES_LINE = (y: number): Rect => ({ x: 184, y, width: 456, height: 32 });
const SUPPLIED_LINE = (y: number): Rect => ({ x: 184, y, width: 496, height: 24 });

export const paytableContent = {
  /** INSET-relative: the inset less 20 px padding each side. */
  content: { x: PAYTABLE_PAD, y: PAYTABLE_PAD, width: paytable.inset.width - 2 * PAYTABLE_PAD, height: paytable.inset.height - 2 * PAYTABLE_PAD } as Rect,
  pays: {
    caption: { x: 0, y: 0, width: 680, height: 32 },
    columnTop: 68,
    columnHeight: 228,
    /** COLUMN-relative. */
    thumb: { x: 4, y: 0, width: 120, height: 120 },
    rows: [PAYS_ROW(132), PAYS_ROW(164), PAYS_ROW(196)] as readonly Rect[],
    /** ROW-relative. */
    count: { x: 4, y: 0, width: 16, height: 32 },
    coins: { x: 26, y: 0, width: 98, height: 32 },
  },
  lines: {
    /** SLOT-relative. */
    number: { x: 19, y: 2, width: 98, height: 20 },
    diagram: { x: 19, y: 24, width: 98, height: 40 },
  },
  rules: {
    thumb: { x: 40, y: 40, width: 120, height: 120 },
    name: { x: 184, y: 40, width: 456, height: 40 },
    sentences: [RULES_LINE(96), RULES_LINE(136), RULES_LINE(176)] as readonly Rect[],
    supplied: {
      thumb: { x: 40, y: 210, width: 120, height: 120 },
      name: { x: 184, y: 222, width: 496, height: 32 },
      sentences: [SUPPLIED_LINE(258), SUPPLIED_LINE(282), SUPPLIED_LINE(306)] as readonly Rect[],
    },
  },
  /** The sizes the lines START at; they only shrink. */
  type: { caption: 18, count: 18, coins: 18, lineNumber: 15, name: 26, sentence: 18, suppliedSentence: 16 },
} as const;

/** STEP 66: PAYS column `i` of `n` (n = 1 … 5), CONTENT-relative — spread evenly (above). */
export function paysColumn(i: number, n: number): Rect {
  const width = paytableContent.content.width;
  const slot = Math.floor(width / n);
  const offset = Math.floor((width - n * slot) / 2);
  return { x: offset + i * slot + Math.floor((slot - PAYS_COLUMN_W) / 2), y: paytableContent.pays.columnTop, width: PAYS_COLUMN_W, height: paytableContent.pays.columnHeight };
}

/** STEP 66: LINES slot `i` (0 … 24) on a page, CONTENT-relative, in reading order. */
export function linesSlot(i: number): Rect {
  return { x: 136 * (i % 5), y: 1 + 66 * Math.floor(i / 5), width: 136, height: 66 };
}

/** STEP 66: a diagram's cell at (reel, row), DIAGRAM-relative. */
export function paylineCell(reel: number, row: number): Rect {
  return { x: 20 * reel, y: 14 * row, width: 18, height: 12 };
}

/**
 * A GROUP CLOSES — checked at load, from the numbers above, like the game's
 * `GRID_CLOSES`: every rectangle sits inside its container, and no two overlap.
 * A region that leaks out of its card, or two that collide, is a layout defect,
 * so this THROWS (the house style: `assertReelFrameSize`). The rectangles must
 * be in the SAME coordinates as `body` (each caller passes one group: a card
 * with its children, the header with its two, the plate with its five).
 * `ui/profileRegions.ts` re-checks the same groups against the ART's sizes.
 */
export function rectsClose(body: Rect, rects: readonly (readonly [string, Rect])[], group = 'profile panel'): void {
  const inside = (r: Rect): boolean =>
    r.x >= body.x && r.y >= body.y && r.x + r.width <= body.x + body.width && r.y + r.height <= body.y + body.height;
  const overlap = (a: Rect, b: Rect): boolean =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const [name, r] of rects) {
    if (!inside(r)) throw new Error(`layout: the ${group}'s '${name}' (${JSON.stringify(r)}) leaves the body ${JSON.stringify(body)}.`);
  }
  rects.forEach(([an, a], i) => {
    rects.slice(i + 1).forEach(([bn, b]) => {
      if (overlap(a, b)) throw new Error(`layout: the ${group}'s '${an}' and '${bn}' overlap — reserved space that collides is not reserved.`);
    });
  });
}

/** A rectangle moved into its container's coordinates. */
export function within(container: Rect, r: Rect): Rect {
  return { x: container.x + r.x, y: container.y + r.y, width: r.width, height: r.height };
}

/** Every group the panel and the popup are made of, in ONE coordinate system each, for `rectsClose`. */
export function profileGroups(): readonly { readonly name: string; readonly box: Rect; readonly rects: readonly (readonly [string, Rect])[] }[] {
  const p = profilePanel;
  const atZero = (r: Rect): Rect => ({ x: 0, y: 0, width: r.width, height: r.height });
  const bodyBox = atZero(p.body);
  return [
    { name: 'body', box: bodyBox, rects: [['header', p.header], ['leftCard', p.leftCard], ['rightCard', p.rightCard], ['message', p.message], ['deleteButton', p.deleteButton]] },
    { name: 'header', box: atZero(p.header), rects: [['title', p.title], ['close', p.close]] },
    {
      name: 'leftCard',
      box: atZero(p.leftCard),
      rects: [['ring', p.ring], ['username', p.fields.username], ['userId', p.fields.userId], ['level', p.fields.level]],
    },
    { name: 'ring', box: p.ring, rects: [['avatar', p.avatar]] },
    { name: 'field', box: atZero(p.fields.username), rects: [['fieldLabel', p.fieldLabel], ['fieldValue', p.fieldValue]] },
    // STEP 53: the card holds the tab area; EACH TAB's regions close inside the tab
    // (they share the area, so one group per tab — never all tabs in one group).
    { name: 'rightCard', box: atZero(p.rightCard), rects: [['tabArea', p.tabArea]] },
    {
      name: 'tab avatar',
      box: atZero(p.tabArea),
      rects: [['chooserTitle', p.tabs.avatar.title], ...p.tabs.avatar.choices.map((r, i) => [`choice ${String(i + 1)}`, r] as const)],
    },
    ...RESERVED_TABS.map((t) => ({ name: `tab ${t}`, box: atZero(p.tabArea), rects: [[`${t} content`, p.tabs[t].content]] as const })),
    { name: 'choice', box: atZero(p.tabs.avatar.choices[0]), rects: [['choiceThumb', p.choiceThumb]] },
    { name: 'deleteButton', box: atZero(p.deleteButton), rects: [['deleteIcon', p.deleteIcon], ['deleteLabel', p.deleteLabel]] },
    {
      name: 'popup',
      box: atZero(modal.plate),
      rects: [['title', modal.title], ['icon', modal.icon], ['message', modal.message], ['left', modal.left], ['right', modal.right]],
    },
    { name: 'popup (one button)', box: atZero(modal.plate), rects: [['message', modal.message], ['single', modal.single]] },
    // STEP 52: the two-line and level-up shapes, and the small single button.
    { name: 'popup (two lines)', box: atZero(modal.plate), rects: [['icon', modal.icon], ['line 1', modal.lines[0]], ['line 2', modal.lines[1]], ['singleSmall', modal.singleSmall]] },
    { name: 'popup (level up)', box: atZero(modal.plate), rects: [['title', modal.title], ['icon', modal.icon], ['big', modal.levelUp.big], ['line 1', modal.levelUp.line1], ['line 2', modal.levelUp.line2], ['singleSmall', modal.singleSmall]] },
    // STEP 57: SETTINGS — the plate's five, then row 1's two (the toggle moved into
    // the row's coordinates, so it is checked inside the row it sits in).
    {
      name: 'settings',
      box: atZero(modal.plate),
      rects: [['title', settingsPopup.title], ['close', settingsPopup.close], ['row 1 (SOUND)', settingsPopup.rows[0]], ['row 2 (reserved)', settingsPopup.rows[1]], ['row 3 (reserved)', settingsPopup.rows[2]]],
    },
    // STEP 58: the PAYTABLE — the body's ten rectangles, then one tab's label.
    {
      name: 'paytable',
      box: atZero(paytable.body),
      rects: [
        ['title', paytable.title], ['close', paytable.close],
        ['tab PAYS', paytable.tabs.pays], ['tab LINES', paytable.tabs.lines], ['tab RULES', paytable.tabs.rules], ['reserved tab', paytable.reservedTab],
        ['inset', paytable.inset], ['arrow left', paytable.arrowLeft], ['caption', paytable.caption], ['arrow right', paytable.arrowRight],
      ],
    },
    { name: 'paytable tab', box: atZero(paytable.tabs.pays), rects: [['label', paytable.tabLabel]] },
    // STEP 66: the CONTENT — inside the inset, then each page's shape in the content's
    // coordinates (PAYS at every column count 1 … 5, a column, a row; LINES' 25 slots,
    // a slot, a diagram's 15 cells; RULES).
    { name: 'paytable inset', box: atZero(paytable.inset), rects: [['content', paytableContent.content]] },
    ...[1, 2, 3, 4, 5].map((n) => ({
      name: `paytable PAYS (${String(n)} columns)`,
      box: atZero(paytableContent.content),
      rects: [['caption', paytableContent.pays.caption] as const, ...Array.from({ length: n }, (_, i) => [`column ${String(i + 1)}`, paysColumn(i, n)] as const)],
    })),
    {
      name: 'paytable PAYS column',
      box: atZero(paysColumn(0, 5)),
      rects: [['thumb', paytableContent.pays.thumb], ...paytableContent.pays.rows.map((r, i) => [`row ${String(i + 1)}`, r] as const)],
    },
    { name: 'paytable PAYS row', box: atZero(paytableContent.pays.rows[0] ?? paytableContent.pays.caption), rects: [['count', paytableContent.pays.count], ['coins', paytableContent.pays.coins]] },
    { name: 'paytable LINES', box: atZero(paytableContent.content), rects: Array.from({ length: 25 }, (_, i) => [`slot ${String(i + 1)}`, linesSlot(i)] as const) },
    { name: 'paytable LINES slot', box: atZero(linesSlot(0)), rects: [['number', paytableContent.lines.number], ['diagram', paytableContent.lines.diagram]] },
    {
      name: 'paytable LINES diagram',
      box: atZero(paytableContent.lines.diagram),
      rects: [0, 1, 2, 3, 4].flatMap((reel) => [0, 1, 2].map((row) => [`cell ${String(reel + 1)},${String(row + 1)}`, paylineCell(reel, row)] as const)),
    },
    {
      name: 'paytable RULES',
      box: atZero(paytableContent.content),
      rects: [['thumb', paytableContent.rules.thumb], ['name', paytableContent.rules.name], ...paytableContent.rules.sentences.map((r, i) => [`sentence ${String(i + 1)}`, r] as const),
        ['supplied thumb', paytableContent.rules.supplied.thumb], ['supplied name', paytableContent.rules.supplied.name], ...paytableContent.rules.supplied.sentences.map((r, i) => [`supplied sentence ${String(i + 1)}`, r] as const)],
    },
    {
      name: 'settings row 1',
      box: atZero(settingsPopup.rows[0]),
      rects: [['label', settingsPopup.label], ['toggle', { ...settingsPopup.toggle, x: settingsPopup.toggle.x - settingsPopup.rows[0].x, y: settingsPopup.toggle.y - settingsPopup.rows[0].y }]],
    },
  ];
}
// STEP 57: the group's name in the message (it said "the profile panel" for every group).
for (const group of profileGroups()) rectsClose(group.box, group.rects, `'${group.name}' group`);

/**
 * STEP 68 — THE LOADING COVERS (the opening cover; step 69's slot cover). On
 * the stage, the whole 1180 × 800 of it. From the owner's mock
 * (`mock.splash-with-bar.png`, 2026-12-10, measured at 1180 × 800):
 *
 *   bar      `ui.loading.track` 600 × 16, centred at the bottom:
 *            x = (1180 − 600) / 2 = 290; y = 800 − 64 − 16 = 720 (the mock's 64 px
 *            under the bar). The fill (`ui.loading.fill`, the same size) sits
 *            exactly on the track and is CLIPPED from the left, never stretched
 *   message  COULD NOT LOAD · TAP TO RETRY (live), the bar's width, 32 tall, 12 px
 *            above it: y = 720 − 12 − 32 = 676
 *   title    the opening cover's ROYAL FORTUNE SLOTS (live, the display face),
 *            1000 × 80 centred on the stage: x = (1180 − 1000) / 2 = 90,
 *            y = (800 − 80) / 2 = 360
 */
export const loadingCover = {
  /** STEP 69 (L5, L6): the slot's splash, `game.splash`, the whole stage at (0, 0). */
  splash: { x: 0, y: 0, width: stage.width, height: stage.height } as Rect,
  bar: { x: (stage.width - 600) / 2, y: stage.height - 64 - 16, width: 600, height: 16 } as Rect,
  message: { x: (stage.width - 600) / 2, y: stage.height - 64 - 16 - 12 - 32, width: 600, height: 32 } as Rect,
  title: { x: (stage.width - 1000) / 2, y: (stage.height - 80) / 2, width: 1000, height: 80 } as Rect,
  /** The sizes the lines START at; they only shrink. */
  type: { title: 56, message: 20 },
} as const;
rectsClose({ x: 0, y: 0, width: stage.width, height: stage.height }, [['title', loadingCover.title], ['message', loadingCover.message], ['bar', loadingCover.bar]], "'loading cover' group");
