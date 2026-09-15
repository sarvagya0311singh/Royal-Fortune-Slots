// client/src/game/slotConfig.ts — the game screen's config fetch. Step 12.
//
// Today: `fetchSlotConfig(gameId, sessionId)`, called once per entry into a
// game. Later: unchanged in shape. At step 25 the transport under it becomes a
// socket frame, and the change is in `core/http.ts`'s neighbour rather than
// here, because nothing above it knows it is HTTP.
//
// IT LIVES UNDER `game/` AND NOT `core/`, and the test is `lobby/catalog.ts`'s
// one question: does the OTHER screen ever need this? It does not. The lobby
// has no use for a paytable. Compare `core/session.ts`, which is kernel
// precisely because both screens need the same session. Kernel means "more than
// one screen needs it"; a screen folder means "exactly one does".
//
// IT IS A SEPARATE FILE FROM `SlotModel.ts` for the same reason `catalog.ts` is
// separate from the thing that renders a tile: obtaining a payload and holding
// one are different jobs with different reasons to change. The model does not
// know where its config came from, which is what makes it testable with a
// literal and what makes step 25's transport swap invisible to it.
//
// ---------------------------------------------------------------------------
// IT CALLS THE PLATFORM, NOT THE SLOT SERVICE, and that is the owner's ruling.
// ---------------------------------------------------------------------------
//
// §5's diagram is `B → P → S`. The browser talks to :4000; the platform calls
// :4100, adds `balance` from the caller's wallet, and returns the whole of
// §12.1 in ONE response — which is what §6.6 describes. The browser never
// learns the slot service's address. The decisive reason among the four is step
// 25: one site-wide socket carries lobby AND slot traffic, and a browser that
// also spoke to the slot service directly would force a second socket or a
// hybrid at exactly the step that exists to avoid one.
import type { SlotConfig } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { assertSchemaVersion, requestJson } from '../core/http';

/**
 * How many times a config has been ASKED FOR on this page load.
 *
 * SEPARATE FROM `slotModelStats().created`, and the gap between the two is the
 * measurement, not an accident. One entry = one fetch = one model, so the two
 * numbers move together in the happy case. They come apart in exactly two
 * places, and both are things this step is graded on:
 *
 *   • fetches > models  — a request whose continuation was abandoned because
 *     the player left mid-load. That is test H, and the difference is how many
 *     times it happened.
 *   • fetches stuck at 1 over ten entries — a module-level cache. Every
 *     create/destroy counter would still read perfectly.
 *
 * It counts ATTEMPTS, incremented before the request rather than after it, so a
 * failed fetch is counted too — a counter that only rose on success could not
 * distinguish "never asked" from "asked and was refused", which is the
 * distinction the ten-lap run against a dead slot service is about.
 */
let fetches = 0;

/** The count above, for the debug handle and the ten-lap tables. */
export function slotConfigFetchCount(): number {
  return fetches;
}

/**
 * The route, and the one place it is spelled.
 *
 * THE SAME PATH THE SLOT SERVICE ANSWERS. Step 11 chose `/slot/:id/config`
 * partly so the proxy would be a pass-through with nothing to rewrite; the
 * consequence for this file is that a `curl` of :4100 and a `curl` of :4000
 * differ by a header and one field, which makes "is the platform's copy wrong?"
 * a thirty-second question.
 */
function configPath(gameId: string): string {
  return `/slot/${encodeURIComponent(gameId)}/config`;
}

/**
 * The machine, for one player, on entering a game.
 *
 * `sessionId` IS A REQUIRED PARAMETER AND NOT LOOKED UP. This module could
 * import `core/session.ts` and read the current session itself; it does not,
 * because the caller is the only thing that knows whether the session has
 * ARRIVED yet. A hard refresh onto `/dragon-run` mounts the game screen before
 * `POST /session/open` has answered, and a lookup here would find nothing and
 * report a missing session when the truth is "not yet". The screen waits for
 * the session and then calls this; see `GameScreen#boot`.
 *
 * It throws on anything that is not a complete config, and every message names
 * what was asked for. There is NO fallback, NO retry and NO cached copy: a
 * guessed balance or a stale paytable is worse than a failure, because the
 * player would be shown a machine that is not the one the server will pay out
 * against. Recovery is step 23.
 */
export async function fetchSlotConfig(gameId: string, sessionId: string): Promise<SlotConfig> {
  fetches += 1;
  const body = await requestJson<SlotConfig>(configPath(gameId), 'GET', {
    // The platform's `SESSION_HEADER`. Spelled here in the canonical casing;
    // HTTP header names are case-insensitive and Node lowercases what it
    // receives, so this and the service's lowercase constant are one header.
    'X-Session-Id': sessionId,
  });

  // REFUSE A SCHEMA VERSION THIS CLIENT DOES NOT UNDERSTAND, exactly as step
  // 04's session client does and with the same message shape. It matters more
  // here than it did there: the platform deliberately does NOT re-stamp this
  // field with its own constant — it forwards the SLOT service's claim — so
  // this check is what catches a slot service and a client that are out of
  // step, across a proxy that agrees with both.
  assertSchemaVersion(configPath(gameId), body.schemaVersion, SCHEMA_VERSION);

  // THE PAYLOAD MUST BE THE GAME THAT WAS ASKED FOR. The platform already
  // checks this against its upstream, and this is the second line of defence
  // for a different failure: a client that asked for one game and was handed
  // another would render the wrong machine and never know. §12.1 puts `gameId`
  // in the payload for exactly this comparison.
  if (body.gameId !== gameId) {
    throw new Error(
      `slot config: asked for '${gameId}' and the server answered with '${body.gameId}'. ` +
        'The client would be rendering a different machine from the one the server ' +
        'settles against, so it refuses to start.',
    );
  }

  // `balance` is the field the slot service cannot produce and the whole reason
  // the platform proxies. If it is missing, the proxy is not injecting — which
  // is a wiring failure, not a data one, and naming it here saves reading two
  // services to find out why the top bar did not move.
  if (!Number.isInteger(body.balance)) {
    throw new Error(
      `slot config for '${gameId}' arrived without an integer balance (got ` +
        `${String(body.balance)}). The platform proxy is meant to add it from the ` +
        "caller's wallet (§12.1); the slot service cannot know it.",
    );
  }

  return body;
}
