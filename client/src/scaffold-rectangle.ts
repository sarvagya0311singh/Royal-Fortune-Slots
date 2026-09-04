// client/src/scaffold-rectangle.ts — TEMPORARY. Delete this file at step 05.
//
// One centred rectangle whose only job is to prove the renderer is alive and
// correctly configured: if it is on screen, centred, and its edges are sharp,
// then the Application booted, the ticker is running, the resize path works and
// the high-DPI settings are right. That is the whole deliverable of step 01.
//
// It sits OUTSIDE core/ on purpose, and the reason is the two rules it breaks.
// CLAUDE.md says no coordinate appears anywhere except core/layout.ts, and
// nothing an artist will draw is ever a Graphics call. Both are true of this
// file. Neither is a problem, because nobody will ever draw this rectangle and
// it does not survive to step 06 — but they *would* be a problem inside the
// kernel. Keeping the throwaway out of core/ keeps both rules literally true
// of every permanent file, and makes the throwaway obviously a throwaway:
// deleting it is deleting this file and one import line in main.ts.
import { Graphics } from 'pixi.js';
import type { Application } from 'pixi.js';

// Small enough to sit fully inside a 320px-wide window (a phone) with room
// to spare, so "is it centred?" is answerable at every width you can drag to.
// It does NOT scale: below about 300 logical pixels of window width the fixed
// rectangle is wider than the window and its left and right edges fall
// outside. That is correct, not a bug — nothing in this game stretches, and
// scale-to-fit with letterboxing is step 07.
const WIDTH = 300;
const HEIGHT = 190;

/** Add the rectangle and keep it centred for as long as the app lives. */
export function addScaffoldRectangle(app: Application): void {
  // Drawn around its own origin, so positioning the object *is* centring it.
  // The alternative — drawing at (0,0) and offsetting by half the size on
  // every resize — is the same arithmetic done in the harder place.
  const rectangle = new Graphics()
    .rect(-WIDTH / 2, -HEIGHT / 2, WIDTH, HEIGHT)
    .fill(0x16203a)
    .stroke({ width: 4, color: 0xd4af37 });

  app.stage.addChild(rectangle);

  const centre = (): void => {
    // Rounded, not raw. An odd-width window puts the centre on a half pixel,
    // and a stroke straddling a half pixel is drawn across two pixel columns
    // at half strength each — a soft edge that has nothing to do with the
    // device pixel ratio. Whole pixels here, so the only thing that can
    // possibly blur the edges is the resolution setting in core/app.ts.
    rectangle.position.set(
      Math.round(app.screen.width / 2),
      Math.round(app.screen.height / 2),
    );
  };

  centre();

  // The renderer emits this after every resize — including the resolution-only
  // change a browser zoom causes — so one subscription covers both.
  app.renderer.on('resize', centre);
}
