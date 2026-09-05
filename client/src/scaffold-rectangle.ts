// client/src/scaffold-rectangle.ts — NOT IMPORTED BY ANYTHING. Deleted at step 05.
//
// As of step 03 nothing reaches this file. The lobby is DOM and imports no
// renderer (ARCHITECTURE §6.1), so main.ts dropped its import along with the
// Pixi boot, and an unimported module is not in the bundle at all — which is
// what step 03's bundle listing measures.
//
// It survives on purpose, and not because deleting it was forgotten. It is the
// worked reference for how a Pixi display object is made and added to the
// stage: construct a Graphics, draw it around its own origin, add it to
// `app.stage`, and move it on the ticker. Step 06 needs exactly that shape for
// the reel frame and the win box, and a file you can read beats a diff you have
// to go and find. Step 05 deletes it when the real screen replaces it.
//
// It sits OUTSIDE core/ for the two rules it breaks: CLAUDE.md says no
// coordinate appears anywhere except core/layout.ts, and nothing an artist will
// draw is ever a Graphics call. Both are true of this file, and neither is a
// problem while it is a throwaway outside the kernel — inside it they would be.
//
// It is still type-checked (tsconfig includes all of src/), so it cannot rot
// silently into something that no longer compiles.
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
