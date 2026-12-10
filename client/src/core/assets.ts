// client/src/core/assets.ts — Tier 1, kernel. The manifest, read once.
//
// Today: reads a pack manifest, picks the atlas density lane from the screen,
// fetches that lane's TexturePacker JSON for each atlas it was asked for (a
// LIST as of step 16 — the game's pack now opens `symbols` and `symbols-blur`
// together), and answers frameFor(id) with everything a renderer needs to draw
// that asset. TWO PACKS go through it as of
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
  /**
   * STEP 67: every id this pack can draw (its loose files and the frames of the
   * atlases it opened), in manifest order. The loader's lists are built from it
   * (`core/preload.ts`'s `idsWithPrefix`): a screen names the FAMILIES it draws
   * (`topbar.`, `lobby.`), and a new id in a family is in its list with no edit.
   */
  ids(): readonly string[];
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
  // STEP 47: and `kit` — the platform's popup and button kit, its own sheet.
  // Its small JSON is fetched here; its IMAGE only when a kit element is first
  // painted (the profile panel), so the lobby's first load pays nothing for it.
  // STEP 52: and `kit2` (step 51's sheet: the popups' icons, the credit glow, the avatars).
  return loadPack(MANIFEST_URL, ['shell', 'kit', 'kit2', 'kit3']);
}

/**
 * Load ONE GAME's asset pack, by game id. Added at step 06, given one atlas at
 * step 13, and BOTH of them at step 16.
 *
 * TWO ATLASES NOW, AND STEP 16 IS THE STEP STEP 13 SAID IT WOULD BE. Step 13
 * loaded `symbols` alone and wrote down why `symbols-blur` was not coming with
 * it, in §11.4's own words: "for motion blur, pre-render blurred symbol
 * variants into the atlas" — for MOTION, and nothing moved until now. A blur
 * sheet loaded at step 13 would have been a second 2048px texture downloaded,
 * decoded and uploaded to the GPU so that nothing could draw it. Something can
 * draw it now: `ReelView` holds twenty textures, ten sharp and ten blurred, and
 * swaps between them at `timing.reel.blurAbove`.
 *
 * THE COST, STATED RATHER THAN WAVED AT. This is a real second download on
 * entering a game and it is now paid on every entry, including the entries
 * where the player never presses spin. It is paid HERE, at boot, rather than
 * lazily at the first press, because a texture that uploads to the GPU mid-spin
 * is a frame drop at the exact moment the player is looking at the reels.
 * §12.5's critical/deferred lanes are the real answer and they do not exist yet.
 *
 * WHAT STEP 13 DECLINED TO GUESS, AND WHY IT IS NOW SAFE. `loadPack` took ONE
 * atlas and step 13 wrote: "Two would be a guess about what varies until
 * something genuinely needs both, and step 16 is where that happens." The list
 * below is that change and nothing more — one parameter and one loop. The
 * interesting part is what did NOT change: `frameFor`'s two-answer error, and
 * the `asset.atlas` test that decides which sheet an id resolves against, which
 * matters more now than it did when it was written. See the guard's own note.
 */
export async function loadGamePack(gameId: string): Promise<Assets> {
  // STEP 66: and `symbols-thumb` (step 65), the paytable's pictures. Only its small
  // JSON is fetched here; its IMAGE is fetched by the browser when the paytable
  // first paints a thumb (CSS), and Pixi never loads it.
  return loadPack(gamePackUrl(gameId), ['symbols', 'symbols-blur', 'symbols-thumb']);
}

/**
 * STEP 39 — a game's pack WITHOUT its atlases: the manifest JSON and nothing
 * else, so its LOOSE files (the lobby key art `lobby.hero.<id>`, the background,
 * the frame) can be drawn by the DOM. The lobby calls this for the featured
 * game. It fetches ONE small JSON file and no image — the image is fetched by
 * the browser when CSS paints it — and, like everything in this file, imports
 * nothing: the lobby still never touches a renderer (§6.1, step 03).
 *
 * Its own export rather than `loadGamePack` with a parameter, for the reason
 * `loadPack`'s two parameters exist: the GAME screen needs the atlases and the
 * lobby must not pay for them (two atlas JSONs it would never read).
 */
export async function loadGameArt(gameId: string): Promise<Assets> {
  return loadPack(gamePackUrl(gameId), []);
}

/**
 * The one manifest parser. Both packs go through it.
 *
 * It was `loadShellAssets` alone until step 06 gave it a second caller, and it
 * was generalised then rather than earlier for the reason CLAUDE.md gives about
 * interfaces: a parameter added before a second caller exists is a guess about
 * what will vary. What actually varied turned out to be two things — WHICH
 * manifest, and WHICH atlases are wanted — and nothing else, which is why there
 * are two parameters and not a config object.
 *
 * THE SECOND PARAMETER BECAME A LIST AT STEP 16, and the ordering of that is
 * the point rather than a detail. `string | null` was right for as long as
 * nothing needed two; step 13 wrote down that it was waiting for a real second
 * case and named the step it expected one. The list is three lines of change
 * because the loop below was already testing `asset.atlas` per asset rather
 * than assuming every atlas asset belonged to the one sheet that happened to be
 * open — so "which atlases" was already a per-asset question and only the
 * ANSWER had to grow.
 *
 * @param atlasKeys the atlases to load frames from. Empty loads only the pack's
 *   standalone files. Naming an atlas the manifest does not declare is a
 *   programmer error and throws; declaring atlases and asking for none of them
 *   is normal, and those assets are simply not registered.
 */
async function loadPack(
  manifestUrl: string,
  atlasKeys: readonly string[],
): Promise<Assets> {
  const manifest = await fetchJson<Manifest>(manifestUrl);
  const base = packBase(manifestUrl, manifest.basePath);

  const scale = window.devicePixelRatio >= 2 ? 2 : 1;

  // Atlas key → the parsed sheet, and the file it came from for the error
  // messages. A MAP AND NOT A SINGLE VALUE is the whole of step 16's change
  // here: an id now resolves against the sheet its own manifest entry names,
  // rather than against whichever sheet the pack happened to open.
  //
  // FETCHED IN PARALLEL. Two sequential awaits would add one round trip to
  // entering a game for no reason; neither file depends on the other.
  const atlases = new Map<string, Atlas>();
  const atlasFiles = new Map<string, string>();
  await Promise.all(
    atlasKeys.map(async (atlasKey) => {
      const declared = manifest.atlases?.[atlasKey];
      if (declared === undefined) {
        throw new Error(
          `assets: ${manifestUrl} declares no atlas '${atlasKey}'. ` +
            `Declared: ${Object.keys(manifest.atlases ?? {}).join(', ') || '(none)'}`,
        );
      }
      const atlasFile = scale === 2 ? declared['json@2x'] : declared.json;
      atlasFiles.set(atlasKey, atlasFile);
      atlases.set(atlasKey, await fetchJson<Atlas>(base + atlasFile));
    }),
  );

  const frames = new Map<string, SpriteFrame>();
  const lanes = new Map<string, DensityUrls>();
  /** id → the atlas it is packed in, for every asset this pack did NOT load. */
  const unloaded = new Map<string, string>();

  for (const asset of manifest.assets) {
    if (asset.frame !== undefined) {
      // THE ASSET'S OWN ATLAS, LOOKED UP BY NAME — AND AT STEP 16 THIS STOPPED
      // BEING A GUARD AND BECAME THE ROUTING.
      //
      // Step 13 loaded ONE atlas and this line read `asset.atlas !== atlasKey`,
      // a test that skipped assets belonging to the other sheet. It was a BUG
      // FIX: Synth Run declares two atlases whose FRAME NAMES ARE IDENTICAL —
      // `symbols` and `symbols-blur` both contain `PIC1`, `WILD` and the rest,
      // because they are the same ten pictures sharp and blurred. Without that
      // test, every `symbol.blur.*` id looked its frame name up in whichever
      // atlas happened to be loaded and RESOLVED — so
      // `frameFor('symbol.blur.pic1')` returned the SHARP PIC1, from
      // `symbols@2x.png`, with no error anywhere.
      //
      // **NOW THAT BOTH SHEETS ARE OPEN, THAT BUG WOULD BE INVISIBLE RATHER
      // THAN MERELY WRONG.** With one sheet loaded, the wrong answer at least
      // had a chance of looking odd. With two, a `Map.get` on a frame name
      // alone would hand back whichever sheet was inserted last, silently and
      // consistently, and the only symptom would be "the motion blur does not
      // look blurred" — which points at the animation, not at the loader. The
      // test step 13 wrote to keep `symbol.blur.pic1` THROWING is the same test
      // that now keeps it resolving to the right sheet, and step 16's test H is
      // that test run in the configuration it was written for.
      //
      // An asset whose atlas was not asked for is REMEMBERED rather than
      // dropped, so `frameFor` can say WHY it does not have it — "not in the
      // manifest" would be a lie, and the wrong thing to go looking for.
      const atlasKey = asset.atlas;
      const atlas = atlasKey === undefined ? undefined : atlases.get(atlasKey);
      if (atlas === undefined) {
        unloaded.set(asset.id, atlasKey ?? '(unnamed atlas)');
        continue;
      }
      const packed = atlas.frames[asset.frame];
      if (packed === undefined) {
        throw new Error(
          `assets: manifest id '${asset.id}' names frame '${asset.frame}', ` +
            `which is not in ${atlasFiles.get(atlasKey ?? '') ?? '(unknown file)'}.`,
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
              `did not load (it loaded ${
                atlasKeys.length === 0 ? 'none' : atlasKeys.map((k) => `'${k}'`).join(', ')
              }). Atlas frames are loaded by whichever step needs them — \`symbols\` at ` +
              'step 13, and `symbols-blur` at step 16, because pre-rendered blur ' +
              'variants are for MOTION (§11.4) and nothing moved until then.'
            : `assets: unknown id '${id}'. It is not in ${manifestUrl}. ` +
              `Known ids: ${[...frames.keys()].sort().join(', ')}`,
        );
      }
      return frame;
    },
    hasFrame(id: string): boolean {
      return frames.has(id);
    },
    ids(): readonly string[] {
      return [...frames.keys()];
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
