// tools/sim/index.ts — the simulator's command line: (A) exact, (B) Monte Carlo through the real
// engine, and the PASS line that compares them. Prints; writes no file.
//
// Today: Synth Run (SR-1). Later: Viking Raid (VR-2), by passing its math folder.
//
//   node --experimental-strip-types tools/sim/index.ts [mathDir] [--spins N] [--seed S]
//        [--bet-level I] [--change SYMBOL:COUNT:VALUE] [--exhaustive]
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

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { enumerate, lineFormula } from './exact.ts';
import type { Distribution, LineFormula } from './exact.ts';
import { loadGameMaths, payInHundredths, withPay } from './maths.ts';
import type { GameMaths } from './maths.ts';
import { engineEveryCombination, runMonteCarlo } from './montecarlo.ts';
import type { MonteCarloRun } from './montecarlo.ts';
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
  exhaustive: boolean;
}

function parseArgs(argv: readonly string[]): Args {
  const args: Args = {
    mathDir: fileURLToPath(new URL('../../games/synth-run/math', import.meta.url)),
    spins: 1_000_000,
    seed: 20261213n,
    betLevel: undefined,
    change: undefined,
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

function main(): void {
  const args = parseArgs(process.argv.slice(2));
  const maths = loadGameMaths(args.mathDir);
  out(`# RTP · ${args.mathDir}`);
  out();
  out(`- ${String(maths.strips.length)} reels × ${String(maths.rows)} rows · ${String(maths.paylines.length)} paylines · wild ${maths.wild} · strip lengths ${maths.strips.map((s) => s.length).join(', ')}`);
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
