// games/viking-raid/service/src/config.ts — where this service's few facts live:
// its game id, its math folder, its port and its debug gate.
//
// Today: read by every other file here. Later: unchanged. Its own file so that no
// path, port or environment variable is spelled twice.

import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** `service/dist/` once compiled; `src/` sits at the same depth, so the walks below hold for both. */
const HERE = dirname(fileURLToPath(import.meta.url));

/** `games/viking-raid/`. */
const GAME_DIR = resolve(HERE, '..', '..');

/** The repository root. Only `gate.ts` uses it, to find the validator. */
export const REPO_ROOT = resolve(GAME_DIR, '..', '..');

/** Which slot this is, DERIVED from the folder name, so the id and the math path cannot disagree. */
export const GAME_ID = basename(GAME_DIR);

/** `games/viking-raid/math/`: the frozen maths, read once at load by `math.ts`. */
export const MATH_DIR = join(GAME_DIR, 'math');

/**
 * Where the HTTP wrapper listens. 4110, so it runs beside the platform (4000) and
 * Synth Run's service (4100). A Lambda has no port and never reads it.
 */
export const PORT = Number(process.env.PORT ?? 4110);

/**
 * §8.7's forced-offsets gate. OFF unless `SLOT_DEBUG=1`.
 *
 * Five stops are the entire spin (§8.2), so a caller who can choose them chooses
 * their own payout, and in this game their own free games. Unset means OFF: this
 * service never guesses whether it is "in development". A request that carries
 * `forcedOffsets` while the gate is shut is refused with a 400, never quietly
 * rolled, so a forgotten flag cannot look like a broken roller.
 */
export const DEBUG_ENABLED = process.env.SLOT_DEBUG === '1';

/** What a message tells the caller to set. One spelling, one place. */
export const DEBUG_ENV = 'SLOT_DEBUG=1';
