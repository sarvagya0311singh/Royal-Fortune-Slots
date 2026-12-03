// client/src/game/SpinButtonIntents.ts — §10.4's table, and the gestures that
// index it. Step 18.
//
// Today: turns pointer traffic on one sprite into one of two gestures, looks
// the gesture up against the machine's current state, and hands back an intent.
// Later: unchanged in shape. §10.4's five rows are the whole of the player's
// vocabulary on this button, and free spins adds none of them.
//
// ---------------------------------------------------------------------------
// "TWO SMALL MACHINES TALKING" — AND THIS ONE IS THE SMALL ONE
// ---------------------------------------------------------------------------
//
// §13 row 18's learning goal is "separating input intent from game state". The
// separation is the whole file:
//
//   - **It READS `fsm.state` and never assigns it.** Nothing here calls `send`
//     either; it NAMES an intent and the caller does. `SpinFsm` is still the
//     only thing in the client that can change the state (step 17's test C).
//   - **It does not duplicate `transitions.ts` and does not decide legality.**
//     A tap in `EVALUATING` resolves to nothing here, but not because this file
//     knows `EVALUATING` has no `SPIN_PRESSED` row — it is because §10.4 gives a
//     tap no meaning there. (This sentence said `STOPPING` until 2026-09-25;
//     the amendment gave a tap in `STOPPING` a meaning and left it stale.) The two tables answer different questions: §10.4
//     asks *what did the player MEAN*, §10.1 asks *is that LEGAL now*. If they
//     ever disagree, `send` wins, silently and with a console line, which is
//     exactly §10.2's design.
//   - **It owns no state of its own except the gesture in progress** — one
//     timer and the pointer id. Turbo is not here (it is the screen's boolean),
//     autoplay is not here (it is its own controller), and `wantsStop` is not
//     here (it is the motion's flag).
//
// ---------------------------------------------------------------------------
// POINTER EVENTS, NOT `click`, AND NOT `pointertap` EITHER
// ---------------------------------------------------------------------------
//
// §10.4: *"On touch, a long press opens the browser context menu unless you use
// pointer events and cancel it. Do not build this with a `click` listener."*
//
// Step 15 used Pixi's `pointertap`, which is pointer-based and not a `click` —
// so it did not break the letter of that rule. It breaks the spirit of it the
// moment a hold exists: `pointertap` fires once, on release, and reports
// nothing about HOW LONG the finger was down. A gesture that has to distinguish
// 599 ms from 601 ms cannot be built on it.
//
// So: `pointerdown` starts the gesture, `pointerup` completes it,
// `pointerupoutside` and `pointercancel` abandon it, and a `contextmenu`
// listener on the CANVAS calls `preventDefault`. All four are needed and each
// covers a different way a press can end.
import type { Container, FederatedPointerEvent } from 'pixi.js';
import type { SpinEvent, SpinState } from '../core/fsm/transitions';
import { timing } from '../core/timing';

/**
 * §10.4's TABLE, as a table. Two gestures × seven states.
 *
 * `null` means the gesture means NOTHING in that state — not that it is
 * illegal, which is `transitions.ts`'s word, but that §10.4 gives it no
 * meaning. `'AUTOPLAY'` is not a `SpinEvent` and deliberately does not look
 * like one: §10.4 is explicit that *"autoplay is not a state"*, so it has no
 * row in `transitions.ts` and cannot be sent to the machine.
 *
 * Read against §10.4's five rows:
 *
 *   tap in IDLE or PRESENTING       → SPIN_PRESSED           ← rows 1
 *   tap in SPINNING or STOPPING     → STOP_PRESSED           ← row 2
 *   tap in SPINNING/STOPPING again  → the button is DISABLED ← row 3, see below
 *   hold 600 ms in IDLE or PRESENTING → autoplay on      ← row 4, see below
 *   tap during autoplay         → autoplay stops         ← row 5, see `intentFor`
 *                                 AND row 2 still holds  ← the 2026-09-25 reading
 *
 * **ROW 4 WAS AMENDED ON 2026-12-03** (the owner's ruling, step 59, option a).
 * It read "hold 600 ms in `IDLE` → autoplay on", and `hold.PRESENTING` was
 * `null`. After a MANUAL win the game stays in `PRESENTING` (Stage B loops until
 * the player presses), so a hold there swept the fill to full and did nothing —
 * reported by the owner as "autoplay does not work". A hold in `PRESENTING` now
 * means autoplay: it ends Stage B and starts the first autoplay spin, exactly
 * as a tap there ends it and spins once (`Autoplay.start`). docs/steps/59.
 *
 * **ROW 3 IS NOT IN THIS TABLE, AND THAT IS CORRECT.** "tap in `SPINNING` or
 * `STOPPING` again; ignored, the button is already disabled" is enforced by the
 * button being disabled — §10.3's enablement ANDed with `wantsStop` — so the second
 * tap never reaches a pointer listener at all. Encoding it here as well would
 * be a second guard for one rule, and step 17 deleted exactly that shape.
 * `ReelSpin.requestStop` refuses a second STOP anyway, and `STOP_PRESSED` is a
 * legal self-transition, so all three layers agree.
 */
export const SPIN_BUTTON_INTENTS: Readonly<
  Record<Gesture, Readonly<Record<SpinState, SpinEvent | 'AUTOPLAY' | null>>>
> = {
  tap: {
    IDLE: 'SPIN_PRESSED',
    PRESENTING: 'SPIN_PRESSED',
    SPINNING: 'STOP_PRESSED',
    // AMENDED 2026-09-25. `STOPPING` was `null` here, faithfully to §10.4 as
    // written. Step 18 measured that `SPINNING` lasts about twenty
    // milliseconds at normal latency while the reels turn for another three
    // and a half seconds in `STOPPING`, so a STOP the player could actually
    // press had nowhere to land. The owner amended §10.1, §10.3 and §10.4
    // together; this is §10.4's half. See docs/maintenance/stop-reachability.md.
    STOPPING: 'STOP_PRESSED',
    EVALUATING: null,
    ERROR: null,
    RECOVERING: null,
  },
  hold: {
    IDLE: 'AUTOPLAY',
    // AMENDED 2026-12-03 (step 59, the owner's ruling): was `null`. See row 4 above.
    PRESENTING: 'AUTOPLAY',
    SPINNING: null,
    STOPPING: null,
    EVALUATING: null,
    ERROR: null,
    RECOVERING: null,
  },
};

/** The two gestures this button can produce. §10.4 names no others. */
export type Gesture = 'tap' | 'hold';

/**
 * What a gesture turned out to mean — UP TO TWO THINGS AT ONCE.
 *
 * **CHANGED 2026-09-25 FROM A UNION TO A RECORD, and the reason is the shape of
 * the bug it fixes.** Step 18 wrote this as "an event, OR an autoplay switch,
 * OR nothing", and a union can only ever say one of those. §10.4's rows 2 and
 * 5 both apply to a tap during autoplay in `STOPPING` — the reels should slam
 * AND no next spin should be armed — and a type that could not express "both"
 * made one of the two rows unreachable. See `intentFor`.
 *
 * The old three variants are three corners of this record:
 * `{ event: X, autoplay: null }`, `{ event: null, autoplay: on }` and
 * `{ event: null, autoplay: null }`. The fourth corner, both non-null, is the
 * one that was missing. A tuple or a callback would also have carried two
 * values, but a tuple's positions have no names and a callback would have
 * this file DOING something — it still only names.
 */
export interface Intent {
  /** The event to send the machine, or `null` for none. */
  readonly event: SpinEvent | null;
  /** Turn autoplay on (`true`), off (`false`), or leave it alone (`null`). */
  readonly autoplay: boolean | null;
}

const NONE: Intent = { event: null, autoplay: null };

/**
 * The table, plus §10.4's ONE precedence rule.
 *
 * **"tap during autoplay → autoplay stops after the current spin" OUTRANKS
 * row 1**, and it has to: a player reaching for the button during autoplay
 * means "stop doing this", not "spin again". Rows 1 and 5 are about the SAME
 * thing — whether a next spin starts — and they disagree, so one must win.
 *
 * **IT DOES NOT OUTRANK ROW 2, and until 2026-09-25 it did.** Rows 2 and 5 are
 * about DIFFERENT things:
 *
 *     row 2  "tap in SPINNING (or STOPPING) → STOP_PRESSED"   — the spin in flight
 *     row 5  "tap during autoplay → autoplay stops AFTER the current spin"
 *                                                             — whether a NEXT spin is armed
 *
 * "After the current spin" governs ARMING, not the reels. So a tap during
 * autoplay does BOTH: autoplay goes off, and if the table gives the tap
 * `STOP_PRESSED` in this state, that is named too. Step 18's version returned
 * "autoplay off" unconditionally, which made row 2 unreachable for as long as
 * autoplay was on — a third behaviour that neither row describes, and the
 * owner felt it as "STOP does nothing during autoplay". The rejected reading —
 * the first tap cancels autoplay and a SECOND tap stops the reels — makes the
 * button need two presses to do the one thing the player obviously meant.
 * Recorded in docs/decisions.md as a READING of §10.4, not an amendment.
 *
 * **ONLY `STOP_PRESSED` PASSES THROUGH, BY THE OWNER'S RULING.** The table's
 * other event is `SPIN_PRESSED` (in `IDLE` and `PRESENTING` — the second is
 * exactly where autoplay stalls on a win), and passing that through would make
 * "stop autoplay" start one more paid spin. That is row 1 against row 5, and
 * row 5 wins.
 *
 * It is still a rule and not a row, because it is indexed on something the
 * table is not — whether the autoplay controller is running.
 *
 * "AFTER the current spin" is still the controller's word: this names
 * `autoplay: false` and the controller stops arming the next spin. Nothing
 * here, or anywhere, interrupts the round in flight EXCEPT the STOP the player
 * separately asked for, which lands on the stops the server already chose.
 */
export function intentFor(
  gesture: Gesture,
  state: SpinState,
  context: { readonly autoplay: boolean },
): Intent {
  const named = SPIN_BUTTON_INTENTS[gesture][state];
  if (context.autoplay) {
    // A HOLD DURING AUTOPLAY IS ALSO "AUTOPLAY OFF". §10.4 names only a tap,
    // but a hold begins with a press and the player has already said what they
    // want by the time 600 ms is up; turning autoplay off twice is harmless and
    // turning it back on by accident would not be. The hold row has no
    // `STOP_PRESSED` anywhere, so a hold never slams — only a tap does.
    return { event: named === 'STOP_PRESSED' ? named : null, autoplay: false };
  }
  if (named === null) return NONE;
  if (named === 'AUTOPLAY') return { event: null, autoplay: true };
  return { event: named, autoplay: null };
}

/** What the recogniser needs from the world. Nothing else is reachable. */
export interface SpinButtonHost {
  /** The sprite the player presses. Hit-tested by Pixi. */
  readonly button: Container;
  /** The renderer's canvas, for the `contextmenu` listener. */
  readonly canvas: HTMLCanvasElement;
  /** Called with a gesture the moment it is recognised. */
  readonly onGesture: (gesture: Gesture) => void;
  /** 0 → 1 while a hold is in progress; `null` when there is no hold. */
  readonly onHoldProgress: (progress: number | null) => void;
}

export interface SpinButtonRecogniser {
  /** Remove every listener and cancel any hold in flight. */
  destroy(): void;
  /**
   * Abandon the gesture in flight, if any, and report NOTHING — no tap, no
   * hold. Called by `GameScreen` every time the button is disabled. See
   * "A DISABLED BUTTON ENDS THE GESTURE" below.
   */
  cancel(): void;
  /**
   * Is a press being tracked right now? Read from `window.controls.pressing()`.
   * Kept on the debug handle ON PURPOSE since 2026-09-25: a stranded `true`
   * here with no finger down is exactly what a dead button looked like from
   * the inside, and it should be read rather than felt next time.
   */
  pressing(): boolean;
  /** TEMPORARY DEBUG: how many listeners are attached. Counted, not asserted. */
  listenerCount(): number;
}

/**
 * Attach the recogniser. It is the only thing in the client that listens to
 * this button.
 *
 * ---------------------------------------------------------------------------
 * A HOLD MUST NOT ALSO FIRE A TAP
 * ---------------------------------------------------------------------------
 *
 * Once `timing.holdToAutoplay` has elapsed the gesture IS a hold, it has
 * already been reported, and the release reports nothing. A release at 599 ms
 * is a tap; at 601 ms it is silence. Without that, turning autoplay on with a
 * hold would immediately start a manual spin as the finger came up — which
 * looks like autoplay working and is a different thing happening.
 *
 * The timer fires the hold rather than the release measuring elapsed time, and
 * that is deliberate: §10.4 says a hold is *"invisible unless the pill shows a
 * fill sweeping across it"*, so the player must be told at 600 ms, not at
 * whatever later moment they happen to let go.
 *
 * ---------------------------------------------------------------------------
 * A DISABLED BUTTON ENDS THE GESTURE — `cancel()`, and why it exists
 * ---------------------------------------------------------------------------
 *
 * Added 2026-09-25 after it was REPRODUCED, not reasoned about. Pixi's
 * `EventBoundary.notifyTarget` returns early for any target that is not
 * `isInteractive()`, so once `GameScene.setSpinEnabled(false)` has set
 * `eventMode = 'none'`, the sprite receives neither `pointerup` NOR
 * `pointerupoutside` for a press it already received the `pointerdown` of.
 * `pointerId` was then stranded non-null and `onDown`'s one-pointer guard
 * refused every later press:
 *
 *   - on TOUCH, where every contact gets a new pointer id, the button was
 *     dead for the rest of the screen's life;
 *   - with a MOUSE, whose id never changes, one press was swallowed — its
 *     release closed the stranded gesture instead of starting a new one;
 *   - and in both, the stranded 600 ms timer was STILL ARMED, and fired
 *     `hold` into whatever state the machine had reached — measured turning
 *     autoplay on in `IDLE` with no finger on the button.
 *
 * The fix is that disabling the button ends the gesture, from the one place
 * that decides enablement. It was chosen over a second `pointerup` listener on
 * the canvas because that would give one gesture two owners — the sprite for
 * a live button and the canvas for a dark one — and two owners of one gesture
 * is the same shape as the two sources of truth this session also removed.
 * It is also what a disabled button MEANS: a release onto a dark button must
 * not complete a tap, and a hold must not survive the button going dark.
 */
export function attachSpinButton(host: SpinButtonHost): SpinButtonRecogniser {
  /** The pointer id being tracked, or null between gestures. */
  let pointerId: number | null = null;
  /** The 600 ms timer, or null. Cleared on every path out of a press. */
  let holdTimer: ReturnType<typeof setTimeout> | null = null;
  /** True once the hold has fired, so the release knows to say nothing. */
  let held = false;
  /** When the press began, for the sweep. The timer's own clock. */
  let pressedAt = 0;
  /** The sweep's animation frame, or null. Cancelled beside the timer. */
  let sweepFrame: number | null = null;

  /**
   * THE SWEEP, ANIMATED. §10.4: "A hold is invisible unless the pill shows a
   * fill sweeping across it while held."
   *
   * **TWO CLOCKS, AND THEY CANNOT DISAGREE ABOUT WHEN THE HOLD BEGAN.** The
   * DECISION is the `setTimeout` below, because `timing.holdToAutoplay` has to
   * be exact — a frame-quantised hold would make the 599/601 boundary a
   * ±16 ms question and the test of it meaningless. The DISPLAY is this loop,
   * because a fill that jumped from empty to full would not be a sweep. Both
   * measure from `pressedAt`, which is written once, in `onDown`.
   *
   * It runs only while a press is being tracked and is cancelled in `end()`,
   * next to the timer and on every path out — including `destroy`.
   */
  const sweep = (): void => {
    if (pointerId === null) return;
    const progress = Math.min(1, (performance.now() - pressedAt) / timing.holdToAutoplay);
    host.onHoldProgress(progress);
    if (progress < 1) sweepFrame = requestAnimationFrame(sweep);
    else sweepFrame = null;
  };

  const clearHold = (): void => {
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    if (sweepFrame !== null) {
      cancelAnimationFrame(sweepFrame);
      sweepFrame = null;
    }
    host.onHoldProgress(null);
  };

  const end = (): void => {
    pointerId = null;
    held = false;
    clearHold();
  };

  const onDown = (event: FederatedPointerEvent): void => {
    // ONE POINTER AT A TIME. A second finger arriving mid-hold is ignored
    // rather than restarting the timer — two fingers on one button is not a
    // gesture §10.4 names, and the most surprising thing it could do is cancel
    // a hold the player is in the middle of.
    if (pointerId !== null) return;
    pointerId = event.pointerId;
    held = false;
    pressedAt = performance.now();
    host.onHoldProgress(0);
    sweepFrame = requestAnimationFrame(sweep);
    holdTimer = setTimeout(() => {
      holdTimer = null;
      held = true;
      // The sweep is complete and STAYS complete until the release; the view
      // decides how to show that. Reporting `1` rather than `null` is what
      // makes "the hold landed" visible rather than looking like a cancel —
      // and it is set here as well as by the loop because the loop may not get
      // a frame between 599 and 600 ms.
      host.onHoldProgress(1);
      host.onGesture('hold');
    }, timing.holdToAutoplay);
  };

  const onUp = (event: FederatedPointerEvent): void => {
    if (pointerId !== event.pointerId) return;
    const wasHeld = held;
    end();
    // THE HOLD ALREADY SPOKE. See the note above.
    if (!wasHeld) host.onGesture('tap');
  };

  /**
   * `pointerupoutside` — released with the pointer dragged off the button —
   * and `pointercancel`, which the browser fires when it takes the pointer
   * over for a scroll or a gesture of its own. **Both CANCEL, neither
   * completes**, which is what makes dragging off the button a way to change
   * your mind. `pointertap` gave this for free and a hold-aware recogniser has
   * to do it by hand.
   */
  const onAbandon = (event: FederatedPointerEvent): void => {
    if (pointerId !== event.pointerId) return;
    end();
  };

  /**
   * §10.4's context menu. On touch, a press held past the platform's own
   * threshold opens the browser menu over the top of the game — and the
   * player's finger is then holding a menu instead of a button.
   *
   * On the CANVAS and not on the sprite: `contextmenu` is a DOM event and Pixi
   * has no federated equivalent, so the sprite never sees it. The canvas is the
   * whole game surface, and there is nothing on it a context menu is useful
   * for.
   */
  const onContextMenu = (event: Event): void => {
    event.preventDefault();
  };

  host.button.on('pointerdown', onDown);
  host.button.on('pointerup', onUp);
  host.button.on('pointerupoutside', onAbandon);
  host.button.on('pointercancel', onAbandon);
  host.canvas.addEventListener('contextmenu', onContextMenu);

  return {
    destroy(): void {
      // THE TIMER FIRST. A 600 ms timer still armed after the screen is gone is
      // the classic version of this leak: it fires into a destroyed scene and
      // either throws or, worse, quietly turns autoplay on for a game the
      // player has left. `end()` clears it on every other path too.
      end();
      host.button.off('pointerdown', onDown);
      host.button.off('pointerup', onUp);
      host.button.off('pointerupoutside', onAbandon);
      host.button.off('pointercancel', onAbandon);
      host.canvas.removeEventListener('contextmenu', onContextMenu);
    },
    cancel(): void {
      // The same `end()` every other path out of a press uses — pointer id,
      // `held`, the timer and the sweep, together — and deliberately NOT
      // `onAbandon`, which needs an event whose pointer id matches. There is no
      // event here: the button went dark and nothing will be delivered.
      end();
    },
    pressing(): boolean {
      return pointerId !== null;
    },
    listenerCount(): number {
      return (
        (host.button.listenerCount('pointerdown') ?? 0) +
        (host.button.listenerCount('pointerup') ?? 0) +
        (host.button.listenerCount('pointerupoutside') ?? 0) +
        (host.button.listenerCount('pointercancel') ?? 0)
      );
    },
  };
}
