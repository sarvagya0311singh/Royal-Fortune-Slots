// tools/sim/ladder.ts — BL-1 (step 100): whole SESSIONS of play, a balance moving spin after spin, under
// different bet-ladder designs. The library; tools/sim/bl-1.ts is the command that prints the tables.
//
// Today: (1) draws paid rounds from a game's EXACT distribution (tools/sim/exact.ts, path A2), so no
// spin is scored again; (2) says which bets a ladder DESIGN offers at a level and a balance; (3) plays
// one session of a stated PLAYER POLICY; (4) computes some of the same probabilities exactly, by a
// separate method, to check (1) to (3). Later: if the owner chooses a design, the same functions
// measure the numbers he names. It changes nothing in the product: a design here is a proposal.
//
// WHY A PAID ROUND CAN BE DRAWN ONCE AND REUSED: a win is a multiple of the bet (§8.5), so one drawn
// round serves every bet, balance, design and policy. That also pairs the comparisons: every design
// meets the same luck.
//
// A ROUND IS ONE PAID SPIN AND THE WHOLE FEATURE IT TRIGGERS (Viking Raid): the free games are played
// at that spin's bet, take no stake and earn no XP (§19.3 steps 5.4 and 5.5), so to the balance they
// are part of what the paid spin won. A design's rule is asked only before a PAID spin.
//
// Local and in-process only (the owner, Q14).

import type { Distribution } from './exact.ts';
import { HUNDREDTHS } from './maths.ts';
import type { FreeGamesRule } from './maths.ts';
import type { Xoshiro128StarStar } from './prng.ts';

// --- 1. drawing rounds from the exact distribution ---------------------------

/** One spin's outcome and how many stop combinations give it: whole numbers, so the draw is exact. */
interface SpinTable {
  readonly total: number;
  /** Win in hundredths of the total bet, per outcome. */
  readonly win: Int32Array;
  readonly trigger: Uint8Array;
  /** Running total of the combinations, per outcome. */
  readonly upTo: Float64Array;
}

function spinTable(d: Distribution): SpinTable {
  const win: number[] = [];
  const trigger: number[] = [];
  const upTo: number[] = [];
  let total = 0;
  for (let x = 0; x < d.hist.length; x++) {
    const t = d.histTrig?.[x] ?? 0;
    for (const [count, trig] of [
      [d.hist[x] - t, 0],
      [t, 1],
    ]) {
      if (count === 0) continue;
      total += count;
      win.push(x);
      trigger.push(trig);
      upTo.push(total);
    }
  }
  if (BigInt(total) !== d.denominator) throw new Error('sim: the distribution does not add up to its combinations.');
  return { total, win: Int32Array.from(win), trigger: Uint8Array.from(trigger), upTo: Float64Array.from(upTo) };
}

/**
 * `count` paid rounds, each its win in hundredths of the bet, its feature included. A combination is
 * drawn uniformly (`nextInt(total)`, no bias) and looked up; free games are drawn the same way.
 */
export function drawRounds(d: Distribution, rule: FreeGamesRule | undefined, count: number, rng: Xoshiro128StarStar): Uint16Array {
  const t = spinTable(d);
  // Where to start looking, by the first 12 bits or so of the draw: it only saves time.
  const SLICES = 4096;
  const guide = new Int32Array(SLICES + 1);
  const width = t.total / SLICES;
  for (let s = 0, i = 0; s <= SLICES; s++) {
    while (i < t.upTo.length - 1 && t.upTo[i] <= s * width) i++;
    guide[s] = i;
  }
  const draw = (): number => {
    const u = rng.nextInt(t.total);
    let i = guide[Math.floor(u / width)];
    while (i > 0 && t.upTo[i - 1] > u) i--;
    while (t.upTo[i] <= u) i++;
    return i;
  };
  const out = new Uint16Array(count);
  for (let k = 0; k < count; k++) {
    const i = draw();
    let win = t.win[i];
    if (t.trigger[i] === 1) {
      if (rule === undefined) throw new Error('sim: a trigger in a game with no free games.');
      for (let left = rule.baseAward; left > 0; left--) {
        const f = draw();
        win += t.win[f];
        if (t.trigger[f] === 1) left += rule.freeAward;
      }
    }
    if (win > 65_535) throw new Error(`sim: a round won ${String(win)} hundredths; the 16-bit store is too small.`);
    out[k] = win;
  }
  return out;
}

// --- 2. the designs ------------------------------------------------------------

/** The ladder and the level table as the product has them. Read from the files, never changed. */
export interface Ladder {
  readonly bets: readonly number[];
  /** The player level each bet opens at. */
  readonly gates: readonly number[];
  /** xpToNext[l] for level l (index 0 unused); null at the top. */
  readonly xpToNext: readonly (number | null)[];
}

/**
 * A design: from the highest bet index the LEVEL opens, the balance and the bet index last played,
 * which bets are offered, as a run of indices [low, high]. `share` numbers are "one part in k".
 */
export type Design =
  | { readonly kind: 'levelOnly' }
  | { readonly kind: 'levelWindow'; readonly size: number }
  | { readonly kind: 'balanceWindow'; readonly centre: number; readonly side: number }
  | { readonly kind: 'cap'; readonly k: number }
  | { readonly kind: 'capWindow'; readonly k: number; readonly size: number }
  | { readonly kind: 'twoLine'; readonly raise: number; readonly hold: number };

/** The highest bet index worth at most one part in `k` of the balance; the lowest bet when none is. */
export function rungWithin(bets: readonly number[], balance: number, k: number): number {
  let i = bets.length - 1;
  while (i > 0 && bets[i] * k > balance) i--;
  return i;
}

/**
 * The offered bets as low × 256 + high, already cut to what the balance can pay for; −1 when there is
 * nothing to press. (One number, not an object: this runs billions of times.)
 */
export function offered(design: Design, bets: readonly number[], levelTop: number, balance: number, last: number): number {
  let low = 0;
  let high = levelTop;
  switch (design.kind) {
    case 'levelOnly':
      break;
    case 'levelWindow':
      low = Math.max(0, high - design.size + 1);
      break;
    case 'balanceWindow': {
      const centre = Math.min(levelTop, rungWithin(bets, balance, design.centre));
      high = Math.min(levelTop, centre + design.side);
      low = Math.max(0, high - 2 * design.side);
      break;
    }
    case 'cap':
      high = Math.min(levelTop, rungWithin(bets, balance, design.k));
      break;
    case 'capWindow':
      high = Math.min(levelTop, rungWithin(bets, balance, design.k));
      low = Math.max(0, high - design.size + 1);
      break;
    case 'twoLine':
      // A bet may be RAISED to one part in `raise`, and KEPT until it is over one part in `hold`.
      high = Math.min(levelTop, Math.max(rungWithin(bets, balance, design.raise), Math.min(last, rungWithin(bets, balance, design.hold))));
      break;
  }
  while (high >= low && bets[high] > balance) high--;
  return high < low ? -1 : low * 256 + high;
}

// --- 3. the player and the session ----------------------------------------------

/**
 * What the player does, the same under every design:
 *   highest  always the highest bet offered to him;
 *   middle   always the middle of the bets offered (the lower middle of an even number);
 *   wants    always the bet `index`; if it is not offered, the offered bet nearest to it.
 */
export type Policy = { readonly kind: 'highest' } | { readonly kind: 'middle' } | { readonly kind: 'wants'; readonly index: number };

export function choose(policy: Policy, low: number, high: number): number {
  if (policy.kind === 'highest') return high;
  if (policy.kind === 'middle') return low + ((high - low) >> 1);
  return Math.min(high, Math.max(low, policy.index));
}

/** One session's record. `at` values are taken after each horizon's spins (or at the end if sooner). */
export interface SessionResult {
  /** Paid spins played before there was nothing to press; −1 if it never happened. */
  ruinedAt: number;
  /** Paid spins played. */
  spins: number;
  /** The spin after which he first reached `watchLevel`; −1 if he did not. */
  watchedAt: number;
  /** Spins whose bet differed from the spin before. */
  betChanges: number;
  level: number;
  readonly balance: Float64Array;
  readonly xp: Float64Array;
}

export interface Session {
  readonly ladder: Ladder;
  readonly design: Design;
  readonly policy: Policy;
  readonly balance: number;
  readonly level: number;
  readonly horizons: readonly number[];
  readonly watchLevel: number;
}

/** Every balance at which some design's answer can change: a bet, or a bet times one of its shares. */
const crossingsOf = new WeakMap<Design, readonly number[]>();
function crossings(design: Design, bets: readonly number[]): readonly number[] {
  let c = crossingsOf.get(design);
  if (c === undefined) {
    const shares = Object.entries(design).flatMap(([field, v]) => (['centre', 'k', 'raise', 'hold'].includes(field) ? [Number(v)] : []));
    c = [0, ...[1, ...shares].flatMap((k) => bets.map((b) => b * k)).sort((a, b) => a - b), Infinity];
    crossingsOf.set(design, c);
  }
  return c;
}

/** Play one session on `rounds[from …]`, one entry per paid spin, up to the last horizon. */
export function playSession(s: Session, rounds: Uint16Array, from: number, into: SessionResult): void {
  const { bets, gates, xpToNext } = s.ladder;
  const { design, policy, horizons } = s;
  const last = horizons[horizons.length - 1];
  let balance = s.balance;
  let level = s.level;
  let xpHere = 0;
  let xp = 0;
  let top = 0;
  const openGates = (): void => {
    while (top + 1 < bets.length && gates[top + 1] <= level) top++;
  };
  openGates();
  let bet = 0;
  let coins = bets[0];
  let h = 0;
  let n = 0;
  // The offer can only change when the balance crosses one of these, or the level or the last bet
  // changes, so it is asked again only then. It is the same answer, about ten times sooner.
  const breaks = crossings(design, bets);
  let from0 = Infinity;
  let to0 = -Infinity;
  let o = -1;
  into.ruinedAt = -1;
  into.watchedAt = -1;
  into.betChanges = 0;
  while (n < last) {
    if (balance < from0 || balance >= to0) {
      o = offered(design, bets, top, balance, bet);
      if (o < 0) {
        into.ruinedAt = n;
        break;
      }
      const next = choose(policy, o >> 8, o & 255);
      if (next === bet) {
        let i = 0;
        while (breaks[i + 1] <= balance) i++;
        from0 = breaks[i];
        to0 = breaks[i + 1];
      } else {
        // A new last bet may change the next offer (two lines): ask again before the next spin.
        if (n > 0) into.betChanges++;
        from0 = Infinity;
      }
      bet = next;
      coins = bets[bet];
    }
    balance += (coins * rounds[from + n]) / HUNDREDTHS - coins;
    // XP is the coins staked, one for one (§9.7), and a level-up opens gates for the NEXT spin.
    xp += coins;
    xpHere += coins;
    for (let need = xpToNext[level]; need !== null && xpHere >= need; need = xpToNext[level]) {
      xpHere -= need;
      level++;
      if (level === s.watchLevel) into.watchedAt = n + 1;
      openGates();
      from0 = Infinity; // a gate may have opened
    }
    n++;
    if (n === horizons[h]) {
      into.balance[h] = balance;
      into.xp[h] = xp;
      h++;
    }
  }
  // Ruined exactly at the last horizon counts as ruined by it, as the exact method counts it.
  if (n === last && offered(design, bets, top, balance, bet) < 0) into.ruinedAt = n;
  for (; h < horizons.length; h++) {
    into.balance[h] = balance;
    into.xp[h] = xp;
  }
  into.spins = n;
  into.level = level;
}

/**
 * One FIXED bet, no design and no fallback: the spins until the balance no longer covers it, or −1
 * if it still does after `last` spins. Ruin "at a bet level".
 */
export function fixedBetRuin(balance: number, bet: number, rounds: Uint16Array, from: number, last: number): number {
  // In hundredths of the bet, so the loop is whole-number arithmetic.
  let b = (balance * HUNDREDTHS) / bet;
  if (b < HUNDREDTHS) return 0;
  for (let n = 0; n < last; n++) {
    b += rounds[from + n] - HUNDREDTHS;
    if (b < HUNDREDTHS) return n + 1;
  }
  return -1;
}

// --- 4. the independent, exact method -------------------------------------------

/** Greatest whole step, in hundredths, that every win and the stake are multiples of. */
export function winStep(d: Distribution): number {
  let g = HUNDREDTHS;
  for (let x = 1; x < d.hist.length; x++) {
    if (d.hist[x] === 0) continue;
    let a = x;
    while (a !== 0) [g, a] = [a, g % a];
  }
  return g;
}

/**
 * The exact probabilities of one paid round's win, feature included, in steps of `winStep`. No draw:
 * a feature is carried forward game by game as a table of (free games left, won so far). Wins of
 * `size − 1` steps or more share the last entry, which must be a win no later spin can undo.
 */
export function roundDistribution(d: Distribution, rule: FreeGamesRule | undefined, size: number): Float64Array {
  const g = winStep(d);
  const n = Number(d.denominator);
  const spins: { readonly w: number; readonly p: number; readonly trig: boolean }[] = [];
  for (let x = 0; x < d.hist.length; x++) {
    const t = d.histTrig?.[x] ?? 0;
    if (d.hist[x] - t > 0) spins.push({ w: x / g, p: (d.hist[x] - t) / n, trig: false });
    if (t > 0) spins.push({ w: x / g, p: t / n, trig: true });
  }
  const out = new Float64Array(size);
  let live = new Map<number, Float64Array>();
  for (const s of spins) {
    if (!s.trig) out[Math.min(size - 1, s.w)] += s.p;
    else {
      if (rule === undefined) throw new Error('sim: a trigger in a game with no free games.');
      const a = live.get(rule.baseAward) ?? new Float64Array(size);
      a[Math.min(size - 1, s.w)] += s.p;
      live.set(rule.baseAward, a);
    }
  }
  while (live.size > 0) {
    const next = new Map<number, Float64Array>();
    let mass = 0;
    for (const [left, a] of live) {
      const here = Int32Array.from([...a.keys()].filter((w) => a[w] > 1e-16));
      for (const s of spins) {
        const leftAfter = left - 1 + (s.trig ? (rule?.freeAward ?? 0) : 0);
        let to: Float64Array = out;
        if (leftAfter > 0) {
          to = next.get(leftAfter) ?? new Float64Array(size);
          next.set(leftAfter, to);
        }
        for (const w of here) {
          to[Math.min(size - 1, w + s.w)] += a[w] * s.p;
          if (to !== out) mass += a[w] * s.p;
        }
      }
    }
    // Features this long together hold under a ten-thousand-millionth of the rounds: left out.
    live = mass < 1e-10 ? new Map() : next;
  }
  return out;
}

/**
 * EXACT chance that a fixed bet is ruined within `spins` paid spins, from `stakes` × the bet, by moving
 * the whole probability distribution of the balance forward one spin at a time. `round` is
 * `roundDistribution(…)`; `perStake` is the steps in one stake. A balance that covers every spin still
 * to come cannot be ruined and is set aside, which is what keeps the table finite.
 */
export function exactFixedRuin(round: Float64Array, perStake: number, stakes: number, spins: number): number {
  const size = (spins + 1) * perStake + 1;
  if (round.length < size) throw new Error('sim: the round distribution is cut shorter than this horizon needs.');
  // Wins rarer than 1e-13 are left out: over 2,000 spins they cannot move the sixth decimal.
  const wins = Int32Array.from([...round.keys()].filter((w) => round[w] >= 1e-13));
  const chance = Float64Array.from(wins, (w) => round[w]);
  let now: Float64Array = new Float64Array(size);
  let ruined = 0;
  const start = stakes * perStake;
  if (!Number.isInteger(start)) throw new Error('sim: the balance is not a whole number of steps.');
  if (start < perStake) return 1;
  if (start >= size - 1) return 0;
  now[start] = 1;
  for (let n = 1; n <= spins; n++) {
    const safe = (spins - n + 1) * perStake;
    const next = new Float64Array(size);
    for (let b = perStake; b < size; b++) {
      const p = now[b];
      if (p === 0) continue;
      for (let i = 0; i < wins.length; i++) {
        const to = b - perStake + wins[i];
        if (to < perStake) ruined += p * chance[i];
        else if (to < safe) next[to] += p * chance[i];
        else break; // wins ascend: every later one is safe too
      }
    }
    now = next;
  }
  return ruined;
}

/**
 * EXACT chance of holding LESS THAN `below` coins after `spins` paid spins, when the bet is any
 * function of the balance alone (every gate already open). `betFor` gives the bet, or 0 when there is
 * nothing to press. `unit` divides every balance and every win. Balances with less than 1e-11 of the
 * probability, and wins rarer than 1e-9, are dropped, and the dropped total is returned so that the
 * answer's own error is known.
 */
export function exactBelow(
  round: Float64Array,
  perStake: number,
  unit: number,
  start: number,
  spins: number,
  below: number,
  betFor: (balance: number) => number,
): { readonly p: number; readonly dropped: number } {
  let now = new Map<number, number>([[start / unit, 1]]);
  let dropped = 0;
  const wins: number[] = [];
  round.forEach((p, w) => {
    if (p >= 1e-9) wins.push(w);
    else dropped += p * spins; // at most this much, over the whole horizon
  });
  for (let n = 0; n < spins; n++) {
    const next = new Map<number, number>();
    for (const [b, p] of now) {
      if (p < 1e-11) {
        dropped += p;
        continue;
      }
      const bet = betFor(b * unit);
      if (bet === 0) {
        next.set(b, (next.get(b) ?? 0) + p);
        continue;
      }
      const step = bet / perStake / unit;
      if (!Number.isInteger(step)) throw new Error('sim: the unit does not divide this bet’s wins.');
      const after = b - step * perStake;
      for (const w of wins) next.set(after + w * step, (next.get(after + w * step) ?? 0) + p * round[w]);
    }
    now = next;
  }
  let p = 0;
  for (const [b, q] of now) if (b * unit < below) p += q;
  return { p, dropped };
}
