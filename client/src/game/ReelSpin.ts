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
const EASE_ROWS = (SPEED * timing.stopEase) / 3;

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
  /** Where each reel's ease begins — `landAt − stopEase`. */
  #easeFrom: number[] = [];
  /** Position at the start of the ease, and the integer position it ends on. */
  #easeStart: number[] = [];
  #easeEnd: number[] = [];

  /**
   * The last whole row fed into the pool before the target was known.
   *
   * THE ONE SUBTLE NUMBER IN THIS FILE, and what makes the landing an arrival
   * rather than a snap. See `#rowFor`.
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
    this.#landings = [];
    this.#observed = this.#stops.map(() => null);
    this.#draw();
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
    const base = Math.max(timing.minSpin, answeredAt + timing.stopEase + POOL_FILL_MS);

    this.#target = [...stops];
    this.#landAt = [];
    this.#easeFrom = [];
    this.#easeStart = [];
    this.#easeEnd = [];
    for (let reel = 0; reel < this.#count; reel++) {
      // §11.1: "one by one, left to right", §11.3's `reelStagger` apart.
      const landAt = base + reel * timing.reelStagger;
      const easeFrom = landAt - timing.stopEase;
      const start = freePosition(easeFrom);
      // THE LANDING IS A WHOLE ROW, because a reel at rest has its symbols in
      // its cells. `round` rather than `ceil` so the ease distance stays within
      // half a row of `EASE_ROWS` in both directions rather than drifting a
      // whole row long.
      const end = Math.round(start + EASE_ROWS);
      this.#landAt.push(landAt);
      this.#easeFrom.push(easeFrom);
      this.#easeStart.push(start);
      this.#easeEnd.push(end);
    }

    // Every row fed in up to here came from the pre-answer sequence and is
    // already in a sprite; everything after it comes from the landing sequence.
    // See `#rowFor`.
    this.#switchRow = Math.floor(freePosition(answeredAt));

    // THE GUARANTEE POOL_FILL_MS BUYS, CHECKED RATHER THAN TRUSTED. If reel 1
    // has fewer than a pool's worth of rows left to travel, some sprite in its
    // visible three would still be holding a symbol chosen before the server
    // answered — and the landed grid would not match the payload. That is the
    // one thing this step is graded on, so it fails loudly here rather than
    // quietly on screen.
    const roomOnReelOne = this.#easeEnd[0] - this.#switchRow;
    if (roomOnReelOne < REEL_POOL_DEPTH) {
      throw new Error(
        `ReelSpin.landOn: reel 1 has only ${String(roomOnReelOne)} rows left to travel and ` +
          `the pool is ${String(REEL_POOL_DEPTH)} deep, so it would land still showing symbols ` +
          'chosen before the server answered. The landing schedule left too little room: ' +
          `answered at ${String(Math.round(answeredAt))}ms, base ${String(Math.round(base))}ms ` +
          `(minSpin ${String(timing.minSpin)}, stopEase ${String(timing.stopEase)}, pool fill ` +
          `${String(Math.round(POOL_FILL_MS))}). This is an arithmetic bug in landOn, not a ` +
          'slow network — a slow network is what the pool-fill term exists to absorb.',
      );
    }

    return new Promise<void>((resolve) => {
      this.#settle = resolve;
    });
  }

  /**
   * The request failed and there are no stops to land on. Bring the reels back
   * to where they started.
   *
   * §7.5's rule for the balance is "on a failed request the client asks the
   * server, it never reverts", and the reels are the same shape of problem with
   * a simpler answer: there is only one grid a failed spin can honestly show,
   * and it is the one that was on screen before the press. Step 15's failure
   * tests asserted `gridUnchanged: true`, and this keeps that true — the
   * difference is that the grid is now unchanged *after the reels land* rather
   * than instantly.
   *
   * It runs the full profile rather than stopping short, because stopping short
   * is a behaviour (§11.1's slam) that belongs to step 18's STOP intent, and
   * what a failure should look like on screen is step 23's subject.
   */
  abort(): Promise<void> {
    return this.landOn(this.#stops);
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

    const landAt = this.#landAt;
    if (landAt === null) return;

    let allDown = true;
    for (let reel = 0; reel < this.#count; reel++) {
      if (this.#t >= landAt[reel]) {
        if (this.#observed[reel] === null) this.#observed[reel] = this.#wall;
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

    const u = Math.min(1, (t - this.#easeFrom[reel]) / timing.stopEase);
    const from = this.#easeStart[reel];
    const distance = this.#easeEnd[reel] - from;
    const m0 = freeSpeed(this.#easeFrom[reel]) * timing.stopEase;
    const b = 3 * distance - 2 * m0;
    const c = m0 - 2 * distance;
    return from + m0 * u + b * u * u + c * u * u * u + timing.reel.overshoot * bump(u);
  }

  /** The derivative of the above, in rows per ms. Only the blur reads it. */
  #speedOf(reel: number, t: number): number {
    const landAt = this.#landAt;
    if (landAt === null || t < this.#easeFrom[reel]) return freeSpeed(t);
    if (t >= landAt[reel]) return 0;

    const u = (t - this.#easeFrom[reel]) / timing.stopEase;
    const from = this.#easeStart[reel];
    const distance = this.#easeEnd[reel] - from;
    const m0 = freeSpeed(this.#easeFrom[reel]) * timing.stopEase;
    const b = 3 * distance - 2 * m0;
    const c = m0 - 2 * distance;
    return (
      (m0 + 2 * b * u + 3 * c * u * u + timing.reel.overshoot * bumpSlope(u)) / timing.stopEase
    );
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
    };
  }
}
