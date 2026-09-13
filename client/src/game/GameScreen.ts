// client/src/game/GameScreen.ts — the game screen's LIFECYCLE. Step 06.
//
// Today: implements `router/Screen.ts`, replacing the placeholder step 05 built
// to be deleted here. It puts a host element on the page synchronously, starts
// loading the two things a game needs — the renderer and that game's asset pack
// — and fills itself in when they land. Later: unchanged in shape. Step 12
// fetches the slot config alongside the pack, step 13 loads the symbol atlas,
// step 17 builds the state machine; every one of those is another thing started
// in `mount` and revoked in `teardown`, and the router never learns about any
// of them.
//
// IT IS A SEPARATE FILE FROM `GameScene.ts`, and the split is the same one the
// lobby has: `LobbyScreen` owns time and `LobbyDomView` owns drawing. Here it
// is load-bearing for a second reason as well — THIS FILE MUST NOT IMPORT THE
// RENDERER. main.ts's route table names this class statically, so anything this
// module imports at the top is in the lobby's bundle. The only edge to Pixi in
// the whole client is the dynamic `import('./GameScene')` below, and that is
// what gives the renderer its own chunk (§6.1).
//
// WHY IT IS IN `client/src/game/` AND NOT IN `router/`. Step 05 put
// `PlaceholderGameScreen` under `router/` and said so explicitly: it was the
// router's scaffolding, and a folder named after something that did not exist
// yet would have been inherited whether or not the name was right. The thing
// now exists, so the folder is named after it. ARCHITECTURE's repository tree
// gives the game screen no folder at all — raised for the owner in the step doc
// rather than decided by adding one and saying nothing.
//
// STEP 07 ADDED TWO THINGS AND NEITHER DRAWS ANYTHING. The reel-frame size
// guard runs the moment the game's pack lands (it is the first code that has
// ever held a manifest containing `game.frame`), and the dev-only layout
// outlines are installed over the host — the same dynamic-import shape
// `LobbyScreen` uses, for the same reason.
//
// STEP 08 ADDED ONE CONSTRUCTOR PARAMETER AND NOTHING ELSE. The game screen's
// top bar is a Pixi view, so it is BUILT INSIDE `GameScene` — this file must not
// name `TopBarPixiView`, because this file is statically imported by main.ts and
// anything it names at the top is in the lobby's bundle. What it does instead is
// carry the controller through, narrowed to `TopBarViewHost`: a Pixi-free type,
// two methods plus the four intents, no renderer anywhere near it. The screen
// never sees the view it caused to exist.
//
// EXPLICITLY NOT HERE, all of it somebody else's step: no `SlotModel` and no
// config fetch (12), no symbols, grid, mask or sprite pool (13), no buttons and
// no state machine (15, 17, 18), no money formatting (21). Scale-to-fit and the
// letterbox ARE done as of step 07 and are NOT here either: they are one transform on `#stage-root`, installed once
// per page by main.ts, and this screen is simply inside it (§6.0).
import { loadGamePack, gamePackUrl } from '../core/assets';
import type { Assets } from '../core/assets';
import { stage, topBar } from '../core/layout';
import { assertReelFrameSize } from '../core/layoutAudit';
import type { Screen } from '../router/Screen';
import type { TopBarViewHost } from '../ui/topbar/TopBarView';
import type { GameScene } from './GameScene';
import { gameRegions } from './gameRegions';

declare global {
  interface Window {
    /** The mounted scene, or null when no game screen is up. See `#boot`. */
    game: GameScene | null;
  }
}

export class GameScreen implements Screen {
  readonly #gameId: string;
  readonly #shell: Assets;

  /**
   * The top bar's controller, narrowed to "somewhere to attach a view".
   *
   * HELD AND PASSED ON, NEVER USED HERE. It exists on this class only because
   * `GameScene` needs it and `GameScene` is behind a dynamic import — the same
   * reason `#shell` is held: the thing that needs it cannot be reached until the
   * chunk lands. It is `TopBarViewHost` and not `TopBarController` so that the
   * screen cannot reach the model, the DOM view, or `destroy`.
   */
  readonly #topBar: TopBarViewHost;

  /**
   * The element this screen owns, or null when not mounted.
   *
   * IT IS ALSO THE ASYNC GUARD, which is `LobbyScreen`'s `#view` doing the same
   * job — one field that answers both "am I mounted?" and "is this continuation
   * still allowed to write?". Two fields could disagree; one cannot.
   */
  #host: HTMLDivElement | null = null;

  /** The Pixi side, once it exists. Null while loading, and after a failure. */
  #scene: GameScene | null = null;

  constructor(gameId: string, shell: Assets, topBar: TopBarViewHost) {
    this.#gameId = gameId;
    this.#shell = shell;
    this.#topBar = topBar;
  }

  /**
   * SYNCHRONOUS, and returns nothing — `router/Screen.ts`'s contract, unchanged
   * by this step. That was worth checking rather than assuming, because this is
   * the screen the contract was written in anticipation of: the temptation is
   * to make `mount` (or `resolve`) async so the shell can `await` its chunk.
   * The contract holds, and holds for the reason it was written: the host is on
   * the page before anything is asked of the network, so a failed load costs
   * the picture and not the screen — which is exactly what makes the unknown-id
   * error below have somewhere to be drawn.
   */
  mount(container: HTMLElement): void {
    const host = document.createElement('div');
    host.id = 'game-root';
    host.style.position = 'absolute';
    host.style.left = '0';
    host.style.top = '0';
    // The same fixed logical stage the lobby uses (§6.0), from the one place a
    // size may come from. Always 1180 × 800 LOGICAL pixels, whatever the window
    // is; how many CSS pixels that is on screen is `core/stageFit.ts`'s single
    // number and is not this file's business.
    host.style.width = `${String(stage.width)}px`;
    host.style.height = `${String(stage.height)}px`;
    // NO LONGER CLIPS IN A NARROW WINDOW, as of step 07. The comment above used
    // to end "scale-to-fit and letterbox are step 07 and are not started here";
    // they are done, and this element needed no change to benefit — it is a
    // child of `#stage-root`, which carries the one transform (§6.0). That is
    // the whole argument for putting the scale on a shared parent rather than
    // on each screen: the screen that was written before the fit existed is
    // scaled correctly without knowing the fit exists.

    // Below #top-bar, which is z-index 1. Stated rather than relied on, the way
    // #lobby states its own 0.
    host.style.zIndex = '0';
    container.appendChild(host);
    this.#host = host;

    void this.#boot(host);
  }

  /**
   * Fetch the pack, fetch the renderer, build the scene. Cancellable at every
   * await, and the cancellation is the point of the step.
   *
   * THE SHAPE IS `LobbyScreen#loadCatalog`'s — capture the thing this run was
   * started for, re-check `this.#host !== host` after every `await` — because
   * inventing a second shape for the same problem is how two screens come to
   * disagree about what "still current" means. It differs in ONE way, and the
   * difference is forced rather than chosen: the lobby's continuation only ever
   * WRITES into a view that already exists, so returning early is enough. This
   * one CREATES something expensive — a WebGL context — and a bare `return`
   * after that point would leak one context per abandoned entry. So the last
   * check destroys what it just made instead of merely walking away.
   *
   * The two loads run TOGETHER rather than one after the other. They are
   * independent — the chunk does not depend on the manifest and vice versa —
   * and serialising them would be inventing a validation gate in front of the
   * renderer, which is the thing step 05 declined to build in the router. The
   * consequence, stated because it is a real one: a URL naming a game that does
   * not exist downloads the Pixi chunk it will never use.
   */
  async #boot(host: HTMLDivElement): Promise<void> {
    try {
      const [module, pack] = await Promise.all([
        // THE CHUNK BOUNDARY, and the only edge from the client's static graph
        // to the renderer. A static import here would put 481 KB of Pixi back
        // into the lobby's bundle — step 03 measured exactly that, and the
        // import graph is the bundle.
        import('./GameScene'),
        loadGamePack(this.#gameId),
      ]);
      if (this.#host !== host) return;

      // THE FIRST CODE IN THE CLIENT THAT HAS EVER HELD `game.frame`'s REAL
      // SIZE. `main.ts` calls `assertLayoutAnchors` with the SHELL pack, which
      // does not carry the frame, so that check skips it — see its comment on
      // "absent is not wrong". A game's pack does carry it, so the relation
      // "the grid area is the frame inset by 10" can finally be closed, and it
      // is closed here, before anything is drawn. It THROWS, which the `catch`
      // below turns into the same loud on-screen failure a missing pack gets:
      // a frame whose size disagrees with the fifteen declared cells is a
      // defect, and a game screen that renders it anyway is worse than one that
      // refuses and says why.
      assertReelFrameSize(pack);

      // DEV ONLY, and the dynamic import is load-bearing exactly as it is in
      // LobbyScreen: Vite substitutes `false` in a production build, Rollup
      // drops the branch, and `ui/debugOutline.ts` never enters the graph.
      //
      // It is installed BEFORE the scene rather than after, so the outlines
      // exist even if the renderer fails to boot — the rectangles are the
      // layout's and do not depend on anything being drawn. It is also why they
      // are DOM: see debugOutline.ts's header.
      if (import.meta.env.DEV) {
        void import('../ui/debugOutline').then(({ installStageOutlines }) => {
          // The import resolves a microtask later, by which time the player may
          // already have left. The same guard every continuation in this file
          // checks, for the same reason.
          if (this.#host !== host) return;
          installStageOutlines(host, gameRegions(this.#shell), [this.#shell, pack]);
        });
      }

      const scene = await module.createGameScene(host, this.#shell, pack, this.#topBar);
      if (this.#host !== host) {
        // LEFT WHILE THE RENDERER WAS BOOTING. Not a return: a renderer exists
        // now, holding a WebGL context and a canvas, and nothing else has a
        // reference to it. Browsers cap live contexts at around 16, so ten
        // abandoned entries would exhaust them. This is the one line that makes
        // "navigate away mid-load" safe, and it is watched working in the step
        // doc under network throttling.
        scene.destroy();
        return;
      }
      this.#scene = scene;
      // TEMPORARY DEBUG HANDLE, assigned where the scene is actually made — the
      // same placement and the same reasoning as `window.lobby` in main.ts. It
      // points at the CURRENT scene, and `teardown` nulls it, so a read after
      // leaving is `null` rather than a stale object that answers questions
      // about a screen that is gone.
      window.game = scene;
    } catch (error) {
      if (this.#host !== host) return;
      this.#fail(host, error);
    }
  }

  /**
   * FAIL LOUDLY AND VISIBLY. The owner's ruling, and the reason is that the
   * alternative is worse in a specific way.
   *
   * Step 05 deliberately did not validate a game id — there was nothing to
   * validate against, and a router that refused a URL because a catalog fetch
   * was slow would be worse than one that refused nothing. That reasoning is
   * intact; what changed is that there is now something that genuinely knows:
   * the pack either loads or it does not.
   *
   * IT IS NO LONGER ONLY THE UNKNOWN-ID PATH. Step 07 added
   * `assertReelFrameSize` to `#boot`, which throws when the reel frame's art
   * disagrees with §3's rectangle — so a game whose pack loads perfectly can
   * land here. That is deliberate: fifteen symbol cells are positioned from the
   * frame, and a screen that renders them in the wrong place is worse than one
   * that refuses and says which two numbers disagree. The wording below changed
   * for it; see the comment on `detail`.
   *
   * NO REDIRECT TO THE LOBBY, because a URL that silently becomes a different
   * URL is unshareable and unreportable — the player cannot tell you what they
   * typed. NO RETRY, which is step 23 and would be unpicked by it. NO DESIGNED
   * ERROR PAGE, which is art nobody has asked for. A sentence naming the id and
   * the file that was looked for, plus the same thing in the console, so the
   * answer is in front of whoever is looking — on screen for the player, in the
   * console for whoever has devtools open.
   *
   * And it is DOM, not Pixi: the renderer may be exactly what failed, and an
   * error message that needs the broken thing to draw it is not an error
   * message. It also means the failed state tears down through the same one
   * line as the good one — `host.remove()` — which is why the ten-lap test can
   * be run against a bad id unchanged.
   */
  #fail(host: HTMLDivElement, error: unknown): void {
    console.error(
      `[game] could not start '${this.#gameId}'. Its asset pack was looked for ` +
        `at ${gamePackUrl(this.#gameId)}.`,
      error,
    );

    const box = document.createElement('div');
    box.id = 'game-load-error';
    box.style.position = 'absolute';
    box.style.left = '0';
    box.style.right = '0';
    // Clear of the top bar, whose height is the one thing this needs to know.
    box.style.top = `${String(topBar.height + 120)}px`;
    box.style.padding = '0 64px';
    box.style.textAlign = 'center';
    box.style.fontFamily = 'Poppins, system-ui, -apple-system, sans-serif';
    box.style.color = '#ffffff';

    const heading = document.createElement('div');
    heading.style.fontSize = '30px';
    heading.style.fontWeight = '700';
    heading.style.marginBottom = '14px';
    // `textContent`, never `innerHTML` — step 05's rule, and it matters more
    // here than it did there, because this string is a game id straight out of
    // a URL somebody may have pasted.
    heading.textContent = `Could not load “${this.#gameId}”`;
    box.appendChild(heading);

    const detail = document.createElement('div');
    detail.style.fontSize = '15px';
    detail.style.lineHeight = '1.6';
    detail.style.opacity = '0.75';
    // WORDING CHANGED AT STEP 07, AND IT HAD TO BE. It used to read "No asset
    // pack was found at <url>", which was true while a missing pack was the only
    // way to reach here. Step 07 put `assertReelFrameSize` inside the same try,
    // so a game whose pack loads PERFECTLY can now fail here — and the first run
    // of that test printed a stale-frame message underneath a sentence
    // confidently blaming a missing file. An error box that names the wrong
    // cause is worse than one that names none.
    //
    // The new wording says what was actually done — where the pack was looked
    // for — and lets the error itself say what went wrong, which is the same
    // thing the console line above has always said.
    detail.textContent =
      `Its asset pack was looked for at ${gamePackUrl(this.#gameId)}. ` +
      (error instanceof Error ? error.message : String(error));
    box.appendChild(detail);

    host.appendChild(box);
  }

  /**
   * Everything `mount` and `#boot` built, gone — including the things `#boot`
   * has not finished building yet.
   *
   * The order is deliberate. `#host = null` FIRST, because that is what revokes
   * an in-flight `#boot`: every continuation re-reads it, so from this line on
   * nothing can mount into a screen that has left, and the one continuation
   * that has already created a renderer destroys it itself. Then the scene, if
   * there is one. Then the host element, which takes the canvas, the error box
   * and anything else inside it with it.
   *
   * The request is not aborted, for step 05's reason: a GET that lands in a
   * void costs nothing, and an AbortController would be machinery for a saving
   * that does not exist. What must not be abandoned is the WEBGL CONTEXT, and
   * that is handled where it is created rather than here.
   */
  teardown(): void {
    const host = this.#host;
    this.#host = null;
    this.#scene?.destroy();
    this.#scene = null;
    window.game = null;
    // The element this screen made, held in a local before the guard was
    // cleared — never `getElementById`. A global lookup by id would find
    // whatever currently carries that id, which after a fast lobby → game →
    // game sequence need not be the node this instance created.
    host?.remove();
  }
}
