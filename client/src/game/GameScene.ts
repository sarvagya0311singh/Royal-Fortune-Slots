// client/src/game/GameScene.ts — the Pixi half of the game screen. Step 06.
//
// Today: boots one Application, draws four things — background, reel frame,
// bottom bar, win box — and the one line of text inside the box. AS OF STEP 22
// it also draws the BET STEPPER (`−`, the value with its `TOTAL BET` caption,
// `+`), which reports presses and is told what to show. AS OF STEP 08
// it also builds the game screen's TOP BAR, and AS OF STEP 13 the 3 × 5 GRID OF
// SYMBOLS. Later: the payline overlay (19) and the win presentation (20), each
// another display object added in `create` and destroyed in `destroy`.
//
// STEP 13 ADDED ONE PARAMETER AND ONE SIBLING. The parameter is the symbol list
// and the first window to draw — IDS, never strips (§12.3; the arithmetic is
// `SlotModel.gridAt`'s, on the other side of that line). The sibling is
// `ReelView`, which is a sibling of `root` for the same reason the top bar is:
// it owns textures shared by more than one sprite, and `root.destroy({ texture:
// true })` destroys each child's texture — with ten textures shared thirty-five
// ways that is each of them destroyed up to seven times. Anything that owns
// shared things owns its own `destroy`.
//
// STEP 08 MOVED TWO HELPERS OUT OF THIS FILE AND CHANGED NEITHER. `sprite()` and
// `frameTexture()` are now `pixiSprite()` and `frameTexture()` in
// `ui/pixiAssets.ts`, because `TopBarPixiView` needs exactly them and
// `frameTexture`'s header is thirty lines of knowledge found the hard way — a
// second copy is a copy that goes stale. `idleMessage` likewise asks
// `loadBitmapFont(shell, 700)` for what it used to look up inline. Nothing about
// what this file draws changed.
//
// WHY THE BAR IS BUILT HERE AND NOT IN `GameScreen`. `TopBarPixiView` imports
// Pixi, so it must be reachable only from inside this chunk. `GameScreen` is
// statically imported by main.ts and is plain DOM on purpose; naming the Pixi
// view there would pull the renderer into the lobby's bundle with every test
// still green. `GameScreen` passes the CONTROLLER through as a two-method
// `TopBarViewHost` and never sees the view at all.
//
// THIS MODULE IS THE ENTIRE REASON THE LOBBY DOWNLOADS NO RENDERER. It is
// reached by exactly one edge in the whole client — the dynamic
// `import('./GameScene')` in `GameScreen.ts` — so Rollup gives it and
// everything it imports their own chunk, and a visitor who never opens a game
// never fetches that chunk. Adding a static import of this file, anywhere,
// undoes that silently: `pnpm lint` and `pnpm -r build` both stay green while
// the bundle grows by 481 KB. Step 03 measured exactly that, twice, and
// concluded there is no lint rule that can catch it — the measurement is the
// guard, and it is in the step doc.
//
// NOTHING AN ARTIST WILL DRAW IS A `Graphics` CALL (CLAUDE.md), and this file
// contains no `Graphics` at all. The reel frame in particular is a SPRITE:
// `frame.png` exists, it is 988 × 626 since step 38 (936 × 574 before) with a
// transparent centre, a 36px border and the column dividers PAINTED IN — the
// dividers are art too, and no code here draws them — and drawing a rectangle
// outline instead would have been faster to write
// and would have had to be deleted when the art arrived. "Reel frame outline"
// in the build order describes what is visible, not how it is made.
//
// NOTHING STRETCHES, AND THERE IS NO `scale` IN THIS FILE AT ALL. Every sprite
// is drawn at the size the manifest gives it, because the density is declared
// on the TEXTURE SOURCE instead of corrected on each sprite — see
// `ui/pixiAssets.ts`'s `frameTexture`, where `data: { resolution }` is what makes
// everything downstream logical pixels. A @2x asset is 1976 source pixels wide
// and occupies 988 logical ones (the frame since step 38), exactly as `ui/domAssets.ts` paints a @2x
// sheet with a halved `backgroundSize`: two source pixels per logical pixel is
// what "sharp" means, and it is not a size change. Note what you will not find
// below: no `sprite.width = …`, and no scale factor to get an asset to fit.
// STEP 67/68: Pixi v8's PREPARE SYSTEM (`renderer.prepare.upload`, used by
// `ui/pixiAssets.ts`'s `uploadToGpu`) is an extension Pixi does not install by
// default; this import installs it, as Pixi's own documentation of
// `PrepareSystem` gives it ("import 'pixi.js/prepare'"). HERE, in the game's own
// module, because in `ui/pixiAssets.ts` the bundler put it in the chunk the
// lobby loads (step 68 measured it).
import 'pixi.js/prepare';
import { Assets as PixiAssets, BitmapText, Container, Graphics, Sprite, Texture } from 'pixi.js';
import { createApp } from '../core/app';
import type { BootedApp } from '../core/app';
import type { Assets } from '../core/assets';
import { game, modal } from '../core/layout';
import { createTextFitter, formatCoins } from '../core/money';
import { bitmapFontFamily, frameTexture, pixiSprite, uploadToGpu } from '../ui/pixiAssets';
import { pixiStateButton } from '../ui/pixiButton';
import type { ButtonLook } from '../ui/buttonStates';
import { createTopBarPixiView } from '../ui/topbar/TopBarPixiView';
import type { TopBarPixiView } from '../ui/topbar/TopBarPixiView';
import type { TopBarViewHost } from '../ui/topbar/TopBarView';
import { drawBackdrop, REEL_COVER } from './backdrop';
import { ReelSpin } from './ReelSpin';
import { createReelView } from './ReelView';
import type { ReelView } from './ReelView';
import { createWinOverlay } from './WinOverlay';
import type { WinOverlay } from './WinOverlay';
import type { PresentationSurface } from './WinPresentation';
import { log } from '../core/log';

/**
 * The message the win box carries before anything has been spun.
 *
 * Design brief §1.7, first row of the table: on entry, never spun, state
 * `IDLE`. The other two states — the rotating loss messages and the `WIN` +
 * amount — are deliberately absent, because both are functions of a spin result
 * and there is no spin. §1.7's own last line says the box is a pure function of
 * `(state, totalWin)`; this step has one value of each.
 */
const IDLE_MESSAGE = 'PRESS SPIN TO PLAY';

/**
 * Type size for that message, in logical pixels.
 *
 * A LITERAL, and it is the one number in this file that is neither a manifest
 * size nor a layout coordinate. It is not in `core/layout.ts` because that file
 * holds positions, not type sizes, and it is not derived because there is
 * nothing yet to derive it from: step 21 brings `fitText(text, maxWidth)`,
 * which is where a size becomes a function of the box it has to fit in. Until
 * then this is a constant that has been measured to fit — 198 of the win box's
 * 320 logical pixels — rather than one that is guaranteed to.
 *
 * STEP 21: IT IS NOW THE FULL SIZE, NOT THE ONLY SIZE. Every string the box
 * shows goes through `fitText` against the box's text room (see `setWinText`),
 * so 20 is what a string gets when it fits and the ceiling when it does not.
 */
const IDLE_MESSAGE_SIZE = 20;

/**
 * The bet stepper's two type sizes — mock.py's `f(FONT_UI,17)` for the value
 * and `f(FONT_UIM,9)` for `TOTAL BET`. Step 22. Type sizes, so here beside
 * `IDLE_MESSAGE_SIZE` rather than in `core/layout.ts`, which holds positions.
 * 17 is the value's FULL size: `fitText` shrinks it inside the box's padding.
 */
const BET_VALUE_SIZE = 17;
const BET_CAPTION_SIZE = 9;

/**
 * The stepper's ink — mock.py's `fill=(255,236,186)` and `fill=(178,160,212)`,
 * the same colours the mockup PNG was composed with, as 0xRRGGBB.
 */
const INK_BET_VALUE = 0xffecba;
const INK_BET_CAPTION = 0xb2a0d4;

/**
 * How a dead `−` or `+` looks. THE SPIN BUTTON'S 0.45, deliberately the same
 * number (see `setSpinEnabled`): there is no disabled art for either, and two
 * controls on one bar dimming by two different amounts would be a difference
 * nobody chose.
 */
const DISABLED_ALPHA = 0.45;

/**
 * STEP 56 — THE STATES EACH BOTTOM-BAR BUTTON HAS (the manifest's, kit 3). The
 * shared rule (`ui/buttonStates.ts`) only ever asks for these. The spin button's
 * STOP and AUTO faces have NO states: while one shows, the idle family is inactive
 * and, when the button is disabled, the face keeps the step-17 dim (`DISABLED_ALPHA`)
 * — there is no disabled STOP or AUTO art.
 */
const ALL_LOOKS: readonly ButtonLook[] = ['normal', 'hover', 'pressed', 'disabled'];
const HOVER_ONLY: readonly ButtonLook[] = ['normal', 'hover'];

/**
 * STEP 54 — THE SPIN BUTTON's WORDS, live text since kit 3 (the art draws none).
 * One per face, so the label follows whichever frame the button shows. Full words,
 * like every string in the game; the size is `game.spinLabelSize` in core/layout.ts.
 */
const SPIN_LABEL: Readonly<Record<SpinFace, string>> = { idle: 'SPIN', stop: 'STOP', auto: 'AUTO' };
const INK_SPIN_LABEL = 0xffffff;

/**
 * What the reels need in order to exist, handed in by `GameScreen`.
 *
 * TWO FIELDS AND NEITHER IS MATHS. `symbols` is §12.1's flat list of ids — the
 * field that exists so a renderer knows which textures to prepare — and `grid`
 * is a rectangle of those ids. No strip, no offset, no paytable, no payline
 * reaches this file or the one below it; the model did §8.2's arithmetic and
 * handed over the answer (§12.3).
 */
export interface ReelSetup {
  /** Every symbol this machine can show. TWO textures are prepared per entry. */
  readonly symbols: readonly string[];
  /** The five stops the reels start at rest on. §8.2's offsets. */
  readonly stops: readonly number[];
  /**
   * One symbol, at one row of one reel. `SlotModel.symbolAt`. Step 16.
   *
   * **THE `grid` FIELD THIS REPLACED WAS A RECTANGLE; THIS IS A FUNCTION, AND
   * THE CHANGE IS FORCED BY MOTION RATHER THAN CHOSEN.** A still reel needs one
   * rectangle. A spinning reel needs a different rectangle every frame, and
   * §11.4 says nothing may be allocated while spinning — so the scene cannot be
   * handed rectangles sixty times a second, and the only allocation-free way to
   * supply symbols is to be able to ask for them one at a time.
   *
   * §12.3's line has not moved: this is a FUNCTION the model supplies, so no
   * reelset, no offset arithmetic and no `%` reaches this file or `ReelView` or
   * `ReelSpin`. `GameScreen` holds the model and passes `symbolAt`, exactly as
   * it held the model and passed `gridAt`'s answer before.
   */
  readonly symbolAt: (reel: number, row: number) => string;
}

/**
 * §1.5 item 5's three labels: "Label switches `SPIN / STOP / AUTO`".
 *
 * Three frames in the shell atlas, each with the word baked in. Not an enum and
 * not a state — the screen computes it from the machine's state and autoplay's
 * boolean every time either changes, so it cannot go stale.
 */
export type SpinFace = 'idle' | 'stop' | 'auto';

export interface GameScene {
  /**
   * STEP 69 (L1): put every sheet made from a preloaded picture on the GPU — the
   * blurred symbols included — BEFORE the slot's cover lifts (`ui/pixiAssets.ts`'s
   * `uploadToGpu`, Pixi's prepare system). STEP 70: the sheets only, never the
   * stage (handing prepare the stage broke every BitmapText; see `uploadToGpu`).
   * Resolves with what was uploaded, for L8's statement.
   */
  uploadToGpu(): Promise<{ readonly sheets: number; readonly bytes: number }>;
  /**
   * The reels in motion — start, land, snap back (step 23; was `abort`), and where they are resting.
   *
   * REPLACED `setGrid` AT STEP 16. Until now the only way anything on this
   * screen changed was a rectangle of symbol ids handed in from above. That
   * could not survive motion: a moving reel needs a new rectangle every frame,
   * and pushing one in from `GameScreen` sixty times a second would put the
   * spin's clock in the screen's lifecycle object. So the scene owns the motion
   * and is given the two things it needs — a symbol lookup and a ticker — and
   * `GameScreen` says only *start*, *land on these five*, or *that failed*.
   *
   * §12.3 IS UNMOVED. `ReelSpin` holds a function, not a reelset; see
   * `ReelSetup.symbolAt`.
   */
  motion(): ReelSpin;

  /** TEMPORARY DEBUG: the reel view, for the mask toggle and the cell read-back. */
  reels(): ReelView;

  /**
   * Enable or disable the spin button. **ONE BOOLEAN, AND IT IS A STOPGAP.**
   *
   * §10.3 is "every button's enabled state derives from the machine", and the
   * machine is step 17. This is not that and must not grow into it: there is no
   * state here, only "a request is in flight, or it is not". `GameScreen` owns
   * the flag; this method is how the flag reaches a sprite.
   *
   * It exists at step 15 rather than waiting for step 17 because of debt item
   * 12 (was 17): two concurrent spins from one session with DIFFERENT
   * `clientRoundId`s can race the wallet on the server. A hammerable button
   * makes that reachable in one click, and a temporary button that can lose
   * money is not a temporary problem.
   */
  setSpinEnabled(enabled: boolean): void;

  /**
   * Which of the three baked labels the pill shows. Step 18.
   *
   * A TEXTURE SWAP AND NOTHING ELSE — see the construction. The SCREEN decides
   * which face is right, because the answer depends on the machine's state and
   * on whether autoplay is running, and this file knows about neither.
   */
  setSpinFace(face: SpinFace): void;

  /**
   * The hold sweep: 0 → 1 across the pill, `null` for no hold. Step 18.
   * `SpinButtonIntents` drives it; see `onHoldProgress`.
   */
  setHoldProgress(progress: number | null): void;

  /**
   * STEP 58: is `i` live? Its `.disabled` art and no presses while a round is
   * running — the SCREEN decides when (the same place it decides the spin button).
   */
  setInfoEnabled(enabled: boolean): void;

  /** Which of the two turbo frames the toggle shows. Step 18. */
  setTurbo(on: boolean): void;

  /**
   * THE BET STEPPER'S VALUE — a coin amount to print in `bar.betValue`. Step 22.
   *
   * The scene formats it (§9.5's one formatter, on change) and fits it inside
   * the brief's "padding 0 20". It is told the NUMBER and never the level: which
   * index is selected, and what it costs, are the screen's and the server's.
   */
  setBetValue(coins: number): void;

  /**
   * Which of `−` and `+` are live. Step 22. TWO BOOLEANS AND NO STATE — the
   * screen computes them from §10.3's `bet` column and the ladder's two ends,
   * exactly as it computes `setSpinEnabled`'s one.
   */
  setBetEnabled(minus: boolean, plus: boolean): void;

  /** TEMPORARY DEBUG, step 56: every chrome button's current art, both bars (what the sprite shows). */
  looks(): Record<string, string>;

  /** TEMPORARY DEBUG, step 54: the spin button's live label — its words, fitted size and room. */
  spinLabel(): { text: string; fontSize: number; width: number; maxWidth: number; x: number; y: number };

  /** TEMPORARY DEBUG, step 22: what the stepper shows, measured off its display objects. */
  betStepper(): {
    text: string;
    fontSize: number;
    width: number;
    maxWidth: number;
    tabular: boolean;
    caption: string;
    minusLive: boolean;
    plusLive: boolean;
    measured: { label: string; x: number; y: number; width: number; height: number }[];
  };

  /**
   * WHAT THE WIN PRESENTATION DRAWS THROUGH. Step 20; replaced step 19's
   * `showWin` / `frameCells` / `clearWin`, whose decisions — when to show the
   * total, when to clear it, what the box says after — now belong to
   * `WinPresentation`, which owns the stages. This scene only draws: frames
   * from the pool, one line of text in the win box, and the balance text held
   * on a number while it rolls.
   *
   * THE BOX DOES NOT GROW (§9.5, "nothing stretches"). `bar.winBox` is fixed at
   * 320 × 50 and the text is not fitted until step 21's `fitText`; step 19
   * measured the first overflowing total at 10²¹ (debt 33).
   */
  presentationSurface(): PresentationSurface;

  /**
   * The presentation's clock. Step 20. The scene calls `advance` every frame
   * with `app.ticker.deltaMS / motion().timeScale()` — the REELS' multiplier,
   * read at every tick, so turbo is one number for both (§11.3). `null`
   * detaches it. One ticker listener, added with the scene and removed with it.
   */
  setPresentationClock(advance: ((scaledMs: number) => void) | null): void;

  /**
   * TEMPORARY DEBUG: one frame of exactly `deltaMs` of wall time, for the reels
   * AND the presentation, then a render. `motion().manual(true)` first. Step
   * 20 — `motion().step` alone would move the reels and leave the stages
   * frozen, and a test of "turbo moves both" could not be taken by hand.
   */
  step(deltaMs: number): void;

  /**
   * TEMPORARY DEBUG, step 21: the pill's counter and flash, the win box's
   * fitted type, and the top bar's measured elements (for "the bar did not
   * reflow").
   */
  money(): {
    pill: ReturnType<TopBarPixiView['money']>;
    winBox: { text: string; fontSize: number; width: number; maxWidth: number; tabular: boolean };
    topBarMeasure: ReturnType<TopBarPixiView['measure']>;
    /** Step 30: the bar's level half — badge, caption and the fill's crop. */
    topBarLevel: ReturnType<TopBarPixiView['level']>;
  };

  /** TEMPORARY DEBUG: the win overlay, for measuring frames and pool counts. */
  winOverlay(): WinOverlay;

  /** TEMPORARY DEBUG: what the win box's text says, and how wide it rendered. */
  winBoxText(): { text: string; width: number; boxWidth: number };

  /**
   * STEP 62 (debt 122): a note about the CONNECTION that the win box shows
   * instead of whatever the round put there ("RECONNECTING..."), or `null` to
   * show the round's text again. While a note is up, the presentation's own
   * writes are kept, not shown, so clearing it shows the LATEST of them.
   */
  setConnectionNote(note: string | null): void;

  /**
   * The two things `SpinButtonIntents` needs to attach itself, and nothing
   * more. Step 18.
   *
   * **THE SCENE DOES NOT RECOGNISE GESTURES AND THE RECOGNISER DOES NOT
   * DRAW.** The recogniser needs a hit-testable sprite and the DOM canvas (for
   * `contextmenu`, which has no federated equivalent); handing those out is
   * narrower than handing the recogniser the scene, and it is the same
   * narrowing `topBarHost` gets.
   */
  spinButtonHost(): { button: Container; canvas: HTMLCanvasElement };

  /**
   * Release everything this scene created, and NOTHING IT DID NOT.
   *
   * That second half is the whole subject of step 06 and it has a name: the
   * over-destroy failure. See `destroy`'s implementation.
   */
  destroy(): void;

  /**
   * TEMPORARY DEBUG HANDLE, in the shape `window.topBar` and `window.lobby`
   * already have. Reports where each of the four sprites actually landed and
   * how big it actually is, MEASURED off the display objects rather than read
   * back out of `core/layout.ts` — a check that compared the layout to itself
   * would pass no matter what was on screen. It is how test A's table is taken,
   * and how lap 10 is compared with lap 1.
   *
   * It goes away when there is a real debug overlay (§10.6, step 17).
   */
  measure(): { label: string; x: number; y: number; width: number; height: number }[];

  /**
   * The runtime counters step 06 is graded on, read off the LIVE renderer.
   *
   * These are the two things that cannot be seen from outside — Pixi keeps the
   * ticker's listener list and a texture's destroyed flag privately — and they
   * are the two the build order names by name ("removing ticker listeners,
   * destroying textures"). Everything else the ten-lap test counts is measured
   * from the BROWSER instead of from here, on purpose: live `<canvas>`
   * elements, `window` listeners, WebGL contexts and DOM nodes are questions
   * about the page, and a page that asks the app whether the app leaked is not
   * a test.
   *
   * `sharedSources` is expected to read `destroyed: false` for all SEVEN even
   * AFTER this scene is gone. It was four at step 06, five when step 08 added
   * the top bar's background, six when step 13 added the symbols sheet, and
   * seven now that step 16 has opened the blurred one. A source that went to
   * `true` on teardown would mean the scene destroyed something it only
   * borrowed — which is the failure step 06 is looking for, not the success.
   */
  stats(): {
    tickerListeners: number;
    sharedSources: { url: string; destroyed: boolean; uid: number }[];
    rendererAlive: boolean;
  };
}

/**
 * Boot the renderer, draw the shell, hand back something that can be destroyed.
 *
 * A FACTORY FUNCTION AND NOT A CONSTRUCTOR, for the reason the top bar's view
 * factory exists: construction here is asynchronous (the renderer's `init`, the
 * textures, the bitmap font), and a constructor cannot await. The alternative —
 * `new GameScene()` then `await scene.init()` — has a window in which a
 * half-built object exists and can be called, and the caller has to remember
 * not to. There is no such object here: either `create` resolves and you have a
 * complete scene, or it throws and you have nothing to tidy up.
 *
 * @param shell the SHELL pack — the bottom bar and the win box are shell art,
 *   shared by every game. @param pack THIS GAME's pack — the background and the
 *   reel frame. Two packs and not one, because that split is what makes a game
 *   replaceable: `bar.bg` is the platform's furniture and `game.bg` is Synth
 *   Run's.
 * @param topBarHost the top bar's CONTROLLER, narrowed to two methods. It is
 *   page-lived and was built before the router; this scene adds a view to it on
 *   entry and removes it on exit. The scene never sees the model, the DOM view
 *   or the controller class — only somewhere to attach.
 */
export async function createGameScene(
  host: HTMLElement,
  shell: Assets,
  pack: Assets,
  topBarHost: TopBarViewHost,
  setup: ReelSetup,
  /**
   * The turbo toggle was pressed. **A CALLBACK, NOT A BOOLEAN.**
   *
   * The scene reports the press and is told the answer through `setTurbo`; it
   * never holds the flag. §10.5 says turbo is never a state, and the reason it
   * lives on `GameScreen` rather than here is that §11.3 requires the SAME
   * boolean to shorten the win presentation (step 20) and the money counters
   * (step 21), neither of which this file will own.
   *
   * **THE SPIN BUTTON'S CALLBACK IS GONE.** It was `onSpin: () => void` and it
   * was wired to `pointertap`; step 18 replaced it with `spinButtonHost()`,
   * because a hold cannot be recognised from a tap event. See
   * `SpinButtonIntents.ts`.
   */
  onTurbo: () => void,
  /**
   * `−` (`-1`) or `+` (`+1`) was tapped. Step 22. **A CALLBACK, NOT A LEVEL**, on
   * `onTurbo`'s argument: the scene reports the press and is told what to show
   * through `setBetValue` and `setBetEnabled`. It never holds the level, and it
   * never sees the ladder.
   */
  onBet: (delta: -1 | 1) => void,
  /**
   * STEP 58: the info button (`i`) was pressed. A CALLBACK, like `onTurbo`: the
   * scene reports the press; the screen owns the paytable and when it may open.
   */
  onInfo: () => void = () => {},
): Promise<GameScene> {
  const booted: BootedApp = await createApp(host);
  const { app } = booted;

  // One container for everything this scene draws, so teardown has ONE root to
  // destroy rather than a list to keep in step with what was added. A list is
  // the thing that goes stale when step 13 adds the grid and forgets.
  const root = new Container();
  root.label = 'game-shell';
  app.stage.addChild(root);

  // Every sheet this scene draws from, recorded as it is borrowed. Used ONLY by
  // `stats()` below, to answer "are the things I did not own still alive?".
  // It is a list of URLs and not of textures on purpose: holding the textures
  // would give this closure a reason to keep them, which is the opposite of
  // what the list exists to check.
  const borrowed: string[] = [];
  const borrow = (assets: Assets, id: string): string => {
    const url = assets.frameFor(id).imageUrl;
    if (!borrowed.includes(url)) borrowed.push(url);
    return url;
  };
  borrow(pack, 'game.bg');
  borrow(pack, 'game.frame');
  if (pack.hasFrame(REEL_COVER)) borrow(pack, REEL_COVER); // step 107: only some games have one
  borrow(shell, 'bar.bg');
  borrow(shell, 'bar.winBox');
  // STEP 08's FIFTH SOURCE. The top bar draws from two files: the shell atlas,
  // which `bar.winBox` already put in this list, and `topbar-bg.png`, which is a
  // standalone file and is new. It is recorded here because the over-destroy
  // check is only as good as the list it walks — a source the scene borrows and
  // this list does not name is a source that could be destroyed with nothing
  // reporting it. The BITMAP FONTS are deliberately not in it: they are not
  // Textures, `PixiAssets.get<Texture>` cannot answer for them, and a row that
  // could only ever throw is worse than an honest gap.
  borrow(shell, 'topbar.bg');
  // STEP 13's SIXTH SOURCE — the symbols sheet. It is one file for all ten
  // symbols, so one entry covers the whole grid, and it is BORROWED exactly like
  // the other five: `ReelView` owns the ten Texture rectangles it cuts out of it
  // and destroys those, and never touches the decoded sheet underneath. The
  // ten-lap test watches this row's `uid` stay constant and its `destroyed` stay
  // false across entries, which is the over-destroy check applied to an atlas
  // rather than to a loose image.
  // STEP 95: every sheet this GAME's own symbols are on, asked of its pack. It named
  // one of Synth Run's symbols here until the second game had no such picture. One
  // sheet for Synth Run's ten, as before; a game may use more.
  const drawn = pack.ids().filter((id) => id.startsWith('symbol.') && !id.startsWith('symbol.thumb.'));
  for (const id of drawn.filter((i) => !i.startsWith('symbol.blur.'))) borrow(pack, id);
  // STEP 16's SEVENTH SOURCE — the BLURRED symbols sheet. A second 2048px file,
  // borrowed on exactly the same terms as the sharp one, and in this list for
  // exactly the same reason: the over-destroy check is only as good as the list
  // it walks. `ReelView` now cuts TWENTY Texture rectangles out of two sheets
  // and destroys all twenty; if it ever destroyed a SOURCE instead, this row
  // would flip to `destroyed: true` while the game still looked fine — until
  // the next entry drew nothing. One line here is what makes the ten-lap table
  // able to say that did not happen.
  for (const id of drawn.filter((i) => i.startsWith('symbol.blur.'))) borrow(pack, id);

  // The four sprites, in paint order: background, frame, bar, win box. Each one
  // is (manifest id, pack, position from core/layout.ts) and nothing else —
  // there is no size and no coordinate in any of these four lines.
  // STEP 107: the first two are `backdrop.ts`'s now, with the optional cover between them:
  // background → cover (if the pack has one) → frame. The reels are added after `root`, above all three.
  await drawBackdrop(root, pack);
  root.addChild(await pixiSprite(shell, 'bar.bg', game.bottomBar));

  const winBox = await pixiSprite(shell, 'bar.winBox', game.winBox);
  root.addChild(winBox);
  // KEPT AS A HANDLE AS OF STEP 19: the win box's one line of text now changes
  // — `PRESS SPIN TO PLAY` until the first win, then the total.
  const winMessage = await idleMessage(shell, winBox);
  root.addChild(winMessage);

  // STEP 21 — THE WIN BOX's TEXT IS FITTED (§9.5, debt 33's display half).
  // The box is fixed art; the type shrinks. Room = the box's own width from
  // the manifest, minus `game.winBoxTextInset` at each end (280 today). The
  // ruler is an off-stage `BitmapText` in the message's own family — its
  // `width` is the `.fnt` advance sum exactly (debt 6: Pixi's bounds are
  // displaced in Y only). Cached by string SHAPE, so a count-up measures once
  // per digit count, not once per frame.
  const winRuler = new BitmapText({ text: '', style: { fontFamily: winMessage.style.fontFamily, fontSize: IDLE_MESSAGE_SIZE } });
  const winFitter = createTextFitter(winBox.width - 2 * game.winBoxTextInset, IDLE_MESSAGE_SIZE, (text, size) => {
    winRuler.text = text;
    winRuler.style.fontSize = size;
    return winRuler.width;
  });
  const showWinText = (text: string): void => {
    if (text === winMessage.text) return;
    winMessage.text = text;
    const size = winFitter.fit(text);
    if (size !== winMessage.style.fontSize) winMessage.style.fontSize = size;
  };
  // STEP 62: the connection's note outranks the round's text (`setConnectionNote`).
  let connectionNote: string | null = null;
  let roundText = winMessage.text;
  const setWinText = (text: string): void => {
    roundText = text;
    if (connectionNote === null) showWinText(text);
  };


  // ---------------------------------------------------------------------
  // THE TEMPORARY SPIN BUTTON (§13 row 15). REAL ART, NOT A DEBUG RECTANGLE.
  //
  // `bar.spin.idle` is in the shell atlas at 180 × 64, anchored [0.5, 0.5], and
  // its position is `core/layout.ts`'s `game.spinButton`. CLAUDE.md: "nothing
  // an artist will draw is ever a `Graphics` call" — the artist has drawn this
  // one, so drawing a placeholder over the top of it would be the rule inverted.
  //
  // **ONE FRAME, DELIBERATELY.** `bar.spin.stop`, `bar.spin.auto` and
  // `bar.spin.holdFill` are in the same atlas and are NOT touched: the label
  // switching `SPIN → STOP → AUTO` and the hold-to-autoplay fill are step 18's
  // three intents, and loading their art here would be building the affordance
  // for a behaviour that does not exist. `idle` is the only frame a button that
  // can only be pressed once at a time needs.
  //
  // A CHILD OF `root`, unlike the reels and the top bar. The ownership rule is
  // the one this file keeps repeating: `root.destroy({children, texture})` is
  // correct for a sprite holding a Texture of its own, which this is (it comes
  // from `frameTexture` like the other four). The reels are siblings because
  // thirty-five sprites SHARE ten textures; nothing is shared here.
  const spinButton = await pixiSprite(shell, 'bar.spin.idle', game.spinButton);
  spinButton.label = 'bar.spinButton';
  // `static` rather than `dynamic`: the button does not need hit-testing on
  // every frame, only when a pointer event happens. `dynamic` is for things
  // that move under a stationary cursor, and nothing here moves.
  spinButton.eventMode = 'static';
  spinButton.cursor = 'pointer';
  root.addChild(spinButton);

  // ---------------------------------------------------------------------
  // STEP 18's THREE FACES. A TEXTURE SWAP, AND NOTHING DRAWS TEXT.
  //
  // `SPIN / STOP / AUTO` are BAKED INTO THE ART — the manifest says
  // `"note": "label baked in"` on all three — so the label switches by pointing
  // the sprite at a different rectangle of the same sheet. Nothing is scaled,
  // nothing is tinted and no `BitmapText` sits on the pill.
  //
  // All three are 180 × 56 and anchored [0.5, 0.5], so the swap cannot move the
  // button. Resolved here, at construction, rather than when a face is first
  // needed: a `STOP` frame that failed to resolve would be a blank button at
  // the exact moment the player is reaching for it.
  const spinFaces = {
    idle: spinButton.texture,
    stop: await frameTexture(shell.frameFor('bar.spin.stop')),
    auto: await frameTexture(shell.frameFor('bar.spin.auto')),
  };
  // STEP 56: the SPIN face's states (hover, pressed, disabled), by the shared rule.
  // Inactive while STOP or AUTO shows (they have no states).
  const spinLook = await pixiStateButton(spinButton, shell, 'bar.spin.idle', ALL_LOOKS);
  let spinFace: SpinFace = 'idle';
  /** The step-17 dim, now ONLY for a disabled STOP / AUTO face (no disabled art); the label dims with it. */
  const dimSpin = (): void => {
    spinButton.alpha = spinLook.disabled && spinFace !== 'idle' ? DISABLED_ALPHA : 1;
    spinLabel.alpha = spinLook.disabled ? DISABLED_ALPHA : 1;
  };

  // ---------------------------------------------------------------------
  // THE HOLD SWEEP — `bar.spin.holdFill`, REVEALED LEFT TO RIGHT BY A MASK.
  //
  // The manifest calls it "white overlay revealed left-to-right during a 600ms
  // hold", which is a description of a REVEAL and not of a growing rectangle.
  //
  // **THE FILL IS A SPRITE AT ITS OWN SIZE AND THE MASK IS THE THING THAT
  // MOVES.** Two rules meet here and both point the same way. "Nothing
  // stretches": a sprite whose `width` is animated from 0 to 180 is a stretched
  // sprite, and the artist's gradient would squash with it. "Nothing an artist
  // will draw is ever a `Graphics` call": a rectangle drawn as the fill would
  // be a placeholder for art that already exists.
  //
  // The MASK is a `Graphics` and that is the exemption `ReelView` already
  // argued and this project already ruled on — invisible geometry, no manifest
  // id, never composited, and no future asset replaces it.
  const holdFill = await pixiSprite(shell, 'bar.spin.holdFill', game.spinButton);
  holdFill.label = 'bar.spinButton.holdFill';
  holdFill.visible = false;

  // ---------------------------------------------------------------------
  // THE PILL'S RECTANGLE, FROM THE MANIFEST AND THE LAYOUT — NOT FROM
  // `getBounds()`, AND THAT IS A BUG FIX RATHER THAN A PREFERENCE.
  //
  // The first draft read `holdFill.getBounds()`. It returned an EMPTY
  // rectangle, because the sprite is created hidden and Pixi gives an
  // invisible display object zero bounds — so the mask was drawn 0 × 0, the
  // masked fill rendered as nothing, and the sweep never appeared on screen
  // while every flag said it was on. Caught by screenshotting it rather than
  // by reading the code: `mask.getBounds()` read `0,0 0x0` with
  // `fill.visible: true` beside it.
  //
  // The rectangle is therefore derived the way every other rectangle in this
  // client is: a POSITION from `core/layout.ts` and a SIZE plus an ANCHOR from
  // the manifest. No art size is written here, `0.5` is not assumed, and the
  // answer does not depend on whether anything is currently visible.
  const holdFrame = shell.frameFor('bar.spin.holdFill');
  const holdWidth = holdFrame.width;
  const holdHeight = holdFrame.height;
  const holdLeft = game.spinButton.x - holdFrame.anchor[0] * holdWidth;
  const holdTop = game.spinButton.y - holdFrame.anchor[1] * holdHeight;

  const holdMask = new Graphics();
  holdMask.label = 'bar.spinButton.holdFill.mask';
  holdFill.mask = holdMask;
  root.addChild(holdMask);
  root.addChild(holdFill);

  // ---------------------------------------------------------------------
  // STEP 54 — THE LABEL IS LIVE TEXT. Kit 3's spin art draws no word (the house
  // rule: no text in art), so SPIN / STOP / AUTO are a `BitmapText` over the
  // button, in `bitmapfont.bold`, centred on `game.spinButton`, changed by
  // `setSpinFace` with the frame. It starts at `game.spinLabelSize` and only ever
  // SHRINKS, to the button's own width (the manifest's) less `modal.buttonInset`
  // each side — the kit's button rule. Above the hold sweep, and it takes no
  // presses (`eventMode 'none'`): the button under it is what the player presses.
  const spinBold = await bitmapFontFamily(shell, 700);
  const spinLabel = new BitmapText({
    text: '',
    style: { fontFamily: spinBold, fontSize: game.spinLabelSize, fill: INK_SPIN_LABEL },
  });
  spinLabel.label = 'bar.spinButton.label';
  spinLabel.anchor.set(0.5, 0.5);
  spinLabel.position.set(game.spinButton.x, game.spinButton.y);
  spinLabel.eventMode = 'none';
  root.addChild(spinLabel);
  const spinRoom = spinButton.width - 2 * modal.buttonInset;
  const spinRuler = new BitmapText({ text: '', style: { fontFamily: spinBold, fontSize: game.spinLabelSize } });
  const spinFitter = createTextFitter(spinRoom, game.spinLabelSize, (text, size) => {
    spinRuler.text = text;
    spinRuler.style.fontSize = size;
    return spinRuler.width;
  });
  const setSpinLabel = (face: SpinFace): void => {
    const text = SPIN_LABEL[face];
    if (text === spinLabel.text) return;
    spinLabel.text = text;
    const size = spinFitter.fit(text);
    if (size !== spinLabel.style.fontSize) spinLabel.style.fontSize = size;
  };
  setSpinLabel('idle');

  /**
   * 0 → 1 across the pill, or `null` for "no hold". Redrawn rather than
   * scaled: a mask whose `scale.x` is animated would be a stretched mask, and
   * while a mask is invisible geometry its EDGE is the thing the player sees.
   */
  const setHoldProgress = (progress: number | null): void => {
    if (progress === null || progress <= 0) {
      holdFill.visible = false;
      return;
    }
    holdFill.visible = true;
    holdMask.clear();
    holdMask.rect(holdLeft, holdTop, holdWidth * Math.min(1, progress), holdHeight).fill(0xffffff);
  };

  // ---------------------------------------------------------------------
  // THE TURBO TOGGLE — design brief §1.5 item 4, "its own separate toggle
  // button, not a mode of the spin button".
  //
  // Two frames, 64 × 50, at `core/layout.ts`'s `game.turboToggle`. Like the
  // spin button it is REAL ART and not a drawn rectangle, and like the spin
  // button its position is the mockup's — see the layout's note.
  //
  // §10.5: TURBO IS NEVER A STATE. This file draws a boolean it is told; the
  // boolean lives on `GameScreen` and the only thing it does is choose between
  // `timing.timeScale.normal` and `.turbo`.
  const turboToggle = await pixiSprite(shell, 'bar.turbo.off', game.turboToggle);
  turboToggle.label = 'bar.turboToggle';
  turboToggle.eventMode = 'static';
  turboToggle.cursor = 'pointer';
  const turboFaces = {
    off: turboToggle.texture,
    on: await frameTexture(shell.frameFor('bar.turbo.on')),
  };
  // A PLAIN TAP, and `pointertap` is right for it in a way it was not right for
  // the spin button: a toggle has no hold, no second meaning and no duration to
  // measure, so the one event that already means "pressed and released on the
  // same object" is exactly the gesture.
  turboToggle.on('pointertap', onTurbo);
  root.addChild(turboToggle);
  // STEP 56: hover only, for each face — two families on one sprite, one active.
  const turboOffLook = await pixiStateButton(turboToggle, shell, 'bar.turbo.off', HOVER_ONLY);
  const turboOnLook = await pixiStateButton(turboToggle, shell, 'bar.turbo.on', HOVER_ONLY, { normal: turboFaces.on, active: false });
  let turboOn = false;
  // The sheet this button draws from is the shell atlas, which `bar.winBox`
  // already recorded — `borrow` de-duplicates by URL, so this adds no row to
  // `stats().sharedSources` and the table stays at six. It is called anyway
  // because the list means "every sheet this scene draws from", and a scene
  // that drew from a sheet its own list did not name would be the exact gap
  // step 08 added `topbar.bg` to close.
  borrow(shell, 'bar.spin.idle');

  // ---------------------------------------------------------------------
  // THE BET STEPPER — design brief §1.5 item 2. Step 22.
  //
  // `[− 44×46] [ value, padding 0 20 ] [+ 44×46]`, three shell-atlas sprites at
  // `core/layout.ts`'s mock.py positions. REAL ART, like the spin button and
  // the turbo toggle; the `−` and `+` glyphs are baked into their frames.
  //
  // `TOTAL BET` IS LIVE TEXT, because it is NOT in the art — step 22's report
  // cropped `bar.betValue` and found an empty inset box. So both lines on it
  // are `BitmapText`: the value in the bold family (the manifest's "numbers,
  // labels, every counter"), the caption in the medium one, as the mockup set
  // them. The caption never changes; the value is formatted and FITTED on
  // change, to the box's manifest width less the brief's padding at each end —
  // `fitText`, which step 21 built and left with nothing to apply to.
  //
  // `−` AND `+` ARE PLAIN TAPS (`pointertap`), on the turbo toggle's argument:
  // no hold, no second meaning, nothing to measure. The screen decides whether
  // a tap may change the level; a dead button also has `eventMode 'none'`, so a
  // tap on it never reaches the screen at all.
  // STEP 55 — THE INFO BUTTON, `bar.info`, at `game.infoButton` (the owner's
  // approved layout): the bar's left end. INERT this step — a press logs and does
  // nothing else; step 58 gives it the paytable.
  const infoButton = await pixiSprite(shell, 'bar.info', game.infoButton);
  infoButton.label = 'bar.info';
  infoButton.eventMode = 'static';
  infoButton.cursor = 'pointer';
  infoButton.on('pointertap', () => {
    // STEP 58: the paytable. A disabled `i` has `eventMode 'none'` and never gets here.
    if (import.meta.env.DEV) log.input(() => '[bar] info pressed → PAYTABLE');
    onInfo();
  });
  root.addChild(infoButton);
  // STEP 56: its states (hover, pressed; disabled from step 58).
  const infoLook = await pixiStateButton(infoButton, shell, 'bar.info', ALL_LOOKS);

  const betMinus = await pixiSprite(shell, 'bar.betMinus', game.betMinus);
  betMinus.label = 'bar.betMinus';
  betMinus.eventMode = 'static';
  betMinus.cursor = 'pointer';
  betMinus.on('pointertap', () => {
    onBet(-1);
  });
  root.addChild(betMinus);

  const betBox = await pixiSprite(shell, 'bar.betValue', game.betValue);
  betBox.label = 'bar.betValue';
  root.addChild(betBox);

  const betPlus = await pixiSprite(shell, 'bar.betPlus', game.betPlus);
  betPlus.label = 'bar.betPlus';
  betPlus.eventMode = 'static';
  betPlus.cursor = 'pointer';
  betPlus.on('pointertap', () => {
    onBet(1);
  });
  root.addChild(betPlus);

  const [betBold, betMedium] = await Promise.all([bitmapFontFamily(shell, 700), bitmapFontFamily(shell, 500)]);
  const betValueText = new BitmapText({
    text: '',
    style: { fontFamily: betBold, fontSize: BET_VALUE_SIZE, fill: INK_BET_VALUE },
  });
  betValueText.label = 'bar.betValue.text';
  betValueText.anchor.set(0.5, 0.5);
  betValueText.position.set(game.betValueText.x, game.betValueText.y);
  root.addChild(betValueText);

  const betCaption = new BitmapText({
    text: 'TOTAL BET',
    style: { fontFamily: betMedium, fontSize: BET_CAPTION_SIZE, fill: INK_BET_CAPTION },
  });
  betCaption.label = 'bar.betValue.caption';
  betCaption.anchor.set(0.5, 0.5);
  betCaption.position.set(game.betCaption.x, game.betCaption.y);
  root.addChild(betCaption);

  // The fitter: the win box's recipe exactly — an off-stage ruler in the text's
  // own family, cached by string shape — against the brief's padding.
  const betRoom = betBox.width - 2 * game.betValueTextInset;
  const betRuler = new BitmapText({ text: '', style: { fontFamily: betBold, fontSize: BET_VALUE_SIZE } });
  const betFitter = createTextFitter(betRoom, BET_VALUE_SIZE, (text, size) => {
    betRuler.text = text;
    betRuler.style.fontSize = size;
    return betRuler.width;
  });

  // STEP 56: `−` and `+` have state art; `setBetEnabled` drives their `.disabled`
  // (which also stops presses), replacing step 22's alpha dim.
  const minusLook = await pixiStateButton(betMinus, shell, 'bar.betMinus', ALL_LOOKS);
  const plusLook = await pixiStateButton(betPlus, shell, 'bar.betPlus', ALL_LOOKS);

  // ---------------------------------------------------------------------
  // THE TOP BAR (§6.3). A SIBLING OF `root`, NOT A CHILD, and that is the one
  // structural decision in this block.
  //
  // `root` is destroyed with `{ children: true, texture: true }`, which is
  // correct for everything this scene drew — and the bar is not that. It is
  // owned by the view, which has its own `destroy` obeying the same rules, and
  // it has to be detached from the controller before it dies. Making it a child
  // of `root` would mean the bar was destroyed by a line that knows nothing
  // about the controller still holding a reference to it.
  //
  // Added to `app.stage` AFTER `root`, so it paints on top of everything the
  // game draws — which is what the DOM bar's z-index 1 buys on the lobby.
  //
  // `topBarHost` is BOTH arguments — it is the controller, narrowed. The view
  // reports presses to it and the scene attaches to it; there is nothing else a
  // screen needs from the bar, and nothing else it is given.
  const bar: TopBarPixiView = await createTopBarPixiView(app.stage, shell, topBarHost);
  topBarHost.attach(bar);

  // ---------------------------------------------------------------------
  // THE REELS (§11.4). A SIBLING OF `root`, FOR ONE REASON: OWNERSHIP.
  //
  // `root` is destroyed with `{ children: true, texture: true }`, which is
  // right for the five sprites it holds — each has a Texture of its own, made
  // by `frameTexture`. The reels are not that: thirty-five sprites share ten
  // textures, because sharing is what makes a texture SWAP possible, and the
  // sweep would destroy each of the ten up to seven times. So `ReelView` owns
  // them and has its own `destroy`, exactly as the top bar does.
  //
  // INSERTED AT INDEX 1, between `root` and the bar. Above the game shell so
  // the mask's behaviour is visible rather than hidden behind the reel frame —
  // which matters for the mask-off test — and below the top bar, which paints
  // over everything (§6.3).
  const reels = await createReelView(pack, setup.symbols);
  app.stage.addChildAt(reels.container, 1);

  // THE WIN OVERLAY (step 19). INDEX 2: above the reels, below the top bar, and
  // a SIBLING of the reels rather than a child of any reel's masked column —
  // see `WinOverlay.ts` for why outside the masks. Fifteen sprites, built here
  // once, hidden until a win.
  const overlay = await createWinOverlay(shell);
  app.stage.addChildAt(overlay.container, 2);

  // THE PRESENTATION'S CLOCK (step 20). ONE listener, for the life of the
  // scene, doing nothing until a presentation is attached. The multiplier is
  // read from `motion` ON EVERY TICK, so there is no copy of it here to go
  // stale: the reels and the stages divide by the same number, always.
  let presentationAdvance: ((scaledMs: number) => void) | null = null;
  const presentationTick = (): void => {
    const scaled = app.ticker.deltaMS / motion.timeScale();
    presentationAdvance?.(scaled);
    // STEP 21: the pill's counter and flash, on the SAME scaled delta, in the
    // same tick — one clock for the win box and the balance (§9.6), and one
    // multiplier for the reels, the presentation and the counters (§11.3).
    bar.advance(scaled);
  };

  // THE MOTION, AND IT DRAWS THE FIRST GRID AS A SIDE EFFECT OF EXISTING.
  // `ReelSpin`'s constructor places the reels at rest on `setup.stops`, so
  // there is no separate first `setGrid` call to keep in step with it — which
  // is the same reason `ReelView` has one `slotY` rather than a formula for
  // construction and another for motion.
  //
  // It takes the whole `app` because it needs two things from it: the ticker to
  // add its one listener to, and the renderer for the manual-stepping debug
  // handle the acceptance tests drive.
  const motion = new ReelSpin(app, reels, setup.symbolAt, setup.stops, setup.symbols);
  app.ticker.add(presentationTick);

  return {
    // STEP 70 (hotfix): the preloaded sheets only — never the stage (see uploadToGpu).
    uploadToGpu: () => uploadToGpu(app.renderer),

    motion(): ReelSpin {
      return motion;
    },

    reels(): ReelView {
      return reels;
    },

    setSpinFace(face): void {
      // STEP 56: the idle face is drawn by its state rule; STOP / AUTO by their one frame.
      spinFace = face;
      if (face === 'idle') {
        spinLook.setActive(true);
      } else {
        spinLook.setActive(false);
        spinButton.texture = spinFaces[face];
      }
      dimSpin();
      setSpinLabel(face); // step 54: the words follow the frame
    },

    setHoldProgress(progress): void {
      setHoldProgress(progress);
    },

    setTurbo(on): void {
      // STEP 56: switch the active family; it paints its current look (hover kept).
      turboOn = on;
      (on ? turboOffLook : turboOnLook).setActive(false);
      (on ? turboOnLook : turboOffLook).setActive(true);
    },

    setBetValue(coins): void {
      const text = formatCoins(coins);
      if (text === betValueText.text) return;
      betValueText.text = text;
      const size = betFitter.fit(text);
      if (size !== betValueText.style.fontSize) betValueText.style.fontSize = size;
    },

    setInfoEnabled(enabled): void {
      if (infoLook.disabled === enabled) infoLook.setDisabled(!enabled); // step 58
    },

    setBetEnabled(minus, plus): void {
      minusLook.setDisabled(!minus);
      plusLook.setDisabled(!plus);
    },

    betStepper() {
      const measured = [betMinus, betBox, betPlus, betValueText, betCaption].map((node) => {
        const b = node.getBounds();
        return { label: node.label, x: round2(b.x), y: round2(b.y), width: round2(b.width), height: round2(b.height) };
      });
      return {
        text: betValueText.text,
        fontSize: betValueText.style.fontSize,
        width: round2(betValueText.width),
        maxWidth: betRoom,
        tabular: betFitter.tabular,
        caption: betCaption.text,
        minusLive: betMinus.eventMode === 'static',
        plusLive: betPlus.eventMode === 'static',
        measured,
      };
    },

    presentationSurface(): PresentationSurface {
      return {
        frame: (cells) => {
          overlay.frame(cells);
        },
        clearFrames: () => {
          overlay.clear();
        },
        setBoxText: (text) => {
          setWinText(text);
        },
      };
    },

    setPresentationClock(advance): void {
      presentationAdvance = advance;
    },

    step(deltaMs): void {
      const scaled = deltaMs / motion.timeScale();
      presentationAdvance?.(scaled);
      bar.advance(scaled);
      motion.step(deltaMs);
    },

    money() {
      return {
        pill: bar.money(),
        winBox: {
          text: winMessage.text,
          fontSize: winMessage.style.fontSize,
          width: winMessage.width,
          maxWidth: winBox.width - 2 * game.winBoxTextInset,
          tabular: winFitter.tabular,
        },
        topBarMeasure: bar.measure(),
        topBarLevel: bar.level(),
      };
    },

    winOverlay(): WinOverlay {
      return overlay;
    },

    winBoxText() {
      return { text: winMessage.text, width: round2(winMessage.width), boxWidth: winBox.width };
    },

    setConnectionNote(note): void {
      connectionNote = note;
      showWinText(note ?? roundText);
    },

    spinButtonHost() {
      return { button: spinButton, canvas: app.canvas };
    },

    setSpinEnabled(enabled): void {
      // TWO PROPERTIES AND NO STATE. `eventMode` is what actually stops a
      // press — an `alpha` change alone would be a button that looks dead and
      // still fires — and the alpha is what stops it being a button that IS
      // dead and looks alive. Both matter: step 17 replaces the decision, not
      // the pair of properties.
      // STEP 56: `.disabled` art for the SPIN face (the state rule also sets
      // `eventMode`, which is what stops a press); a disabled STOP / AUTO face
      // keeps the dim, as it has no disabled art. The label dims either way.
      spinLook.setDisabled(!enabled);
      dimSpin();
    },

    looks() {
      return {
        ...bar.looks(),
        'bar.info': infoLook.art,
        'bar.betMinus': minusLook.art,
        'bar.betPlus': plusLook.art,
        'bar.spin': spinFace === 'idle' ? spinLook.art : `bar.spin.${spinFace} (alpha ${String(spinButton.alpha)})`,
        'bar.turbo': (turboOn ? turboOnLook : turboOffLook).art,
      };
    },

    spinLabel() {
      return {
        text: spinLabel.text,
        fontSize: spinLabel.style.fontSize,
        width: round2(spinLabel.width),
        maxWidth: spinRoom,
        x: spinLabel.x,
        y: spinLabel.y,
      };
    },

    measure() {
      // IT WALKS `app.stage` AND NOT `root` AS OF STEP 08, and the change is the
      // point rather than a side effect. The bar's sixteen display objects are a
      // sibling of `root`, so a table built from `root.children` would be blind
      // to the thing this step added — and the ten-lap sprite-bounds hash that
      // replaced the void canvas hash is computed from exactly this table. A
      // check that cannot see the new work is the same defect the maintenance
      // pass found in the pixel hash, one step later.
      //
      // Containers are included alongside leaves, so `game-shell` and `top-bar`
      // each report the union of what they hold — which is how "the bar is 1180
      // × 66 at the origin" is read off the screen rather than off the layout.
      const out: { label: string; x: number; y: number; width: number; height: number }[] = [];
      const walk = (node: Container): void => {
        for (const child of node.children) {
          const b = child.getBounds();
          out.push({
            label: child.label,
            // TWO DECIMALS AS OF STEP 08, not whole pixels. Sprite bounds are
            // integers either way; TEXT bounds are not, and rounding x and width
            // independently moved a derived CENTRE by up to half a pixel — which
            // is precisely the quantity test A compares between the two bars. A
            // measurement whose own rounding is the same size as the thing it is
            // measuring cannot answer the question.
            x: round2(b.x),
            y: round2(b.y),
            width: round2(b.width),
            height: round2(b.height),
          });
          if (child instanceof Container) walk(child);
        }
      };
      walk(app.stage);
      return out;
    },

    stats() {
      // Pixi's Ticker is a linked list of listeners with no public count, so it
      // is walked. `_head` is internal, which is exactly why this lives behind
      // a debug method rather than being asserted anywhere in real code.
      let tickerListeners = 0;
      for (
        let node = (app.ticker as unknown as { _head: { next: unknown } | null })._head ?? null;
        node !== null;
        node = node.next as { next: unknown } | null
      ) {
        tickerListeners += 1;
      }
      return {
        tickerListeners,
        // THE OVER-DESTROY CHECK, STATED POSITIVELY. Every source this scene
        // borrowed from the shared cache, and whether it is still usable. All
        // five must read `false` AFTER this scene is destroyed — that is what
        // "destroy display objects, not what the cache owns" means, and it is
        // the one property the ten-lap counters cannot see.
        sharedSources: borrowed.map((url) => {
          const source = PixiAssets.get<Texture>(url).source;
          // `uid` is Pixi's own per-object identity. It is reported because
          // "is it destroyed?" turned out not to be a sufficient question:
          // a source that was destroyed and then silently REPLACED by a fresh
          // one reads `destroyed: false` and looks perfectly healthy. The uid
          // is what tells those two apart — same uid across laps means the
          // cache genuinely handed back the same decoded image.
          return { url, destroyed: source.destroyed, uid: source.uid };
        }),
        rendererAlive: app.renderer !== null,
      };
    },

    destroy(): void {
      // THE BAR FIRST, AND DETACHED BEFORE IT IS DESTROYED. Two orderings, both
      // load-bearing:
      //
      //  - detach before destroy, because `detach` is what puts the DOM bar back
      //    on screen. Destroying first would leave a window — one synchronous
      //    block wide, but a window — in which the controller still holds a view
      //    whose display objects are gone, and the next model change would render
      //    into it.
      //  - the bar before `root`, so the screen comes apart in the reverse of the
      //    order it was built.
      //
      // THERE IS NO PAINT BETWEEN THESE TWO LINES, which is why the handover is
      // not a flicker: this whole method runs inside `GameScreen.teardown`, in one
      // task, and the browser composites once at the end of it. Watched failing on
      // purpose in the step doc — skip the `detach` and the page has NO bar at all
      // on the way back to the lobby.
      topBarHost.detach(bar);
      bar.destroy();

      // THE REELS, BEFORE `root`, and by their own method rather than by the
      // sweep below. Thirty-five sprites, five masks and ten Textures go; the
      // decoded 2048px sheet they were cut from does not, because it is the
      // asset cache's and the next entry expects it.
      // THE TICKER LISTENER FIRST, AND BEFORE THE VIEW IT DRAWS INTO. `ReelSpin`
      // holds the scene's one non-Pixi ticker listener and a promise that a
      // caller may be awaiting; destroying it removes the listener and settles
      // the promise. Doing it after `reels.destroy()` would leave one frame in
      // which the listener could run against destroyed textures.
      motion.destroy();
      // The presentation's listener, beside the motion's and for its reason:
      // nothing may tick into a scene that is coming apart.
      app.ticker.remove(presentationTick);
      presentationAdvance = null;
      // Step 21's off-stage ruler; `root`'s sweep never reaches it. Step 22's
      // stepper ruler beside it, for the same reason.
      winRuler.destroy();
      betRuler.destroy();
      spinRuler.destroy(); // step 54

      reels.destroy();

      // THE WIN OVERLAY, by its own method, for the reels' reason: fifteen
      // sprites share ONE Texture, so the sweep below would destroy it fifteen
      // times. It destroys the Texture once and leaves the shell atlas alone.
      overlay.destroy();

      // ---------------------------------------------------------------
      // THE ONE LINE THE STEP IS ABOUT.
      //
      //   children:      true  — destroy the whole subtree I built
      //   texture:       true  — destroy the sub-Textures I created, which are
      //                          mine: `ui/pixiAssets.ts`'s `frameTexture` makes a
      //                          new Texture per sprite, on a shared source
      //   textureSource: FALSE — DO NOT TOUCH THE SHARED ASSET CACHE
      //
      // The third is the trap. A `TextureSource` is the decoded image itself,
      // and it is owned by Pixi's `Assets` cache, keyed by URL, shared by every
      // sprite that ever draws from that file — including the ones the NEXT
      // visit to this game will create. Destroying it here releases something
      // this scene borrowed, and the symptom is the cruellest kind: the first
      // entry looks perfect, every counter in the teardown test reads zero,
      // memory genuinely does not grow — and the second entry is blank, because
      // the cache still hands out a texture whose GPU resource is gone.
      //
      // That is why "nothing grows" is only half of step 06's test, and why the
      // other half is "lap 10 renders identically to lap 1". The failure is
      // watched happening on purpose in the step doc: flip this one word to
      // `true`, enter, leave, enter again, and the game screen is black.
      // ---------------------------------------------------------------
      // STEP 18's FOUR SPARE TEXTURES, AND WHY THE FACES ARE RESET FIRST.
      //
      // `root.destroy({ texture: true })` destroys THE TEXTURE EACH CHILD IS
      // CURRENTLY POINTING AT. The spin button owns three and the turbo toggle
      // two, and only one of each is attached at any moment — so leaving the
      // button showing `stop` would destroy `stop` here and leave `idle`
      // alive, which is the same leak with a different frame in it and would
      // depend on which face the player happened to leave on screen.
      //
      // Resetting to the default face makes the sweep deterministic: `idle`
      // and `off` go with `root`, and the three spares are destroyed below,
      // once each, by the thing that made them.
      spinButton.texture = spinFaces.idle;
      turboToggle.texture = turboFaces.off;
      // STEP 56: the state buttons back on their NORMAL texture, so the sweep below
      // destroys exactly that one; their spare state textures go after it.
      for (const look of [infoLook, minusLook, plusLook, spinLook, turboOffLook]) look.reset();

      root.destroy({ children: true, texture: true, textureSource: false });

      // `false` — the SHEET underneath is borrowed, not owned. These three are
      // rectangles within the shell atlas, which `PixiAssets` holds and the
      // next entry to this game expects to still be there. Step 06's
      // `textureSource: false` rule, applied to three spare frames.
      spinFaces.stop.destroy(false);
      spinFaces.auto.destroy(false);
      turboFaces.on.destroy(false);
      for (const look of [infoLook, minusLook, plusLook, spinLook, turboOffLook, turboOnLook]) look.destroySpares(); // step 56

      // The renderer, its canvas and the window listener. See core/app.ts,
      // which omits its own second argument for the same reason this one passes
      // `textureSource: false`.
      booted.destroy();
    },
  };
}

/** Two decimals. Sprite bounds are whole; text bounds are not. */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * `PRESS SPIN TO PLAY`, centred in the win box.
 *
 * IT IS A `BitmapText` DRAWN FROM `bitmapfont.bold`, and that has a consequence
 * the step was told to report rather than resolve: `docs/decisions.md` parks the
 * tabular-digit `xadvance` question (43 on Linux, 44 on macOS) for "whichever
 * step first renders with these files — currently step 08", and this is that
 * step, seven steps early. The full measurement and what it does and does not
 * affect are in `docs/steps/06-game-shell.md`; the short version is that this
 * message contains NO DIGITS, so the disputed value is not exercised by it. The
 * ruling stays the owner's and `fonts.py` was not re-run.
 *
 * It is a bitmap font and not a canvas `Text` because the manifest says so —
 * `bitmapfont.bold`'s own `use` field reads "Pixi — numbers, labels, every
 * counter" — and because the alternative would have been choosing a different
 * type stack for the shell than the counters at step 21 will use, on a step
 * whose job is to find out what the shell costs.
 *
 * The font is loaded FROM THE MANIFEST, by weight, the same as every sprite is
 * loaded by id. It is cached by `PixiAssets` and is deliberately NOT unloaded on
 * teardown, for the identical reason the texture sources are not: it is shared,
 * and the next entry — and, as of step 08, the top bar beside it — expects it.
 */
async function idleMessage(shell: Assets, box: Sprite): Promise<BitmapText> {
  // BY WEIGHT, NOT BY ID, and as of step 08 through the one loader both Pixi
  // views share. The eight lines this replaced did exactly this inline; the top
  // bar needs the same two fonts, and two copies of "find the bold one and load
  // it" is two copies that can drift about which weight the bold one is.
  //
  // THE FAMILY IS NOW THE MANIFEST ID rather than `font.family`, and that is a
  // BEHAVIOUR CHANGE to this line — `'Poppins'` worked here for exactly as long
  // as one bitmap font was loaded. Step 08 loads two, both of which declare
  // `face="Poppins"`, and `'Poppins'` stopped naming a specific file. See
  // `ui/pixiAssets.ts`.
  const family = await bitmapFontFamily(shell, 700);

  const text = new BitmapText({
    text: IDLE_MESSAGE,
    style: { fontFamily: family, fontSize: IDLE_MESSAGE_SIZE },
  });
  text.label = 'winBox.message';

  // CENTRED IN THE BOX, MEASURED off the box rather than written or assumed.
  // There is no coordinate here at all, which is the rule; and the centre comes
  // from `getBounds()` rather than from `box.x + box.width / 2`, which would
  // have been wrong the moment the box's anchor was not [0, 0]. It IS [0.5,
  // 0.5], so that arithmetic would have put the message a further half-box
  // down and right — the same class of mistake the win box's own position made
  // once already. Bounds are where the thing actually is, whatever its anchor.
  //
  // Step 21 replaces this with `fitText`, which is where "the box never grows,
  // the type shrinks" gets its one utility. Until then the message is a
  // constant and it fits: 198 of the box's 320 logical pixels, measured.
  const b = box.getBounds();
  text.anchor.set(0.5, 0.5);
  text.position.set(b.x + b.width / 2, b.y + b.height / 2);
  return text;
}
