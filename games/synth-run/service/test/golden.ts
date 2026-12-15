// games/synth-run/service/test/golden.ts — §13 row 24's hash, computed.
//
// Today: `runGolden(seed, spins)` drives the PRODUCTION `spin()` that many
// times and returns two sha256 digests — the SPIN hash (what the machine did)
// and the MATHS hash (what it was rolled against). `golden.test.ts` compares
// both with `golden.json`; `print-golden.ts` prints them. Later: unchanged — a
// second slot gets its own copy beside its own service, and phase 2's agent
// rebuilds are checked against this number.
//
// WHY IT IS ITS OWN FILE, not inside the test: two callers (the test and the
// printer) must compute the hash the same way, and a second copy of a
// serialiser is a second serialiser free to disagree with the first.
//
// ===========================================================================
// WHAT GOES INTO THE SPIN HASH — one line per spin, fields in a FIXED order
// ===========================================================================
//
//   i | betLevel | totalBet | seed | s0,s1,s2,s3,s4 | totalWin | events…
//   event = type:line:symbol:count:mult×100:r.c;r.c;r.c:win
//
//   (`mult×100`: the multiplier in whole HUNDREDTHS of the total bet, since
//   step 86 — a 0.1 pay is hashed as `10`, a 4 as `400`. See the last
//   paragraph below for why.)
//
//   i          the spin's index. Without it, two spins swapping places would
//              hash the same multiset in a different order — and the order
//              IS the roll.
//   betLevel   the INPUT (i mod the ladder's length). Recorded so a line can be
//              read on its own.
//   totalBet   what `betLevels.json` resolved that level to. Pins the ladder:
//              an edited bet level moves this field even on a losing spin.
//   seed       the round's seed, derived from the golden seed. Pins the seed
//              DERIVATION as well as the roll it feeds.
//   reelStops  §8.2: "this array is the entire spin". Pins the RNG, the
//              rejection sampling, and each reel's own `n`.
//   totalWin   §9.2's sum. Pins the arithmetic the wallet will credit.
//   lineWin    every field §12.2 sends, because the client renders every one:
//              `line` (which payline — 1-based, the human number), `symbol`
//              (what the run is OF), `count` (how far it ran — the wild
//              substitution), `mult` (the paytable cell, in hundredths),
//              `cells` (what the overlay frames), `win` (`mult × totalBet`,
//              rounded to the nearest coin since step 85). A change to any one
//              of them is a change the player can see.
//
// NOT in: `schemaVersion` and `gameId` (constant for the run — they cannot
// move without the contract moving), `forced` (always false here) — and
// NOTHING FROM `client/`. The client is not imported by this file or by
// anything it imports; `golden.test.ts` records every module the run loads
// and fails if one is outside the slot service and its two workspace packages.
//
// ===========================================================================
// WHY BY HAND AND NOT `JSON.stringify(outcome)`
// ===========================================================================
//
// `JSON.stringify` writes keys in the object's own insertion order. That order
// is deterministic in V8 — but it is a property of whoever BUILT the object,
// and a refactor that writes `{ totalWin, reelStops }` instead of
// `{ reelStops, totalWin }` would move the hash while changing nothing a
// player sees. A hand-written line names each field once, in this file, so the
// hash moves when a VALUE moves and for no other reason.
//
// Every number goes through `int()`, which THROWS on anything that is not a
// safe integer. §9.1 says there is no floating point in this machine; `int()`
// makes that a check rather than a sentence — the day a float reaches a
// payout, the golden stops running instead of hashing a platform-dependent
// rendering of it.
//
// THE ONE EXCEPTION, `mult` (step 86, SR-3, 2026-12-15). Since step 85 a pay
// may be a DECIMAL multiple of the total bet (the owner's Q36 b, Q39 b), and
// since step 86 every three of a kind pays 0.1. A `mult` is a multiplier, not
// money: the money is `win`, which the engine rounds to a whole coin and which
// still goes through `int()`. So `mult` goes through `hundredths()` instead:
// × 100, and it must then be a whole number (within 1e-9 of one, to absorb
// the float error of the × 100 itself: 0.1 × 100 is 10.000000000000002), or
// the golden throws. What is hashed is that whole number's decimal text, so
// the header's rule still holds — no float text is ever hashed. Hundredths are
// the simulator's own unit (tools/sim/maths.ts `payInHundredths`, step 85),
// and like the simulator this refuses a pay finer than 0.01×. Until step 86
// `mult` went through `int()`, which refuses 0.1 ("not a safe integer"); every
// pay was whole then. Writing `mult` × 100 is a FORMAT change on its own (it
// would move the spin hash even on unchanged maths); it was made in step 86,
// in the same re-recording as the new maths, so the hash moved once.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { SlotSpinOutcome } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

// The BUILT service — `dist/`, never `src/`. The service's own `src` uses
// `.js` specifiers that only exist after `tsc`, and the golden must hash what
// ships. The `test` script builds the service AND its dependencies first, so a
// stale `dist/` cannot be hashed by mistake.
import { MATH_DIR, GAME_ID } from '../dist/config.js';
import { DEFINITION } from '../dist/math.js';
import { SeededRng } from '../dist/rng.js';
import { spin } from '../dist/spin.js';

/** The record `golden.json` holds. Three facts; the rest is commentary. */
export interface GoldenRecord {
  readonly seed: string;
  readonly spins: number;
  readonly spinHash: string;
  readonly mathsHash: string;
}

/** A safe integer, as decimal text — or a throw. See the header. */
function int(value: unknown, what: string): string {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new Error(
      `golden: ${what} is ${JSON.stringify(value)}, which is not a safe integer.\n` +
        '  §9.1: money and offsets are whole numbers. A non-integer here would be hashed as\n' +
        "  whatever text this Node prints for it, and the golden's whole value is that it\n" +
        '  does not depend on that.',
    );
  }
  return String(value);
}

/**
 * A multiplier as whole HUNDREDTHS of the total bet, as decimal text — or a
 * throw. Step 86: pays are decimals (Q39 b). See the header's last paragraph.
 */
function hundredths(value: unknown, what: string): string {
  const h = typeof value === 'number' ? Math.round(value * 100) : Number.NaN;
  if (typeof value !== 'number' || !Number.isSafeInteger(h) || Math.abs(value * 100 - h) > 1e-9) {
    throw new Error(
      `golden: ${what} is ${JSON.stringify(value)}, which is not a whole number of hundredths.\n` +
        '  A multiplier is hashed as whole hundredths of the total bet (step 86), so that no\n' +
        "  float text reaches the hash; a pay finer than 0.01× has no such form, and the\n" +
        '  simulator refuses it too.',
    );
  }
  return String(h);
}

/** One spin's line. Field order is the header's, and only the header's. */
export function lineFor(i: number, outcome: SlotSpinOutcome): string {
  const events = outcome.events.map((e, k) => {
    const at = `spin ${String(i)} event ${String(k)}`;
    const cells = e.cells
      .map(([reel, row]) => `${int(reel, `${at} cell reel`)}.${int(row, `${at} cell row`)}`)
      .join(';');
    return [
      e.type,
      int(e.line, `${at} line`),
      e.symbol,
      int(e.count, `${at} count`),
      hundredths(e.mult, `${at} mult`),
      cells,
      int(e.win, `${at} win`),
    ].join(':');
  });
  return [
    int(i, 'index'),
    int(outcome.betLevel, `spin ${String(i)} betLevel`),
    int(outcome.totalBet, `spin ${String(i)} totalBet`),
    outcome.seed ?? 'null',
    outcome.reelStops.map((s, r) => int(s, `spin ${String(i)} stop ${String(r)}`)).join(','),
    int(outcome.totalWin, `spin ${String(i)} totalWin`),
    ...events,
  ].join('|');
}

/**
 * The per-round seeds, derived from the golden seed.
 *
 * Production draws each round's seed from the OS (`newSeed`). The golden draws
 * it from a `SeededRng` over the recorded seed — four 32-bit words, written as
 * 32 hex characters, the exact shape `newSeed` produces — and hands it to
 * `spin()`, which then does what it does in production: builds a FRESH
 * `SeededRng` for that round and rolls. So the RNG is exercised twice per
 * round, as a seed source and as the roller, and a change to it moves both.
 *
 * `nextInt(2³²)` never rejects (2³² divides itself), so each word is one raw
 * sfc32 output.
 */
function seedSource(seed: string): () => string {
  const master = new SeededRng(seed);
  return () => {
    let hex = '';
    for (let w = 0; w < 4; w++) hex += master.nextInt(0x1_0000_0000).toString(16).padStart(8, '0');
    return hex;
  };
}

/**
 * The spin hash: `spins` rounds of the production `spin()`, bet levels cycling
 * through the whole ladder.
 */
export function spinHash(seed: string, spins: number): string {
  const levels = DEFINITION.betLevels.length;
  const draw = seedSource(seed);
  const hash = createHash('sha256');
  for (let i = 0; i < spins; i++) {
    const response = spin({ schemaVersion: SCHEMA_VERSION, betLevel: i % levels }, draw);
    if (response.status !== 200) {
      throw new Error(
        `golden: spin ${String(i)} was refused (${String(response.status)}): ${JSON.stringify(response.body)}`,
      );
    }
    // `\n` after every line, including the last, so `a|b` + `c` and `a` + `b|c`
    // can never produce the same byte stream.
    hash.update(lineFor(i, response.body as SlotSpinOutcome) + '\n', 'utf8');
  }
  return hash.digest('hex');
}

/**
 * Canonical JSON: keys sorted at every level, no whitespace.
 *
 * `Array.prototype.sort` with no comparator orders by UTF-16 code unit — NOT by
 * locale. (`localeCompare` would make the maths hash depend on the machine's
 * language; that is the trap this avoids.) Arrays keep their order, because in
 * these files array order is data: strip order, payline order.
 */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const entries = Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * The maths hash: every `.json` in the math folder, parsed and re-written
 * canonically, in sorted filename order, each prefixed with its own name.
 *
 * **Parsed, not raw bytes**, because the raw bytes depend on the checkout: git
 * on Windows with `core.autocrlf` turns every `\n` into `\r\n`, and a byte hash
 * would then say the maths changed on a machine where nothing did. The parsed
 * form moves only when a VALUE moves — a strip, a multiplier, a `note`.
 *
 * `note` and `provenance` strings ARE included. They are data in the math
 * folder, and an edit to them is an edit to the data. That is the useful split:
 * a note edit moves the maths hash and not the spin hash, and the test's message
 * then says "the data changed and the machine did not".
 */
export function mathsHash(): string {
  const hash = createHash('sha256');
  const files = readdirSync(MATH_DIR)
    .filter((f) => f.endsWith('.json'))
    .sort();
  for (const name of files) {
    const parsed: unknown = JSON.parse(readFileSync(join(MATH_DIR, name), 'utf8'));
    hash.update(`${name}\n${canonical(parsed)}\n`, 'utf8');
  }
  return hash.digest('hex');
}

/** Both hashes, and how long the spins took. */
export function runGolden(seed: string, spins: number): GoldenRecord & { readonly ms: number } {
  const started = performance.now();
  const s = spinHash(seed, spins);
  const ms = performance.now() - started;
  return { seed, spins, spinHash: s, mathsHash: mathsHash(), ms };
}

/** Where the record lives, beside this file. */
export const GOLDEN_FILE = join(import.meta.dirname, 'golden.json');

/** The committed record, read fresh every time. */
export function readGolden(): GoldenRecord {
  const raw = JSON.parse(readFileSync(GOLDEN_FILE, 'utf8')) as Partial<GoldenRecord>;
  for (const key of ['seed', 'spins', 'spinHash', 'mathsHash'] as const) {
    if (raw[key] === undefined) throw new Error(`golden: ${GOLDEN_FILE} has no '${key}'.`);
  }
  return raw as GoldenRecord;
}

export { GAME_ID };
