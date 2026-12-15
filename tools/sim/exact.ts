// tools/sim/exact.ts — PATH (A): a game's EXACT RTP, hit frequency, volatility and win distribution,
// computed from the maths files alone, with this file's own scoring code.
//
// Today: Synth Run's exact figures, which path (B)'s Monte Carlo through the real engine must agree
// with. Later: Viking Raid's base-game line wins (VR-2) — its scatter and free games will need more
// than this, and that is VR-2's work, not this file's.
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
import type { GameMaths } from './maths.ts';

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

  for (const s of Object.keys(m.paytable)) idOf(s);
  const pay = new Int32Array(ids.length * (reels + 1));
  let maxLinePay = 0;
  for (const leader of new Set(strips[0])) {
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

  return { reels, rows, lines, ids, wild, n, strips, vis, rowOf, pay, maxLinePay };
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
}

/** (A2): every stop combination, scored and counted. See the header. */
export function enumerate(m: GameMaths): Distribution {
  const started = performance.now();
  const c = compile(m);
  const { reels: R, rows, lines: L, wild, pay, rowOf } = c;
  const hist = new Float64Array(L * c.maxLinePay + 1);
  const lineSym = new Int32Array(L);
  const alive = Array.from({ length: R }, () => new Int32Array(L));
  const aliveLen = new Int32Array(R);
  // tail[d]: combinations of reels d..R−1, counted at once when every line has already stopped.
  const tail = new Float64Array(R + 1);
  tail[R] = 1;
  for (let r = R - 1; r >= 0; r--) tail[r] = tail[r + 1] * c.n[r];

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
  // not match on reel d stops with a run of d and pays pay[S][d].
  const place = (d: number, settled: number): void => {
    const prev = alive[d - 1];
    const prevLen = aliveLen[d - 1];
    const cur = alive[d];
    const v = c.vis[d];
    for (let stop = 0; stop < c.n[d]; stop++) {
      stops[d] = stop;
      const base = stop * rows;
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
        note(total, d);
      } else if (len === 0) {
        hist[total] += tail[d + 1];
        note(total, d);
      } else {
        aliveLen[d] = len;
        place(d + 1, total);
      }
    }
  };

  const v0 = c.vis[0];
  for (let stop = 0; stop < c.n[0]; stop++) {
    stops[0] = stop;
    for (let l = 0; l < L; l++) {
      lineSym[l] = v0[stop * rows + rowOf[l * R]];
      alive[0][l] = l;
    }
    aliveLen[0] = L;
    if (R === 1) hist[0] += 1; // a one-reel run is 1 long and never pays
    else place(1, 0);
  }

  const denominator = c.n.reduce((p, x) => p * BigInt(x), 1n);
  return { denominator, hist, maxStops: bestStops, ms: performance.now() - started };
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
