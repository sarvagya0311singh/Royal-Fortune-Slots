// client/src/core/net/SocketSpinSource.ts — `SpinSource` OVER THE SITE-WIDE SOCKET (step 25).
//
// Today: the same five methods `HttpSpinSource` implements, asking the same
// questions with the same payloads, as frames on `Socket` instead of fetches.
// It checks every reply exactly as the HTTP source does, and it holds the
// session promise for the same reason (it waits for the session to exist
// before asking anything that needs one) — but it never SENDS the session id:
// the socket's first frame bound it to the connection. Later: unchanged by step
// 26; step 27's resume asks its question through the same `roundState`.
//
// **THIS IS ROW 25's "ONE FILE".** `main.ts` mounts it or `HttpSpinSource`, on
// one line; nothing typed against `SpinSource` can tell which.
//
// **WHAT IT DOES NOT HAVE THAT THE HTTP SOURCE HAS: a session header, a URL,
// a method.** What it has that the HTTP source does not: nothing. Every check
// below is the HTTP source's check, word for word where the words allow. The
// duplication is real and named (step 25's debt list): the checks belong AT the
// seam rather than inside each transport, and moving them means editing
// `HttpSpinSource.ts`, one of step 23's files, which this step does not touch.
import type { RoundStateResponse, SlotConfig, SlotStateResponse, SpinRequest, SpinResult } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

import { assertSchemaVersion } from '../http';
import { log, rid } from '../log';
import { describeNoReply } from '../netSummary';
import type { SpinSource } from '../SpinSource';
import { readSlotState } from '../slotState';
import type { Socket } from './Socket';

// Page-load counters, the HTTP source's four. **NOT what `window.slotStats()`
// reads**: `GameScreen` imports its counters from `HttpSpinSource.ts` by name —
// a leak through the seam, step 25's new debt — so over the socket those read
// 0 and these are the real ones (`window.net.sourceStats()` in `main.ts`).
let configs = 0;
let spins = 0;
let balanceAsks = 0;
let roundQueries = 0;

export function socketSpinSourceStats(): {
  readonly configs: number;
  readonly spins: number;
  readonly balanceAsks: number;
  readonly roundQueries: number;
} {
  return { configs, spins, balanceAsks, roundQueries };
}

export class SocketSpinSource implements SpinSource {
  readonly #socket: Socket;
  /**
   * THE CURRENT session, awaited and never read for its id — see the header.
   * A GETTER since step 26: RECONNECT opens a new session, and a source holding
   * the page load's promise would wait on a session that no longer exists (or,
   * if the page loaded with the platform down, on a rejection for ever).
   */
  readonly #session: () => Promise<unknown>;
  #gameId: string | null = null;
  /** §8.7's one-shot forced offsets — the HTTP source's debug affordance, on the implementation, not the interface. */
  #forced: readonly number[] | null = null;

  constructor(socket: Socket, session: () => Promise<unknown>) {
    this.#socket = socket;
    this.#session = session;
  }

  async join(gameId: string): Promise<SlotConfig> {
    configs += 1;
    await this.#session();
    const body = (await this.#socket.request('slot.config', { gameId })) as SlotConfig;
    assertSchemaVersion('slot.config', body.schemaVersion, SCHEMA_VERSION);
    if (body.gameId !== gameId) {
      throw new Error(
        `slot config: asked for '${gameId}' and the server answered with '${body.gameId}'. ` +
          'The client would be rendering a different machine from the one the server ' +
          'settles against, so it refuses to start.',
      );
    }
    if (!Number.isInteger(body.balance)) {
      throw new Error(
        `slot config for '${gameId}' arrived without an integer balance (got ` +
          `${String(body.balance)}). The platform proxy is meant to add it from the ` +
          "caller's wallet (§12.1); the slot service cannot know it.",
      );
    }
    this.#gameId = gameId;
    return body;
  }

  /** STEP 90 (§19.2): the player's state in a game, as one `slot.state` frame. See `SpinSource.state`. */
  async state(gameId: string): Promise<SlotStateResponse> {
    await this.#session();
    return readSlotState(gameId, () => this.#socket.request('slot.state', { gameId }));
  }

  /**
   * One spin, as one `slot.spin` frame.
   *
   * **DEBT 51's RULING: A PRESS DOES NOT SURVIVE ITS SCREEN UNLESS ITS FRAME HAS
   * ALREADY GONE.** The game it is for is read at the CALL; after the session
   * wait (a microtask even when the session is long open), if `leave` has run
   * for that game in between, NOTHING IS SENT and the promise rejects. A frame
   * already written is not recalled — it cannot be, and §7.4 makes it safe: the
   * round settles, and the left screen's continuation hands its balance to the
   * bar (step 22). The argument for not sending: the player would be charged
   * for a round nobody will watch, and every such round is one more late reply
   * with no ordering (debt 45). The HTTP source reaches the same outcome by
   * accident (it throws "called before join"); this one says why.
   */
  async requestSpin(betLevel: number, clientRoundId: string, abandon?: AbortSignal): Promise<SpinResult> {
    spins += 1;
    const gameId = this.#gameId;
    await this.#session();
    if (gameId === null) {
      throw new Error(
        'spin source: requestSpin was called before join. A spin belongs to a game, and ' +
          'this source has not entered one.',
      );
    }
    if (this.#gameId !== gameId) {
      if (import.meta.env.DEV) log.net(() => describeNoReply('WS', 'slot.spin', { clientRoundId }, 0, false, `NOT SENT — '${gameId}' was left in the same turn as the press (debt 51: a press does not survive its screen unless its frame has gone)`));
      throw new Error(
        `spin source: '${gameId}' was left before spin [${rid(clientRoundId)}] was sent, so it was NOT sent ` +
          '(debt 51: a press does not survive its screen unless its frame has already gone). ' +
          'Nothing reached the server; nothing was debited.',
      );
    }
    const forced = this.#forced;
    this.#forced = null;
    const request: SpinRequest & { readonly gameId: string } = {
      gameId,
      schemaVersion: SCHEMA_VERSION,
      clientRoundId,
      betLevel,
      ...(forced === null ? {} : { forcedOffsets: forced }),
    };
    const body = (await this.#socket.request('slot.spin', request, abandon)) as SpinResult;
    assertSchemaVersion('slot.spin', body.schemaVersion, SCHEMA_VERSION);
    if (!Array.isArray(body.reelStops)) {
      throw new Error(
        'spin: slot.spin answered without reelStops. §12.2 carries one offset per reel, and ' +
          'the grid on screen is rendered from them.',
      );
    }
    if (!Number.isInteger(body.balance)) {
      throw new Error(
        `spin: slot.spin answered without an integer balance (got ${String(body.balance)}). ` +
          '§9.1: money is whole coins, and the client performs no arithmetic on it (§7.5).',
      );
    }
    return body;
  }

  /** §8.7, one-shot, DEV only via `window.spinSource`. See `HttpSpinSource.debugForceOffsets`. */
  debugForceOffsets(offsets: readonly number[] | null): void {
    this.#forced = offsets;
  }

  async balance(): Promise<number> {
    balanceAsks += 1;
    await this.#session();
    const body = (await this.#socket.request('balance', {})) as { schemaVersion: number; balance: number };
    assertSchemaVersion('balance', body.schemaVersion, SCHEMA_VERSION);
    if (!Number.isInteger(body.balance)) {
      throw new Error(`balance: the balance frame answered without an integer balance (got ${String(body.balance)}). §9.1: money is whole coins.`);
    }
    return body.balance;
  }

  async roundState(clientRoundId: string, abandon?: AbortSignal): Promise<RoundStateResponse> {
    roundQueries += 1;
    await this.#session();
    const body = (await this.#socket.request('round', { clientRoundId }, abandon)) as RoundStateResponse;
    assertSchemaVersion('round', body.schemaVersion, SCHEMA_VERSION);
    const state: string = body.state;
    if (state !== 'SETTLED' && state !== 'OPEN' && state !== 'UNKNOWN') {
      throw new Error(`round: the round frame answered with state ${JSON.stringify(state)}, which §7.6 does not name.`);
    }
    if (!Number.isInteger(body.balance)) {
      throw new Error(`round: the round frame answered without an integer balance (got ${String(body.balance)}).`);
    }
    if (body.state === 'SETTLED' && !Array.isArray(body.result.reelStops)) {
      throw new Error('round: the round frame said SETTLED with no reelStops to land on.');
    }
    // (STEP 29 removed step 27's `sameSession` check, as in the HTTP source.)
    return body;
  }

  /**
   * §7.1's third verb. **Still sends nothing, and that is the step's finding.**
   * Step 15 kept the call site for "`SocketSpinSource` needs somewhere to close
   * its subscription" — but nothing is pushed in step 25 (ruling 2), so there is
   * no subscription to close and no frame for "I left" among the six questions.
   * What it does is the HTTP source's one honest thing, and debt 51's door: a
   * spin not yet sent for this game will not be sent.
   */
  leave(gameId: string): Promise<void> {
    if (this.#gameId === gameId) this.#gameId = null;
    return Promise.resolve();
  }
}
