// tools/sim/prng.ts — the simulator's SEEDED generator: xoshiro128** (Blackman and Vigna, 2018),
// its state filled by SplitMix64, the seeding the generator's authors recommend.
//
// Today: path (B), the Monte Carlo, draws every reel stop from this, so a run is reproducible from
// its seed alone: the same seed gives the same stops, the same wins and the same report. Later:
// Viking Raid's simulation (VR-2) draws from the same generator.
//
// WHY IT IS NOT A COPY OF THE SLOT SERVICE'S `SeededRng` (sfc32). The owner answered QUESTIONS.md
// Q15 "a": the simulator does not import the service and does not carry a copy of its generator
// (option c, "a second generator free to disagree", was recommended by nobody). The RTP does not
// depend on WHICH uniform generator rolls the stops, only on each stop being uniform over its own
// strip and independent of the others (ARCHITECTURE §8.2). So this is a different, published
// generator, chosen on purpose: if the measured RTP agrees with the exact one, it agrees for a
// reason that has nothing to do with sharing a generator with the thing being measured.
//
// WHY IT DOES NOT LIVE IN packages/: nothing in the product rolls with it. The service's roller is
// the backend's (games/synth-run/service/src/rng.ts) and stays the only one a player meets.

/** Two to the 32nd: the number of distinct outputs of `next32`. */
const TWO_32 = 0x1_0000_0000;

/** Rotate a 32-bit word left by `k` bits. */
function rotl(x: number, k: number): number {
  return (x << k) | (x >>> (32 - k));
}

/**
 * SplitMix64 (Steele, Lea and Flood, 2014), used ONLY to turn one seed into xoshiro's four words.
 * BigInt because it is a 64-bit generator; it runs twice per run, so its speed does not matter.
 */
export class SplitMix64 {
  #x: bigint;

  constructor(seed: bigint) {
    this.#x = BigInt.asUintN(64, seed);
  }

  /** The next 64-bit output, as an unsigned BigInt. The reference algorithm, unmodified. */
  next(): bigint {
    this.#x = BigInt.asUintN(64, this.#x + 0x9e3779b97f4a7c15n);
    let z = this.#x;
    z = BigInt.asUintN(64, (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
    z = BigInt.asUintN(64, (z ^ (z >> 27n)) * 0x94d049bb133111ebn);
    return z ^ (z >> 31n);
  }
}

/**
 * Parse a seed as the command line gives it: a decimal (`20261213`) or hex (`0x1f`) whole number
 * from 0 to 2^64 - 1. A seed that is not one is refused rather than coerced, because a report that
 * names a seed which did not produce it is worse than no seed at all.
 */
export function parseSeed(text: string): bigint {
  if (!/^(0x[0-9a-f]+|[0-9]+)$/i.test(text)) {
    throw new Error(
      `sim: '${text}' is not a seed. A seed is a whole number, decimal (20261213) or hex (0x1f).`,
    );
  }
  const seed = BigInt(text);
  if (seed > (1n << 64n) - 1n) {
    throw new Error(`sim: seed ${text} is larger than 2^64 - 1; SplitMix64 reads 64 bits.`);
  }
  return seed;
}

/** xoshiro128**: 128 bits of state, a 32-bit output, period 2^128 - 1. */
export class Xoshiro128StarStar {
  #s0: number;
  #s1: number;
  #s2: number;
  #s3: number;

  /**
   * From four raw 32-bit state words. Used by the tests to check the generator against its
   * reference outputs; a run uses `fromSeed`. The all-zero state is the one state xoshiro can never
   * leave (it outputs zero forever), so it is refused.
   */
  constructor(state: readonly [number, number, number, number]) {
    const [a, b, c, d] = state.map((w) => w | 0);
    if (a === 0 && b === 0 && c === 0 && d === 0) {
      throw new Error('sim: xoshiro128** cannot start from the all-zero state (it never leaves it).');
    }
    this.#s0 = a;
    this.#s1 = b;
    this.#s2 = c;
    this.#s3 = d;
  }

  /**
   * From a seed: two SplitMix64 outputs, high word first, fill the four state words. SplitMix64
   * never outputs zero twice in a row, so the state is never all zero.
   */
  static fromSeed(seed: bigint): Xoshiro128StarStar {
    const mix = new SplitMix64(seed);
    const x = mix.next();
    const y = mix.next();
    const hi = (v: bigint): number => Number(v >> 32n) | 0;
    const lo = (v: bigint): number => Number(v & 0xffffffffn) | 0;
    return new Xoshiro128StarStar([hi(x), lo(x), hi(y), lo(y)]);
  }

  /** One raw 32-bit output, unsigned. The reference algorithm, unmodified. */
  next32(): number {
    const s1 = this.#s1;
    const result = Math.imul(rotl(Math.imul(s1, 5), 7), 9) >>> 0;
    const t = s1 << 9;
    this.#s2 ^= this.#s0;
    this.#s3 ^= this.#s1;
    this.#s1 ^= this.#s2;
    this.#s0 ^= this.#s3;
    this.#s2 ^= t;
    this.#s3 = rotl(this.#s3, 11);
    return result;
  }

  /**
   * A uniform whole number in [0, maxExclusive). Rejection sampling, NOT `% maxExclusive`: the
   * modulo alone favours the low `2^32 mod n` values, by about one part in 143 million for a
   * 30-symbol strip. Invisible in play, and exactly the bias a simulator must not bring in itself.
   */
  nextInt(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0 || maxExclusive > TWO_32) {
      throw new Error(`sim: nextInt(${String(maxExclusive)}) needs a whole number from 1 to 2^32.`);
    }
    const limit = TWO_32 - (TWO_32 % maxExclusive);
    let x = this.next32();
    while (x >= limit) x = this.next32();
    return x % maxExclusive;
  }
}
