// client/src/core/layoutAudit.ts — Tier 1, kernel. Where core/layout.ts's
// numbers are checked against the art they are supposed to fit.
//
// Today: two checks. `assertLayoutAnchors` re-does BAND_TOP's arithmetic
// against the real manifest and throws if the literal has gone stale;
// `auditReservedSizes` compares every reserved region against the asset that
// will fill it and reports the ones that disagree. Later: every screen with
// reserved space uses the same two — step 06's jackpot strip, step 07's reel
// frame — so the "nothing stretches" rule is enforced once rather than
// remembered per step.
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
import { topBar, lobby } from './layout';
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
 * A region whose `artId` is not in this manifest is SKIPPED, not reported. The
 * lobby's hero art lives in the game's pack (`lobby.hero.dragon-run`), which
 * the client does not load until step 12 — absent is not the same as wrong.
 */
export function auditReservedSizes(
  regions: readonly ReservedRegion[],
  assets: Assets,
): SizeMismatch[] {
  const mismatches: SizeMismatch[] = [];

  for (const region of regions) {
    if (region.artId === null) continue;
    if (!assets.hasFrame(region.artId)) continue;

    const art = assets.frameFor(region.artId);
    if (art.width !== region.rect.width || art.height !== region.rect.height) {
      mismatches.push({
        label: region.label,
        artId: region.artId,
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
