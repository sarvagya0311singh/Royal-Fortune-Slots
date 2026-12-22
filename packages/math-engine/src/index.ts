// ---------------------------------------------------------------------------
// @rfs/math-engine — the whole of ARCHITECTURE §8, as three pure functions.
//
//     window(strip, offset, rows)   one reel's visible symbols          (§8.2)
//     readLine(grid, payline)       the symbols one payline covers      (§8.4)
//     evaluateSpin(input)           total win + one event per win line  (§8.3)
//
// WHAT PURE MEANS HERE, precisely, because the word gets used loosely:
//
//   * NO I/O. This module reads no file, opens no socket and imports no game.
//     The strips, the paylines, the paytable and the bet all arrive as
//     ARGUMENTS. That is what makes it Tier 2 — shared by every slot — and it
//     is what §5.2 means by "a hundred million spins is a loop around a pure
//     function with no server running".
//   * NO RNG. `evaluateSpin` RECEIVES `stops`; it never produces them. §8.6's
//     `Rng` interface belongs to the service that rolls them at step 14. A
//     function that rolled its own numbers could not be replayed, and step 24's
//     golden hash depends on replay.
//   * NO CLOCK, no `Date`, no `Math.random`, no module-level mutable state.
//   * NO MUTATION OF ANY INPUT. Every argument type is `readonly` all the way
//     down, and the tests pass `Object.freeze`d grids, paylines and paytables
//     so that a stray write would throw rather than be absorbed.
//
// WHY THE GAME'S NUMBERS ARE ARGUMENTS AND NOT IMPORTS. `eslint.config.js`
// denies `**/games/**` to every `.ts` file in the repository, deny-by-default.
// That rule is not an obstacle this module works around — it is the rule this
// module is shaped by. An engine that imported `synth-run`'s paytable could
// only ever evaluate Synth Run, and phase 2's second slot would need a second
// engine. §4: any `if` in shared code naming a game is a bug; so is any import.
//
// WHAT THIS MODULE DOES NOT DO, and where each thing lives instead:
//   rolling offsets .............. the slot service, step 14 (§8.6)
//   assembling `SlotConfig` ...... the slot service, step 11 (§12.1)
//   assembling `SpinResult` ...... the slot service, step 14 (§12.2)
//   debiting or crediting money .. the platform service (§9.4)
//   deciding what is on screen ... the client, from `reelStops` (§6.6)
// ---------------------------------------------------------------------------

import type { LineWinEvent } from '@rfs/contracts';

export type { LineWinEvent };

// --- the vocabulary ---------------------------------------------------------

/**
 * A symbol is a STRING ID — `"PIC1"`, `"A"`, `"WILD"` — never an array index.
 *
 * Design brief §2, listed unchanged in the errata: indices save nothing and
 * make a strip file unreadable by hand, which defeats the point of an editable
 * math folder. The engine never interprets the string; it only compares two of
 * them for equality, which is why nothing here needs to know the ten ids.
 */
export type SymbolId = string;

/** One reel's strip. Synth Run's are 17, 19, 19, 11 and 11 long since step 86 (30, 60, 60, 40, 40 at step 83; 30 each before) — see `window`. */
export type Strip = readonly SymbolId[];

/**
 * The visible symbols, indexed `[reel][row]`, row 0 = top.
 *
 * Indexed reel-first because §8.3 is written that way — `grid[reel 0][payline[0]]`
 * — and because a payline is one row index PER REEL, so reel-first makes
 * `grid[reel][payline[reel]]` read in the same order as the sentence that
 * defines it.
 */
export type Grid = readonly (readonly SymbolId[])[];

/** One payline: one row index per reel, left to right. Row 0 = top (§8.4). */
export type Payline = readonly number[];

/**
 * `paytable[symbol][count]` → the FULL line win as a multiplier of the total
 * bet (§8.5). The count key is a STRING because that is how it survives JSON,
 * and `games/synth-run/math/paytable.json` is the file this shape describes.
 * STEP 85 (the owner's Q36 b, Q39 b): the multiplier may be a DECIMAL, 0.1
 * meaning a tenth of the total bet; until step 85 it was always a whole number.
 */
export type Paytable = Readonly<Record<SymbolId, Readonly<Record<string, number>>>>;

// --- window -----------------------------------------------------------------

/**
 * The `rows` symbols visible on one reel when it stops at `offset` (§8.2).
 *
 * ```
 * n      = strip.length
 * row0   = strip[ offset      % n ]    ← the TOP visible symbol
 * row1   = strip[(offset + 1) % n ]
 * row2   = strip[(offset + 2) % n ]
 * ```
 *
 * **`% n` where `n` is THIS strip's own length, never a shared constant.**
 * §8.1 is explicit that the five strips need not share a length (step 83 made
 * Synth Run's 17, 19, 19, 11 and 11 since step 86) — "that is where volatility gets tuned, one reel at a time" — and
 * §8.2 adds that "an offset is only meaningful next to its own reel: validate
 * each against that reel's own `n`, never a shared constant". A module-level
 * `STRIP_LENGTH` here would be the exact bug those two sentences exist to
 * prevent, and it would not fail loudly: it would quietly read the wrong
 * symbol off a shorter reel. There is therefore no constant in this file at
 * all, and `packages/math-engine/test/window.test.ts` calls it with two strips
 * of different lengths in one set to prove the point rather than assert it.
 */
export function window(strip: Strip, offset: number, rows: number): readonly SymbolId[] {
  const n = strip.length;

  if (n === 0) {
    throw new Error(
      'math-engine: window() was given an empty strip.\n' +
        '  A reel with no symbols has nothing visible at any offset. The math folder\n' +
        "  validator's rule R3 rejects this before it can reach the engine, so seeing it\n" +
        '  here means the strip was built in code rather than read from reelStrips.json.',
    );
  }
  if (!Number.isInteger(rows) || rows <= 0) {
    throw new Error(
      `math-engine: window() was asked for ${String(rows)} rows.\n` +
        '  The row count is the grid height from config.json — a positive whole number.',
    );
  }
  if (!Number.isInteger(offset) || offset < 0 || offset >= n) {
    throw new Error(
      `math-engine: reel stop ${String(offset)} is not a position on this strip.\n` +
        `  This strip holds ${String(n)} symbols, so its stops are 0..${String(n - 1)}.\n` +
        '  §8.2: "an offset is only meaningful next to its own reel — validate each\n' +
        "  against that reel's own n, never a shared constant.\" Five reels may hold five\n" +
        '  different lengths later, so a stop that is legal on reel 1 can be illegal here.',
    );
  }

  const out: SymbolId[] = [];
  for (let r = 0; r < rows; r++) out.push(strip[(offset + r) % n]);
  return out;
}

// --- readLine ---------------------------------------------------------------

/**
 * The symbols one payline covers, left to right (§8.4).
 *
 * **It returns SYMBOLS, not a score, and the split is deliberate.** "What is
 * on this line" and "what that is worth" are two questions with two different
 * inputs: the first needs only the grid, the second needs the paytable and the
 * bet. Keeping them apart means a hand-drawn 5×3 grid can be checked against
 * `readLine` with no paytable in sight, which is exactly what step 13's
 * acceptance test does when it traces symbols by hand — and it means scoring
 * has one and only one place to be wrong.
 *
 * **It does NOT return the coordinates,** even though the event needs them,
 * because the coordinates ARE the payline: cell `i` is `[i, payline[i]]`.
 * Returning them would be handing back an argument in a different shape and
 * inviting the two to drift.
 *
 * **It takes the payline ITSELF, never a line number.** That is what keeps the
 * 1-based/0-based conversion in `evaluateSpin` and nowhere else — this function
 * has no opinion about what the line is called.
 */
export function readLine(grid: Grid, payline: Payline): readonly SymbolId[] {
  if (payline.length !== grid.length) {
    throw new Error(
      `math-engine: a payline of ${String(payline.length)} entries was read against a ` +
        `grid ${String(grid.length)} reels wide.\n` +
        '  A payline is one row index PER REEL (§8.4), so the two lengths are the same\n' +
        "  number — the grid's width. The math folder validator's rule L2 checks this\n" +
        '  against config.json before the data can reach the engine.',
    );
  }

  const out: SymbolId[] = [];
  for (let reel = 0; reel < payline.length; reel++) {
    const row = payline[reel];
    const column = grid[reel];
    if (!Number.isInteger(row) || row < 0 || row >= column.length) {
      throw new Error(
        `math-engine: payline entry ${String(row)} on reel ${String(reel)} is not a row on ` +
          'this grid.\n' +
          `  Reel ${String(reel)} shows ${String(column.length)} rows, so its row indices are ` +
          `0..${String(column.length - 1)} (row 0 = top, §8.4).`,
      );
    }
    out.push(column[row]);
  }
  return out;
}

// --- evaluateSpin -----------------------------------------------------------

/** Everything `evaluateSpin` needs. Every field is data the caller owns. */
export interface SpinInput {
  /** One strip per reel, in reel order. The caller's — never read from disk. */
  readonly strips: readonly Strip[];
  /**
   * One stop per reel. **This array is the entire spin** (§8.2): the same five
   * numbers describe the same screen everywhere, forever. The engine is handed
   * them; it never rolls them.
   */
  readonly stops: readonly number[];
  /** The grid height, from `config.json`. */
  readonly rows: number;
  /** All 50, in order. Line 1 is `paylines[0]` — see `LineWinEvent.line`. */
  readonly paylines: readonly Payline[];
  /** `paytable[symbol][count]`, multipliers on the whole total bet (§8.5). */
  readonly paytable: Paytable;
  /** The whole stake for this spin, in whole coins. Not a per-line bet. */
  readonly totalBet: number;
  /**
   * Which id substitutes. Passed in rather than hardcoded as `"WILD"`, because
   * `symbols.json` is the authority on what a symbol is (its `substitutes`
   * flag) and a kernel that names one game's symbol is a kernel with a game in
   * it (§4).
   */
  readonly wild: SymbolId;
  /**
   * STEP 95 (the owner's Q49 a): a symbol that is on the strips, pays nothing and
   * counts anywhere (a scatter), for a game that has one. A line led by it is
   * skipped, a run ends at it as at any other symbol, and the wild never extends
   * it. Counting scatters is the game's, not the engine's. ABSENT for a game with
   * none (Synth Run), and then nothing here is any different.
   */
  readonly scatter?: SymbolId;
}

/** What one spin came to. */
export interface SpinOutcome {
  /** The winning lines added up (§8.3). Exact whole coins. */
  readonly totalWin: number;
  /** One per winning line, in PAYLINE ORDER — line 1 first (§12.2). */
  readonly events: readonly LineWinEvent[];
  /**
   * The grid these events were scored against, `[reel][row]`.
   *
   * **Returned so that a test can check the grid the engine ACTUALLY USED**,
   * rather than a grid the test rebuilt by running the same code a second time.
   * This project has been bitten twice by checks that could not fail — the
   * `getbbox()` identity test and the cleared-framebuffer hash — and §13's
   * done-when for this step is "HAND-WORKED grids match the tests". A hand-drawn
   * grid can only be compared against something the engine hands back.
   */
  readonly grid: Grid;
}

/**
 * Score one spin. ARCHITECTURE §8.3, and nothing beyond it:
 *
 * ```
 * S   = grid[reel 0][payline[0]]        ← never WILD, because reel 1 has none
 * run = leading count of cells matching (S or WILD), from reel 1 rightwards
 * pay = run >= 3 ? round(paytable[S][run] × totalBet) : 0
 * ```
 *
 * **A run that does not begin on reel 1 pays nothing.** There is no scan for
 * the best window along the line: the run is the LEADING count, so `A X A A A`
 * is a run of one and pays nothing at all.
 *
 * **Exactly one candidate combination per line, and this is the load-bearing
 * claim.** Because reel 1 carries no wild, `S` is a real paying symbol and the
 * line can only be a run of that one symbol. Design brief rev 2 §6.2 debated
 * whether to pay every combination a line satisfies or only its best; ERRATA
 * §6.2 deleted the question rather than answering it, because with no wild on
 * reel 1 there is only ever one reading and nothing to filter. That is why a
 * wild on reel 1 throws below instead of scoring something.
 *
 * **Every win is a whole number of coins, rounded to the NEAREST coin** (§8.5
 * as amended at step 85, the owner's Q39 b: "We have to round it off to the
 * nearest integer value"). A multiplier may now be a decimal (0.1 = a tenth of
 * the total bet), and JavaScript cannot multiply every decimal exactly: 2.3 ×
 * 100,000 is 229,999.99999999997 (measured). The intended win is 230,000, so
 * the product is rounded, never floored or truncated, which would pay 229,999.
 * The rounding is ONLY there to remove that float error: the math folder
 * validator's rule C2 checks that every pay × every bet level on the ladder is
 * already a whole coin, so on real data the rounding never changes a win.
 * Whole multipliers (every pay until step 85) multiply exactly, so `Math.round`
 * returns the very same number for them: the golden spin hash proves it.
 *
 * UNTIL STEP 85 this said: "Every multiplier is a whole number, so every win is
 * an exact integer and no rounding rule exists anywhere in this game (§8.5,
 * design brief §5.4). Nothing in this function rounds, floors or truncates, and
 * nothing may be added that does." The owner reversed it (Q36 b, Q39 b).
 */
export function evaluateSpin(input: SpinInput): SpinOutcome {
  const { strips, stops, rows, paylines, paytable, totalBet, wild, scatter } = input;

  if (stops.length !== strips.length) {
    throw new Error(
      `math-engine: ${String(stops.length)} reel stops were given for ${String(strips.length)} ` +
        'strips.\n' +
        '  `reelStops` is one offset per reel and IS the entire spin (§8.2), so the two\n' +
        '  lengths are the same number.',
    );
  }
  if (!Number.isSafeInteger(totalBet) || totalBet <= 0) {
    throw new Error(
      `math-engine: a total bet of ${String(totalBet)} is not a stake.\n` +
        '  Money is whole coins as plain JavaScript integers, exact only below\n' +
        `  Number.MAX_SAFE_INTEGER (${String(Number.MAX_SAFE_INTEGER)}) — §9.1. A\n` +
        '  fractional bet would put fractions of a coin into the wallet and the display;\n' +
        '  only a WIN is ever rounded (step 85, Q39 b), never a stake.',
    );
  }

  // The grid, built one reel at a time so that each stop is validated against
  // ITS OWN strip's length (§8.2). `window` does that validation.
  const grid: readonly SymbolId[][] = strips.map((strip, reel) => [
    ...window(strip, stops[reel], rows),
  ]);

  if (grid.length === 0) {
    throw new Error('math-engine: a spin was evaluated against a grid with no reels.');
  }

  // THE PRECONDITION THE WHOLE OF §8 RESTS ON.
  //
  // The data cannot produce this — `games/synth-run/math/reelStrips.json` has
  // no wild on reel 1 and the validator's rule R6 refuses to let one in. But the
  // engine is handed a grid built from strips the CALLER owns, so a caller can
  // still construct one. It throws rather than scoring, and rather than quietly
  // returning 0, because:
  //
  //   * Returning 0 would hide exactly the bug the whole design is arranged to
  //     prevent. A spin that should have been impossible would look like a
  //     losing spin, and losing spins are the ones nobody inspects.
  //   * Scoring it would mean answering rev 2 §6.2's question — which reading of
  //     a wild-led line to pay — inside an engine whose entire correctness
  //     argument is that the question does not arise. `W W W A K` pays a 4-of-a-
  //     kind of A and a 3-of-a-kind of all eight other symbols: 28× the bet from
  //     ONE line, and five leading wilds would pay 2,250× across all fifty.
  //   * Every win in this game is checkable by hand only while this holds.
  //
  // Same reasoning, same message, as the validator's R6 — deliberately, so that
  // whichever one you hit first tells you the same thing.
  for (let reel0Row = 0; reel0Row < grid[0].length; reel0Row++) {
    if (grid[0][reel0Row] === wild) {
      throw new Error(
        `math-engine: '${wild}' is on reel 1, at row ${String(reel0Row)}.\n` +
          '  §8.3: the symbol under a payline on reel 1 ALONE decides what that line is a\n' +
          '  run of, and that is true only because reel 1 carries no wild. With one there,\n' +
          '  a leading wild can stand in for any of the nine paying symbols, so a single\n' +
          '  line has NINE readings at once instead of one — the ambiguity design brief\n' +
          '  rev 2 §6.2 debated and ERRATA §6.2 deleted rather than answered.\n' +
          '  The strips cannot produce this (validator rule R6 rejects it), so this grid\n' +
          '  was built by hand. Fix the caller; do not teach the engine to score it.',
      );
    }
  }

  const events: LineWinEvent[] = [];
  let totalWin = 0;

  for (let i = 0; i < paylines.length; i++) {
    const payline = paylines[i];
    const line = readLine(grid, payline);

    // S — what this line is a run OF. Never the wild (checked above).
    const symbol = line[0];

    // STEP 95 (Q49 a): a line LED BY THE SCATTER pays nothing: it is no paying
    // symbol, so there is nothing for the wild to stand in for. Skipped, not scored
    // as a zero: no event, so nobody downstream has to filter a win of 0 coins. The
    // throw below keeps catching a symbol whose row is really missing.
    if (scatter !== undefined && symbol === scatter) continue;

    // The LEADING run, from reel 1 rightwards. `break`, not `continue`: the
    // first mismatch ends the run, which is what makes `A X A A A` worth
    // nothing rather than a three-of-a-kind found further along.
    let count = 1;
    for (let reel = 1; reel < line.length; reel++) {
      if (line[reel] !== symbol && line[reel] !== wild) break;
      count++;
    }

    if (count < 3) continue;

    const row = paytable[symbol];
    if (row === undefined) {
      throw new Error(
        `math-engine: '${symbol}' ran ${String(count)} from reel 1 but has no paytable row.\n` +
          '  §8.5 writes out all 27 entries deliberately, so every symbol that can lead a\n' +
          '  line has a value for 3, 4 and 5. A symbol on a strip with no row is a data\n' +
          "  defect the math folder validator's rules P3 and R4 catch — unless the paytable\n" +
          '  was built in code.',
      );
    }
    const mult = row[String(count)];
    if (mult === undefined) {
      throw new Error(
        `math-engine: the paytable row for '${symbol}' has no entry for ${String(count)}.\n` +
          '  A paying run is 3, 4 or 5 long (§8.3, §8.5), and the validator rule P5 requires\n' +
          '  exactly those three keys.',
      );
    }

    // STEP 85: rounded to the nearest whole coin (Q39 b). See the comment above
    // this function: it only removes float error, and changes no whole-number pay.
    const win = Math.round(mult * totalBet);
    const cells: (readonly [number, number])[] = [];
    for (let reel = 0; reel < count; reel++) cells.push([reel, payline[reel]] as const);

    events.push({
      type: 'lineWin',
      // THE ONLY 0-BASED → 1-BASED CONVERSION IN THE REPOSITORY.
      // `paylines[0]` is line 1 (Appendix A numbers them 1–50, and the number
      // reaches a human). It happens here and nowhere else: `readLine` takes
      // the payline itself and never sees a number, and nothing downstream
      // converts back.
      line: i + 1,
      symbol,
      count,
      mult,
      cells,
      win,
    });
    totalWin += win;
  }

  return { totalWin, events, grid };
}
