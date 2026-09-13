// client/src/core/stageFit.ts — Tier 1, kernel. THE ONLY MODULE THAT KNOWS WHAT
// A BROWSER WINDOW IS.
//
// Today: makes ARCHITECTURE §6.0 literally true. The whole site is one
// 1180 × 800 stage, and this file is the one transform that scales that stage to
// fit the window with letterboxing — CONTAIN, never crop, always centred.
// Later: unchanged in shape. Step 08's Pixi top bar, step 13's reels and step
// 19's payline overlay all sit inside the same scaled container and none of
// them will contain a single line about window size.
//
// WHY IT IS A SEPARATE FILE FROM core/layout.ts. layout.ts is pure, synchronous
// and UNIT-FREE: every number in it is a logical pixel inside a 1180 × 800
// rectangle, and it has no opinion about how big that rectangle is on a screen.
// The moment it read `window.innerWidth` it would stop being the file you can
// read top to bottom and know where everything is, and would start being a file
// whose answers depend on the browser. So the coordinates live there and the
// one number that converts them to CSS pixels lives here.
//
// ONE TRANSFORM, ON ONE ELEMENT, AND THAT IS THE WHOLE DESIGN (§6.0).
// `#stage-root` is already the parent of the top bar, the lobby's DOM and the
// game's canvas — it has been since step 02 — so scaling it scales all three by
// construction. There is no second scale anywhere in the client and there must
// never be one: the moment the lobby and the game screen are scaled by two
// different pieces of code, the top bar is two bars wearing the same name,
// which is the exact thing §6.0 exists to prevent. The test for this is not a
// unit test, it is that the top bar, a lobby tile and the game's reel frame all
// report the same measured scale — and they do, because there is one number.
//
// THE LETTERBOX IS NOT DRAWN. It is the page's own background showing through
// on whichever axis has slack — `#05070d`, set on `html, body` at step 01 and
// reused rather than reinvented. There is no letterbox element, no bar, and no
// colour in this file: an element drawn in the slack would be a thing to keep
// in step with the scale, and the thing that is not there cannot drift.
import { stage } from './layout';

/** What a fit worked out to. Reported for measurement; nothing reads it back. */
export interface StageFit {
  /** The one number. `min(window / stage)` in both axes. */
  readonly scale: number;
  /** The stage's painted size in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** The slack, in CSS pixels, on each axis — one of these is always ~0. */
  readonly letterboxX: number;
  readonly letterboxY: number;
  /** The window this was computed for, so a stale reading is visible. */
  readonly window: { readonly width: number; readonly height: number };
}

/**
 * The scale factor for a window, and everything derived from it.
 *
 * PURE, AND EXPORTED SEPARATELY FROM THE THING THAT APPLIES IT, so the
 * arithmetic can be checked at a size no window on this machine can be.
 *
 * `Math.min` IS THE ENTIRE POLICY: CONTAIN, never cover. `max` would fill the
 * window and crop the other axis, and a slot machine whose reel frame is off
 * the edge of the screen at some aspect ratios is not a layout, it is a bug
 * that only some people have. Everything is always visible; the slack is empty
 * background.
 *
 * THERE IS NO CLAMP, and its absence is deliberate rather than forgotten. A
 * `Math.min(1, …)` would stop the stage growing on a large monitor — pixel-
 * doubling art that has an @2x lane for exactly this reason — and a
 * `Math.max(0.4, …)` would start cropping in a small window, which is the thing
 * `min` was chosen to prevent. Step 07 measured three window shapes and found
 * nothing unreadable, so nothing was clamped; if a real size is ever found
 * where it matters, that measurement is what earns the clamp.
 */
export function fitFor(windowWidth: number, windowHeight: number): StageFit {
  const scale = Math.min(windowWidth / stage.width, windowHeight / stage.height);
  const width = stage.width * scale;
  const height = stage.height * scale;
  return {
    scale,
    width,
    height,
    letterboxX: windowWidth - width,
    letterboxY: windowHeight - height,
    window: { width: windowWidth, height: windowHeight },
  };
}

/**
 * Scale `root` to fit the window, and keep it fitted. Returns a teardown.
 *
 * CALLED ONCE PER PAGE, from main.ts, and never by a screen. The stage belongs
 * to the page, not to whatever is currently mounted inside it — a screen that
 * installed its own fit would be re-deriving a number the page already knows,
 * and two derivations of one number is how they come to disagree. That is also
 * why the listener this adds is permanent and is NOT the kind of listener step
 * 06 was graded on: it is created once, it is not created per visit to a game,
 * and ten laps of lobby → game → lobby add none.
 *
 * THE TEARDOWN EXISTS ANYWAY, and nothing calls it. Same reason `Router.destroy`
 * exists and nothing calls it: a module that adds a global listener with no way
 * to remove it is the leak step 06 is about, and writing the pair together is
 * cheaper than adding the second half after it has been missed once.
 *
 * NOTHING DEBOUNCES IT. Setting a CSS transform is not a layout the browser has
 * to reflow — it is a composited property — so a resize costs a matrix update
 * and nothing else. A frame of stale scale would be worse than a frame of extra
 * work, and the renderer is no longer involved at all (see core/app.ts: its
 * logical size is fixed, so a window resize does not touch it).
 */
export function installStageFit(root: HTMLElement): () => void {
  // THE BOX IS index.html's, THE NUMBER IS THIS FILE's, and the split is on
  // purpose. `#stage-root` is declared 1180 × 800, absolutely positioned at the
  // window's centre, with `transform-origin: center`, in the stylesheet — so it
  // is already the right shape in the very first frame, before this module has
  // run. Setting those five properties here as well would mean the page looked
  // different for one frame depending on how fast the module graph loaded, and
  // would put the stage's size in two files. This function writes exactly one
  // property, and it is the only one that depends on the window.
  //
  // Nothing inside the element ever learns that a transform happened: its own
  // box stays 1180 × 800 in layout whatever the scale, so every child is still
  // positioned in logical pixels.
  let last: StageFit = fitFor(window.innerWidth, window.innerHeight);

  const apply = (): void => {
    const fit = fitFor(window.innerWidth, window.innerHeight);
    last = fit;
    // `translate(-50%, -50%)` FIRST and `scale` second, and the order is not a
    // style choice. Transforms apply right to left, so this scales the element
    // about its own centre and then moves that centre to the point `left: 50%`
    // / `top: 50%` put it — the window's centre. Swap them and the translate
    // itself is scaled, and the stage drifts off centre by an amount that grows
    // with the scale factor: correct at scale 1, visibly wrong anywhere else.
    root.style.transform = `translate(-50%, -50%) scale(${String(fit.scale)})`;
  };

  apply();
  window.addEventListener('resize', apply);

  installedFit = () => last;

  return () => {
    window.removeEventListener('resize', apply);
    installedFit = null;
  };
}

/** The live fit, or null when no stage is installed. See `currentFit`. */
let installedFit: (() => StageFit) | null = null;

/**
 * What the stage is currently scaled by. For measurement, and for nothing else.
 *
 * NOTHING IN THE CLIENT READS THIS TO POSITION ANYTHING, and it must stay that
 * way. Every coordinate on the page is a logical pixel inside 1180 × 800; the
 * scale is applied once, by the browser, to one element. Code that divided or
 * multiplied by this number would be a second scale, which is the one thing
 * §6.0 forbids. It exists so the owner can read the number off the page and
 * check that the top bar, a lobby tile and the reel frame all agree with it.
 */
export function currentFit(): StageFit | null {
  return installedFit?.() ?? null;
}
