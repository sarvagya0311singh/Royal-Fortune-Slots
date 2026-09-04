// client/src/ui/domAssets.ts — shared UI, the DOM side of the asset manifest.
//
// Today: turns a manifest id into CSS (id in, style out), and registers the
// Poppins web fonts from the manifest's own paths. Later: the lobby (step 03)
// and any other DOM screen use the same two functions; the Pixi side never
// touches this file, it goes to core/assets.ts for the same frames and makes
// textures instead.
//
// It lives in ui/ rather than core/ because everything in it is CSS and the
// FontFace API — DOM-only. Keeping it out of the kernel is what lets step 08's
// Pixi view read the manifest without importing a single line of DOM code.
import type { Assets, SpriteFrame } from '../core/assets';

/** The CSS needed to draw one sprite out of a sheet. */
export interface SpriteStyle {
  width: string;
  height: string;
  backgroundImage: string;
  backgroundPosition: string;
  backgroundSize: string;
}

/**
 * CSS for one asset, by id, correct on both density lanes.
 *
 * The element is always sized in LOGICAL pixels — 44 × 44 is 44 × 44 whichever
 * sheet it came from. What changes is how the sheet behind it is scaled:
 *
 * - `backgroundSize` shrinks the whole sheet to its logical size, so the @2x
 *   sheet (2048 × 1024) is painted as if it were 1024 × 512. The browser then
 *   has two device pixels of source for every logical pixel on a Retina screen,
 *   which is exactly what makes the bar sharp instead of soft.
 * - `backgroundPosition` is the frame origin divided by the same scale, because
 *   the position is expressed in the *scaled* image's coordinates.
 *
 * Divide by `scale` in one place and both lanes fall out of one code path.
 */
export function spriteStyle(assets: Assets, id: string): SpriteStyle {
  const f: SpriteFrame = assets.frameFor(id);
  return {
    width: `${String(f.width)}px`,
    height: `${String(f.height)}px`,
    backgroundImage: `url("${f.imageUrl}")`,
    backgroundPosition: `${String(-f.x / f.scale)}px ${String(-f.y / f.scale)}px`,
    backgroundSize: `${String(f.sheetWidth / f.scale)}px ${String(f.sheetHeight / f.scale)}px`,
  };
}

/** Apply a sprite's CSS to an element, and remember which id drew it. */
export function applySprite(el: HTMLElement, assets: Assets, id: string): void {
  Object.assign(el.style, spriteStyle(assets, id));
  el.dataset.assetId = id; // so the DOM inspector names the art, not a filename
}

/**
 * Register the manifest's woff2 fonts with the document.
 *
 * Built from the manifest's `fonts` entries, so no filename is ever written in
 * CSS — the same rule as sprites: by id, never by path. Uses the FontFace API
 * rather than injecting an @font-face string because it gives an await point:
 * the caller can hold off the first paint until Poppins is actually available,
 * instead of rendering the fallback and reflowing when the font lands.
 *
 * Only `woff2` is taken. The manifest also lists two `bmfont` entries — those
 * are the 64px bitmap fonts for Pixi at step 08 and are not touched here.
 */
export async function installFonts(assets: Assets): Promise<void> {
  const faces = assets.fontsFor('woff2').map(async (font) => {
    const face = new FontFace(font.family, `url("${font.url}")`, {
      weight: String(font.weight),
      style: 'normal',
    });
    await face.load();
    document.fonts.add(face);
  });
  await Promise.all(faces);
}
