// client/src/ui/pixiAssets.ts — shared UI, the PIXI side of the asset manifest.
//
// STEP 67: a sheet the loader (`core/preload.ts`) has already downloaded and
// decoded becomes a texture WITHOUT a second download (`sheetSource`), and
// `uploadToGpu` puts a scene's textures on the GPU before it is shown (L1).
//
// Today: turns a manifest id into a positioned `Sprite`, a `SpriteFrame` into a
// `Texture` at logical size, and a type weight into a loaded bitmap font's usable
// name. Later:
// step 13's symbols and step 19's payline overlay ask this file for their art
// too, and none of them writes a filename or a `scale`.
//
// IT IS `ui/domAssets.ts`'s TWIN, deliberately named to look like it. That file
// is "id in, CSS out" for the DOM views; this one is "id in, display object out"
// for the Pixi views. Both read the SAME frames from `core/assets.ts`, which is
// renderer-agnostic on purpose, and neither imports the other. That is what lets
// the top bar be drawn twice from one set of numbers (§6.3).
//
// WHY IT EXISTS AS OF STEP 08 AND NOT BEFORE. Step 06 wrote `sprite()` and
// `frameTexture()` as private helpers inside `game/GameScene.ts`, correctly:
// there was one caller. Step 08 adds a second Pixi view that needs exactly the
// same two functions, and `frameTexture`'s comment below is thirty lines of
// knowledge that was found the hard way — a second copy of it is a second copy
// that goes stale. The two functions are MOVED here unchanged; what they do is
// identical, and `GameScene` now imports what it used to declare.
//
// IT IMPORTS PIXI, so it carries `game/GameScene.ts`'s rule with it: nothing
// statically reachable from `main.ts` may name this module. Its only importers
// are `game/GameScene.ts` and `ui/topbar/TopBarPixiView.ts`, both of which live
// behind the one dynamic `import()` in `game/GameScreen.ts`. There is no lint
// rule that can protect that — step 03 measured it twice — so the guard is the
// measurement in every step doc since: `/` fetches two JS files and no renderer
// chunk.
import { Assets as PixiAssets, Cache, ImageSource, Rectangle, Sprite, Texture } from 'pixi.js';
import type { Renderer, TextureSource } from 'pixi.js';
// STEP 67: `uploadToGpu` below uses Pixi v8's PREPARE SYSTEM, which Pixi does
// not install by default. STEP 68 MOVED ITS INSTALLING IMPORT (`import
// 'pixi.js/prepare'`) to `game/GameScene.ts`: written here, the bundler put the
// prepare code in the chunk the LOBBY's entry loads (measured: 57,737 → 122,011
// bytes, 11 → 15 preloaded files); in the game's own module it does not.
import type { Assets, SpriteFrame } from '../core/assets';
import { preloader } from '../core/preload';
import { log } from '../core/log';

/**
 * One manifest id → one positioned sprite, at its own size, on any pack.
 *
 * `PixiAssets.load(url)` is the shared cache and is the point: the same URL
 * loaded twice returns the same `TextureSource`, so the second visit to a game
 * decodes nothing and uploads nothing. The URL comes out of the manifest via
 * `frameFor`, so no filename is written here — the id in, style out rule that
 * `ui/domAssets.ts` follows on the DOM side, with the same kernel supplying
 * both.
 *
 * `anchor` comes from the MANIFEST, never assumed. `topbar.levelTrack` is
 * anchored [0, 0.5] and `topbar.home` is [0.5, 0.5], and a view is not allowed
 * to know which is which — that is the arrangement `core/layout.ts`'s header
 * describes, and it is why every position in that file is an anchor point.
 *
 * NO SCALE IS SET, AND THAT IS THE POINT. The texture's source carries the
 * density (see `frameTexture`), so the sprite is already its logical size.
 * Note especially what is NOT written — `s.width = frame.width`. That would
 * make any asset fit any box, which is the rule CLAUDE.md forbids, and it
 * would HIDE a wrong-sized asset rather than showing it. Nothing stretches
 * because nothing here can stretch.
 */
export async function pixiSprite(
  assets: Assets,
  id: string,
  at: { readonly x: number; readonly y: number },
): Promise<Sprite> {
  const frame = assets.frameFor(id);
  const s = new Sprite(await frameTexture(frame));
  s.label = id;
  s.anchor.set(frame.anchor[0], frame.anchor[1]);
  s.position.set(at.x, at.y);
  return s;
}

/**
 * The sub-rectangle of a sheet, as a Texture, at logical size.
 *
 * TWO THINGS OWN DIFFERENT HALVES OF WHAT THIS RETURNS, and keeping them
 * straight is what every `destroy` in the client depends on:
 *
 *  - the `TextureSource` — the decoded image — belongs to `PixiAssets`. Shared,
 *    cached by URL, outlives every scene, MUST NOT BE DESTROYED by a caller.
 *  - the `Texture` — a rectangle within that source — is made here, per sprite,
 *    and is the caller's to destroy.
 *
 * `data: { resolution }` IS LOAD-BEARING AND WAS FOUND THE HARD WAY. Pixi's
 * texture loader ends with
 *
 *     resolution: asset.data?.resolution || getResolutionOfUrl(url)
 *
 * — so without the override it GUESSES the density BY PARSING THE FILENAME, and
 * `frame@2x.png` and `shell@2x.png` both match. That guess is not wrong, but it
 * silently changes the units a `Texture.frame` is expressed in: a source at
 * resolution 2 reports its size in LOGICAL pixels, so a rectangle written in
 * sheet pixels is then twice too large and samples three quadrants of nothing.
 * The symptom on screen was a correct-looking frame in the top-left quarter of
 * a block of clamped edge colour — and, worse, `getBounds()` still reported
 * 936 × 574 because the bounds were right and only the sampling was wrong. A
 * measurement that passes while the picture is broken is the reason this
 * comment is long.
 *
 * The fix is not to work around the guess but to remove it. `core/assets.ts`
 * already CHOSE the lane, once, at boot, and reports it as `frame.scale`;
 * saying so here means the density is decided in one place instead of being
 * re-derived from a filename by a library. Everything downstream is then in
 * logical pixels — which is why there is no `1 / scale` in any Pixi view, and
 * why a sprite needs no scale at all.
 *
 * @param dynamic whether the caller intends to MUTATE `texture.frame` later.
 *   Exactly one thing does — the top bar's level fill, which is clipped by
 *   narrowing its own frame rather than by scaling the art. Pixi needs to be
 *   told, because a Sprite only subscribes to a texture's `update` event when
 *   the texture says it is dynamic, and without the subscription the sprite's
 *   BOUNDS would keep the old width while the picture changed.
 */
export async function frameTexture(frame: SpriteFrame, dynamic = false): Promise<Texture> {
  const source = await sheetSource(frame.imageUrl, frame.scale);

  // Divided by `scale` because `core/assets.ts` reports a frame's ORIGIN in
  // sheet pixels (the two lanes are packed independently, so `bar.winBox` is at
  // a different place in each sheet) while its SIZE is already logical. One
  // division turns the origin into the same units as the size.
  return new Texture({
    source,
    frame: new Rectangle(frame.x / frame.scale, frame.y / frame.scale, frame.width, frame.height),
    dynamic,
  });
}

/**
 * STEP 67 — ONE `TextureSource` PER SHEET, MADE FROM THE PICTURE THE LOADER
 * ALREADY DECODED (`core/preload.ts`), so entering the game downloads and decodes
 * nothing the cover did not (L1, L8).
 *
 * It is put in Pixi's own `Cache` under the sheet's URL, exactly where
 * `PixiAssets.load` puts what it loads, so `PixiAssets.get(url)` — which the
 * scene's over-destroy check and the reels' read-back use — answers with the same
 * source the sprites draw. `alphaMode: 'premultiply-alpha-on-upload'` and the
 * lane's `resolution` are what Pixi's own texture loader sets (`loadTextures`),
 * so a sheet looks the same whichever way it arrived.
 *
 * A sheet the loader does not hold falls back to `PixiAssets.load`, exactly as
 * before step 67 — and, since step 69 loads the slot's whole list behind its
 * cover first, says so in DEV: that is a list with a hole in it (L1).
 */
async function sheetSource(url: string, scale: number): Promise<TextureSource> {
  if (Cache.has(url)) return Cache.get<Texture>(url).source;
  const decoded = preloader.get(url);
  if (decoded !== undefined) {
    const source = new ImageSource({
      resource: decoded.image as HTMLImageElement,
      alphaMode: 'premultiply-alpha-on-upload',
      resolution: scale,
      label: url,
    });
    Cache.set(url, new Texture({ source }));
    made.add(source);
    return source;
  }
  if (import.meta.env.DEV) log.warn(`[preload] ${url} was drawn by Pixi without being preloaded — the slot's list is missing it (L1).`);
  return (await PixiAssets.load<Texture>({ src: url, data: { resolution: scale } })).source;
}

/** Every sheet source `sheetSource` made from a preloaded picture, for `uploadToGpu`. */
const made = new Set<TextureSource>();

/**
 * STEP 67 — PUT A SCENE'S PICTURES ON THE GPU BEFORE IT IS SHOWN (L1: "for Pixi,
 * its textures are uploaded to the GPU"): every sheet made from a preloaded
 * picture, including those no sprite shows yet (the blurred symbols, SPIN's other
 * faces), so the first spin uploads nothing either.
 *
 * STEP 70 (HOTFIX) — TEXTURES ONLY, NEVER THE SCENE'S ROOT. Until step 70 this
 * uploaded `[root, ...made]`, and handing prepare the root made it "upload" every
 * BitmapText in the scene: Pixi's `PrepareUpload.uploadBitmapText` calls the
 * text pipe's `initGpuText`, which builds a NEW proxy and overwrites
 * `_gpuData[renderer.uid]` without checking for one. The scene has already been
 * drawn beneath the cover, so every text HAD a proxy, and the replaced one was
 * left in the render group. The next time a text changed and the instructions
 * were rebuilt — at SPIN, when the win box's message changes — Pixi's batcher met
 * an element with no texture (`element.texture._source` of undefined), the throw
 * stopped the ticker, and the game went black (production, 2026-12-11). Texts
 * and graphics need no upload here: the scene is drawn every frame beneath the
 * cover for at least `timing.coverMinimumMs`, which puts them on the GPU the
 * ordinary way.
 *
 * Pixi v8's `renderer.prepare.upload` (installed by the import at the top) does
 * the work: it queues the items and uploads a few per frame on the ticker,
 * resolving when the last is on the GPU. A new renderer — every entry to a game
 * makes one — has nothing on the GPU, so this runs on every entry; the pictures
 * themselves are the visit's (L8) and are not downloaded or decoded again.
 */
export async function uploadToGpu(renderer: Renderer): Promise<{ readonly sheets: number; readonly bytes: number }> {
  await renderer.prepare.upload([...made]);
  // L8: what a sheet costs on the GPU, estimated as for decoded memory — its
  // pixels × 4 (RGBA, no mipmaps). Counted over the preloaded sheets; the bitmap
  // fonts' two pages (Pixi's own loader) add 2 × 1,048,576.
  let bytes = 0;
  for (const source of made) bytes += source.pixelWidth * source.pixelHeight * 4;
  return { sheets: made.size, bytes };
}

/**
 * The pack's bitmap font at one weight, loaded, AND THE NAME TO DRAW WITH.
 *
 * BY WEIGHT IN, BY NAME OUT, and the name is the manifest's own id. That is not
 * cosmetic — it is the fix for a real collision, found the first time this step
 * put two bitmap fonts on the page at once:
 *
 *   PixiJS Warning: [Cache] already has key: Poppins-bitmap
 *
 * BOTH `.fnt` FILES DECLARE `info face="Poppins"`. Pixi's bitmap-font cache
 * plugin registers a loaded font under `${asset.fontFamily}-bitmap`, taken from
 * that `face` line, so the second file to land collides with the first and
 * `fontFamily: 'Poppins'` resolves to WHICHEVER ONE WON THE RACE. Both manifest
 * entries also give `family: "Poppins"`, so the manifest cannot separate them
 * either. That is a defect in `tools/assetgen/fonts.py`, it is reported rather
 * than fixed (regenerating a font is a LAYOUT change and the ruling is the
 * owner's — see docs/steps/08-top-bar-pixi-view.md), and the warning is left in
 * the console on purpose as the thing that points at it.
 *
 * What makes the two addressable ANYWAY is that the same cache plugin also
 * registers the font under every KEY it was loaded with — the URL and any alias.
 * So loading with `alias: font.id` gives `bitmapfont.bold` and
 * `bitmapfont.medium` as usable `fontFamily` values, which is the manifest's own
 * id and is the id-not-path rule (§6.4) holding for type exactly as it does for
 * pictures. No filename is written, and nothing depends on which file won.
 *
 * IT IS DELIBERATELY NOT UNLOADED ANYWHERE. Same reason the texture sources are
 * not: `PixiAssets` caches it, it is shared by every view that draws text, and
 * the next entry to the game screen expects it to still be there. Unloading it
 * on teardown is the over-destroy failure step 06 is about, wearing a font
 * instead of a picture.
 *
 * @returns the string to put in a `BitmapText`'s `fontFamily`.
 */
export async function bitmapFontFamily(assets: Assets, weight: number): Promise<string> {
  const [font] = assets.fontsFor('bmfont').filter((f) => f.weight === weight);
  if (font === undefined) {
    throw new Error(
      `assets: no bmfont of weight ${String(weight)} in the manifest. Pixi text is ` +
        'drawn from the bitmap fonts (bitmapfont.bold 700, bitmapfont.medium 500); ' +
        'without one there is nothing to draw it with.',
    );
  }
  await PixiAssets.load({ src: font.url, alias: font.id });
  return font.id;
}
