// client/src/core/timing.ts — Tier 1, kernel. ARCHITECTURE §11.3's ONE object.
//
// Today: step 16 reads the reel half of it — `spinUp`, `minSpin`, `reelStagger`,
// `stopEase`, `timeScale` and the three numbers in `reel` below. Later: step 18
// reads `slamSettle` and flips `timeScale` between its two values, steps 20 and
// 21 read `stageA`, `stageB`, `autoPause`, `rollup` and `flash`, and step 23
// reads `spinTimeout` (not step 17, as this line once predicted — step 17 built
// the states and left the timer to the step that built what it fires into).
// NOTHING WAS ADDED FOR THOSE — the numbers were already here, which is the
// whole point of §11.3 being one object rather than a number per file.
//
// STEP 23 ADDED ONE NUMBER §11.3 DOES NOT HAVE: `recoveryBackoff`. Ruling 3
// makes the round query retry, and a retry needs an interval; §11.3 predates
// the ruling. It sits beside `spinTimeout` because it is the same KIND of
// number — wall-clock, about the network, not about feel.
//
// ---------------------------------------------------------------------------
// WHY THE KERNEL, AND WHY BESIDE `core/layout.ts` (§11.3 does not say)
// ---------------------------------------------------------------------------
//
// §11.3 states that "every number below lives in one config object" and never
// says where the object lives. Four facts decide it:
//
//  1. It is CLIENT-SIDE. It is not in §12.1's `SlotConfig`, so it does not come
//     down the wire, and the server has no opinion about it — none of these
//     numbers can change an outcome (§11.1: "Pressing STOP does not change the
//     outcome"). A number the server does not send is not a contract.
//  2. It is PRESENTATION FEEL. §11.3: "gets tuned by playing, not by arguing."
//  3. ITS READERS ARE IN THREE DIFFERENT FOLDERS. `spinTimeout` belongs to the
//     spin FSM, which §10 puts in `core/fsm/`. The reel numbers belong to
//     `game/`. `rollup` and `flash` are §9.6's money counters, which are the top
//     bar's and belong to `ui/`. One object with three readers in three folders
//     can only live somewhere all three are allowed to import from, and the
//     dependency rule (§4, "dependencies point inward only") makes that the
//     kernel and nowhere else.
//  4. THE KERNEL MAY NOT NAME A GAME, and this does not. There is no `if` here,
//     no game id, no feature name — the same standing this file's neighbour
//     `core/layout.ts` already has, which holds `game.gridArea` and
//     `game.spinButton` without Synth Run appearing anywhere in it.
//
// Point 4 is the one worth dwelling on, because "game" appears in `layout.ts`
// and in this file and means the GAME SCREEN, not a particular game. The test is
// whether a second slot could use this file unchanged, and it could — it would
// want different numbers, which is a different question and one this file
// deliberately does not answer.
//
// ---------------------------------------------------------------------------
// NO PER-GAME OVERRIDE MECHANISM, DELIBERATELY
// ---------------------------------------------------------------------------
//
// There is no `timingFor(gameId)`, no merge, no defaults-plus-patch. CLAUDE.md:
// a mechanism built before two real cases exist to compare is a guess about what
// will vary. ONE slot exists. When the second one arrives and actually wants a
// different `reelStagger`, the shape of the override can be designed against two
// real sets of numbers instead of one imagined one — and the change will be this
// file plus its readers, which is a morning's work, whereas an override
// mechanism that guessed wrong is a morning's work to remove PLUS everything
// built on top of it in the meantime.

/**
 * §11.3, copied out. The block below the divider is NOT §11.3's — see its note.
 *
 * `as const` so every number is a literal type and nothing can assign to them.
 * A tuning pass edits this file; it does not mutate this object at runtime.
 */
export const timing = {
  // -------------------------------------------------------------------------
  // §11.3 VERBATIM. Every number here is the architecture's, not this step's.
  // -------------------------------------------------------------------------

  /**
   * §11.1: "Turbo is a pure time scale on the normal profile — the stagger
   * stays proportional and the stop order is unchanged."
   *
   * IT IS ONE MULTIPLIER ON ONE CLOCK, and that is the whole reason the motion
   * is delta-time rather than wall-clock tweens. `ReelSpin` accumulates
   * `deltaMS / timeScale` into a single number and compares the six durations
   * below against it; there is no second place turbo is applied and no
   * per-duration scaling to keep in step.
   *
   * STEP 16 SETS IT BY HAND AND NOTHING FLIPS IT. Step 18 owns the button.
   *
   * A CONSEQUENCE WORTH NAMING BEFORE IT SURPRISES SOMEBODY: `minSpin` is
   * measured on that same scaled clock, so turbo shrinks the network budget
   * too — 1,400 ms of reel time is 994 ms of wall clock at 0.71. That follows
   * from turbo being one multiplier, rather than being a separate decision, and
   * it is the right answer: a turbo spin that waited the full 1.4 s for a slow
   * server would not be a turbo spin.
   */
  timeScale: { normal: 1.0, turbo: 0.71 },

  /** ms to reach full speed. */
  spinUp: 250,

  /**
   * ms before reel 1 may land — ALSO THE NETWORK BUDGET (§10.1.1).
   *
   * "At 1,400 ms, a server answering in 60 ms and one answering in 900 ms
   * produce an identical spin." The reels start on the PRESS, so a normal spin
   * has its answer long before the reels would want to stop and never visibly
   * waits. See `ReelSpin.landOn`, which is where this number is cashed.
   */
  minSpin: 1400,

  /** ms between consecutive reels landing. Left to right. */
  reelStagger: 500,

  /** ms of ease-out with a small overshoot, ending exactly on the stop. */
  stopEase: 350,

  /**
   * STOP pressed: all five land together. **NO READER — step 18 owns STOP.**
   * Here because §11.3 is one object and a number that arrives with its step is
   * a number somebody has to go and find §11.3 for.
   */
  slamSettle: 200,

  /** Stage A: all winning icons lit — 500 rolling + 400 holding. Step 20. */
  stageA: 900,
  /** Stage B: per line, loops. Step 20. */
  stageB: 900,
  /** After stage A in autoplay, before the next spin. Step 20. */
  autoPause: 600,

  /** The money counters (§9.6). Step 21. */
  rollup: { credit: 500, debit: 250 },
  /** A flash always matches its own rollup (§9.6). Step 21. */
  flash: { credit: 500, debit: 250 },

  /**
   * STEP 52 (debt 40): with `prefers-reduced-motion: reduce`, the credit's glow
   * (`topbar.balance.glow`) does not fade: it is shown STILL, at full strength,
   * for this long, then hidden. Otherwise it fades in and out once over
   * `flash.credit`, the credit's own duration (§9.6: the glow lasts as long as
   * the number moves). Both top bar views read these two numbers.
   */
  creditGlowStill: 600,

  /**
   * No answer by here → `REQUEST_FAILED` → `ERROR`. Read by `GameScreen` since
   * step 23 (step 16 deliberately left it unread: a timeout that fires into a
   * client with nowhere to go is worse than none, and step 23 built the where).
   *
   * ─────────────────────────────────────────────────────────────────────────
   * WALL-CLOCK MILLISECONDS. NOT DIVIDED BY `timeScale`. DO NOT "FIX" THIS.
   * ─────────────────────────────────────────────────────────────────────────
   *
   * Every other duration in this object is on the SPIN clock and shrinks by
   * 0.71 in turbo, and restoring that symmetry here would give a turbo spin a
   * 5,680 ms network timeout. §11.3: "`spinTimeout` is the one number here that
   * is not about feel. Everything else gets tuned by playing." A network does
   * not answer faster because the player pressed turbo.
   *
   * THE CLOCK IS THE BROWSER'S TIMER (`setTimeout`, measured with
   * `performance.now()`), NOT `ReelSpin`'s `#wall`. `#wall` is unscaled, but it
   * is advanced by the renderer's ticker, so it stops whenever frames stop — a
   * hidden tab, a stalled renderer, a debug-stepped clock. A network timeout
   * that paused when the picture paused would be measuring the picture.
   */
  spinTimeout: 8000,

  /**
   * STEP 49 (debt 128) — THE LANDING SAFETY NET's MARGIN, in REEL-CLOCK ms.
   * After the answer, the net in `GameScreen` waits for the latest landing any
   * schedule can produce (`latestLandingAfterAnswer` in `ReelSpin.ts`) plus this
   * much, then puts the reels on the server's stops if `REELS_LANDED` has still
   * not come. On the REEL clock, not the wall clock, so a tab whose frames are
   * stalled (hidden, throttled) never trips it: no frames, no reel time. A
   * margin, not a design number: generous, because it is only ever reached when
   * the program is already wrong (decided without the owner, step 49).
   */
  landingNetMargin: 1500,

  /**
   * THE RECOVERY QUERY's BACKOFF — how long to wait before asking again after
   * an attempt that could not answer (the query failed, or the round was still
   * `OPEN`). Step 23, ruling 3. WALL-CLOCK, for `spinTimeout`'s reason.
   *
   * The first ask is immediate; then 500, 1,000, 2,000, 4,000, and every 8,000
   * after that for as long as it takes. BOUNDED IN THE INTERVAL, NOT THE COUNT:
   * "what happened to round X?" stays a correct question however long the
   * answer takes, so there is no attempt after which giving up would be right
   * — only an interval past which asking faster would be rude. The cap is
   * `spinTimeout` itself, so a player who waits never waits longer between
   * checks than a spin is allowed to take. Placeholder numbers, tuned the day a
   * real network is involved (part 2).
   */
  recoveryBackoff: [500, 1000, 2000, 4000, 8000],

  /**
   * §10.4's hold: "hold 600 ms in `IDLE` → autoplay on". Step 18.
   *
   * **IT IS THE ARCHITECTURE'S NUMBER BUT NOT §11.3's**, which is why it sits
   * between the two blocks rather than in either. §11.3's object is the
   * PRESENTATION's timing; this is an INPUT timing — how long a finger has to
   * stay down before a tap becomes a hold — and §10.4 states it explicitly, so
   * it is neither copied from §11.3 nor invented here.
   *
   * It is in this file anyway because §11.3's rule is that every timing number
   * lives in ONE place and gets tuned by playing. A 600 buried in the gesture
   * recogniser would be the scattering that rule exists to prevent, and it is
   * exactly the kind of number that gets tuned — too short and a tap becomes an
   * accidental autoplay, too long and the hold feels broken.
   *
   * **TURBO DOES NOT SCALE IT.** §11.3 says turbo must shorten `PRESENTING` and
   * the counters; a gesture is not presentation. A hold that got shorter in
   * turbo would mean the same finger movement meant different things depending
   * on a setting the player cannot see while holding.
   */
  holdToAutoplay: 600,

  // -------------------------------------------------------------------------
  // NOT §11.3's. THREE NUMBERS THE ARCHITECTURE DOES NOT STATE.
  //
  // §11.3 gives durations and no kinematics, and you cannot integrate a speed
  // you have not been given: `spinUp` is "ms to reach full speed" and full speed
  // is not written down anywhere in the document. The same is true of "a small
  // overshoot" (how small?) and of §11.4's motion blur (above what speed?).
  //
  // They are in this object rather than in `ReelSpin.ts` because §11.3's rule is
  // that every timing number lives in ONE place and gets tuned by playing — a
  // speed buried in the motion file is exactly the scattering that rule exists
  // to prevent. They are below a divider, and labelled, so that nobody later
  // reads them back as though the architecture had specified them.
  //
  // NONE OF THE THREE CAN CHANGE AN OUTCOME. Landing TIMES come from §11.3's
  // durations alone; the speed only decides how many rows blur past on the way,
  // the overshoot only how far the bounce goes, the threshold only when the
  // texture swaps. That is why they were safe to choose.
  // -------------------------------------------------------------------------
  /**
   * STEP 67 (the owner's L7): a picture that fails to download or decode is
   * tried TWICE MORE, after these waits, before its cover says COULD NOT LOAD.
   * Wall-clock and about the network, like `recoveryBackoff`. Short: the player
   * is looking at a cover, and two quick retries cover a dropped packet, not an
   * outage (an outage is the tap's).
   */
  preloadRetryMs: [300, 900],

  /**
   * STEP 68 (the owner's L2): EVERY LOADING COVER IS SHOWN FOR AT LEAST THIS
   * LONG — longer if loading takes longer, never shorter, even when everything
   * is already in the visit's cache. The reason is the owner's: a cover that
   * flashes for one frame reads as a glitch, not as loading; 0.8 s reads as a
   * deliberate beat between screens. Counted from the moment the cover is shown.
   */
  coverMinimumMs: 800,

  reel: {
    /**
     * Full speed, in symbol ROWS per second. 20 rows/s over a 186px pitch is
     * 3,720 px/s — fast enough that §11.4's pre-rendered blur is the point
     * rather than a decoration.
     *
     * ROWS AND NOT PIXELS, because the strip is counted in rows and the landing
     * is a row. A speed in pixels would have to be divided by the pitch at every
     * use, and the pitch is `core/layout.ts`'s — which would put a layout number
     * in the timing file.
     */
    speed: 20,

    /**
     * How far past its landing the reel goes at the top of the bounce, in rows.
     * 0.15 of a row is 28px; the measured peak comes out near 0.12 (23px) once
     * the ease's own arrival is accounted for — see `ReelSpin.reelPosition`.
     *
     * IT IS ADDITIVE AND SEPARATE FROM THE EASE ON PURPOSE. The ease alone is
     * monotone — it arrives and stops. The overshoot is its own named term, so
     * "did it actually bounce?" is a question about one number instead of a
     * question about an easing curve's third derivative.
     */
    overshoot: 0.15,

    /**
     * Swap to the pre-rendered blur frames above this speed, in rows per second,
     * and back to sharp below it (§11.4: "Do not run a blur filter on five
     * containers every frame").
     *
     * 8 of 20 means blur comes on 40% of the way through `spinUp` and goes off
     * partway down the ease, so the reel is already sharp before it arrives —
     * which is what makes the landing readable.
     */
    blurAbove: 8,
  },
} as const;
