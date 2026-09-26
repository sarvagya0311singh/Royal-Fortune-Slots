// client/src/game/Autoplay.ts — §10.4's small controller. Step 18.
//
// Today: fires `SPIN_PRESSED` whenever the machine returns to `IDLE`, and
// cancels itself on `REQUEST_FAILED`. Later: step 20 adds §11.2's autoplay
// variant of the win presentation — Stage A, the total, then
// `PRESENTATION_DONE` — which is what will let this reach `IDLE` after a win.
// Nothing in THIS file changes for that.
//
// ---------------------------------------------------------------------------
// IT IS §10.4's TWO SENTENCES, BUILT LITERALLY
// ---------------------------------------------------------------------------
//
//   "Autoplay is not a state. It is a small controller that fires
//    SPIN_PRESSED whenever the machine returns to IDLE. It cancels itself on
//    REQUEST_FAILED — otherwise it keeps firing spins into a dead connection
//    and piles up unresolved rounds."
//
// So: one boolean, one subscription, two rules. There is no autoplay state in
// `transitions.ts` and this file adds none; §10.5 lists autoplay under "never
// states — separate machines" and the reason is visible here — it would double
// every one of the seven states into an autoplaying and a manual variant to
// express one flag.
//
// **IT SUBSCRIBES RATHER THAN POLLING.** §10.2's second discipline is that the
// machine never polls and the work reports back with an event; the mirror of
// that is that things watching the machine are told rather than asking.
//
// ---------------------------------------------------------------------------
// IT WILL STALL IN `PRESENTING` ON THE FIRST WIN, AND THAT IS CORRECT HERE
// ---------------------------------------------------------------------------
//
// `PRESENTATION_DONE` has no firer until step 20 (step 17 recorded that), and
// §11.2 is explicit that the autoplay variant — Stage A, the total, then
// `PRESENTATION_DONE` — is what unsticks it. So an autoplay run stops dead on
// the first winning spin, sitting in `PRESENTING` with this controller waiting
// for an `IDLE` that will not come until the player taps.
//
// **THIS FILE DELIBERATELY DOES NOT FIRE `PRESENTATION_DONE` TO PAPER OVER
// IT.** §13 row 20's done-when is *"autoplay never gets stuck on a win"*, and
// making that true from here would make row 20's test pass before step 20 runs
// — a check that cannot fail, which this project has now caught seven times.
// Autoplay has to exist AND be able to get stuck before "it no longer gets
// stuck" measures anything. Recorded as debt; step 20 closes it.
//
// The player is not stuck either way: a tap turns autoplay off, and after that
// `PRESENTING`'s `SPIN_PRESSED` row means the next tap spins again. (Until
// 2026-09-25 this said "a tap spins again", which skipped the first tap: during
// autoplay a tap in `PRESENTING` has only ever meant "autoplay off".)
import type { SpinFsm } from '../core/fsm/SpinFsm';

export interface Autoplay {
  /** Is it running? What the button's face and the intent table's precedence read. */
  running(): boolean;
  /** Turn it on. Fires immediately if the machine is already `IDLE`. */
  start(): void;
  /**
   * Turn it off. §10.4: "tap during autoplay → autoplay stops AFTER the current
   * spin" — which is what this does by doing nothing to the round in flight.
   * There is no cancel, no interrupt and no unwinding HERE; no next spin is
   * armed. If the same tap also means STOP — it does in `SPINNING` and
   * `STOPPING`, by the 2026-09-25 reading of §10.4 — that is a separate
   * `STOP_PRESSED` the screen sends; this controller never touches the reels.
   */
  stop(): void;
  /** Unsubscribe. Called by the screen's teardown. */
  destroy(): void;
}

/**
 * @param fsm the machine to watch and to fire into. **It is handed the machine
 *   and not the screen**, so the only thing this controller can do to the world
 *   is send one event — it cannot touch the reels, the balance or the view.
 */
export function createAutoplay(fsm: SpinFsm): Autoplay {
  let on = false;

  const unsubscribe = fsm.onChange((to, _from, event) => {
    // §10.4, sentence two. **CHECKED BEFORE `on`**, so a failure that arrives
    // while autoplay is already off is still handled identically — and so that
    // the cancel cannot be skipped by any ordering of the two flags.
    if (event === 'REQUEST_FAILED') {
      on = false;
      return;
    }
    if (!on) return;
    // §10.4, sentence one. `IDLE` and ONLY `IDLE`: `PRESENTING` also accepts
    // `SPIN_PRESSED`, and firing there would make autoplay skip the win
    // presentation the moment step 20 builds it.
    if (to === 'IDLE') fsm.send('SPIN_PRESSED');
    // THE STALL, MADE LEGIBLE (2026-09-25). A DIAGNOSTIC, NOT A BEHAVIOUR: it
    // sends nothing and changes nothing. The owner met the stall in play and it
    // read as "autoplay randomly stops after one or two spins" — it is not
    // random, it is the first WIN, and debt item 14's generous placeholder
    // paytable makes that almost immediate. `PRESENTATION_DONE` is still fired
    // by nobody, for the reason in this file's header. Remove this line when
    // step 20 builds the firer; it will then be describing something false.
    if (to === 'PRESENTING') {
      console.info(
        '[autoplay] Stopped on a win, and that is expected until step 20. Autoplay only ' +
          'fires from IDLE, and PRESENTING has no PRESENTATION_DONE firer yet (debt item 26); ' +
          "§11.2's autoplay variant at step 20 closes it. To resume by hand: " +
          "window.fsm.send('PRESENTATION_DONE').",
      );
    }
  });

  return {
    running(): boolean {
      return on;
    },
    start(): void {
      if (on) return;
      on = true;
      // ARMED FROM WHEREVER THE MACHINE ALREADY IS. §10.4 says it fires
      // "whenever the machine returns to `IDLE`", and a hold in `IDLE` is the
      // only way to turn it on — so the machine is already there and no
      // transition is coming to trigger the subscription. Without this line,
      // turning autoplay on would do nothing until the player spun by hand,
      // which is the opposite of what they asked for.
      if (fsm.state === 'IDLE') fsm.send('SPIN_PRESSED');
    },
    stop(): void {
      on = false;
    },
    destroy(): void {
      on = false;
      unsubscribe();
    },
  };
}
