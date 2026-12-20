// client/src/core/net/HttpSpinSource.ts — THE ONE FILE STEP 25 REPLACES.
//
// Today: `SpinSource` over plain HTTP request/response (§7.1's part 1). Later:
// `SocketSpinSource` sits beside it implementing the same interface, `main.ts`
// constructs that instead, and **nothing else in the client changes.** That
// sentence is the whole point of the step this file was built in, and it is
// checkable rather than hopeful — see the grep in `docs/steps/15-the-seam.md`.
//
// ---------------------------------------------------------------------------
// IT IS THE ONLY FILE ABOVE THE SERVICES THAT NAMES A ROUTE OR A METHOD.
// ---------------------------------------------------------------------------
//
// `core/http.ts` knows how to ask and names no route (its own header says so).
// This file names the routes (four since step 23) and the two methods, and
// everything above it is typed against `SpinSource`. `GameScreen` does not know
// it is HTTP; nor does `SlotModel`, nor the scene, nor the reels.
//
// **`fetchSlotConfig` FROM `game/slotConfig.ts` IS NOT CALLED FROM HERE — IT
// WAS MOVED INTO `join` AND THAT FILE WAS DELETED.** Step 15's brief is blunt
// about why: "leaving the old call beside the new one would defeat exactly
// that". A config path reachable without going through the seam is a path that
// does not have to change at step 25, which is how a one-file swap quietly
// becomes a two-file swap. Everything step 12 wrote about WHY the request looks
// like this is kept below, because none of the reasoning changed — only the
// door it is behind.
//
// ---------------------------------------------------------------------------
// IT CALLS THE PLATFORM, NOT THE SLOT SERVICE, and that is the owner's ruling.
// ---------------------------------------------------------------------------
//
// §5's diagram is `B → P → S`. The browser talks to :4000; the platform calls
// :4100, adds `balance` from the caller's wallet, settles the round, and
// answers. The browser never learns the slot service's address. The decisive
// reason among the four step 12 recorded is step 25 itself: one site-wide
// socket carries lobby AND slot traffic, and a browser that also spoke to the
// slot service directly would force a second socket or a hybrid at exactly the
// step that exists to avoid one.
import type { BalanceResponse, RoundStateResponse, SlotConfig, SlotStateResponse, SpinRequest, SpinResult } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';

import { assertSchemaVersion, requestJson } from '../http';
import type { SpinSource } from '../SpinSource';
import { readSlotState } from '../slotState';

/**
 * How many configs and how many spins have been ASKED FOR on this page load.
 *
 * `configs` is step 12's `slotConfigFetchCount`, moved with the fetch it
 * counts. The gap between it and `slotModelStats().created` is the
 * measurement, not an accident — one entry = one join = one model, so the two
 * move together in the happy case and come apart in exactly two places, both
 * of which the ten-lap table is graded on:
 *
 *   • configs > models — a request whose continuation was abandoned because the
 *     player left mid-load.
 *   • configs stuck at 1 over ten entries — a module-level cache. Every
 *     create/destroy counter would still read perfectly.
 *
 * Both count ATTEMPTS, incremented before the request rather than after it, so
 * a failure is counted too: a counter that only rose on success could not tell
 * "never asked" from "asked and was refused", which is the distinction a
 * ten-lap run against a dead service is about.
 *
 * `spins` is new at step 15 and answers the question the button raises — "did
 * one press send one request?" — which is the in-flight guard's whole job.
 */
let configs = 0;
let spins = 0;
/**
 * STEP 22: how many times the client ASKED for its balance (§7.5). It should
 * rise by exactly one per failed spin and by zero per good one — a count that
 * moved on a good spin would be the client doubting a payload it had.
 */
let balanceAsks = 0;
/**
 * STEP 23: how many times recovery asked §7.6's round question. Zero on every
 * good spin; one or more per failed one — more while the platform cannot
 * answer, on `timing.recoveryBackoff`.
 */
let roundQueries = 0;

/** The counts above, for the debug handle and the ten-lap tables. */
export function spinSourceStats(): {
  readonly configs: number;
  readonly spins: number;
  readonly balanceAsks: number;
  readonly roundQueries: number;
} {
  return { configs, spins, balanceAsks, roundQueries };
}

/**
 * The routes, and the one place each is spelled. (Two until step 22 added `/balance`.)
 *
 * THE SAME PATHS THE SLOT SERVICE ANSWERS. Step 11 chose `/slot/:id/config`
 * partly so the proxy would be a pass-through with nothing to rewrite, and step
 * 14 gave `/spin` the same treatment. The consequence for this file is that a
 * `curl` of :4100 and a `curl` of :4000 differ by a header and one field, which
 * makes "is the platform's copy wrong?" a thirty-second question.
 */
function configPath(gameId: string): string {
  return `/slot/${encodeURIComponent(gameId)}/config`;
}
/** STEP 90 (§19.2): `GET /slot/:gameId/state`. */
function statePath(gameId: string): string {
  return `/slot/${encodeURIComponent(gameId)}/state`;
}

function spinPath(gameId: string): string {
  return `/slot/${encodeURIComponent(gameId)}/spin`;
}
/**
 * Step 22's. No game id, because a balance is the session's (§9.4), and no
 * round id, because this is not §7.6's round query — see `SpinSource.balance`.
 */
const BALANCE_PATH = '/balance';
/**
 * Step 14's route, step 23's first client. No game id in the path, because a
 * round is the platform's ledger entry and the slot service has never heard of
 * it (see `services/platform/src/index.ts`). The id is the client's own and may
 * contain anything, so it is percent-encoded.
 */
function roundPath(clientRoundId: string): string {
  return `/round?clientRoundId=${encodeURIComponent(clientRoundId)}`;
}

/**
 * `SpinSource` over HTTP.
 *
 * **IT HOLDS THE SESSION ID AND THE GAME ID IS PASSED PER CALL**, which looks
 * backwards until step 25 is in view. A session is a property of the
 * CONNECTION — at step 25 the socket has already identified itself and there is
 * no id to pass anywhere — so it is constructor state here and vanishes there,
 * without the interface changing. A game id is a property of the CALL and stays
 * a parameter in both.
 *
 * The session arrives as a PROMISE, not a string, for the reason step 12
 * recorded: a hard refresh onto `/synth-run` mounts the game screen before
 * `POST /session/open` has answered, and a source that demanded a resolved id
 * would have to be constructed later than `main.ts` wants to construct it.
 * Awaiting it inside each call is the earliest legal moment and costs a
 * microtask once the session has landed.
 */
export class HttpSpinSource implements SpinSource {
  readonly #session: Promise<{ readonly sessionId: string }>;

  /**
   * Which game this source is currently in, or null.
   *
   * Set by `join`, cleared by `leave`. It is the only state this class holds
   * besides the session, and it exists so that `requestSpin` needs no `gameId`
   * parameter — §7.1's signature is `requestSpin(betLevel, clientRoundId)` and
   * that is not negotiable here. At step 25 the socket's subscription replaces
   * it and the interface still does not change.
   */
  #gameId: string | null = null;

  /**
   * §8.7's dev-only forced offsets, to be attached to the NEXT spin, or null.
   *
   * **IT IS NOT ON THE `SpinSource` INTERFACE, AND THAT IS THE POINT.** §7.1's
   * signature is `requestSpin(betLevel, clientRoundId)`, quoted verbatim in
   * `core/SpinSource.ts`, and a third parameter would change the contract every
   * file above the seam is typed against — to carry a field that exists only
   * for debugging. So it lives on the IMPLEMENTATION, set through
   * `debugForceOffsets` by the console handle `main.ts` installs in dev, and
   * `GameScreen` neither knows nor can reach it.
   *
   * **THE GATE IS STILL THE SERVER'S.** Step 14 put it on the slot service —
   * the only process that can act on the field — and made it refuse loudly when
   * shut. So a client that sends this against a normally-started service gets a
   * 400 saying the gate is shut, which is exactly what should happen; nothing
   * here grants permission, it only asks.
   */
  #forced: readonly number[] | null = null;

  constructor(session: Promise<{ readonly sessionId: string }>) {
    this.#session = session;
  }

  /**
   * Enter a slot. **This is step 12's `fetchSlotConfig`, unchanged in substance.**
   *
   * It throws on anything that is not a complete config, and every message
   * names what was asked for. There is NO fallback, NO retry and NO cached
   * copy: a guessed balance or a stale paytable is worse than a failure,
   * because the player would be shown a machine that is not the one the server
   * will pay out against. Recovery is step 23.
   */
  async join(gameId: string): Promise<SlotConfig> {
    configs += 1;
    const { sessionId } = await this.#session;
    const path = configPath(gameId);
    const body = await requestJson<SlotConfig>(path, 'GET', sessionHeader(sessionId));

    // REFUSE A SCHEMA VERSION THIS CLIENT DOES NOT UNDERSTAND. It matters more
    // here than on `/session/open`: the platform deliberately does NOT re-stamp
    // this field with its own constant — it forwards the SLOT service's claim —
    // so this check is what catches a slot service and a client that are out of
    // step, across a proxy that agrees with both.
    assertSchemaVersion(path, body.schemaVersion, SCHEMA_VERSION);

    // THE PAYLOAD MUST BE THE GAME THAT WAS ASKED FOR. The platform already
    // checks this against its upstream; this is the second line of defence for
    // a different failure. A client that asked for one game and was handed
    // another would render the wrong machine and never know.
    if (body.gameId !== gameId) {
      throw new Error(
        `slot config: asked for '${gameId}' and the server answered with '${body.gameId}'. ` +
          'The client would be rendering a different machine from the one the server ' +
          'settles against, so it refuses to start.',
      );
    }

    // `balance` is the field the slot service cannot produce and the whole
    // reason the platform proxies. If it is missing, the proxy is not
    // injecting — a wiring failure, not a data one, and naming it here saves
    // reading two services to find out why the top bar did not move.
    if (!Number.isInteger(body.balance)) {
      throw new Error(
        `slot config for '${gameId}' arrived without an integer balance (got ` +
          `${String(body.balance)}). The platform proxy is meant to add it from the ` +
          "caller's wallet (§12.1); the slot service cannot know it.",
      );
    }

    // ENTERED. Recorded AFTER every check, so a config that was refused leaves
    // this source outside the game rather than half inside one — the same rule
    // `GameScreen` applies to the model ("a screen that refuses to render holds
    // no machine"), one layer down.
    this.#gameId = gameId;
    return body;
  }

  /**
   * Ask for one spin.
   *
   * **THE CLIENT COMPUTES NOTHING HERE.** It sends a level index and an id; it
   * receives five stops, a win, two balances and a list of events. There is no
   * arithmetic on money anywhere in this file and no evaluation of anything —
   * §12.3's line and §9.4's both, and this is the request that would be the
   * tempting place to break them.
   *
   * `schemaVersion` rides on the REQUEST too, from step 14: §12.0's argument is
   * symmetrical, and an old client sending a field a new server reads
   * differently is exactly as bad as the reverse. The platform refuses a
   * mismatch with a 400 naming both numbers.
   */
  /** STEP 90 (§19.2): the player's state in a game, on entry. See `SpinSource.state`. */
  async state(gameId: string): Promise<SlotStateResponse> {
    const { sessionId } = await this.#session;
    return readSlotState(gameId, () => requestJson<SlotStateResponse>(statePath(gameId), 'GET', sessionHeader(sessionId)));
  }

  async requestSpin(betLevel: number, clientRoundId: string, abandon?: AbortSignal): Promise<SpinResult> {
    spins += 1;
    const { sessionId } = await this.#session;
    const gameId = this.#gameId;
    if (gameId === null) {
      // Reachable only by calling `requestSpin` before `join`, which the screen
      // cannot do — the button does not exist until the config has landed. It
      // is named rather than left as a `null` deref because at step 25 `join`
      // is what establishes the subscription, and "spin before join" becomes a
      // real protocol error there rather than an impossible one.
      throw new Error(
        'spin source: requestSpin was called before join. A spin belongs to a game, and ' +
          'this source has not entered one.',
      );
    }
    const path = spinPath(gameId);
    // ONE-SHOT: read and cleared together, so the next spin is ordinary.
    const forced = this.#forced;
    this.#forced = null;
    const request: SpinRequest = {
      schemaVersion: SCHEMA_VERSION,
      clientRoundId,
      betLevel,
      ...(forced === null ? {} : { forcedOffsets: forced }),
    };
    const body = await requestJson<SpinResult>(
      path,
      'POST',
      sessionHeader(sessionId),
      request,
      // Step 23: the watchdog's abandon signal, straight to `fetch`.
      abandon,
    );

    assertSchemaVersion(path, body.schemaVersion, SCHEMA_VERSION);

    // THE PAYLOAD MUST DESCRIBE A SPIN. Five stops is §8.2's "this array is the
    // entire spin", and the grid on screen is built from it — so a payload
    // without them is a payload the reels cannot be set from, and finding that
    // out here names the server rather than throwing inside `SlotModel.gridAt`
    // with a message about reel counts.
    if (!Array.isArray(body.reelStops)) {
      throw new Error(
        `spin: ${path} answered without reelStops. §12.2 carries one offset per reel, and ` +
          'the grid on screen is rendered from them.',
      );
    }
    if (!Number.isInteger(body.balance)) {
      throw new Error(
        `spin: ${path} answered without an integer balance (got ${String(body.balance)}). ` +
          '§9.1: money is whole coins, and the client performs no arithmetic on it (§7.5).',
      );
    }

    return body;
  }

  /**
   * §8.7's reproducer, for the console. **DEV AFFORDANCE, NOT PART OF THE SEAM.**
   *
   * Sets the offsets the next `requestSpin` will ASK the server to use, or
   * clears them with `null`. It is one-shot: the field is cleared as the
   * request is built, so a forced spin is followed by an ordinary one unless it
   * is set again. That is deliberate — a sticky force is how somebody spends an
   * afternoon wondering why the reels never move.
   */
  debugForceOffsets(offsets: readonly number[] | null): void {
    this.#forced = offsets;
  }

  /**
   * §7.5's ask — `GET /balance`. Step 22.
   *
   * It does not need `join` first, unlike `requestSpin`: a balance is the
   * session's, and a player who has left every game still has one. It checks
   * the version and that the number is a whole one, the same two checks every
   * other answer this file reads gets, because this number goes straight into
   * the model and the model rejects a fraction (`TopBarModel.balance`).
   */
  async balance(): Promise<number> {
    balanceAsks += 1;
    const { sessionId } = await this.#session;
    const body = await requestJson<BalanceResponse>(BALANCE_PATH, 'GET', sessionHeader(sessionId));
    assertSchemaVersion(BALANCE_PATH, body.schemaVersion, SCHEMA_VERSION);
    if (!Number.isInteger(body.balance)) {
      throw new Error(
        `balance: ${BALANCE_PATH} answered without an integer balance (got ${String(body.balance)}). ` +
          '§9.1: money is whole coins.',
      );
    }
    return body.balance;
  }

  /**
   * §7.6's round question — `GET /round?clientRoundId=`. Step 23.
   *
   * Like `balance()` it needs no `join`: a round belongs to the session, and
   * recovery must still be able to ask after the game that sent it has been
   * left. Checked the way every answer is — the version, the state being one of
   * the three the contract names, and a whole-number balance — because a
   * malformed answer here would land the reels on nothing or return money that
   * was never counted.
   */
  async roundState(clientRoundId: string, abandon?: AbortSignal): Promise<RoundStateResponse> {
    roundQueries += 1;
    const { sessionId } = await this.#session;
    const path = roundPath(clientRoundId);
    const body = await requestJson<RoundStateResponse>(path, 'GET', sessionHeader(sessionId), undefined, abandon);
    assertSchemaVersion(path, body.schemaVersion, SCHEMA_VERSION);
    const state: string = body.state;
    if (state !== 'SETTLED' && state !== 'OPEN' && state !== 'UNKNOWN') {
      throw new Error(`round: ${path} answered with state ${JSON.stringify(state)}, which §7.6 does not name.`);
    }
    if (!Number.isInteger(body.balance)) {
      throw new Error(`round: ${path} answered without an integer balance (got ${String(body.balance)}).`);
    }
    if (body.state === 'SETTLED' && !Array.isArray(body.result.reelStops)) {
      throw new Error(`round: ${path} said SETTLED with no reelStops to land on.`);
    }
    // (STEP 29 removed step 27's `sameSession` check: every round the query can
    // find is this player's and settled into this player's wallet, so there is
    // no "whose wallet" left to ask.)
    return body;
  }

  /**
   * Leave a slot. **Over HTTP this does nothing, on purpose.**
   *
   * There is no connection to close — part 1 is request/response, so leaving a
   * game is not an event any server can observe. It is called by
   * `GameScreen.teardown` anyway, because part 2's `SocketSpinSource` needs the
   * call site to already exist: §7.1's claim is that the swap touches ONE file,
   * and a `leave` introduced at step 25 would mean swapping the implementation
   * *and* adding a caller. See `SpinSource.leave` for the argument in full.
   *
   * It DOES clear `#gameId`, which is the one thing it can honestly do: a
   * source that still believed it was in a game after the screen was torn down
   * would answer `requestSpin` for a screen that is gone.
   */
  leave(gameId: string): Promise<void> {
    if (this.#gameId === gameId) this.#gameId = null;
    return Promise.resolve();
  }

}

/**
 * The platform's `SESSION_HEADER`, spelled once.
 *
 * Canonical casing here; HTTP header names are case-insensitive and Node
 * lowercases what it receives, so this and the service's lowercase constant are
 * one header. It is NOT attached by `core/http.ts` to every request — see that
 * file's note: a transport that silently authenticates makes it impossible to
 * tell by reading a caller whether a route is per-player or public, and
 * `/games` genuinely is public.
 */
function sessionHeader(sessionId: string): Readonly<Record<string, string>> {
  return { 'X-Session-Id': sessionId };
}
