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
import type { SessionOpenResponse } from '@rfs/contracts';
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
import { fetchSlotConfig, slotConfigFetchCount } from './slotConfig';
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
    slotStats: () => SlotModelStats & { readonly fetches: number };
  }
}

// Assigned at module scope, not in `mount`: the STATS outlive every screen (they
// are a page-load total), so a handle that only existed while a game was up
// could not answer the one question that matters — "is anything left after I
// leave?". `window.slot` itself is per-screen and nulled by `teardown`.
window.slotStats = () => ({ ...slotModelStats(), fetches: slotConfigFetchCount() });

// `null` FROM THE START, not `undefined`. The handle's whole job is to answer
// "is there a model right now?", and `undefined` would make "no game has ever
// been entered" and "the handle is spelled wrong" the same reading — which is
// the failure shape step 01 recorded for the SPA fallback and step 06 recorded
// for a missing asset pack. Found by the ten-lap harness, which read it before
// the first entry.
window.slot = null;
window.reels = null;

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
   * THE PLAYER'S SESSION, HANDED IN AS A PROMISE. Step 12's one new parameter.
   *
   * The config is per-player — it carries a balance — so the request has to
   * name a session, and there is exactly ONE session per page load
   * (`core/session.ts`). What this screen cannot assume is that it has ARRIVED:
   * `main.ts` deliberately does not await it before building the page, so a
   * hard refresh straight onto `/dragon-run` mounts this screen while
   * `POST /session/open` is still in flight.
   *
   * A promise rather than a string is what makes both orders work. On a lobby →
   * game navigation it is already resolved and the `await` costs a microtask;
   * on a hard refresh the config fetch starts the moment the session lands,
   * which is the earliest it legally could.
   *
   * IT IS THE WHOLE RESPONSE AND NOT `Promise<string>`, so that main.ts hands
   * over the promise it already has rather than deriving a second one. A
   * derived promise would be a second place a session failure could go
   * unhandled if no game screen were ever mounted.
   */
  readonly #session: Promise<SessionOpenResponse>;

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

  constructor(
    gameId: string,
    shell: Assets,
    topBar: TopBarViewHost,
    session: Promise<SessionOpenResponse>,
    onServerBalance: (coins: number) => void,
  ) {
    this.#gameId = gameId;
    this.#shell = shell;
    this.#topBar = topBar;
    this.#session = session;
    this.#onServerBalance = onServerBalance;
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
        this.#session.then((session) => fetchSlotConfig(this.#gameId, session.sessionId)),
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
      const scene = await module.createGameScene(host, this.#shell, pack, this.#topBar, {
        symbols: config.symbols,
        grid: slot.gridAt(INITIAL_OFFSETS, REEL_PAD_ROWS),
      });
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
    // The element this screen made, held in a local before the guard was
    // cleared — never `getElementById`. A global lookup by id would find
    // whatever currently carries that id, which after a fast lobby → game →
    // game sequence need not be the node this instance created.
    host?.remove();
  }
}
