// games/synth-run/service/src/config.ts — where this service's few facts live.
//
// The platform service has the same file for the same reason: a number you have
// to go looking for is a number that gets duplicated.

import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * This file's own directory, after compilation — `service/dist/`.
 *
 * `src/` and `dist/` are siblings one level under the package root, so the
 * walks below have the same depth whether the source or the build is running.
 * That is a property of `tsconfig.json`'s `rootDir: src` / `outDir: dist`, not
 * a coincidence, but it is the kind of thing that breaks silently if either
 * moves — hence the sentence.
 */
const HERE = dirname(fileURLToPath(import.meta.url));

/** `games/synth-run/` — the vertical slice this service belongs to. */
const GAME_DIR = resolve(HERE, '..', '..');

/** The repository root. Only the HTTP wrapper uses it, to find the validator. */
export const REPO_ROOT = resolve(GAME_DIR, '..', '..');

/**
 * Which slot this is — DERIVED from the folder name, not written out.
 *
 * `games/synth-run/service` → `synth-run`. One derivation gives both the id
 * and the path to the maths below, so the two cannot drift and copying the
 * folder to start a second game needs no constant edited.
 *
 * **It is a third place the game's identity is stated**, after
 * `services/platform/src/catalog/games.ts` and — eventually — §12.5's
 * `manifest.json`, which does not exist. Deriving it here rather than typing it
 * means this service is not one of the places that can be wrong. The manifest
 * question is surviving debt item 7; this is a second instance of it, and it is
 * deliberately not pre-solved here.
 */
export const GAME_ID = basename(GAME_DIR);

/** `games/synth-run/math/` — the six files, read once at load by `math.ts`. */
export const MATH_DIR = join(GAME_DIR, 'math');

/**
 * Where the HTTP wrapper listens.
 *
 * 4100 rather than the platform's 4000, because §5's diagram has two services
 * and `pnpm platform` and `pnpm slot` are meant to run side by side.
 * Overridable so two checkouts can run at once, exactly like the platform's.
 *
 * **The PORT is a wrapper concern, not a handler one.** A Lambda has no port.
 */
export const PORT = Number(process.env.PORT ?? 4100);

/**
 * §8.7's forced-offsets gate. **DEFAULT OFF, and the gate IS the feature.**
 *
 * §8.7: *"a dev-only `forcedOffsets` field on the spin request reproduces any
 * spin exactly. Built at step 14; needed constantly from step 19 onward."*
 *
 * ---------------------------------------------------------------------------
 * A CALLER WHO CAN FORCE OFFSETS CAN FORCE A JACKPOT.
 * ---------------------------------------------------------------------------
 *
 * Five offsets are the entire spin (§8.2), so a request that chooses them
 * chooses its own payout. This flag is therefore not a convenience switch; it is
 * the only thing standing between a debugging affordance and a client that pays
 * itself. Three consequences, each deliberate:
 *
 *   1. **It lives HERE, on the slot service, not on the platform.** This is the
 *      only process that can act on the field — it is the one that rolls. A gate
 *      on the platform as well would be a second flag to get wrong and would
 *      invent a failure mode ("the platform allowed it, the slot service refused
 *      it") that reads as a 502 and diagnoses nothing. The platform forwards the
 *      field without an opinion, because it has no way to hold one.
 *   2. **It is an environment variable, not a build flag and not a config
 *      constant.** A config constant is a source edit, which means the way to
 *      turn it on for an afternoon is to change a tracked file and hope to
 *      remember to change it back — this project has already recorded that
 *      "somebody remembers to remove it" is not a mechanism (see the CORS
 *      wildcard note in `services/platform/src/config.ts`). A build flag would
 *      mean the production artefact differs from the tested one. An env var is
 *      the only one of the three that is off unless somebody types it, every
 *      time, and that leaves no trace in the repository.
 *   3. **Unset means OFF.** Not "off in production and on in development" — this
 *      service has no notion of which it is running as, and inferring one from
 *      `NODE_ENV` would make a missing variable into a jackpot.
 *
 * ---------------------------------------------------------------------------
 * IT REFUSES LOUDLY; IT DOES NOT IGNORE.
 * ---------------------------------------------------------------------------
 *
 * A request carrying `forcedOffsets` while this is false is answered **400**
 * with a message saying the gate is shut and how to open it. The alternative —
 * accept the request and roll normally — was rejected:
 *
 *   * The security outcome is IDENTICAL either way. The offsets are not honoured
 *     in both designs. The choice is purely about what the caller is told.
 *   * Silent ignoring is indistinguishable from a bug. From step 19 onward the
 *     owner will force offsets constantly; the first time he forgets the flag,
 *     silent ignoring shows him a random spin where he expected a specific one,
 *     and every explanation he reaches for — a typo in the offsets, a broken
 *     roller, a stale build — is wrong. Step 06's rule, one layer down: an error
 *     naming the wrong cause is worse than one naming none, and silence is the
 *     limiting case of naming none.
 *   * The cost, stated: a loud refusal tells a stranger that a debug mode
 *     exists. That is a real disclosure and it is worth almost nothing to an
 *     attacker — the field is named in ARCHITECTURE §8.7 and would be visible in
 *     any client that ever used it. Hiding a documented field is not security;
 *     it is the loss of the most useful error message in the system.
 *
 * Turn it on with `pnpm slot:debug`, which starts this service with
 * `node --env-file=debug.env` (step 43; it was `SLOT_DEBUG=1 pnpm slot`, a POSIX
 * form Windows' shells cannot run — debt 108). The
 * startup banner SHOUTS when it is open, because the failure this guards against
 * is not "somebody turns it on" but "somebody leaves it on".
 */
export const DEBUG_ENABLED = process.env.SLOT_DEBUG === '1';

/** The exact string a message tells the caller to set. One spelling, one place. */
export const DEBUG_ENV = 'SLOT_DEBUG=1';
