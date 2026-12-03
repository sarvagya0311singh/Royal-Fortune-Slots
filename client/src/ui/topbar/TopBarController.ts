// client/src/ui/topbar/TopBarController.ts — clicks in, model changes out.
//
// Today: subscribes to the model, pushes every snapshot to EVERY ATTACHED VIEW,
// and turns the bar's five buttons into intent. THREE of those intents only log,
// because "inert" is a state that gets BUILT (§6.3) — the control is drawn,
// positioned, hit-testable and wired; only the behaviour behind it is absent.
// `home` stopped being one of them at step 05: it calls the `onHome` it was
// handed, which main.ts wires to the router. Later: `store` and `profile` open
// screens, and none of the wiring below changes.
//
// It exists between the model and the view so neither knows the other. A view
// reports "the player pressed home"; it does not know what home means. The model
// holds a route; it does not know a button exists.
//
// ───────────────────────────────────────────────────────────────────────────
// STEP 08 · THE LIFETIME REFINEMENT. Step 06 recorded the bar's lifetime:
//
//   "The bar is built before the router and outlives every screen, because it is
//    the one thing on the page that does not belong to a screen (§6.3). What
//    would have broken otherwise: a bar torn down and rebuilt per route would be
//    two bars wearing the same name."
//
// That decision is INTACT and is not reversed, because it is about the bar's
// STATE. The MODEL and THIS CONTROLLER still have page lifetime: two models
// would be two sources of truth, which is exactly what that line protects.
//
// What is refined is the VIEWS, and one of them physically forces it. A Pixi
// view lives inside an `Application`, and steps 06 and 07 established that the
// Application is created on entry to a game and destroyed on exit. So the Pixi
// view has SCREEN lifetime whether anyone likes it or not — and §6.3 has always
// called for two views. Hence:
//
//   • ONE PAGE VIEW, built by the factory below, living as long as the page.
//     Today that is `TopBarDomView`. It is HIDDEN, never destroyed, while a
//     screen has its own bar up.
//   • ANY NUMBER OF ATTACHED SCREEN VIEWS, added by `attach` and removed by
//     `detach`. State is pushed to all of them.
//
// ATTACH IS WHAT HIDES THE PAGE VIEW — NOT NAVIGATION, and the difference is
// visible to the player. The game screen's renderer chunk and asset pack take
// time to load; a bar that vanished at navigation would leave a gap with NO BAR
// AT ALL for as long as that took, on exactly the connection where it takes
// longest. Hiding on attach closes that gap by construction rather than by
// timing: the DOM bar is still painted right up to the frame the Pixi one
// appears in. Measured under throttling in docs/steps/08-top-bar-pixi-view.md.
// ───────────────────────────────────────────────────────────────────────────
import type { TopBarModel } from './TopBarModel';
import type { TopBarIntents, TopBarView, TopBarViewHost } from './TopBarView';
import { log } from '../../core/log';

export class TopBarController implements TopBarIntents, TopBarViewHost {
  readonly #model: TopBarModel;
  readonly #unsubscribe: () => void;
  readonly #onHome: () => void;
  /** STEP 31: what pressing the profile ring does — open the profile panel. */
  readonly #onProfile: () => void;
  /** STEP 57: what ☰ means — open SETTINGS. */
  readonly #onMenu: () => void;

  /**
   * The view that belongs to the PAGE. Built here, destroyed only by `destroy`.
   *
   * It is held separately from `#screenViews` rather than being the first entry
   * in one list, because it is the only one with a POLICY attached to it: it is
   * the one that yields when a screen brings its own. A single list would make
   * "hide the first one" a rule about an index, which is the kind of rule that
   * silently stops being true when somebody reorders something.
   */
  readonly #pageView: TopBarView;

  /**
   * Views owned by whatever screen is currently mounted. Usually zero or one.
   *
   * A SET AND NOT A SINGLE REFERENCE, which is the shape the step called for.
   * A swapped reference would make "attached" and "not attached" the same
   * expression, so a stale detach from a screen that had already been replaced
   * would silently unhook the NEW screen's view. With a set, detaching something
   * that is not in it is simply nothing.
   */
  readonly #screenViews = new Set<TopBarView>();

  /**
   * The page view is built by a factory here rather than passed in, because the
   * two need each other: the controller pushes state to the view, and the view
   * reports presses to the controller. Handing the factory `this` closes the
   * loop in one expression, with no half-built object visible to the caller and
   * no mutable `let` at the call site.
   */
  constructor(
    model: TopBarModel,
    makeView: (intents: TopBarIntents) => TopBarView,
    /**
     * What "home" means, supplied by the caller. A FUNCTION, not the router:
     * the bar is a component that appears on two screens and must not be able
     * to reach the thing that mounted them, or `ui/topbar/` starts depending on
     * `router/` and the bar stops being liftable into a second view. Same
     * direction `makeView` runs — the controller is told how, never what by.
     */
    onHome: () => void,
    /** STEP 31: what "profile" means — the panel `main.ts` built. Same reason as `onHome` for being a function. */
    onProfile: () => void,
    onMenu: () => void,
  ) {
    this.#model = model;
    this.#onHome = onHome;
    this.#onProfile = onProfile;
    this.#onMenu = onMenu;
    this.#pageView = makeView(this);
    this.#unsubscribe = model.subscribe((state) => {
      this.#renderAll(state);
    });
    // Paint once immediately: a view that only updated on change would show
    // nothing at all until the first change arrived.
    this.#renderAll(model.state);
  }

  /** The one place state reaches a view. Every view, every time. */
  #renderAll(state = this.#model.state): void {
    this.#pageView.render(state);
    for (const view of this.#screenViews) view.render(state);
  }

  /**
   * A screen's own view joins the bar. See the header for why this — and not
   * navigation — is what hides the page view.
   *
   * It is rendered IMMEDIATELY and not left waiting for the next model change,
   * for the identical reason the constructor paints once: a view that only
   * updated on change would be an empty bar until the balance happened to move.
   */
  attach(view: TopBarView): void {
    this.#screenViews.add(view);
    this.#pageView.setVisible(false);
    view.render(this.#model.state);
  }

  /**
   * A screen's view leaves. The page view comes back if that was the last one.
   *
   * IT DOES NOT DESTROY THE VIEW — whoever created it destroys it. The Pixi view
   * lives inside an `Application` that its scene is about to tear down, and a
   * controller reaching into that would be the same class of mistake as a scene
   * destroying a texture source it only borrowed.
   *
   * Detaching something that was never attached is IGNORED, not thrown: the same
   * discipline as an illegal state-machine event (§10.2). The path is real — a
   * double teardown, or a screen that failed to boot — and crashing on it would
   * be a worse bug than doing nothing.
   */
  detach(view: TopBarView): void {
    if (!this.#screenViews.delete(view)) return;
    if (this.#screenViews.size === 0) this.#pageView.setVisible(true);
  }

  /**
   * Home. Ignored — not thrown, not logged as an error — when disabled.
   *
   * Same discipline as the spin machine's illegal events (§10.2): a press that
   * makes no sense in the current state is simply not an event. The button is
   * also visually disabled, so this path is reached only by a synthetic click,
   * and crashing on one would be a worse bug than doing nothing.
   */
  home(): void {
    if (!this.#model.homeEnabled) return;
    this.#onHome();
  }

  /**
   * STEP 31: the profile panel. Ignored when disabled — `home`'s discipline, and
   * §10.2's. A synthetic press (the console, a test) is refused exactly as the
   * dark button refuses a finger: "the console cannot do something the button
   * does not".
   */
  profile(): void {
    if (!this.#model.profileEnabled) {
      if (import.meta.env.DEV) log.input(() => `[topbar] profile refused · connection ${this.#model.connectionReady ? 'READY' : 'NOT READY'} · screen ${this.#model.screenAllowsProfile ? 'allows it' : 'does not allow a modal now'}`);
      return;
    }
    if (import.meta.env.DEV) log.input(() => '[topbar] profile pressed → the profile panel');
    this.#onProfile();
  }

  store(): void {
    if (import.meta.env.DEV) log.input(() => '[topbar] store pressed — inert in v1 (ARCHITECTURE §6.3)');
  }

  menu(): void {
    // STEP 57: ☰ opens SETTINGS, in the lobby and in any game (it was inert since v1).
    if (import.meta.env.DEV) log.input(() => '[topbar] menu pressed → SETTINGS');
    this.#onMenu();
  }

  /**
   * The page's bar, gone.
   *
   * Nothing calls this — the controller lives as long as the page, like the
   * router and the stage fit. It exists for their reason: a thing that
   * subscribes with no way to unsubscribe is the leak step 06 is graded on.
   *
   * It destroys ONLY the page view. Attached views belong to their screens, and
   * a controller that destroyed them would be destroying display objects inside
   * a renderer it does not own.
   */
  destroy(): void {
    this.#unsubscribe();
    this.#screenViews.clear();
    this.#pageView.destroy();
  }
}
