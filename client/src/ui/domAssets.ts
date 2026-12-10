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
//
// STEP 68 — LOAD BEFORE SHOW (the owner's L1): AN ELEMENT PAINTS ITS PICTURE
// ONLY ONCE THE LOADER HAS DECODED IT, and paints the decoded in-memory copy
// (`core/preload.ts`'s `paintUrl`), never the file's address — so the browser
// never downloads a picture on its own, half-drawn, while a screen is up. Its
// size and position are set at once (layout does not wait); its picture arrives
// with the decode. Every element marks the file it is drawn from
// (`data-paint-url`), which is how a popup knows what to wait for (`ui/cover.ts`)
// and the opening cover what the lobby needs (`paintUrlsIn`).
import type { Assets, SpriteFrame } from '../core/assets';
import { preloader } from '../core/preload';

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

/**
 * Apply a sprite's CSS to an element, and remember which id drew it.
 *
 * STEP 68: the geometry now, the picture when it is decoded (see the header).
 * The LAST call for an element wins, however the decodes are ordered.
 */
export function applySprite(el: HTMLElement, assets: Assets, id: string): void {
  const style = spriteStyle(assets, id);
  const { backgroundImage: _picture, ...geometry } = style;
  Object.assign(el.style, geometry);
  el.dataset.assetId = id; // so the DOM inspector names the art, not a filename
  paintWhenDecoded(el, assets.frameFor(id).imageUrl);
}

/** Each element's latest paint request, so an older decode cannot overwrite a newer picture. */
const latest = new WeakMap<HTMLElement, number>();
let requests = 0;

/** Paint `url`'s decoded copy as `el`'s background the moment the visit has it. */
function paintWhenDecoded(el: HTMLElement, url: string): void {
  const mine = ++requests;
  latest.set(el, mine);
  el.dataset.paintUrl = url;
  if (preloader.get(url) === undefined) el.style.backgroundImage = 'none';
  preloader.whenDecoded(url, (decoded) => {
    if (latest.get(el) !== mine) return;
    el.style.backgroundImage = `url("${decoded.paintUrl}")`;
  });
}

/**
 * STEP 68: every picture file the elements under `roots` are drawn from, each
 * once, skipping anything inside a popup (`[data-overlay]`, which loads its own
 * when it opens). The opening cover's list is this, read off the lobby as built.
 */
export function paintUrlsIn(...roots: readonly Element[]): string[] {
  const out: string[] = [];
  for (const root of roots) {
    for (const el of [root, ...root.querySelectorAll<HTMLElement>('[data-paint-url]')]) {
      if (!(el instanceof HTMLElement) || el.dataset.paintUrl === undefined) continue;
      if (el.closest('[data-overlay]') !== null && root.closest('[data-overlay]') === null) continue;
      if (!out.includes(el.dataset.paintUrl)) out.push(el.dataset.paintUrl);
    }
  }
  return out;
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

/**
 * Paint a standalone asset as an element's background, at its logical size.
 *
 * STEP 68 REVERSES STEP 03's `image-set()`. Step 03 let the BROWSER pick the
 * density lane for a full-bleed background (a 1x display never downloads the 2x
 * file; a zoom that changes devicePixelRatio re-picks). Under L1 the picture must
 * be downloaded and decoded BEFORE the screen is shown, and the loader can only
 * load a file somebody named: a lane the browser picks at paint time is a file
 * the loader did not load, downloaded by the browser itself while the screen is
 * up — at a devicePixelRatio of 1.25 or 1.5 (common on Windows laptops) the
 * browser picks @2x while the JS lane is @1x. So the lane is the one
 * `core/assets.ts` chose at boot, as for every sprite; what is lost is the
 * re-pick on zoom (a zoomed page keeps its boot lane until it is reloaded).
 *
 * `backgroundSize` is the manifest's LOGICAL size, so the 2360 × 1600 file
 * paints at 1180 × 800 — twice the source pixels in the same box, which is what
 * sharp means. Nothing stretches: the element is exactly the asset's size.
 */
export function applyBackground(el: HTMLElement, assets: Assets, id: string): void {
  const { width, height } = assets.densityUrlsFor(id);
  el.style.backgroundSize = `${String(width)}px ${String(height)}px`;
  el.style.backgroundRepeat = 'no-repeat';
  el.dataset.assetId = id;
  paintWhenDecoded(el, assets.frameFor(id).imageUrl);
}
