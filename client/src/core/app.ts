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
// AS OF STEP 03 NOTHING CALLS createApp — and that is the deliverable, not a
// regression. Step 02 recorded a debt: the lobby booted Pixi, which §6.1 says it
// must never do. Step 03 pays it by removing the import from main.ts. STEP 06 IS
// WHAT CALLS THIS FILE, when the game screen becomes a real screen. It is staged
// code, not dead code, and it is deliberately still type-checked and still
// buildable so that step 06 starts from something known to work.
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
export async function createApp(mount: HTMLElement): Promise<Application> {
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

  // This listener is deliberately never removed: it lives as long as the page
  // does, because there is only ever one renderer. The teardown requirement in
  // §6.2 is about *scenes* — ticker listeners and textures that come and go
  // when you enter and leave a game — and that arrives at step 06.

  return app;
}
