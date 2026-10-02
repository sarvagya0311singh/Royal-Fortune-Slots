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
// THE `fsm` CHANNEL (logging pass). §10.2's ignored-event line goes through it
// with its text BYTE-IDENTICAL; the transport changed, which §10.2's code block
// shows as `console.debug` — a recorded divergence, see docs/maintenance/logging.md.
import { log } from '../log';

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

/**
 * What `send` can honestly report. **CHANGED 2026-09-25 FROM A BOOLEAN.**
 *
 * Under run-to-completion (see `send`) a send made during a notification is
 * QUEUED, and at that moment nobody knows whether it will be accepted: legality
 * is decided when the queue reaches it, against whatever state the machine is
 * in then. A boolean would have had to lie in one direction or the other —
 * `true` for "queued" makes it mean two things, and `false` would report a
 * refusal that has not happened. `void` on that one path would make the return
 * `boolean | void`, which every reader must narrow and which still throws away
 * the one fact that is known: that it was queued.
 *
 * So three words, each of them true when returned. Nothing in the client
 * branches on this (see `send`'s doc), which is what made changing it cheap;
 * the debug handle `window.fsm.send` passes it through so a console reader
 * sees which of the three happened.
 *
 * **A HAZARD THE BOOLEAN DID NOT HAVE:** all three strings are truthy, so an
 * `if (fsm.send(e))` written by habit would silently always pass. Nothing
 * writes that today; compare against `'accepted'`.
 */
export type SendResult = 'accepted' | 'ignored' | 'queued';

/** How many transitions the overlay shows. §10.6: "the last ten". */
const HISTORY_LIMIT = 10;

/**
 * THE RUNAWAY CAP: how many QUEUED events one outermost `send` may drain.
 *
 * The longest legitimate chain today is two: `send(REELS_LANDED)` enters
 * `EVALUATING`, whose work queues `NO_WINS`; draining that enters `IDLE`, where
 * autoplay queues `SPIN_PRESSED`; draining that enters `SPINNING`, whose work
 * is asynchronous. Thirty-two is sixteen times that — room for free spins'
 * intro and outro states to add links — and small enough that a listener
 * sending unconditionally fails in well under a millisecond, with a message a
 * person can read, instead of hanging the tab.
 */
const DRAIN_LIMIT = 32;

/**
 * THE INSTRUMENT THAT WOULD HAVE CAUGHT DEBT ITEM 32. Called on every
 * notification, before any listener is told anything.
 *
 * A listener is only ever meant to hear about a ROW of §10.1's table. The
 * double-debit bug was a listener being handed `(EVALUATING, NO_WINS,
 * SPINNING)`, which is not a row — and a triple that is not a row is the
 * signature of that whole class of bug. Under run-to-completion such a triple
 * is impossible by construction, **which is exactly why this has to exist and
 * why it was made to fire on purpose before it was trusted** (see
 * docs/maintenance/run-to-completion.md): a check that cannot fail today is
 * only worth anything if it is known to fail on the day the construction
 * breaks.
 *
 * §12.4's posture for unhandled events, copied: **throws in development**, so a
 * broken triple cannot become a feature that silently does something; **logged
 * in production**, so a player is not handed an exception for a bookkeeping
 * fault the machine can survive.
 */
export function assertIsRow(from: SpinState, event: SpinEvent, to: SpinState): void {
  const row: Readonly<Partial<Record<SpinEvent, SpinState>>> = transitions[from];
  if (row[event] === to) return;
  const message =
    `[fsm] a listener was about to be told ${from} --${event}--> ${to}, which is not a row ` +
    `of §10.1's table (${from} + ${event} is ${row[event] ?? 'not a row at all'}). Every ` +
    'notification must describe one real transition; a triple that is not a row means a ' +
    'send was nested inside a notification or a listener was handed a state it did not enter.';
  if (import.meta.env.DEV) throw new Error(message);
  log.error(message);
}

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

  /**
   * Events sent DURING a notification, waiting for the outermost `send` to
   * reach them. Empty at every moment no `send` is on the stack. See `send`.
   */
  readonly #queue: SpinEvent[] = [];

  /**
   * True while a `send` is on the stack — its own notification AND its drain.
   * THE ONE FLAG. Whoever finds it false owns the drain; everyone else queues.
   */
  #draining = false;

  /** Set by `dispose`. A disposed machine drains nothing and accepts nothing. */
  #disposed = false;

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
   * @returns `'accepted'` or `'ignored'` for an event applied now, `'queued'`
   *   for one sent during a notification (see `SendResult` for why this is no
   *   longer a boolean). Callers are free to ignore it; nothing in the client
   *   branches on it, because branching on it would be the scattered guard
   *   clause coming back in a new coat.
   *
   * ---------------------------------------------------------------------------
   * RUN-TO-COMPLETION. ADDED 2026-09-25; CLOSES DEBT ITEM 32.
   * ---------------------------------------------------------------------------
   *
   * **A `send` made while listeners are being notified is QUEUED, and the
   * outermost `send` drains the queue, in order, after its own notification
   * loop has finished. No `send` is ever nested.** So:
   *
   *   - every listener hears about exactly one transition per notification;
   *   - every `(from, event, to)` it is handed IS a row of §10.1's table
   *     (`assertIsRow` checks, on every notification);
   *   - `#state` cannot change during a notification loop, so "read it fresh"
   *     and "capture `next`" are the same thing — and `next` is what is passed.
   *
   * **LEGALITY IS DECIDED AT DRAIN TIME, NOT AT SEND TIME.** A queued event is
   * looked up against the state the machine is in when the queue reaches it,
   * which can differ from the state it was in when the event was sent: autoplay
   * queues `SPIN_PRESSED` because it was told `IDLE`, and if something queued
   * ahead of it had already moved the machine on, that `SPIN_PRESSED` is judged
   * against the new state and may be ignored. That is what run-to-completion
   * MEANS — the table judges every event against the machine as it actually is
   * — and it is the one place a reader who knew step 17's version will expect
   * the old behaviour, which is why it is written here.
   *
   * **THE DRAIN IS THE OUTERMOST SEND's JOB AND NOBODY ELSE's.** One flag,
   * `#draining`, set by whichever `send` finds it false and cleared in its
   * `finally`. Every listener — for the outer event and for every drained one —
   * runs inside that window, so any `send` a listener makes sees the flag true
   * and takes the queue branch, which only pushes and returns. The queue branch
   * never calls `#apply`, and `#apply` never calls `send`'s drain; so there is
   * exactly one loop on the stack and it cannot recurse.
   *
   * **A RUNAWAY QUEUE FAILS LOUDLY.** More than `DRAIN_LIMIT` drained events
   * from one outer send throws, naming what was still queued and the last
   * events drained. It throws in production too, unlike `assertIsRow`: the
   * alternative is not a degraded game, it is a frozen tab.
   *
   * If anything throws mid-drain — a listener, or the cap — the `finally`
   * DISCARDS what is left rather than letting a later, unrelated `send` drain
   * it. An event queued during a notification that blew up describes a world
   * that no longer exists.
   */
  send(event: SpinEvent): SendResult {
    if (this.#disposed) {
      if (import.meta.env.DEV) log.fsm(() => `[fsm] ignored ${event}: this machine was disposed with its screen`);
      return 'ignored';
    }
    if (this.#draining) {
      this.#queue.push(event);
      return 'queued';
    }
    this.#draining = true;
    try {
      const result = this.#apply(event);
      const trail: string[] = [];
      while (this.#queue.length > 0 && !this.#disposed) {
        if (trail.length === DRAIN_LIMIT) {
          throw new Error(
            `[fsm] run-to-completion drained ${String(DRAIN_LIMIT)} queued events from one ` +
              `send(${event}) and the queue is still not empty — a listener is sending on every ` +
              `notification. Still queued: [${this.#queue.join(', ')}]. Last drained, as ` +
              `state + event: ${trail.slice(-6).join(' ; ')}.`,
          );
        }
        const queued = this.#queue.shift() as SpinEvent;
        trail.push(`${this.#state} + ${queued}`);
        this.#apply(queued);
      }
      return result;
    } finally {
      this.#queue.length = 0;
      this.#draining = false;
    }
  }

  /**
   * One event, applied now. The body `send` had before 2026-09-25, with one
   * change: listeners are handed the captured `next`.
   */
  #apply(event: SpinEvent): 'accepted' | 'ignored' {
    // Typed as a partial row: each of the seven rows names only the events that
    // state accepts, so the lookup is `undefined` for the other sixty-four of
    // the seventy-seven (state, event) pairs. That `undefined` IS the rule.
    const row: Readonly<Partial<Record<SpinEvent, SpinState>>> = transitions[this.#state];
    const next = row[event];

    if (next === undefined) {
      this.#ignored += 1;
      this.#ignoredTotal += 1;
      if (import.meta.env.DEV) log.fsm(() => `[fsm] ignored ${event} in ${this.#state}`);
      for (const listener of [...this.#ignoredListeners]) listener();
      return 'ignored';
    }

    const from = this.#state;
    this.#state = next;
    this.#ignored = 0;
    if (import.meta.env.DEV) log.fsm(() => `${from} --${event}--> ${next}`);

    this.#history.push({ from, event, to: next, at: Math.round(performance.now()) });
    if (this.#history.length > HISTORY_LIMIT) this.#history.shift();

    // ---------------------------------------------------------------------
    // WHAT LISTENERS ARE TOLD, AND THE TWO FIXES IT HAS HAD.
    //
    // THE HAZARD (step 17). §10.2's second discipline is "entering a state
    // starts the work; the work reports back with an event", and SOME WORK IS
    // SYNCHRONOUS. Entering `EVALUATING` applies the server's balance and then
    // immediately sends `WINS_FOUND` or `NO_WINS`. Before run-to-completion
    // that was a NESTED `send`, from inside this loop, which completed before
    // this loop resumed. With a captured `next`, the listeners after the nested
    // one were handed `EVALUATING` although the machine had already reached
    // `PRESENTING` — and §10.3's button enablement, a pure function of the
    // state, left the spin button DISABLED in `PRESENTING` on every winning
    // spin. A real bug, produced entirely by telling a subscriber about a state
    // that was no longer current.
    //
    // THE FIRST FIX (step 17): hand every listener `this.#state`, read fresh
    // on each iteration, so each was told the truth at the moment it was
    // called. It fixed the button, and its note said the consequence was
    // "correct for anything whose job is 'make the world match the machine' —
    // which is every subscriber there is".
    //
    // THE BUG THE FIRST FIX CAUSED (debt item 32, live from step 18 until
    // 2026-09-25). `GameScreen`'s effects subscriber is NOT "make the world
    // match the machine" — it is "entering a state starts the work", and that
    // is not idempotent. Step 18 added autoplay, whose listener sends
    // `SPIN_PRESSED` from inside the `NO_WINS` notification. The nested send
    // entered `SPINNING` and started request A; then the OUTER loop resumed,
    // read `this.#state`, and told the effects subscriber `(to SPINNING, from
    // EVALUATING, event NO_WINS)` — a triple that is not a row of the table —
    // and it entered `SPINNING` again: request B. Two paid rounds per chained
    // autoplay spin, and step 18's `to === from` guard could not see it
    // because `from` belonged to the outer transition. Measured: 7
    // `SPIN_PRESSED`, 13 posts, 13 settled rounds.
    //
    // WHY RUN-TO-COMPLETION REMOVES THE HAZARD INSTEAD OF COMPENSATING FOR IT.
    // The fresh read was a correction for listeners arriving LATE to a state
    // that had moved on underneath them. Under run-to-completion nothing moves
    // underneath them: a send from a listener waits in `#queue` until this
    // loop is over, so `#state === next` for every iteration and there is no
    // stale state to correct. The winning spin now goes `REELS_LANDED →
    // EVALUATING` (every listener told EVALUATING; the button goes dark), THEN
    // the drain applies `WINS_FOUND → PRESENTING` (every listener told
    // PRESENTING; the button comes back). Both notifications happen, in order,
    // each with its own real triple — which the first fix could not offer,
    // because it traded the intermediate state away to get the final one right.
    //
    // The copy is still the other half: a listener that unsubscribes itself
    // must not mutate the set being iterated. And a listener that DISPOSES the
    // machine — a screen torn down from inside a notification — stops the
    // loop, so no listener after it is told about a round that belongs to a
    // screen which no longer exists.
    // ---------------------------------------------------------------------
    assertIsRow(from, event, next);
    for (const listener of [...this.#listeners]) {
      if (this.#disposed) break;
      listener(next, from, event);
    }

    return 'accepted';
  }

  /**
   * TEARDOWN. Discard the queue and refuse every later `send`.
   *
   * Step 18 found a 600 ms timer that outlived its screen and fired into it;
   * a queued event is the same shape with a shorter fuse. If a screen is torn
   * down from INSIDE a notification — which the router does synchronously, so
   * it is reachable the moment any listener navigates — the events queued
   * behind that notification describe a round nobody is looking at, and
   * draining them would run their entry work against a destroyed scene. So
   * they are dropped, the current notification loop stops at the next
   * listener, and the machine accepts nothing more. `GameScreen.teardown`
   * calls it before anything else about the machine is taken apart.
   *
   * Listeners are NOT cleared here: each owner removes its own, and the
   * ten-lap test counts them — a dispose that emptied the set would make that
   * count read zero whether or not anything leaked.
   */
  dispose(): void {
    this.#disposed = true;
    this.#queue.length = 0;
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
