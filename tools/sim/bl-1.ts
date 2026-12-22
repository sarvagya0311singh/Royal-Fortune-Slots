// tools/sim/bl-1.ts — the BL-1 command (step 100): how long balances last under each bet-ladder design,
// for both games. Prints the tables that tools/sim/reports/bl-1.md explains. Writes no file.
//
//   node --experimental-strip-types tools/sim/bl-1.ts [--sessions N] [--seed S] [--check FILE]
//
//   --sessions  sessions per table row (default 5,000), each up to 2,000 paid spins
//   --seed      default 20261222 (Viking Raid uses the next number)
//   --check     also fail unless every line of FILE between "<!-- measured -->" and
//               "<!-- /measured -->" was printed by this run, word for word: that is how the report's
//               tables (a selection) are held to this command's output
//
// Today: the whole measurement for the owner's decision. Later: the same command re-run with the
// numbers he names. It is not a mode of index.ts because that one measures a GAME (one spin, its RTP)
// and this one measures a PLAYER (a balance, a level and a habit) over a session.
//
// It reads both games' maths folders and the platform's level table as data, and changes nothing.
// Exit code 1 if an exact check fails. Local and in-process only (the owner, Q14).

import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { enumerate, fNum, freeGamesFormula, lineFormula } from './exact.ts';
import { choose, drawRounds, exactBelow, exactFixedRuin, fixedBetRuin, offered, playSession, roundDistribution, winStep } from './ladder.ts';
import type { Design, Ladder, Policy, Session, SessionResult } from './ladder.ts';
import { HUNDREDTHS, loadGameMaths } from './maths.ts';
import { parseSeed, Xoshiro128StarStar } from './prng.ts';
import { commas, ratio, Z99 } from './stats.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const HORIZONS = [100, 500, 2000] as const;
const SPINS = 2000;
const BALANCES = [5_000_000, 50_000_000, 500_000_000] as const;

const DESIGNS: readonly { readonly name: string; readonly design: Design }[] = [
  { name: '(a) today: level only', design: { kind: 'levelOnly' } },
  { name: '(b1) window of 5 by level only', design: { kind: 'levelWindow', size: 5 } },
  { name: '(b2) window of 5 by level and balance', design: { kind: 'balanceWindow', centre: 200, side: 2 } },
  { name: '(c) cap at 1 %', design: { kind: 'cap', k: 100 } },
  { name: '(c) cap at 2 %', design: { kind: 'cap', k: 50 } },
  { name: '(d) window of 5 under a 1 % cap', design: { kind: 'capWindow', k: 100, size: 5 } },
  { name: '(e) raise to 1 %, keep to 2 %', design: { kind: 'twoLine', raise: 100, hold: 50 } },
];

const POLICIES: readonly { readonly name: string; readonly policy: Policy }[] = [
  { name: 'highest', policy: { kind: 'highest' } },
  { name: 'middle', policy: { kind: 'middle' } },
  { name: 'wants 1,000,000', policy: { kind: 'wants', index: 5 } },
];

const CAPS = [
  ['no cap (today)', undefined],
  ['10 %', 10],
  ['5 %', 20],
  ['2 %', 50],
  ['1 %', 100],
  ['0.5 %', 200],
] as const;

const printed: string[] = [];
const out = (line = ''): void => {
  printed.push(line);
  process.stdout.write(`${line}\n`);
};

/** Wilson's 99 % bound for "none seen in n" (and, mirrored, "all seen"), in %. Printed once per game. */
const edge = (n: number): number => (100 * Z99 * Z99) / (n + Z99 * Z99);

/** A rate in %, ± its 99 % interval's half-width (normal). A bare 0 or 100: none or all of them. */
function rate(k: number, n: number): string {
  if (k === 0) return '0';
  if (k === n) return '100';
  const p = k / n;
  const digits = p < 0.01 || p > 0.99 ? 2 : 1;
  return `${(100 * p).toFixed(digits)} ±${(100 * Z99 * Math.sqrt((p * (1 - p)) / n)).toFixed(digits)}`;
}

const median = (a: Float64Array): number => a.slice().sort()[Math.floor(a.length / 2)];
/** Coins to the nearest 100,000, the lowest bet: finer digits would be noise. */
const coins = (x: number): string => commas(Math.round(x / 100_000) * 100_000);
const spinsText = (n: number): string => (n >= SPINS ? `${commas(SPINS)}+` : commas(n));

interface Summary {
  readonly ruined: readonly number[];
  readonly stuck: number;
  readonly lost90: number;
  readonly halved: readonly number[];
  readonly spins: number;
  readonly left: number;
  readonly xp: readonly number[];
  readonly level: number;
  readonly watched: string;
  readonly changes: number;
  /** Wald's identity, in standard errors: see `main`. */
  readonly z: number;
}

function run(session: Session, rounds: Uint16Array, sessions: number, rtp: number): Summary {
  const r: SessionResult = {
    ruinedAt: -1, spins: 0, watchedAt: -1, betChanges: 0, level: 0,
    balance: new Float64Array(HORIZONS.length), xp: new Float64Array(HORIZONS.length),
  };
  const end = HORIZONS.length - 1;
  const ruined = HORIZONS.map(() => 0);
  const halved = HORIZONS.map(() => 0);
  const xp = HORIZONS.map(() => 0);
  const spins = new Float64Array(sessions);
  const left = new Float64Array(sessions);
  const level = new Float64Array(sessions);
  const watched = new Float64Array(sessions);
  let stuck = 0;
  let lost90 = 0;
  let changes = 0;
  let played = 0;
  let d1 = 0;
  let d2 = 0;
  for (let i = 0; i < sessions; i++) {
    playSession(session, rounds, i * SPINS, r);
    HORIZONS.forEach((h, j) => {
      if (r.ruinedAt >= 0 && r.ruinedAt <= h) ruined[j]++;
      if (r.balance[j] < session.balance / 2) halved[j]++;
      xp[j] += r.xp[j] / sessions;
    });
    if (r.ruinedAt >= 0 && r.balance[end] >= session.ladder.bets[0]) stuck++;
    if (r.balance[end] < session.balance / 10) lost90++;
    spins[i] = r.spins;
    left[i] = r.balance[end];
    level[i] = r.level;
    watched[i] = r.watchedAt < 0 ? Infinity : r.watchedAt;
    changes += r.betChanges;
    played += r.spins;
    const d = r.balance[end] - session.balance + (1 - rtp) * r.xp[end];
    d1 += d;
    d2 += d * d;
  }
  const m = d1 / sessions;
  const w = median(watched);
  return {
    ruined, stuck, lost90, halved, xp,
    spins: median(spins), left: median(left), level: median(level),
    watched: w === Infinity ? 'not in 2,000' : commas(w),
    changes: (100 * changes) / Math.max(1, played),
    z: m / Math.sqrt((d2 / sessions - m * m) / (sessions - 1)),
  };
}

function main(): void {
  let sessions = 5_000;
  let seed = 20261222n;
  let check: string | undefined;
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i += 2) {
    const v = argv[i + 1];
    if (v === undefined) throw new Error(`sim: ${argv[i]} needs a value.`);
    if (argv[i] === '--sessions') sessions = Number(v.replaceAll(',', ''));
    else if (argv[i] === '--seed') seed = parseSeed(v);
    else if (argv[i] === '--check') check = resolve(v);
    else throw new Error(`sim: unknown option ${argv[i]}.`);
  }
  if (!Number.isSafeInteger(sessions) || sessions < 100) throw new Error('sim: --sessions is a whole number, 100 or more.');

  const table = JSON.parse(readFileSync(join(ROOT, 'services/platform/config/levels.json'), 'utf8')) as {
    levels: { level: number; xpToNext: number | null }[];
  };
  const xpToNext: (number | null)[] = [null];
  for (const l of table.levels) xpToNext[l.level] = l.xpToNext;

  let failed = false;
  const verdict = (ok: boolean, text: string): void => {
    failed ||= !ok;
    out(`- ${ok ? 'PASS' : 'FAIL'}: ${text}`);
  };

  ['synth-run', 'viking-raid'].forEach((game, g) => {
    const started = performance.now();
    const dir = join(ROOT, 'games', game, 'math');
    const maths = loadGameMaths(dir);
    const gates = (JSON.parse(readFileSync(join(dir, 'betLevels.json'), 'utf8')) as { minPlayerLevels: number[] }).minPlayerLevels;
    const ladder: Ladder = { bets: maths.betLevels, gates, xpToNext };
    const dist = enumerate(maths);
    const line = lineFormula(maths);
    const rtp = maths.freeGames === undefined ? ratio(line.rtpNumerator, line.denominator) : fNum(freeGamesFormula(maths, line).rtp);
    const gameSeed = seed + BigInt(g);
    const rounds = drawRounds(dist, maths.freeGames, sessions * SPINS, Xoshiro128StarStar.fromSeed(gameSeed));
    const name = game === 'synth-run' ? 'Synth Run' : 'Viking Raid';
    process.stderr.write(`${name}: rounds ready after ${((performance.now() - started) / 1000).toFixed(1)} s\n`);

    out(`## ${name}`);
    out();
    out(`- seed ${String(gameSeed)} · ${commas(sessions)} sessions of up to ${commas(SPINS)} paid spins · RTP ${(100 * rtp).toFixed(4)} % (exact)`);
    out(`- every rate is in % of the sessions, ± its 99 % interval; a bare 0 or 100 means none or all of them (99 % sure of: under ${edge(sessions).toFixed(2)}, over ${(100 - edge(sessions)).toFixed(2)}); "never" means impossible`);
    out();

    // --- table 1: one fixed bet, no design
    out(`### ${name}: ruined at each bet (% of sessions, by 100 · 500 · 2,000 spins)`);
    out();
    out(`| bet | ${BALANCES.map((b) => `from ${commas(b)}`).join(' | ')} |`);
    out(`|---:|${BALANCES.map(() => '---').join('|')}|`);
    const lasts: string[] = [];
    const fixed = new Map<string, number>();
    for (const bet of ladder.bets) {
      const cells: string[] = [];
      const last: string[] = [];
      for (const balance of BALANCES) {
        const at = new Float64Array(sessions);
        for (let i = 0; i < sessions; i++) {
          const n = fixedBetRuin(balance, bet, rounds, i * SPINS, SPINS);
          at[i] = n < 0 ? Infinity : n;
        }
        cells.push(
          HORIZONS.map((h) => {
            const k = at.reduce((s, x) => s + (x <= h ? 1 : 0), 0);
            fixed.set(`${String(balance)}:${String(bet)}:${String(h)}`, k);
            // Enough for every spin and one more bet: ruin is impossible, not merely unseen.
            return balance >= (h + 1) * bet ? 'never' : rate(k, sessions);
          }).join(' · '),
        );
        const sorted = at.slice().sort();
        const q = (p: number): string => spinsText(sorted[Math.floor(p * sessions)]);
        last.push(`${q(0.1)} · ${q(0.5)}`);
      }
      out(`| ${commas(bet)} | ${cells.join(' | ')} |`);
      lasts.push(`| ${commas(bet)} | ${last.join(' | ')} |`);
    }
    out();
    out(`### ${name}: how many spins the balance lasts at each bet (1 session in 10 is over by · half are over by)`);
    out();
    out(`| bet | ${BALANCES.map((b) => `from ${commas(b)}`).join(' | ')} |`);
    out(`|---:|${BALANCES.map(() => '---').join('|')}|`);
    lasts.forEach((l) => {
      out(l);
    });
    out();

    // --- tables 2: the designs
    let worst = 0;
    let rows = 0;
    const play = (design: Design, policy: Policy, balance: number, level: number): Summary => {
      const s = run({ ladder, design, policy, balance, level, horizons: HORIZONS, watchLevel: 10 }, rounds, sessions, rtp);
      worst = Math.max(worst, Math.abs(s.z));
      rows++;
      return s;
    };
    const kept = new Map<string, Summary>();
    for (const [level, balance] of [[1, 50_000_000], ...BALANCES.map((b) => [10, b])]) {
      out(`### ${name}: level ${String(level)}, balance ${commas(balance)}`);
      out();
      out(`| design | player | ruined by 100 · 500 · 2,000 (%) | lost 90 % by 2,000 (%) | spins played, median | balance at the end, median | XP by 100 · 500 · 2,000 spins, mean | ${level === 1 ? 'spins to level 10, median' : 'level at the end, median'} | bet changes per 100 spins |`);
      out('|---|---|---|---|---|---|---|---|---|');
      for (const p of POLICIES) {
        for (const d of DESIGNS) {
          const s = play(d.design, p.policy, balance, level);
          kept.set(`${d.name}:${p.name}:${String(level)}:${String(balance)}`, s);
          const stuck = s.stuck > 0 ? `; **stuck with coins ${rate(s.stuck, sessions)}**` : '';
          out(
            `| ${d.name} | ${p.name} | ${s.ruined.map((k) => rate(k, sessions)).join(' · ')}${stuck} | ${rate(s.lost90, sessions)} | ${spinsText(s.spins)} | ${coins(s.left)} | ` +
              `${s.xp.map(coins).join(' · ')} | ${level === 1 ? s.watched : String(s.level)} | ${s.changes.toFixed(1)} |`,
          );
        }
      }
      out();
    }

    // --- table 3: which share?
    out(`### ${name}: which share? The highest bet offered, at level 10 (${BALANCES.map(commas).join(' · ')})`);
    out();
    out('| cap | ruined by 2,000 (%) | lost half by 100 (%) | lost half by 500 (%) | lost 90 % by 2,000 (%) | XP by 500 spins, mean |');
    out('|---|---|---|---|---|---|');
    for (const [label, k] of CAPS) {
      const s = BALANCES.map((b) => play(k === undefined ? { kind: 'levelOnly' } : { kind: 'cap', k }, { kind: 'highest' }, b, 10));
      const each = (f: (x: Summary) => string): string => s.map(f).join(' · ');
      out(`| ${label} | ${each((x) => rate(x.ruined[2], sessions))} | ${each((x) => rate(x.halved[0], sessions))} | ${each((x) => rate(x.halved[1], sessions))} | ${each((x) => rate(x.lost90, sessions))} | ${each((x) => coins(x.xp[1]))} |`);
    }
    out();

    // --- the checks
    out(`### ${name}: the checks`);
    out();
    process.stderr.write(`${name}: sessions played after ${((performance.now() - started) / 1000).toFixed(1)} s\n`);
    const perStake = HUNDREDTHS / winStep(dist);
    const round = roundDistribution(dist, maths.freeGames, 501 * perStake + 1);
    const agree = (what: string, k: number, exact: number): void => {
      const z = (k / sessions - exact) / Math.sqrt((exact * (1 - exact)) / sessions);
      verdict(Math.abs(z) <= 3.5, `${what}: exact ${(100 * exact).toFixed(3)} %, simulated ${(100 * k / sessions).toFixed(2)} % (${z.toFixed(2)} standard errors; the limit is 3.5)`);
    };
    for (const [balance, bet, h] of [[50_000_000, 5_000_000, 100], [50_000_000, 1_000_000, 500], [5_000_000, 200_000, 100]]) {
      agree(`fixed bet ${commas(bet)} from ${commas(balance)}, ruined by ${String(h)} spins`, fixed.get(`${String(balance)}:${String(bet)}:${String(h)}`) ?? NaN, exactFixedRuin(round, perStake, balance / bet, h));
    }
    // The designs: the same rule, met by a table of probabilities instead of drawn sessions.
    // Few spins, because today's bets spread the balance over a very large table.
    for (const [at, from, below, h] of [[0, 5_000_000, 2_500_000, 2],[4, 10_000_000, 9_500_000, 20]]) {
      const d = DESIGNS[at];
      const x = exactBelow(round, perStake, 5000, from, h, below, (b) => {
        const o = offered(d.design, ladder.bets, ladder.bets.length - 1, b, 0);
        return o < 0 ? 0 : ladder.bets[choose({ kind: 'highest' }, o >> 8, o & 255)];
      });
      let k = 0;
      const r: SessionResult = { ruinedAt: -1, spins: 0, watchedAt: -1, betChanges: 0, level: 0, balance: new Float64Array(1), xp: new Float64Array(1) };
      for (let i = 0; i < sessions; i++) {
        playSession({ ladder, design: d.design, policy: { kind: 'highest' }, balance: from, level: 10, horizons: [h], watchLevel: 0 }, rounds, i * SPINS, r);
        if (r.balance[0] < below) k++;
      }
      process.stderr.write(`${name}: exact table for ${d.name} ready after ${((performance.now() - started) / 1000).toFixed(1)} s\n`);
      if (x.dropped > 1e-5) verdict(false, `the exact table dropped ${String(x.dropped)} of the probability`);
      agree(`${d.name}, highest bet, from ${commas(from)}, under ${commas(below)} after ${String(h)} spins`, k, x.p);
    }
    verdict(worst <= 4, `coins lost = (1 − RTP) × coins staked, on average, in all ${String(rows)} rows above: the worst row is ${worst.toFixed(2)} standard errors away (the limit is 4)`);
    out();
    process.stderr.write(`${name}: done after ${((performance.now() - started) / 1000).toFixed(1)} s\n`);
  });

  if (check !== undefined) {
    const here = new Set(printed);
    let measured = false;
    let lines = 0;
    const wrong: string[] = [];
    for (const l of readFileSync(check, 'utf8').split(/\r?\n/)) {
      if (l === '<!-- measured -->') measured = true;
      else if (l === '<!-- /measured -->') measured = false;
      else if (measured && l !== '') {
        lines++;
        if (!here.has(l)) wrong.push(l);
      }
    }
    const ok = lines > 0 && wrong.length === 0;
    process.stderr.write(`report check: ${ok ? 'PASS' : 'FAIL'}, ${String(lines)} measured lines, ${String(wrong.length)} not printed by this run${wrong.length > 0 ? `; the first:\n${wrong[0]}` : ''}\n`);
    failed ||= !ok;
  }
  process.exitCode = failed ? 1 : 0;
}

main();
