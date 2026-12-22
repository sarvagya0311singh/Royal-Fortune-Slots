// games/viking-raid/service/test/golden.ts — Viking Raid's golden hashes, computed.
//
// Today: `runGolden(seed, spins)` plays that many PAID spins through the production
// `spin()`, every feature they trigger played to its end, and returns two sha256
// digests: the SPIN hash (what the machine did) and the MATHS hash (what it was
// rolled against). `golden.test.ts` compares them with `golden.json`;
// `print-golden.ts` prints them. Later: unchanged.
//
// WHY ITS OWN FILE: the test and the printer must serialise a round the same way.
//
// THE SPIN HASH, one line per round, paid and free, in the order played:
//
//   i | paid/free | betLevel | totalBet | minPlayerLevel | seed | s0,s1,s2,s3,s4 | totalWin
//     | state | next | events…
//   state = {}  or  v=…,remaining=…, … every field, in FeatureState's order
//   next  = paid  or  free:level:totalBet
//   event = lineWin:line:symbol:count:mult×100:r.c;r.c;r.c:win
//
// One player plays it all, so the paid spin after a feature is asked with the
// completed state still in hand, and its reply (which clears it) is hashed too.
//
// WRITTEN BY HAND, not `JSON.stringify`: that follows the order an object was built
// in, so a harmless refactor would move the hash. The other side of that: a hand
// list can miss a field, so `lineFor` THROWS on a field it does not know, in the
// outcome or in the state. `schemaVersion`, `gameId` and `forced` never vary here
// and are named in OUTCOME_FIELDS only.
//
// Every number goes through `int()`, which refuses anything but a safe integer, so
// no float's text is ever hashed. A multiplier is the one decimal: it is hashed as
// whole hundredths of the total bet (0.1 is `10`).

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { GAME_ID, MATH_DIR } from '../dist/config.js';
import type { FeatureState } from '../dist/freeGames.js';
import { DEFINITION, MATH_FILES } from '../dist/math.js';
import { SeededRng } from '../dist/rng.js';
import { spin } from '../dist/spin.js';
import { Player } from './player.ts';
import type { Outcome } from './player.ts';

export { GAME_ID };

/** What `golden.json` holds. The rest of that file is commentary. */
export interface GoldenRecord {
  readonly seed: string;
  /** PAID spins. The free games they win are played too, and are not counted here. */
  readonly spins: number;
  readonly spinHash: string;
  readonly mathsHash: string;
}

const OUTCOME_FIELDS = new Set([
  'schemaVersion', 'gameId', 'betLevel', 'totalBet', 'minPlayerLevel', 'reelStops', 'totalWin', 'events', 'seed', 'forced', 'state', 'next',
]);
const STATE_FIELDS: readonly (keyof FeatureState)[] = [
  'v', 'remaining', 'betLevel', 'totalBet', 'awarded', 'triggerWin', 'featureWin', 'combinedWin', 'complete',
];

function int(value: unknown, what: string): string {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new Error(`golden: ${what} is ${JSON.stringify(value)}, not a safe integer (§9.1: money, stops and counts are whole numbers).`);
  }
  return String(value);
}

function hundredths(value: number, what: string): string {
  const h = Math.round(value * 100);
  if (!Number.isSafeInteger(h) || Math.abs(value * 100 - h) > 1e-9) {
    throw new Error(`golden: ${what} is ${JSON.stringify(value)}, not a whole number of hundredths of the total bet.`);
  }
  return String(h);
}

function stateText(state: Outcome['state'], at: string): string {
  const keys = Object.keys(state);
  if (keys.length === 0) return '{}';
  const s = state as FeatureState;
  const unknown = keys.filter((k) => !(STATE_FIELDS as readonly string[]).includes(k));
  if (unknown.length > 0) throw new Error(`golden: ${at} carries state field(s) this golden does not hash: ${unknown.join(', ')}. Add them to STATE_FIELDS.`);
  return STATE_FIELDS.map((k) => {
    const value = s[k];
    return `${k}=${typeof value === 'boolean' ? String(value) : int(value, `${at} state.${k}`)}`;
  }).join(',');
}

/** One round's line. */
export function lineFor(i: number, free: boolean, out: Outcome): string {
  const at = `round ${String(i)}`;
  const unknown = Object.keys(out).filter((k) => !OUTCOME_FIELDS.has(k));
  if (unknown.length > 0) throw new Error(`golden: ${at} carries field(s) this golden does not hash: ${unknown.join(', ')}.`);
  const events = out.events.map((e) =>
    [
      e.type,
      int(e.line, `${at} line`),
      e.symbol,
      int(e.count, `${at} count`),
      hundredths(e.mult, `${at} mult`),
      e.cells.map(([reel, row]) => `${int(reel, `${at} reel`)}.${int(row, `${at} row`)}`).join(';'),
      int(e.win, `${at} win`),
    ].join(':'),
  );
  return [
    int(i, 'the index'),
    free ? 'free' : 'paid',
    int(out.betLevel, `${at} betLevel`),
    int(out.totalBet, `${at} totalBet`),
    int(out.minPlayerLevel, `${at} minPlayerLevel`),
    out.seed ?? 'null',
    out.reelStops.map((s) => int(s, `${at} stop`)).join(','),
    int(out.totalWin, `${at} totalWin`),
    stateText(out.state, at),
    out.next.kind === 'free' ? `free:${int(out.next.betLevel, `${at} next level`)}:${int(out.next.totalBet, `${at} next bet`)}` : 'paid',
    ...events,
  ].join('|');
}

/** Per-round seeds derived from the recorded one, in `newSeed`'s shape: four sfc32 words as 32 hex characters. */
export function seedSource(seed: string): () => string {
  const master = new SeededRng(seed);
  return () => {
    let hex = '';
    for (let w = 0; w < 4; w++) hex += master.nextInt(0x1_0000_0000).toString(16).padStart(8, '0');
    return hex;
  };
}

/** What the hashed run covered, so a golden that never met a free game cannot look like one that did. */
export interface SpinRun {
  readonly hash: string;
  readonly freeGames: number;
  readonly triggers: number;
  readonly retriggers: number;
}

/** `spins` paid spins, the bet level cycling through the ladder, every feature played out. */
export function runSpins(seed: string, spins: number): SpinRun {
  const levels = DEFINITION.betLevels.length;
  const player = new Player(spin, seedSource(seed));
  const hash = createHash('sha256');
  let i = 0;
  let freeGames = 0;
  let triggers = 0;
  let retriggers = 0;
  const round = (betLevel: number): void => {
    const free = player.owedAFreeRound;
    const out = player.play(betLevel);
    hash.update(`${lineFor(i, free, out)}\n`, 'utf8');
    i++;
    const awarded = 'awarded' in out.state ? out.state.awarded : 0;
    if (free) freeGames++;
    if (awarded > 0 && free) retriggers++;
    if (awarded > 0 && !free) triggers++;
  };
  for (let paid = 0; paid < spins; paid++) {
    round(paid % levels);
    while (player.owedAFreeRound) round(0); // asked at level 0: the locked level must win
  }
  return { hash: hash.digest('hex'), freeGames, triggers, retriggers };
}

/** Canonical JSON: keys in UTF-16 order at every level, arrays in their own order (it is data), no whitespace. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * The maths hash: EXACTLY the files the service reads, from the service's own list
 * (the owner's Q50 a), each prefixed with its name. Not `math-spec.json`: measuring
 * the game again changes no spin. Parsed and re-written rather than hashed as bytes,
 * because git may change a checkout's line endings. The files' notes are included:
 * they are data in the folder, and an edit to one is worth seeing.
 */
export function mathsHash(): string {
  const hash = createHash('sha256');
  for (const name of [...MATH_FILES].sort()) {
    hash.update(`${name}\n${canonical(JSON.parse(readFileSync(join(MATH_DIR, name), 'utf8')))}\n`, 'utf8');
  }
  return hash.digest('hex');
}

/** Both hashes, what the run covered, and how long it took. */
export function runGolden(seed: string, spins: number): GoldenRecord & { readonly run: SpinRun; readonly ms: number } {
  const started = performance.now();
  const run = runSpins(seed, spins);
  const ms = performance.now() - started;
  return { seed, spins, spinHash: run.hash, mathsHash: mathsHash(), run, ms };
}

export const GOLDEN_FILE = join(import.meta.dirname, 'golden.json');

/** The recorded hashes, read fresh every time. */
export function readGolden(): GoldenRecord {
  const raw = JSON.parse(readFileSync(GOLDEN_FILE, 'utf8')) as Partial<GoldenRecord>;
  for (const key of ['seed', 'spins', 'spinHash', 'mathsHash'] as const) {
    if (raw[key] === undefined) throw new Error(`golden: ${GOLDEN_FILE} has no '${key}'.`);
  }
  return raw as GoldenRecord;
}
