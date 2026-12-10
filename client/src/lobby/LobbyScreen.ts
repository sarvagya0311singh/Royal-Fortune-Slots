// client/src/lobby/LobbyScreen.ts — the lobby, as a Screen.
//
// Today: builds a LobbyDomView on mount, asks its `LobbySource` for the catalog
// and fills the view with it, installs the dev-only layout outlines, and takes
// all three back down on teardown.
// Later: unchanged in shape — whatever the lobby grows (a carousel, a filter,
// a jackpot strip) is built in `mount` and undone in `teardown`, and the router
// never learns about any of it.
//
// IT IS A SEPARATE FILE FROM LobbyDomView, and the split is the same one step
// 02 drew through the top bar. `LobbyDomView` is a VIEW: it makes DOM out of
// layout rectangles and manifest ids and knows nothing about time. This is the
// lobby's LIFECYCLE: when the view exists, what it is fed, and what happens to
// it when the player leaves. Merging them would put a `fetch` inside the class
// whose defining property is that it only draws — and step 06's game screen has
// exactly the same two halves, so the line is worth drawing where it can be
// copied.
//
// It lives under lobby/ and not under router/ because it IS the lobby. Compare
// `game/GameScreen.ts`, which is the same two halves for the game screen and
// sits in its own folder for the same reason. (Until step 06 the comparison
// here was `router/PlaceholderGameScreen.ts` — the router's own scaffolding,
// which lived under router/ precisely because it was not a game screen. It was
// deleted when the real one arrived, as its header said it would be.)
import type { Assets } from '../core/assets';
import { gamePackUrl, loadGameArt } from '../core/assets';
import type { GameCatalogEntry } from '@rfs/contracts';
import type { Navigate, Screen } from '../router/Screen';
import type { HeldRegion } from './LobbyDomView';
import { heroArtId, LobbyDomView } from './LobbyDomView';
import type { LobbySource } from '../core/LobbySource';
import { log } from '../core/log';

export class LobbyScreen implements Screen {
  readonly #assets: Assets;
  readonly #navigate: Navigate;

  /** Null when not mounted. Also the guard every async continuation checks. */
  #view: LobbyDomView | null = null;

  /**
   * STEP 25: WHERE THE CATALOG COMES FROM, typed as the INTERFACE. Until this
   * step this file imported `fetchCatalog` from `lobby/catalog.ts`, which called
   * HTTP directly — debt 17, the half of §7.1's "one file" claim that was not
   * true. This parameter is the lobby's seam arriving, the same change step 15
   * made to `GameScreen` (which lost its session and gained a `SpinSource`). It
   * is the one edit above the lobby's seam this step makes, and after it the
   * transport is `main.ts`'s choice alone.
   */
  readonly #source: LobbySource;

  /**
   * STEP 68: resolves once this mount's catalog has been asked for and its tiles
   * built (or the catalog failed, or the player left), with the games it listed
   * (empty if none). The OPENING cover waits for it: until then the lobby's
   * featured art — a picture the cover must load — is not even known.
   */
  #settled: Promise<readonly GameCatalogEntry[]> = Promise.resolve([]);

  constructor(assets: Assets, navigate: Navigate, source: LobbySource) {
    this.#assets = assets;
    this.#navigate = navigate;
    this.#source = source;
  }

  mount(container: HTMLElement): void {
    if (import.meta.env.DEV) log.scene(() => 'entering the lobby: asking for the catalog');
    // The page first, synchronously, exactly as step 04's main.ts did it: the
    // shell is on screen before anything is asked of the network, so a dead
    // platform service costs the tiles and not the lobby.
    const view = new LobbyDomView(container, this.#assets, (gameId) => {
      // THE ID IS THE ROUTE. No lookup, no table, no `route` field on a catalog
      // entry — see `gameIdFromPath` in router/Router.ts for why that field
      // does not exist. The view reports which game was chosen and has no idea
      // that choosing one changes the URL.
      this.#navigate(`/${gameId}`);
    });
    this.#view = view;

    // DEV ONLY, and the dynamic import is load-bearing for the same reason it
    // was in main.ts: Vite substitutes the literal `false` here in a production
    // build, Rollup drops the branch, and `ui/debugOutline.ts` never enters the
    // import graph. A static import could not be dropped.
    if (import.meta.env.DEV) {
      void import('../ui/debugOutline').then(({ installLayoutOutlines }) => {
        // The import resolves a microtask later, by which time the player may
        // already have clicked a tile. Writing into a torn-down view is the
        // exact class of bug this screen's async guard exists for.
        if (this.#view !== view) return;
        installLayoutOutlines(view.regions(), this.#assets);
      });
    }

    this.#settled = this.#loadCatalog(view);
  }

  /** STEP 68: see `#settled`. */
  settled(): Promise<readonly GameCatalogEntry[]> {
    return this.#settled;
  }

  /**
   * Fetch the catalog and render it — ON EVERY MOUNT, not once per page load.
   *
   * That is a decision and here is the reasoning, since the step left it open.
   * A cache would save one small GET on the way back from a game, and cost
   * correctness: step 04's headline test is "add a game to the server's
   * catalog and a tile appears", and a cached list makes that true on a hard
   * refresh and false on a navigation — a difference the owner would have to
   * discover rather than read. Re-fetching also gives the lobby the same shape
   * step 12 gives the game screen ("entering the game fetches the config;
   * leaving destroys it", ARCHITECTURE §13 row 12): a screen owns its data for
   * exactly as long as it is on screen. One list of names is not a performance
   * problem worth buying a staleness bug with.
   *
   * NOTE WHAT IS *NOT* RE-DONE HERE: the session. `openSession()` is called
   * once, by main.ts, for the life of the page — see `core/session.ts` for why
   * there can only be one. That asymmetry is not an accident of where the calls
   * happen to sit; it is exactly why `session.ts` is kernel and the catalog is
   * not. One is the site's, one is this screen's. (Step 25: both now travel
   * through the same `LobbySource`; the once-versus-every-mount asymmetry is
   * unchanged, and still decided here and in `main.ts`, not by the transport.)
   */
  async #loadCatalog(view: LobbyDomView): Promise<readonly GameCatalogEntry[]> {
    try {
      const catalog = await this.#source.catalog();
      // The player may have left while this was in flight. Rendering into a
      // dead view would be silent — the nodes go nowhere and nothing throws —
      // which is precisely why the check is here and not left to luck.
      if (this.#view !== view) return [];
      // STEP 39: the first entry's key art, before anything renders, so the
      // featured card and the tiles appear together rather than a tile that
      // then jumps into the hero column.
      const featuredArt = await this.#featuredArt(catalog.games[0]);
      if (this.#view !== view) return [];
      view.renderCatalog(catalog.games, featuredArt);
      return catalog.games;
    } catch (error) {
      if (this.#view !== view) return [];
      // No retry and no error screen: recovery is step 23, and a smaller
      // version invented here is what that step would have to unpick.
      log.error('[lobby] could not fetch the catalog:', error);
      return [];
    }
  }

  /**
   * STEP 39 — the FEATURED game's own pack, or null.
   *
   * The featured game is the catalog's FIRST entry (owner's ruling: a stand-in
   * for "most popular" until there is data to rank by). Its key art is found by
   * convention, `heroArtId(id)`, in ITS OWN manifest — loaded with
   * `loadGameArt`, which fetches that one JSON file and nothing else. No game is
   * named here.
   *
   * NEVER THROWS. A pack that fails to load (a 404, a blocked request, bad
   * JSON) or carries no such id is ONE console warning naming the id, and null:
   * the hero column stays empty and that game falls back to an ordinary tile.
   * The lobby is not allowed to fail because a picture did.
   */
  async #featuredArt(first: GameCatalogEntry | undefined): Promise<Assets | null> {
    if (first === undefined) return null;
    const artId = heroArtId(first.id);
    try {
      const art = await loadGameArt(first.id);
      if (art.hasFrame(artId)) return art;
      log.warn(
        `[lobby] '${artId}' is not in ${gamePackUrl(first.id)} — no featured card; ` +
          `'${first.name}' is shown as an ordinary tile.`,
      );
    } catch (error) {
      log.warn(
        `[lobby] could not load '${artId}' (${gamePackUrl(first.id)}: ` +
          `${error instanceof Error ? error.message : String(error)}) — no featured card; ` +
          `'${first.name}' is shown as an ordinary tile.`,
      );
    }
    return null;
  }

  /**
   * Everything `mount` built, gone.
   *
   * Two things happen, and the order does not matter but both do. The view
   * removes its own nodes and its own tile listeners (`LobbyDomView.destroy`).
   * Setting `#view` to null is what revokes an in-flight catalog fetch's right
   * to write here — the request itself is not aborted, because a GET that
   * lands in a void costs nothing and an AbortController would be machinery
   * for a saving that does not exist.
   */
  teardown(): void {
    if (import.meta.env.DEV) log.scene(() => 'leaving the lobby');
    this.#view?.destroy();
    this.#view = null;
  }

  /**
   * The held regions, for the dev-only outline installer and for the reserved-
   * region audit the owner runs by hand. Empty when not mounted, rather than
   * null, so a read after teardown is a zero-length list instead of a throw.
   */
  regions(): readonly HeldRegion[] {
    return this.#view?.regions() ?? [];
  }
}
