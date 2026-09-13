// client/src/ui/topbar/TopBarView.ts — the three interfaces the top bar's three
// files agree on, and NOT ONE LINE OF RENDERER-SPECIFIC CODE.
//
// Today: `TopBarView` (what a view must do), `TopBarIntents` (what a view may
// report) and `TopBarViewHost` (what a SCREEN needs from the controller in order
// to put its own view on the bar). Later: unchanged in shape. Step 12's slot
// model, step 21's counters and step 22's wallet all write to `TopBarModel`, and
// none of them is a new method here.
//
// WHY IT IS ITS OWN FILE AS OF STEP 08, when `TopBarController.ts` held these
// two interfaces perfectly happily for six steps. `TopBarPixiView.ts` imports
// Pixi and is reachable ONLY from inside the dynamically-imported renderer
// chunk. It needs the view interface; `GameScene` needs `TopBarViewHost`; and
// `GameScreen` — which is in the LOBBY's bundle — needs `TopBarViewHost` too.
// Leaving them in the controller would have every one of those files naming the
// controller's module, and the day one of those `import type`s loses the word
// `type` the controller joins the renderer chunk with nothing to complain. The
// interface is the thing three files depend on; the class that drives it is an
// implementation detail. Same split, and the same reason, as `router/Screen.ts`
// sitting beside `Router.ts` rather than inside it.
//
// IT IS NOT A SPECULATIVE INTERFACE (CLAUDE.md). Every method below has two
// implementations on the page at once as of this step, which is the bar that had
// to be cleared before writing one.
import type { TopBarState } from './TopBarModel';

/**
 * One rendering of the bar. Implemented twice: `TopBarDomView` (lobby, DOM) and
 * `TopBarPixiView` (game screen, Pixi) — ARCHITECTURE §6.3.
 *
 * A view DRAWS and REPORTS. It never decides: it is handed a state snapshot and
 * shows it, and it is handed a `TopBarIntents` and calls it. It does derive —
 * the fill width and the caption are computed from the model's three raw level
 * numbers in each view, because a value derived twice from the same facts cannot
 * disagree the way two stored copies could (§9.7).
 */
export interface TopBarView {
  /** Show this snapshot. Called on every model change, and once on attach. */
  render(state: TopBarState): void;

  /**
   * Show or hide the whole bar, WITHOUT destroying it.
   *
   * ADDED AT STEP 08, and it is the one method that exists because of the
   * lifetime split rather than because of drawing. The DOM view keeps PAGE
   * lifetime and the Pixi view has SCREEN lifetime, so on a game route there are
   * two views alive at once and exactly one of them may be visible. Hiding is
   * not destroying: a bar torn down and rebuilt per route would be two bars
   * wearing the same name, which is the thing step 06's decision protects.
   *
   * Both views implement it; today the controller only ever calls it on the page
   * view, because that is the only one that ever has to yield. A view does not
   * get to know which of the two it is.
   */
  setVisible(visible: boolean): void;

  /** Release everything this view built. */
  destroy(): void;
}

/**
 * What a view calls when the player presses something.
 *
 * The view is handed this rather than the controller itself, so it depends on
 * four method names instead of on a class. That is the direction the split has
 * to run: a view reports "the player pressed home" and has no idea what home
 * means — deciding that is the controller's entire job.
 */
export interface TopBarIntents {
  home(): void;
  profile(): void;
  store(): void;
  menu(): void;
}

/**
 * What a SCREEN needs from the controller: somewhere to put its own view, and
 * something for that view to report presses to.
 *
 * A screen is handed this interface and never the `TopBarController` class — the
 * same shape as `Navigate` in `router/Screen.ts` and as the controller's own
 * `onHome`. It matters more here than in either of those, because the file at
 * the other end of it (`game/GameScene.ts`) is the one file in the client that
 * must not drag anything new into the renderer chunk.
 *
 * IT EXTENDS `TopBarIntents` RATHER THAN ADDING A THIRD PARAMETER SOMEWHERE. The
 * controller's own constructor closes the view/controller loop by handing the
 * factory `this`; a screen cannot do that, because it builds its view
 * ASYNCHRONOUSLY (textures and a bitmap font are awaited) and a factory the
 * controller had to await would drag async into the controller for nothing. So
 * the screen is handed the controller, narrowed — and what it is narrowed to is
 * exactly the two things it needs: where to attach, and what to report. They are
 * the same object because they are the same object.
 *
 * ATTACH/DETACH, NOT A SWAPPED REFERENCE. The controller pushes state to every
 * attached view; a screen adds one on entry and removes it on exit, and the
 * MODEL never learns that any of it happened.
 */
export interface TopBarViewHost extends TopBarIntents {
  /**
   * Start pushing state to `view`, and paint it once immediately.
   *
   * ATTACHING IS WHAT HIDES THE PAGE VIEW — not navigating. The game screen's
   * renderer chunk and asset pack take time to load, and a bar that disappeared
   * at navigation would leave a visible gap with no bar at all for as long as
   * that took. Hiding on attach closes that gap by construction: the DOM bar is
   * still there, still painted, right up to the frame the Pixi one appears in.
   */
  attach(view: TopBarView): void;

  /**
   * Stop pushing state to `view`, and show the page view again if that was the
   * last attached one.
   *
   * IT DOES NOT DESTROY THE VIEW. Whoever created it destroys it — the same rule
   * the renderer follows for texture sources. Detaching a view that is not
   * attached is IGNORED rather than thrown: same discipline as an illegal
   * state-machine event (§10.2), and the path is reachable by a double teardown.
   */
  detach(view: TopBarView): void;
}
