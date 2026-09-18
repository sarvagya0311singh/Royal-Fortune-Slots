// client/src/core/assets.ts — Tier 1, kernel. The manifest, read once.
//
// Today: reads a pack manifest, picks the atlas density lane from the screen,
// fetches that lane's TexturePacker JSON, and answers frameFor(id) with
// everything a renderer needs to draw that asset. TWO PACKS go through it as of
// step 06 — the shell's (`/assets/manifest.json`) and a game's
// (`/games/<id>/assets/manifest.json`) — through one parser, because two
// parsers for one file format is how two readings of `basePath` come to exist.
// Later: the real loader — critical vs deferred lanes (§12.5), preloading and a
// progress bar. None of that is here, and step 13 did NOT bring it: that
// prediction named the wrong step. What step 13 needed was one more atlas
// through the same parser, which is one argument, not a new loader.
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

/** The shell pack's manifest. One of the two paths in the client. */
const MANIFEST_URL = '/assets/manifest.json';

/**
 * A game's asset pack, by id. The other path in the client, and the last one.
 *
 * It is a FUNCTION and not a constant because the id is not known until the
 * router has read the URL — but it is still one derivation in one place, and a
 * caller still only ever says an id. `core/` names no game and this does not
 * change that: it names the SHAPE of where a game's pack lives, the way
 * `name@2x.ext` below names the shape of a density twin.
 *
 * `encodeURIComponent` rather than the raw id. Step 05 decided the id is the
 * path verbatim with no normalisation, and that stands — escaping is not
 * normalising. It is what stops `/..%2F..%2Fetc` from being a path instead of a
 * name: an id with a slash in it becomes one ugly segment that 404s, rather
 * than a directory traversal. The dev server checks containment as well; two
 * independent guards, because this one is the client's and that one is the
 * server's.
 *
 * NOT a module import, and needs no exception to the tier lint: the pack is
 * DATA fetched at runtime over HTTP, and `games/` here is a URL segment, not a
 * module specifier. The day the client needs a game's CODE is the registry
 * moment ARCHITECTURE §14.3 describes, and it gets its own decision.
 */
export function gamePackUrl(gameId: string): string {
  return `/games/${encodeURIComponent(gameId)}/assets/manifest.json`;
}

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
  /** Optional: a pack need not have any. */
  atlases?: Record<string, { json: string; 'json@2x': string }>;
  /** Optional, and a game's pack HAS none — fonts are the shell's. */
  fonts?: ManifestFont[];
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
 * Where a pack's files live, from where its manifest lives.
 *
 * THIS USED TO BE `` `/${manifest.basePath}` ``, and it worked for exactly as
 * long as there was one pack. `basePath` is `assets/v1/` in BOTH manifests, and
 * it is relative to the PACK ROOT — the directory the pack was generated into —
 * not to the site root. The shell pack's root happens to be the site root, so
 * the two readings gave the same answer and the wrong one was invisible. The
 * game's pack root is `/games/<id>/`, where the same string would have resolved
 * to `/assets/v1/` and quietly fetched the SHELL's files.
 *
 * `../` is the whole of the fix and it is not a trick: every pack is laid out
 * as `<packRoot>/assets/manifest.json` (that is what `tools/assetgen/pack.py`
 * emits), so the manifest sits exactly one directory below its own root.
 * Resolving with the URL parser rather than by string surgery means a pack
 * nested any deeper still resolves correctly.
 */
function packBase(manifestUrl: string, basePath: string): string {
  const manifest = new URL(manifestUrl, window.location.origin);
  return new URL(`../${basePath}`, manifest).pathname;
}

/**
 * Load the SHELL pack — the manifest and its one atlas lane.
 *
 * The lane is chosen from devicePixelRatio, and this is the reason it matters:
 * the two sheets were packed INDEPENDENTLY, so `topbar.home` sits at (892, 199)
 * in shell.json and at (1752, 510) in shell@2x.json. You cannot point at the
 * big sheet with the small sheet's numbers — which is why the lane is picked
 * once, here, and every frame carries the scale it was measured in.
 */
export async function loadShellAssets(): Promise<Assets> {
  return loadPack(MANIFEST_URL, 'shell');
}

/**
 * Load ONE GAME's asset pack, by game id. Added at step 06, given an atlas at
 * step 13.
 *
 * ONE ATLAS, `symbols`, AND STEP 06's PREDICTION WAS ONE STEP OPTIMISTIC.
 * This comment used to read "the game's pack declares two — `symbols` and
 * `symbols-blur` — and BOTH ARE STEP 13's". Half of that held. `symbols` is
 * this step's: the 3 × 5 grid, the sprite pool and the masked container are
 * what make a symbol atlas worth downloading, and all three now exist.
 * **`symbols-blur` is NOT**, and the reason is in §11.4's own sentence: "for
 * motion blur, pre-render blurred symbol variants into the atlas". NOTHING
 * MOVES UNTIL STEP 16. A blur sheet loaded now is a second 2048px texture
 * downloaded, decoded and uploaded to the GPU so that nothing can draw it —
 * which is exactly the cost step 06 declined to pay early, one atlas over.
 *
 * Same shape of correction as step 05's, which recorded that
 * `eslint.config.js`'s predicted exception did not arrive when predicted. A
 * prediction that was measured is worth correcting out loud rather than quietly.
 *
 * The consequence is deliberate and loud, and it is now the SECOND asset to
 * exercise it: `frameFor('symbol.blur.pic1')` throws and names `symbols-blur`
 * as the atlas it would have been in. An atlas asset that silently returned
 * nothing would be the failure mode this whole file is written against.
 *
 * WHY `loadPack` STILL TAKES ONE ATLAS AND NOT A LIST. Two would be a guess
 * about what varies until something genuinely needs both, and step 16 is where
 * that happens. When it does, the change is this parameter and the loop below,
 * and `frameFor`'s two-answer error stays exactly as it is.
 */
export async function loadGamePack(gameId: string): Promise<Assets> {
  return loadPack(gamePackUrl(gameId), 'symbols');
}

/**
 * The one manifest parser. Both packs go through it.
 *
 * It was `loadShellAssets` alone until step 06 gave it a second caller, and it
 * was generalised then rather than earlier for the reason CLAUDE.md gives about
 * interfaces: a parameter added before a second caller exists is a guess about
 * what will vary. What actually varied turned out to be two things — WHICH
 * manifest, and WHETHER an atlas is wanted — and nothing else, which is why
 * there are two parameters and not a config object.
 *
 * @param atlasKey the atlas to load frames from, or `null` to load only the
 *   pack's standalone files. Naming an atlas the manifest does not declare is a
 *   programmer error and throws; declaring atlases and asking for none is
 *   normal, and the atlas assets are simply not registered.
 */
async function loadPack(manifestUrl: string, atlasKey: string | null): Promise<Assets> {
  const manifest = await fetchJson<Manifest>(manifestUrl);
  const base = packBase(manifestUrl, manifest.basePath);

  const scale = window.devicePixelRatio >= 2 ? 2 : 1;

  let atlas: Atlas | null = null;
  let atlasFile = '';
  if (atlasKey !== null) {
    const declared = manifest.atlases?.[atlasKey];
    if (declared === undefined) {
      throw new Error(
        `assets: ${manifestUrl} declares no atlas '${atlasKey}'. ` +
          `Declared: ${Object.keys(manifest.atlases ?? {}).join(', ') || '(none)'}`,
      );
    }
    atlasFile = scale === 2 ? declared['json@2x'] : declared.json;
    atlas = await fetchJson<Atlas>(base + atlasFile);
  }

  const frames = new Map<string, SpriteFrame>();
  const lanes = new Map<string, DensityUrls>();
  /** id → the atlas it is packed in, for every asset this pack did NOT load. */
  const unloaded = new Map<string, string>();

  for (const asset of manifest.assets) {
    if (asset.frame !== undefined) {
      // NOT LOADED, FOR EITHER OF TWO REASONS, AND THE SECOND ONE IS A BUG FIX.
      //
      // `atlas === null` — this pack was asked for no atlas at all — was the
      // only case until step 13, because step 06 loaded none and every atlas
      // asset therefore took this branch.
      //
      // **`asset.atlas !== atlasKey` IS THE ONE THAT WAS MISSING**, and loading
      // a single atlas is what exposed it. Dragon Run declares two atlases whose
      // FRAME NAMES ARE IDENTICAL — `symbols` and `symbols-blur` both contain
      // `PIC1`, `WILD` and the rest, because they are the same ten pictures
      // sharp and blurred. Without this test, every `symbol.blur.*` id looked
      // its frame name up in whichever atlas happened to be loaded and RESOLVED
      // — so `frameFor('symbol.blur.pic1')` returned the SHARP PIC1, from
      // `symbols@2x.png`, with no error anywhere.
      //
      // That is the exact failure this file exists to prevent: not a crash, a
      // confident wrong answer. It would have surfaced at step 16 as "the motion
      // blur does not look blurred", which points at the animation and not at
      // the loader. Found by step 13's own acceptance test, which required
      // `symbol.blur.pic1` to keep throwing once `symbols` was loaded.
      //
      // Remembered rather than dropped, so `frameFor` can say WHY it does not
      // have it — "not in the manifest" would be a lie, and the wrong thing to
      // go looking for.
      if (atlas === null || asset.atlas !== atlasKey) {
        unloaded.set(asset.id, asset.atlas ?? '(unnamed atlas)');
        continue;
      }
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

  // `?? []` because a GAME's pack declares no fonts at all — type is Poppins,
  // Poppins is the shell's, and a game that shipped its own would be a second
  // copy of the same four files. Absent is normal here, not an error.
  const fonts: FontEntry[] = (manifest.fonts ?? []).map((f) => ({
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
        //
        // TWO DIFFERENT ANSWERS, because they need two different fixes. "Not in
        // the manifest" is a typo. "In an atlas this pack did not load" is a
        // step boundary — asking for `symbol.pic1` before step 13 exists is a
        // reasonable thing to have done, and being told the id is unknown would
        // send you looking in the wrong file.
        const packedIn = unloaded.get(id);
        throw new Error(
          packedIn !== undefined
            ? `assets: '${id}' is packed in the '${packedIn}' atlas, which this pack ` +
              `did not load (it loaded ${atlasKey === null ? 'none' : `'${atlasKey}'`}). ` +
              'Atlas frames are loaded by whichever step needs them — `symbols` at step ' +
              '13, and `symbols-blur` at step 16, because pre-rendered blur variants ' +
              'are for MOTION (§11.4) and nothing moves until then.'
            : `assets: unknown id '${id}'. It is not in ${manifestUrl}. ` +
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
            : `assets: unknown id '${id}'. It is not in ${manifestUrl}. ` +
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
