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
