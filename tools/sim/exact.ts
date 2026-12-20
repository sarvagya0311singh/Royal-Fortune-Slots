// tools/sim/exact.ts — PATH (A): a game's EXACT RTP, hit frequency, volatility and win distribution,
// computed from the maths files alone, with this file's own scoring code.
//
// Today: Synth Run's exact figures, which path (B)'s Monte Carlo through the real engine must agree
// with; and since VR-2 (step 88) Viking Raid's: its base-game line wins as for Synth Run (a scatter
// leads no paying line and ends every run), plus section (A3) below, the scatter's exact count, the
// free games' expected length and win, the RTP with free games included, the exact law of a
// feature's length and the whole game's exact volatility. Later: any game whose free games follow
// the same simple rule (the same reels, no multiplier); anything richer needs more than this.
//
// IT DOES NOT IMPORT packages/math-engine. That is the point of it: if (A) used the engine's
// evaluator, (A) agreeing with (B) would be the engine agreeing with itself. Everything below is a
// second, independent reading of ARCHITECTURE §8.2–§8.5:
//
//   §8.2  a spin is one INDEPENDENT, UNIFORM stop per reel; a reel shows `rows` consecutive symbols
//         of its own strip, wrapping at its own length n.
//   §8.3  S = the line's symbol on reel 1 (never the wild: reel 1 has none); run = the LEADING
//         count of cells that are S or the wild; pay = run ≥ 3 ? paytable[S][run] : 0.
//   §8.4  a payline is one row index per reel.
//   §8.5  a pay is a multiplier of the WHOLE total bet, so RTP = E[X] with X = a spin's win ÷ its
//         total bet. Until step 85 every pay, and so X, was a whole number. Since step 85 (the
//         owner's Q36 b, Q39 b) a pay may be a decimal (0.1×), so this file counts X in HUNDREDTHS
//         of the total bet (tools/sim/maths.ts `HUNDREDTHS`): every pay becomes a whole number of
//         hundredths, and a pay finer than 0.01× is refused. Everything below stays whole numbers.
//
// TWO EXACT METHODS, which must agree to the last digit:
//
//   (A1) THE LINE FORMULA. A line reads ONE cell per reel, and the cell on reel r is
//        strip_r[(stop_r + row) mod n_r]. With stop_r uniform, that cell is uniform over the strip's
//        positions whatever the row, so the line's symbol on reel r is distributed as the strip's
//        symbol counts, independently across reels. So every line has the SAME expected pay:
//
//          combos(S, k) = c_1(S) × Π_{r=2..k} m_r(S) × (k < R ? n_{k+1} − m_{k+1}(S) : 1)
//                         × Π_{r>k+1} n_r
//          where c_r(S) = copies of S on reel r, m_r(S) = c_r(S) + c_r(wild)
//
//          RTP = lines × Σ_S Σ_{k≥3} paytable[S][k] × combos(S, k)  ÷  Π_r n_r
//
//        Exact, in whole numbers (BigInt): each pay enters as its hundredths h = 100 × pay, and the
//        denominator carries the matching factor 100 (RTP = lines × Σ h × combos ÷ (Π_r n_r × 100)).
//        It cannot give the hit frequency: P(win > 0) needs the
//        JOINT distribution of the lines, which share cells.
//
//   (A2) FULL ENUMERATION. Every one of the Π n_r stop combinations (24,300,000 for Synth Run),
//        scored, counted into a histogram of X (in hundredths). That gives the exact hit frequency, the exact
//        standard deviation (the volatility) and the exact win bands, and its mean must equal (A1).
//        It is fast because a line that has stopped matching cannot pay more: once every line on a
//        partial combination has stopped, all the combinations of the remaining reels are counted
//        at once instead of one by one.

import { HUNDREDTHS, payInHundredths } from './maths.ts';
import type { FreeGamesRule, GameMaths } from './maths.ts';

/** §8.3: a run pays from three of a kind. */
export const MIN_RUN = 3;

/** The maths as small integers, so the enumeration compares numbers rather than strings. */
interface Compiled {
  readonly reels: number;
  readonly rows: number;
  readonly lines: number;
  readonly ids: readonly string[];
  readonly wild: number;
  /** Strip lengths, per reel. */
  readonly n: readonly number[];
  /** strips[r][i]: the symbol index at position i of reel r. */
  readonly strips: readonly Int32Array[];
  /** vis[r][stop × rows + row]: the symbol reel r shows at `row` when stopped at `stop` (§8.2). */
  readonly vis: readonly Int32Array[];
  /** rowOf[line × reels + reel]: the row that line reads on that reel (§8.4). */
  readonly rowOf: Int32Array;
  /** pay[symbol × (reels + 1) + run]: the pay in HUNDREDTHS of the total bet; 0 below MIN_RUN. */
  readonly pay: Int32Array;
  /** The largest single-line pay, in hundredths, for sizing the histogram. */
  readonly maxLinePay: number;
  /** VR-2: the scatter's index, or −1 when the game has none (Synth Run). */
  readonly scatter: number;
  /** VR-2: visSc[r][stop] = 1 when reel r stopped at `stop` shows the scatter in its window, else 0. */
  readonly visSc: readonly Int32Array[];
}

function compile(m: GameMaths): Compiled {
  const reels = m.strips.length;
  const rows = m.rows;
  const lines = m.paylines.length;
  if (reels === 0) throw new Error('sim: the maths has no reels.');
  if (!Number.isInteger(rows) || rows <= 0) throw new Error(`sim: ${String(rows)} rows is not a grid.`);

  const ids: string[] = [];
  const index = new Map<string, number>();
  const idOf = (s: string): number => {
    let i = index.get(s);
    if (i === undefined) {
      i = ids.length;
      ids.push(s);
      index.set(s, i);
    }
    return i;
  };
  const wild = idOf(m.wild);

  const n: number[] = [];
  const strips: Int32Array[] = [];
  const vis: Int32Array[] = [];
  for (let r = 0; r < reels; r++) {
    const strip = m.strips[r];
    if (strip.length === 0) throw new Error(`sim: reel ${String(r + 1)}'s strip is empty.`);
    const s = Int32Array.from(strip, idOf);
    n.push(s.length);
    strips.push(s);
    const v = new Int32Array(s.length * rows);
    for (let stop = 0; stop < s.length; stop++) {
      for (let row = 0; row < rows; row++) v[stop * rows + row] = s[(stop + row) % s.length];
    }
    vis.push(v);
  }

  // §8.3's precondition: the symbol on reel 1 alone decides a line, so reel 1 carries no wild.
  if (strips[0].includes(wild)) {
    throw new Error(
      `sim: '${m.wild}' is on reel 1. §8.3 scores a line from reel 1's symbol alone, which is only\n` +
        '  one reading when reel 1 has no wild; this calculator, like the engine, refuses to guess.',
    );
  }

  const rowOf = new Int32Array(lines * reels);
  m.paylines.forEach((line, l) => {
    if (line.length !== reels) {
      throw new Error(`sim: payline ${String(l + 1)} has ${String(line.length)} entries, not ${String(reels)}.`);
    }
    line.forEach((row, r) => {
      if (!Number.isInteger(row) || row < 0 || row >= rows) {
        throw new Error(`sim: payline ${String(l + 1)} reads row ${String(row)} on reel ${String(r + 1)}.`);
      }
      rowOf[l * reels + r] = row;
    });
  });

  // VR-2: the scatter. It is never the wild and has no paytable row, so a line it leads pays 0 (its
  // pay row stays all zeros below) and a run of a paying symbol ends at it (it is neither that
  // symbol nor the wild). Its window rule: never two in one reel's window, wrap-around included
  // (GDD D9), which makes "the number of reels showing a scatter" the scatter count.
  const scatter = m.scatter === undefined ? -1 : idOf(m.scatter);
  if (scatter === wild) throw new Error('sim: the scatter cannot be the wild (GDD D11).');
  const visSc: Int32Array[] = [];
  for (let r = 0; r < reels; r++) {
    const v = new Int32Array(n[r]);
    if (scatter >= 0) {
      for (let stop = 0; stop < n[r]; stop++) {
        let k = 0;
        for (let row = 0; row < rows; row++) if (vis[r][stop * rows + row] === scatter) k++;
        if (k > 1) {
          throw new Error(
            `sim: reel ${String(r + 1)} stopped at ${String(stop)} shows ${String(k)} scatters; GDD D9 allows at ` +
              'most one per reel, so two copies on a strip must be at least `rows` positions apart, wrap-around included.',
          );
        }
        v[stop] = k;
      }
    }
    visSc.push(v);
  }

  for (const s of Object.keys(m.paytable)) idOf(s);
  const pay = new Int32Array(ids.length * (reels + 1));
  let maxLinePay = 0;
  for (const leader of new Set(strips[0])) {
    if (leader === scatter) continue; // VR-2: a scatter-led line pays nothing; its row stays 0.
    const row = m.paytable[ids[leader]];
    for (let k = MIN_RUN; k <= reels; k++) {
      const value = row?.[String(k)];
      if (value === undefined) {
        throw new Error(`sim: '${ids[leader]}' is on reel 1 but the paytable has no entry for ${String(k)}.`);
      }
      // §8.5 as amended at step 85: a pay may be a decimal, counted here in whole hundredths of the
      // total bet; a pay finer than 0.01× is refused, naming it (the histogram depends on it).
      // Until step 85 this refused any pay that was not a whole number.
      const h = payInHundredths(value, `${ids[leader]} × ${String(k)}`);
      if (h > 0x7fffffff) throw new Error(`sim: pay ${ids[leader]} × ${String(k)} = ${String(value)} is too large to count.`);
      pay[leader * (reels + 1) + k] = h;
      if (h > maxLinePay) maxLinePay = h;
    }
  }

  return { reels, rows, lines, ids, wild, n, strips, vis, rowOf, pay, maxLinePay, scatter, visSc };
}

// --- (A1) the line formula --------------------------------------------------

/** One (symbol, run) term of the line formula. */
export interface LineTerm {
  readonly symbol: string;
  readonly run: number;
  /** The pay as written, × the total bet (5, 0.1). For printing; never for arithmetic. */
  readonly pay: number;
  /** The same pay in whole HUNDREDTHS of the total bet (500, 10): what the arithmetic uses. */
  readonly payHundredths: number;
  /** combos(S, k): stop combinations in which ONE given line is a run of exactly k of S. */
  readonly combos: bigint;
}

export interface LineFormula {
  readonly lines: number;
  /** Π n_r: every stop combination. */
  readonly combinations: bigint;
  /**
   * Π n_r × 100: the combinations times the hundredths in one total bet, so that
   * RTP = rtpNumerator / denominator exactly. (Until step 85 it was Π n_r alone, every pay being
   * whole; the factor 100 is the unit, not a change in what is counted.)
   */
  readonly denominator: bigint;
  /** Σ payHundredths × combos over the terms: one line's total pay over all combinations, in hundredths. */
  readonly perLine: bigint;
  /** lines × perLine. RTP = rtpNumerator / denominator, exactly. */
  readonly rtpNumerator: bigint;
  readonly terms: readonly LineTerm[];
}

/** (A1): the exact RTP from the line formula. See the header for the derivation. */
export function lineFormula(m: GameMaths): LineFormula {
  const c = compile(m);
  const R = c.reels;
  const count = (r: number, sym: number): bigint => {
    let k = 0n;
    for (const s of c.strips[r]) if (s === sym) k++;
    return k;
  };
  const combinations = c.n.reduce((p, x) => p * BigInt(x), 1n);
  const terms: LineTerm[] = [];
  let perLine = 0n;
  for (const S of [...new Set(c.strips[0])].sort((a, b) => a - b)) {
    if (S === c.scatter) continue; // VR-2: a scatter-led line pays nothing, so it has no term.
    for (let k = MIN_RUN; k <= R; k++) {
      let combos = count(0, S);
      for (let r = 1; r < k; r++) combos *= count(r, S) + count(r, c.wild);
      if (k < R) combos *= BigInt(c.n[k]) - (count(k, S) + count(k, c.wild));
      for (let r = k + 1; r < R; r++) combos *= BigInt(c.n[r]);
      const payHundredths = c.pay[S * (R + 1) + k];
      terms.push({ symbol: c.ids[S], run: k, pay: payHundredths / HUNDREDTHS, payHundredths, combos });
      perLine += BigInt(payHundredths) * combos;
    }
  }
  return {
    lines: c.lines,
    combinations,
    denominator: combinations * BigInt(HUNDREDTHS),
    perLine,
    rtpNumerator: BigInt(c.lines) * perLine,
    terms,
  };
}

// --- (A2) the enumeration ---------------------------------------------------

export interface Distribution {
  /** Π n_r: every stop combination (the histogram's counts sum to it). */
  readonly denominator: bigint;
  /**
   * hist[x]: stop combinations whose total win is x HUNDREDTHS of the total bet (so hist[100] is
   * "the stake back exactly"). Exact whole numbers. Until step 85 x was in whole multiples.
   */
  readonly hist: Float64Array;
  /**
   * The FIRST stop combination (in the enumeration's order: reel 1's stop, then reel 2's, …) that
   * pays the largest win, so the largest win can be replayed by hand or forced through the service
   * (§8.7). Added at SR-2 (step 83), when the longer strips made the Monte Carlo too unlikely to
   * meet the largest win by chance.
   */
  readonly maxStops: readonly number[];
  readonly ms: number;
  /**
   * VR-2, only for a game with free games: histTrig[x] counts the stop combinations whose line win
   * is x hundredths AND which show `minScatters` or more scatters (a trigger). Its total is the
   * number of triggering combinations; with `hist` it gives the JOINT distribution of (line win,
   * trigger) that the exact volatility of the whole game needs (`fullGame`). Absent for Synth Run.
   */
  readonly histTrig?: Float64Array;
}

/** (A2): every stop combination, scored and counted. See the header. */
export function enumerate(m: GameMaths): Distribution {
  const started = performance.now();
  const c = compile(m);
  const { reels: R, rows, lines: L, wild, pay, rowOf, scatter, visSc } = c;
  const hist = new Float64Array(L * c.maxLinePay + 1);
  // VR-2: with free games, the triggering combinations are counted too (histTrig). `trig` is the
  // scatter count that triggers; −1 means no tracking (Synth Run), and then every line below runs
  // exactly as before VR-2 (no scatter is ever seen, visSc is all zeros, histTrig stays undefined).
  const trig = m.freeGames !== undefined && scatter >= 0 ? m.freeGames.minScatters : -1;
  const histTrig = trig >= 0 ? new Float64Array(hist.length) : undefined;
  const lineSym = new Int32Array(L);
  const alive = Array.from({ length: R }, () => new Int32Array(L));
  const aliveLen = new Int32Array(R);
  // tail[d]: combinations of reels d..R−1, counted at once when every line has already stopped.
  const tail = new Float64Array(R + 1);
  tail[R] = 1;
  for (let r = R - 1; r >= 0; r--) tail[r] = tail[r + 1] * c.n[r];
  // VR-2: tailAtLeast[d][j]: of those combinations of reels d..R−1, how many show j or more
  // scatters (j ≤ 0: all of them). When every line has stopped at reel d − 1 with `sc` scatters
  // already seen, the remaining reels still decide the trigger: tailAtLeast[d][trig − sc] of them do.
  const tailAtLeast: Float64Array[] = [];
  if (trig >= 0) {
    const exactly: Float64Array[] = Array.from({ length: R + 1 }, () => new Float64Array(R + 2));
    exactly[R][0] = 1;
    for (let d = R - 1; d >= 0; d--) {
      let v = 0;
      for (let stop = 0; stop < c.n[d]; stop++) v += visSc[d][stop];
      for (let k = 0; k <= R - d; k++) {
        exactly[d][k] = exactly[d + 1][k] * (c.n[d] - v) + (k > 0 ? exactly[d + 1][k - 1] * v : 0);
      }
    }
    for (let d = 0; d <= R; d++) {
      const t = new Float64Array(R + 2);
      for (let j = R; j >= 0; j--) t[j] = exactly[d][j] + (j < R ? t[j + 1] : 0);
      tailAtLeast.push(t);
    }
  }
  const atLeast = (d: number, j: number): number => tailAtLeast[d][j <= 0 ? 0 : j > R ? R + 1 : j];

  // The stops being placed, and the first combination met with the largest win. When every line
  // has stopped, the remaining reels' stops do not matter; they are recorded as 0.
  const stops = new Int32Array(R);
  let best = 0;
  let bestStops: number[] = Array.from({ length: R }, () => 0);
  const note = (total: number, placed: number): void => {
    if (total > best) {
      best = total;
      bestStops = Array.from(stops, (s, r) => (r <= placed ? s : 0));
    }
  };

  // Place reel d. alive[d − 1] lists the lines still matching on reels 0..d−1; each one that does
  // not match on reel d stops with a run of d and pays pay[S][d]. `sc` (VR-2) is the number of
  // scatters seen on reels 0..d−1; it stays 0 for a game with no scatter.
  const place = (d: number, settled: number, sc: number): void => {
    const prev = alive[d - 1];
    const prevLen = aliveLen[d - 1];
    const cur = alive[d];
    const v = c.vis[d];
    const vs = visSc[d];
    for (let stop = 0; stop < c.n[d]; stop++) {
      stops[d] = stop;
      const base = stop * rows;
      const sc2 = sc + vs[stop];
      let len = 0;
      let total = settled;
      for (let i = 0; i < prevLen; i++) {
        const l = prev[i];
        const sym = v[base + rowOf[l * R + d]];
        if (sym === lineSym[l] || sym === wild) cur[len++] = l;
        else total += pay[lineSym[l] * (R + 1) + d];
      }
      if (d === R - 1) {
        for (let i = 0; i < len; i++) total += pay[lineSym[cur[i]] * (R + 1) + R];
        hist[total] += 1;
        if (histTrig !== undefined && sc2 >= trig) histTrig[total] += 1;
        note(total, d);
      } else if (len === 0) {
        hist[total] += tail[d + 1];
        if (histTrig !== undefined) histTrig[total] += atLeast(d + 1, trig - sc2);
        note(total, d);
      } else {
        aliveLen[d] = len;
        place(d + 1, total, sc2);
      }
    }
  };

  const v0 = c.vis[0];
  for (let stop = 0; stop < c.n[0]; stop++) {
    stops[0] = stop;
    // VR-2: a line led by the scatter pays nothing whatever follows it, so it is never alive (with
    // no scatter, as for Synth Run, every line is alive, exactly as before).
    let len0 = 0;
    for (let l = 0; l < L; l++) {
      lineSym[l] = v0[stop * rows + rowOf[l * R]];
      if (lineSym[l] !== scatter) alive[0][len0++] = l;
    }
    aliveLen[0] = len0;
    const sc0 = visSc[0][stop];
    if (R === 1) hist[0] += 1; // a one-reel run is 1 long and never pays
    else if (len0 === 0) {
      hist[0] += tail[1];
      if (histTrig !== undefined) histTrig[0] += atLeast(1, trig - sc0);
    } else place(1, 0, sc0);
  }

  const denominator = c.n.reduce((p, x) => p * BigInt(x), 1n);
  return {
    denominator,
    hist,
    maxStops: bestStops,
    ms: performance.now() - started,
    ...(histTrig === undefined ? {} : { histTrig }),
  };
}

// --- (A3) the scatter and the free games (VR-2, step 88) ---------------------
//
// THE MODEL (Viking Raid's GDD D8-D16, and nothing beyond it). A free game is a spin of the SAME
// reels at the trigger's bet, with no multiplier and no bet taken, so its line win L has exactly
// the base spin's distribution. A spin "triggers" when `minScatters` or more reels show the scatter
// (at most one per reel, GDD D9); call that chance p. A base trigger awards b = baseAward games; a
// trigger during free games adds f = freeAward more, with no cap (the owner's Q5).
//
//   p, exactly:   reel r shows the scatter on `rows × copies_r` of its n_r stops (copies at least
//                 `rows` apart, so no window holds two and no stop is counted twice); the reels are
//                 independent (§8.2), so the number of reels showing one is a sum of independent
//                 yes/no counts, and P(≥ minScatters) is counted exactly over all Π n_r combinations.
//   E[N]:         each free game played adds f more with chance p, so E[N] = b + f p E[N] (Wald's
//                 identity: whether game i is played depends only on games 1..i−1), so
//                 E[N] = b / (1 − f p), FINITE ONLY IF f p < 1. Otherwise free games never end on
//                 average, and the formula refuses to give a number.
//   feature win:  E[Σ L_i] = E[N] × E[L] (Wald again: true even though a spin's scatters and its
//                 line win are not independent, because N is a stopping time).
//   RTP:          E[L] + p × E[N] × E[L]. The trigger spin's own line win is its base win, inside
//                 E[L]; the feature is independent of the spin that triggered it.
//
// THE FEATURE'S LENGTH, exactly. Each free game "has" f children with chance p and none otherwise:
// a branching process whose b roots are the first b games. Its total size N has the law (Dwass,
// 1969, the hitting-time theorem):  P(N = n) = (b / n) × P(f × Binomial(n, p) = n − b), so N is
// b + f k for k = 0, 1, 2, … retriggers, with  P(N = b + f k) = b / (b + f k) × C(b + f k, k) ×
// p^k × (1 − p)^(b + (f − 1) k).  This gives the median, the percentiles and the rare worst case
// without a simulation; the Monte Carlo's observed lengths must agree with it.
//
// THE WHOLE GAME'S VOLATILITY, exactly. One free game and everything it spawns is a "tree" with
// total win T = L + R × (T_1 + … + T_f), R the trigger indicator. Taking expectations, with
// μ = E[L], m2 = E[L²], c = E[L R]:
//   E[T] = μ / (1 − f p),   E[T²] (1 − f p) = m2 + 2 f c E[T] + f (f − 1) p E[T]²
//   the feature F is b independent trees: E[F] = b E[T], E[F²] = b E[T²] + b (b − 1) E[T]²
//   a base spin with its feature, W = L + R F:  E[W] = μ + p E[F],  E[W²] = m2 + 2 c E[F] + p E[F²]
// m2 and c need the JOINT distribution of (line win, trigger) on one spin: (A2)'s `histTrig`.

/** An exact fraction, num / den with den > 0, in lowest terms. */
export interface Fraction {
  readonly num: bigint;
  readonly den: bigint;
}

function gcdBig(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

/** num / den in lowest terms, the sign on the numerator. */
export function frac(num: bigint, den: bigint = 1n): Fraction {
  if (den === 0n) throw new Error('sim: a fraction with denominator 0.');
  const s = den < 0n ? -1n : 1n;
  const g = gcdBig(num, den) || 1n;
  return { num: (s * num) / g, den: (s * den) / g };
}
const fAdd = (a: Fraction, b: Fraction): Fraction => frac(a.num * b.den + b.num * a.den, a.den * b.den);
const fSub = (a: Fraction, b: Fraction): Fraction => frac(a.num * b.den - b.num * a.den, a.den * b.den);
const fMul = (a: Fraction, b: Fraction): Fraction => frac(a.num * b.num, a.den * b.den);
const fDiv = (a: Fraction, b: Fraction): Fraction => frac(a.num * b.den, a.den * b.num);
/** A fraction as a float, for printing: the whole part plus 18 decimals, so a huge num and den never overflow. */
export const fNum = (a: Fraction): number =>
  Number(a.num / a.den) + Number(((a.num % a.den) * 10n ** 18n) / a.den) / 1e18;

/** The scatter counted exactly, from the strips alone. */
export interface ScatterFormula {
  readonly scatter: string;
  /** Π n_r: every stop combination. */
  readonly combinations: bigint;
  /** Per reel: copies on the strip, its length, and the stops whose window shows a copy (rows × copies). */
  readonly perReel: readonly { readonly copies: number; readonly length: number; readonly visibleStops: number }[];
  /** exactly[k]: the stop combinations on which exactly k reels show the scatter, k = 0..reels. */
  readonly exactly: readonly bigint[];
}

/**
 * The scatter's exact count distribution. A second reading of the strips, independent of `compile`:
 * it checks the spacing by distance between copies (compile checks it window by window).
 */
export function scatterFormula(m: GameMaths): ScatterFormula {
  if (m.scatter === undefined) throw new Error('sim: this game has no scatter.');
  const scatter = m.scatter;
  const perReel = m.strips.map((strip, r) => {
    const at = strip.flatMap((s, i) => (s === scatter ? [i] : []));
    const n = strip.length;
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length; j++) {
        const d = Math.min(at[j] - at[i], n - (at[j] - at[i]));
        if (d < m.rows) {
          throw new Error(
            `sim: reel ${String(r + 1)} has scatters at positions ${String(at[i])} and ${String(at[j])}, ` +
              `${String(d)} apart (wrap-around included); a ${String(m.rows)}-row window could show both (GDD D9).`,
          );
        }
      }
    }
    if (m.rows * at.length > n) throw new Error(`sim: reel ${String(r + 1)} holds too many scatters to keep them apart.`);
    return { copies: at.length, length: n, visibleStops: m.rows * at.length };
  });
  // The count of reels showing a scatter, by multiplying out Π_r ((n_r − v_r) + v_r x) in BigInt.
  let poly: bigint[] = [1n];
  for (const { length, visibleStops } of perReel) {
    const next = new Array<bigint>(poly.length + 1).fill(0n);
    poly.forEach((c, k) => {
      next[k] += c * BigInt(length - visibleStops);
      next[k + 1] += c * BigInt(visibleStops);
    });
    poly = next;
  }
  const combinations = perReel.reduce((p, r) => p * BigInt(r.length), 1n);
  return { scatter, combinations, perReel, exactly: poly };
}

/** (A3): the free games' exact figures, all in × the total bet (fractions). */
export interface FreeGamesFormula {
  readonly rule: FreeGamesRule;
  /** E[L]: one spin's line win (base and free alike), the line formula's RTP. */
  readonly line: Fraction;
  /** p: one spin's chance of minScatters or more (a trigger in the base game, a retrigger in free games). */
  readonly trigger: Fraction;
  /** The combinations that trigger, of `combinations`. */
  readonly triggering: bigint;
  readonly combinations: bigint;
  /** f × p: the expected number of games one free game adds. Below 1, or E[N] is infinite. */
  readonly growth: Fraction;
  /** E[N] = b / (1 − f p): the expected number of free games per trigger. */
  readonly expectedGames: Fraction;
  /** E[N] × E[L]: the feature's expected win. */
  readonly featureWin: Fraction;
  /** p × E[N] × E[L]: the feature's part of the RTP. */
  readonly featureRtp: Fraction;
  /** E[L] + p E[N] E[L]: the RTP, free games included. */
  readonly rtp: Fraction;
}

/** (A3). See the section header. Refuses (throws) when f p ≥ 1, since E[N] is then infinite. */
export function freeGamesFormula(m: GameMaths, line: LineFormula = lineFormula(m), sc: ScatterFormula = scatterFormula(m)): FreeGamesFormula {
  const rule = m.freeGames;
  if (rule === undefined) throw new Error('sim: this game has no free games.');
  if (line.combinations !== sc.combinations) throw new Error('sim: the line formula and the scatter formula count different machines.');
  const triggering = sc.exactly.slice(rule.minScatters).reduce((s, c) => s + c, 0n);
  const L = frac(line.rtpNumerator, line.denominator);
  const p = frac(triggering, sc.combinations);
  const growth = fMul(frac(BigInt(rule.freeAward)), p);
  if (growth.num >= growth.den) {
    throw new Error(
      `sim: f × p = ${String(rule.freeAward)} × ${fractionOf(p)} ≥ 1: each free game adds one or more free games ` +
        'on average, so the expected number per trigger is INFINITE. The scatter must be rarer (or the award smaller).',
    );
  }
  const expectedGames = fDiv(frac(BigInt(rule.baseAward)), fSub(frac(1n), growth));
  const featureWin = fMul(expectedGames, L);
  const featureRtp = fMul(p, featureWin);
  return {
    rule,
    line: L,
    trigger: p,
    triggering,
    combinations: sc.combinations,
    growth,
    expectedGames,
    featureWin,
    featureRtp,
    rtp: fAdd(L, featureRtp),
  };
}

const fractionOf = (a: Fraction): string => `${a.num.toString()} / ${a.den.toString()}`;

/** The exact law of the number of free games in one feature (see the section header). */
export interface FeatureLengths {
  /** lengths[k] = b + f k, the feature length after k retriggers. */
  readonly lengths: readonly number[];
  /** probs[k] = P(N = lengths[k]); listed until the remaining tail is below 1e-18. */
  readonly probs: readonly number[];
  /** Σ lengths × probs: must agree with b / (1 − f p). */
  readonly mean: number;
  /** Σ probs: must be 1 to within the dropped tail. */
  readonly total: number;
  /** The smallest length ℓ with P(N ≤ ℓ) ≥ q. */
  quantile(q: number): number;
  /** P(N ≥ ℓ). */
  atLeast(l: number): number;
}

/** P(N = b + f k) for k = 0, 1, …, from Dwass's formula, in logarithms (factorials overflow). */
export function featureLengths(rule: FreeGamesRule, p: number): FeatureLengths {
  const b = rule.baseAward;
  const f = rule.freeAward;
  const lengths: number[] = [];
  const probs: number[] = [];
  if (f === 0 || p === 0) {
    lengths.push(b);
    probs.push(1);
  } else {
    if (f * p >= 1) throw new Error('sim: f × p ≥ 1, so the feature length has no finite mean.');
    const lnFact = [0];
    const lf = (n: number): number => {
      while (lnFact.length <= n) lnFact.push(lnFact[lnFact.length - 1] + Math.log(lnFact.length));
      return lnFact[n];
    };
    const lp = Math.log(p);
    const lq = Math.log1p(-p);
    let remaining = 1;
    for (let k = 0; k < 100_000; k++) {
      const n = b + f * k;
      const ln = Math.log(b) - Math.log(n) + lf(n) - lf(k) - lf(n - k) + k * lp + (n - k) * lq;
      const pr = Math.exp(ln);
      lengths.push(n);
      probs.push(pr);
      remaining -= pr;
      if (k > 0 && pr < 1e-18 && remaining < 1e-15) break;
    }
  }
  const mean = lengths.reduce((s, l, i) => s + l * probs[i], 0);
  const total = probs.reduce((s, x) => s + x, 0);
  return {
    lengths,
    probs,
    mean,
    total,
    quantile(q: number): number {
      let cum = 0;
      for (let i = 0; i < probs.length; i++) {
        cum += probs[i];
        if (cum >= q - 1e-15) return lengths[i];
      }
      return lengths[lengths.length - 1];
    },
    atLeast(l: number): number {
      let below = 0;
      for (let i = 0; i < probs.length; i++) if (lengths[i] < l) below += probs[i];
      return Math.max(0, 1 - below);
    },
  };
}

/** The whole game, a base spin together with any feature it triggers, exactly (see the header). */
export interface FullGame {
  /** E[W]: the RTP, free games included. Must equal `freeGamesFormula(…).rtp` exactly. */
  readonly rtp: Fraction;
  /** The base spins' line wins alone, E[L], and the free games' part, p E[F]. */
  readonly baseRtp: Fraction;
  readonly featureRtp: Fraction;
  /** Var(W), in (× the total bet)². */
  readonly variance: Fraction;
  /** √Var(W): the volatility of the whole game. */
  readonly sd: number;
  /** The base spin alone: its line-win standard deviation (no feature). */
  readonly baseSd: number;
  /** P(L > 0): a base spin wins on a line. */
  readonly lineHit: Fraction;
  /** P(W > 0): a base spin pays anything, its feature included (z^b from a fixed point; a float). */
  readonly hitWithFeature: number;
  /** p, from the enumeration: must equal the scatter formula's. */
  readonly trigger: Fraction;
  /** E[L R]: the line win of a triggering spin, averaged over all spins (× the total bet). */
  readonly lineWinWhenTriggered: Fraction;
}

/** The whole game's exact moments from (A2)'s joint distribution. */
export function fullGame(d: Distribution, rule: FreeGamesRule): FullGame {
  const hT = d.histTrig;
  if (hT === undefined) throw new Error('sim: the enumeration did not count triggers (no free games?).');
  let n = 0n;
  let s1 = 0n;
  let s2 = 0n;
  let nT = 0n;
  let cT = 0n;
  let hits = 0n;
  for (let x = 0; x < d.hist.length; x++) {
    const k = d.hist[x];
    const t = hT[x];
    if (!Number.isSafeInteger(k) || !Number.isSafeInteger(t)) throw new Error('sim: a histogram count is not exact.');
    const kb = BigInt(k);
    const xb = BigInt(x);
    n += kb;
    s1 += xb * kb;
    s2 += xb * xb * kb;
    nT += BigInt(t);
    cT += xb * BigInt(t);
    if (x > 0) hits += kb;
  }
  const U = BigInt(HUNDREDTHS);
  const mu = frac(s1, n * U);
  const m2 = frac(s2, n * U * U);
  const c = frac(cT, n * U);
  const p = frac(nT, n);
  const f = frac(BigInt(rule.freeAward));
  const b = frac(BigInt(rule.baseAward));
  const one = frac(1n);
  const q = fSub(one, fMul(f, p));
  if (q.num <= 0n) throw new Error('sim: f × p ≥ 1, so the free games have no finite mean.');
  const muT = fDiv(mu, q);
  const eT2 = fDiv(
    fAdd(fAdd(m2, fMul(frac(2n * BigInt(rule.freeAward)), fMul(c, muT))), fMul(frac(BigInt(rule.freeAward) * BigInt(rule.freeAward - 1)), fMul(p, fMul(muT, muT)))),
    q,
  );
  const eF = fMul(b, muT);
  const eF2 = fAdd(fMul(b, eT2), fMul(frac(BigInt(rule.baseAward) * BigInt(rule.baseAward - 1)), fMul(muT, muT)));
  const eW = fAdd(mu, fMul(p, eF));
  const eW2 = fAdd(fAdd(m2, fMul(frac(2n), fMul(c, eF))), fMul(p, eF2));
  const variance = fSub(eW2, fMul(eW, eW));
  // P(F = 0) = z^b, z = P(one tree wins nothing) = the least root in [0, 1] of z = a + e z^f, where
  // a = P(L = 0, no trigger) and e = P(L = 0, trigger). Iterating from 0 climbs to it monotonically.
  const a = (d.hist[0] - hT[0]) / Number(n);
  const e = hT[0] / Number(n);
  let z = 0;
  for (let i = 0; i < 10_000; i++) {
    const next = a + e * z ** rule.freeAward;
    if (Math.abs(next - z) < 1e-17) {
      z = next;
      break;
    }
    z = next;
  }
  const lineHit = frac(hits, n);
  const baseVar = fSub(m2, fMul(mu, mu));
  return {
    rtp: eW,
    baseRtp: mu,
    featureRtp: fMul(p, eF),
    variance,
    sd: Math.sqrt(fNum(variance)),
    baseSd: Math.sqrt(fNum(baseVar)),
    lineHit,
    hitWithFeature: fNum(lineHit) + e * (1 - z ** rule.baseAward),
    trigger: p,
    lineWinWhenTriggered: c,
  };
}

// --- one spin, scored independently -----------------------------------------

/**
 * One spin's score: per line (index 0 = line 1) and in total. From `independentScorer`, in
 * multiples of the total bet (as before step 85; a decimal pay gives a decimal, 0.1); from
 * `independentScorerInHundredths`, in whole hundredths of the total bet (10), for exact comparison.
 */
export interface IndependentScore {
  readonly total: number;
  readonly lines: readonly number[];
}

/**
 * This file's own scoring of ONE spin, the plain way (no shortcuts), for comparing spin by spin with
 * the engine (tools/sim/test/crosscheck.test.ts, the backend's parity test) and with any other
 * scorer. Returns a function so that the maths is compiled once for many spins. In multiples of the
 * total bet: each line is its hundredths ÷ 100 and the total is the summed hundredths ÷ 100, so a
 * whole pay comes back exactly as before step 85 and a decimal one as the nearest double (0.1).
 */
export function independentScorer(m: GameMaths): (stops: readonly number[]) => IndependentScore {
  const score = independentScorerInHundredths(m);
  return (stops) => {
    const s = score(stops);
    return { total: s.total / HUNDREDTHS, lines: s.lines.map((h) => h / HUNDREDTHS) };
  };
}

/**
 * The same scoring in whole HUNDREDTHS of the total bet (step 85): every number exact, so it can be
 * compared with a histogram index or with the engine's coins (`win × 100 ÷ totalBet`) without any
 * float in between.
 */
export function independentScorerInHundredths(m: GameMaths): (stops: readonly number[]) => IndependentScore {
  const c = compile(m);
  return (stops) => {
    if (stops.length !== c.reels) throw new Error(`sim: ${String(stops.length)} stops for ${String(c.reels)} reels.`);
    stops.forEach((s, r) => {
      if (!Number.isInteger(s) || s < 0 || s >= c.n[r]) {
        throw new Error(`sim: stop ${String(s)} is not on reel ${String(r + 1)} (0..${String(c.n[r] - 1)}).`);
      }
    });
    const out: number[] = [];
    let total = 0;
    for (let l = 0; l < c.lines; l++) {
      const cell = (r: number): number => c.strips[r][(stops[r] + c.rowOf[l * c.reels + r]) % c.n[r]];
      const S = cell(0);
      let run = 1;
      while (run < c.reels && (cell(run) === S || cell(run) === c.wild)) run++;
      const p = run >= MIN_RUN ? c.pay[S * (c.reels + 1) + run] : 0;
      out.push(p);
      total += p;
    }
    return { total, lines: out };
  };
}
