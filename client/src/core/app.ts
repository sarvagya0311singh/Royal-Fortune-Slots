// client/src/core/app.ts — Tier 1, kernel (ARCHITECTURE §6.1, §6.2).
//
// Creates the one Pixi Application a visit to a game uses, and configures it
// for high-DPI screens. The router keeps this module off the lobby path so a
// visitor who never opens a game downloads no renderer — which is exactly why
// the boot code is an explicit import here and not a side effect of loading the
// kernel.
//
// STEP 07 REVERSED WHAT STEP 01 WROTE HERE, AND STEP 06 DELIBERATELY LEFT
// ALONE. Old behaviour and new behaviour, side by side, because this is a
// direct reversal of a measured decision and not a refinement of one:
//
//   OLD (step 01)  the renderer's LOGICAL SIZE was the window. `app.init` took
//                  `window.innerWidth / innerHeight`, and a `resize` listener
//                  called `renderer.resize(innerWidth, innerHeight, dpr)` on
//                  every resize, with no debounce. The stage was whatever the
//                  window happened to be, and the 1180 × 800 art simply CLIPPED
//                  in a narrow window — the honest partial state steps 01 to 06
//                  all shared.
//
//   NEW (step 07)  the renderer's LOGICAL SIZE IS FIXED AT 1180 × 800, forever.
//                  It does not resize, ever, and there is no `resize` listener
//                  on `window` in this file at all. Fitting the stage to the
//                  window is one CSS transform on `#stage-root`, applied by
//                  `core/stageFit.ts`, and the canvas is scaled by it exactly as
//                  the lobby's DOM is (§6.0). `resolution` is still re-read from
//                  devicePixelRatio, but now ONLY WHEN THAT VALUE ACTUALLY
//                  CHANGES — see `watchResolution`.
//
// WHY THE REVERSAL. A renderer sized to the window and a stage scaled to the
// window are two different scalings of the same picture, and they fight: the
// canvas would be `innerWidth` CSS pixels wide inside a container already scaled
// by `min(innerWidth/1180, …)`, so the art would be stretched by the product of
// the two. Watched happening on purpose in docs/steps/07-layout-config.md,
// test C. Only one thing may decide how big the stage is on screen, and §6.0
// says it is the stage — not the renderer, because the lobby has no renderer.
//
// STEP 06 IS NOW CALLING IT, which was the prediction written here at step 03
// and it held: nothing about this file had to be rewritten to be used, only
// completed. Between steps 03 and 05 nothing called `createApp` at all, and
// that was the deliverable rather than a regression — step 02 recorded a debt
// (the lobby booted Pixi, which §6.1 says it must never do), step 03 paid it by
// removing the import from main.ts, and the module sat unimported and therefore
// absent from the bundle. It is reached now by ONE edge: a dynamic `import()`
// inside `client/src/game/GameScene.ts`, which is what puts the renderer in its
// own chunk and keeps it off the lobby's download.
//
// ONE APPLICATION PER VISIT TO A GAME, created on entry and destroyed on exit.
// That is the decision step 06 took, and the reason is §6.1's, carried to its
// conclusion: a visitor sitting in the lobby should hold no WebGL context at
// all, and a renderer created once and kept would hold one for the life of the
// page. The cost is a renderer boot per entry (measured in the step doc); the
// thing it buys is that "leaving the game releases everything" is true rather
// than nearly true. `BootedApp.destroy` below is the other half.
//
// This is also why the boot lives here as an explicit import rather than as a
// side effect of loading the kernel: an import you have to write is an import
// the router can decline to write, and that is the entire mechanism keeping the
// renderer off the lobby path.
//
// It names no game, and it never will. That is the defining property of core/.
import { Application } from 'pixi.js';
import { stage } from './layout';

/**
 * The device pixel ratio, clamped to something sane.
 *
 * This is a *live* reading, not a constant, and that matters: browser zoom
 * changes devicePixelRatio, so a resolution captured once at boot goes stale
 * the moment the player zooms.
 */
function currentResolution(): number {
  return window.devicePixelRatio || 1;
}

/**
 * Call `onChange` when devicePixelRatio ACTUALLY CHANGES. Returns a teardown.
 *
 * STEP 07 REPLACED A `resize` LISTENER WITH THIS, and the two are not the same
 * question. A window resize is the user dragging a corner, which changes
 * nothing about how many device pixels back a CSS pixel; a devicePixelRatio
 * change is the window moving to a monitor with a different density, or the
 * browser's zoom level changing. The old code re-read the ratio on every resize
 * because it was already resizing the renderer anyway. The renderer no longer
 * resizes at all, so re-reading on resize would be a reallocation of the
 * drawing buffer triggered by an event that cannot have invalidated it.
 *
 * `matchMedia('(resolution: Xdppx)')` IS THE ONLY EVENT THE PLATFORM OFFERS for
 * this — there is no `devicepixelratiochange`. The query is pinned to the
 * CURRENT value and fires when it stops matching, which means it must be thrown
 * away and re-armed at the new value each time. That re-arming is the whole of
 * the complexity below, and it is why this is a function and not two lines.
 */
function watchResolution(onChange: (resolution: number) => void): () => void {
  let stopped = false;
  let disarm = (): void => {};

  const arm = (): void => {
    // Pinned to the value as it is RIGHT NOW, so the query is true at the
    // moment it is created and the first `change` event is a real change.
    const query = window.matchMedia(`(resolution: ${String(currentResolution())}dppx)`);
    const handler = (): void => {
      // This query is spent: it was true, it is now false, and it can never be
      // true again unless the ratio comes back. Remove it before re-arming, or
      // a player who moves a window between two monitors twice accumulates one
      // dead MediaQueryList listener per move.
      query.removeEventListener('change', handler);
      if (stopped) return;
      onChange(currentResolution());
      arm();
    };
    query.addEventListener('change', handler);
    disarm = (): void => {
      query.removeEventListener('change', handler);
    };
  };

  arm();
  return (): void => {
    stopped = true;
    disarm();
  };
}

/**
 * Boot the renderer and attach its canvas to `mount`.
 *
 * The three settings that decide whether anything on screen looks sharp:
 *
 * - `resolution` — how many real device pixels back each logical pixel. At
 *   devicePixelRatio 2 the canvas's drawing buffer is twice the CSS size in
 *   each direction. Drop this to 1 on a Retina screen and the browser
 *   upscales a half-resolution image: soft edges, blurry text.
 * - `autoDensity` — keeps the canvas *element's* CSS size at the logical size
 *   while the drawing buffer stays `resolution` times larger. Without it the
 *   element itself becomes physically twice as big and overflows the window.
 * - `antialias` — smooths the diagonal and curved geometry edges the GPU
 *   draws. Axis-aligned edges on whole pixels don't need it; everything from
 *   step 16 onwards does.
 */
export interface BootedApp {
  readonly app: Application;
  /**
   * Undo `createApp` completely: the devicePixelRatio watcher torn down, the
   * canvas out of the DOM, the renderer and its WebGL context gone.
   *
   * ADDED AT STEP 06, when there stopped being one renderer for the life of the
   * page and started being one PER VISIT to a game — a listener that lives as
   * long as the page is a listener that doubles on every lap.
   *
   * WHAT IT REMOVES CHANGED AT STEP 07 and the count changed with it. It used to
   * remove a `window` `resize` listener; there is no longer one in this file, so
   * a game screen now holds ONE window listener (`pointerup`, Pixi's own)
   * instead of two. The thing being torn down is a `MediaQueryList` listener
   * instead, and it obeys the same rule for the same reason: created per visit,
   * so it must be removed per visit.
   */
  destroy(): void;
}

export async function createApp(mount: HTMLElement): Promise<BootedApp> {
  const app = new Application();

  await app.init({
    // THE LOGICAL SIZE, FROM core/layout.ts AND FROM NOWHERE ELSE. Not the
    // window. `stage` is the one place 1180 × 800 is written, and this is the
    // renderer agreeing to be exactly the size of the stage it draws — which is
    // what lets the scene position everything in logical pixels and lets
    // `stageFit` own, alone, the question of how big that is on screen.
    width: stage.width,
    height: stage.height,
    // The same #05070d as `html, body` in index.html and as the letterbox. One
    // colour, three places it can show through, and no new one introduced here.
    background: 0x05070d,
    antialias: true,
    autoDensity: true,
    resolution: currentResolution(),
  });

  mount.appendChild(app.canvas);

  // RESOLUTION ONLY, AND NEVER THE SIZE. `renderer.resize` takes width, height
  // and resolution together and the first two are passed unchanged on purpose:
  // the logical size is fixed at 1180 × 800 and this call must not be the place
  // it quietly stops being. What changes is how many DEVICE pixels back each of
  // those 1180 — the drawing buffer is reallocated, the canvas element's CSS
  // size stays 1180 × 800 (that is `autoDensity`), and nothing on screen moves
  // or changes size.
  //
  // Why it is needed at all: drop the resolution and a Retina screen upscales a
  // half-resolution image — soft edges, blurry text. Pixi's own
  // `resizeTo: window` option would not have helped, because it resizes and
  // does NOT re-read devicePixelRatio, which is both halves wrong now.
  const stopWatchingResolution = watchResolution((resolution) => {
    app.renderer.resize(stage.width, stage.height, resolution);
  });

  return {
    app,
    destroy(): void {
      // The watcher FIRST. A devicePixelRatio change arriving between the
      // renderer being destroyed and the listener being removed would call
      // `resize` on a dead renderer — the same race step 06 wrote this ordering
      // for, on a different event.
      stopWatchingResolution();

      // `removeView: true` takes the canvas out of the DOM with the renderer,
      // so there is no orphaned <canvas> for the next entry to sit beside. The
      // SECOND argument is deliberately omitted, which means every default is
      // `false` — in particular `children`, `texture` and `textureSource`.
      //
      // THAT OMISSION IS THE MOST IMPORTANT LINE IN THIS FILE. Passing
      // `{ children: true, texture: true, textureSource: true }` here would
      // destroy the TEXTURE SOURCES in Pixi's shared asset cache — which this
      // renderer does not own, which the next entry expects to still be there,
      // and which would make the second visit to a game render a blank screen
      // while everything about the teardown still looked correct. The scene
      // destroys its own display objects before calling this, and it destroys
      // exactly what it made and nothing the cache owns. See
      // `client/src/game/GameScene.ts`, which is where that line lives.
      app.destroy({ removeView: true });
    },
  };
}
