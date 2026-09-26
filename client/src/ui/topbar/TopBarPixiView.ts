// client/src/ui/topbar/TopBarPixiView.ts — the bar, drawn in Pixi, for the game
// screen. Step 08, and the step the model/view split has been waiting six steps
// to pay for.
//
// Today: builds the same sixteen things `TopBarDomView` builds, from the same
// `core/layout.ts` positions and the same manifest ids, and re-renders the same
// four that can change. Later: unchanged in shape. Step 21's `fitText` replaces
// the balance's fixed type size in BOTH views at once, which is the property
// this file exists to have.
//
// IT IMPORTS PIXI, WHICH IS THE WHOLE OF ITS PLACEMENT PROBLEM. It is reachable
// from exactly one place — `game/GameScene.ts`, which is itself reachable only
// through the single dynamic `import()` in `game/GameScreen.ts`. That is what
// keeps it in the renderer chunk and off the lobby's download (§6.1). If
// `main.ts` or `TopBarController.ts` ever names this module, `pnpm lint` and
// `pnpm -r build` both stay at exit 0 while the lobby starts fetching ~481 KB of
// renderer. The measurement is the guard, and it is in every step doc.
//
// THE CONTROLLER DOES NOT IMPORT THIS FILE AND MUST NOT. It talks to
// `TopBarView` in `./TopBarView.ts`, which imports nothing but a type. If a
// future change makes the controller need something from here, the interface is
// in the wrong place — that is the signal, not the inconvenience.
//
// WHAT IT SHARES WITH `TopBarDomView`, AND WHAT IT DOES NOT. It shares the
// positions (`core/layout.ts`), the sizes and anchors (the manifest, via
// `core/assets.ts`), the art ids, and the DERIVATIONS — progress, the caption
// string, the fill width are computed here from the model's three raw level
// numbers exactly as they are there, because a value derived twice from the same
// facts cannot disagree the way two stored copies could (§9.7). It shares no
// code with it at all, and that is correct: one speaks CSS and one speaks
// display objects, and the thing they must agree about is the NUMBERS.
//
// THE FOUR TYPE COLOURS ARE DUPLICATED FROM `TopBarDomView`, DELIBERATELY AND
// FOR NOW. They are the colours of live text, which §6.4 calls type rather than
// art, and there is no manifest field for them. Unifying them would mean a
// fifth kind of shared constant — a "theme" — invented for four strings, which
// is exactly the guess CLAUDE.md forbids until two real cases have been
// compared. Written down here so it is a known duplication rather than a
// discovered one.
//
// NOTHING AN ARTIST WILL DRAW IS A `Graphics` CALL, and there is no `Graphics`
// in this file. In particular the level fill is CLIPPED by narrowing its own
// texture frame, not by a mask and not by a scale — see the level fill below.
import { BitmapText, Container, Sprite } from 'pixi.js';
import type { Assets } from '../../core/assets';
import { topBar } from '../../core/layout';
import { formatCoins } from '../../core/money';
import { bitmapFontFamily, frameTexture, pixiSprite } from '../pixiAssets';
import type { TopBarIntents, TopBarView } from './TopBarView';
import type { TopBarState } from './TopBarModel';

// The same four type colours `TopBarDomView` uses, as Pixi's 0xRRGGBB. Sampled
// from docs/reference/mock-lobby.png; see that file's header for how the type
// SIZES below were solved rather than guessed.
const INK_BALANCE = 0xffecba;
const INK_STORE = 0x462402;
const INK_CAPTION = 0xc4b4e0;
const INK_BADGE = 0xffffff;

/**
 * How a disabled `home` looks.
 *
 * NOT REACHED IN V1, and saying so is more useful than leaving it out. `home` is
 * disabled only in the lobby, and the lobby has no Pixi bar — so on every screen
 * this view ever appears on, `homeEnabled` is true. It is implemented anyway
 * because a view renders the state it is GIVEN, not the state it expects, and a
 * view with an unhandled branch is a view that draws a lie the first time
 * somebody changes the rule.
 *
 * It is a tint and an alpha rather than the DOM's `grayscale(1) brightness(.55)`
 * filter. The two will not look identical — a Pixi filter would be a whole
 * render pass to match a CSS one — and they do not have to: §6.3's requirement
 * is that the bar never changes SHAPE, and neither of these moves anything. When
 * an artist supplies `topbar.home.disabled` both views become an id swap and
 * this constant goes away.
 */
const DISABLED_TINT = 0x8c8c8c;
const DISABLED_ALPHA = 0.65;

/**
 * The Pixi bar, plus one debug handle.
 *
 * `measure()` is the same TEMPORARY DEBUG HANDLE shape `GameScene` and
 * `window.lobby` already have: it reports where each element ACTUALLY landed,
 * read off the display objects, rather than reading `core/layout.ts` back. A
 * check that compared the layout with itself would pass whatever was on screen,
 * which is the mistake the frame-centring pass found in three other places.
 */
export interface TopBarPixiView extends TopBarView {
  measure(): { label: string; x: number; y: number; width: number; height: number }[];
  /**
   * STEP 20 — show THIS number in the balance text instead of the model's, until
   * called with `null`. DISPLAY ONLY: the model is not touched and still holds
   * the latest server number, which is what §9.6's counter is rolling TOWARD.
   *
   * It exists because §12.2's rollup ("snap to `balanceAfterBet`, then roll up
   * to `balance` during Stage A") needs the text to show numbers in between two
   * server values without the model ever holding one. The alternative — writing
   * each in-between number into the model — would make the one place the
   * client keeps a balance hold numbers the server never sent.
   *
   * Only this view has it: the DOM bar is hidden whenever a game is on screen,
   * and a game is the only thing that rolls money. Step 21 replaces this with
   * the pill's own counter and its flashes.
   */
  holdBalance(coins: number | null): void;
}

/**
 * Build the bar into `parent`, wired to `intents`.
 *
 * A FACTORY FUNCTION AND NOT A CONSTRUCTOR, for `createGameScene`'s reason:
 * every texture and the bitmap font are awaited, and a constructor cannot await.
 * The alternative — `new TopBarPixiView()` then `await view.init()` — has a
 * window in which a half-built view exists and can be handed to `attach`.
 *
 * IT DOES NOT ATTACH ITSELF. The caller attaches it, because attaching is what
 * hides the DOM bar and the caller is the one that knows the screen is ready.
 */
export async function createTopBarPixiView(
  parent: Container,
  assets: Assets,
  intents: TopBarIntents,
): Promise<TopBarPixiView> {
  const root = new Container();
  root.label = 'top-bar';
  parent.addChild(root);

  // The two bitmap fonts, by WEIGHT. 700 is every number and label, 500 is the
  // caption — the manifest's own `use` fields say exactly that, and asking by
  // weight rather than by id means this file names no font file.
  //
  // WHAT COMES BACK IS A NAME, NOT AN ENTRY, and the reason is a collision this
  // step found: both `.fnt` files declare `info face="Poppins"`, so the obvious
  // `fontFamily: 'Poppins'` resolves to whichever of the two won the load race.
  // `bitmapFontFamily` returns the manifest id instead, which Pixi's cache also
  // registers. The full finding is in `ui/pixiAssets.ts` and in the step doc.
  const [bold, medium] = await Promise.all([
    bitmapFontFamily(assets, 700),
    bitmapFontFamily(assets, 500),
  ]);

  // --- the background ----------------------------------------------------
  // ITS POSITION COMES FROM `core/layout.ts` LIKE EVERY OTHER, even though (0,0)
  // is the least interesting coordinate on the page. `game.background` is
  // written there for the identical reason: "no coordinate appears anywhere
  // except core/layout.ts" has no exception for the easy ones.
  root.addChild(await pixiSprite(assets, 'topbar.bg', topBar.background));

  // --- home --------------------------------------------------------------
  const home = await button(assets, 'topbar.home', topBar.home, () => {
    intents.home();
  });
  root.addChild(home);

  // --- profile: ring + avatar, one button --------------------------------
  // The RING is the button and the avatar is inert, exactly as in the DOM view,
  // where the avatar carries `pointer-events: none`. Here that is the default:
  // a display object is not interactive unless `eventMode` says so.
  root.addChild(
    await button(assets, 'topbar.profile.ring', topBar.profileRing, () => {
      intents.profile();
    }),
  );
  root.addChild(await pixiSprite(assets, 'topbar.avatar.default', topBar.avatar));

  // --- balance: pill + coin + number -------------------------------------
  root.addChild(await pixiSprite(assets, 'topbar.balancePill', topBar.balancePill));
  root.addChild(await pixiSprite(assets, 'topbar.coin', topBar.coin));
  const balanceText = label(bold, topBar.balanceText, 20, INK_BALANCE);
  balanceText.label = 'topbar.balanceText';
  root.addChild(balanceText);

  // --- store: pill + icon + live label -----------------------------------
  root.addChild(
    await button(assets, 'topbar.store', topBar.store, () => {
      intents.store();
    }),
  );
  root.addChild(await pixiSprite(assets, 'topbar.store.icon', topBar.storeIcon));
  // Text, never baked into the art, so the word can change or be translated
  // without anybody redrawing a pill.
  const storeLabel = label(bold, topBar.storeLabel, 18, INK_STORE);
  storeLabel.label = 'topbar.storeLabel';
  storeLabel.text = 'STORE';
  root.addChild(storeLabel);

  // --- level: badge + number + track + fill + caption ---------------------
  root.addChild(await pixiSprite(assets, 'topbar.levelBadge', topBar.levelBadge));
  const badgeText = label(bold, topBar.levelBadge, 20, INK_BADGE);
  badgeText.label = 'topbar.levelBadgeText';
  root.addChild(badgeText);

  root.addChild(await pixiSprite(assets, 'topbar.levelTrack', topBar.levelTrack));

  // THE FILL IS CLIPPED, NEVER SCALED (docs/ART-BRIEF.md), and the mechanism is
  // the one difference of substance between the two views.
  //
  // The DOM view wraps a full-size fill sprite in an `overflow: hidden` div and
  // narrows the WRAPPER. Pixi has no overflow, so the equivalents would be a
  // mask — which means a `Graphics` rectangle, and this file has none — or
  // narrowing the TEXTURE FRAME, which is what this does. Both show less of the
  // art rather than squashing it; the frame is the smaller of the two and needs
  // no second display object. Scaling the sprite instead would stretch the fill's
  // rounded cap into an oval, which is the failure the rule is written against.
  //
  // `dynamic: true` on the texture is not decoration: a Sprite subscribes to its
  // texture's `update` event only when the texture declares itself dynamic, and
  // without that subscription the sprite's BOUNDS would keep the full width
  // while the picture narrowed — a measurement that passes while the screen is
  // wrong, which is the exact class of bug `frameTexture`'s own header is about.
  const fillFrame = assets.frameFor('topbar.levelFill');
  const fillTexture = await frameTexture(fillFrame, true);
  const fill = new Sprite(fillTexture);
  fill.label = 'topbar.levelFill';
  fill.anchor.set(fillFrame.anchor[0], fillFrame.anchor[1]); // [0, 0.5] — left-middle
  fill.position.set(topBar.levelTrack.x, topBar.levelTrack.y);
  root.addChild(fill);

  const caption = label(medium, topBar.levelCaption, 10, INK_CAPTION, 'left');
  caption.label = 'topbar.levelCaption';
  root.addChild(caption);

  // --- menu ---------------------------------------------------------------
  root.addChild(
    await button(assets, 'topbar.menu', topBar.menu, () => {
      intents.menu();
    }),
  );

  const trackWidth = assets.frameFor('topbar.levelTrack').width;
  // The fill's full frame width, captured before anything narrows it, so the
  // clip is always computed from the art's real size rather than from whatever
  // the last render left behind.
  const fillFullWidth = fillFrame.width;

  /** Step 20's display override, or null. See `holdBalance`. */
  let heldBalance: number | null = null;
  /** The model's balance as last rendered, for when the hold is released. */
  let modelBalance = 0;

  return {
    render(state: TopBarState): void {
      modelBalance = state.balance;
      // WHILE A ROLLUP HOLDS THE TEXT, THE MODEL DOES NOT OVERWRITE IT. The
      // presentation sets the hold BEFORE it writes the server's `balance` into
      // the model, so this render is the one that would otherwise flash the
      // final number for a frame before the count-up began.
      if (heldBalance === null) balanceText.text = formatCoins(state.balance);
      badgeText.text = String(state.level);

      // Guard xpToNext: a zero would make this Infinity and blow the bar out.
      const progress = state.xpToNext > 0 ? Math.min(1, Math.max(0, state.xp / state.xpToNext)) : 0;

      // Whole pixels. A fractional width puts the fill's clipped edge on a half
      // pixel and softens it — the same crispness rule as step 01, and the same
      // `Math.round` the DOM view applies to the same number, so the two clips
      // are the same integer rather than two roundings of one float.
      const width = Math.round(progress * trackWidth);
      // A zero-width frame is a degenerate texture, so the sprite is hidden
      // instead. The DOM view's wrapper at `width: 0` draws nothing either;
      // this is the same picture, said in the way Pixi can say it.
      fill.visible = width > 0;
      if (width > 0) {
        fillTexture.frame.width = Math.min(width, fillFullWidth);
        // `update()` rather than `updateUvs()`: it does the uvs AND emits the
        // event the sprite subscribed to, which is what moves the bounds.
        fillTexture.update();
      }

      caption.text = `${String(Math.floor(progress * 100))}% TO LEVEL ${String(state.level + 1)}`;

      // Derived from the route, arriving here already computed by the model.
      // The view never decides whether home is enabled; it only shows it.
      home.eventMode = state.homeEnabled ? 'static' : 'none';
      home.cursor = state.homeEnabled ? 'pointer' : 'default';
      home.tint = state.homeEnabled ? 0xffffff : DISABLED_TINT;
      home.alpha = state.homeEnabled ? 1 : DISABLED_ALPHA;
    },

    setVisible(visible: boolean): void {
      root.visible = visible;
    },

    measure() {
      return root.children.map((child) => {
        const b = child.getBounds();
        return {
          label: child.label,
          x: round2(b.x),
          y: round2(b.y),
          width: round2(b.width),
          height: round2(b.height),
        };
      });
    },

    holdBalance(coins: number | null): void {
      heldBalance = coins;
      balanceText.text = formatCoins(coins ?? modelBalance);
    },

    destroy(): void {
      // THE SAME THREE WORDS AS `GameScene`, FOR THE SAME REASON.
      //
      //   children:      true  — the whole subtree this view built
      //   texture:       true  — the sub-Textures made here, which are this
      //                          view's own (one per sprite, plus the fill's)
      //   textureSource: FALSE — DO NOT TOUCH THE SHARED ASSET CACHE
      //
      // The bar draws from `shell.png`, which is the SAME decoded image the
      // lobby's DOM bar is painting from and the same one the next entry to a
      // game will use. Destroying that source here would evict it, and the
      // symptom is the cruellest kind: everything still looks right, because
      // `Assets.load` silently re-fetches and re-decodes it. Step 06 measured
      // exactly that — the picture identical, every counter identical, and all
      // four images decoded again on every entry. The uid column in
      // `GameScene.stats()` is what tells those two apart.
      //
      // The BITMAP FONTS are likewise not unloaded. Shared, cached by URL, and
      // the next entry expects them.
      root.destroy({ children: true, texture: true, textureSource: false });
    },
  };
}

/** Two decimals. Text bounds are fractional; sprite bounds are not. */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * A sprite that takes clicks, at its own anchor point.
 *
 * `pointertap` and not `pointerdown`: a tap is a press AND a release on the same
 * object, which is what a button is. `pointerdown` would fire on a press the
 * player then drags away from and cancels, and `click` is a DOM event a canvas
 * does not produce for the things drawn inside it.
 *
 * There is no `<button>` here and therefore no keyboard focus, which is a real
 * difference from the DOM bar and is stated rather than hidden: a canvas has no
 * accessibility tree, and giving one to a Pixi scene is `Container.accessible`
 * plus a decision about what the whole game screen exposes. That is not this
 * step's, and inventing half of it here would be the thing a later step has to
 * unpick.
 */
async function button(
  assets: Assets,
  id: string,
  at: { readonly x: number; readonly y: number },
  onPress: () => void,
): Promise<Sprite> {
  const s = await pixiSprite(assets, id, at);
  s.eventMode = 'static';
  s.cursor = 'pointer';
  s.on('pointertap', onPress);
  return s;
}

/**
 * A live-text element, centred on `point` unless told to align left.
 *
 * `BitmapText`, from the 64px `.fnt` — the manifest's `bitmapfont.bold` says
 * "Pixi — numbers, labels, every counter", so this is the type stack step 21's
 * counters will use and there is no reason for the shell to use a different one.
 *
 * THE ANCHOR IS THE DOM VIEW'S `transform` SAID IN PIXI. `translate(-50%, -50%)`
 * puts the element's own centre on the point, which is `anchor.set(0.5, 0.5)`;
 * `translate(0, -50%)` puts its left-middle there, which is `anchor.set(0, 0.5)`.
 * That correspondence is the reason the two bars' text lands on the same point
 * even though the glyphs are rasterised by two different engines from two
 * different files — see docs/steps/08-top-bar-pixi-view.md §4 for the measured
 * widths, which are NOT the same and are not required to be.
 */
function label(
  family: string,
  point: { readonly x: number; readonly y: number },
  size: number,
  colour: number,
  align: 'centre' | 'left' = 'centre',
): BitmapText {
  const text = new BitmapText({ text: '', style: { fontFamily: family, fontSize: size, fill: colour } });
  text.anchor.set(align === 'centre' ? 0.5 : 0, 0.5);
  text.position.set(point.x, point.y);
  return text;
}
