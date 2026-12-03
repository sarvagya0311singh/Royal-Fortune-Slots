// client/src/core/layoutAudit.ts — Tier 1, kernel. Where core/layout.ts's
// numbers are checked against the art they are supposed to fit.
//
// Today: four checks. `assertLayoutAnchors` re-does BAND_TOP's arithmetic
// against the real manifest and throws if the literal has gone stale, re-does
// the win box's centring the same way (step 06), and — as of step 07 — re-does
// "the grid area is the reel frame inset by 10" against `game.frame`'s real
// size; `auditReservedSizes` compares every reserved region against the asset
// that will fill it and reports the ones that disagree.
//
// STEP 07 IS WHERE `auditReservedSizes` GOT ITS SECOND CALLER, which is the
// thing it was shaped for. Step 04 wrote it to RETURN findings rather than log
// them, so that a Pixi screen could use it without importing DOM code. The game
// screen now does exactly that, one step before the step that was named — and
// the shape needed no change at all, because `ReservedRegion` is three fields
// and none of them is an element.
//
// THE PATTERN, now that there are three instances of it: a coordinate that is
// DERIVED FROM AN ART SIZE cannot be derived in layout.ts, because layout.ts is
// synchronous and the manifest is not. So the number is written there with its
// arithmetic beside it, and re-done here against the real pack at boot. That is
// what makes a literal safe — not that somebody remembers to update it.
//
// WHY IT IS A SEPARATE FILE FROM layout.ts. layout.ts must stay pure and
// synchronous: no fetch, no await, no manifest. It is the file you read top to
// bottom to find out where everything is, and that property is worth more than
// saving a file. But its numbers only mean anything if the art agrees with
// them, and the art is only known once the manifest has loaded. So the literals
// live there and the checking lives here, after the await.
//
// WHY IT IS KERNEL AND NOT ui/. It reads rectangles and manifest sizes and
// returns findings — no DOM, no CSS. Step 08's Pixi screens need exactly the
// same check, and they must not import DOM code to get it.
//
// It defines the shape it consumes (`ReservedRegion`) rather than importing one
// from a screen, so dependencies still point inward: a view supplies regions to
// the kernel, never the other way round.
import { topBar, lobby, game, CHROME_ART } from './layout';
import type { Rect } from './layout';
import type { Assets } from './assets';

/**
 * A rectangle a screen is holding open, and the art that will eventually fill
 * it. `artId` is null for a region that is space rather than a picture — the
 * lobby's reserved bottom band has no asset at all, by design (§1.6).
 */
export interface ReservedRegion {
  /** Short, stable name. Used in messages, not shown to a player. */
  readonly label: string;
  readonly rect: Rect;
  readonly artId: string | null;
}

/** One region whose reserved size does not match its art. */
export interface SizeMismatch {
  readonly label: string;
  readonly artId: string;
  readonly reserved: { readonly width: number; readonly height: number };
  readonly art: { readonly width: number; readonly height: number };
}

/**
 * Re-do the one written coordinate in core/layout.ts against the real manifest.
 *
 * BAND_TOP is 126, which is `80 + 36 + 10` — the badge's top edge, the badge's
 * height, and the gap below it. Only the middle term is art, and art can be
 * replaced without touching a line of code (§6.4). That is the whole promise of
 * the manifest, and it is also exactly how this number goes quietly wrong: an
 * artist redraws `lobby.badge.popular` 4px taller and the band silently starts
 * overlapping it, with nothing anywhere reporting a problem.
 *
 * THROWS rather than warns, and does so in production too. A wrong anchor means
 * the page is laid out wrongly — a defect, not a pipeline lag — and this is the
 * house style already: assets.ts throws on an unknown id, money.ts throws on a
 * fractional coin. The message carries the arithmetic so the fix is one line.
 */
export function assertLayoutAnchors(assets: Assets): void {
  const badge = assets.frameFor('lobby.badge.popular');
  const badgeTop = topBar.height + lobby.topBarGap;
  const expected = badgeTop + badge.height + lobby.badgeGap;

  if (lobby.heroColumn.y !== expected) {
    throw new Error(
      'layout: BAND_TOP has gone stale against the manifest.\n' +
        `  BAND_TOP (core/layout.ts) = ${String(lobby.heroColumn.y)}\n` +
        `  the manifest says         = ${String(expected)}\n` +
        `    top bar ${String(topBar.height)} + gap ${String(lobby.topBarGap)} ` +
        `= ${String(badgeTop)} (badge top)\n` +
        `    + badge height ${String(badge.height)} (lobby.badge.popular)\n` +
        `    + badge gap ${String(lobby.badgeGap)}\n` +
        'The badge art changed size. Update BAND_TOP to the second number.',
    );
  }

  assertGameBarHeight(assets);
  assertReelFrameSize(assets);
  assertChromeArt(assets);
}

/**
 * STEP 55 — THE BARS' DECLARED ART SIZES AGAINST THE MANIFEST.
 *
 * `core/layout.ts` writes the bars' elements' sizes and anchors (`CHROME_ART`)
 * because two things are derived from them in a file that must stay synchronous:
 * the balance text's room (from the coin and the pill) and the reserved slots'
 * clearance check (`CHROME_SLOTS_CLEAR`). The BAND_TOP remedy: re-do it here
 * against the real manifest and THROW on any difference, so an artist who redraws
 * the store pill wider cannot quietly push it onto a reserved slot.
 */
export function assertChromeArt(assets: Assets): void {
  const wrong: string[] = [];
  for (const [id, declared] of Object.entries(CHROME_ART)) {
    const art = assets.frameFor(id);
    if (art.width !== declared.width || art.height !== declared.height || art.anchor[0] !== declared.anchor[0] || art.anchor[1] !== declared.anchor[1]) {
      wrong.push(
        `  ${id}: core/layout.ts says ${String(declared.width)}×${String(declared.height)} anchored [${declared.anchor.join(', ')}], ` +
          `the manifest ${String(art.width)}×${String(art.height)} anchored [${art.anchor.join(', ')}]`,
      );
    }
  }
  if (wrong.length > 0) {
    throw new Error(
      "layout: CHROME_ART has gone stale against the manifest (the bars' art changed):\n" +
        wrong.join('\n') +
        '\nUpdate CHROME_ART, then re-check the balance room and the reserved slots it feeds.',
    );
  }
}

/**
 * Re-do the game bottom bar's height against the real manifest. Step 06.
 *
 * `GAME_BOTTOM_BAR_HEIGHT` is 78, which is ART — `bar.bg`'s height — and is
 * nevertheless WRITTEN in core/layout.ts, because TWO positions are derived
 * from it: the bar's own `y` (800 − 78 = 722) and the win box's `y`, which is
 * the bar's vertical centre. Exactly the BAND_TOP situation — a coordinate
 * derived from an art size, in a file that must stay synchronous — so exactly
 * the BAND_TOP remedy.
 *
 * THE FAILURE IT EXISTS FOR is silent and nothing else catches it: an artist
 * redraws `bottombar-bg.png` 8px taller, the manifest is the only file that
 * changes, no code is touched and no build runs — and the bar now hangs 8px off
 * the bottom of the stage with the win box no longer centred in it.
 * `auditReservedSizes` would not catch it: that compares reserved REGIONS with
 * their art, and the bar and the win box are elements, not regions.
 *
 * THROWS, like the anchor check and for the same reason: an element that is not
 * where the layout says it is is a defect, not a pipeline lag.
 */
function assertGameBarHeight(assets: Assets): void {
  // Shell art, loaded before this runs. `hasFrame` rather than a bare
  // `frameFor` so that moving the bar into a game's pack some day makes this
  // check skip rather than throw — absent is not wrong (see assets.ts).
  if (!assets.hasFrame('bar.bg')) return;

  const bar = assets.frameFor('bar.bg');
  const written = game.guarded.bottomBarHeight;

  if (bar.height !== written) {
    throw new Error(
      'layout: GAME_BOTTOM_BAR_HEIGHT has gone stale against the manifest.\n' +
        `  core/layout.ts says = ${String(written)}\n` +
        `  'bar.bg' really is  = ${String(bar.height)}\n` +
        `  Two positions depend on it: the bar sits at y ${String(game.bottomBar.y)} ` +
        `(should be ${String(800 - bar.height)}),\n` +
        `  and the win box is centred in the bar at y ${String(game.winBox.y)} ` +
        `(should be ${String(800 - bar.height / 2)}).\n` +
        '  The bar art changed height. Update GAME_BOTTOM_BAR_HEIGHT to the second number.',
    );
  }
}

/**
 * Re-do "the grid area is the reel frame inset by its padding" against the
 * manifest (36px since step 38; 10 before). Step 07, and the third instance of
 * BAND_TOP's pattern. Step 38 broke it on purpose — the new 988 × 626 manifest
 * against the old 936 × 574 REEL_FRAME — and the boot refused, as designed.
 *
 * `core/layout.ts` writes the frame as 988 × 626 (936 × 574 — design brief §3's
 * own number — until step 38), a REGION size in step 03's sense, and DERIVES the grid area from it
 * by insetting `FRAME_PADDING`. What it cannot do is check that number against
 * the art, because the art is in the manifest and layout.ts must stay
 * synchronous. So the check is here, and it is the same shape as BAND_TOP's.
 *
 * THE FAILURE IT EXISTS FOR, and nothing else catches it: an artist redraws
 * `frame.png` 8px taller. The manifest is the only file that changes, no code
 * is touched and no build runs — and the grid area stays exactly where it was,
 * so the bottom row of symbols sits 8px up on the frame's border with everything
 * still "working". `GRID_CLOSES` in layout.ts cannot see it: that checks the
 * grid against the grid area, and both of those are unchanged.
 * `auditReservedSizes` cannot see it either — it reports the frame REGION as
 * stale, which is true but says nothing about the fifteen cells that have
 * quietly moved.
 *
 * SKIPS rather than throws when `game.frame` is absent, like the bar check: the
 * frame lives in a GAME's pack, and the lobby never loads one. Absent is not
 * wrong (see assets.ts).
 */
export function assertReelFrameSize(assets: Assets): void {
  if (!assets.hasFrame('game.frame')) return;

  const art = assets.frameFor('game.frame');
  const written = game.reelFrame;

  if (art.width !== written.width || art.height !== written.height) {
    const pad = game.framePadding;
    throw new Error(
      'layout: REEL_FRAME has gone stale against the manifest.\n' +
        `  core/layout.ts says = ${String(written.width)}×${String(written.height)}\n` +
        `  'game.frame' really is = ${String(art.width)}×${String(art.height)}\n` +
        `  The grid area is the frame inset by ${String(pad)}px, so it should be ` +
        `${String(art.width - 2 * pad)}×${String(art.height - 2 * pad)}\n` +
        `  and core/layout.ts has it as ${String(game.gridArea.width)}×` +
        `${String(game.gridArea.height)}. ALL FIFTEEN SYMBOL CELLS are positioned\n` +
        '  from the grid area, so every one of them has moved relative to the ' +
        "frame's border.\n" +
        '  The frame art changed size. Update REEL_FRAME to the second number ' +
        "— GRID_CLOSES\n  will then say whether §3's column and row centres " +
        'still derive.',
    );
  }
}

/**
 * Compare every reserved region against the art that will fill it.
 *
 * This is CLAUDE.md's "nothing stretches" rule, made mechanical. The rule says
 * a box is one fixed-size image at its final dimensions and the text shrinks to
 * fit it — never the box growing around its contents. A region reserved at a
 * size the art does not match is that rule already broken, one step before
 * anyone notices: either the art gets scaled (it stretches) or it sits in a
 * slot it does not fill (the space was reserved wrongly).
 *
 * It RETURNS findings rather than throwing, and rather than logging. Returning
 * keeps this file renderer-agnostic — the caller decides whether a mismatch is
 * a console warning, an overlay, or a test failure. And a mismatch must not be
 * fatal: it usually means the art pipeline is a step behind the layout, and the
 * owner still has to be able to run the page and break it on purpose.
 *
 * A region whose `artId` is in NONE of the packs is SKIPPED, not reported. The
 * lobby's hero art lives in the game's pack (`lobby.hero.synth-run`), which
 * the lobby does not load — absent is not the same as wrong.
 *
 * IT TAKES A LIST OF PACKS, AND THAT IS THE ONE THING STEP 07 HAD TO CHANGE.
 * Step 04 wrote it against a single `Assets` because the only screen with
 * reserved regions had a single manifest. The game screen has TWO — the shell's
 * furniture (`bar.bg`, `overlay.winFrame`) and the game's own art
 * (`game.frame`; and `jackpot.strip`, until step 38 removed its region) — and with one parameter, whichever pack was
 * not passed had its regions silently skipped. Skipped reads exactly like
 * "agrees" in the output, so half the check would have quietly done nothing.
 *
 * This is a WIDENING, not a redesign: the body is unchanged apart from `find`,
 * and the shape it consumes (`ReservedRegion`) did not move. The lobby's call
 * site became `[assets]`. Step 04's actual bet — that returning findings rather
 * than logging them would let a non-DOM screen reuse this — paid off intact.
 */
export function auditReservedSizes(
  regions: readonly ReservedRegion[],
  packs: readonly Assets[],
): SizeMismatch[] {
  const mismatches: SizeMismatch[] = [];

  for (const region of regions) {
    const artId = region.artId;
    if (artId === null) continue;
    // The FIRST pack that carries the id wins. The shell and a game never
    // declare the same id — a game's pack is its own art — so there is no
    // ambiguity to resolve, and if there ever were, `loadPack` would be the
    // place to refuse it rather than this.
    const owner = packs.find((p) => p.hasFrame(artId));
    if (owner === undefined) continue;

    const art = owner.frameFor(artId);
    if (art.width !== region.rect.width || art.height !== region.rect.height) {
      mismatches.push({
        label: region.label,
        artId,
        reserved: { width: region.rect.width, height: region.rect.height },
        art: { width: art.width, height: art.height },
      });
    }
  }

  return mismatches;
}

/** One human-readable line per mismatch. Kept here so every caller words it the same. */
export function describeMismatch(m: SizeMismatch): string {
  return (
    `${m.label}: reserved ${String(m.reserved.width)}×${String(m.reserved.height)}, ` +
    `but '${m.artId}' is ${String(m.art.width)}×${String(m.art.height)} in the manifest`
  );
}
