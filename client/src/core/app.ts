// client/src/core/app.ts — Tier 1, kernel (ARCHITECTURE §6.1, §6.2).
//
// Creates the one Pixi Application the whole site shares, configures it for
// high-DPI screens, and owns the single window-resize handler. Today that is
// all it does. Later the game screen (step 06) and the layout system (step 07)
// build on this same Application, and the router keeps this module off the
// lobby path so a visitor who never opens a game downloads no renderer — which
// is exactly why the boot code is an explicit import here and not a side
// effect of loading the kernel.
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
   * Undo `createApp` completely: the resize listener off `window`, the canvas
   * out of the DOM, the renderer and its WebGL context gone.
   *
   * ADDED AT STEP 06, AND IT IS THE WHOLE REASON THIS FILE CHANGED. Step 01
   * wrote the listener as deliberately permanent, with a comment saying so:
   * "there is only ever one renderer", and §6.2's teardown requirement "is
   * about *scenes* … and that arrives at step 06". This is step 06, and the
   * premise turned out to be the thing that changed rather than the conclusion:
   * there is now one renderer PER VISIT to a game, created on entry and
   * destroyed on exit, so a listener that lives as long as the page is a
   * listener that doubles on every lap. Ten laps, ten resize handlers, each
   * resizing a renderer that nine of them no longer own.
   *
   * NOTHING ABOUT THE SCALING BEHAVIOUR CHANGED — not the resolution, not the
   * `resize` call, not what it reads. Step 07 owns that. This is purely the
   * second half of a pair that was written with only its first half.
   */
  destroy(): void;
}

export async function createApp(mount: HTMLElement): Promise<BootedApp> {
  const app = new Application();

  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    background: 0x05070d,
    antialias: true,
    autoDensity: true,
    resolution: currentResolution(),
  });

  mount.appendChild(app.canvas);

  // One handler, resizing both dimensions and the resolution together.
  //
  // Pixi's own `resizeTo: window` option would cover the width and height, but
  // it does not re-read devicePixelRatio, so at 200% browser zoom the drawing
  // buffer would still be sized for the old ratio and the picture would go
  // soft. Passing resolution as the third argument is what keeps it crisp.
  //
  // Nothing debounces this. A resize is cheap here (one buffer reallocation)
  // and a frame of stale size is worse than a frame of extra work.
  const handleResize = (): void => {
    app.renderer.resize(window.innerWidth, window.innerHeight, currentResolution());
  };
  window.addEventListener('resize', handleResize);

  return {
    app,
    destroy(): void {
      // The listener FIRST. A resize arriving between the renderer being
      // destroyed and the listener being removed would call `resize` on a dead
      // renderer — a real race on a window drag, not a theoretical one, because
      // `destroy` below is synchronous but the events are not ordered with it.
      window.removeEventListener('resize', handleResize);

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
