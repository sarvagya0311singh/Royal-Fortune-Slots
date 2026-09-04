// client/src/ui/topbar/TopBarModel.ts — the top bar's state, and nothing else.
//
// Today: five facts and a change notification. Later: the balance is written by
// server payloads (step 14+) and level/xp/xpToNext by the `levelUp` event and
// `xpGained` field (step 13+); the route is written by the router (step 05).
// The model does not change shape when any of that arrives — those are all
// writes to fields that already exist.
//
// It exists apart from the view because at step 08 a SECOND view (Pixi, on the
// game screen) renders this same state. That is the whole reason the split is
// built now, six steps before the payoff: if adding the second view forces a
// change in here, the split was drawn in the wrong place.
//
// It knows nothing about pixels, CSS, Pixi, or what a top bar looks like.

/** Which screen is showing. The router owns this from step 05. */
export type Route = 'lobby' | 'game';

/** A snapshot handed to a view. Everything a view needs, nothing it doesn't. */
export interface TopBarState {
  readonly balance: number;
  readonly level: number;
  readonly xp: number;
  readonly xpToNext: number;
  readonly route: Route;
  /** Derived from route. Not stored. See below. */
  readonly homeEnabled: boolean;
}

export type TopBarListener = (state: TopBarState) => void;

export class TopBarModel {
  // Hardcoded starting values this step. Earning XP needs the server and the
  // spin (§9.7) and arrives at step 13+; the balance becomes real at step 04.
  #balance = 50_000_000;
  #level = 4;
  #xp = 1_320;
  #xpToNext = 2_000;
  #route: Route = 'lobby';

  readonly #listeners = new Set<TopBarListener>();

  // -- the facts -----------------------------------------------------------
  //
  // THREE RAW NUMBERS FOR LEVELS, NEVER A PERCENTAGE (§9.7). The bar fill
  // (xp / xpToNext) and the caption ("66% TO LEVEL 5") are both derived in the
  // view, so they cannot disagree with each other or with the numbers. Storing
  // a percentage alongside the numbers is exactly how two things that must
  // agree stop agreeing — and a later "1,320 / 2,000 XP" readout then needs no
  // model change at all.

  get balance(): number {
    return this.#balance;
  }
  /**
   * Rejects a non-integer BEFORE storing it, and that ordering is the point.
   *
   * formatCoins throws on a fraction too, but by then it is too late: the model
   * already holds the bad value, and every later change to any *unrelated*
   * field re-renders, re-formats it and throws again. One bad assignment would
   * wedge the whole bar, and the stack would blame whichever innocent setter
   * ran next. Validating here means the failure names the assignment that
   * caused it and the bar keeps working. Found by testing, not by design.
   */
  set balance(value: number) {
    if (!Number.isInteger(value)) {
      throw new Error(
        `TopBarModel.balance must be a finite integer, got ${String(value)}. ` +
          'Coins are whole integers (ARCHITECTURE §9.1).',
      );
    }
    if (value === this.#balance) return;
    this.#balance = value;
    this.#emit();
  }

  get level(): number {
    return this.#level;
  }
  set level(value: number) {
    if (value === this.#level) return;
    this.#level = value;
    this.#emit();
  }

  get xp(): number {
    return this.#xp;
  }
  set xp(value: number) {
    if (value === this.#xp) return;
    this.#xp = value;
    this.#emit();
  }

  get xpToNext(): number {
    return this.#xpToNext;
  }
  set xpToNext(value: number) {
    if (value === this.#xpToNext) return;
    this.#xpToNext = value;
    this.#emit();
  }

  get route(): Route {
    return this.#route;
  }
  set route(value: Route) {
    if (value === this.#route) return;
    this.#route = value;
    this.#emit();
  }

  // -- the one derived value -----------------------------------------------

  /**
   * `home` is enabled everywhere except the lobby, because in the lobby there
   * is nowhere to go home to.
   *
   * THIS IS A GETTER, NOT A FIELD, AND THAT IS THE POINT OF THE STEP. There is
   * no `homeEnabled` to assign, so there is no way for the button's state and
   * the actual route to disagree — no code path exists that could set one
   * without the other. Replace this with a stored boolean and changing the
   * route stops moving the button, which is the break test in the step doc.
   */
  get homeEnabled(): boolean {
    return this.#route !== 'lobby';
  }

  /** An immutable snapshot for a view to render. */
  get state(): TopBarState {
    return {
      balance: this.#balance,
      level: this.#level,
      xp: this.#xp,
      xpToNext: this.#xpToNext,
      route: this.#route,
      homeEnabled: this.homeEnabled,
    };
  }

  /** Subscribe to changes. Returns the unsubscribe. */
  subscribe(listener: TopBarListener): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  #emit(): void {
    const snapshot = this.state;
    for (const listener of this.#listeners) listener(snapshot);
  }
}
