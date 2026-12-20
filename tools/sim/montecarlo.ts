// tools/sim/montecarlo.ts — PATH (B): spins rolled by a seeded generator and scored by the REAL
// engine, `evaluateSpin` from packages/math-engine, called with exactly the arguments the slot
// service passes it (games/synth-run/service/src/spin.ts): the one reelset's strips, the stops,
// the grid's rows, the paylines, the paytable, the total bet and the wild.
//
// Today: Synth Run's measured RTP, with its standard error and 99 % interval, the hit frequency,
// the volatility and the win bands. Also `scoreStops`, the engine's scoring of GIVEN stops, callable
// from outside: the backend's parity test compares the slot service's spin with it. Since VR-2
// (step 88) also Viking Raid's: `runFreeGamesMonteCarlo` plays every feature out around the same
// engine calls (a free-games DRIVER: the engine scores lines and knows nothing of scatters or free
// games), and `enginePaytable` gives the engine the scatter's zero row in memory (its comment says
// why that is needed and why it changes no win). Later: any game whose free games follow that rule.
//
// HOW IT REACHES THE ENGINE: by relative path to its SOURCE, `packages/math-engine/src/index.ts`,
// run with `node --experimental-strip-types`. That is how the engine's own tests import it, and how
// tools/control-chars imports packages/contracts; it needs no workspace entry, no build and no
// lead-owned change. The engine's only import is `import type` from @rfs/contracts, which Node
// erases, so nothing else is loaded. (The slot service runs the BUILT copy, dist/, compiled by tsc
// from this same file; the backend's parity test, run against the built service, is what covers
// the build.) eslint's tier rule forbids importing a game, not a package, so this import is allowed;
// the game's maths arrives as data (tools/sim/maths.ts).
//
// EVERY RUN IS LOCAL AND IN-PROCESS (the owner, QUESTIONS.md Q14): a loop around a pure function.
// No server, no network, never production, never the AWS Lambda.

import { evaluateSpin } from '../../packages/math-engine/src/index.ts';
import type { LineWinEvent, SpinInput } from '../../packages/math-engine/src/index.ts';

import { HUNDREDTHS, maxPayInHundredths, payInHundredths } from './maths.ts';
import type { GameMaths } from './maths.ts';
import { Xoshiro128StarStar } from './prng.ts';

/**
 * Step 85: before any engine call, every pay at THIS total bet must be a whole coin exactly
 * (hundredths × totalBet divisible by 100: whole-number arithmetic, no float). The engine rounds a
 * line win to the nearest coin (Q39 b); if a pay × bet were not already whole, the rounding would
 * change the win, the engine's RTP would depend on the bet, and (A)'s figure (which knows no bet)
 * would not describe this run. The validator's rule C2 checks the same on the real ladder; this is
 * the simulator refusing to measure a bet that breaks it (a test's made-up maths, `--bet-level`).
 */
function requireWholeCoins(maths: GameMaths, totalBet: number): void {
  for (const [symbol, row] of Object.entries(maths.paytable)) {
    for (const [count, pay] of Object.entries(row)) {
      const h = payInHundredths(pay, `${symbol} × ${count}`);
      if ((h * totalBet) % HUNDREDTHS !== 0) {
        throw new Error(
          `sim: pay ${symbol} × ${count} = ${String(pay)} on a total bet of ${String(totalBet)} is ` +
            `${String((h * totalBet) / HUNDREDTHS)} coins, not a whole coin; the engine would round it.`,
        );
      }
    }
  }
}

/**
 * The engine's `totalWin` in whole HUNDREDTHS of the total bet: totalWin × 100 ÷ totalBet. Refuses a
 * result that is not whole: the engine and this tool would then disagree about what a pay is, and
 * every number after it would be wrong. (Until step 85: totalWin ÷ totalBet, refused unless whole.)
 */
function winInHundredths(totalWin: number, totalBet: number): number {
  const x = (totalWin * HUNDREDTHS) / totalBet;
  if (!Number.isSafeInteger(x)) {
    throw new Error(`sim: a win of ${String(totalWin)} on a bet of ${String(totalBet)} is not a whole hundredth of it.`);
  }
  return x;
}

/**
 * VR-2: THE SCATTER'S ZERO ROW, IN MEMORY ONLY. The engine reads line[0] as what a line is a run of
 * and counts "the same symbol or the wild"; with a count of 3 or more it looks up that symbol's
 * paytable row and THROWS when there is none. On Viking Raid a line led by the scatter on reel 1,
 * with the wild or another scatter on reels 2 and 3, reaches that throw (the scatter has no row:
 * it pays nothing, GDD D10, and the validator's P4 forbids a row for a non-paying symbol). The
 * engine is the lead's (packages/), so it is not changed here; instead the driver hands the engine
 * a COPY of the paytable with one extra row, the scatter's, every entry 0.
 *
 * WHY THIS IS EQUIVALENT to the rule "a line led by the scatter pays nothing": the row is read ONLY
 * for a line whose reel-1 symbol is the scatter (paytable[line[0]]). Every other line never reads
 * it; and a line led by a paying symbol S stops at a scatter anyway, because the scatter is neither
 * S nor the wild. For a scatter-led line it gives Math.round(0 × bet) = 0 coins, exactly what the
 * rule pays. So every line's win, and the spin's totalWin, are what the rule says. The only visible
 * difference is that the engine also returns a "line win" EVENT worth 0 for such a line; the driver
 * counts hits from totalWin > 0, never from events, so a zero-win event is never a hit (and the
 * driver counts how many there were, for the report). The files are never touched. Synth Run has no
 * scatter, so it gets its own paytable object, unchanged, as before VR-2.
 */
const enginePaytables = new WeakMap<GameMaths, GameMaths['paytable']>();
function enginePaytable(maths: GameMaths): GameMaths['paytable'] {
  if (maths.scatter === undefined) return maths.paytable;
  let p = enginePaytables.get(maths);
  if (p === undefined) {
    p = { ...maths.paytable, [maths.scatter]: { '3': 0, '4': 0, '5': 0 } };
    enginePaytables.set(maths, p);
  }
  return p;
}

/** The engine's input for one spin, built exactly as the slot service builds it. */
function engineInput(maths: GameMaths, stops: readonly number[], totalBet: number): SpinInput {
  return {
    strips: maths.strips,
    stops,
    rows: maths.rows,
    paylines: maths.paylines,
    paytable: enginePaytable(maths),
    totalBet,
    wild: maths.wild,
  };
}

/** What the engine made of one spin. */
export interface StopsScore {
  /** The engine's `totalWin`, in coins. */
  readonly totalWin: number;
  /** One entry per payline, line 1 first: that line's win in coins, 0 when it did not win. */
  readonly lineWins: readonly number[];
  /** The engine's events, unchanged. */
  readonly events: readonly LineWinEvent[];
}

/**
 * The REAL engine's scoring of the given stops, at the given total bet (default: the game's default
 * bet level). For the backend's parity test (SR-1): same stops in, the service's answer and this
 * one must be identical.
 */
export function scoreStops(
  maths: GameMaths,
  stops: readonly number[],
  totalBet: number = maths.betLevels[maths.defaultLevel],
): StopsScore {
  const outcome = evaluateSpin(engineInput(maths, stops, totalBet));
  const lineWins = new Array<number>(maths.paylines.length).fill(0);
  for (const e of outcome.events) lineWins[e.line - 1] = e.win;
  return { totalWin: outcome.totalWin, lineWins, events: outcome.events };
}

/**
 * The REAL engine on EVERY stop combination, counted into a histogram of win ÷ total bet (in
 * hundredths since step 85, like (A2)'s): not a sample, the whole space (Π n_r spins, about 172,800,000 for SR-2's strips, so it takes minutes).
 *
 * Added at SR-2 (step 83) for the case a Monte Carlo cannot settle: when one seed FAILS, this says
 * whether the engine's exact distribution is (A2)'s, bin for bin. If it is, the engine's exact RTP
 * IS (A)'s, and any Monte Carlo difference is sampling; if it is not, the first differing bin
 * names what to look at. Run by `--exhaustive` (tools/sim/index.ts). Local and in-process (Q14).
 */
export function engineEveryCombination(
  maths: GameMaths,
  onProgress?: (done: number, of: number) => void,
): { readonly hist: Float64Array; readonly ms: number } {
  const totalBet = maths.betLevels[maths.defaultLevel];
  requireWholeCoins(maths, totalBet);
  const hist = new Float64Array(maths.paylines.length * maxPayInHundredths(maths.paytable) + 1);
  const n = maths.strips.map((s) => s.length);
  const first = n[0];
  const stops = n.map(() => 0);
  const started = performance.now();
  // An odometer over the stops, the last reel turning fastest.
  for (;;) {
    const { totalWin } = evaluateSpin(engineInput(maths, stops, totalBet));
    hist[winInHundredths(totalWin, totalBet)] += 1;
    let r = n.length - 1;
    while (r >= 0 && ++stops[r] === n[r]) stops[r--] = 0;
    if (r < 0) break;
    if (r === 0 && onProgress !== undefined) onProgress(stops[0], first);
  }
  return { hist, ms: performance.now() - started };
}

/** What a Monte Carlo run produced. Every count is exact. */
export interface MonteCarloRun {
  readonly spins: number;
  readonly seed: bigint;
  readonly betLevel: number;
  readonly totalBet: number;
  /** hist[x]: spins whose win was x HUNDREDTHS of the total bet (step 85; whole multiples before). */
  readonly hist: Float64Array;
  /** The stops of the first spin that paid the largest win seen, to replay it by hand. */
  readonly maxStops: readonly number[];
  readonly ms: number;
}

/**
 * Roll `spins` spins from `seed` and score each with the real engine.
 *
 * The roll is the slot service's `rollOffsets` rule: one stop per reel, in reel order, each drawn
 * against THAT reel's own strip length (§8.2). Only the generator differs (tools/sim/prng.ts says
 * why). The same seed gives the same stops whatever the paytable, which is what lets the report
 * re-run one seed against an in-memory changed paytable and compare the two runs spin for spin.
 */
export function runMonteCarlo(
  maths: GameMaths,
  spins: number,
  seed: bigint,
  betLevel: number = maths.defaultLevel,
  onProgress?: (done: number) => void,
): MonteCarloRun {
  if (!Number.isSafeInteger(spins) || spins < 2) throw new Error(`sim: ${String(spins)} spins is not a run.`);
  const totalBet = maths.betLevels[betLevel];
  if (totalBet === undefined) throw new Error(`sim: bet level ${String(betLevel)} is not on the ladder.`);
  requireWholeCoins(maths, totalBet);

  const hist = new Float64Array(maths.paylines.length * maxPayInHundredths(maths.paytable) + 1);

  const rng = Xoshiro128StarStar.fromSeed(seed);
  const strips = maths.strips;
  let max = -1;
  let maxStops: number[] = [];
  const started = performance.now();
  for (let i = 0; i < spins; i++) {
    const stops = strips.map((strip) => rng.nextInt(strip.length));
    const { totalWin } = evaluateSpin(engineInput(maths, stops, totalBet));
    // §8.5 as amended at step 85: a win is a whole number of hundredths of the total bet. If not,
    // the engine and this tool disagree about what a pay is (winInHundredths refuses it).
    const x = winInHundredths(totalWin, totalBet);
    hist[x] += 1;
    if (x > max) {
      max = x;
      maxStops = stops;
    }
    if (onProgress !== undefined && (i + 1) % 1_000_000 === 0) onProgress(i + 1);
  }
  return { spins, seed, betLevel, totalBet, hist, maxStops, ms: performance.now() - started };
}

// --- VR-2: the free-games driver --------------------------------------------

/** A histogram that grows when a win lands beyond its end (a feature's win has no fixed maximum). */
class GrowingHist {
  h = new Float64Array(1024);
  add(x: number, count = 1): void {
    if (x >= this.h.length) {
      const next = new Float64Array(Math.max(this.h.length * 2, x + 1));
      next.set(this.h);
      this.h = next;
    }
    this.h[x] += count;
  }
}

/**
 * The number of reels whose visible window shows the scatter, read from the grid the ENGINE scored
 * (`SpinOutcome.grid`), so the count and the line wins describe the very same screen. Refuses a
 * window with two scatters: the strips must never allow it (GDD D9), and a driver that counted it
 * as one would measure a different game.
 */
function scattersOnGrid(grid: readonly (readonly string[])[], scatter: string): number {
  let k = 0;
  for (let r = 0; r < grid.length; r++) {
    let onReel = 0;
    for (const s of grid[r]) if (s === scatter) onReel++;
    if (onReel > 1) throw new Error(`sim: reel ${String(r + 1)} shows ${String(onReel)} scatters (GDD D9 allows one).`);
    k += onReel;
  }
  return k;
}

/** What a free-games Monte Carlo produced. Every count is exact. */
export interface FreeGamesRun {
  readonly spins: number;
  readonly seed: bigint;
  readonly betLevel: number;
  readonly totalBet: number;
  /** hist[x]: BASE spins whose total win, line win plus the whole feature it triggered, was x hundredths. */
  readonly hist: Float64Array;
  /** baseHist[x]: base spins whose own line win was x hundredths (the feature left out). */
  readonly baseHist: Float64Array;
  /** featureHist[x]: features whose total win (every free game's line wins) was x hundredths. */
  readonly featureHist: Float64Array;
  /** lengths[n]: features that lasted exactly n free games. */
  readonly lengths: Float64Array;
  readonly triggers: number;
  readonly retriggers: number;
  readonly freeSpins: number;
  /** Σ of every free game's line win, in hundredths (exact: far below 2^53). */
  readonly freeLineWin: number;
  /** Free games that won on a line. */
  readonly freeLineHits: number;
  /** Engine events worth 0 coins: lines led by the scatter, scored through the zero row. Never hits. */
  readonly zeroWinEvents: number;
  /** The base spin (and its feature) with the largest total win: its stops, and its feature's length. */
  readonly maxStops: readonly number[];
  readonly maxFeatureLength: number;
  readonly ms: number;
}

/**
 * VR-2 PATH (B): `spins` BASE spins from `seed`, every feature they trigger PLAYED OUT, each spin
 * (base or free) scored by the REAL engine. The rules are the GDD's and nothing else: minScatters
 * or more scatters in a base spin award baseAward free games; each free game is a spin of the same
 * reels at the same bet (no bet taken, no multiplier, D13-D15), scored exactly like a base spin;
 * minScatters or more during free games add freeAward, with NO CAP (Q5); the trigger spin's own line
 * win is paid as a base spin. Stops are drawn in reel order from the one generator, base and free
 * spins from the same stream, so a run is reproducible from its seed alone, and two runs that differ
 * only in a PAY see the same stops (the scatters, not the pays, decide how many spins are played).
 */
export function runFreeGamesMonteCarlo(
  maths: GameMaths,
  spins: number,
  seed: bigint,
  betLevel: number = maths.defaultLevel,
  onProgress?: (done: number) => void,
): FreeGamesRun {
  const rule = maths.freeGames;
  if (rule === undefined) throw new Error('sim: this game has no free games; use runMonteCarlo.');
  if (!Number.isSafeInteger(spins) || spins < 2) throw new Error(`sim: ${String(spins)} spins is not a run.`);
  const totalBet = maths.betLevels[betLevel];
  if (totalBet === undefined) throw new Error(`sim: bet level ${String(betLevel)} is not on the ladder.`);
  requireWholeCoins(maths, totalBet);

  const hist = new GrowingHist();
  const baseHist = new GrowingHist();
  const featureHist = new GrowingHist();
  const lengths = new GrowingHist();
  const rng = Xoshiro128StarStar.fromSeed(seed);
  const strips = maths.strips;
  const scatter = rule.scatter;
  let triggers = 0;
  let retriggers = 0;
  let freeSpins = 0;
  let freeLineWin = 0;
  let freeLineHits = 0;
  let zeroWinEvents = 0;
  let max = -1;
  let maxStops: number[] = [];
  let maxFeatureLength = 0;

  /** One spin through the engine: its line win in hundredths and its scatter count. */
  const spin = (stops: readonly number[]): { x: number; sc: number } => {
    const out = evaluateSpin(engineInput(maths, stops, totalBet));
    for (const e of out.events) if (e.win === 0) zeroWinEvents++;
    return { x: winInHundredths(out.totalWin, totalBet), sc: scattersOnGrid(out.grid, scatter) };
  };

  const started = performance.now();
  for (let i = 0; i < spins; i++) {
    const stops = strips.map((strip) => rng.nextInt(strip.length));
    const base = spin(stops);
    let total = base.x;
    let featureLength = 0;
    if (base.sc >= rule.minScatters) {
      triggers++;
      let remaining = rule.baseAward;
      let featureWin = 0;
      // No cap, ever (the owner's Q5): the loop ends when the games run out, and only then.
      while (remaining > 0) {
        remaining--;
        featureLength++;
        const free = spin(strips.map((strip) => rng.nextInt(strip.length)));
        featureWin += free.x;
        if (free.x > 0) freeLineHits++;
        if (free.sc >= rule.minScatters) {
          remaining += rule.freeAward;
          retriggers++;
        }
      }
      freeSpins += featureLength;
      freeLineWin += featureWin;
      featureHist.add(featureWin);
      lengths.add(featureLength);
      total += featureWin;
    }
    hist.add(total);
    baseHist.add(base.x);
    if (total > max) {
      max = total;
      maxStops = stops;
      maxFeatureLength = featureLength;
    }
    if (onProgress !== undefined && (i + 1) % 1_000_000 === 0) onProgress(i + 1);
  }
  return {
    spins,
    seed,
    betLevel,
    totalBet,
    hist: hist.h,
    baseHist: baseHist.h,
    featureHist: featureHist.h,
    lengths: lengths.h,
    triggers,
    retriggers,
    freeSpins,
    freeLineWin,
    freeLineHits,
    zeroWinEvents,
    maxStops,
    maxFeatureLength,
    ms: performance.now() - started,
  };
}
