// client/src/ui/topbar/TopBarController.ts — clicks in, model changes out.
//
// Today: subscribes to the model, pushes every snapshot to whichever view is
// mounted, and turns the bar's five buttons into intent. THREE of those intents
// only log, because "inert" is a state that gets BUILT (§6.3) — the control is
// drawn, positioned, hit-testable and wired; only the behaviour behind it is
// absent. `home` stopped being one of them at step 05: it calls the `onHome`
// it was handed, which main.ts wires to the router. Later: `store` and
// `profile` open screens, and none of the wiring above changes.
//
// It exists between the model and the view so neither knows the other. The view
// reports "the player pressed home"; it does not know what home means. The
// model holds a route; it does not know a button exists.
import type { TopBarModel, TopBarState } from './TopBarModel';

/**
 * The small interface both views implement (§6.3).
 *
 * Three methods, named in the architecture — this is not a speculative plugin
 * interface. Step 08's TopBarPixiView implements exactly this, which is what
 * lets the controller stay untouched when it arrives.
 */
export interface TopBarView {
  render(state: TopBarState): void;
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

export class TopBarController implements TopBarIntents {
  readonly #model: TopBarModel;
  readonly #view: TopBarView;
  readonly #unsubscribe: () => void;
  readonly #onHome: () => void;

  /**
   * The view is built by a factory here rather than passed in, because the two
   * need each other: the controller pushes state to the view, and the view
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
     * `router/` and the bar stops being liftable into a second view at step 08.
     * Same direction `makeView` runs — the controller is told how, never what
     * by.
     */
    onHome: () => void,
  ) {
    this.#model = model;
    this.#onHome = onHome;
    this.#view = makeView(this);
    this.#unsubscribe = model.subscribe((state) => {
      this.#view.render(state);
    });
    // Paint once immediately: a view that only updated on change would show
    // nothing at all until the first change arrived.
    this.#view.render(model.state);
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

  profile(): void {
    console.log('[topbar] profile pressed — inert in v1 (ARCHITECTURE §6.3)');
  }

  store(): void {
    console.log('[topbar] store pressed — inert in v1 (ARCHITECTURE §6.3)');
  }

  menu(): void {
    console.log('[topbar] menu pressed — inert in v1 (ERRATA §1.8)');
  }

  destroy(): void {
    this.#unsubscribe();
    this.#view.destroy();
  }
}
