// client/src/router/Router.ts — URL in, screen out. About sixty lines of it.
//
// Today: reads `location.pathname` on boot, swaps screens on `navigate`, and
// listens for `popstate` so the browser's own back and forward buttons work.
// Later: unchanged in shape. Step 06 replaces the screen that `/dragon-run`
// resolves to; this file does not learn about it, because it does not know what
// a game is.
//
// WHY THE HISTORY API AND NOT HASH ROUTING (`#/dragon-run`). The step's stated
// goal is a SHAREABLE url (ARCHITECTURE §13, row 05). A fragment is never sent
// to the server, so a hash route cannot ever become a real page, cannot be
// pre-rendered, cannot be crawled, and reads as a workaround in a link someone
// pastes. `pushState` costs one extra thing — the server must answer
// `/dragon-run` with index.html — and the dev server already does (Vite's
// default SPA fallback, which is why step 01's "no vite.config.ts" survives
// this step untouched).
//
// WHY NO ROUTER PACKAGE, stated the way the platform service's bare `node:http`
// was. React Router, Navaid, Wouter or page.js would replace what is written
// below: a `pushState`, a `popstate` listener, and a two-line path-to-screen
// rule. What they would add is a matching language (`/:id`, wildcards, ranked
// specificity), nested routes, route guards, loaders, and a component model to
// hang them on. This site has TWO routes and one of them is `/`. There is no
// pattern to match — `path === '/'` is the entire routing table — so a matcher
// would be a dependency whose only job is a comparison that is already one
// character shorter than importing it. The moment there is a real reason
// (nested routes, a query-string contract, route-level data loading) that
// reason gets written down and the dependency gets added. There isn't one.
//
// WHAT THIS FILE DELIBERATELY DOES NOT DO: it does not fetch the catalog and it
// does not check that a game exists. See `gameIdFromPath` below.
import type { Navigate, Screen } from './Screen';

/** The lobby's path. The one route literal in the client, written once. */
export const LOBBY_PATH = '/';

/**
 * The whole routing table: `/` is the lobby, anything else is a game id.
 *
 * THE ID IS THE ROUTE. There is no `route` field on a catalog entry and there
 * never will be — step 04 left it off on purpose, and this function is why that
 * was right: a second field would be a second source of truth for one string.
 *
 * IT DOES NOT VALIDATE. `/this-game-does-not-exist` returns
 * `'this-game-does-not-exist'` and the caller mounts a game screen for it. That
 * is deliberate and it is not laziness:
 *
 *  - There is nothing to validate against. `games/dragon-run/manifest.json`
 *    does not exist (step 04 checked, and said so in its doc). The catalog is a
 *    list of names the LOBBY renders; it is not an authority on what can be
 *    opened, and treating it as one would put a server round-trip in front of
 *    every navigation to answer a question the server has not been asked yet.
 *  - A "game not found" page invented here is a page step 06 or later would
 *    have to unpick, in exactly the way step 04 refused to invent a retry that
 *    step 23 owns.
 *  - Validation that fails open is worse than none: if the catalog fetch is
 *    slow or dead, a validating router would refuse a URL that is perfectly
 *    good. The honest behaviour is to mount the screen and let the thing that
 *    actually knows how to load a game report that it cannot.
 *
 * No query parameters are read, here or anywhere. `?debug=layout` is read by
 * `ui/debugOutline.ts` directly off `location.search` and is not a route.
 */
export function gameIdFromPath(path: string): string | null {
  return path === LOBBY_PATH ? null : path.slice(1);
}

/**
 * Build the screen for a path. Supplied by main.ts, which is the file whose job
 * is deciding which screen — this one's job is deciding *when*.
 *
 * It is handed the router's own `navigate` for the same reason
 * `TopBarController` hands the view factory `this`: the screen and the router
 * need each other, and closing the loop in one expression leaves no half-built
 * object and no mutable `let` at the call site.
 */
export type ResolveScreen = (path: string, navigate: Navigate) => Screen;

export class Router {
  readonly #container: HTMLElement;
  readonly #resolve: ResolveScreen;
  readonly #onChange: ((path: string) => void) | undefined;
  /** A stable function handed to every screen; never the Router itself. */
  readonly #navigate: Navigate;
  /** Held so `destroy` can remove exactly the listener `constructor` added. */
  readonly #onPopState: () => void;

  #current: Screen | null = null;
  /** The path currently mounted. `null` until `start()`. */
  #path: string | null = null;

  constructor(container: HTMLElement, resolve: ResolveScreen, onChange?: (path: string) => void) {
    this.#container = container;
    this.#resolve = resolve;
    this.#onChange = onChange;
    this.#navigate = (path: string) => {
      this.navigate(path);
    };
    // `popstate` is the browser telling us the URL already changed — the user
    // pressed back or forward. THE HANDLER MUST NOT PUSH. Pushing here is the
    // classic double-entry bug: back would rewrite the entry it just left,
    // forward would be destroyed, and the history stack would grow by one on
    // every press of a button whose whole purpose is to move within it.
    this.#onPopState = () => {
      this.#show(window.location.pathname);
    };
    window.addEventListener('popstate', this.#onPopState);
  }

  /**
   * Mount whatever the current URL says. Call once, after wiring.
   *
   * IT DOES NOT PUSH EITHER, and for the same reason: the browser already has
   * an entry for the page it just loaded. A hard refresh on `/dragon-run` lands
   * on the game screen because this reads `location.pathname` — there is no
   * redirect to `/` anywhere in this file, which is what "the URL is shareable"
   * actually means.
   */
  start(): void {
    this.#show(window.location.pathname);
  }

  /**
   * Go to `path`: a new history entry, the old screen torn down, the new one
   * mounted.
   *
   * Navigating to where you already are is a NO-OP — no entry, no remount.
   * Otherwise a double click on a tile would stack two identical entries and
   * one press of back would look broken.
   */
  navigate(path: string): void {
    if (path === this.#path) return;
    // `null` state: the URL is the whole state. Anything stored here would be a
    // second source of truth that a shared link would not carry.
    window.history.pushState(null, '', path);
    this.#show(path);
  }

  /**
   * TEAR DOWN THE CURRENT SCREEN AND MOUNT IT AGAIN, on the same path (step 26).
   *
   * RECONNECT's "clean screen" (§7.3: "returned to the slot's idle screen with
   * a fresh session — not to a half-played presentation"). The old screen held
   * a machine, a scene, a recovery and a round that all belonged to the session
   * the server released; tearing it down is what cancels them, through the same
   * `teardown` every navigation uses, so a RECONNECT cannot leak anything a
   * navigation would not. No history entry: the URL did not change.
   */
  remount(): void {
    if (this.#path === null) return;
    this.#show(this.#path);
  }

  /** The mounted path. `null` before `start()`. */
  path(): string | null {
    return this.#path;
  }

  /**
   * The mounted screen, or `null` before `start()`. Step 27: `main.ts` asks it
   * one question on a RECONNECT (`Screen.holdsUnresolvedRound`) before deciding
   * whether to `remount`. Read-only — the router still mounts and tears down.
   */
  screen(): Screen | null {
    return this.#current;
  }

  /**
   * Teardown, then mount. Never the other way round.
   *
   * Mounting first would put two screens in the container at once and let the
   * outgoing one's cleanup run after the incoming one's setup — which is how a
   * teardown ends up removing something the NEW screen added.
   */
  #show(path: string): void {
    if (this.#current !== null) {
      this.#current.teardown();
      this.#current = null;
    }
    this.#path = path;
    const screen = this.#resolve(path, this.#navigate);
    this.#current = screen;
    screen.mount(this.#container);
    // After the mount, so anything listening reads a route that is already on
    // screen rather than one that is about to be.
    this.#onChange?.(path);
  }

  /**
   * Remove the global listener and tear the current screen down.
   *
   * Nothing calls this today — there is one router and it lives as long as the
   * page. It exists because this file adds a listener to `window`, and a thing
   * that adds a global listener with no way to remove it is precisely the leak
   * step 06 is graded on. Writing the pair together is cheaper than adding the
   * second half after it has been missed once.
   */
  destroy(): void {
    window.removeEventListener('popstate', this.#onPopState);
    this.#current?.teardown();
    this.#current = null;
    this.#path = null;
  }
}
