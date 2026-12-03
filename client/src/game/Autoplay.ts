// client/src/game/Autoplay.ts — §10.4's small controller. Step 18.
//
// Today: fires `SPIN_PRESSED` whenever the machine returns to `IDLE`, and
// cancels itself on `REQUEST_FAILED`. Since step 20 the machine reaches `IDLE`
// after a win too — `WinPresentation`'s autoplay variant fires
// `PRESENTATION_DONE` — so a run chains through wins. Nothing in THIS file's
// behaviour changed for that, as this line predicted at step 18.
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
// STEP 29 — ONE QUESTION BEFORE EACH SPIN IT FIRES: `mayPress()`, the game
// screen's out-of-coins check. A run whose next bet the player cannot afford
// stops there — autoplay turns itself off and the screen shows OUT OF COINS —
// rather than firing a spin the server would refuse with 402. The screen's own
// tap asks the same function, so the rule has one home.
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
// IT STALLED IN `PRESENTING` ON THE FIRST WIN UNTIL STEP 20 — THE RECORD
// ---------------------------------------------------------------------------
//
// **CLOSED AT STEP 20 (debt item 26), AND NOT FROM THIS FILE.** `WinPresentation`
// plays §11.2's autoplay variant — Stage A, the total, `autoPause`, then
// `PRESENTATION_DONE` — and the machine returns to `IDLE`, where the rule below
// fires the next spin exactly as it always has. Nothing in this file changed
// for that, as its first lines predicted. What follows is kept as the reasoning
// that made the stall correct for steps 18 and 19 (CLAUDE.md rule 4).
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
  /** Turn it on. Fires immediately if the machine is already `IDLE` or `PRESENTING` (step 59). */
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
 * @param mayPress STEP 29: asked before every `SPIN_PRESSED` this controller
 *   fires. `false` means the player cannot afford the next spin; the screen
 *   has already said so, and autoplay turns itself off.
 */
export function createAutoplay(fsm: SpinFsm, mayPress: () => boolean): Autoplay {
  let on = false;
  const fire = (): void => {
    if (mayPress()) {
      fsm.send('SPIN_PRESSED');
      return;
    }
    on = false;
  };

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
    if (to === 'IDLE') fire();
    // (STEP 20 REMOVED THE STALL DIAGNOSTIC that stood here — a `console.info`
    // on entering `PRESENTING` during autoplay, added 2026-09-25 so the stall
    // read as expected rather than random. It said to delete it when step 20
    // built the firer, because it would then describe something false: the
    // presentation now fires `PRESENTATION_DONE` after Stage A and `autoPause`,
    // and this controller's `IDLE` rule below picks the run straight back up.)
  });

  return {
    running(): boolean {
      return on;
    },
    start(): void {
      if (on) return;
      on = true;
      // ARMED FROM WHEREVER THE MACHINE ALREADY IS. §10.4 says it fires
      // "whenever the machine returns to `IDLE`", and a hold is the only way to
      // turn it on — so the machine is already where the hold was, and no
      // transition is coming to trigger the subscription. Without this line,
      // turning autoplay on would do nothing until the player spun by hand,
      // which is the opposite of what they asked for.
      //
      // STEP 59 (the owner's ruling, 2026-12-03): A HOLD IN `PRESENTING` TURNS IT
      // ON TOO, so it fires from there as well. After a manual win Stage B loops
      // until the player presses; `PRESENTING` accepts `SPIN_PRESSED` (→
      // `SPINNING`), so the first autoplay spin ends Stage B exactly as a tap
      // there does. Through `fire`, so `mayPress` is still asked first. The
      // subscription above still fires on `IDLE` only: during a run the machine
      // reaches `PRESENTING` on every win and must play the autoplay variant.
      if (fsm.state === 'IDLE' || fsm.state === 'PRESENTING') fire();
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
