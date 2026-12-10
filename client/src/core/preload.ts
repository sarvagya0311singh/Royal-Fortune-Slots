// client/src/core/preload.ts — Tier 1, kernel. LOAD BEFORE SHOW (the owner's
// rulings L1–L8, 2026-12-10). Step 67.
//
// Today: the session's picture loader. Given a list of picture URLs on the
// CURRENT density lane (built from the manifest by `listFor` below), it downloads
// each one, counting bytes as they arrive where the server says the size, DECODES
// it, and keeps it for the rest of the visit (L8: a session cache keyed by URL),
// so a second screen that needs the same sheet needs no download and no decode.
// It reports one number per request, 0 … 1, that never goes backwards and reaches
// 1 only after the last decode (L3); it retries a failed file twice and then says
// which files failed (L7); and a later request can jump the queue (L4's popup
// that waits). Later: steps 68 and 69 put a cover and a bar in front of it (the
// opening cover; the slot's cover) and the popups wait on it.
//
// WHY THE KERNEL. Its callers are in three folders — `main.ts`'s opening cover,
// `game/`'s slot cover, `ui/`'s popups — and its one input is the manifest, which
// is the kernel's (`core/assets.ts`). It names no game and no screen: a list is
// built by whoever knows which ids a screen draws. NO DOM TREE: it uses `fetch`,
// `Blob`, `URL.createObjectURL` and an `Image` that is never put in the page
// (only so the browser decodes it), all of them reached through `PreloadDeps`, so
// the tests replace them and run in Node.
//
// WHY A BLOB ADDRESS (`paintUrl`). A picture downloaded by `fetch` is in memory
// here, but a CSS `url("/assets/v1/kit.png")` would ask the network again — and
// with DevTools' cache disabled (the proof's own condition) it WOULD download it
// again, the very "pieces" L1 forbids. So every painter paints the in-memory copy
// instead: `URL.createObjectURL(blob)` gives it an address, `Image.decode()`
// decodes it under that address, and `ui/domAssets.ts` and `ui/pixiAssets.ts` ask
// `paintUrl(url)` before drawing. Nothing is ever downloaded twice, whatever the
// cache does.
import type { Assets } from './assets';
import { timing } from './timing';

/** One decoded picture, kept for the visit. */
export interface Decoded {
  /** The address it was downloaded from (the manifest's, the lane's). */
  readonly url: string;
  /** The in-memory address every painter uses (a `blob:` URL in a browser). */
  readonly paintUrl: string;
  /** The decoded picture: an `HTMLImageElement` in a browser (Pixi uploads it). */
  readonly image: unknown;
  /** Its size in pixels, from the decoder. */
  readonly width: number;
  readonly height: number;
  /** Bytes downloaded. */
  readonly bytes: number;
}

/** What the loader needs from the browser. Replaced by the tests. */
export interface PreloadDeps {
  fetch(url: string): Promise<Response>;
  /** Decode a downloaded picture; resolve only when it is decoded. */
  decode(blob: Blob, url: string): Promise<{ paintUrl: string; image: unknown; width: number; height: number }>;
  /** Wait between attempts. */
  wait(ms: number): Promise<void>;
}

/** The browser's own: `fetch`, a blob address, `Image.decode()`. */
export const browserDeps: PreloadDeps = {
  fetch: (url) => fetch(url),
  async decode(blob) {
    const paintUrl = URL.createObjectURL(blob);
    const image = new Image();
    image.src = paintUrl;
    try {
      // `decode()` resolves when the picture is DECODED, not merely downloaded
      // (HTML's own definition), which is L1's word.
      await image.decode();
    } catch (error) {
      URL.revokeObjectURL(paintUrl);
      throw error;
    }
    return { paintUrl, image, width: image.naturalWidth, height: image.naturalHeight };
  },
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/** A request that ended with files that could not be loaded (L7). */
export class PreloadFailure extends Error {
  readonly failed: readonly string[];
  constructor(failed: readonly string[], causes: readonly string[]) {
    super(`preload: ${String(failed.length)} file(s) could not be loaded after ${String(1 + timing.preloadRetryMs.length)} attempts each:\n` + causes.map((c) => `  ${c}`).join('\n'));
    this.name = 'PreloadFailure';
    this.failed = failed;
  }
}

/** One request: a list of URLs, its progress, and when it is done. */
export interface PreloadJob {
  /** Resolves when every file is decoded; rejects with a `PreloadFailure` naming the failed ones. */
  readonly done: Promise<void>;
  /** 0 … 1, never backwards; exactly 1 only after the last decode. */
  progress(): number;
}

export interface PreloadOptions {
  /** Called whenever the progress moves (never with a smaller number). */
  readonly onProgress?: (fraction: number) => void;
  /** Jump the queue: this request's files start before any waiting file (L4). */
  readonly urgent?: boolean;
}

export interface Preloader {
  load(urls: readonly string[], options?: PreloadOptions): PreloadJob;
  /** The decoded picture for a URL, if this visit has one. */
  get(url: string): Decoded | undefined;
  /** The address to paint a URL with: the in-memory copy if there is one, else the URL itself. */
  paintUrl(url: string): string;
  /**
   * STEP 68: call `paint` with the decoded picture the moment this visit has it
   * — at once if it already does. It NEVER fetches: a picture is loaded only
   * because a screen's or a popup's list asked for it (L4's order). It is called
   * synchronously as the picture enters the cache, BEFORE any request's `done`
   * resolves, so a screen revealed on `done` is already painted.
   */
  whenDecoded(url: string, paint: (decoded: Decoded) => void): void;
  /** What is kept, for L8's memory statement. */
  stats(): { files: number; bytes: number; decodedBytes: number };
  /** DEV: the order files STARTED downloading, for the queue-jump proof. */
  startedOrder(): readonly string[];
}

/** How many files download at once. Few enough that an urgent file gets the next free place. */
export const PRELOAD_CONCURRENCY = 4;

/** Below this a request's bar may go while any file is still being decoded. */
const BEFORE_LAST_DECODE = 0.99;

interface Task {
  readonly url: string;
  /** Bytes so far on the current attempt, and the declared size (null: not said). */
  loaded: number;
  total: number | null;
  decoded: boolean;
  failed: boolean;
  started: boolean;
  readonly settled: Promise<void>;
  /** Everyone watching this file's bytes. */
  readonly watchers: Set<() => void>;
}

export function createPreloader(deps: PreloadDeps = browserDeps): Preloader {
  /** L8: the visit's decoded pictures, by URL. */
  const cache = new Map<string, Decoded>();
  /** Files queued or downloading. A failed file leaves this map, so a retry starts it again. */
  const tasks = new Map<string, Task>();
  const queue: Task[] = [];
  const causes = new Map<string, string>();
  /** Painters waiting for a picture (step 68), by URL. */
  const painters = new Map<string, ((decoded: Decoded) => void)[]>();
  const started: string[] = [];
  let active = 0;

  const pump = (): void => {
    while (active < PRELOAD_CONCURRENCY && queue.length > 0) {
      const task = queue.shift() as Task;
      active += 1;
      task.started = true;
      started.push(task.url);
      void run(task).finally(() => {
        active -= 1;
        pump();
      });
    }
  };

  const notify = (task: Task): void => {
    for (const watch of task.watchers) watch();
  };

  async function attempt(task: Task): Promise<Decoded> {
    task.loaded = 0;
    task.total = null;
    notify(task);
    const response = await deps.fetch(task.url);
    if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
    // Step 01's finding: an unknown path answers 200 with index.html. A picture
    // that is HTML is a missing file, said as one.
    const type = response.headers.get('content-type') ?? '';
    if (type.startsWith('text/html')) throw new Error('returned HTML, not a picture (the file is missing)');
    // BYTES WHERE THE SIZE IS KNOWN (L3). A compressed body's Content-Length is
    // the compressed size, not what the reader counts, so it is not used.
    const length = Number(response.headers.get('content-length'));
    const encoding = response.headers.get('content-encoding');
    task.total = Number.isFinite(length) && length > 0 && (encoding === null || encoding === 'identity') ? length : null;
    const chunks: Uint8Array[] = [];
    if (response.body === null) {
      const whole = new Uint8Array(await response.arrayBuffer());
      chunks.push(whole);
      task.loaded = whole.byteLength;
      notify(task);
    } else {
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        task.loaded += value.byteLength;
        notify(task);
      }
    }
    const blob = new Blob(chunks as BlobPart[], { type });
    const picture = await deps.decode(blob, task.url);
    return { url: task.url, ...picture, bytes: task.loaded };
  }

  async function run(task: Task): Promise<void> {
    const waits = timing.preloadRetryMs;
    for (let n = 0; ; n++) {
      try {
        const decoded = await attempt(task);
        cache.set(task.url, decoded);
        causes.delete(task.url);
        const waiting = painters.get(task.url) ?? [];
        painters.delete(task.url);
        for (const paint of waiting) paint(decoded);
        task.decoded = true;
        tasks.delete(task.url);
        notify(task);
        return;
      } catch (error) {
        const why = error instanceof Error ? error.message : String(error);
        if (n >= waits.length) {
          causes.set(task.url, `${task.url}: ${why}`);
          task.failed = true;
          // Out of the map: the next request for this URL starts it afresh (L7:
          // a tap retries only what failed — everything else is in `cache`).
          tasks.delete(task.url);
          notify(task);
          return;
        }
        await deps.wait(waits[n]);
      }
    }
  }

  function taskFor(url: string): Task {
    const existing = tasks.get(url);
    if (existing !== undefined) return existing;
    let settle!: () => void;
    const settled = new Promise<void>((resolve) => {
      settle = resolve;
    });
    const task: Task = { url, loaded: 0, total: null, decoded: false, failed: false, started: false, settled, watchers: new Set() };
    task.watchers.add(() => {
      if (task.decoded || task.failed) settle();
    });
    tasks.set(url, task);
    queue.push(task);
    return task;
  }

  function load(urls: readonly string[], options: PreloadOptions = {}): PreloadJob {
    const unique = [...new Set(urls)];
    const urgent = options.urgent === true;
    // Files this visit already holds are done before anything is asked.
    const mine = unique.filter((url) => !cache.has(url)).map((url) => taskFor(url));
    // L4: an URGENT request's files not yet started go to the FRONT of the queue,
    // IN THE REQUEST'S OWN ORDER (step 69: the slot's splash is named first so the
    // cover can show it first; putting each at the front one by one reversed them).
    if (urgent) {
      const waiting = mine.filter((t) => !t.started);
      for (const t of waiting) queue.splice(queue.indexOf(t), 1);
      queue.unshift(...waiting);
    }
    // A FIXED denominator: the number of files, decided now. Each file's share
    // is then filled by its bytes (see `fraction`), so the bar is by bytes where
    // the sizes are known and by files where they are not.
    const count = unique.length;
    const already = count - mine.length;
    let shown = count === 0 || mine.length === 0 ? 1 : 0;
    let finished = mine.length === 0;

    const fraction = (): number => {
      if (finished) return 1;
      // L3, BY BYTES WHERE THE SIZE IS KNOWN: the files whose size the server
      // said are weighed by it; a file whose size is not (yet) known is weighed
      // as the average of the known ones; if none is known, by files.
      const known = mine.filter((t) => t.total !== null);
      const average = known.length === 0 ? null : known.reduce((s, t) => s + (t.total as number), 0) / known.length;
      if (average === null) {
        const done = mine.filter((t) => t.decoded).length;
        return (already + done) / count;
      }
      let have = already * average;
      let want = already * average;
      for (const t of mine) {
        const size = t.total ?? average;
        want += size;
        have += t.decoded ? size : t.total === null ? 0 : Math.min(t.loaded, size);
      }
      return have / want;
    };

    const changed = (): void => {
      if (finished) return;
      // NEVER BACKWARDS (L3): a retry restarts a file's bytes from 0, and a newly
      // known size changes the weights; the bar keeps the highest it has shown.
      // NOT THE END BEFORE THE LAST DECODE: capped below 1 until every file is
      // decoded, which `done` below sets.
      const next = Math.min(BEFORE_LAST_DECODE, fraction());
      if (next > shown) {
        shown = next;
        options.onProgress?.(shown);
      }
    };
    for (const t of mine) t.watchers.add(changed);

    pump();

    const done = Promise.all(mine.map((t) => t.settled)).then(() => {
      for (const t of mine) t.watchers.delete(changed);
      const failed = mine.filter((t) => !t.decoded).map((t) => t.url);
      if (failed.length > 0) throw new PreloadFailure(failed, failed.map((u) => causes.get(u) ?? u));
      finished = true;
      shown = 1;
      options.onProgress?.(1);
    });
    // A failure is the caller's to handle WHEN IT AWAITS `done`, which may be
    // after the failure happened (a cover awaits it after its hold): marked as
    // handled here so the browser does not report it as unhandled in between.
    done.catch(() => {});

    return {
      done,
      progress: () => shown,
    };
  }

  return {
    load,
    get: (url) => cache.get(url),
    paintUrl: (url) => cache.get(url)?.paintUrl ?? url,
    whenDecoded(url, paint) {
      const decoded = cache.get(url);
      if (decoded !== undefined) {
        paint(decoded);
        return;
      }
      const list = painters.get(url) ?? [];
      list.push(paint);
      painters.set(url, list);
    },
    stats() {
      let bytes = 0;
      let decodedBytes = 0;
      for (const d of cache.values()) {
        bytes += d.bytes;
        // L8's estimate: width × height × 4 bytes (RGBA) per decoded picture.
        decodedBytes += d.width * d.height * 4;
      }
      return { files: cache.size, bytes, decodedBytes };
    },
    startedOrder: () => started,
  };
}

/**
 * THE VISIT'S LOADER — one for the page, like the session (`core/session.ts`).
 * Every screen and popup asks this one, so a sheet two of them draw is fetched
 * and decoded once.
 */
export const preloader: Preloader = createPreloader();

/**
 * A SCREEN'S LIST, FROM THE MANIFEST: the files a set of ids is drawn from —
 * each atlas sheet once, however many of its frames are named, and each loose
 * file — on the lane `core/assets.ts` chose, in the order first named, with no
 * duplicate. An id the manifest does not hold (or holds in an atlas this pack did
 * not open) throws, by `frameFor`'s own message: a list with a hole in it is a
 * screen that would appear in pieces.
 */
export function listFor(assets: Pick<Assets, 'frameFor'>, ids: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const url = assets.frameFor(id).imageUrl;
    if (!out.includes(url)) out.push(url);
  }
  return out;
}

/** Every id of a pack that starts with one of `prefixes` (the popups' and screens' families). */
export function idsWithPrefix(assets: Pick<Assets, 'ids'>, prefixes: readonly string[]): string[] {
  return assets.ids().filter((id) => prefixes.some((p) => id.startsWith(p)));
}
