// client/src/game/GameScreen.ts — the game screen's LIFECYCLE. Step 06.
//
// Today: implements `router/Screen.ts`, replacing the placeholder step 05 built
// to be deleted here. It puts a host element on the page synchronously, starts
// loading the THREE things a game needs — the renderer, that game's asset pack,
// and (step 12) that game's slot config — and fills itself in when they land.
// Later: unchanged in shape. Step 13 loads the symbol atlas, step 17 builds the
// state machine; every one of those is another thing started in `mount` and
// revoked in `teardown`, and the router never learns about any of them.
//
// STEP 13 ADDED NO LOAD AND NO LIFETIME. The symbols atlas rides along inside
// the asset pack this screen already fetched (`core/assets.ts`'s `loadGamePack`
// now asks for one atlas instead of none), and the reels are owned by
// `GameScene`, which this screen already destroys. What it DID add is the wiring
// between the two halves of §12.3's line: this file holds the model AND the
// scene, so it is the one place that can turn five hand-typed offsets into a
// rectangle of symbol ids and hand them over.
//
// STEP 12 ADDED A THIRD PARALLEL LOAD AND A SECOND THING TO DESTROY. The header
// above used to predict "step 12 fetches the slot config alongside the pack",
// and that is what happened — `Promise.all` grew a third entry rather than a
// second `await`, because the boot already waits on two things and making the
// config wait for one of them would add its latency to a page that is already
// waiting. The screen now owns a `SlotModel` as well as a `GameScene`, and the
// rule step 06 established carries over unchanged: a continuation that CREATED
// something must destroy it, not merely return.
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
// EXPLICITLY NOT HERE, all of it somebody else's step: no buttons and no state
// machine (15, 17, 18), no money formatting (21), and NOTHING THAT MOVES — the
// offsets below are typed by a human and the grid changes only when they are
// (14 rolls them, 16 animates the change). Scale-to-fit and the
// letterbox ARE done as of step 07 and are NOT here either: they are one transform on `#stage-root`, installed once
// per page by main.ts, and this screen is simply inside it (§6.0).
import type { SpinResult } from '@rfs/contracts';
import { loadGamePack, gamePackUrl } from '../core/assets';
import type { Assets } from '../core/assets';
import { stage, topBar } from '../core/layout';
import { assertReelFrameSize } from '../core/layoutAudit';
import type { Screen } from '../router/Screen';
import type { TopBarViewHost } from '../ui/topbar/TopBarView';
import type { GameScene } from './GameScene';
import { gameRegions } from './gameRegions';
// STATIC, and it is the one import in this file that needed a decision. Both
// modules are Pixi-free — a type from `@rfs/contracts` and `core/http` between
// them — so they cost the lobby's bundle their own bytes and no library. Making
// them dynamic would have been worse in the way that matters: the config fetch
// has to START with the chunk and the pack, and a fetch you cannot reach until
// a chunk lands is a fetch that waits for that chunk. See `SlotModel.ts`.
import type { SpinSource } from '../core/SpinSource';
import { newClientRoundId } from '../core/SpinSource';
import { spinSourceStats } from '../core/net/HttpSpinSource';
import { SlotModel, slotModelStats } from './SlotModel';
import type { SlotModelStats } from './SlotModel';
// TYPE ONLY — `REEL_PAD_ROWS` would be a value import and `ReelView.ts` names
// Pixi, so importing it for real here would put the renderer back in the lobby's
// bundle with every test still green. The pad is therefore stated below rather
// than imported, and `ReelView.setGrid` rejects a window of the wrong depth,
// which is what keeps the two in step.
import type { CellReading } from './ReelView';

declare global {
  interface Window {
    /** The mounted scene, or null when no game screen is up. See `#boot`. */
    game: GameScene | null;
    /**
     * TEMPORARY DEBUG HANDLE — the mounted slot model, or null.
     *
     * The same family as `window.game`, `window.topBar` and `window.stageFit`,
     * and assigned in the same place for the same reason: where the thing is
     * actually made, so a read after leaving is `null` rather than a stale
     * object answering questions about a screen that is gone. This step draws
     * nothing new, so this handle IS the thing the owner can break on purpose
     * (CLAUDE.md rule 5): `window.slot.config` is the machine, and
     * `window.slotStats()` is the create/destroy accounting that "nothing
     * survives" is measured with.
     */
    slot: SlotModel | null;
    /**
     * TEMPORARY DEBUG HANDLE — the reels, or null when no game screen is up.
     *
     * `window.reels.setOffsets([5, 4, 7, 6, 2])` is step 13's whole user
     * interface, and it returns what actually landed on screen, READ BACK OFF
     * THE DISPLAY OBJECTS rather than recomputed — see `ReelView.readCells`.
     * Step 14 rolls the offsets on the server and step 15 gives them a button;
     * both delete this.
     */
    reels: {
      /** Type five stops. Returns the visible 3 × 5 grid, read off the screen. */
      setOffsets: (offsets: readonly number[]) => string[][];
      /** The five stops currently showing. */
      offsets: () => number[];
      /** All thirty-five pool sprites, with what each is really drawing. */
      cells: () => readonly CellReading[];
      /** The visible 3 × 5 grid as `[row][reel]`, for eyeballing. */
      grid: () => string[][];
      /** Turn the five masks off, and the pool's four buffer rows appear. */
      setMasked: (masked: boolean) => void;
    } | null;
    /**
     * The accounting behind "nothing survives". See `SlotModel.ts`.
     *
     * `fetches` is added HERE rather than inside `slotModelStats()` because it
     * is counted in `slotConfig.ts` and the model has no business knowing where
     * its config came from. The two numbers are reported together because the
     * GAP between them is the measurement: fetches minus models is how many
     * entries were abandoned mid-load.
     */
    slotStats: () => SlotModelStats & { readonly configs: number; readonly spins: number };
    /**
     * TEMPORARY DEBUG HANDLE — the last spin, or null.
     *
     * The button is the step's user interface and this is how its RESULT is
     * read: `window.spin.last()` prints the payload that produced what is on
     * screen, so "the grid matches the payload" can be checked by hand against
     * `window.reels.grid()`. It is also where the nine `lineWin` events for
     * `[25,23,26,19,18]` are read, because nothing draws them until step 19.
     *
     * Step 19 gives the win a rendering and step 17 gives the button a machine;
     * both shrink this.
     */
    spin: {
      /** The last `SpinResult` received, or null if none has been. */
      last: () => SpinResult | null;
      /** The last failure's message, or null. */
      error: () => string | null;
      /** Is a request in flight right now? The one boolean, readable. */
      busy: () => boolean;
      /** Press the button from the console, bypassing the sprite but not the guard. */
      press: () => void;
    } | null;
  }
}

// Assigned at module scope, not in `mount`: the STATS outlive every screen (they
// are a page-load total), so a handle that only existed while a game was up
// could not answer the one question that matters — "is anything left after I
// leave?". `window.slot` itself is per-screen and nulled by `teardown`.
window.slotStats = () => ({ ...slotModelStats(), ...spinSourceStats() });

// `null` FROM THE START, not `undefined`. The handle's whole job is to answer
// "is there a model right now?", and `undefined` would make "no game has ever
// been entered" and "the handle is spelled wrong" the same reading — which is
// the failure shape step 01 recorded for the SPA fallback and step 06 recorded
// for a missing asset pack. Found by the ten-lap harness, which read it before
// the first entry.
window.slot = null;
window.reels = null;
window.spin = null;
// `window.game` JOINED THEM AT STEP 15, and its absence was a real gap rather
// than a tidiness one. Step 12 recorded the rule when it fixed `slot` and
// `reels` — "`undefined` would make 'no game has ever been entered' and 'the
// handle is spelled wrong' the same reading" — and `game`, which step 06
// introduced and only ever assigned inside `#boot`, was missed. It read
// `undefined` on every page load until a game had been entered, so
// `window.game !== null` answered TRUE with no game on screen. Found by step
// 15's own failure-path test, which asked exactly that question while the
// platform was down and got a stale-looking answer from a handle that had
// simply never been initialised.
window.game = null;

/**
 * The five stops the screen opens on, until something rolls them.
 *
 * TYPED BY A HUMAN, AND THAT IS THE STEP. §13 row 13's done-when is "typing
 * `[5,4,7,6,2]` puts exactly the symbols you can trace by hand in the strips";
 * step 14 is the RNG and step 15 is the button that asks for one, and neither
 * exists. Until then the machine has to show SOMETHING, and a constant is the
 * honest way to do it — an offset picked at random here would be an RNG in the
 * client, which is the one place §8.6 says a number may never be rolled.
 *
 * THESE FIVE IN PARTICULAR because they are the project's canonical spin: §8.2
 * uses them, step 10 hand-traced them off Appendix B, step 11's test D replayed
 * them off real HTTP bytes, and `tools/assetgen/mock.py` composed
 * `docs/reference/mock-game.png` from them months earlier. So the screen this
 * step produces can be held up against the mockup and compared symbol for
 * symbol, which is a cheaper check than any of the ones in the step doc and the
 * first one worth doing.
 *
 * It is NOT in `core/layout.ts`: that file holds positions, and this is neither
 * a position nor a size. It is scaffolding with a deletion date.
 */
const INITIAL_OFFSETS: readonly number[] = [5, 4, 7, 6, 2];

/**
 * How many buffer rows the reel view's pool holds above and below the visible
 * three — §11.4's "3 visible, 2 buffer rows above, 2 below".
 *
 * STATED HERE RATHER THAN IMPORTED FROM `ReelView.ts`, and that is the bundle
 * rule rather than a preference: a value import of that module would pull Pixi
 * into the lobby's bundle, because this file is statically imported by
 * `main.ts`. The two cannot silently disagree — `ReelView.setGrid` refuses a
 * window whose depth is not `1 + 2 × PAD_ROWS` and names both numbers — so the
 * duplication is checked at runtime rather than trusted.
 */
const REEL_PAD_ROWS = 2;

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

  /**
   * The machine's maths, once it lands. Null while loading, and after a failure.
   *
   * IT IS A FIELD AND NOT A LOCAL because `teardown` must be able to destroy it
   * from outside `#boot`. §6.6's three verbs are "parks it, uses it, destroys it
   * on exit", and only the third one needs the reference to outlive the
   * continuation that made it.
   */
  #slot: SlotModel | null = null;

  /**
   * THE SESSION FIELD WAS REMOVED AT STEP 15, and its absence is the seam
   * working rather than a deletion.
   *
   * Step 12 added it, as a promise, because the config request is per-player
   * and had to name a session — and because a hard refresh mounts this screen
   * before `POST /session/open` has answered. All of that is still true; it is
   * just no longer THIS file's problem. `SpinSource.join(gameId)` takes no
   * session id, because a session is a property of the CONNECTION rather than
   * of the call: `HttpSpinSource` holds the promise and awaits it per request,
   * and at step 25 the socket has already identified itself and there is no id
   * to pass anywhere.
   *
   * So moving one fetch behind the interface REMOVED A CONSTRUCTOR PARAMETER
   * from the screen. That is the seam paying for itself at the step that built
   * it, rather than at step 25 where it was promised.
   */

  /**
   * Where a server's balance goes. §7.5, and one line in `main.ts`.
   *
   * THE SCREEN DOES NOT REACH THE MODEL. It holds `TopBarViewHost` — two
   * methods and four intents, deliberately narrowed so it cannot touch
   * `TopBarModel` — so the balance is handed OUT through a callback instead.
   * That keeps the narrowing intact and keeps the assignment where every other
   * write of a server balance lives, in the file that owns the model.
   */
  readonly #onServerBalance: (coins: number) => void;

  /**
   * Where configs and spins come from — §7.1's seam.
   *
   * TYPED AS THE INTERFACE, never as `HttpSpinSource`. That is the whole test:
   * this file cannot name a URL, a method or a transport, so step 25 swapping
   * the implementation underneath it is invisible here. It is handed in by
   * `main.ts`, which is the one file that chooses which implementation the site
   * runs on — the same posture as the top bar's controller.
   */
  readonly #spins: SpinSource;

  /**
   * True from the moment a spin is requested until its result (or its failure)
   * has been handled. **ONE BOOLEAN, AND IT IS A STOPGAP FOR DEBT ITEM 12.**
   *
   * IT IS NOT A STATE MACHINE and must not become one. §10 gives the spin FSM
   * seven states and step 17 builds it; this is the single fact that step's
   * `IDLE`/`SPINNING` distinction will subsume, and §10.3's "every button's
   * enabled state derives from the machine" replaces the two `setSpinEnabled`
   * calls below with one derivation.
   *
   * **WHY IT CANNOT WAIT FOR STEP 17.** Step 14 recorded debt item 12 (then
   * numbered 17): two concurrent spins from one session with DIFFERENT
   * `clientRoundId`s can race the wallet on the server, because the balance
   * check and the debit are two calls. Step 14's idempotency does NOT cover it
   * — that protects a repeated id, and these are two different ids. A button
   * that can be pressed twice before the first answer arrives makes a
   * server-side money bug reachable in one click, and a temporary button that
   * can lose money is not a temporary problem.
   *
   * **WHAT IT DOES NOT COVER, stated plainly.** It is per-SCREEN and
   * per-client: two browser tabs on the same session, or a `curl` beside the
   * page, still race. The real fix is server-side (per-session serialisation,
   * or a check-and-debit in one repository call) and it is still debt item 12.
   * This closes the hole the button opens, not the hole underneath it.
   */
  #spinInFlight = false;

  /**
   * The last `SpinResult` this screen received, for the debug handle.
   *
   * NOT STATE THE SCREEN RENDERS FROM — the grid was set from it at the moment
   * it arrived and nothing re-reads it. It is held so that
   * `window.spin.last()` can print the payload that produced what is on
   * screen, which is how "the grid matches the payload" is checked by hand
   * (§13 row 15) and how this step's 940,000 is read without a win overlay.
   */
  #lastResult: SpinResult | null = null;

  /** The last spin failure's message, for the debug handle. See `#spin`'s catch. */
  #lastError: string | null = null;

  constructor(
    gameId: string,
    shell: Assets,
    topBar: TopBarViewHost,
    onServerBalance: (coins: number) => void,
    spins: SpinSource,
  ) {
    this.#gameId = gameId;
    this.#shell = shell;
    this.#topBar = topBar;
    this.#onServerBalance = onServerBalance;
    this.#spins = spins;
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
   * THE THREE LOADS RUN TOGETHER rather than one after another. They are
   * independent — the chunk does not depend on the manifest, the manifest does
   * not depend on the config — and serialising them would be inventing a
   * validation gate in front of the renderer, which is the thing step 05
   * declined to build in the router. The consequence, stated because it is a
   * real one: a URL naming a game that does not exist downloads the Pixi chunk
   * it will never use, AND asks the platform for a config it will not get.
   *
   * THE CONFIG'S BRANCH HAS ONE `await` IN FRONT OF IT AND IT IS NOT A
   * SERIALISATION. It waits for the session, not for one of the other two
   * loads: the request has to name a session and there is nothing to name until
   * `POST /session/open` answers. On a lobby → game navigation that promise is
   * already resolved and the wait is a microtask; on a hard refresh onto a game
   * URL it is a real wait, and it is the earliest the request could legally be
   * sent. Starting it inside `Promise.all` rather than after it is what keeps
   * the boot's total time the MAXIMUM of three waits instead of their sum.
   */
  async #boot(host: HTMLDivElement): Promise<void> {
    try {
      const [module, pack, config] = await Promise.all([
        // THE CHUNK BOUNDARY, and the only edge from the client's static graph
        // to the renderer. A static import here would put 481 KB of Pixi back
        // into the lobby's bundle — step 03 measured exactly that, and the
        // import graph is the bundle.
        import('./GameScene'),
        loadGamePack(this.#gameId),
        // §6.6's "one response": the reelset, the paytable, the paylines, the
        // bet ladder AND the balance, assembled by the platform (§5's B → P → S)
        // and fetched fresh on every entry. Nothing caches it — see
        // `slotConfig.ts`, and the re-fetch check in step 12's doc.
        // §7.1's `join`, which IS step 12's config fetch — moved behind the
        // seam rather than duplicated beside it. This line used to read
        // `this.#session.then((s) => fetchSlotConfig(this.#gameId, s.sessionId))`;
        // the session is now the SOURCE's business, because a session is a
        // property of the connection and at step 25 there is no id to pass.
        this.#spins.join(this.#gameId),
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

      // AFTER THE FRAME GUARD, DELIBERATELY, AND THE ORDER WAS CHANGED ON
      // PURPOSE. The first draft built the model above `assertReelFrameSize`,
      // which worked — `teardown` destroys it either way — but it made the two
      // ways this screen can fail behave differently: a config that never
      // arrives leaves NO model, while a stale frame size left one alive on a
      // screen showing an error box. One rule is better than two, and the rule
      // is "a screen that refuses to render holds no machine". It also keeps
      // the ten-lap tables uniform, which is what makes an anomaly in them
      // legible.
      //
      // CREATED AND ASSIGNED IN ONE BREATH. There is no `await` between these
      // lines, so there is no window in which a model exists and `teardown`
      // cannot see it — the reasoning step 06 wrote for the WebGL context,
      // applied to the second thing this screen owns. From here on `teardown`
      // destroys it, including when it runs during the `createGameScene` await
      // further down.
      const slot = new SlotModel(config, `${this.#gameId} · GET /slot/${this.#gameId}/config`);
      this.#slot = slot;
      window.slot = slot;

      // §7.5, AND THE SECOND OVERWRITING MESSAGE IN THE PROJECT. The first was
      // `POST /session/open` at step 04. The number in the top bar before a
      // server message arrives is a PREDICTION; every server message overwrites
      // it wholesale, and this is one. It is also the reader
      // `SlotConfig.balance` would otherwise not have — a field nothing reads
      // is a field that has never done anything, which is an argument this
      // project keeps making and would have been breaking by carrying a balance
      // nothing showed.
      //
      // It is handed OUT rather than written here: this screen holds
      // `TopBarViewHost` and deliberately cannot reach `TopBarModel`.
      this.#onServerBalance(config.balance);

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

      // §12.3's LINE, CROSSED IN EXACTLY ONE PLACE, AND IT IS THIS ONE.
      //
      // The model turns five offsets into symbol IDS; the scene is handed the
      // ids. Seven rows deep rather than three, because §11.4's pool is seven
      // sprites — three visible and two buffered above and below — and a buffer
      // holding nothing is a buffer nobody has tested.
      //
      // `symbols` is §12.1's flat list of ids and is NOT maths: it is the field
      // that exists so a renderer knows which textures to prepare, which is
      // exactly what it is used for.
      const scene = await module.createGameScene(
        host,
        this.#shell,
        pack,
        this.#topBar,
        {
          symbols: config.symbols,
          grid: slot.gridAt(INITIAL_OFFSETS, REEL_PAD_ROWS),
        },
        // THE PRESS. The scene reports it; this file decides what it means.
        // `void` because a DOM event handler cannot await, and the promise is
        // fully handled inside `#spin` — there is no rejection to escape here.
        () => {
          void this.#spin(host, slot, scene, config.defaultLevel);
        },
      );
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

      // TEMPORARY DEBUG HANDLE — and at this step it is the DELIVERABLE, because
      // §13 row 13's done-when is "typing [5,4,7,6,2] puts exactly the symbols
      // you can trace by hand in the strips" and this is what is typed into.
      //
      // IT LIVES HERE BECAUSE THIS IS THE ONLY OBJECT THAT HOLDS BOTH HALVES.
      // The model can turn offsets into ids and cannot draw; the scene can draw
      // ids and must never see a reelset. The conversion is one line and it
      // belongs to the wiring, the way `main.ts` owns the wiring for the page.
      //
      // `window.reels` joins `window.game`, `window.slot`, `window.topBar` and
      // `window.stageFit`, and like all of them it is nulled by `teardown`, so a
      // read after leaving is `null` rather than a handle onto a dead screen.
      // Step 14 replaces the typing with an RNG on the server, and step 15
      // replaces the handle with a real spin button; both delete this block.
      let offsets: readonly number[] = INITIAL_OFFSETS;
      window.reels = {
        setOffsets: (next: readonly number[]) => {
          // The model validates — reel count, and each stop against its OWN
          // strip's length (§8.2). A bad number throws by name and says which
          // reel, which is why the check is not repeated here.
          scene.setGrid(slot.gridAt(next, REEL_PAD_ROWS));
          offsets = [...next];
          return this.#readGrid(scene.reels().readCells());
        },
        offsets: () => [...offsets],
        cells: () => scene.reels().readCells(),
        grid: () => this.#readGrid(scene.reels().readCells()),
        setMasked: (masked: boolean) => {
          scene.reels().setMasked(masked);
        },
      };
      // TEMPORARY DEBUG HANDLE — the spin's half of the pair above. `window
      // .reels` says what is on screen; this says what asked for it, and the
      // step's headline check is that the two agree.
      //
      // `press()` goes through `#spin`, NOT around it, so a console press is
      // subject to the same in-flight guard as a real one. A debug affordance
      // that could do something the button cannot would be measuring a
      // different program.
      window.spin = {
        last: () => this.#lastResult,
        error: () => this.#lastError,
        busy: () => this.#spinInFlight,
        press: () => {
          void this.#spin(host, slot, scene, config.defaultLevel);
        },
      };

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
   * ONE PRESS OF THE SPIN BUTTON.
   *
   * **THE WHOLE OF §13 ROW 15's DONE-WHEN IS THE TWO LINES IN THE MIDDLE:** ask
   * the seam for a spin, hand the payload's `reelStops` to the model, hand the
   * model's grid to the scene. *"The grid on screen always matches the payload
   * that produced it"* — because the grid is computed FROM the payload and from
   * nothing else, on the same line.
   *
   * **THE REELS JUMP.** `setGrid` is called once, with the final window, and
   * there is no tween, no ticker callback, no easing, no stagger and no blur
   * sheet. §13 row 15 is "reels jump instantly to the offsets. No animation";
   * row 16 is where motion arrives and it arrives by changing how this one call
   * is made, not by changing what it is called with.
   *
   * **§12.3's LINE DOES NOT MOVE.** The model still computes the grid from the
   * strips it holds; the presentation still renders ids it is handed. What
   * changed at this step is only where the five offsets come from — a payload
   * instead of a human typing into `window.reels` — and neither side knows the
   * difference.
   */
  async #spin(
    host: HTMLDivElement,
    slot: SlotModel,
    scene: GameScene,
    betLevel: number,
  ): Promise<void> {
    // THE GUARD, AND IT IS CHECKED BEFORE THE FLAG IS SET, with no `await`
    // between the two. Same shape as the platform's reservation (step 14): the
    // read and the write are in one uninterruptible turn, so a second press
    // cannot slip between them. `pointertap` is already serialised by the event
    // loop, so this is belt and braces — but the version that is obviously
    // correct costs nothing over the version that needs an argument.
    if (this.#spinInFlight) return;
    this.#spinInFlight = true;
    scene.setSpinEnabled(false);

    try {
      // MINTED HERE, ONE PER PRESS. `newClientRoundId` lives beside the
      // interface and is deliberately not called by the implementation: the
      // decision "this is a new round rather than a retry" is the caller's, and
      // §7.1 makes the id a PARAMETER of `requestSpin` for exactly that reason.
      // Step 23 re-sends the SAME id after a failure, which is what makes a
      // retry safe (step 14: one debit, one roll, one record); a source that
      // minted its own would make every retry a new round.
      const clientRoundId = newClientRoundId();

      // `betLevel` IS AN INDEX, and it is the config's `defaultLevel` because
      // there is no bet stepper — that is step 22, and the ladder is already in
      // the payload waiting for it. Step 14's ruling: a client that names a
      // COIN AMOUNT is a client telling the server what to charge it.
      const result = await this.#spins.requestSpin(betLevel, clientRoundId);

      // LEFT WHILE THE SPIN WAS IN FLIGHT. The same guard every continuation in
      // this file checks. The round is settled on the server regardless (§7.4),
      // so there is nothing to undo — only a screen that is no longer there to
      // draw on.
      if (this.#host !== host) return;

      // THE TWO LINES. Payload → model → presentation, and nothing in between.
      scene.setGrid(slot.gridAt(result.reelStops, REEL_PAD_ROWS));
      this.#lastResult = result;

      // §7.5's OVERWRITING MESSAGE, the third in the project after
      // `/session/open` and the config. The number in the top bar is a
      // PREDICTION and every server message replaces it wholesale; this is one.
      //
      // **`result.balance` AND NOT `result.balanceAfterBet`.** §12.2 has the
      // client snap to `balanceAfterBet` and then ROLL UP to `balance` during
      // Stage A — and the rollup is step 21, while the optimistic debit it
      // reconciles against is step 22. With neither built, snapping to the
      // mid-round number and stopping there would show a balance that is
      // missing the win. So the field ARRIVES AND IS NOT READ, which this
      // project normally argues against; §12.2 argues for carrying it early in
      // so many words — *"adding a field to a contract that already has live
      // consumers is the miserable kind of change"* — and step 21 is the
      // reader. The step doc argues it out rather than leaving it looking like
      // an oversight.
      this.#onServerBalance(result.balance);

      // THE EVENTS ARRIVE AND ARE IGNORED, on purpose. `result.events` is one
      // `lineWin` per winning line with the cells already worked out (§12.2),
      // and drawing them is step 19. They are kept on `#lastResult` so the
      // debug handle can print them, which is how this step's 940,000 is
      // checked without anything being rendered.
    } catch (error) {
      if (this.#host !== host) return;
      // NO RETRY, NO ROLLBACK, NO REVERTED BALANCE. §7.5: the client cannot
      // tell a lost request from a lost reply, so it must ASK rather than
      // guess — and asking is `GET /round?clientRoundId=`, which step 14 built
      // and step 23 calls. Until then a failed spin is reported and the screen
      // is left exactly as it was, which is honest: the grid still shows the
      // last payload that actually arrived.
      console.error('[game] spin failed:', error);
      this.#lastError = error instanceof Error ? error.message : String(error);
    } finally {
      // RESTORED EVEN ON FAILURE, and that is why it is a `finally`. A guard
      // that only lifted on success would turn one failed spin into a dead
      // button, which is a worse bug than the one it is guarding against.
      if (this.#host === host) {
        this.#spinInFlight = false;
        scene.setSpinEnabled(true);
      }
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
   * IT IS NO LONGER ONLY THE UNKNOWN-ID PATH, AND STEP 12 IS THE SECOND TIME
   * THAT HAS HAPPENED. Step 07 added `assertReelFrameSize`, which throws when
   * the reel frame's art disagrees with §3's rectangle. Step 12 added the config
   * fetch, which throws when the platform is down, when the slot service is
   * down, when the session is unknown, and when the schema versions disagree —
   * four causes that have nothing to do with an asset pack. All of them are
   * deliberately inside the same `try`: a game whose maths did not arrive must
   * not render, because it would be a machine with no paytable, and the reels
   * step 13 is about to draw come out of exactly that payload.
   *
   * THE WORDING BELOW HAD TO CHANGE A SECOND TIME. See the comment on `detail`.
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
  /**
   * The thirty-five pool sprites, reduced to the fifteen that are visible, as
   * `[row][reel]`.
   *
   * ROW-MAJOR, AND IT IS THE ONLY TRANSPOSITION IN THE PROJECT. Everything
   * else — `@rfs/math-engine`'s `Grid`, `SlotModel.gridAt`, `ReelView` — is
   * `[reel][row]`, because that is the order a reel spins in and the order the
   * pool is laid out in. This one function turns it round for a HUMAN, because
   * a grid is read across and step 10's hand-trace, §12.1's examples and
   * `mock-game.png` are all written as three rows of five. It is here, in the
   * debug handle, and not in either of the two files that would then have had
   * two conventions.
   */
  #readGrid(cells: readonly CellReading[]): string[][] {
    const visible = cells.filter((c) => c.row !== null);
    const rows = Math.max(...visible.map((c) => c.row ?? 0)) + 1;
    const reels = Math.max(...visible.map((c) => c.reel)) + 1;
    return Array.from({ length: rows }, (_, row) =>
      Array.from(
        { length: reels },
        (_, reel) => visible.find((c) => c.row === row && c.reel === reel)?.symbol ?? '?',
      ),
    );
  }

  #fail(host: HTMLDivElement, error: unknown): void {
    // THE CONSOLE LINE CARRIES THE ADDRESSES; the box on screen does not. Both
    // of them used to be in the box, which was right while an asset pack was
    // the only thing that could fail. Now three loads can, so naming one of
    // them on screen is naming a cause — and step 07 already found that an
    // error box naming the WRONG cause is worse than one naming none. The
    // console is where a person with devtools open looks, and it can afford to
    // list everything that was asked for without asserting which one failed.
    console.error(
      `[game] could not start '${this.#gameId}'. Three things were asked for:\n` +
        `  asset pack   ${gamePackUrl(this.#gameId)}\n` +
        `  slot config  GET /slot/${this.#gameId}/config (via the platform service)\n` +
        '  renderer     the GameScene chunk\n' +
        'The error below says which one did not arrive.',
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
    // WORDING CHANGED AT STEP 07 AND AGAIN AT STEP 12, and both times for the
    // same reason getting stronger. It read "No asset pack was found at <url>"
    // while a missing pack was the only way to reach here; step 07 added
    // `assertReelFrameSize` and the first run of that test printed a
    // stale-frame message underneath a sentence confidently blaming a missing
    // file, so it became "Its asset pack was looked for at <url>" plus the real
    // error. That was still an assertion about the pack — and step 12 added a
    // config fetch that can fail for four reasons, none of them the pack. A
    // game entered while the slot service is down would have read "Its asset
    // pack was looked for at /games/dragon-run/assets/manifest.json" above a
    // sentence about the slot service, which is precisely the wrong-cause box
    // step 07 removed.
    //
    // SO THE BOX NOW ASSERTS NOTHING AND CARRIES ONLY THE ERROR'S OWN SENTENCE.
    // Every error that can reach here already names what it was doing —
    // `core/assets.ts` names the manifest URL, `core/http.ts` names the platform
    // URL and what to start, the proxy's messages name the game and the service.
    // The addresses that were TRIED, as opposed to the one that failed, are in
    // the console line above.
    detail.textContent = error instanceof Error ? error.message : String(error);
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
   * The requests are not aborted, for step 05's reason: a GET that lands in a
   * void costs nothing, and an AbortController would be machinery for a saving
   * that does not exist. That is true of the config fetch too, and it is why
   * `slotConfigFetchCount()` can exceed the number of models — the difference
   * is how many entries were abandoned mid-load, which is a measurement rather
   * than a leak. What must not be abandoned is the WEBGL CONTEXT and the MODEL,
   * and each is handled where it is created: the context inside `#boot`'s last
   * guard, the model by the line above.
   */
  teardown(): void {
    const host = this.#host;
    this.#host = null;
    // §7.1's third verb, AND OVER HTTP IT DOES NOTHING. It is called anyway,
    // and this call site is the entire reason `leave` exists — see
    // `core/SpinSource.ts`. Part 2's `SocketSpinSource` needs somewhere to
    // close its subscription, and §7.1's claim is that the swap touches ONE
    // file; a `leave` introduced at step 25 would mean swapping the
    // implementation AND finding this function AND adding a line to it.
    //
    // FIRST, before the scene and the model go, and NOT awaited. Teardown is
    // synchronous (`router/Screen.ts`'s contract) and a screen that waited on
    // the network to disappear would be a screen the router cannot unmount.
    // The HTTP implementation resolves immediately; a socket one will fire and
    // forget, which is correct for a goodbye.
    void this.#spins.leave(this.#gameId);
    // The in-flight spin, if any, is ABANDONED rather than cancelled. Its
    // continuation checks `this.#host !== host` and returns, exactly as every
    // other continuation in this file does — and the round it started is
    // already settled on the server whatever this client does (§7.4), which is
    // why abandoning it cannot cost anything. Step 23 is what comes back and
    // asks about it.
    this.#spinInFlight = false;
    this.#scene?.destroy();
    this.#scene = null;
    window.game = null;
    // §6.6's third verb. The maths is let go here and nowhere else: the model
    // nulls its payload, so a reference that outlives this line answers
    // "destroyed" rather than quietly handing back the previous game's
    // paytable. `destroy()` is idempotent, which matters because a double
    // teardown is reachable.
    this.#slot?.destroy();
    this.#slot = null;
    window.slot = null;
    window.reels = null;
    window.spin = null;
    // The element this screen made, held in a local before the guard was
    // cleared — never `getElementById`. A global lookup by id would find
    // whatever currently carries that id, which after a fast lobby → game →
    // game sequence need not be the node this instance created.
    host?.remove();
  }
}
