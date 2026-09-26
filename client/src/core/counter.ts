// client/src/core/counter.ts — Tier 1, kernel. §9.6's money counter. Step 20.
//
// Today: one number that eases toward a target over a fixed duration, told the
// time by whoever owns a clock, and reporting ONLY when the whole number it
// shows changes. The win box and the balance each have one, and step 20's
// presentation advances both from the same clock (§9.6: "they are showing the
// same money"). Later: step 21 hangs the gold glow and the neutral pop on it,
// and the debit count-down; none of that is here.
//
// ---------------------------------------------------------------------------
// §9.6's THREE RULES, AND WHERE EACH ONE LIVES BELOW
// ---------------------------------------------------------------------------
//
//  1. "It animates toward a target, and the target is always the latest server
//     number. It never accumulates deltas." — `rollTo(target)` takes the
//     TARGET, never an amount to add. There is no `+=` on money in this file.
//  2. "It is interruptible, never queued. A new value arriving mid-rollup jumps
//     to the current target and starts the new one." — `rollTo` while rolling
//     first lands the old roll on its target, then starts from there.
//  3. "Ease over a fixed duration; never add a fixed amount per frame." — the
//     displayed value is a function of ELAPSED TIME / DURATION, so a 100T win
//     and a 10-coin win take exactly as long.
//
// §9.5's "never call the formatter inside the ticker — format on change, cache
// the string" is the fourth rule, and it is why `onChange` exists: the owner
// formats in it, and it fires only when the displayed INTEGER changes.
//
// KERNEL because it names nothing: no game, no pill, no box. Two callers today
// and a third (step 21's flashing balance) already scheduled.
//
// NOTE FOR STEP 21 (recorded in docs/decisions.md): §13 row 21's done-when
// includes "a second win arriving mid-rollup jumps to the target instead of
// queueing". Rule 2 is built HERE, on the owner's ruling, so that clause passes
// before step 21 runs. Step 21 must RE-MEASURE it against the counter with its
// flashes attached; a flash that queued would still fail it.

export interface Counter {
  /** The whole number on screen right now. */
  displayed(): number;
  /** Where it is heading — always the last server number it was given. */
  target(): number;
  /** Is it moving? */
  rolling(): boolean;
  /**
   * Ease from what is shown toward `target` over `durationMs` of the OWNER's
   * clock. Rule 2: if a roll is already running it is landed on its target
   * first, and the new roll starts from there.
   */
  rollTo(target: number, durationMs: number): void;
  /** Show `target` now. No animation. */
  snapTo(target: number): void;
  /** Land any running roll on its target now. */
  finish(): void;
  /** Advance by this much of the owner's clock. */
  advance(deltaMs: number): void;
}

/**
 * Ease-out cubic: fast start, gentle landing — the shape a count-up reads as
 * "arriving". A pure function of progress, which is rule 3.
 */
function easeOut(p: number): number {
  return 1 - (1 - p) ** 3;
}

/**
 * @param initial the first number shown.
 * @param onChange called with the displayed integer every time it CHANGES, and
 *   never otherwise — the one place the owner formats. Called once for
 *   `initial`, so the owner's first string is formatted the same way as every
 *   later one.
 */
export function createCounter(initial: number, onChange: (value: number) => void): Counter {
  assertCoins('initial', initial);
  let shown = initial;
  let from = initial;
  let to = initial;
  let elapsed = 0;
  let duration = 0;

  const show = (value: number): void => {
    if (value === shown) return;
    shown = value;
    onChange(value);
  };

  const counter: Counter = {
    displayed: () => shown,
    target: () => to,
    rolling: () => duration > 0 && elapsed < duration,

    rollTo(target, durationMs): void {
      assertCoins('target', target);
      // RULE 2 — interruptible, never queued. The roll in flight lands on its
      // own target (which is the previous SERVER number, not a midpoint), and
      // the new roll starts from that.
      if (counter.rolling()) counter.finish();
      if (durationMs <= 0) {
        counter.snapTo(target);
        return;
      }
      from = shown;
      to = target;
      elapsed = 0;
      duration = durationMs;
    },

    snapTo(target): void {
      assertCoins('target', target);
      from = target;
      to = target;
      elapsed = 0;
      duration = 0;
      show(target);
    },

    finish(): void {
      if (!counter.rolling()) return;
      counter.snapTo(to);
    },

    advance(deltaMs): void {
      if (!counter.rolling()) return;
      elapsed = Math.min(duration, elapsed + deltaMs);
      if (elapsed >= duration) {
        counter.snapTo(to);
        return;
      }
      // RULE 3. A function of elapsed / duration, rounded to a whole coin —
      // the display is of whole coins (§9.1), and rounding HERE, rather than
      // keeping a fractional value, is what lets `show` compare integers.
      show(Math.round(from + (to - from) * easeOut(elapsed / duration)));
    },
  };

  onChange(initial);
  return counter;
}

function assertCoins(what: string, value: number): void {
  if (!Number.isInteger(value)) {
    throw new Error(
      `counter: ${what} must be a whole number of coins, got ${String(value)} (§9.1).`,
    );
  }
}
