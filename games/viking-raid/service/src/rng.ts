// games/viking-raid/service/src/rng.ts — where a spin's randomness comes from
// (ARCHITECTURE §8.6).
//
// Today: `newSeed()` draws 128 bits from the operating system for each round, and
// `SeededRng` expands that seed into the five stops. Later: unchanged.
//
// WHY A SEED PER ROUND: the seed is recorded with the round, so any spin, paid or
// free, can be replayed from its own record (against the same maths). A free game
// is a round like any other and has its own seed.
//
// WHY A COPY OF SYNTH RUN'S GENERATOR AND NOT AN IMPORT: no game may import
// another (eslint's tier rule), and it cannot live in @rfs/math-engine, which the
// browser imports and which must not reach `node:crypto`. The algorithm (sfc32) is
// the same on purpose: one generator to audit, not two.

import { randomBytes } from 'node:crypto';

/** §8.6's interface: a whole number in [0, maxExclusive). No floats, so no caller rounds one. */
export interface Rng {
  nextInt(maxExclusive: number): number;
}

/** A fresh seed: 128 bits from the operating system's CSPRNG, as 32 hex characters. */
export function newSeed(): string {
  return randomBytes(16).toString('hex');
}

/** sfc32 over a recorded seed: the same seed always gives the same sequence. */
export class SeededRng implements Rng {
  #a: number;
  #b: number;
  #c: number;
  #d: number;

  /** @param seed 1 to 32 hex characters; `newSeed()` gives 32. Anything else is refused, not coerced. */
  constructor(seed: string) {
    if (!/^[0-9a-f]{1,32}$/i.test(seed)) {
      throw new Error(
        `rng: '${seed}' is not a seed. A seed is 1..32 hex characters; it is recorded on the round and is\n` +
          '  the only thing that can replay it, so a wrong one must not become a different sequence.',
      );
    }
    const hex = seed.toLowerCase().padStart(32, '0');
    this.#a = Number.parseInt(hex.slice(0, 8), 16) >>> 0;
    this.#b = Number.parseInt(hex.slice(8, 16), 16) >>> 0;
    this.#c = Number.parseInt(hex.slice(16, 24), 16) >>> 0;
    this.#d = Number.parseInt(hex.slice(24, 32), 16) >>> 0;
    // The first outputs still resemble the seed; sfc32's author discards twelve.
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
   * A uniform whole number in [0, maxExclusive). REJECTION SAMPLING, not a bare
   * `%`, which would favour the low stops of any strip whose length does not divide
   * 2³² (every strip in this game).
   */
  nextInt(maxExclusive: number): number {
    if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
      throw new Error(`rng: nextInt(${String(maxExclusive)}) needs a whole number above 0: a reel's own strip length (§8.2).`);
    }
    const limit = 0x1_0000_0000 - (0x1_0000_0000 % maxExclusive);
    let x = this.#next32();
    while (x >= limit) x = this.#next32();
    return x % maxExclusive;
  }
}
