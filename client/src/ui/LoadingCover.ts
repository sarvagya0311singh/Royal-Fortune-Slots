// client/src/ui/LoadingCover.ts — A LOADING COVER: what the player sees while a
// screen's pictures are downloaded and decoded beneath it (the owner's L1–L3,
// L7). Step 68.
//
// Today: the OPENING cover (`main.ts`): the shared cover made opaque, a title
// (live text), and the progress bar at the bottom — `ui.loading.track` with
// `ui.loading.fill` CLIPPED over it from the left (never stretched), as the top
// bar's level fill is. It follows one load (`until`): the bar shows the load's
// bytes, never backwards; a failure after the loader's retries shows COULD NOT
// LOAD · TAP TO RETRY (live) and a tap asks again (the loader re-downloads only
// what failed); and it stays for at least `timing.coverMinimumMs` (L2) however
// fast the load was. Then the screen beneath is revealed in ONE frame (`reveal`).
// STEP 69: the SLOT's cover (`game/GameScreen.ts`) is the same cover with the
// game's full-screen splash behind the bar (`setSplash`, L5/L6): it starts dark
// and the splash fades in (a short fade) the moment its picture is decoded; and
// its hold is separate (`hold`), because the slot's Pixi upload comes between
// the load and L2.
//
// WHY ITS OWN FILE, beside the popups: it is an overlay like them (made by
// `cover.ts`, so the standing rule holds) but it is not a popup — nothing is
// pressed on it except the retry, and it belongs to a screen's LOADING, not to a
// moment in play. Two covers (opening, slot) share it, so it is written once.
import type { Assets } from '../core/assets';
import { loadingCover as box } from '../core/layout';
import { log } from '../core/log';
import type { PreloadJob } from '../core/preload';
import { holdCover } from '../core/coverSequence';
import { createCover } from './cover';
import { applyBackground, applySprite } from './domAssets';
import { preloader } from '../core/preload';
import { createLine, LAYER, TEXT } from './Panel';

/** STEP 69: L6's "a short fade" for a splash that arrives after the cover is up. */
export const SPLASH_FADE_MS = 200;

/** The words of L7, exactly. */
export const RETRY_MESSAGE = 'COULD NOT LOAD · TAP TO RETRY';

export interface LoadingCover {
  /** Show it now: opaque, the bar empty. Starts L2's clock. */
  show(): void;
  /**
   * Follow a load until the screen beneath may be shown: `load` is called with
   * the bar's progress callback and returns the loader's job; on a failure it is
   * called AGAIN after the player's tap (L7). Resolves once the load is done AND
   * the cover has been up for `timing.coverMinimumMs` (L2).
   */
  until(load: (onProgress: (fraction: number) => void) => PreloadJob, options?: { readonly hold?: boolean }): Promise<void>;
  /** STEP 69: L2's wait alone (for a cover whose `until` was told not to hold). */
  hold(): Promise<void>;
  /**
   * STEP 69 (L6): the game's splash, full screen behind the bar. Painted when its
   * picture is decoded, faded in over `SPLASH_FADE_MS`; dark until then.
   */
  setSplash(art: Assets, id: string): void;
  /** Take the cover away in one frame. */
  reveal(): void;
  /** For the proofs: shown, the bar's fraction, whether it says COULD NOT LOAD, how long it has been up. */
  read(): { readonly shown: boolean; readonly progress: number; readonly failed: boolean; readonly upForMs: number };
  /** The cover's root (step 69 puts the splash in it). */
  readonly root: HTMLElement;
}

export function createLoadingCover(mount: HTMLElement, assets: Assets, options: { readonly name: string; readonly title?: string }): LoadingCover {
  const root = createCover(mount, options.name, LAYER.loading, { opaque: true });

  if (options.title !== undefined) createLine(root, box.title, box.type.title, 'center', options.title, TEXT.title);

  const place = (el: HTMLElement): HTMLElement => {
    Object.assign(el.style, {
      position: 'absolute',
      left: `${String(box.bar.x)}px`,
      top: `${String(box.bar.y)}px`,
      pointerEvents: 'none',
    } satisfies Partial<CSSStyleDeclaration>);
    root.append(el);
    return el;
  };
  const track = place(document.createElement('div'));
  applySprite(track, assets, 'ui.loading.track');
  // THE CLIP: a box as tall as the bar whose WIDTH is the progress, hiding the
  // rest of the full-size fill inside it. The fill is never resized.
  const clip = place(document.createElement('div'));
  Object.assign(clip.style, { width: '0px', height: `${String(box.bar.height)}px`, overflow: 'hidden' } satisfies Partial<CSSStyleDeclaration>);
  const fill = document.createElement('div');
  fill.style.position = 'absolute';
  fill.style.left = '0';
  fill.style.top = '0';
  clip.append(fill);
  applySprite(fill, assets, 'ui.loading.fill');

  const message = createLine(root, box.message, box.type.message, 'center', '', TEXT.title);
  message.el.style.display = 'none';

  let shownAt = 0;
  /** Resolves once the cover has been PAINTED (L2 counts from what the player sees). */
  let painted: Promise<void> = Promise.resolve();
  let progress = 0;
  let failed = false;

  const setProgress = (fraction: number): void => {
    // NEVER BACKWARDS (L3), across retries too: the highest fraction shown stays.
    if (fraction <= progress) return;
    progress = Math.min(1, fraction);
    clip.style.width = `${String(Math.round(progress * box.bar.width))}px`;
    root.dataset.progress = progress.toFixed(3);
  };

  // STEP 72: L2's arithmetic moved to `core/coverSequence.ts` (`holdCover`), so a
  // Node test can check it; the clock here is the browser's.
  const holdMinimum = (): Promise<void> =>
    holdCover(painted, () => shownAt, {
      now: () => performance.now(),
      wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    });

  const tap = (): Promise<void> =>
    new Promise((resolve) => {
      root.addEventListener('pointerup', () => resolve(), { once: true });
    });

  return {
    root,
    show(): void {
      shownAt = performance.now();
      // L2's clock starts at the first frame that SHOWS the cover: two animation
      // frames on, the first has been painted. Until then the page may still be
      // building beneath it and nothing of the cover is on screen.
      painted = new Promise((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            shownAt = performance.now();
            resolve();
          });
        });
      });
      progress = -1;
      setProgress(0);
      failed = false;
      message.el.style.display = 'none';
      root.style.display = 'block';
    },
    setSplash(art: Assets, id: string): void {
      const splash = document.createElement('div');
      Object.assign(splash.style, {
        position: 'absolute',
        left: `${String(box.splash.x)}px`,
        top: `${String(box.splash.y)}px`,
        width: `${String(box.splash.width)}px`,
        height: `${String(box.splash.height)}px`,
        opacity: '0',
        transition: `opacity ${String(SPLASH_FADE_MS)}ms ease-out`,
        pointerEvents: 'none',
      } satisfies Partial<CSSStyleDeclaration>);
      root.prepend(splash);
      applyBackground(splash, art, id);
      // Faded in only once DECODED: already decoded (a re-entry) → shown with the
      // cover's first frame, no fade needed but harmless.
      preloader.whenDecoded(art.frameFor(id).imageUrl, () => {
        splash.style.opacity = '1';
      });
    },
    hold: holdMinimum,
    async until(load, untilOptions = {}): Promise<void> {
      for (;;) {
        try {
          await load(setProgress).done;
          setProgress(1);
          break;
        } catch (error) {
          // L7: the loader has already tried every failed file three times.
          log.error(`[loading] ${options.name}: the screen's pictures could not be loaded; waiting for a tap to retry.`, error);
          failed = true;
          root.dataset.failed = 'true';
          message.write(RETRY_MESSAGE);
          message.el.style.display = 'flex';
          await tap();
          failed = false;
          delete root.dataset.failed;
          message.el.style.display = 'none';
        }
      }
      // L2: never shorter than the minimum, even when everything was cached.
      if (untilOptions.hold !== false) await holdMinimum();
    },
    reveal(): void {
      root.style.display = 'none';
    },
    read() {
      return { shown: root.style.display !== 'none', progress, failed, upForMs: root.style.display === 'none' ? 0 : performance.now() - shownAt };
    },
  };
}
