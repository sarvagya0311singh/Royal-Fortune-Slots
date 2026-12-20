// tools/sim/index.ts — the simulator's command line: (A) exact, (B) Monte Carlo through the real
// engine, and the PASS line that compares them. Prints; writes no file.
//
// Today: Synth Run (SR-1), and since VR-2 (step 88) Viking Raid, by passing its math folder. A
// folder with a `freeGames.json` takes the free-games path (`mainFreeGames`): (A1) and (A2) as for
// Synth Run on the base spin, (A3) the scatter and the free games exactly (the RTP of record, Q20 as
// the lead reads it), (B) a Monte Carlo playing every feature out through the real engine, and the
// PASS line comparing (A3) with (B). Synth Run's path below is unchanged, line for line.
//
//   node --experimental-strip-types tools/sim/index.ts [mathDir] [--spins N] [--seed S]
//        [--bet-level I] [--change SYMBOL:COUNT:VALUE] [--change-award N] [--exhaustive]
//
//   --change-award  VR-2: the free games' can-fail proof, the RETRIGGER award changed to N in an
//              IN-MEMORY copy (never the file), checked exactly as --change: (A3') against (B) must
//              FAIL, (B') re-run on the copy must agree with (A3'). Only for a game with free games.
//
//   mathDir    default games/synth-run/math
//   --spins    default 1,000,000 (the owner's first run, Q14); 10,000,000 for the final run
//   --seed     default 20261213; decimal or 0x hex
//   --change   the CAN-FAIL PROOF: one pay changed in an IN-MEMORY copy (never the file). VALUE may
//              be a decimal multiplier of the total bet since step 85 (9:3:0.1), at most two
//              decimals (a hundredth of the total bet; finer is refused). Prints
//              (A) on the changed copy against (B) on the real maths, which must FAIL, and (B) re-run
//              on the changed copy with the same seed, which must agree with the changed (A).
//   --exhaustive  also scores EVERY stop combination with the real engine and compares its
//              histogram with (A2)'s, bin for bin (SR-2, step 83: what settles a seed that FAILS).
//              Minutes, not seconds: 172,800,000 engine calls for SR-2's strips.
//
// Every figure is computed in whole HUNDREDTHS of the total bet (step 85, tools/sim/maths.ts) and
// printed in × the total bet, as before: 144×, 0.1×, an RTP in %.
//
// Local and in-process only (the owner, Q14): nothing here opens a socket.

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { enumerate, featureLengths, fNum, freeGamesFormula, fullGame, lineFormula, scatterFormula } from './exact.ts';
import type { Distribution, FreeGamesFormula, LineFormula } from './exact.ts';
import { loadGameMaths, payInHundredths, withFreeAward, withPay } from './maths.ts';
import type { GameMaths } from './maths.ts';
import { engineEveryCombination, runFreeGamesMonteCarlo, runMonteCarlo } from './montecarlo.ts';
import type { FreeGamesRun, MonteCarloRun } from './montecarlo.ts';
import { parseSeed } from './prng.ts';
import {
  BANDS,
  bandCounts,
  commas,
  fractionText,
  hitEstimate,
  meanFraction,
  moments,
  pct,
  populationSd,
  ratio,
  rtpEstimate,
  stakeCounts,
  timesText,
  Z99,
} from './stats.ts';

interface Args {
  mathDir: string;
  spins: number;
  seed: bigint;
  betLevel: number | undefined;
  change: { symbol: string; count: number; value: number } | undefined;
  /** VR-2: the retrigger award changed in memory, for the free games' can-fail proof. */
  changeAward: number | undefined;
  exhaustive: boolean;
}

function parseArgs(argv: readonly string[]): Args {
  const args: Args = {
    mathDir: fileURLToPath(new URL('../../games/synth-run/math', import.meta.url)),
    spins: 1_000_000,
    seed: 20261213n,
    betLevel: undefined,
    change: undefined,
    changeAward: undefined,
    exhaustive: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const value = (): string => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`sim: ${a} needs a value.`);
      return v;
    };
    if (a === '--spins') {
      const v = value().replaceAll(',', '').replaceAll('_', '');
      args.spins = Number(v);
      if (!Number.isSafeInteger(args.spins) || args.spins < 2) throw new Error(`sim: --spins ${v} is not a count.`);
    } else if (a === '--seed') args.seed = parseSeed(value());
    else if (a === '--bet-level') args.betLevel = Number(value());
    else if (a === '--exhaustive') args.exhaustive = true;
    else if (a === '--change-award') {
      const v = value();
      if (!/^\d+$/.test(v)) throw new Error(`sim: --change-award ${v} is not a whole number of free games.`);
      args.changeAward = Number(v);
    }
    else if (a === '--change') {
      // Step 85: VALUE may be a decimal (0.1); withPay refuses one finer than 0.01×.
      const m = /^([^:]+):(\d+):(\d+(?:\.\d+)?)$/.exec(value());
      if (m === null) throw new Error('sim: --change is SYMBOL:COUNT:VALUE, for example 9:3:3 or 9:3:0.1.');
      args.change = { symbol: m[1], count: Number(m[2]), value: Number(m[3]) };
    } else if (a.startsWith('--')) throw new Error(`sim: unknown option ${a}.`);
    else args.mathDir = resolve(a);
  }
  return args;
}

const out = (line = ''): void => {
  process.stdout.write(`${line}\n`);
};
const seconds = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

function printExact(maths: GameMaths, label: string): { rtp: number; formula: LineFormula } {
  const f = lineFormula(maths);
  const rtp = ratio(f.rtpNumerator, f.denominator);
  out(`## ${label} the line formula`);
  out();
  out(`- stop combinations: ${commas(f.combinations)} (${maths.strips.map((s) => s.length).join(' × ')})`);
  out(`- one line's total pay over all combinations: ${timesText(f.perLine)} × the total bet`);
  out(`- RTP = ${String(f.lines)} lines × ${timesText(f.perLine)} / ${commas(f.combinations)} = ${fractionText(f.rtpNumerator, f.denominator)} = **${pct(rtp, 6)}**`);
  out();
  out('| symbol | run | pay (× total bet) | combinations for one line | share of RTP |');
  out('|---|---|---|---|---|');
  for (const t of f.terms) {
    const share = ratio(BigInt(f.lines) * BigInt(t.payHundredths) * t.combos, f.denominator);
    out(`| ${t.symbol} | ${String(t.run)} | ${timesText(t.payHundredths)} | ${commas(t.combos)} | ${pct(share, 4)} |`);
  }
  out();
  return { rtp, formula: f };
}

function printEnumeration(maths: GameMaths, formula: LineFormula): Distribution {
  const d = enumerate(maths);
  const m = moments(d.hist);
  out('## (A2) full enumeration of every stop combination');
  out();
  out(`- combinations scored: ${commas(m.n)} in ${seconds(d.ms)}`);
  const mean = meanFraction(m);
  out(`- RTP = ${fractionText(mean.num, mean.den)} = **${pct(ratio(mean.num, mean.den), 6)}**`);
  // Both fractions exact: (A2) s1 / (n × 100) against (A1) rtpNumerator / denominator.
  const same = mean.num * formula.denominator === formula.rtpNumerator * mean.den;
  out(`- (A1) and (A2) equal EXACTLY (as fractions): **${same ? 'yes' : 'NO'}**`);
  if (!same) throw new Error('sim: the line formula and the enumeration disagree; one of them is wrong.');
  out(`- hit frequency (any win > 0) = ${fractionText(m.hits, m.n)} = **${pct(ratio(m.hits, m.n), 4)}** (one spin in ${(Number(m.n) / Number(m.hits)).toFixed(3)})`);
  out(`- volatility (standard deviation of win ÷ total bet, exact) = **${populationSd(m).toFixed(4)}**`);
  out(`- largest possible win = ${timesText(m.max)}× the total bet, in ${commas(BigInt(d.hist[m.max]))} of the ${commas(m.n)} combinations; the first, in enumeration order, at stops [${d.maxStops.join(', ')}]`);
  // Step 85: "more than the stake" is a win over 1× the total bet (X > 1), no longer X ≥ 2, which
  // was the same thing only while every win was a whole multiple. Counts are exact below 2^53.
  const stake = stakeCounts(d.hist);
  out(`- the stake back exactly (1×) ${pct(stake.back / Number(m.n), 4)} · MORE than the stake (over 1×) ${pct(stake.more / Number(m.n), 4)} of spins`);
  out();
  printBands(d.hist, m.n, 'exact probability');
  return d;
}

/** `--exhaustive`: the real engine on every combination, against (A2), bin for bin. */
function printExhaustive(maths: GameMaths, exact: Distribution): boolean {
  const e = engineEveryCombination(maths, (done, of) => {
    process.stderr.write(`  (B-all): reel 1 stop ${String(done)} of ${String(of)}\n`);
  });
  const m = moments(e.hist);
  out('## (B-all) the REAL engine on EVERY stop combination');
  out();
  out(`- combinations scored by \`evaluateSpin\`: ${commas(m.n)} in ${seconds(e.ms)}`);
  const mean = meanFraction(m);
  out(`- the engine's exact RTP = ${fractionText(mean.num, mean.den)} = **${pct(ratio(mean.num, mean.den), 6)}**`);
  const length = Math.max(e.hist.length, exact.hist.length);
  const differ: string[] = [];
  for (let x = 0; x < length; x++) {
    const a = exact.hist[x] ?? 0;
    const b = e.hist[x] ?? 0;
    if (a !== b) differ.push(`${timesText(x)}×: (A2) ${commas(a)}, engine ${commas(b)}`);
  }
  const same = differ.length === 0;
  out(`- the engine's histogram equals (A2)'s in every bin: **${same ? 'yes' : 'NO'}**${same ? '' : ` (first differences: ${differ.slice(0, 5).join('; ')})`}`);
  out();
  return same;
}

function printBands(hist: Float64Array, n: bigint, what: string): void {
  const bands = bandCounts(hist);
  const total = bands.reduce((s, b) => s + b.win, 0n);
  out(`| win ÷ total bet | ${what} | count | share of all winnings |`);
  out('|---|---|---|---|');
  BANDS.forEach((band, i) => {
    const b = bands[i];
    const share = total === 0n ? 0 : ratio(b.win, total);
    out(`| ${band.label} | ${pct(ratio(b.count, n), 4)} | ${commas(b.count)} | ${pct(share, 2)} |`);
  });
  out();
}

function printMonteCarlo(maths: GameMaths, args: Args, label: string): MonteCarloRun {
  const run = runMonteCarlo(maths, args.spins, args.seed, args.betLevel ?? maths.defaultLevel, (done) => {
    process.stderr.write(`  ${label}: ${commas(done)} spins\n`);
  });
  const m = moments(run.hist);
  const r = rtpEstimate(m);
  const h = hitEstimate(m);
  out(`## ${label} Monte Carlo through the real engine`);
  out();
  out(`- spins N = ${commas(run.spins)} · seed ${run.seed.toString()} · bet level ${String(run.betLevel)} (total bet ${commas(run.totalBet)} coins)`);
  out(`- time: ${seconds(run.ms)} (${commas(Math.round(run.spins / (run.ms / 1000)))} spins a second) · node ${process.version} · ${process.platform}-${process.arch}`);
  out(`- RTP = **${pct(r.mean, 4)}** · standard error ${pct(r.se, 4)} · 99 % interval [${pct(r.lo, 4)}, ${pct(r.hi, 4)}] (mean ± ${Z99.toFixed(4)} × SE)`);
  out(`- hit frequency = **${pct(h.mean, 4)}** · 99 % interval [${pct(h.lo, 4)}, ${pct(h.hi, 4)}]`);
  out(`- volatility (sample standard deviation of win ÷ total bet) = **${r.sd.toFixed(4)}**`);
  out(`- largest win seen = ${timesText(m.max)}× the total bet, first at stops [${run.maxStops.join(', ')}]`);
  out();
  printBands(run.hist, m.n, 'observed frequency');
  return run;
}

/** The PASS line: does the exact RTP lie inside the Monte Carlo's 99 % interval? */
function verdict(exact: number, run: MonteCarloRun, exactLabel: string, mcLabel: string): boolean {
  const r = rtpEstimate(moments(run.hist));
  const inside = r.lo <= exact && exact <= r.hi;
  const z = (exact - r.mean) / r.se;
  out(
    `**${inside ? 'PASS' : 'FAIL'}**: ${exactLabel} = ${pct(exact, 4)} ${inside ? 'lies inside' : 'lies OUTSIDE'} ` +
      `${mcLabel}'s 99 % interval [${pct(r.lo, 4)}, ${pct(r.hi, 4)}]; ` +
      `the difference is ${z >= 0 ? '+' : ''}${z.toFixed(2)} standard errors (the limit is ±${Z99.toFixed(2)}).`,
  );
  out();
  return inside;
}

// --- VR-2: a game with a scatter and free games -------------------------------

/** "one in 123.4" for a probability. */
const oneIn = (p: number): string => (p > 0 ? `one in ${(1 / p).toLocaleString('en-US', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}` : 'never');

/** (A3): the scatter and the free games, exactly. Prints, and returns the RTP of record. */
function printFreeGamesExact(maths: GameMaths, d: Distribution | undefined, label: string): { rtp: number; f: FreeGamesFormula } {
  const rule = maths.freeGames as NonNullable<GameMaths['freeGames']>;
  const sc = scatterFormula(maths);
  const f = freeGamesFormula(maths, lineFormula(maths), sc);
  const p = fNum(f.trigger);
  out(`## ${label} the scatter and the free games, exactly`);
  out();
  out(`| reel | ${sc.scatter} copies | strip length | stops showing it (${String(maths.rows)} × copies) | chance a spin shows it |`);
  out('|---|---|---|---|---|');
  sc.perReel.forEach((r, i) => {
    out(`| ${String(i + 1)} | ${String(r.copies)} | ${String(r.length)} | ${String(r.visibleStops)} | ${fractionText(BigInt(r.visibleStops), BigInt(r.length))} = ${pct(r.visibleStops / r.length, 4)} |`);
  });
  out();
  out('| reels showing the scatter | stop combinations | probability | |');
  out('|---|---|---|---|');
  sc.exactly.forEach((c, k) => {
    const pk = ratio(c, sc.combinations);
    out(`| ${String(k)} | ${commas(c)} | ${pct(pk, 6)} | ${k >= rule.minScatters ? `**triggers** (${oneIn(pk)})` : ''} |`);
  });
  out();
  out(`- p = P(${String(rule.minScatters)} or more) = ${commas(f.triggering)} / ${commas(f.combinations)} = ${fractionText(f.trigger.num, f.trigger.den)} = **${pct(p, 6)}**, **${oneIn(p)} spins** (the same p for a trigger in the base game and a retrigger in free games: the same reels)`);
  out(`- f × p = ${String(rule.freeAward)} × p = ${fNum(f.growth).toFixed(8)} < 1, so the expected number of free games is FINITE`);
  out(`- E[free games per trigger] = ${String(rule.baseAward)} / (1 − ${String(rule.freeAward)}p) = ${fractionText(f.expectedGames.num, f.expectedGames.den)} = **${fNum(f.expectedGames).toFixed(6)}**`);
  out(`- E[line win of one spin, base or free] = ${fractionText(f.line.num, f.line.den)} = ${fNum(f.line).toFixed(6)} × the total bet (the line formula, (A1))`);
  out(`- the feature's expected win = E[N] × E[L] = **${fNum(f.featureWin).toFixed(6)} × the total bet**`);
  out(`- RTP = E[L] + p × E[N] × E[L] = ${pct(fNum(f.line), 6)} + ${pct(fNum(f.featureRtp), 6)} = ${fractionText(f.rtp.num, f.rtp.den)} = **${pct(fNum(f.rtp), 6)}**`);
  out(`- share of the RTP: base games' line wins ${pct(fNum(f.line) / fNum(f.rtp), 2)} · free games ${pct(fNum(f.featureRtp) / fNum(f.rtp), 2)}`);
  out();

  if (d !== undefined) {
    const g = fullGame(d, rule);
    const sameRtp = g.rtp.num === f.rtp.num && g.rtp.den === f.rtp.den;
    const sameP = g.trigger.num === f.trigger.num && g.trigger.den === f.trigger.den;
    out(`- (A2)'s enumeration, counting triggers spin by spin, gives the same p: **${sameP ? 'yes' : 'NO'}**; and the same RTP, free games included, as an exact fraction: **${sameRtp ? 'yes' : 'NO'}**`);
    if (!sameRtp || !sameP) throw new Error('sim: (A2) and (A3) disagree about the free games; one of them is wrong.');
    out(`- the whole game's volatility (standard deviation of a base spin's win, its feature included, ÷ the total bet, exact) = **${g.sd.toFixed(4)}** (the base spin's line win alone: ${g.baseSd.toFixed(4)})`);
    out(`- hit frequency: a base spin wins on a line ${fractionText(g.lineHit.num, g.lineHit.den)} = **${pct(fNum(g.lineHit), 4)}** (${oneIn(fNum(g.lineHit))}); a base spin pays anything, its feature included, **${pct(g.hitWithFeature, 4)}**`);
    out(`- a TRIGGER spin's own line win averages ${(fNum(g.lineWinWhenTriggered) / p).toFixed(4)}× the total bet, against ${fNum(f.line).toFixed(4)}× for any spin (its three or more scatters sit where line symbols would be); E[line win × trigger] = ${fNum(g.lineWinWhenTriggered).toFixed(8)}, used in the volatility`);
    out();
  }

  const law = featureLengths(rule, p);
  out(`### ${label} how long a feature lasts, exactly (Dwass's formula; no cap, ever)`);
  out();
  out(`- mean from the law ${law.mean.toFixed(6)} (the formula above: ${fNum(f.expectedGames).toFixed(6)}); probabilities sum to ${law.total.toFixed(15)}`);
  out(`- median **${String(law.quantile(0.5))}** · 99th percentile **${String(law.quantile(0.99))}** · 99.9th **${String(law.quantile(0.999))}** · 99.99th ${String(law.quantile(0.9999))} · one feature in a million lasts at least **${String(law.quantile(1 - 1e-6))}** · one in a billion at least **${String(law.quantile(1 - 1e-9))}**`);
  out();
  out('| free games in the feature | retriggers | P(exactly) | P(at least) | one feature in | one BASE spin in |');
  out('|---|---|---|---|---|---|');
  for (let k = 0; k < law.lengths.length && k <= 8; k++) {
    const at = law.atLeast(law.lengths[k]);
    out(`| ${String(law.lengths[k])} | ${String(k)} | ${law.probs[k].toExponential(6)} | ${at.toExponential(6)} | ${(1 / at).toLocaleString('en-US', { maximumFractionDigits: 1 })} | ${(1 / (at * p)).toLocaleString('en-US', { maximumFractionDigits: 0 })} |`);
  }
  out();
  return { rtp: fNum(f.rtp), f };
}

/** Quantile of a count histogram (index = value). */
function histQuantile(h: Float64Array, q: number): number {
  let n = 0;
  for (const c of h) n += c;
  let cum = 0;
  for (let x = 0; x < h.length; x++) {
    cum += h[x];
    if (cum >= q * n - 1e-9 && h[x] > 0) return x;
  }
  return h.length - 1;
}

function printFreeGamesMonteCarlo(maths: GameMaths, args: Args, label: string, exact: FreeGamesFormula): FreeGamesRun {
  const rule = maths.freeGames as NonNullable<GameMaths['freeGames']>;
  const run = runFreeGamesMonteCarlo(maths, args.spins, args.seed, args.betLevel ?? maths.defaultLevel, (done) => {
    process.stderr.write(`  ${label}: ${commas(done)} base spins\n`);
  });
  const m = moments(run.hist);
  const r = rtpEstimate(m);
  const h = hitEstimate(m);
  const mb = moments(run.baseHist);
  const hb = hitEstimate(mb);
  const n = run.spins;
  const pHat = run.triggers / n;
  const pSe = Math.sqrt((pHat * (1 - pHat)) / n);
  const pExact = fNum(exact.trigger);
  const fm = moments(run.featureHist);
  const lm = moments(run.lengths);
  out(`## ${label} Monte Carlo: every feature played out, every spin scored by the real engine`);
  out();
  out(`- base spins N = ${commas(n)} · seed ${run.seed.toString()} · bet level ${String(run.betLevel)} (total bet ${commas(run.totalBet)} coins) · free games played ${commas(run.freeSpins)} · engine calls ${commas(n + run.freeSpins)}`);
  out(`- time: ${seconds(run.ms)} (${commas(Math.round((n + run.freeSpins) / (run.ms / 1000)))} engine calls a second) · node ${process.version} · ${process.platform}-${process.arch}`);
  out(`- RTP, free games included = **${pct(r.mean, 4)}** · standard error ${pct(r.se, 4)} · 99 % interval [${pct(r.lo, 4)}, ${pct(r.hi, 4)}] (mean ± ${Z99.toFixed(4)} × SE, over the N base spins, each counted with its whole feature)`);
  const baseRtp = ratio(mb.s1, mb.n * 100n);
  const freeRtp = run.freeLineWin / 100 / n;
  out(`- of it: base games' line wins ${pct(baseRtp, 4)} (${pct(baseRtp / r.mean, 2)} of the RTP) · free games ${pct(freeRtp, 4)} (${pct(freeRtp / r.mean, 2)})`);
  out(`- hit frequency: a base spin wins on a line **${pct(hb.mean, 4)}** [${pct(hb.lo, 4)}, ${pct(hb.hi, 4)}]; a base spin pays anything, its feature included, **${pct(h.mean, 4)}** [${pct(h.lo, 4)}, ${pct(h.hi, 4)}]`);
  out(`- volatility (sample standard deviation of a base spin's win, its feature included, ÷ the total bet) = **${r.sd.toFixed(4)}** (the base line win alone: ${rtpEstimate(mb).sd.toFixed(4)})`);
  out(`- triggers ${commas(run.triggers)}: **${oneIn(pHat)} base spins** (${pct(pHat, 4)}, 99 % interval [${pct(pHat - Z99 * pSe, 4)}, ${pct(pHat + Z99 * pSe, 4)}]; exact ${pct(pExact, 4)}, ${oneIn(pExact)})`);
  out(`- retriggers ${commas(run.retriggers)} in ${commas(run.freeSpins)} free games: ${pct(run.retriggers / Math.max(1, run.freeSpins), 4)} of free games (exact p ${pct(pExact, 4)})`);
  out(`- free games per trigger: mean **${(run.freeSpins / Math.max(1, run.triggers)).toFixed(4)}** (exact ${fNum(exact.expectedGames).toFixed(4)}) · median ${String(histQuantile(run.lengths, 0.5))} · 99th percentile ${String(histQuantile(run.lengths, 0.99))} · 99.9th ${String(histQuantile(run.lengths, 0.999))} · **longest seen ${String(lm.max)}**`);
  out(`- the feature's mean win = **${fm.n === 0n ? '(no feature in this run)' : ratio(fm.s1, fm.n * 100n).toFixed(4)} × the total bet** (exact ${fNum(exact.featureWin).toFixed(4)}); a free game's mean line win ${(run.freeLineWin / 100 / Math.max(1, run.freeSpins)).toFixed(4)}× (exact ${fNum(exact.line).toFixed(4)}×); free games that won on a line ${pct(run.freeLineHits / Math.max(1, run.freeSpins), 4)}`);
  out(`- the largest win of a base spin with its feature = ${timesText(m.max)}× the total bet (base spin at stops [${run.maxStops.join(', ')}]${run.maxFeatureLength > 0 ? `, then a feature of ${String(run.maxFeatureLength)} free games` : ', no feature'}); the largest base line win alone ${timesText(mb.max)}×; the largest feature ${timesText(fm.max)}×`);
  out(`- engine events worth 0 coins (lines led by the scatter, scored through the in-memory zero row, never counted as hits): ${commas(run.zeroWinEvents)}`);
  out();
  out('| free games in the feature | features seen | share | exact share |');
  out('|---|---|---|---|');
  const law = featureLengths(rule, pExact);
  for (let x = 0; x < run.lengths.length; x++) {
    if (run.lengths[x] === 0) continue;
    const k = law.lengths.indexOf(x);
    out(`| ${String(x)} | ${commas(run.lengths[x])} | ${pct(run.lengths[x] / Math.max(1, run.triggers), 4)} | ${k >= 0 ? pct(law.probs[k], 4) : '—'} |`);
  }
  out();
  printBands(run.hist, m.n, 'observed frequency (base spin + its feature)');
  return run;
}

function verdictFree(exact: number, run: FreeGamesRun, exactLabel: string, mcLabel: string): boolean {
  const r = rtpEstimate(moments(run.hist));
  const inside = r.lo <= exact && exact <= r.hi;
  const z = (exact - r.mean) / r.se;
  out(
    `**${inside ? 'PASS' : 'FAIL'}**: ${exactLabel} = ${pct(exact, 4)} ${inside ? 'lies inside' : 'lies OUTSIDE'} ` +
      `${mcLabel}'s 99 % interval [${pct(r.lo, 4)}, ${pct(r.hi, 4)}]; ` +
      `the difference is ${z >= 0 ? '+' : ''}${z.toFixed(2)} standard errors (the limit is ±${Z99.toFixed(2)}).`,
  );
  out();
  return inside;
}

function mainFreeGames(maths: GameMaths, args: Args): void {
  const rule = maths.freeGames as NonNullable<GameMaths['freeGames']>;
  out(`- scatter ${rule.scatter} (pays nothing, any reel, at most one per reel) · ${String(rule.minScatters)} or more in a base spin: ${String(rule.baseAward)} free games · ${String(rule.minScatters)} or more during free games: ${String(rule.freeAward)} more · no cap · the same reels, the trigger's bet, no multiplier`);
  out();
  const a = printExact(maths, '(A1)');
  out("(A2) below is the BASE SPIN's line win alone, as for Synth Run; the free games are (A3).");
  out();
  const d = printEnumeration(maths, a.formula);
  const exhaustiveSame = args.exhaustive ? printExhaustive(maths, d) : true;
  const x = printFreeGamesExact(maths, d, '(A3)');
  const b = printFreeGamesMonteCarlo(maths, args, '(B)', x.f);
  out('## The check');
  out();
  const pass = verdictFree(x.rtp, b, '(A3), the exact RTP of record', '(B)') && exhaustiveSame;
  // The owner's target, as math-spec.json declares it (§15.2). Printed only: the PASS line above is
  // the simulator's check (two methods agree); whether the figure is inside the target is the
  // lead's RTP gate to enforce, and this line is what it would read.
  const specPath = join(args.mathDir, 'math-spec.json');
  if (existsSync(specPath)) {
    const spec = JSON.parse(readFileSync(specPath, 'utf8')) as { target_rtp?: { min: number; max: number } };
    if (spec.target_rtp !== undefined) {
      const { min, max } = spec.target_rtp;
      const inside = min <= x.rtp && x.rtp <= max;
      out(`Target (math-spec.json target_rtp): ${pct(min, 2)}–${pct(max, 2)}. The exact RTP ${pct(x.rtp, 6)} is **${inside ? 'inside' : 'OUTSIDE'}** it.`);
      out();
    }
  }

  const changes: { what: string; maths: GameMaths; predicted: number }[] = [];
  if (args.change !== undefined) {
    const { symbol, count, value } = args.change;
    const changed = withPay(maths, symbol, count, value);
    const fc = freeGamesFormula(changed);
    changes.push({ what: `${symbol} × ${String(count)} pays ${String(value)} instead of ${String(maths.paytable[symbol][String(count)])}`, maths: changed, predicted: fNum(fc.rtp) - x.rtp });
  }
  if (args.changeAward !== undefined) {
    const changed = withFreeAward(maths, args.changeAward);
    const fc = freeGamesFormula(changed);
    changes.push({ what: `a retrigger awards ${String(args.changeAward)} free games instead of ${String(rule.freeAward)}`, maths: changed, predicted: fNum(fc.rtp) - x.rtp });
  }
  let allShown = true;
  for (const c of changes) {
    out(`# The can-fail proof: ${c.what}, IN MEMORY only`);
    out();
    const a2 = printFreeGamesExact(c.maths, undefined, "(A3')");
    out(`- (A3') − (A3) = ${c.predicted >= 0 ? '+' : ''}${pct(c.predicted, 4)}`);
    out();
    out("### (A3') against (B) on the REAL maths: must FAIL when the shift is wider than (B)'s interval");
    out();
    const shouldFail = verdictFree(a2.rtp, b, "(A3')", '(B)');
    const b2 = printFreeGamesMonteCarlo(c.maths, args, "(B')", a2.f);
    out(`- (B') − (B), same seed = ${pct(rtpEstimate(moments(b2.hist)).mean - rtpEstimate(moments(b.hist)).mean, 4)} (predicted ${pct(c.predicted, 4)})`);
    out();
    out("### (A3') against (B') on the changed copy: this must PASS");
    out();
    const shouldPass = verdictFree(a2.rtp, b2, "(A3')", "(B')");
    const shown = !shouldFail && shouldPass;
    allShown &&= shown;
    out(`Can-fail proof: ${shown ? '**shown** (the check failed on the change, and both methods moved together)' : '**NOT shown** (the change is smaller than this run can resolve, or something is wrong)'}`);
    out();
  }
  process.exitCode = pass && allShown ? 0 : 1;
}

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const maths = loadGameMaths(args.mathDir);
  out(`# RTP · ${args.mathDir}`);
  out();
  out(`- ${String(maths.strips.length)} reels × ${String(maths.rows)} rows · ${String(maths.paylines.length)} paylines · wild ${maths.wild} · strip lengths ${maths.strips.map((s) => s.length).join(', ')}`);
  if (maths.freeGames !== undefined) {
    mainFreeGames(maths, args);
    return;
  }
  if (args.changeAward !== undefined) throw new Error('sim: --change-award needs a game with free games.');
  out();

  const a = printExact(maths, '(A1)');
  const d = printEnumeration(maths, a.formula);
  const exhaustiveSame = args.exhaustive ? printExhaustive(maths, d) : true;
  const b = printMonteCarlo(maths, args, '(B)');
  out('## The check');
  out();
  const pass = verdict(a.rtp, b, '(A)', '(B)') && exhaustiveSame;

  if (args.change !== undefined) {
    const { symbol, count, value } = args.change;
    const changed = withPay(maths, symbol, count, value);
    const term = a.formula.terms.find((t) => t.symbol === symbol && t.run === count);
    if (term === undefined) throw new Error(`sim: no term ${symbol} × ${String(count)} in the line formula.`);
    // In hundredths, so a decimal change (0.1) stays whole-number arithmetic (step 85).
    const newH = payInHundredths(value, `${symbol} × ${String(count)}`);
    out(`# The can-fail proof: ${symbol} × ${String(count)} pays ${timesText(newH)} instead of ${timesText(term.payHundredths)}, IN MEMORY only`);
    out();
    const predicted = ratio(BigInt(a.formula.lines) * BigInt(newH - term.payHundredths) * term.combos, a.formula.denominator);
    out(`- predicted shift = ${String(a.formula.lines)} lines × (${timesText(newH)} − ${timesText(term.payHundredths)}) × ${commas(term.combos)} / ${commas(a.formula.combinations)} = **${predicted >= 0 ? '+' : ''}${pct(predicted, 4)}**`);
    out();
    const a2 = printExact(changed, "(A') the CHANGED copy:");
    out(`- (A') − (A) = ${pct(a2.rtp - a.rtp, 4)} (predicted ${pct(predicted, 4)})`);
    out();
    out("### (A') against (B) on the REAL maths: must FAIL when the shift is wider than (B)'s interval");
    out();
    const shouldFail = verdict(a2.rtp, b, "(A')", '(B)');
    const b2 = printMonteCarlo(changed, args, "(B')");
    const mb = rtpEstimate(moments(b.hist)).mean;
    const mb2 = rtpEstimate(moments(b2.hist)).mean;
    out(`- (B') − (B), same seed, same stops = ${pct(mb2 - mb, 4)} (predicted ${pct(predicted, 4)})`);
    out();
    out("### (A') against (B') on the changed copy: this must PASS");
    out();
    const shouldPass = verdict(a2.rtp, b2, "(A')", "(B')");
    const shown = !shouldFail && shouldPass;
    out(`Can-fail proof: ${shown ? '**shown** (the check failed on the change, and both methods moved together)' : '**NOT shown** (the change is smaller than this run can resolve, or something is wrong)'}`);
    out();
    process.exitCode = pass && shown ? 0 : 1;
    return;
  }
  process.exitCode = pass ? 0 : 1;
}

main();
