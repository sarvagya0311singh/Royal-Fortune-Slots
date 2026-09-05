// client/src/core/assets.ts — Tier 1, kernel. The manifest, read once.
//
// Today: fetches assets/manifest.json, picks the atlas density lane from the
// screen, fetches that lane's TexturePacker JSON, and answers frameFor(id) with
// everything a renderer needs to draw that asset. Later: step 13 replaces this
// with the real loader — critical vs deferred lanes (§12.5), preloading and a
// progress bar. None of that is here.
//
// It is kernel and renderer-agnostic ON PURPOSE. It returns frame rectangles,
// not CSS: the DOM view turns those into background-position (ui/domAssets.ts),
// and step 08's Pixi view will turn the same numbers into textures. If this
// file returned CSS, the Pixi view would have to import DOM code to read the
// manifest.
//
// The rule it enforces: NOTHING IS LOADED BY PATH, only by id (§6.4). The one
// exception is the single bootstrap path below — something has to know where
// the manifest itself lives.

/** The one path in the client. Everything else is an id. */
const MANIFEST_URL = '/assets/manifest.json';

/** What a renderer needs to draw one asset. */
export interface SpriteFrame {
  /** Resolved URL of the sheet (or of a standalone file). */
  readonly imageUrl: string;
  /** Frame origin within the sheet, in SHEET pixels. */
  readonly x: number;
  readonly y: number;
  /** Sheet dimensions, in SHEET pixels. */
  readonly sheetWidth: number;
  readonly sheetHeight: number;
  /** Sheet pixels per logical pixel: 1 for the @1x lane, 2 for @2x. */
  readonly scale: number;
  /** The asset's size in LOGICAL pixels, from the manifest. Never scaled. */
  readonly width: number;
  readonly height: number;
  /** [0,0] top-left … [0.5,0.5] centre … from the manifest. */
  readonly anchor: readonly [number, number];
}

/**
 * Both density lanes of one STANDALONE (non-atlas) asset.
 *
 * Everywhere else in the client the lane is chosen once, in JS, at load. A
 * loose background is the one case where it is better to let the BROWSER
 * choose, with CSS image-set(): the browser re-evaluates on a devicePixelRatio
 * change, and step 01 measured that browser zoom changes devicePixelRatio. A
 * lane picked in JS at boot goes stale when the player zooms; image-set() does
 * not. It also means a 1x display never downloads the 2x file.
 */
export interface DensityUrls {
  /** The @1x file. */
  readonly x1: string;
  /** The @2x file, by the pack's `name@2x.ext` convention. */
  readonly x2: string;
  /** Logical size, from the manifest. The image is painted at this size. */
  readonly width: number;
  readonly height: number;
}

export interface FontEntry {
  readonly id: string;
  readonly url: string;
  readonly family: string;
  readonly weight: number;
  readonly format: string;
}

export interface Assets {
  /** Which density lane was chosen. Exposed so a view can report it. */
  readonly scale: number;
  frameFor(id: string): SpriteFrame;
  /**
   * Is this id in the loaded manifest at all?
   *
   * Needed because "absent" and "wrong" are different answers. The layout audit
   * checks reserved regions against their art, and a region whose art lives in
   * a pack the client has not loaded yet (the game's hero, until step 12) must
   * be skipped rather than reported — asking frameFor and catching its throw
   * would turn a normal condition into exception handling.
   */
  hasFrame(id: string): boolean;
  /** Both lanes of a standalone asset, for CSS image-set(). Throws for an atlas id. */
  densityUrlsFor(id: string): DensityUrls;
  fontsFor(format: string): readonly FontEntry[];
}

// ---------------------------------------------------------------------------
// Shapes of the two JSON files. Declared, not inferred, so a manifest that
// changes shape fails here rather than as `undefined` three files away.
// ---------------------------------------------------------------------------

interface ManifestAsset {
  id: string;
  w: number;
  h: number;
  anchor: [number, number];
  atlas?: string;
  frame?: string;
  path?: string;
}
interface ManifestFont {
  id: string;
  path: string;
  format: string;
  family: string;
  weight: number;
}
interface Manifest {
  basePath: string;
  atlases: Record<string, { json: string; 'json@2x': string }>;
  fonts: ManifestFont[];
  assets: ManifestAsset[];
}
interface AtlasFrame {
  frame: { x: number; y: number; w: number; h: number };
}
interface Atlas {
  frames: Record<string, AtlasFrame>;
  meta: { image: string; size: { w: number; h: number }; scale: string | number };
}

/**
 * Fetch and parse JSON, failing loudly in the one way this project has already
 * been bitten by.
 *
 * Step 01 measured it: a missing file under public/ does NOT return 404. Vite's
 * SPA fallback returns HTTP 200 with index.html, in both dev and the built
 * site. So `response.ok` proves nothing about whether the file exists, and
 * JSON.parse of an HTML page throws "Unexpected token '<'", which names neither
 * the file nor the real problem. This turns that into a sentence.
 */
async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`assets: ${url} returned HTTP ${String(response.status)}.`);
  }
  const text = await response.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    const looksLikeHtml = text.trimStart().startsWith('<');
    throw new Error(
      looksLikeHtml
        ? `assets: ${url} returned HTML, not JSON — the file is almost certainly ` +
          'missing. The dev server and the built site both answer an unknown path ' +
          'with index.html and HTTP 200, so a typo in a filename looks like success.'
        : `assets: ${url} is not valid JSON.`,
    );
  }
}

/**
 * Load the shell manifest and one atlas lane.
 *
 * The lane is chosen from devicePixelRatio, and this is the reason it matters:
 * the two sheets were packed INDEPENDENTLY, so `topbar.home` sits at (892, 199)
 * in shell.json and at (1752, 510) in shell@2x.json. You cannot point at the
 * big sheet with the small sheet's numbers — which is why the lane is picked
 * once, here, and every frame carries the scale it was measured in.
 */
export async function loadShellAssets(): Promise<Assets> {
  const manifest = await fetchJson<Manifest>(MANIFEST_URL);
  const base = `/${manifest.basePath}`;

  const scale = window.devicePixelRatio >= 2 ? 2 : 1;
  const atlasFile = scale === 2 ? manifest.atlases.shell['json@2x'] : manifest.atlases.shell.json;
  const atlas = await fetchJson<Atlas>(base + atlasFile);

  const frames = new Map<string, SpriteFrame>();
  const lanes = new Map<string, DensityUrls>();

  for (const asset of manifest.assets) {
    if (asset.frame !== undefined) {
      const packed = atlas.frames[asset.frame];
      if (packed === undefined) {
        throw new Error(
          `assets: manifest id '${asset.id}' names frame '${asset.frame}', ` +
            `which is not in ${atlasFile}.`,
        );
      }
      frames.set(asset.id, {
        imageUrl: base + atlas.meta.image,
        x: packed.frame.x,
        y: packed.frame.y,
        sheetWidth: atlas.meta.size.w,
        sheetHeight: atlas.meta.size.h,
        scale,
        width: asset.w,
        height: asset.h,
        anchor: asset.anchor,
      });
    } else if (asset.path !== undefined) {
      // A standalone file, not in the atlas — topbar.bg is the only one on the
      // bar. Its density twin follows the pack's `name@2x.ext` convention.
      // This is the single place a filename is DERIVED rather than read; the
      // caller still only ever says an id.
      const at2x = asset.path.replace(/(\.[^.]+)$/, '@2x$1');
      const file = scale === 2 ? at2x : asset.path;
      // Both lanes, for the callers that want the browser to choose rather
      // than take the one this module picked. Same derivation, one place.
      lanes.set(asset.id, {
        x1: base + asset.path,
        x2: base + at2x,
        width: asset.w,
        height: asset.h,
      });
      frames.set(asset.id, {
        imageUrl: base + file,
        x: 0,
        y: 0,
        // Treated as a one-frame sheet, so there is one code path downstream.
        sheetWidth: asset.w * scale,
        sheetHeight: asset.h * scale,
        scale,
        width: asset.w,
        height: asset.h,
        anchor: asset.anchor,
      });
    }
  }

  const fonts: FontEntry[] = manifest.fonts.map((f) => ({
    id: f.id,
    url: base + f.path,
    family: f.family,
    weight: f.weight,
    format: f.format,
  }));

  return {
    scale,
    frameFor(id: string): SpriteFrame {
      const frame = frames.get(id);
      if (frame === undefined) {
        // Loudly, and naming the id. Rendering nothing is the failure mode this
        // project cannot afford: with the SPA fallback returning 200 for
        // anything, a silent miss looks exactly like success.
        throw new Error(
          `assets: unknown id '${id}'. It is not in ${MANIFEST_URL}. ` +
            `Known ids: ${[...frames.keys()].sort().join(', ')}`,
        );
      }
      return frame;
    },
    hasFrame(id: string): boolean {
      return frames.has(id);
    },
    densityUrlsFor(id: string): DensityUrls {
      const urls = lanes.get(id);
      if (urls === undefined) {
        // Two different failures, one message each, because they need
        // different fixes: a typo needs correcting, an atlas id needs a
        // different function.
        throw new Error(
          frames.has(id)
            ? `assets: '${id}' is packed in an atlas and has no standalone file, ` +
              'so it has no density lanes. Use frameFor() for an atlas asset.'
            : `assets: unknown id '${id}'. It is not in ${MANIFEST_URL}. ` +
              `Standalone ids: ${[...lanes.keys()].sort().join(', ')}`,
        );
      }
      return urls;
    },
    fontsFor(format: string): readonly FontEntry[] {
      return fonts.filter((f) => f.format === format);
    },
  };
}
