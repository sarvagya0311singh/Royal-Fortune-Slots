// games/synth-run/service/src/spin.ts — THE ROLL AND THE SCORE. §5.2's whole
// job in one function: "given a bet level and the game's maths, it rolls five
// offsets and evaluates the result."
//
// Today: `POST /slot/synth-run/spin` — validate, roll (or accept §8.7's forced
// offsets), evaluate, answer. Later: nothing structural. Step 19 onward leans on
// the forced-offsets path constantly. Step 24 packages this function as a Lambda
// with its behaviour unchanged, and gave it one defaulted parameter — the seed
// source — so the golden test can drive it (see `spin` below).
//
// ---------------------------------------------------------------------------
// WHAT THIS FILE DOES **NOT** TOUCH, and why the list is the design (§5.2)
// ---------------------------------------------------------------------------
//
//   no session          it is never told whose spin this is
//   no balance          it cannot debit, credit or read one
//   no round id         the round is the platform's ledger entry, not the maths'
//   no idempotency      it has no memory, so it cannot recognise a repeat —
//                       which is exactly why the PLATFORM must, and why a second
//                       call here with the same everything is a second spin
//
// All five belong to `services/platform`. The separation is what makes the
// golden-hash test possible (§13 row 24) and the phase-2 simulation possible: a
// hundred million spins is a loop around this function with no server running.
//
// ---------------------------------------------------------------------------
// STEP 10'S BOUNDARY IS UNCHANGED: THE ENGINE STILL RECEIVES STOPS.
// ---------------------------------------------------------------------------
//
// `@rfs/math-engine` does not roll and has never held an `Rng`. It takes
// `stops` and returns a score. The roller lives here, above it, so that the
// engine stays a pure function of its arguments — which is what lets a test
// hand it a hand-drawn grid, and what lets step 24 hash it.
//
// That is also why the RNG is in this package rather than in
// `packages/math-engine`: **the client imports the engine** (step 13's
// `SlotModel.gridAt` calls `window()`), and `node:crypto` in a package Vite
// bundles is a browser build failure at best and a fake `Math.random` shim at
// worst. The seam is not decorative — it is load-bearing in two directions.

import type { LineWinEvent, SlotSpinOutcome, SlotSpinRequest } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { evaluateSpin } from '@rfs/math-engine';

import { DEBUG_ENABLED, DEBUG_ENV, GAME_ID } from './config.js';
// TYPE-ONLY, so there is no module cycle at runtime — `handler.ts` imports this
// file for real, this file imports only its shape. The alternative was to
// redeclare `{status, body}` here, which is a second spelling of one contract.
import type { ServiceResponse } from './handler.js';
import { DEFINITION, ROWS, STRIPS, WILD } from './math.js';
import type { Rng } from './rng.js';
import { newSeed, SeededRng } from './rng.js';
// THE `rng` CHANNEL (logging pass): the seed and the stops it produced — or the
// forced stops — once per spin. The platform's `round` line prints the same seed
// and stops beside the clientRoundId, which is how the two terminals pair.
import { createLogger } from '@rfs/server-log';

const log = createLogger(`slot:${GAME_ID}`);

/**
 * Roll one offset per reel.
 *
 * **§8.2 AT THE ROLL: each offset is drawn against ITS OWN reel's `n`.** The
 * bound is `strip.length` read from the strip being rolled, inside the loop —
 * there is no `STRIP_LENGTH` in this file, no `reelCount × 30`, and no bound
 * hoisted out of the loop. §8.1 said the five strips were 30 long and need not
 * stay that way ("that is where volatility gets tuned, one reel at a time"); at
 * step 83 (SR-2) they became 30, 60, 60, 40 and 40, and since step 86 (SR-3) they
 * are 17, 19, 19, 11 and 11; this line did not change for either. A shared
 * bound would not fail loudly when they diverge: it would quietly draw a stop
 * that is legal on reel 1 and out of range on a shorter reel 4, or — worse —
 * never draw the last few positions of a longer one, which is a
 * silently biased reel.
 *
 * `@rfs/math-engine`'s `window()` validates the same thing again on the way in.
 * Two checks, deliberately: this one is the ROLLER refusing to produce an
 * impossible stop, that one is the ENGINE refusing to consume one. A forced
 * offset arrives having passed only the second.
 */
export function rollOffsets(strips: readonly (readonly string[])[], rng: Rng): number[] {
  return strips.map((strip) => rng.nextInt(strip.length));
}

/** A 400 with a sentence and a hint. Every refusal in this file has both. */
function refuse(error: string, hint: string): ServiceResponse {
  return { status: 400, body: { error, hint } };
}

/**
 * Validate `forcedOffsets` (§8.7) against the gate and against the strips.
 *
 * Returns the offsets, or a `ServiceResponse` that is the refusal. The gate is
 * checked FIRST, before the shape: a caller with the gate shut must not be able
 * to use the validity messages as an oracle for what a valid forced request
 * looks like, and there is no reason to tell someone their forbidden request is
 * also malformed.
 */
function acceptForced(raw: unknown): number[] | ServiceResponse {
  if (!DEBUG_ENABLED) {
    return refuse(
      `forcedOffsets was sent but this service's debug gate is shut`,
      `§8.7's forcedOffsets chooses the reel stops, and five offsets ARE the entire spin (§8.2) — ` +
        `so a caller who can set them can choose their own payout. It is off unless ${DEBUG_ENV} ` +
        `is set in this process's environment. Start the service with \`pnpm slot:debug\` to open ` +
        `it. The request was REFUSED rather than silently rolled, so that a forgotten flag cannot ` +
        `look like a broken roller.`,
    );
  }
  if (!Array.isArray(raw)) {
    return refuse(
      'forcedOffsets is not an array',
      `It is one offset per reel, in reel order — ${String(STRIPS.length)} numbers for this game.`,
    );
  }
  if (raw.length !== STRIPS.length) {
    return refuse(
      `forcedOffsets has ${String(raw.length)} entries; this machine has ${String(STRIPS.length)} reels`,
      'One offset per reel (§8.2). A partial list would leave some reels rolled and some forced, ' +
        'which reproduces nothing and is the worst of both.',
    );
  }
  const out: number[] = [];
  for (let reel = 0; reel < raw.length; reel++) {
    const value: unknown = raw[reel];
    const n = STRIPS[reel].length;
    // §8.2 AGAIN, on the forced path: validated against THIS reel's own n.
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value >= n) {
      return refuse(
        `forcedOffsets[${String(reel)}] is ${JSON.stringify(value)}, which is not a stop on reel ${String(reel + 1)}`,
        `That reel's strip holds ${String(n)} symbols, so its stops are 0..${String(n - 1)}. ` +
          '§8.2: "an offset is only meaningful next to its own reel — validate each against that ' +
          `reel's own n, never a shared constant." Reels may hold different lengths, so a stop ` +
          'that is legal on one can be illegal here.',
      );
    }
    out.push(value);
  }
  return out;
}

/**
 * Answer `POST /slot/<gameId>/spin`.
 *
 * Takes the PARSED body and nothing else — no headers, no socket, no session.
 * Returns `{status, body}`, the same seam `handler.ts` draws for the config
 * route: this file decides WHAT, the wrapper decides how it travels.
 *
 * **The maths it reads is the module-scope constant loaded at startup.** §5's
 * `M -.->|read at load| S`: the maths a round was evaluated against must not be
 * able to change halfway through a round, and nothing here opens a file.
 *
 * **`drawSeed` (step 24) is the one thing a caller may replace, and only the
 * golden test does.** It defaults to `newSeed` — 128 CSPRNG bits — so the
 * handler, the HTTP wrapper and the Lambda adapter all call `spin(body)` and
 * get production behaviour unchanged. The golden test passes seeds derived from
 * its own recorded seed, which lets it drive THIS function 100,000 times rather
 * than a copy of its insides: the validation, the per-round `SeededRng`, the
 * roll, the `evaluateSpin` wiring and the outcome assembly are then all inside
 * the hash. A golden that re-composed `rollOffsets` + `evaluateSpin` itself
 * would not notice this function wiring them wrongly — passing `ROWS` for the
 * wrong thing, say — which is exactly "changing reel code" (§13 row 24).
 *
 * A seed source, not an `Rng`: the round record carries a SEED (§8.6), so the
 * thing being replaced is where the seed comes from, and everything after it is
 * the production path.
 */
export function spin(body: unknown, drawSeed: () => string = newSeed): ServiceResponse {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return refuse(
      'the spin request body is not a JSON object',
      'POST a SlotSpinRequest: { "schemaVersion": 1, "betLevel": 2 }.',
    );
  }
  const request = body as Partial<SlotSpinRequest>;

  // -- the contract's version, checked in BOTH directions -------------------
  //
  // §12.0's rule applied to a request body. The type is `number` rather than
  // the literal `1` precisely so this comparison is not dead code, and this is
  // the first place in the project where it actually runs.
  if (request.schemaVersion !== SCHEMA_VERSION) {
    return refuse(
      `spin request schemaVersion ${JSON.stringify(request.schemaVersion)} ` +
        `≠ this service's ${String(SCHEMA_VERSION)}`,
      'Every payload carries its version from the very first one (§12.0), requests included. ' +
        'A mismatch means the two ends disagree about what the fields mean, and guessing which ' +
        'reading to take is how a bet level becomes a coin amount.',
    );
  }

  // -- the bet level -------------------------------------------------------
  //
  // AN INDEX, NOT AN AMOUNT. The ladder is this service's file
  // (`betLevels.json`), so resolving the coins is its job and the platform is
  // never in a position to state a price. §9.4: the server decides money — and
  // "the server" here means the half that holds the ladder.
  const levels = DEFINITION.betLevels;
  const level = request.betLevel;
  if (typeof level !== 'number' || !Number.isInteger(level) || level < 0 || level >= levels.length) {
    return refuse(
      `betLevel ${JSON.stringify(level)} is not a level on this machine`,
      `betLevel is an INDEX into betLevels, not an amount of coins. This machine has ` +
        `${String(levels.length)} levels, so the index is 0..${String(levels.length - 1)} ` +
        `(coins: ${levels.map((c) => c.toLocaleString('en-US')).join(', ')}).`,
    );
  }
  const totalBet = levels[level];

  // -- the stops: forced (§8.7) or rolled (§8.2, §8.6) ---------------------
  let reelStops: number[];
  let seed: string | null = null;
  let forced = false;

  const rawForced: unknown = (request as { forcedOffsets?: unknown }).forcedOffsets;
  if (rawForced !== undefined && rawForced !== null) {
    const accepted = acceptForced(rawForced);
    if (!Array.isArray(accepted)) return accepted;
    reelStops = accepted;
    forced = true;
    log.rng(() => `FORCED [${accepted.join(',')}] · §8.7, no seed · level ${String(level)}`);
    // seed stays null. A seed that did not produce these offsets would be a
    // record that lies to whoever replays it — see `SlotSpinOutcome.seed`.
  } else {
    // §8.6, reading (B): a fresh 128-bit CSPRNG seed per round, expanded
    // deterministically, and RECORDED — so the round is reproducible from its
    // own record. `rng.ts` argues the reading out in full. `drawSeed` is
    // `newSeed` everywhere except the golden test (see above).
    seed = drawSeed();
    reelStops = rollOffsets(STRIPS, new SeededRng(seed));
    const rolled = reelStops;
    const usedSeed = seed;
    log.rng(() => `seed ${usedSeed} → stops [${rolled.join(',')}] · level ${String(level)}`);
  }

  // -- the score -----------------------------------------------------------
  //
  // Everything the engine needs is an ARGUMENT. It reads no file, holds no
  // constant and knows no game (§4). `wild` comes from `symbols.json`'s
  // `substitutes` flag rather than from the string "WILD" typed here.
  const outcome = evaluateSpin({
    strips: STRIPS,
    stops: reelStops,
    rows: ROWS,
    paylines: DEFINITION.paylines,
    paytable: DEFINITION.paytable,
    totalBet,
    wild: WILD,
  });

  const answer: SlotSpinOutcome = {
    schemaVersion: SCHEMA_VERSION,
    gameId: GAME_ID,
    betLevel: level,
    totalBet,
    // STEP 30: the gate, sent back for `totalBet`'s reason — this service holds
    // the ladder and the platform holds the player's level, so the maths states
    // who may place this bet and the platform applies it (`SlotSpinOutcome`).
    minPlayerLevel: DEFINITION.minPlayerLevels[level],
    reelStops,
    totalWin: outcome.totalWin,
    // The engine's events, forwarded unchanged. `readonly LineWinEvent[]` on
    // both sides — the annotation is here only to make it obvious that nothing
    // in this service reshapes a payline event on the way past.
    events: outcome.events as readonly LineWinEvent[],
    seed,
    forced,
  };
  return { status: 200, body: answer };
}
