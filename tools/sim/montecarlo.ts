// tools/sim/montecarlo.ts — PATH (B): spins rolled by a seeded generator and scored by the REAL
// engine, `evaluateSpin` from packages/math-engine, called with exactly the arguments the slot
// service passes it (games/synth-run/service/src/spin.ts): the one reelset's strips, the stops,
// the grid's rows, the paylines, the paytable, the total bet and the wild.
//
// Today: Synth Run's measured RTP, with its standard error and 99 % interval, the hit frequency,
// the volatility and the win bands. Also `scoreStops`, the engine's scoring of GIVEN stops, callable
// from outside: the backend's parity test compares the slot service's spin with it. Later: Viking
// Raid's Monte Carlo (VR-2), when its features need a simulation the exact calculator cannot do.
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

import type { GameMaths } from './maths.ts';
import { Xoshiro128StarStar } from './prng.ts';

/** The engine's input for one spin, built exactly as the slot service builds it. */
function engineInput(maths: GameMaths, stops: readonly number[], totalBet: number): SpinInput {
  return {
    strips: maths.strips,
    stops,
    rows: maths.rows,
    paylines: maths.paylines,
    paytable: maths.paytable,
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
 * The REAL engine on EVERY stop combination, counted into a histogram of win ÷ total bet: not a
 * sample, the whole space (Π n_r spins, about 172,800,000 for SR-2's strips, so it takes minutes).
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
  let maxPay = 0;
  for (const row of Object.values(maths.paytable)) for (const v of Object.values(row)) maxPay = Math.max(maxPay, v);
  const hist = new Float64Array(maths.paylines.length * maxPay + 1);
  const n = maths.strips.map((s) => s.length);
  const first = n[0];
  const stops = n.map(() => 0);
  const started = performance.now();
  // An odometer over the stops, the last reel turning fastest.
  for (;;) {
    const { totalWin } = evaluateSpin(engineInput(maths, stops, totalBet));
    const x = totalWin / totalBet;
    if (!Number.isInteger(x)) throw new Error(`sim: a win of ${String(totalWin)} on a bet of ${String(totalBet)}.`);
    hist[x] += 1;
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
  /** hist[x]: spins whose win was x × the total bet. */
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

  let maxPay = 0;
  for (const row of Object.values(maths.paytable)) for (const v of Object.values(row)) maxPay = Math.max(maxPay, v);
  const hist = new Float64Array(maths.paylines.length * maxPay + 1);

  const rng = Xoshiro128StarStar.fromSeed(seed);
  const strips = maths.strips;
  let max = -1;
  let maxStops: number[] = [];
  const started = performance.now();
  for (let i = 0; i < spins; i++) {
    const stops = strips.map((strip) => rng.nextInt(strip.length));
    const { totalWin } = evaluateSpin(engineInput(maths, stops, totalBet));
    const x = totalWin / totalBet;
    // §8.5: a win is a whole multiple of the total bet. If not, the engine and this tool disagree
    // about what a pay is, and every number below would be wrong.
    if (!Number.isInteger(x)) throw new Error(`sim: a win of ${String(totalWin)} on a bet of ${String(totalBet)}.`);
    hist[x] += 1;
    if (x > max) {
      max = x;
      maxStops = stops;
    }
    if (onProgress !== undefined && (i + 1) % 1_000_000 === 0) onProgress(i + 1);
  }
  return { spins, seed, betLevel, totalBet, hist, maxStops, ms: performance.now() - started };
}
