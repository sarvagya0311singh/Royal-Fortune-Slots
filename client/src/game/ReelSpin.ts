// client/src/game/ReelSpin.ts — the reels in motion. Step 16.
//
// Today: owns the one clock a spin runs on, turns it into a position for each
// of the five reels, and calls `ReelView`'s three drawing methods. Later:
// unchanged in shape. Step 17's FSM calls `start` and `landOn` where
// `GameScreen` calls them today; step 18's STOP intent adds a third entry point
// that drops the minimum-spin requirement (§10.1.1) and lands all five together
// on `timing.slamSettle`. Neither of those changes the arithmetic below.
//
// It exists as its own file rather than inside `ReelView` because the two
// answer different questions and one of them is about to get a lot more
// callers. `ReelView` answers *"draw this"*. This file answers *"where should
// the reels be, this many milliseconds after the press?"* — and that question
// is the one the FSM, the STOP intent, turbo and autoplay all end up asking.
//
// ---------------------------------------------------------------------------
// THE LEARNING GOAL, WHICH IS ONE SENTENCE AND ONE LINE OF CODE
// ---------------------------------------------------------------------------
//
// §13 row 16: *"delta-time animation on the ticker — which is what lets turbo be
// one multiplier."* The line is in `advance`:
//
//     this.#t += deltaMs / this.#timeScale;
//
// **That is the whole of turbo.** There is one clock, every duration in
// `timing` is compared against it, and scaling the clock scales the entire
// profile — spin-up, the minimum spin, the stagger between landings, the ease
// and the bounce — in one stroke and in exact proportion. Nothing else in this
// file knows turbo exists.
//
// The alternative, and the reason §11.3 forbids it: five wall-clock tweens with
// their own durations. Turbo would then be five multiplications that have to
// agree, and the day one of them is missed the stagger stops being proportional
// and nobody can say why fast spins feel wrong.
//
// **AND WHY DELTA AND NOT A FRAME COUNT.** `deltaMs` is how long the last frame
// actually took. An animation that instead advanced by a fixed amount per frame
// looks identical on the machine it was written on and runs at half speed on a
// 30Hz display, at double on a 120Hz one, and stutters whenever the browser
// drops a frame. It also lands the reels in a DIFFERENT PLACE, which is the
// part that matters here: the landing is a position reached by integrating a
// speed, so a clock that disagrees about how much time passed disagrees about
// where the reels stop. Step 16's test C feeds the same total elapsed time as
// sixty small steps, as thirty, and as six large ones, and requires the same
// landing all three times.
//
// ---------------------------------------------------------------------------
// WHY POSITION IS A FUNCTION OF TIME, NOT AN ACCUMULATED `y`
// ---------------------------------------------------------------------------
//
// §11.3 describes the motion as `y += speed × delta`. What is accumulated here
// is the CLOCK, and the position is then a closed-form function of it. The two
// are the same integral; this way round has three properties the accumulated
// form does not:
//
//  - The landing is EXACT. At the end of the ease the position is `pLand`
//    computed directly, not a sum of three hundred floating-point additions
//    that has to be rounded into place afterwards. There is no snap because
//    there is nothing to snap.
//  - A long frame advances the clock by however long it was, up to Pixi's own
//    cap, and the reels are where that clock says — never a fixed step behind.
//
//    **CORRECTED AT STEP 17. This line used to claim "a 400 ms hitch advances
//    the clock by 400 ms and the reels are exactly where they would have
//    been", and that is not what the code does.** Pixi's `Ticker.update`
//    (8.20.1, `lib/ticker/Ticker.mjs`) keeps the raw figure on `elapsedMS` and
//    then clamps before publishing: `_maxElapsedMS = 100` by default, and
//    `if (elapsedMS > this._maxElapsedMS) elapsedMS = this._maxElapsedMS`
//    happens BEFORE `this.deltaMS = elapsedMS`. So a 400 ms hitch arrives here
//    as 100 and the spin clock falls 300 ms behind the wall clock.
//
//    **THE CLAMP IS THE BEHAVIOUR TO WANT, WHICH IS WHY IT IS BEING DOCUMENTED
//    RATHER THAN DEFEATED.** At full speed 400 ms is eight rows; honouring it
//    would teleport five reels through eight symbols in one frame — a visible
//    jump, and on the last frame before a landing it would skip most of the
//    ease. Slot reels are better a fraction of a second late than in the wrong
//    place. What the closed-form position still buys, and what the original
//    line was reaching for, is that the clock is never advanced by a FIXED
//    amount per frame: every millisecond the ticker does report is integrated
//    exactly, so a spin on a stuttering display is slightly longer in wall
//    clock and identical in shape and landing.
//  - The whole profile is inspectable without running it — `profile()` below
//    can answer "where is reel 3 at t = 2,100?" with nothing on screen, which
//    is what makes the acceptance tests measurements rather than screenshots.
//
// ---------------------------------------------------------------------------
// THIS IS NOT A STATE MACHINE, AND THE DISTINCTION IS NOT A WORD GAME
// ---------------------------------------------------------------------------
//
// **STEP 17 BUILDS THE SPIN FSM** — §10's seven states, the transition table,
// `READY_TO_STOP`, and every button's enabled state derived from the machine.
// None of it is here, and this file is the most likely place for it to have
// leaked in early, so: there is no `state` field, no string naming a phase, no
// transition table, no event names, and nothing under `core/fsm/`.
//
// What is here instead is TIME ARITHMETIC. "Spinning up", "running", "easing"
// and "landed" are not states this object is in — they are four ranges of one
// number, and `reelPosition` reads the number and does the appropriate sum.
// That is the difference: a state machine remembers which phase it is in and
// transitions between them; this remembers a clock and derives everything else,
// so there is nothing to transition and nothing to get stuck in.
//
// The three fields that look like state are data a spin needs and discards:
// `#t` (the clock, `null` when at rest), `#target` (the five stops the server
// sent, `null` until it answers) and `#landAt` (the five scheduled landing
// times, computed once from `#target`). None of them is consulted to decide
// what is *legal*, which is the job step 17 exists to do.
import type { Application } from 'pixi.js';
// Used ONCE, by `sample`, to report a displacement in the units a screenshot is
// measured in. Nothing here draws with it — `ReelView` owns the row pitch, which
// is why `setScroll` takes rows and not pixels.
import { game } from '../core/layout';
import { timing } from '../core/timing';
import type { ReelView } from './ReelView';
import { REEL_PAD_ROWS, REEL_POOL_DEPTH } from './ReelView';
// THE `reels` CHANNEL (logging pass): start, landOn, STOP, each landing, snap-back.
// NOT per frame — per-frame positions are `reels.trace`, behind `log.reels.tracing`
// so a frame with trace off allocates nothing (step 16's counts are re-measured).
import { log } from '../core/log';

/** Full speed in rows per MILLISECOND. `timing.reel.speed` is per second. */
const SPEED = timing.reel.speed / 1000;

/**
 * How long, in ms at full speed, the reel takes to advance a whole pool depth.
 *
 * DERIVED, NOT CHOSEN, and it is load-bearing in exactly one place: `landOn`.
 * The landing symbols enter the pool one row at a time from the top (see
 * `#rowFor`), so a reel needs at least `REEL_POOL_DEPTH` more rows of travel
 * after the server answers before it can be showing the payload's grid. When
 * the answer arrives late, this is how much extra spinning has to happen before
 * reel 1 may land — and because it is derived from the speed, changing the
 * speed cannot silently break the guarantee.
 */
const POOL_FILL_MS = REEL_POOL_DEPTH / SPEED;

/**
 * STEP 49 (debt 128): the LATEST the last reel can land after the answer, in
 * reel-clock ms, whichever schedule is used — for `GameScreen`'s landing safety
 * net. The profile's first landing is `max(minSpin, answeredAt + stopEase +
 * POOL_FILL_MS)`, so measured from the answer it is at most the larger of
 * `minSpin` and `stopEase + POOL_FILL_MS`; the rest follow `reelStagger` apart.
 * The slam lands all reels together after the pool fills, which is sooner.
 */
export function latestLandingAfterAnswer(reels: number): number {
  return Math.max(timing.minSpin, timing.stopEase + POOL_FILL_MS) + (reels - 1) * timing.reelStagger;
}

/**
 * How far the reel travels during its ease, in rows, before rounding.
 *
 * `SPEED × stopEase` is how far it would go in that time at full speed; a third
 * of that is the distance at which a velocity-matched cubic decelerates to a
 * stop WITHOUT overshooting of its own accord. That is the property being
 * bought: the ease is monotone, so the bounce below is the only thing that can
 * carry the reel past its landing, and "did it overshoot, and by how much" is a
 * question about one named number instead of about a curve.
 *
 * At 20 rows/s and a 350 ms ease this is 2.33 rows — the reel comes in at
 * 20 rows/s and stops within two and a bit symbols, which is the firm brake a
 * slot reel is supposed to have.
 */
function easeRows(entrySpeed: number, easeMs: number): number {
  return (entrySpeed * easeMs) / 3;
}

/**
 * The normal profile's ease distance, for `profile()`. `SPEED * stopEase / 3`.
 */
const EASE_ROWS = easeRows(SPEED, timing.stopEase);

/**
 * The bounce's shape: `u^10 (1−u)^2`, normalised to peak at exactly 1.
 *
 * WHY THIS AND NOT A CLASSIC "BACK" EASE. An easeOutBack overshoots by a
 * PERCENTAGE of the distance travelled, so the bounce would grow and shrink
 * with the ease distance and could not be stated in rows. This is an additive
 * term with a fixed size (`timing.reel.overshoot`), so the overshoot is the
 * same 28px whatever the reel did on the way in.
 *
 * THE TWO EXPONENTS ARE BOTH DOING A JOB:
 *  - `(1−u)^2` is a DOUBLE root at u = 1, so the bump and its derivative are
 *    both zero at the landing. The reel therefore arrives at rest rather than
 *    arriving with a residual velocity that gets cut off — which would look
 *    exactly like the snap this step exists to avoid.
 *  - `u^10` pushes the peak out to u = 0.833, LATE in the ease. It has to be
 *    late: the monotone part of the ease is still ~1.6% short of the landing at
 *    u = 0.75, so an early bump would be spent climbing the last of the
 *    approach and the reel would never actually cross its stop.
 */
const BUMP_POWER = 10;
const BUMP_PEAK =
  (BUMP_POWER / (BUMP_POWER + 2)) ** BUMP_POWER * (2 / (BUMP_POWER + 2)) ** 2;

/** The bounce, 0 at both ends, 1 at its peak. */
function bump(u: number): number {
  return (u ** BUMP_POWER * (1 - u) ** 2) / BUMP_PEAK;
}

/** d/du of `bump`, for the speed the blur threshold is compared against. */
function bumpSlope(u: number): number {
  return (
    (BUMP_POWER * u ** (BUMP_POWER - 1) * (1 - u) ** 2 - 2 * u ** BUMP_POWER * (1 - u)) /
    BUMP_PEAK
  );
}

/**
 * Rows travelled by `t` ms, by a reel that has not started easing. §11.3's
 * `spinUp`: the speed ramps linearly from 0 to full over `spinUp` ms, so the
 * distance is the area under that ramp.
 *
 * The two branches meet: at `t = spinUp` the first gives `SPEED × spinUp / 2`
 * and the second gives `SPEED × (spinUp − spinUp/2)`, which is the same number.
 * They have to — a discontinuity here would be a visible jump 250 ms into every
 * spin.
 */
function freePosition(t: number): number {
  if (t <= 0) return 0;
  if (t < timing.spinUp) return (SPEED * t * t) / (2 * timing.spinUp);
  return SPEED * (t - timing.spinUp / 2);
}

/**
 * The EXACT INVERSE of `freePosition`: when does a free-running reel reach row
 * `rows`? Added by the 2026-09-25 STOP-reachability amendment.
 *
 * **IT EXISTS BECAUSE `POOL_FILL_MS` IS A TIME STANDING IN FOR A DISTANCE, AND
 * THE SUBSTITUTION IS ONLY VALID AT FULL SPEED.** `POOL_FILL_MS` is
 * `REEL_POOL_DEPTH / SPEED` — seven rows' worth of milliseconds — but during
 * `spinUp` the reel is still accelerating and covers less. Measured: a window
 * of 350 ms starting at t = 0 carries the reel **4.5 rows**, not seven; at
 * t = 100 it carries 6.1; from t = 250 onward it carries exactly seven.
 *
 * At full speed the two agree to the millisecond, so this changes nothing about
 * the normal profile or about any slam scheduled after `spinUp`. It only
 * removes the shortfall at the very start of a spin.
 */
function freeTimeAtRow(rows: number): number {
  if (rows <= 0) return 0;
  // The ramp covers `SPEED * spinUp / 2` rows; beyond that the line applies.
  const rampRows = (SPEED * timing.spinUp) / 2;
  if (rows < rampRows) return Math.sqrt((2 * rows * timing.spinUp) / SPEED);
  return rows / SPEED + timing.spinUp / 2;
}

/** The derivative of the above, in rows per ms. */
function freeSpeed(t: number): number {
  if (t <= 0) return 0;
  if (t < timing.spinUp) return (SPEED * t) / timing.spinUp;
  return SPEED;
}

/** What `sample()` reports about one reel. For the debug handle and the tests. */
export interface ReelSample {
  readonly reel: number;
  /** Rows travelled since the press. Continuous; the whole of the motion. */
  readonly position: number;
  /** Rows per second, right now. What the blur threshold is compared against. */
  readonly speed: number;
  /** The strip row this reel is showing in visible row 0, once it has landed. */
  readonly topRow: number;
  /** Fraction of a row the column is displaced by. 0 at rest. */
  readonly shift: number;
  /** Pixels the column is displaced by — `shift` in the units a screenshot has. */
  readonly offsetPx: number;
  readonly blurred: boolean;
  /** Its scheduled landing, on the spin clock, or null if no result has arrived. */
  readonly landsAt: number | null;
}

/** What `landings()` reports, once per reel, per spin. */
export interface ReelLanding {
  readonly reel: number;
  /** Scheduled landing on the SPIN clock — `minSpin + (n−1) × reelStagger`. */
  readonly scheduled: number;
  /** The same instant in WALL-CLOCK ms: `scheduled × timeScale`. */
  readonly scheduledWall: number;
  /** Wall-clock ms actually elapsed when the landing was first observed. */
  readonly observedWall: number;
}

export class ReelSpin {
  readonly #app: Application;
  readonly #view: ReelView;
  readonly #symbolAt: (reel: number, row: number) => string;
  readonly #count: number;

  /**
   * `[reel][slot]`, reused every frame and never reallocated.
   *
   * §11.4: "Nothing is created or destroyed while spinning." `ReelView.setGrid`
   * takes a rectangle of symbol ids, and building a fresh one sixty times a
   * second would be 3,600 five-element arrays a second thrown away — invisible
   * until autoplay at step 20 turns it into a garbage-collection pause in the
   * middle of a spin. Filled in place; `setGrid` only reads it.
   */
  readonly #buffer: string[][];

  /** Where each reel is resting. The client's view of §8.2's five offsets. */
  #stops: number[];

  /**
   * Milliseconds on the SPIN CLOCK since the press, or `null` at rest.
   *
   * Scaled: `advance` adds `deltaMs / timeScale`, so this runs fast in turbo
   * and everything measured against it shortens together.
   */
  #t: number | null = null;

  /** Raw wall-clock ms since the press. Measured, never used to drive motion. */
  #wall = 0;

  #timeScale: number = timing.timeScale.normal;

  /** The server's five stops, once it has answered. `null` while waiting. */
  #target: readonly number[] | null = null;

  /** Scheduled landing per reel, on the spin clock. Computed once, in `landOn`. */
  #landAt: number[] | null = null;
  /** Where each reel's ease begins — `landAt − #easeMs`. */
  #easeFrom: number[] = [];
  /** Position at the start of the ease, and the integer position it ends on. */
  #easeStart: number[] = [];
  #easeEnd: number[] = [];

  /**
   * How long each reel's ease lasts, in ms. `timing.stopEase` for the normal
   * profile; `timing.slamSettle` for a slam. Step 18.
   *
   * PER REEL AND NOT ONE NUMBER, because a slam pressed after some reels have
   * already landed must leave those reels exactly where they are — schedule and
   * ease duration included. It was `timing.stopEase` read directly in four
   * places before this step; those four reads are now this array.
   */
  #easeMs: number[] = [];

  /**
   * The reel's SPEED at the instant its ease begins, in rows per ms.
   *
   * It used to be `freeSpeed(easeFrom)`, which is correct only when the ease
   * takes over from the free run. A slam can take over MID-EASE — STOP pressed
   * while reel 1 is already slowing — and then the entry speed is the old
   * ease's, not the free run's. Capturing it makes the handover velocity-
   * continuous in both cases, which is what stops a slam looking like a jolt.
   */
  #easeV0: number[] = [];

  /**
   * §10.1.1's `wantsStop`. "It sets `wantsStop`, which drops the minimum-time
   * requirement so the reels slam the moment the result lands."
   *
   * **A FLAG ON THE MOTION, NOT A STATE.** `STOP_PRESSED` is a self-transition
   * in §10.1's table — `SPINNING → SPINNING` and, since the 2026-09-25
   * amendment, `STOPPING → STOPPING` — changing no state, precisely so that
   * this can be a boolean rather than an eighth state.
   *
   * **ITS LIFETIME IS THE ROUND'S REEL MOTION, AND GETTING THAT WRONG
   * DEADLOCKED THE GAME.** It is set by `requestStop` and cleared by
   * `#finish` — where the reels come to rest — and also by `start` and
   * `placeAt`, which are the other two ways a round's motion can end. It used
   * to be cleared by those last two ALONE, which left it set through `IDLE`
   * and `PRESENTING`; `GameScreen`'s enablement ANDs with `!wantsStop`, so the
   * button stayed dark and the only thing that could clear the flag was a
   * press the flag had disabled. See `#finish`.
   */
  #wantsStop = false;

  /** When STOP was pressed, on the spin clock. `null` if it has not been. */
  #stopAt: number | null = null;

  /** When the server answered, on the spin clock. `null` until it has. */
  #answeredAt: number | null = null;

  /**
   * The last whole row fed into the pool before the target was known.
   *
   * THE ONE SUBTLE NUMBER IN THIS FILE, and what makes the landing an arrival
   * rather than a snap. See `#rowFor`.
   *
   * STEP 45: set in ONE place, `landOn`, for every landing, whichever
   * scheduler then runs. Reset to 0 wherever `#answeredAt` is cleared
   * (`start`, `placeAt`, `#finish`), because it is that answer's working data
   * and must never carry into the next spin. A stale value here was the
   * live crash: see `landOn`.
   */
  #switchRow = 0;

  #landings: ReelLanding[] = [];
  #observed: (number | null)[] = [];

  #settle: (() => void) | null = null;

  readonly #tick: () => void;

  constructor(
    app: Application,
    view: ReelView,
    /**
     * One symbol, at one row of one reel. `SlotModel.symbolAt`.
     *
     * **A FUNCTION AND NOT THE STRIPS.** §12.3: the presentation renders the
     * payload and never opens the reelset. This file asks "what is at row −143
     * of reel 2?" and is told; it never learns how long a strip is, never wraps
     * an index, and holds no maths. Deleting every maths import from this file
     * breaks nothing, because there isn't one — the same test `ReelView` has
     * passed since step 13.
     */
    symbolAt: (reel: number, row: number) => string,
    stops: readonly number[],
    symbols: readonly string[],
  ) {
    this.#app = app;
    this.#view = view;
    this.#symbolAt = symbolAt;
    this.#count = stops.length;
    this.#stops = [...stops];
    this.#observed = stops.map(() => null);
    this.#buffer = stops.map(() => new Array<string>(REEL_POOL_DEPTH).fill(symbols[0]));

    this.#tick = (): void => {
      this.advance(app.ticker.deltaMS);
    };
    // ONE LISTENER, ADDED ONCE AND REMOVED ONCE. Not added per spin and removed
    // on landing: the ten-lap test counts ticker listeners to catch exactly the
    // leak that pattern produces, and a listener whose body returns immediately
    // at rest costs a function call a frame. `destroy` is the only thing that
    // takes it off.
    app.ticker.add(this.#tick);

    this.#draw();
  }

  // -------------------------------------------------------------------------
  // What a spin does. Three calls, and step 17 makes the same three.
  // -------------------------------------------------------------------------

  /**
   * Put the reels at these stops, at rest, immediately. No motion.
   *
   * Step 15's behaviour, kept: it is what draws the first grid on entering the
   * game, and it is what `window.reels.setOffsets` still does.
   */
  placeAt(stops: readonly number[]): void {
    this.#assertStops('placeAt', stops);
    this.#stops = [...stops];
    this.#t = null;
    this.#target = null;
    this.#landAt = null;
    this.#wantsStop = false;
    this.#stopAt = null;
    this.#answeredAt = null;
    this.#switchRow = 0; // step 45: goes with `#answeredAt`
    this.#draw();
  }

  /** The five stops the reels are resting on, or landed on most recently. */
  stops(): readonly number[] {
    return [...this.#stops];
  }

  /** Is a spin in motion? Not a state — `#t !== null` spelled out for readers. */
  spinning(): boolean {
    return this.#t !== null;
  }

  /**
   * THE PRESS. §10.1.1: "The reels start turning the instant the button is
   * pressed and spin indefinitely. The result does not start the spin — it only
   * decides where the reels stop."
   *
   * There is no argument and no result, because at this moment there is no
   * result. The reels will spin for as long as it takes; `landOn` is what ends
   * them.
   */
  start(): void {
    if (this.#t !== null) return; // already spinning; the caller's guard failed
    this.#t = 0;
    this.#wall = 0;
    this.#target = null;
    this.#landAt = null;
    // STEP 18's THREE FIELDS. `wantsStop` is per-SPIN, not per-screen: a STOP
    // pressed on one round must not shorten the next one. Clearing them at the
    // press means there is one place a round begins.
    //
    // CORRECTED AT STEP 45: this note said "cleared here and nowhere else",
    // which stopped being true when the deadlock fix made `#finish` (and
    // `placeAt`) clear them too. And it missed the fourth per-answer field,
    // `#switchRow`. Leaving that one uncleared was the live crash, because a
    // STOP-first spin read the previous spin's value. See `landOn`.
    this.#wantsStop = false;
    this.#stopAt = null;
    this.#answeredAt = null;
    this.#switchRow = 0;
    this.#landings = [];
    this.#observed = this.#stops.map(() => null);
    this.#draw();
    if (import.meta.env.DEV) log.reels(() => `start · from [${this.#stops.join(',')}] · timeScale ${String(this.#timeScale)}`);
  }

  /**
   * THE RESULT ARRIVED. Schedule the five landings and resolve when the last
   * reel is down.
   *
   * ---------------------------------------------------------------------
   * `minSpin` IS THE NETWORK BUDGET, AND THIS IS WHERE IT IS CASHED
   * ---------------------------------------------------------------------
   *
   * §10.1.1: "At 1,400 ms, a server answering in 60 ms and one answering in
   * 900 ms produce an identical spin." That is the `Math.max` below. The reels
   * started on the press, so for any answer inside the budget the landing
   * schedule is `minSpin + (n−1) × reelStagger` regardless of when the answer
   * came, and the player cannot tell a fast server from a slow one.
   *
   * WHEN THE ANSWER IS LATE the reels do NOT wait and do not stutter — they
   * were already spinning and simply keep spinning, and the schedule slides.
   * Two things have to happen before reel 1 may land, and the second one is not
   * obvious:
   *
   *  - `stopEase` — the ease has to fit before the landing, not after it.
   *  - `POOL_FILL_MS` — the payload's symbols enter the pool one row at a time
   *    from the top (see `#rowFor`), so the reel needs `REEL_POOL_DEPTH` more
   *    rows of travel before the landed grid is physically in the sprites. Land
   *    sooner than that and the reel would arrive showing symbols fed in before
   *    the answer existed. **That is the bug this number prevents, and it is
   *    invisible at normal latency** — it can only ever be reached by an answer
   *    arriving inside the last ~700 ms, which is why step 16 tests it with a
   *    deliberately slow service rather than hoping.
   *
   * Calling it twice in one spin returns the first schedule; the second set of
   * stops is ignored rather than fought over. `GameScreen`'s in-flight boolean
   * means it cannot happen today, and step 17's machine is what will make that
   * structural instead of conventional.
   */
  landOn(stops: readonly number[]): Promise<void> {
    this.#assertStops('landOn', stops);
    // STEP 49 (debt 128), DEV ONLY: a throw on request, from the very place real
    // ones come from, so the safety net above this can be proved. 'before' throws
    // before any schedule is written (as `#assertStops` would); 'after' throws
    // once the schedule is written (as `#assertPoolIsFed` does — debt 30).
    const planted = import.meta.env.DEV ? this.#debugThrow : null;
    if (planted === 'before') {
      this.#debugThrow = null;
      throw new Error('ReelSpin.landOn: a throw planted by window.motion.throwOnNextLanding("before") (step 49, debt 128)');
    }

    // Not spinning at all — nothing to land. Jump, exactly as step 15 did.
    if (this.#t === null) {
      this.placeAt(stops);
      return Promise.resolve();
    }
    if (this.#landAt !== null) {
      return new Promise<void>((resolve) => {
        const previous = this.#settle;
        this.#settle = (): void => {
          previous?.();
          resolve();
        };
      });
    }

    const answeredAt = this.#t;
    this.#answeredAt = answeredAt;
    this.#target = [...stops];
    // ---------------------------------------------------------------------
    // STEP 45: `#switchRow` IS SET HERE, FOR EVERY LANDING, BEFORE EITHER
    // SCHEDULER IS CHOSEN.
    //
    // It used to be set inside `#scheduleProfile` alone. A STOP pressed
    // BEFORE the answer sends this landing to `#scheduleSlam` instead, which
    // never set it, and `start()` never reset it, so that spin's guard and
    // `#rowFor` read the PREVIOUS spin's switch row. On localhost every answer
    // takes about 14 ms, so the stale row was 0 or 1 and nothing showed. On
    // Railway, answers take 0.5–1.1 s. After a late answer (switch row about
    // 18), a STOP-first spin answered at about 600 ms (true row 9) had too
    // little room by the stale row, and the guard threw out of `landOn`: the
    // game stuck in `STOPPING` until a reload. A stale row that was too LOW
    // passed the guard and re-labelled the sprites already on screen at the
    // answer (measured: 14 of 15 visible cells changed symbol in place).
    //
    // The value is a fact about the ANSWER, not about either schedule: the
    // last whole row fed before the target existed. The reels are still in
    // their free run here (`#landAt` was null a line ago), so
    // `freePosition(answeredAt)` is where every reel is.
    // ---------------------------------------------------------------------
    this.#switchRow = Math.floor(freePosition(answeredAt));

    // §10.1.1: `STOP_PRESSED` "sets `wantsStop`, which DROPS THE MINIMUM-TIME
    // REQUIREMENT so the reels slam the moment the result lands." This branch
    // is that sentence: it is taken because the player pressed STOP at some
    // earlier moment, and `timing.minSpin` never enters the arithmetic.
    if (this.#wantsStop) this.#scheduleSlam(answeredAt);
    else this.#scheduleProfile(answeredAt);
    if (planted === 'after') {
      this.#debugThrow = null;
      throw new Error('ReelSpin.landOn: a throw planted by window.motion.throwOnNextLanding("after") — the schedule is already written (step 49, debt 128)');
    }
    if (import.meta.env.DEV) log.reels(() => `landOn [${stops.join(',')}] at t ${String(Math.round(answeredAt))} · ${this.#wantsStop ? 'SLAM (STOP was pressed)' : 'profile'} · lands at [${(this.#landAt ?? []).map((x) => String(Math.round(x))).join(', ')}]`);

    return new Promise<void>((resolve) => {
      this.#settle = resolve;
    });
  }

  /**
   * §11.1's first two rows — "one by one, left to right", `reelStagger` apart.
   *
   * Step 16's schedule, moved into its own method so that the slam can be a
   * SECOND scheduler rather than a branch threaded through this one. Not one
   * number changed in the move.
   */
  #scheduleProfile(answeredAt: number): void {
    const base = Math.max(timing.minSpin, answeredAt + timing.stopEase + POOL_FILL_MS);
    this.#resetSchedule();
    for (let reel = 0; reel < this.#count; reel++) {
      const landAt = base + reel * timing.reelStagger;
      const easeFrom = landAt - timing.stopEase;
      this.#setReelSchedule({
        landAt,
        easeFrom,
        easeMs: timing.stopEase,
        // The free run's own speed at the handover — full speed, because
        // `easeFrom` is always well past `spinUp` on this profile.
        v0: freeSpeed(easeFrom),
        start: freePosition(easeFrom),
      });
    }
    // `#switchRow` was set by `landOn` before this was called (step 45 moved
    // it out of here, because the slam needs it too). See `#rowFor`.
    this.#assertPoolIsFed('landOn', answeredAt, base);
  }

  /**
   * §11.1's third row — **all five together, after a short settle.**
   *
   * ---------------------------------------------------------------------
   * THE SLAM WAITS FOR THE POOL — THE OWNER'S RULING, WITH TWO CORRECTIONS
   * THE GUARD FORCED
   * ---------------------------------------------------------------------
   *
   * **The ruling as given:**
   *
   *     slam lands at  max(answeredAt + timing.slamSettle,
   *                        answeredAt + POOL_FILL_MS)
   *
   * **As built:**
   *
   *     easeFrom = max(trigger, freeTimeAtRow(freePosition(answeredAt) + POOL_DEPTH))
   *     slamAt   = easeFrom + timing.slamSettle
   *
   * The second term read `answeredAt + POOL_FILL_MS` until the 2026-09-25
   * amendment; see the note on that line for why it had to become a distance.
   * At full speed the two are the same number.
   *
   * where `trigger` is whichever of the STOP press and the answer happened
   * SECOND. Both changes are forced by arithmetic, both go in the direction of
   * the ruling's own stated intent — *"nothing can ever show a pre-answer
   * symbol"* — and both are raised for the owner in
   * `docs/steps/18-intents-turbo-stop.md` rather than made quietly.
   *
   * **CORRECTION 1 — the settle is measured from the TRIGGER, not from the
   * answer.** With `answeredAt` on both terms, a STOP pressed at 800 ms on a
   * spin answered at 20 ms schedules a landing at 220 ms, which is in the past.
   * When STOP comes FIRST — the case the ruling is actually about, and the
   * dangerous one — the trigger IS the answer and the formula reduces to the
   * ruling's exactly.
   *
   * **CORRECTION 2 — the pool term is the EASE START, so the settle applies
   * after it.** `POOL_FILL_MS` is `REEL_POOL_DEPTH / SPEED`: seven rows at FULL
   * SPEED. During the settle the reel is decelerating, and a velocity-matched
   * ease covers only `v0 * easeMs / 3` rows — about 1.3 of them at 200 ms. So a
   * slam landing at `answeredAt + POOL_FILL_MS` travels roughly four rows after
   * the answer instead of seven, and `#assertPoolIsFed` throws. **That is not a
   * hypothetical: step 18's test D schedules the ruling's literal formula on
   * purpose and quotes the message.** Running at full speed until
   * `answeredAt + POOL_FILL_MS` and only THEN easing is what actually feeds the
   * seven.
   *
   * **THE COST, WRITTEN DOWN RATHER THAN DISCOVERED.** §11.1's table says a
   * STOP takes "~0.2 s". It does when the answer arrived early and the pool is
   * long since correct. When STOP and the answer land together it is
   * `POOL_FILL_MS + slamSettle` = **0.55 s**. `timing.slamSettle` is therefore
   * a FLOOR and not the whole truth.
   *
   * **THE REJECTED ALTERNATIVE** was to accelerate the reels during a slam so
   * that seven rows fit inside 200 ms — about 35 rows/s. It loses for one
   * reason that outweighs a third of a second: it puts a SECOND speed beside
   * `timing.reel.speed`, and `timing.reel.blurAbove` is a threshold in rows per
   * second that would then have to be re-reasoned against both of them. One
   * speed and one blur threshold is worth 350 ms in the rarer of two cases.
   *
   * **AND NEITHER §11.3 NOR §11.4 IS AT FAULT.** §11.3's 200 and §11.4's
   * seven-deep pool were written without reference to each other — one is a
   * feel number, the other a rendering structure — and nothing in either
   * document connects them. The collision exists only once both are built, and
   * it is arithmetic rather than a defect in either.
   */
  #scheduleSlam(now: number, easeFromOverride?: number): void {
    const answeredAt = this.#answeredAt ?? now;
    const trigger = Math.max(now, this.#stopAt ?? now);
    // ---------------------------------------------------------------------
    // THE POOL IS FED IN ROWS, AND THIS LINE IS A THIRD CORRECTION — found by
    // the 2026-09-25 amendment, not by step 18, because step 18 could not
    // reach the case.
    //
    // It read `answeredAt + POOL_FILL_MS`, which is seven rows' worth of
    // milliseconds AT FULL SPEED. A STOP pressed immediately after a fast
    // answer schedules its ease while the reel is still in `spinUp`, where 350
    // ms carries it only 4.5 rows — and `#assertPoolIsFed` throws. **That was
    // a reachable crash the moment `STOPPING` accepted a tap**, and it threw
    // out of a pointer handler on the ordinary sequence "press SPIN, press
    // STOP" against a localhost server.
    //
    // Asking WHEN THE REEL REACHES the row it needs, instead of how long seven
    // rows would take if it were already at speed, is the same requirement
    // stated in the units the guard actually checks. At full speed the two are
    // identical to the millisecond, so nothing else moved.
    //
    // **THE GUARD WAS NOT WIDENED, SOFTENED OR CAUGHT.** The schedule was made
    // to satisfy it.
    // ---------------------------------------------------------------------
    const poolFedAt = freeTimeAtRow(freePosition(answeredAt) + REEL_POOL_DEPTH);
    const easeFrom = easeFromOverride ?? Math.max(trigger, poolFedAt);
    const slamAt = easeFrom + timing.slamSettle;

    // Capture where every reel IS before the schedule is torn down, because
    // `#positionOf` reads the schedule that is about to be replaced.
    const positionNow: number[] = [];
    const speedNow: number[] = [];
    for (let reel = 0; reel < this.#count; reel++) {
      positionNow.push(this.#positionOf(reel, now));
      speedNow.push(this.#speedOf(reel, now));
    }

    const carriedLandAt = this.#landAt === null ? null : [...this.#landAt];
    const carriedFrom = [...this.#easeFrom];
    const carriedMs = [...this.#easeMs];
    const carriedV0 = [...this.#easeV0];
    const carriedStart = [...this.#easeStart];
    const carriedEnd = [...this.#easeEnd];

    const rescheduled: number[] = [];
    this.#resetSchedule();
    for (let reel = 0; reel < this.#count; reel++) {
      // A REEL THAT HAS ALREADY LANDED STAYS EXACTLY WHERE IT IS. §11.1's "all
      // five together" is about the ones still turning; dragging a reel that is
      // already at rest into a new schedule would move symbols the player has
      // been looking at, which is the one thing a STOP must never do. Its whole
      // schedule is carried across untouched, `easeEnd` included — so `#rowFor`
      // keeps answering the same rows for it.
      if (carriedLandAt !== null && now >= carriedLandAt[reel]) {
        this.#setReelSchedule({
          landAt: carriedLandAt[reel],
          easeFrom: carriedFrom[reel],
          easeMs: carriedMs[reel],
          v0: carriedV0[reel],
          start: carriedStart[reel],
          end: carriedEnd[reel],
        });
        continue;
      }
      rescheduled.push(reel);
      // FROM WHERE THE REEL ACTUALLY IS, not from `freePosition`. A slam can
      // take over MID-EASE — STOP pressed while reel 1 is already slowing — and
      // then the free run's numbers are the wrong ones. See `#easeV0`.
      const startsLater = easeFrom > now;
      this.#setReelSchedule({
        landAt: slamAt,
        easeFrom,
        easeMs: slamAt - easeFrom,
        v0: startsLater ? freeSpeed(easeFrom) : speedNow[reel],
        start: startsLater ? freePosition(easeFrom) : positionNow[reel],
      });
    }

    // `#switchRow` is NOT recomputed. It marks the last row fed before the
    // server answered, and the ANSWER has not changed — only where the reels
    // come to rest. See `#rowFor`.
    //
    // STEP 45: this holds on every route in. A STOP pressed AFTER the answer
    // (`requestStop`) must keep the answer's switch row, and does. A STOP
    // pressed BEFORE the answer arrives here from `landOn`, which has just
    // set it from this very answer. Before step 45 that second route arrived
    // with the PREVIOUS spin's value; see `landOn`.
    this.#assertPoolIsFed('slam', answeredAt, slamAt, rescheduled);
  }

  /**
   * **THE GUARD, AND IT MUST NEVER FIRE IN NORMAL OPERATION.**
   *
   * A reel's sprites at landing hold the rows fed at advances
   * `easeEnd − 6 … easeEnd`. Rows at or below `#switchRow` come from the
   * PRE-ANSWER feed (see `#rowFor`), so if `easeEnd − #switchRow` is less than
   * the pool depth the reel lands still showing symbols chosen before the
   * server answered — the one thing this step is graded on not doing.
   *
   * It is deliberately not widened, not softened and never caught. This project
   * has been bitten five times by checks that could not fail; step 18's test D
   * schedules an illegal slam ON PURPOSE to prove this one still bites.
   *
   * @param reels which reels to check. A slam checks only the ones it
   *   rescheduled — a reel that has already landed is showing the right symbols
   *   by definition, and re-checking it against a `#switchRow` it predates
   *   would be asking the wrong question.
   */
  #assertPoolIsFed(
    method: string,
    answeredAt: number,
    landAt: number,
    reels?: readonly number[],
  ): void {
    const toCheck = reels ?? this.#easeEnd.map((_, reel) => reel);
    for (const reel of toCheck) {
      const room = this.#easeEnd[reel] - this.#switchRow;
      if (room >= REEL_POOL_DEPTH) continue;
      throw new Error(
        `ReelSpin.${method}: reel ${String(reel + 1)} has only ${String(room)} rows left to ` +
          `travel and the pool is ${String(REEL_POOL_DEPTH)} deep, so it would land still ` +
          'showing symbols chosen before the server answered. The landing schedule left too ' +
          `little room: answered at ${String(Math.round(answeredAt))}ms, lands at ` +
          `${String(Math.round(landAt))}ms (minSpin ${String(timing.minSpin)}, stopEase ` +
          `${String(timing.stopEase)}, slamSettle ${String(timing.slamSettle)}, pool fill ` +
          `${String(Math.round(POOL_FILL_MS))}). This is an arithmetic bug in the schedule, ` +
          'not a slow network — a slow network is what the pool-fill term exists to absorb.',
      );
    }
  }

  /** Empty every per-reel schedule array, so a scheduler can push into them. */
  #resetSchedule(): void {
    this.#landAt = [];
    this.#easeFrom = [];
    this.#easeStart = [];
    this.#easeEnd = [];
    this.#easeMs = [];
    this.#easeV0 = [];
  }

  /**
   * One reel's schedule, pushed in reel order.
   *
   * `end` is supplied only when carrying a landed reel across; otherwise it is
   * derived, and THE LANDING IS A WHOLE ROW because a reel at rest has its
   * symbols in its cells. `round` rather than `ceil` so the ease distance stays
   * within half a row of its target in both directions rather than drifting a
   * whole row long.
   */
  #setReelSchedule(at: {
    landAt: number;
    easeFrom: number;
    easeMs: number;
    v0: number;
    start: number;
    end?: number;
  }): void {
    this.#landAt?.push(at.landAt);
    this.#easeFrom.push(at.easeFrom);
    this.#easeMs.push(at.easeMs);
    this.#easeV0.push(at.v0);
    this.#easeStart.push(at.start);
    this.#easeEnd.push(at.end ?? Math.round(at.start + easeRows(at.v0, at.easeMs)));
  }

  /**
   * §10.1.1's STOP. **The third entry point, which this file's header predicted
   * at step 16.**
   *
   * "`STOP_PRESSED` is a self-transition — legal in `SPINNING`, changing no
   * state. It sets `wantsStop`, which drops the minimum-time requirement so the
   * reels slam the moment the result lands. **If the player mashes STOP before
   * the server has answered, the reels keep turning until it does. They must:
   * you cannot stop reels when you do not yet know where they stop.**"
   *
   * Both halves are one branch. If the answer has arrived, the schedule is
   * replaced with a slam now; if it has not, setting the flag is the whole of
   * the work and `landOn` reads it when the answer comes.
   *
   * §11.1's blockquote is what this method must never violate: **pressing STOP
   * does not change the outcome.** The five offsets were decided by the server
   * the moment the spin was requested, and nothing here touches `#target` — a
   * slam changes only WHEN and HOW the reels arrive at stops that already
   * exist. If STOP could change anything, the client would be deciding money.
   *
   * @returns whether the press did anything. `false` when the reels are not
   *   turning, or when STOP has already been pressed this spin — the same shape
   *   as `SpinFsm.send`, and for the same reason: an already-stopping reel being
   *   told to stop again is ordinary, not exceptional.
   */
  requestStop(): boolean {
    if (this.#t === null) return false;
    if (this.#wantsStop) return false;
    this.#wantsStop = true;
    this.#stopAt = this.#t;
    if (this.#target !== null) this.#scheduleSlam(this.#t);
    if (import.meta.env.DEV) log.reels(() => `requestStop at t ${String(Math.round(this.#stopAt ?? 0))} · ${this.#target === null ? 'no result yet: the slam waits for it' : `slammed · lands at [${(this.#landAt ?? []).map((x) => String(Math.round(x))).join(', ')}]`}`);
    return true;
  }

  /** Has STOP been pressed this spin? What the button's enablement ANDs with. */
  wantsStop(): boolean {
    return this.#wantsStop;
  }

  /**
   * TEMPORARY DEBUG: schedule a slam using **the ruling's LITERAL formula** —
   * `max(answeredAt + slamSettle, answeredAt + POOL_FILL_MS)` as the LANDING —
   * so that `#assertPoolIsFed` can be seen to throw.
   *
   * **IT EXISTS TO MAKE THE GUARD FAIL ON DEMAND, AND THAT IS THE WHOLE
   * POINT.** A guard that has never been seen to fire is indistinguishable from
   * a guard that cannot; this project has been bitten five times by checks of
   * that shape, so step 18 proves this one bites rather than asserting it. It
   * is also the evidence for correction 2 in `#scheduleSlam`'s note: the thing
   * that throws is not an invented bad number, it is the ruling as written.
   *
   * Nothing in the game calls it. It goes the way `setMasked` and `manual` go.
   *
   * @returns the error's message, or `null` if it unexpectedly did NOT throw —
   *   which would itself be the finding.
   */
  /** STEP 49, DEV only: which throw `landOn` plants next, if any. */
  #debugThrow: 'before' | 'after' | null = null;

  /** STEP 49, DEV only: make the NEXT `landOn` throw (debt 128's proof). */
  debugThrowOnNextLanding(where: 'before' | 'after'): void {
    if (import.meta.env.DEV) this.#debugThrow = where;
  }

  /**
   * STEP 49 (debt 128): THE SAFETY NET's LANDING — put the reels at rest on the
   * SERVER's stops in one frame, and settle anyone awaiting `landOn`. `snapBack`'s
   * twin, onto the round's real result rather than the old grid: the server
   * produced these stops, so showing them presents nothing invented. Called only
   * by `GameScreen`'s landing net, after a landing failed to finish.
   */
  snapTo(stops: readonly number[]): void {
    if (import.meta.env.DEV) log.reels(() => `snapTo [${stops.join(',')}] in one frame (the landing never finished — debt 128's net)`);
    const pending = this.#settle;
    this.#settle = null;
    this.placeAt(stops);
    pending?.();
  }

  debugSlamByRuling(): string | null {
    if (this.#t === null || this.#answeredAt === null) {
      return 'not spinning, or the server has not answered yet';
    }
    const answeredAt = this.#answeredAt;
    const landing = Math.max(answeredAt + timing.slamSettle, answeredAt + POOL_FILL_MS);
    this.#wantsStop = true;
    this.#stopAt = this.#t;
    try {
      this.#scheduleSlam(this.#t, landing - timing.slamSettle);
      return null;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  }

  /**
   * THE ROUND NEVER HAPPENED: SNAP THE REELS BACK TO THE GRID BEFORE THE PRESS.
   * Step 23 — §7.6's `UNKNOWN`: "it never reached the server. Snap the reels
   * back to the previous grid, show that balance."
   *
   * **IT REPLACED `abort()`, AND THAT IS A REVERSAL OF STEP 16.** `abort()` ran
   * the full 3.4 s profile and landed the reels on their old stops the moment a
   * request failed (debt 20), because at step 16 a failure had nowhere else to
   * go. §7.6 says the opposite: the reels "are still spinning behind the
   * overlay — which is honest, because the round genuinely is unresolved." So a
   * failure no longer stops them at all. They stop when RECOVERY says where: on
   * the round's real offsets (`landOn`, via `RESULT_FOUND → STOPPING`) when it
   * settled, or HERE when the server has no such round.
   *
   * A SNAP, not a landing: `#stops` is not written until a landing finishes,
   * so mid-spin it still holds the grid from before the press, and `placeAt` puts
   * the reels there at rest in one frame. Easing onto a grid would present a
   * result the server never produced as though one had arrived.
   */
  snapBack(): void {
    if (import.meta.env.DEV) log.reels(() => `snapBack → [${this.#stops.join(',')}] in one frame (the round never happened)`);
    const pending = this.#settle;
    this.#settle = null;
    this.placeAt(this.#stops);
    pending?.();
  }

  destroy(): void {
    this.#app.ticker.remove(this.#tick);
    this.#t = null;
    this.#target = null;
    this.#landAt = null;
    // Settle rather than leak. A caller awaiting `landOn` when the player
    // leaves the game would otherwise wait for a ticker that is gone;
    // `GameScreen` re-checks that its host is still mounted after every await,
    // so resolving here hands control back and it stops.
    const settle = this.#settle;
    this.#settle = null;
    settle?.();
  }

  // -------------------------------------------------------------------------
  // The clock.
  // -------------------------------------------------------------------------

  /**
   * One frame. `deltaMs` is how long the last one actually took.
   *
   * Public because the acceptance tests drive it by hand with chosen deltas —
   * that is how frame-rate independence is measured rather than asserted.
   * Nothing in the app calls it except the ticker listener in the constructor.
   */
  advance(deltaMs: number): void {
    if (this.#t === null) return;

    this.#wall += deltaMs;
    // ───────────────────────────────────────────────────────────────────────
    // THE LEARNING GOAL. One clock, one multiplier, the whole profile scaled.
    // ───────────────────────────────────────────────────────────────────────
    this.#t += deltaMs / this.#timeScale;

    this.#draw();
    // Checked BEFORE the thunk is built: with trace off a frame allocates nothing.
    if (import.meta.env.DEV && log.reels.tracing) log.reels.trace(() => `t ${(this.#t ?? 0).toFixed(1)} · positions [${this.sample().map((r) => r.position.toFixed(2)).join(', ')}]`);

    const landAt = this.#landAt;
    if (landAt === null) return;

    let allDown = true;
    for (let reel = 0; reel < this.#count; reel++) {
      if (this.#t >= landAt[reel]) {
        if (this.#observed[reel] === null) {
          this.#observed[reel] = this.#wall;
          if (import.meta.env.DEV) log.reels(() => `reel ${String(reel + 1)} landed · wall ${String(Math.round(this.#wall))} ms`);
        }
      } else {
        allDown = false;
      }
    }
    if (allDown) this.#finish();
  }

  #finish(): void {
    const target = this.#target;
    const landAt = this.#landAt;
    if (target === null || landAt === null) return;

    this.#landings = target.map((_, reel) => ({
      reel,
      scheduled: landAt[reel],
      scheduledWall: landAt[reel] * this.#timeScale,
      observedWall: this.#observed[reel] ?? this.#wall,
    }));

    this.#stops = [...target];
    this.#target = null;
    this.#landAt = null;
    this.#t = null;

    // ---------------------------------------------------------------------
    // `wantsStop` IS SPENT THE MOMENT THE REELS ARE DOWN, AND CLEARING IT HERE
    // IS A BUG FIX — WITHOUT IT THE GAME DEADLOCKS AFTER EVERY STOP.
    //
    // The flag means "the player has asked for THIS ROUND'S reels to stop".
    // They have stopped. It was previously cleared only by `start()` and
    // `placeAt()`, which reads as "per spin" and is nearly right — but
    // `GameScreen`'s enablement is §10.3's expression ANDed with `!wantsStop`,
    // so a flag that outlived the round left the spin button dark in `IDLE`
    // and `PRESENTING`. And the only thing that could have cleared it was
    // `start()`, which is reached by pressing the button the flag had just
    // disabled.
    //
    //     STOP pressed → wantsStop true → button dark → no SPIN_PRESSED
    //                 → no start()     → wantsStop never cleared → …
    //
    // A circle, and the player is out of the game until they leave and come
    // back. Reported from real play; reproduced as "press spin, press it
    // again, wait for the reels, try to spin again — nothing".
    //
    // **IT MUST NOT BE CLEARED ANY EARLIER THAN THIS.** §10.4's third row is
    // "tap again → ignored; the button is already disabled", and the flag is
    // what holds that true from the press until the reels are down. Clearing
    // it at the press, or when the slam is scheduled, would re-light the
    // button in the middle of the slam it just triggered.
    //
    // `#stopAt` and `#answeredAt` go with it: they are the same round's
    // working data and keeping them would make a stale `stopAt` readable from
    // the debug handle while no stop is pending.
    // ---------------------------------------------------------------------
    this.#wantsStop = false;
    this.#stopAt = null;
    this.#answeredAt = null;
    this.#switchRow = 0; // step 45: the same round's working data

    this.#draw();

    const settle = this.#settle;
    this.#settle = null;
    settle?.();
  }

  // -------------------------------------------------------------------------
  // Where a reel is, and what it is showing.
  // -------------------------------------------------------------------------

  /**
   * Rows travelled by reel `reel` at spin-clock time `t`.
   *
   * Three ranges of one number, and no phase is remembered anywhere:
   *
   *  - before the ease — `freePosition`, the ramp and then the straight line;
   *  - during the ease — a cubic that starts at the free run's position AND ITS
   *    VELOCITY and ends exactly on `easeEnd` with zero velocity, plus the
   *    bounce;
   *  - after it — `u` clamps to 1 and the cubic evaluates to `easeEnd` exactly.
   *
   * THE VELOCITY MATCH IS WHY THERE IS NO JOLT. The cubic's coefficients are
   * the Hermite ones for (position, velocity) at both ends: `m0` is the free
   * run's speed at the instant the ease begins, expressed per ease-duration, so
   * the reel's speed is continuous through the handover. An ease that simply
   * started from rest-to-stop over the same distance would jerk visibly at the
   * moment it took over, 350 ms before every landing, five times a spin.
   *
   * `EASE_ROWS` keeps the cubic monotone (see its note), so the ONLY thing that
   * carries the reel past `easeEnd` is `timing.reel.overshoot × bump(u)` — and
   * that term is zero at u = 1, which is why the reel lands on a whole row
   * exactly and not nearly.
   */
  #positionOf(reel: number, t: number): number {
    const landAt = this.#landAt;
    if (landAt === null || t < this.#easeFrom[reel]) return freePosition(t);

    // PER-REEL EASE DURATION AND ENTRY SPEED as of step 18. They were
    // `timing.stopEase` and `freeSpeed(easeFrom)` read inline, which is correct
    // for the one profile that existed; a slam has its own duration and can
    // take over mid-ease, so both are now captured when the schedule is made.
    const easeMs = this.#easeMs[reel];
    const u = Math.min(1, (t - this.#easeFrom[reel]) / easeMs);
    const from = this.#easeStart[reel];
    const distance = this.#easeEnd[reel] - from;
    const m0 = this.#easeV0[reel] * easeMs;
    const b = 3 * distance - 2 * m0;
    const c = m0 - 2 * distance;
    return from + m0 * u + b * u * u + c * u * u * u + timing.reel.overshoot * bump(u);
  }

  /** The derivative of the above, in rows per ms. Only the blur reads it. */
  #speedOf(reel: number, t: number): number {
    const landAt = this.#landAt;
    if (landAt === null || t < this.#easeFrom[reel]) return freeSpeed(t);
    if (t >= landAt[reel]) return 0;

    const easeMs = this.#easeMs[reel];
    const u = (t - this.#easeFrom[reel]) / easeMs;
    const from = this.#easeStart[reel];
    const distance = this.#easeEnd[reel] - from;
    const m0 = this.#easeV0[reel] * easeMs;
    const b = 3 * distance - 2 * m0;
    const c = m0 - 2 * distance;
    return (m0 + 2 * b * u + 3 * c * u * u + timing.reel.overshoot * bumpSlope(u)) / easeMs;
  }

  /**
   * Which strip row sprite `slot` of reel `reel` shows, when that reel has
   * completed `whole` rows of travel.
   *
   * ---------------------------------------------------------------------
   * THIS IS WHERE THE LANDING BECOMES AN ARRIVAL RATHER THAN A SNAP
   * ---------------------------------------------------------------------
   *
   * A reel feeds symbols in at the top: sprite `slot` is holding the row that
   * entered `slot` advances ago, so `whole − slot` identifies the FEED EVENT
   * rather than the sprite. Both branches below are the same line —
   * `constant − j`, a strip read backwards at one row per advance — and they
   * differ only in the constant.
   *
   * Before the server answers there is nothing to aim at, so the reel simply
   * continues down the strip from where it was resting. Once it answers, the
   * constant changes so that the row fed `easeEnd − slot` advances from the
   * start of the spin is exactly the row that belongs in that sprite at the
   * landing. **The switch applies only to rows fed AFTER it**, which is what
   * `#switchRow` remembers — so no symbol already on screen changes, and the
   * reel converges on the payload's window over the next seven advances
   * instead of jumping to it.
   *
   * The consequence is the one this step is graded on: the sprites are already
   * holding the landed symbols during the final approach, INCLUDING the buffer
   * rows above and below that the overshoot briefly reveals. A reel that
   * scrolled arbitrary symbols and assigned the real grid at the end would look
   * identical in a still screenshot and wrong for 350 ms of every spin.
   *
   * `#switchRow` is also why `POOL_FILL_MS` exists: seven advances have to fit
   * between the answer and the landing, or a visible sprite would still be
   * holding a pre-answer symbol when the reel stops.
   */
  #rowFor(reel: number, whole: number, slot: number): number {
    const j = whole - slot;
    const target = this.#target;
    if (target === null || j <= this.#switchRow) {
      return this.#stops[reel] - REEL_PAD_ROWS - j;
    }
    return target[reel] - REEL_PAD_ROWS + this.#easeEnd[reel] - j;
  }

  /** Every reel, this frame. The only thing that touches `ReelView`. */
  #draw(): void {
    const t = this.#t;
    for (let reel = 0; reel < this.#count; reel++) {
      const position = t === null ? 0 : this.#positionOf(reel, t);
      const whole = Math.floor(position);
      const column = this.#buffer[reel];
      for (let slot = 0; slot < REEL_POOL_DEPTH; slot++) {
        column[slot] = this.#symbolAt(reel, this.#rowFor(reel, whole, slot));
      }
      // Blur BEFORE the grid: `setBlurred` re-points the sprites at the other
      // sheet's copy of what they are already showing, and `setGrid` then draws
      // this frame's symbols from whichever sheet is now active. The other
      // order would draw one frame from the wrong sheet on every threshold
      // crossing — twice a spin, for 16 ms, which is exactly long enough to be
      // real and too short to be noticed.
      this.#view.setBlurred(
        reel,
        t !== null && this.#speedOf(reel, t) * 1000 > timing.reel.blurAbove,
      );
      this.#view.setScroll(reel, position - whole);
    }
    this.#view.setGrid(this.#buffer);
  }

  #assertStops(method: string, stops: readonly number[]): void {
    if (stops.length !== this.#count) {
      throw new Error(
        `ReelSpin.${method}: this machine has ${String(this.#count)} reels and was given ` +
          `${String(stops.length)} stops. §8.2: "reelStops: five offsets, one per reel — this ` +
          'array is the entire spin."',
      );
    }
  }

  // -------------------------------------------------------------------------
  // TEMPORARY DEBUG, and it is the measuring apparatus rather than a toy.
  //
  // The step's whole claim — frame-rate independence, the profile's timings,
  // the overshoot, the blur threshold — is about numbers that are invisible in
  // a screenshot. These four methods are how they are read. They go the way
  // `ReelView.setMasked` goes, with the real debug overlay (§10.6, step 17).
  // -------------------------------------------------------------------------

  /** Turbo, by hand. Step 18 owns the button; this is the number under it. */
  timeScale(next?: number): number {
    if (next !== undefined) this.#timeScale = next;
    return this.#timeScale;
  }

  /** The clock, and the wall clock beside it, for comparing the two. */
  clock(): { t: number | null; wall: number; timeScale: number } {
    return { t: this.#t, wall: this.#wall, timeScale: this.#timeScale };
  }

  /**
   * Stop Pixi driving the ticker, so `step` can drive it instead.
   *
   * WHY IT HAS TO EXIST. "The same elapsed time in sixty steps and in six lands
   * in the same place" is not a claim a running animation can be asked about —
   * the deltas are whatever the browser felt like. Taking the clock away from
   * the browser is the only way to ask the question.
   */
  manual(on: boolean): boolean {
    if (on) this.#app.ticker.stop();
    else this.#app.ticker.start();
    return !this.#app.ticker.started;
  }

  /** One frame of exactly this many ms, then a render. `manual(true)` first. */
  step(deltaMs: number): void {
    this.advance(deltaMs);
    this.#app.renderer.render(this.#app.stage);
  }

  /** Where every reel is, right now. */
  sample(): readonly ReelSample[] {
    const t = this.#t;
    const out: ReelSample[] = [];
    for (let reel = 0; reel < this.#count; reel++) {
      const position = t === null ? 0 : this.#positionOf(reel, t);
      const whole = Math.floor(position);
      const speed = t === null ? 0 : this.#speedOf(reel, t) * 1000;
      out.push({
        reel,
        position,
        speed,
        topRow: this.#rowFor(reel, whole, REEL_PAD_ROWS),
        shift: position - whole,
        // In the units a screenshot has. The pitch is the layout's and this is
        // the only place this file converts to pixels — for reporting, never
        // for drawing.
        offsetPx: (position - whole) * (game.cell.height + game.cell.gap),
        blurred: speed > timing.reel.blurAbove,
        landsAt: this.#landAt?.[reel] ?? null,
      });
    }
    return out;
  }

  /** The five landings of the last completed spin, scheduled and observed. */
  landings(): readonly ReelLanding[] {
    return [...this.#landings];
  }

  /** The profile's constants, including the three that are derived. */
  profile(): Record<string, number> {
    return {
      timeScale: this.#timeScale,
      spinUp: timing.spinUp,
      minSpin: timing.minSpin,
      reelStagger: timing.reelStagger,
      stopEase: timing.stopEase,
      speedRowsPerSecond: timing.reel.speed,
      overshootRows: timing.reel.overshoot,
      blurAboveRowsPerSecond: timing.reel.blurAbove,
      easeRows: EASE_ROWS,
      poolFillMs: POOL_FILL_MS,
      poolDepth: REEL_POOL_DEPTH,
      slamSettle: timing.slamSettle,
      holdToAutoplay: timing.holdToAutoplay,
    };
  }
}
