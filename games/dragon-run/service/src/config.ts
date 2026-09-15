// games/dragon-run/service/src/config.ts — where this service's few facts live.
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

/** `games/dragon-run/` — the vertical slice this service belongs to. */
const GAME_DIR = resolve(HERE, '..', '..');

/** The repository root. Only the HTTP wrapper uses it, to find the validator. */
export const REPO_ROOT = resolve(GAME_DIR, '..', '..');

/**
 * Which slot this is — DERIVED from the folder name, not written out.
 *
 * `games/dragon-run/service` → `dragon-run`. One derivation gives both the id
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

/** `games/dragon-run/math/` — the six files, read once at load by `math.ts`. */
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
