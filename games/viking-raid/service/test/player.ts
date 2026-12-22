// games/viking-raid/service/test/player.ts — THE PLATFORM'S PART, for the tests: one
// player's rounds, each reply's state and declaration threaded into the next request.
//
// Today: the golden, the parity test and the edge cases all play through it. Later:
// unchanged unless §19.3 changes what the platform sends.
//
// WHY ONE HELPER: the service is stateless, so a feature exists only when somebody
// carries the state. Three tests carrying it three ways would be three platforms.
// It builds a request exactly as services/platform/src/slot/spinProxy.ts does:
// `free` only when true, `state` only when there is one, and the LOCKED level on a
// free round whatever the caller asked for.
//
// It imports no service module (only types), so each test decides when, and with
// which environment, the service is loaded.

import type { NextRound, SlotSpinOutcome } from '@rfs/contracts';

import type { FeatureState, GameState } from '../dist/freeGames.js';
import type { spin as serviceSpin } from '../dist/spin.js';

/** An outcome of THIS service: `state` and `next` are always there. */
export type Outcome = Omit<SlotSpinOutcome, 'state' | 'next'> & { readonly state: GameState; readonly next: NextRound };

/** The state as a feature, or a throw: for a test that expects one. */
export function featureOf(out: Outcome): FeatureState {
  if (!('remaining' in out.state)) throw new Error(`expected a feature in the state, found ${JSON.stringify(out.state)}`);
  return out.state as FeatureState;
}

/**
 * JSON there and back, as the wire and the database do it: a value JSON cannot carry
 * (an `undefined`, a NaN) shows here and not first in production.
 */
const overTheWire = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export class Player {
  /** The stored state; `undefined` until the first reply, like a player with no row. */
  state: unknown = undefined;
  next: NextRound = { kind: 'paid' };
  readonly #spin: typeof serviceSpin;
  readonly #drawSeed: (() => string) | undefined;

  constructor(spin: typeof serviceSpin, drawSeed?: () => string) {
    this.#spin = spin;
    this.#drawSeed = drawSeed;
  }

  get owedAFreeRound(): boolean {
    return this.next.kind === 'free';
  }

  /** The request the platform would send now. `betLevel` is what the client asked for. */
  request(betLevel: number, stops?: readonly number[]): Record<string, unknown> {
    return {
      schemaVersion: 1,
      betLevel: this.next.kind === 'free' ? this.next.betLevel : betLevel,
      ...(stops === undefined ? {} : { forcedOffsets: [...stops] }),
      ...(this.next.kind === 'free' ? { free: true } : {}),
      ...(this.state === undefined ? {} : { state: this.state }),
    };
  }

  /** Play one round and keep what came back. Throws on anything but a 200. */
  play(betLevel: number, stops?: readonly number[]): Outcome {
    const request = overTheWire(this.request(betLevel, stops));
    const response = this.#drawSeed === undefined ? this.#spin(request) : this.#spin(request, this.#drawSeed);
    if (response.status !== 200) {
      throw new Error(`the service refused ${JSON.stringify(request)}: ${String(response.status)} ${JSON.stringify(response.body)}`);
    }
    const out = overTheWire(response.body) as Outcome;
    this.state = out.state;
    this.next = out.next;
    return out;
  }
}
