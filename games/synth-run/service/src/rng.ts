// games/synth-run/service/src/rng.ts — ARCHITECTURE §8.6's ten lines.
//
// Today: `Rng`, one implementation (`SeededRng`), and `newSeed()` which draws
// 128 bits from the operating system's CSPRNG. Later: nothing. §8.6 says the
// indirection buys three things "for about ten lines" — reproducible spins for
// debugging, the forced-offsets flag, and step 24's golden hash — and all three
// are served by exactly this much.
//
// ===========================================================================
// §8.6 CONTAINS TWO SENTENCES THAT CANNOT BOTH BE TRUE, AND THIS FILE PICKS.
// ===========================================================================
//
// §8.6, in full:
//
//     interface Rng { nextInt(maxExclusive: number): number }
//
//     Production wraps Node's `crypto.randomInt` — a real CSPRNG, not
//     `Math.random`. A `SeededRng` is injected in tests and in dev debug mode.
//     **Every round records the seed it used.**
//
// **`crypto.randomInt` HAS NO SEED.** It is a thin wrapper over the OS entropy
// pool; there is no value you can record that would make it produce the same
// numbers again. Read literally, sentence two is unsatisfiable given sentence
// one, and a round record would carry either nothing or a decorative field.
//
// The two readings, and what each costs:
//
//   (A) `crypto.randomInt` in production, `SeededRng` only in tests and debug.
//       Honours sentence one exactly. Sentence two becomes false for every
//       production round: nothing recorded reproduces it. A disputed spin — the
//       only reason a casino records anything — is unanswerable, and step 24's
//       golden hash covers only the seeded path, which is to say only the path
//       nobody plays.
//
//   (B) **TAKEN HERE.** Draw a 128-bit seed PER ROUND from `crypto.randomBytes`
//       — still the OS CSPRNG, still not `Math.random` — expand it with a
//       deterministic generator, and record the seed. Sentence two becomes true
//       for every round including production ones. Sentence one is honoured in
//       the way that matters: the unpredictability of a spin is exactly the
//       unpredictability of its seed, which is 128 CSPRNG bits.
//
// (B) is also the shape real gaming RNGs have, and for this reason: an auditor's
// question is never "was it random?" but "show me that this specific spin was
// not tampered with", and only a reproducible round can answer that.
//
// WHAT (B) GIVES UP, stated rather than glossed. Under (A) an attacker who
// somehow learned the entire internal state of the process still cannot predict
// the next spin, because each draw goes back to the kernel. Under (B) the seed
// is drawn from the kernel but then expanded, so an attacker who learns a
// round's seed can reproduce that round's five offsets. **That is not a
// weakness, it is the feature** — the seed IS the record. The real requirement
// is that a seed must not be guessable or derivable from published output, and
// 128 bits from `randomBytes`, drawn fresh per round and never reused, is not.
// What would make (B) dangerous is a seed drawn from a clock, a counter, or a
// short integer, and this file draws none of those.
//
// ===========================================================================
// WHY sfc32 AND NOT `Math.random`
// ===========================================================================
//
// `Math.random` cannot be seeded in V8 at all, which is the whole reason a
// project ever writes one of these. sfc32 is four 32-bit words of state, six
// arithmetic operations per output, passes PractRand to 32 TB, and is short
// enough to read in one sitting — which matters more here than speed, because
// this function is the one a future dispute is settled by. It costs no
// dependency and no build step.
import { randomBytes } from 'node:crypto';

/**
 * §8.6's interface, verbatim.
 *
 * ONE METHOD, and it returns an integer in `[0, maxExclusive)` rather than a
 * float in `[0, 1)`. That is deliberate and it is what makes §8.2 safe: a
 * caller with a float has to write `Math.floor(r * n)`, which is a rounding
 * rule (§8.5 exists so that this game has none) and which is wrong at the top
 * of the range for some n. A caller with `nextInt` cannot make that mistake.
 */
export interface Rng {
  nextInt(maxExclusive: number): number;
}

/**
 * A fresh seed: 128 bits from the operating system's CSPRNG, as 32 hex
 * characters.
 *
 * Hex rather than base64 or a number because it goes into a round record, into
 * a log line and into a `curl` command a human retypes. `Number` could not hold
 * it — 128 bits is far past `Number.MAX_SAFE_INTEGER` — and a shorter seed to
 * make it fit would be trading the one property the seed must have for
 * legibility it does not need.
 */
export function newSeed(): string {
  return randomBytes(16).toString('hex');
}

/**
 * A deterministic generator over a recorded seed. §8.6's `SeededRng`.
 *
 * The same seed always yields the same sequence, which is what makes a round
 * reproducible from its own record, what makes a test able to assert an exact
 * grid, and what step 24's golden hash is a hash OF.
 *
 * **What a seed does NOT pin is the maths.** Replaying a seed against edited
 * reel strips gives different stops, because the stop is `nextInt(strip.length)`
 * and the length is an input. That is a real limit of this record and it is
 * named here rather than discovered later: reproducing a round needs the seed
 * AND the math files it was rolled against. Step 24's hash is where the maths
 * itself gets an identity.
 */
export class SeededRng implements Rng {
  #a: number;
  #b: number;
  #c: number;
  #d: number;

  /**
   * @param seed 32 hex characters, as `newSeed()` produces. Shorter seeds are
   *   accepted and padded so a human can type `SEED=1` while debugging — but
   *   `newSeed()` is what production uses, and the refusal below is what stops
   *   a typo'd seed from becoming a silently different sequence.
   */
  constructor(seed: string) {
    if (!/^[0-9a-f]{1,32}$/i.test(seed)) {
      throw new Error(
        `rng: '${seed}' is not a seed.\n` +
          '  A seed is 1..32 hex characters; newSeed() produces 32 (128 bits). It is recorded\n' +
          '  on the round and is the only thing that can reproduce it, so a seed that is not\n' +
          '  the one that was used is worse than none — it reproduces a DIFFERENT spin and\n' +
          '  looks like an answer.',
      );
    }
    const hex = seed.toLowerCase().padStart(32, '0');
    // Four 32-bit words, most significant first, so the hex string reads in the
    // order the state is laid out and a seed can be compared by eye.
    this.#a = Number.parseInt(hex.slice(0, 8), 16) >>> 0;
    this.#b = Number.parseInt(hex.slice(8, 16), 16) >>> 0;
    this.#c = Number.parseInt(hex.slice(16, 24), 16) >>> 0;
    this.#d = Number.parseInt(hex.slice(24, 32), 16) >>> 0;
    // sfc32's authors specify discarding the first outputs after seeding: the
    // state has not yet mixed, so early outputs correlate with the seed's bits.
    // Twelve is the published figure. Without it, two seeds differing in one
    // hex digit would produce visibly similar first spins — which is exactly
    // the case a human debugging with SEED=1 and SEED=2 would look at.
    for (let i = 0; i < 12; i++) this.#next32();
  }

  /** One raw 32-bit output. sfc32, unmodified. */
  #next32(): number {
    const t = (((this.#a + this.#b) | 0) + this.#d) | 0;
    this.#d = (this.#d + 1) | 0;
    this.#a = this.#b ^ (this.#b >>> 9);
    this.#b = (this.#c + (this.#c << 3)) | 0;
    this.#c = (this.#c << 21) | (this.#c >>> 11);
    this.#c = (this.#c + t) | 0;
    return t >>> 0;
  }

  /**
   * A uniform integer in `[0, maxExclusive)`.
   *
   * **REJECTION SAMPLING, not `% maxExclusive`.** The naive modulo is biased
   * whenever `maxExclusive` does not divide 2³²: the low `2³² mod n` outputs map
   * to one more value each than the rest. For a 30-symbol strip the bias is
   * about one part in 143 million (for step 83's 60- and 40-symbol strips, about
   * one part in 72 million and 107 million; for Synth Run's 17-, 19- and
   * 11-symbol strips since step 86, about one part in 253 million, 226 million
   * and 390 million: 2³² = 252,645,135 × 17 + 1 = 226,050,910 × 19 + 6 =
   * 390,451,572 × 11 + 4) and nobody would ever see it — which is precisely why
   * it would never be found and never be fixed. The loop below discards outputs
   * at or above the largest multiple of `n` that fits, so every value is equally
   * likely, exactly. It runs more than once with probability under 1 in 10⁸ for
   * every one of these lengths: 2³² mod n is 16 for 30, 40 and 60, and 1, 6 and
   * 4 for 17, 19 and 11 (so at most 16 in 2³²).
   *
   * A biased reel is the one defect in a slot machine that is both invisible in
   * play and fatal in audit.
   */
  nextInt(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new Error(
        `rng: nextInt(${String(maxExclusive)}) has no answer.\n` +
          '  The bound is exclusive and must be a positive whole number — for a reel it is\n' +
          "  that reel's own strip length (§8.2), never a shared constant.",
      );
    }
    const limit = 0x1_0000_0000 - (0x1_0000_0000 % maxExclusive);
    let x = this.#next32();
    while (x >= limit) x = this.#next32();
    return x % maxExclusive;
  }
}
