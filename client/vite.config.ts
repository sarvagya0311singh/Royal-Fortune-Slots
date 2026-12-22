// client/vite.config.ts — THE FIRST VITE CONFIG, added at step 06, and it
// reverses a decision step 01 took on purpose. That decision is worth restating
// so the reversal can be judged rather than noticed: step 01 declined a config
// because the only config it could have written RESTATED DEFAULTS (`root`,
// `publicDir`, `outDir`), and a file that says what would happen anyway is
// noise that later reads as significant. This file states nothing that is
// already true. It adds one capability the defaults cannot express.
//
// THE CAPABILITY: a game's asset pack lives at `games/<id>/assets/`, which is
// OUTSIDE Vite's root (`client/`), so the browser could not reach it at all.
// Measured before this file existed, on the dev server:
//
//   /assets/manifest.json                    200 application/json 12976   (shell pack)
//   /games/synth-run/assets/manifest.json   200 text/html         4133   <- index.html
//   /games/synth-run/assets/v1/frame.png    200 text/html         4133   <- index.html
//
// Note what the second and third lines are NOT: they are not 404s. They are
// step 01's recorded trap — Vite's SPA fallback answers an unknown path with
// index.html and HTTP 200, on the dev server and in the built site alike. So
// before this file, a request for a game that does not exist and a request for
// one that does were indistinguishable to a loader, and `response.ok` proved
// nothing. Making a missing pack a REAL 404 is half of what this plugin is for;
// step 06's unknown-id policy (fail loudly, name the id) depends on it.
//
// WHY NOT THE OTHER THREE ROUTES, briefly, because each was considered:
//
//  - A symlink `client/public/games -> ../../games` works in dev AND in the
//    production build — and that is the problem. It was tried and measured:
//    `vite build` copied `games/synth-run/math/reelStrips.json` and
//    `paylines.json` into `dist/`. ARCHITECTURE §6.6 says no maths ever ships
//    with the client. A mechanism that publishes the reel strips to the browser
//    as a side effect is not a shortcut, it is the bug.
//  - A narrow per-game symlink (`client/public/games/synth-run/assets`) cannot
//    leak maths, but it writes a game's NAME inside `client/`, and adding a
//    game would stop being one catalog entry — it would need a symlink too,
//    which is exactly the property step 04's headline test bought.
//  - The platform service serving static files would make art a cross-origin
//    fetch through the CORS allowlist, and a session/wallet service is not a
//    file server.
//
// WHAT THIS PLUGIN DELIBERATELY DOES NOT DO: it serves `assets/` and nothing
// else. `math/`, `src/`, `client/`, `service/` and `package.json` under a game
// are all 404. That is not caution, it is ARCHITECTURE §6.6 made MECHANICAL
// rather than remembered — the rule that no maths reaches the browser is now
// enforced by the only code that could have broken it.
import { createReadStream, existsSync, readdirSync } from 'node:fs';
import { cp, mkdir, readdir, stat } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin, ResolvedConfig } from 'vite';
import { defineConfig } from 'vite';

/** This file's own directory — `client/`. Vite's root. */
const CLIENT_DIR = dirname(fileURLToPath(import.meta.url));

/** The games tree, one level up. The only path outside the root this file knows. */
const GAMES_DIR = resolve(CLIENT_DIR, '..', 'games');

/** The URL prefix a game's pack is served under. */
const URL_PREFIX = '/games/';

/**
 * The ONE directory inside a game that is web-servable.
 *
 * Written as a constant rather than inlined twice so the dev path and the build
 * path cannot drift: if this ever became a list, both halves would still agree.
 */
const SERVABLE = 'assets';

/**
 * Extension → content type. Hand-written, in the same posture as the platform
 * service's bare `node:http`: a dependency (sirv, serve-static, connect) would
 * replace this map and a `createReadStream`, and would add a middleware model,
 * range requests, caching policy and a directory index that a placeholder asset
 * pack on a dev server does not need. When one of those is actually wanted, the
 * reason gets written down and the dependency gets added.
 */
const CONTENT_TYPES: Record<string, string> = {
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.fnt': 'text/plain',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

function contentTypeFor(path: string): string {
  const dot = path.lastIndexOf('.');
  return (dot === -1 ? undefined : CONTENT_TYPES[path.slice(dot).toLowerCase()]) ?? 'application/octet-stream';
}

/**
 * Turn a request URL into an absolute file path under `games/`, or null.
 *
 * Null means "not ours" (wrong prefix) or "not allowed" (anything that is not
 * a game's `assets/` directory, or any path that climbs out of it). The caller
 * treats the two differently: not-ours falls through to Vite, not-allowed is a
 * 404, because a 404 is the honest answer to "is there a game pack here?" and
 * falling through would hand back index.html with a 200 again.
 */
function resolveAssetRequest(url: string): { file: string } | 'not-ours' | 'forbidden' {
  const path = decodeURIComponent(url.split('?')[0].split('#')[0]);
  if (!path.startsWith(URL_PREFIX)) return 'not-ours';

  // /games/<id>/assets/<rest…>
  const parts = path.slice(URL_PREFIX.length).split('/');
  if (parts.length < 3) return 'forbidden';
  const [gameId, servable, ...rest] = parts;
  if (gameId === '' || servable !== SERVABLE || rest.length === 0) return 'forbidden';

  const file = resolve(GAMES_DIR, gameId, SERVABLE, ...rest);

  // CONTAINMENT, checked on the RESOLVED path rather than on the string.
  // `decodeURIComponent` runs above, so `%2e%2e%2f` is `../` by the time it
  // gets here — a check against the raw URL would miss it. Resolving first and
  // asking "is this still inside the directory I meant?" cannot be fooled by
  // encoding, because the answer is about the filesystem and not about text.
  const root = resolve(GAMES_DIR, gameId, SERVABLE) + sep;
  if (!file.startsWith(root)) return 'forbidden';

  return { file };
}

/** Serve `games/<id>/assets/**` in dev, and copy it into `dist/` at build. */
function gameAssets(): Plugin {
  let outDir = '';

  return {
    name: 'rfs:game-assets',

    configResolved(config: ResolvedConfig) {
      // Resolved, not `client/dist` written by hand — so `--outDir` on the
      // command line cannot make the copy and the build disagree.
      outDir = config.build.outDir.startsWith(sep)
        ? config.build.outDir
        : resolve(config.root, config.build.outDir);
    },

    // DEV ONLY. `pre` puts this ahead of Vite's SPA fallback, which is the
    // whole point: the fallback is what was answering these URLs with
    // index.html and 200.
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? '';
        const match = resolveAssetRequest(url);
        if (match === 'not-ours') {
          next();
          return;
        }
        if (match === 'forbidden') {
          notFound(res, url);
          return;
        }
        void stat(match.file)
          .then((s) => {
            if (!s.isFile()) {
              notFound(res, url);
              return;
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', contentTypeFor(match.file));
            res.setHeader('Content-Length', String(s.size));
            // No caching in dev: replacing a placeholder asset and reloading
            // must show the new one. The built site is served by whatever
            // hosts it and sets its own policy.
            res.setHeader('Cache-Control', 'no-store');
            createReadStream(match.file).pipe(res);
          })
          .catch(() => {
            notFound(res, url);
          });
      });
    },

    // BUILD. Copies every game's `assets/` and NOTHING else, so the emitted
    // site can be served by any static host with no server-side rule, and so
    // `vite preview` behaves exactly like `vite dev` for these URLs.
    async writeBundle() {
      let games: string[];
      try {
        games = (await readdir(GAMES_DIR, { withFileTypes: true }))
          .filter((e) => e.isDirectory())
          .map((e) => e.name);
      } catch {
        // No games tree at all is not a build failure — the client is a
        // complete site without one, and saying so beats crashing.
        this.warn(`rfs:game-assets — no games directory at ${GAMES_DIR}; nothing copied.`);
        return;
      }

      for (const gameId of games) {
        const from = join(GAMES_DIR, gameId, SERVABLE);
        try {
          if (!(await stat(from)).isDirectory()) continue;
        } catch {
          continue; // a game with no asset pack yet
        }
        const to = join(outDir, 'games', gameId, SERVABLE);
        await mkdir(dirname(to), { recursive: true });
        // `dereference` so a symlinked pack is copied as files. `recursive`
        // copies the tree. Nothing above `assets/` is ever named, which is what
        // keeps `math/` out of the bundle.
        await cp(from, to, { recursive: true, dereference: true });
        this.info?.(`rfs:game-assets — copied ${relative(CLIENT_DIR, from)} → ${relative(CLIENT_DIR, to)}`);
      }
    },
  };
}

/**
 * A real 404, with a sentence.
 *
 * The sentence matters more than usual here. Everything else under this dev
 * server answers an unknown path with index.html and a 200, so somebody
 * debugging a missing asset has been trained by this very project to distrust
 * the status code. Saying which directory was searched turns "it did not work"
 * into "the file is not where the manifest says".
 */
/** STEP 93: the generated module's name, and Vite's convention for a module with no file. */
const GAME_CLIENTS = 'virtual:rfs-game-clients';

/**
 * STEP 93 (ARCHITECTURE §6.7) — WHICH GAMES HAVE CLIENT CODE OF THEIR OWN, listed
 * by the build. Generates one module: game id → a lazy import of
 * `games/<id>/client/index.ts`, for every game that has the file. So no file in
 * `client/src` names a game or holds a path into `games/`, and each game's code
 * is a chunk of its own that only its players fetch. This config is where it
 * belongs: it already walks `games/*` for the art, just below.
 *
 * `RFS_GAME_CLIENT_STUB=<id>=<path>` (DEV SERVER ONLY, ignored by a build) puts a
 * file in place of a game's client code: how the seam's test stub is driven in a
 * real browser before a real game client exists. Folders are read at start.
 */
function gameClients(): Plugin {
  let serving = false;
  return {
    name: 'rfs:game-clients',
    configResolved(config) {
      serving = config.command === 'serve';
    },
    resolveId(id) {
      return id === GAME_CLIENTS ? `\0${GAME_CLIENTS}` : undefined;
    },
    load(id) {
      if (id !== `\0${GAME_CLIENTS}`) return undefined;
      const found = new Map<string, string>();
      for (const entry of existsSync(GAMES_DIR) ? readdirSync(GAMES_DIR, { withFileTypes: true }) : []) {
        const file = join(GAMES_DIR, entry.name, 'client', 'index.ts');
        if (entry.isDirectory() && existsSync(file)) found.set(entry.name, file);
      }
      const stub = serving ? process.env.RFS_GAME_CLIENT_STUB : undefined;
      if (stub !== undefined && stub.includes('=')) found.set(stub.slice(0, stub.indexOf('=')), resolve(CLIENT_DIR, stub.slice(stub.indexOf('=') + 1)));
      const rows = [...found].map(([gameId, file]) => `  ${JSON.stringify(gameId)}: () => import(${JSON.stringify(file.split(sep).join('/'))}),`);
      return `export const gameClients = {\n${rows.join('\n')}\n};\n`;
    },
  };
}

function notFound(res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b: string) => void }, url: string): void {
  res.statusCode = 404;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(
    `404 — no such game asset: ${url}\n\n` +
      `Only games/<id>/${SERVABLE}/** is served. Everything else under a game — math/, ` +
      `src/, service/ — is deliberately not web-reachable (ARCHITECTURE §6.6: no maths ` +
      `ever ships with the client).\nSearched under: ${GAMES_DIR}\n`,
  );
}

export default defineConfig({
  plugins: [gameAssets(), gameClients()],
});
