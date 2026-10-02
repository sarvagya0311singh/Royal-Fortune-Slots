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
//
// STEP 22 GAVE THE BALANCE A SECOND, TEMPORARY VALUE: THE PREDICTION. §7.5 —
// "the balance in the top bar drops by the bet IMMEDIATELY, before any server
// has been heard from … but the number the client shows is a PREDICTION, not a
// decision. Every server message overwrites it wholesale." So there are two
// fields and they are never confused:
//
//   #balance     the AUTHORITY. Only ever a number a server sent. `balance` reads
//                it and every server message writes it (see `main.ts`).
//   #prediction  a GUESS, computed ONCE, for display, by `predictDebit` on the
//                press. Any write of `balance` destroys it — including a write
//                of the SAME number, which is the case that matters: a spin that
//                never reached the server returns the old balance, and the guess
//                must still go.
//
// The views are handed the number to SHOW (`state.balance`: the guess while one
// stands, the authority otherwise). Nothing reads the guess back as money.

/** Which screen is showing. The router owns this from step 05. */

// THE `money` CHANNEL (logging pass): every prediction and every server balance,
// as the model receives them. toLocaleString, never formatCoins (step 21 counts it).
import { log } from '../../core/log';

export type Route = 'lobby' | 'game';

/** A snapshot handed to a view. Everything a view needs, nothing it doesn't. */
export interface TopBarState {
  /**
   * THE NUMBER TO SHOW — since step 22 not always the server's. While a spin's
   * debit is predicted and unanswered this is the prediction; otherwise it is
   * the last server balance. A view renders it and never does sums with it.
   */
  readonly balance: number;
  /** True while `balance` above is the client's prediction, not a server number. Step 22. */
  readonly predicted: boolean;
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
  /** Step 22's guess. `null` whenever the last word was the server's. See the header. */
  #prediction: number | null = null;

  readonly #listeners = new Set<TopBarListener>();

  // -- the facts -----------------------------------------------------------
  //
  // THREE RAW NUMBERS FOR LEVELS, NEVER A PERCENTAGE (§9.7). The bar fill
  // (xp / xpToNext) and the caption ("66% TO LEVEL 5") are both derived in the
  // view, so they cannot disagree with each other or with the numbers. Storing
  // a percentage alongside the numbers is exactly how two things that must
  // agree stop agreeing — and a later "1,320 / 2,000 XP" readout then needs no
  // model change at all.

  /** THE AUTHORITY — the last number a server sent. Never the prediction. */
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
    // ── THE AUTHORITY REPLACING THE PREDICTION (step 22) ─────────────────────
    // Every server number lands here, and it overwrites the guess WHOLESALE:
    // the prediction is dropped whatever it was and whatever this number is.
    // The early return is kept only for the case where nothing on screen would
    // change — no guess standing AND the same number — so a server message that
    // merely equals the prediction (§12.2's invisible reconciliation) still
    // clears it, and one that equals the OLD balance (a spin that never
    // happened) still puts the old balance back on screen.
    const hadPrediction = this.#prediction !== null;
    if (import.meta.env.DEV) log.money(() => `server balance ${value.toLocaleString('en-US')} (model had ${this.#balance.toLocaleString('en-US')}${hadPrediction ? `, prediction ${String(this.#prediction?.toLocaleString('en-US'))} dropped` : ''})`);
    this.#prediction = null;
    if (value === this.#balance && !hadPrediction) return;
    this.#balance = value;
    this.#emit();
  }

  /**
   * THE PREDICTION — §7.5's optimistic debit, on the press. Step 22.
   *
   * The last server balance minus the bet, computed ONCE and SHOWN, never kept
   * as money: it is not written to `#balance`, nothing reads it back to compute
   * anything, and the next write of `balance` — the spin's `balanceAfterBet`, or
   * the answer to the ask after a failure — destroys it. It is built on the
   * AUTHORITY, not on a previous guess, so a guess can never be built on a guess.
   *
   * `bet` is coins from the config's own ladder (`betLevels[level]`), which the
   * stepper already shows; the client never decides what a level costs, it only
   * repeats what the server's ladder said.
   */
  predictDebit(bet: number): void {
    if (!Number.isInteger(bet) || bet <= 0) {
      throw new Error(
        `TopBarModel.predictDebit: a bet is a positive whole number of coins, got ${String(bet)}.`,
      );
    }
    // ↓ THE PREDICTION. The only subtraction of money in the client, and it
    //   produces a number to DISPLAY. `set balance` above is the authority that
    //   replaces it.
    this.#prediction = this.#balance - bet;
    if (import.meta.env.DEV) log.money(() => `prediction ${String(this.#prediction?.toLocaleString('en-US'))} = ${this.#balance.toLocaleString('en-US')} − bet ${bet.toLocaleString('en-US')} (shown, not kept)`);
    this.#emit();
  }

  /** The standing guess, or `null`. Read by the debug handles; never by money. */
  get prediction(): number | null {
    return this.#prediction;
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
      // What to SHOW: the guess while one stands, the server's number otherwise.
      balance: this.#prediction ?? this.#balance,
      predicted: this.#prediction !== null,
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
