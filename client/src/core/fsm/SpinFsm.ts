// client/src/core/fsm/SpinFsm.ts — Tier 1, kernel. §10.2, and nothing else.
//
// Today: holds which of §10.1's seven states the round is in, applies the
// table, and tells subscribers. Later: unchanged. Free spins adds rows to
// `transitions.ts` and context to `GameScreen`; §10.5 is explicit that turbo,
// anticipation, sound and big-win banners are flags or phases and never states,
// and that autoplay, button intents, asset loading and the connection are
// separate machines. This file is finished in the way a table is finished.
//
// ---------------------------------------------------------------------------
// IT IS CONCRETE, NOT GENERIC, AND THAT IS A DECISION RATHER THAN LAZINESS
// ---------------------------------------------------------------------------
//
// There is no `StateMachine<S, E>`, no parameterised base class, no registry.
// §10 names four machines, which looks like four cases to generalise over, and
// it is one:
//
//   - **Button intents** — §10.4 is a TABLE OF GESTURES, not of states, and
//     §10.5 lists it under "never states — separate machines". Step 18 builds
//     it and it is an input layer, not a copy of this.
//   - **Autoplay** — §10.4, verbatim: "Autoplay is not a state. It is a small
//     controller that fires `SPIN_PRESSED` whenever the machine returns to
//     `IDLE`." A controller with a boolean.
//   - **Connection** — part 2, step 26. It does not exist and its states have
//     not been written down.
//
// So ONE real case exists. CLAUDE.md: a mechanism built before two real cases
// exist to compare is a guess about what will vary. **Step 26 will have two,
// and can generalise then if it still wants to** — at which point the shape can
// be designed against two real machines instead of one imagined one, and the
// change is mechanical because this file is sixty lines.
//
// XState is not used, for §10.6's reason: "its actors, guards and services
// would sit between the owner and the concept he is learning."
import type { SpinEvent, SpinState } from './transitions';
import { transitions } from './transitions';

/** One thing that happened. What the debug overlay lists (§10.6). */
export interface SpinTransition {
  readonly from: SpinState;
  readonly event: SpinEvent;
  readonly to: SpinState;
  /** `performance.now()`, rounded. Relative times are what read usefully. */
  readonly at: number;
}

/**
 * What a subscriber is told. §10.3's signature is `(to) => …`; `from` and
 * `event` follow it because the overlay wants them and a subscriber that does
 * not can ignore them.
 */
export type SpinListener = (to: SpinState, from: SpinState, event: SpinEvent) => void;

/** How many transitions the overlay shows. §10.6: "the last ten". */
const HISTORY_LIMIT = 10;

export class SpinFsm {
  /**
   * **NOTHING OUTSIDE THIS FILE ASSIGNS IT.** §10.2's first discipline, and a
   * `#` field is the only way to make that structurally true rather than a
   * convention — a public field could be written from anywhere and the write
   * would look exactly like a legitimate one in a diff.
   *
   * `IDLE` from construction: a machine that had no state until something
   * started it would make "nothing has happened yet" and "something is wrong"
   * the same reading, which is the failure shape step 12 recorded for
   * `undefined` debug handles.
   */
  #state: SpinState = 'IDLE';

  readonly #listeners = new Set<SpinListener>();

  /**
   * A SECOND, SEPARATE subscription, for events the table REFUSED.
   *
   * **IT IS SEPARATE AND NOT A FLAG ON `onChange`, AND THAT IS THE WHOLE
   * REASON IT EXISTS AS ITS OWN SET.** `onChange`'s subscribers include the one
   * that runs §10.2's entry work — `entering a state starts the work` — so
   * notifying them on an ignored event would re-enter `SPINNING` and start a
   * second request every time the player hammered the button. That is the exact
   * bug the table exists to prevent, reintroduced by the thing meant to
   * observe it.
   *
   * It was added because the overlay's "N ignored" line was measurably WRONG:
   * the count changes without the state changing, so an overlay that only
   * re-rendered `onChange` displayed a stale number between transitions. A
   * number on screen that is sometimes right is worse than no number, and
   * §10.6's overlay exists to answer "why didn't it spin?" — which is a
   * question about ignored events.
   *
   * One subscriber, the overlay. Nothing in the game reads it.
   */
  readonly #ignoredListeners = new Set<() => void>();

  /** A ring of the last ten. Oldest dropped. See `history`. */
  readonly #history: SpinTransition[] = [];

  /** Ignored events since the last accepted one. See `ignoredSinceChange`. */
  #ignored = 0;

  /** Every ignored event this machine has ever seen. */
  #ignoredTotal = 0;

  /** Read-only from outside. Everything else calls `send`. */
  get state(): SpinState {
    return this.#state;
  }

  /**
   * §10.2, THE RULE THAT KILLS A WHOLE BUG CLASS.
   *
   * ```ts
   * send(event) {
   *   const next = transitions[this.state]?.[event]
   *   if (!next) {
   *     console.debug(`[fsm] ignored ${event} in ${this.state}`)
   *     return false            // illegal events are IGNORED, not thrown
   *   }
   *   …
   * }
   * ```
   *
   * **ILLEGAL EVENTS ARE IGNORED, NOT THROWN**, and CLAUDE.md lists that among
   * the rules that are easy to break by accident. Hammer the spin button during
   * `STOPPING` and nothing happens, because `STOPPING` has no `SPIN_PRESSED`
   * row. Double spins and stop-during-evaluate die here rather than in five
   * scattered guard clauses — and a throw would turn the most ordinary thing a
   * player does into an exception somebody would then wrap in a `try`.
   *
   * @returns whether the event was accepted. Callers are free to ignore it;
   *   nothing in the client branches on it, because branching on it would be
   *   the scattered guard clause coming back in a new coat.
   */
  send(event: SpinEvent): boolean {
    // Typed as a partial row: each of the seven rows names only the events that
    // state accepts, so the lookup is `undefined` for the other sixty-five of
    // the seventy-seven (state, event) pairs. That `undefined` IS the rule.
    const row: Readonly<Partial<Record<SpinEvent, SpinState>>> = transitions[this.#state];
    const next = row[event];

    if (next === undefined) {
      this.#ignored += 1;
      this.#ignoredTotal += 1;
      console.debug(`[fsm] ignored ${event} in ${this.#state}`);
      for (const listener of [...this.#ignoredListeners]) listener();
      return false;
    }

    const from = this.#state;
    this.#state = next;
    this.#ignored = 0;

    this.#history.push({ from, event, to: next, at: Math.round(performance.now()) });
    if (this.#history.length > HISTORY_LIMIT) this.#history.shift();

    // ---------------------------------------------------------------------
    // WHY LISTENERS ARE TOLD `this.#state` AND NOT A CAPTURED `next`.
    //
    // §10.2's second discipline is "entering a state starts the work; the work
    // reports back with an event", and SOME WORK IS SYNCHRONOUS. Entering
    // `EVALUATING` applies the server's balance and then immediately sends
    // `WINS_FOUND` or `NO_WINS` — a nested `send`, from inside this loop,
    // which completes before this loop resumes.
    //
    // Reading the field fresh on each iteration means every listener is told
    // the truth AT THE MOMENT IT IS CALLED. With a captured `next`, the
    // listeners after the nested one would be handed `EVALUATING` although the
    // machine had already reached `PRESENTING` — and §10.3's button enablement,
    // which is a pure function of the state, would leave the spin button
    // disabled in `PRESENTING`. A real bug, reachable on every winning spin,
    // and produced entirely by telling a subscriber about a state that is no
    // longer current.
    //
    // The consequence, stated rather than discovered: a subscriber registered
    // AFTER the one that reports synchronously may never observe the
    // intermediate state. That is correct for anything whose job is "make the
    // world match the machine" — which is every subscriber there is — and
    // anything that needs to count transitions reads `history()`, which
    // records them in causal order because the push above happens first.
    //
    // The copy is the other half: a listener that unsubscribes itself must not
    // mutate the set being iterated.
    // ---------------------------------------------------------------------
    for (const listener of [...this.#listeners]) listener(this.#state, from, event);

    return true;
  }

  /**
   * Subscribe. **Returns its own unsubscribe** rather than offering an `off`
   * taking the same function back.
   *
   * A caller that has to hand the function back to remove it has to keep a
   * reference to it, and an arrow written inline at the call site is a
   * reference nobody kept — which is how a listener leak is written without
   * anybody doing anything wrong. Returning the remover makes teardown the
   * caller's ONE thing to store. Step 06's ten-lap test counts listeners, and
   * `listenerCount` below is what it counts.
   *
   * It does NOT fire on subscribe. It is called `onChange` and nothing has
   * changed; a caller wanting the current state applies it explicitly first
   * from `state`, which `GameScreen` does with the same function it subscribes.
   */
  onChange(listener: SpinListener): () => void {
    this.#listeners.add(listener);
    return (): void => {
      this.#listeners.delete(listener);
    };
  }

  /**
   * Subscribe to REFUSALS. See `#ignoredListeners` for why this is not a
   * parameter on `onChange`. Returns its own remover, same contract.
   */
  onIgnored(listener: () => void): () => void {
    this.#ignoredListeners.add(listener);
    return (): void => {
      this.#ignoredListeners.delete(listener);
    };
  }

  /**
   * The last ten transitions, oldest first. §10.6's overlay reads this.
   *
   * **IGNORED EVENTS ARE NOT IN IT**, deliberately — see `ignoredSinceChange`.
   */
  history(): readonly SpinTransition[] {
    return [...this.#history];
  }

  /**
   * How many events have been ignored since the last accepted one.
   *
   * §10.6's whole justification is that the overlay "turns every future 'why
   * didn't it spin?' into something you can just look at", and the answer to
   * that question is usually an IGNORED event rather than a transition. But an
   * ignored event is not a transition, and §10.6 asks for the last ten
   * TRANSITIONS — spending those ten slots on nine ignored `SPIN_PRESSED`s
   * would hide the history that explains how the machine got where it is.
   *
   * So: the ring holds transitions, `console.debug` holds every ignore with its
   * state and event (§10.2 prescribes exactly that line), and this one number
   * puts "you pressed, and it was refused" on screen without costing a slot.
   */
  ignoredSinceChange(): number {
    return this.#ignored;
  }

  /** Every ignore this machine has seen. The hammering test counts it. */
  ignoredTotal(): number {
    return this.#ignoredTotal;
  }

  /**
   * How many subscribers are attached.
   *
   * COUNTED, NOT ASSERTED, and that distinction has already cost this project
   * once: step 06 found a counter driven negative by no-op removes, which reads
   * as "nothing leaked" while measuring nothing at all. The ten-lap test reads
   * this number off the live `Set`, so a subscriber that was added and never
   * removed shows up as a number that climbs.
   */
  listenerCount(): number {
    return this.#listeners.size;
  }

  /** How many refusal subscribers are attached. Counted, same reason. */
  ignoredListenerCount(): number {
    return this.#ignoredListeners.size;
  }
}
