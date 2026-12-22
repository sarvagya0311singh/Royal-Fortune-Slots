// games/viking-raid/service/src/spin.ts — ONE ROUND, paid or free: check the
// request, roll five stops, score them, move the feature, answer.
//
// Today: `POST /slot/viking-raid/spin`. Later: nothing structural.
//
// WHAT IT NEVER TOUCHES (§5.2): no session, no balance, no round id. It does not
// know who is playing, and it takes and pays no money. It says what the round cost
// (`totalBet`), what it won (`totalWin`) and whether the next one is free (`next`);
// the platform moves the wallet and believes only what it can check.
//
// A FREE GAME IS A SPIN LIKE ANY OTHER: the same reels, the same scoring, no
// multiplier (GDD D14, D15). Only two things differ, and both are outside the roll:
// the bet is the locked one, and the feature's state moves.

import type { SlotSpinOutcome, SlotSpinRequest } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { evaluateSpin } from '@rfs/math-engine';
import { createLogger } from '@rfs/server-log';

import { DEBUG_ENABLED, DEBUG_ENV, GAME_ID } from './config.js';
import { afterRound, countScatters, readState } from './freeGames.js';
// Type-only: `handler.ts` imports this file for real, so a value import would be a cycle.
import type { ServiceResponse } from './handler.js';
import { DEFINITION, FREE_GAMES, ROWS, STRIPS, WILD } from './math.js';
import type { Rng } from './rng.js';
import { newSeed, SeededRng } from './rng.js';

const log = createLogger(`slot:${GAME_ID}`);

/** One stop per reel, each drawn against ITS OWN strip's length (§8.2): 42, 39, 39, 23 and 23 today, and never a constant here. */
export function rollOffsets(strips: readonly (readonly string[])[], rng: Rng): number[] {
  return strips.map((strip) => rng.nextInt(strip.length));
}

/** A 400 with what was wrong and what to do. The platform releases the round: nothing moves. */
function refuse(error: string, hint: string): ServiceResponse {
  return { status: 400, body: { error, hint } };
}

/**
 * `forcedOffsets` (§8.7), or its refusal. The gate is checked FIRST, so a caller
 * with the gate shut learns nothing about what a valid forced request looks like.
 */
function acceptForced(raw: unknown): number[] | ServiceResponse {
  if (!DEBUG_ENABLED) {
    return refuse(
      `forcedOffsets was sent but this service's debug gate is shut`,
      `Five stops are the entire spin (§8.2), so choosing them is choosing the payout and the free games. ` +
        `The gate opens only with ${DEBUG_ENV} (\`pnpm slot:viking:debug\`). Refused, not quietly rolled.`,
    );
  }
  if (!Array.isArray(raw) || raw.length !== STRIPS.length) {
    return refuse(
      `forcedOffsets is not a list of ${String(STRIPS.length)} stops`,
      'One stop per reel, in reel order. A partial list would leave some reels rolled and some forced.',
    );
  }
  const out: number[] = [];
  for (let reel = 0; reel < raw.length; reel++) {
    const value: unknown = raw[reel];
    const n = STRIPS[reel].length;
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= n) {
      return refuse(
        `forcedOffsets[${String(reel)}] is ${JSON.stringify(value)}, which is not a stop on reel ${String(reel + 1)}`,
        `That reel's strip holds ${String(n)} symbols, so its stops are 0..${String(n - 1)}. The reels have different lengths.`,
      );
    }
    out.push(value);
  }
  return out;
}

/**
 * Answer `POST /slot/viking-raid/spin`. Takes the parsed body and nothing else.
 *
 * `drawSeed` is replaced only by the tests, so that they drive THIS function and
 * not a copy of its insides; everyone else gets a fresh random seed per round.
 */
export function spin(body: unknown, drawSeed: () => string = newSeed): ServiceResponse {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return refuse('the spin request body is not a JSON object', 'POST a SlotSpinRequest: { "schemaVersion": 1, "betLevel": 0 }.');
  }
  const request = body as Partial<Record<keyof SlotSpinRequest, unknown>>;

  if (request.schemaVersion !== SCHEMA_VERSION) {
    return refuse(
      `spin request schemaVersion ${JSON.stringify(request.schemaVersion)} is not this service's ${String(SCHEMA_VERSION)}`,
      'Every payload carries its version (§12.0). A mismatch means the two ends disagree about what the fields mean.',
    );
  }

  // The level is an INDEX, never an amount: the ladder is this service's file, so
  // the price of a round is its answer and never the caller's.
  const levels = DEFINITION.betLevels;
  const level = request.betLevel;
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level >= levels.length) {
    return refuse(
      `betLevel ${JSON.stringify(level)} is not a level on this machine`,
      `betLevel is an index, 0..${String(levels.length - 1)} (coins: ${levels.map((c) => c.toLocaleString('en-US')).join(', ')}).`,
    );
  }

  // -- the request against its state (the owner's Q53 a) ---------------------
  //
  // The platform builds `free` and the level from the `next` THIS service declared,
  // so the two can disagree only through a defect, and a defect must not play a
  // round quietly: not a free one nobody was owed, nor a paid one while free games
  // are waiting.
  const { free: rawFree } = request;
  if (rawFree !== undefined && typeof rawFree !== 'boolean') {
    return refuse(`free is ${JSON.stringify(rawFree)}, not true or false`, 'free is sent only when the platform takes no bet for the round (§19.4).');
  }
  const free = rawFree === true;
  const read = readState(request.state);
  if ('broken' in read) {
    return refuse(
      `the state handed back cannot be used: ${read.broken}`,
      'The state is returned exactly as this service last sent it (§19.4). It is refused, never repaired: it says what a player is owed.',
    );
  }
  const pending = read.feature !== null && read.feature.remaining > 0 ? read.feature : null;
  if (free && pending === null) {
    return refuse('a free round was asked for, but this state holds no free games to play', 'A free round exists only while `next` says so (§19.3).');
  }
  if (!free && pending !== null) {
    return refuse(
      `a paid round was asked for, but ${String(pending.remaining)} free games are waiting to be played`,
      'Pending free games are played first (GDD D29); the last reply declared the next round free.',
    );
  }
  if (pending !== null && level !== pending.betLevel) {
    return refuse(
      `this free game is locked to bet level ${String(pending.betLevel)}, not ${String(level)}`,
      'Free games are played at the bet of the spin that won them (GDD D13).',
    );
  }
  const totalBet = levels[level];

  // -- the stops: forced (§8.7) or rolled from a fresh, recorded seed (§8.6) --
  let reelStops: number[];
  let seed: string | null = null;
  const forced = request.forcedOffsets !== undefined && request.forcedOffsets !== null;
  if (forced) {
    const accepted = acceptForced(request.forcedOffsets);
    if (!Array.isArray(accepted)) return accepted;
    reelStops = accepted;
  } else {
    seed = drawSeed();
    reelStops = rollOffsets(STRIPS, new SeededRng(seed));
  }

  // -- the score -------------------------------------------------------------
  //
  // `scatter` tells the engine that a line it leads pays nothing (the owner's Q49 a).
  const outcome = evaluateSpin({
    strips: STRIPS,
    stops: reelStops,
    rows: ROWS,
    paylines: DEFINITION.paylines,
    paytable: DEFINITION.paytable,
    totalBet,
    wild: WILD,
    scatter: FREE_GAMES.scatter,
  });
  // Counted on the grid the ENGINE scored, so the lines and the scatters are one screen.
  const scatters = countScatters(outcome.grid);
  const { state, next } = afterRound(pending, { betLevel: level, totalBet, totalWin: outcome.totalWin, scatters });

  // §9.1: no total may leave the exact integers. One spin cannot (math.ts's
  // ceiling); a feature has no cap, so its running total is checked. Not a limit on
  // free games: it would take about 1.8 million of them, every one at the ceiling.
  if ('combinedWin' in state && !Number.isSafeInteger(state.combinedWin)) {
    log.error(`[slot:${GAME_ID}] a feature's total left the safe integers (${String(state.combinedWin)}); the round was refused`);
    return { status: 500, body: { error: "this feature's total is past what whole coins can count exactly (§9.1)", hint: 'Nothing was played: the platform releases the round.' } };
  }

  log.rng(
    () =>
      `${seed === null ? 'FORCED, no seed' : `seed ${seed}`} → stops [${reelStops.join(',')}] · level ${String(level)} · ` +
      `${free ? 'FREE' : 'paid'} · ${String(scatters)} scatters · next ${next.kind}` +
      ('remaining' in state ? ` · ${String(state.remaining)} free games left` : ''),
  );

  const answer: SlotSpinOutcome = {
    schemaVersion: SCHEMA_VERSION,
    gameId: GAME_ID,
    betLevel: level,
    totalBet,
    // Always the played level's own gate, on a free round too: the platform decides
    // when to ask it (the owner's Q54 a), and this service never misstates it.
    minPlayerLevel: DEFINITION.minPlayerLevels[level],
    reelStops,
    // THIS round's line wins and nothing more. The feature's totals are in the state.
    totalWin: outcome.totalWin,
    events: outcome.events,
    seed,
    forced,
    state,
    next,
  };
  return { status: 200, body: answer };
}
