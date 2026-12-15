// tools/sim/stats.ts — the arithmetic both methods report with: exact fractions, the 99 % interval,
// and the win bands.
//
// Today: the exact calculator (A) and the Monte Carlo (B) both describe a spin's win the same way —
// as X = totalWin ÷ totalBet — and both keep a histogram of X counted in whole HUNDREDTHS of the
// total bet (step 85: a pay may be a decimal, 0.1×, Q39 b; until then X was a whole multiple and
// the histogram counted whole multiples). This file turns a histogram into the numbers the report
// prints, converting back to × the total bet, so the two columns of the report cannot be computed
// two different ways.
// Later: Viking Raid's report uses the same bands and the same interval.

import { HUNDREDTHS } from './maths.ts';

/** Hundredths in one total bet, as a BigInt for the exact sums. */
const UNIT = BigInt(HUNDREDTHS);

/**
 * A win in hundredths of the total bet, printed as a multiplier of the total bet with full comma
 * separators and no trailing zeros: 14,400 → "144", 10 → "0.1", 25 → "0.25", 322,883,200 →
 * "3,228,832". Exact (BigInt), never a float.
 */
export function timesText(hundredths: number | bigint): string {
  const h = BigInt(hundredths);
  const sign = h < 0n ? '−' : '';
  const a = h < 0n ? -h : h;
  const whole = commas(a / UNIT);
  const frac = a % UNIT;
  if (frac === 0n) return `${sign}${whole}`;
  return `${sign}${whole}.${String(frac).padStart(2, '0').replace(/0+$/, '')}`;
}

/**
 * The two-sided 99 % point of the standard normal distribution: P(|Z| ≤ z) = 0.99.
 * The interval is mean ± z × standard error (the normal approximation, which the central limit
 * theorem justifies at millions of spins; the report says so).
 */
export const Z99 = 2.5758293035489004;

/** Greatest common divisor of two non-negative BigInts. */
export function gcd(a: bigint, b: bigint): bigint {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

/** `num / den` in lowest terms, as text: "35,207 / 27,000". */
export function fractionText(num: bigint, den: bigint): string {
  const g = gcd(num, den) || 1n;
  return `${commas(num / g)} / ${commas(den / g)}`;
}

/** A BigInt fraction as a float. Exact enough for printing (relative error about 1e-16). */
export function ratio(num: bigint, den: bigint): number {
  return Number(num) / Number(den);
}

/** Full comma separators (CLAUDE.md: no abbreviation anywhere). */
export function commas(n: number | bigint): string {
  return n.toLocaleString('en-US');
}

/** A proportion as a percentage with `digits` decimals: 0.9412345 → "94.1235 %". */
export function pct(p: number, digits = 4): string {
  return `${(p * 100).toFixed(digits)} %`;
}

/**
 * The moments of a histogram of wins in hundredths, summed EXACTLY in BigInt. The sums are in the
 * histogram's own unit (hundredths); `populationSd`, `rtpEstimate` and the report convert to
 * × the total bet (RTP = s1 / (n × 100)).
 */
export interface Moments {
  /** Σ count: spins (B) or stop combinations (A). */
  readonly n: bigint;
  /** Σ x × count: the total win, in HUNDREDTHS of the total bet. */
  readonly s1: bigint;
  /** Σ x² × count, in hundredths squared. */
  readonly s2: bigint;
  /** Σ count over x > 0: spins that won anything. */
  readonly hits: bigint;
  /** The largest x with a non-zero count, in hundredths (14,400 is 144×). */
  readonly max: number;
}

/** Exact moments of `hist`, where `hist[x]` counts spins whose win was x hundredths of the total bet. */
export function moments(hist: Float64Array): Moments {
  let n = 0n;
  let s1 = 0n;
  let s2 = 0n;
  let hits = 0n;
  let max = 0;
  for (let x = 0; x < hist.length; x++) {
    const c = hist[x];
    if (c === 0) continue;
    if (!Number.isSafeInteger(c)) throw new Error(`sim: histogram count ${String(c)} is not exact.`);
    const cb = BigInt(c);
    const xb = BigInt(x);
    n += cb;
    s1 += xb * cb;
    s2 += xb * xb * cb;
    if (x > 0) hits += cb;
    max = x;
  }
  return { n, s1, s2, hits, max };
}

/** The population standard deviation of X, in × the total bet (the EXACT one, for (A)). */
export function populationSd(m: Moments): number {
  // Var = s2/n − (s1/n)² = (n·s2 − s1²) / n², with the numerator exact in BigInt; ÷ 100² takes it
  // from hundredths squared back to (× the total bet) squared.
  return Math.sqrt(ratio(m.n * m.s2 - m.s1 * m.s1, m.n * m.n * UNIT * UNIT));
}

/** The exact RTP (or sample mean) of a histogram, as a fraction: s1 / (n × 100). */
export function meanFraction(m: Moments): { readonly num: bigint; readonly den: bigint } {
  return { num: m.s1, den: m.n * UNIT };
}

/** A sample estimate with its standard error and 99 % interval (for (B)). */
export interface Estimate {
  readonly mean: number;
  readonly se: number;
  readonly lo: number;
  readonly hi: number;
}

/**
 * The RTP estimate from a sample: mean of x, the sample standard deviation (n − 1), the standard
 * error sd / √n, and mean ± Z99 × se.
 */
export function rtpEstimate(m: Moments): Estimate & { readonly sd: number } {
  // Every figure in × the total bet: the sums are in hundredths, hence ÷ 100 and ÷ 100².
  const mean = ratio(m.s1, m.n * UNIT);
  const sd = Math.sqrt(ratio(m.n * m.s2 - m.s1 * m.s1, m.n * (m.n - 1n) * UNIT * UNIT));
  const se = sd / Math.sqrt(Number(m.n));
  return { mean, sd, se, lo: mean - Z99 * se, hi: mean + Z99 * se };
}

/** The hit frequency from a sample: p̂ = hits / n, se = √(p̂(1 − p̂)/n), p̂ ± Z99 × se. */
export function hitEstimate(m: Moments): Estimate {
  const mean = ratio(m.hits, m.n);
  const se = Math.sqrt((mean * (1 - mean)) / Number(m.n));
  return { mean, se, lo: mean - Z99 * se, hi: mean + Z99 * se };
}

/**
 * The win bands, in multiples of the total bet, lower bound included and upper excluded. The
 * second ("above 0× and under 1×") is empty while every pay is at least the stake (Synth Run up to
 * step 85: the smallest pay is 1×), and it is printed anyway: "no win smaller than the stake" is a
 * fact about the game worth seeing, and with decimal pays (step 85, Q36 b) it is where they land.
 */
export const BANDS: readonly { readonly label: string; readonly lo: number; readonly hi: number }[] = [
  { label: 'no win (0×)', lo: 0, hi: 1e-9 },
  { label: 'above 0× and under 1×', lo: 1e-9, hi: 1 },
  { label: '1× to under 2×', lo: 1, hi: 2 },
  { label: '2× to under 5×', lo: 2, hi: 5 },
  { label: '5× to under 10×', lo: 5, hi: 10 },
  { label: '10× to under 20×', lo: 10, hi: 20 },
  { label: '20× to under 50×', lo: 20, hi: 50 },
  { label: '50× to under 100×', lo: 50, hi: 100 },
  { label: '100× to under 250×', lo: 100, hi: 250 },
  { label: '250× and above', lo: 250, hi: Infinity },
];

/**
 * How many spins fell into each band, and their win (in hundredths; only its share of the total is
 * printed), each exact. `hist` is in hundredths, so x is compared with the band's bounds × 100.
 */
export function bandCounts(hist: Float64Array): { count: bigint; win: bigint }[] {
  const out = BANDS.map(() => ({ count: 0n, win: 0n }));
  for (let x = 0; x < hist.length; x++) {
    const c = hist[x];
    if (c === 0) continue;
    const b = BANDS.findIndex((band) => x >= band.lo * HUNDREDTHS && x < band.hi * HUNDREDTHS);
    out[b].count += BigInt(c);
    out[b].win += BigInt(c) * BigInt(x);
  }
  return out;
}

/**
 * Wins against the stake (step 85), each an exact count: `below` won something but less than the
 * total bet (above 0×, under 1×), `back` won exactly the total bet (1×), `more` won MORE than the
 * total bet (over 1×). Until step 85 "more" was written X ≥ 2, true only while every win was a
 * whole multiple; with a 1.5× win possible it must be X > 1.
 */
export function stakeCounts(hist: Float64Array): { below: number; back: number; more: number } {
  let below = 0;
  let more = 0;
  for (let x = 1; x < hist.length; x++) {
    if (x < HUNDREDTHS) below += hist[x];
    else if (x > HUNDREDTHS) more += hist[x];
  }
  return { below, back: hist[HUNDREDTHS] ?? 0, more };
}
