// client/src/ui/topbar/TopBarPixiView.ts — the bar, drawn in Pixi, for the game
// screen. Step 08, and the step the model/view split has been waiting six steps
// to pay for.
//
// Today: builds the same sixteen things `TopBarDomView` builds, from the same
// `core/layout.ts` positions and the same manifest ids, and re-renders the same
// four that can change. Since step 21 the balance is a COUNTER: it rolls toward
// the model's number (§9.6) with a flash on the pill, and its type is fitted to
// its box (§9.5). Step 22's optimistic debit arrived as one more model change
// and this file animates it like any other — its only step-22 edit is a comment.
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
import { BitmapText, Container, Sprite, Text } from 'pixi.js';
import type { Assets } from '../../core/assets';
import { topBar } from '../../core/layout';
import { createCounter } from '../../core/counter';
import type { Counter } from '../../core/counter';
import { createTextFitter, formatCoins } from '../../core/money';
import { timing } from '../../core/timing';
import { bitmapFontFamily, frameTexture, pixiSprite } from '../pixiAssets';
import type { TopBarIntents, TopBarView } from './TopBarView';
import type { TopBarState } from './TopBarModel';
import { readLevel } from './levelProgress';
import { topBarAvatarId } from '../avatarArt';
// THE `money` CHANNEL (logging pass): each rollup's target, kind and length.
import { log } from '../../core/log';
import { pixiStateButton } from '../pixiButton';

// The same four type colours `TopBarDomView` uses, as Pixi's 0xRRGGBB. Sampled
// from docs/reference/mock-lobby.png; see that file's header for how the type
// SIZES below were solved rather than guessed.
const INK_BALANCE = 0xffecba;
// STEP 54: white, in the display face — the DOM bar's ruling (see INK_STORE there).
const INK_STORE = 0xffffff;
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
// STEP 56: `topbar.home.disabled` ARRIVED (kit 3) and home is now an id swap
// (`pixiButton.ts`). These two stay for the PROFILE RING only, which has no
// disabled art.
const DISABLED_TINT = 0x8c8c8c;
const DISABLED_ALPHA = 0.65;

/** The balance's full type size — the size step 08 solved from the mock. */
const BALANCE_SIZE = 20;

/**
 * STEP 21 — THE TWO FLASHES, AND WHY THEY ARE A TINT AND A SCALE.
 *
 * §9.6: credit is "a gold glow on the pill lasting exactly as long as the
 * number moves"; debit is "a quick neutral pop on the pill". The manifest has
 * NO glow or pop art (step 21's report swept both manifests), and CLAUDE.md is
 * explicit that nothing an artist will draw is ever a `Graphics` call — so
 * there is no glow LAYER here. What there is: the existing `topbar.balancePill`
 * sprite, MODULATED. A tint toward gold for the credit, a scale pulse for the
 * debit. Neither draws anything; both return to exactly their resting values
 * (tint 0xffffff, scale 1 — ASSIGNED, not computed) the moment the flash ends.
 * A real glow layer is art, and is debt.
 *
 * THE POP IS NOT "STRETCHING". §1.5's "nothing stretches" is about SIZING TO
 * CONTENT — a box grown to fit a long number, so the bar reflows. The pop is a
 * uniform scale about the pill's own centre for 250 ms, independent of what the
 * pill holds, returning to exactly 1; nothing is laid out against it, and the
 * text and coin do not move. Test F measures the return to 1.
 *
 * Both numbers are FEEL, placeholders to be tuned by playing (§11.3's words),
 * and are named here rather than in `timing` because `timing` holds durations.
 */
const POP_PEAK_SCALE = 1.06;
const REST_TINT = 0xffffff;

/**
 * STEP 52 (debt 40): THE CREDIT IS NOW THE ART. `topbar.balance.glow` (kit 2,
 * 290 x 92, centred on the pill, its centre transparent) fades IN and OUT once
 * over the credit's flash (`timing.flash.credit`), on the same sine hump. WHAT
 * WAS REMOVED: `GLOW_TINT` (0xffd24a), the `mixTint` blend, and the line in
 * `advance` that tinted the PILL toward gold — the pill is no longer tinted at
 * all; `REST_TINT` stays only to reset it. The debit's pop is unchanged. With
 * `prefers-reduced-motion: reduce`, the glow is shown STILL, at full strength,
 * for `timing.creditGlowStill`, then hidden — no fade.
 */
function reducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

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
   * STEP 21 — ADVANCE THE PILL's COUNTER AND ITS FLASH by this many ms of the
   * SCALED clock. The scene calls it from the same tick, with the same
   * `deltaMS / motion.timeScale()`, as the presentation — so the balance's
   * credit and the win box's count-up start and finish on one clock (§9.6), and
   * turbo scales the counters with everything else (§11.3), from ONE multiplier.
   *
   * It REPLACED step 20's display-only balance override, which let the
   * presentation push in-between numbers into the text. The counter now lives
   * here and rolls toward the MODEL's balance, which only ever holds server
   * numbers — the property the stopgap was protecting, kept.
   */
  advance(scaledMs: number): void;
  /** TEMPORARY DEBUG, step 56: each state button's current art id. */
  looks(): Record<string, string>;
  /** TEMPORARY DEBUG: the pill's counter, its flash, and the fitted type. */
  money(): {
    displayed: number;
    target: number;
    rolling: boolean;
    flash: { kind: 'credit' | 'debit'; elapsedMs: number; durationMs: number } | null;
    pillScale: number;
    pillTint: number;
    /** Step 52: the credit glow's alpha now (0 at rest). */
    glowAlpha: number;
    /** Step 53: the ring's picture, by manifest id. */
    avatar: string;
    text: string;
    fontSize: number;
    width: number;
    tabular: boolean;
  };
  /**
   * TEMPORARY DEBUG (step 30): the level half of the bar, read off its display
   * objects — the badge and caption text, and the fill's crop. `fillScaleX` is
   * there because the claim is "cropped, never scaled" (§1.5): it must read 1
   * at every fraction while `fillFrameWidth` moves.
   */
  level(): {
    badge: string;
    caption: string;
    fillVisible: boolean;
    fillFrameWidth: number;
    fillWidth: number;
    fillScaleX: number;
    trackWidth: number;
  };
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
  // STEP 71 (debt): HOME LEAVES THE GAME, AND LEAVING DESTROYS THIS RENDERER —
  // so the intent is handed on in a MICROTASK, after Pixi has finished the
  // pointerup it is dispatching. Called directly, the tap's handler tore the
  // scene down (router → `GameScreen.teardown` → `app.destroy`, which nulls the
  // EventSystem's `domElement`) in the middle of Pixi's own `_onPointerUp`, whose
  // next line, `setCursor`, then read `domElement.style`: "Cannot read properties
  // of null (reading 'style')" on every leave since step 08. A microtask runs as
  // soon as that native listener returns, so the navigation is not delayed.
  const home = await button(assets, 'topbar.home', topBar.home, () => {
    queueMicrotask(() => {
      intents.home();
    });
  });
  root.addChild(home);
  // STEP 56: home's states by the shared rule; `.disabled` replaces the tint.
  const homeLook = await pixiStateButton(home, assets, 'topbar.home', ['normal', 'hover', 'pressed', 'disabled']);

  // --- profile: ring + avatar, one button --------------------------------
  // The RING is the button and the avatar is inert, exactly as in the DOM view,
  // where the avatar carries `pointer-events: none`. Here that is the default:
  // a display object is not interactive unless `eventMode` says so.
  // STEP 31: kept as a handle, so `render` can enable it from the model like `home`.
  const profile = await button(assets, 'topbar.profile.ring', topBar.profileRing, () => {
    intents.profile();
  });
  root.addChild(profile);
  // STEP 53: kept as a handle; `render` swaps its picture for the model's avatar.
  const avatar = await pixiSprite(assets, topBarAvatarId(null), topBar.avatar);
  root.addChild(avatar);
  let avatarId = topBarAvatarId(null);
  /**
   * Swap the ring's picture, CENTRED on `topBar.avatar` (the ring's centre)
   * whatever the frame's own anchor: the manifest anchors the default at its
   * centre but kit 2's eight at their corner.
   */
  const showAvatar = (id: string): void => {
    avatarId = id;
    const frame = assets.frameFor(id);
    void frameTexture(frame).then((texture) => {
      if (avatarId !== id || avatar.destroyed) return; // a later change won
      avatar.texture = texture;
      avatar.anchor.set(0.5, 0.5);
      avatar.label = id;
    });
  };

  // --- balance: pill + coin + number -------------------------------------
  // The pill is kept as a handle as of step 21: the flashes modulate it.
  const pill = await pixiSprite(assets, 'topbar.balancePill', topBar.balancePill);
  root.addChild(pill);
  // STEP 52 (debt 40): the credit glow, over the pill (its centre is clear), at rest invisible.
  const glow = await pixiSprite(assets, 'topbar.balance.glow', topBar.balanceGlow);
  glow.alpha = 0;
  root.addChild(glow);
  root.addChild(await pixiSprite(assets, 'topbar.coin', topBar.coin));
  const balanceText = label(bold, topBar.balanceText, BALANCE_SIZE, INK_BALANCE);
  balanceText.label = 'topbar.balanceText';
  root.addChild(balanceText);

  // --- store: pill + icon + live label -----------------------------------
  const store = await button(assets, 'topbar.store', topBar.store, () => {
    intents.store();
  });
  root.addChild(store);
  const storeLook = await pixiStateButton(store, assets, 'topbar.store', ['normal', 'hover', 'pressed']); // step 56
  root.addChild(await pixiSprite(assets, 'topbar.store.icon', topBar.storeIcon));
  // Text, never baked into the art, so the word can change or be translated
  // without anybody redrawing a pill.
  // STEP 54: STORE IS A CANVAS `Text` IN THE DISPLAY FACE, not a BitmapText. The
  // owner's ruling puts it in RFS Display, white, as kit 3's mocks show; the only
  // bitmap font is Poppins, so the Pixi bar uses the SAME web font the DOM bar
  // does (`font.display`, found by its manifest id, installed at boot by
  // `installFonts`), rasterised by the browser in both bars.
  const storeLabel = new Text({
    text: '',
    style: { fontFamily: [displayFamily(assets), 'Poppins'], fontWeight: '700', fontSize: 18, fill: INK_STORE },
  });
  storeLabel.anchor.set(0.5, 0.5);
  storeLabel.position.set(topBar.storeLabel.x, topBar.storeLabel.y);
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
  const menu = await button(assets, 'topbar.menu', topBar.menu, () => {
    intents.menu();
  });
  root.addChild(menu);
  const menuLook = await pixiStateButton(menu, assets, 'topbar.menu', ['normal', 'hover', 'pressed']); // step 56

  const trackWidth = assets.frameFor('topbar.levelTrack').width;
  // The fill's full frame width, captured before anything narrows it, so the
  // clip is always computed from the art's real size rather than from whatever
  // the last render left behind.
  const fillFullWidth = fillFrame.width;

  // ---------------------------------------------------------------------
  // STEP 21 — THE BALANCE AS A COUNTER, FITTED TO ITS BOX.
  //
  // THE RULER: an off-stage `BitmapText` in the same family, never drawn.
  // Its `width` is the `.fnt` advance sum at the given size, exactly — step
  // 21's report settled debt 6: Pixi's bounds are displaced in Y only
  // (`BitmapText.mjs` `minX = -anchor.x * width`, no offset term), so width is
  // a ruler that can be trusted. One object, reused; nothing allocated per call.
  const ruler = new BitmapText({ text: '', style: { fontFamily: bold, fontSize: BALANCE_SIZE } });
  const fitter = createTextFitter(topBar.balanceText.maxWidth, BALANCE_SIZE, (text, size) => {
    ruler.text = text;
    ruler.style.fontSize = size;
    return ruler.width;
  });

  /**
   * Put a displayed number in the pill. FORMAT ON CHANGE (§9.5): the counter
   * calls this only when its displayed INTEGER changes, and the fitter measures
   * only when the string's SHAPE changes (see `createTextFitter`).
   */
  const showBalance = (coins: number): void => {
    const text = formatCoins(coins);
    if (text === balanceText.text) return;
    balanceText.text = text;
    const size = fitter.fit(text);
    if (size !== balanceText.style.fontSize) balanceText.style.fontSize = size;
  };

  /**
   * §9.6's counter. Created on the FIRST render, at that balance, so entering a
   * game SNAPS to the model rather than counting up from nothing. After that
   * its target is always the model's latest number (rule 1).
   */
  let counter: Counter | null = null;

  /** Whether the last number rendered was the model's PREDICTION. Step 23, debt 44. */
  let lastPredicted = false;

  /** The flash in progress, or null. ONE slot: a new flash REPLACES it. */
  let flash: { kind: 'credit' | 'debit'; elapsed: number; duration: number; still?: boolean } | null = null;

  const restPill = (): void => {
    pill.scale.set(1, 1);
    pill.tint = REST_TINT;
    glow.alpha = 0; // step 52
  };

  /**
   * START A FLASH — and it RESTARTS, never queues (§9.6 rule 2, applied to the
   * flash as well as the number: "a flash always matches its own rollup", so a
   * rollup that restarts takes its flash with it). The previous flash's effect
   * is cleared first, so a credit that interrupts a debit's pop starts from a
   * pill at scale exactly 1. The duration is `timing.flash`, never restated.
   */
  const startFlash = (kind: 'credit' | 'debit'): void => {
    restPill();
    // STEP 52: a credit under reduced motion holds the glow still for its own time.
    const still = kind === 'credit' && reducedMotion();
    flash = { kind, elapsed: 0, duration: still ? timing.creditGlowStill : timing.flash[kind], still };
  };

  return {
    render(state: TopBarState): void {
      // STEP 53: the chosen avatar (or the default), the moment the model changes.
      if (topBarAvatarId(state.avatar) !== avatarId) showAvatar(topBarAvatarId(state.avatar));
      // THE BALANCE: a new number TO SHOW becomes the counter's target. Up is a
      // credit (500 ms, the glow), down is a debit (250 ms, the pop) — §9.6's
      // two rollups, told apart by direction alone.
      //
      // STEP 22: that number is sometimes the model's PREDICTION (the press's
      // optimistic debit) rather than a server balance — see `TopBarModel`.
      // THIS FILE DID NOT CHANGE FOR IT, which is what the header promised: the
      // debit's count-down and pop now fire on the press because that is when
      // the shown number first drops, and the server's `balanceAfterBet` at
      // `EVALUATING` arrives equal to the target already here, so this branch
      // is not taken and the reconciliation is invisible (§12.2).
      //
      // STEP 23 — DEBT 44: A PREDICTION WITHDRAWN UPWARD IS NOT A CREDIT.
      //
      // Direction alone used to decide the flash, so the bet coming BACK after
      // a failed spin (recovery's `UNKNOWN`: the untouched balance replaces the
      // press's guess) rolled up with the credit's gold glow — the same glow a
      // win gets, while the reels snapped back showing no win. §9.6 gives the
      // glow to the credit ("drawn to the balance for precisely the duration of
      // the change") and in this game the credit is Stage A: money WON. A guess
      // corrected by the server is not money won, whichever way it moves. So an
      // upward move that WITHDRAWS a prediction plays as the NEUTRAL change —
      // `rollup.debit`'s 250 ms and its pop — and the gold stays reserved for a
      // credit the player can see the reason for. The other reading (keep the
      // glow: the number did go up, and §9.6 names two kinds by direction) was
      // weighed and lost on exactly that sentence: the glow is there to draw
      // the eye to a win, and there is none.
      //
      // The same rule covers step 22's test C (a part-2 reconciliation that
      // comes back HIGHER than predicted): neutral too, which is right for the
      // same reason. A win's own credit (Stage A) never withdraws a prediction —
      // `EVALUATING` already replaced it — so it keeps its glow.
      const withdrawn = lastPredicted && !state.predicted;
      if (counter === null) {
        counter = createCounter(state.balance, showBalance);
      } else if (state.balance !== counter.target()) {
        const up = state.balance > counter.target();
        const kind = up && !withdrawn ? 'credit' : 'debit';
        if (import.meta.env.DEV) log.money(() => `pill rollup → ${state.balance.toLocaleString('en-US')} · ${kind} ${String(timing.rollup[kind])} ms${withdrawn ? ' (a prediction withdrawn upward: neutral, no glow)' : ''}`);
        counter.rollTo(state.balance, timing.rollup[kind]);
        startFlash(kind);
      }
      lastPredicted = state.predicted;
      badgeText.text = String(state.level);

      // STEP 30: the fill and the caption from ONE derivation shared with the
      // DOM bar (`levelProgress.ts`), which also owns the top of the table.
      const level = readLevel(state);

      // Whole pixels. A fractional width puts the fill's clipped edge on a half
      // pixel and softens it — the same crispness rule as step 01, and the same
      // `Math.round` the DOM view applies to the same number, so the two clips
      // are the same integer rather than two roundings of one float.
      const width = Math.round(level.fraction * trackWidth);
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

      caption.text = level.caption;

      // Derived from the route, arriving here already computed by the model.
      // The view never decides whether home is enabled; it only shows it.
      // STEP 56: `topbar.home.disabled` (the state rule also stops presses). Not
      // reached in v1 — home is disabled only in the lobby, which has no Pixi bar —
      // but drawn from the same art the DOM bar uses when it is.
      if (homeLook.disabled === state.homeEnabled) homeLook.setDisabled(!state.homeEnabled);
      // STEP 31: the profile ring, the same way.
      profile.eventMode = state.profileEnabled ? 'static' : 'none';
      profile.cursor = state.profileEnabled ? 'pointer' : 'default';
      profile.tint = state.profileEnabled ? 0xffffff : DISABLED_TINT;
      profile.alpha = state.profileEnabled ? 1 : DISABLED_ALPHA;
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

    advance(scaledMs: number): void {
      counter?.advance(scaledMs);
      if (flash === null) return;
      flash.elapsed = Math.min(flash.duration, flash.elapsed + scaledMs);
      if (flash.elapsed >= flash.duration) {
        // ENDS ON EXACT REST VALUES, assigned — not the last computed frame.
        restPill();
        flash = null;
        return;
      }
      // One smooth hump, 0 → 1 → 0 across the flash.
      const k = Math.sin((Math.PI * flash.elapsed) / flash.duration);
      if (flash.kind === 'debit') pill.scale.set(1 + (POP_PEAK_SCALE - 1) * k);
      else glow.alpha = flash.still === true ? 1 : k; // step 52: the glow art, not a tint
    },

    looks() {
      return { 'topbar.home': homeLook.art, 'topbar.store': storeLook.art, 'topbar.menu': menuLook.art };
    },

    level() {
      return {
        badge: badgeText.text,
        caption: caption.text,
        fillVisible: fill.visible,
        fillFrameWidth: fillTexture.frame.width,
        fillWidth: fill.visible ? fill.width : 0,
        fillScaleX: fill.scale.x,
        trackWidth,
      };
    },

    money() {
      return {
        displayed: counter?.displayed() ?? 0,
        target: counter?.target() ?? 0,
        rolling: counter?.rolling() ?? false,
        flash: flash === null ? null : { kind: flash.kind, elapsedMs: flash.elapsed, durationMs: flash.duration },
        pillScale: pill.scale.x,
        pillTint: pill.tint,
        glowAlpha: glow.alpha, // step 52
        avatar: avatar.label, // step 53: the picture in the ring, by id
        text: balanceText.text,
        fontSize: balanceText.style.fontSize,
        width: balanceText.width,
        tabular: fitter.tabular,
      };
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
      // STEP 56: the state buttons back on their normal texture, so the sweep
      // destroys exactly that; their spare state textures after it.
      for (const look of [homeLook, storeLook, menuLook]) look.reset();
      root.destroy({ children: true, texture: true, textureSource: false });
      for (const look of [homeLook, storeLook, menuLook]) look.destroySpares();
      // The ruler was never on the stage, so `root`'s sweep does not reach it.
      ruler.destroy();
    },
  };
}

/**
 * STEP 54: the display face's family name, by its manifest id (`font.display`) —
 * never a name written here, so the font is found the way every asset is.
 */
function displayFamily(assets: Assets): string {
  const font = assets.fontsFor('woff2').find((f) => f.id === 'font.display');
  if (font === undefined) throw new Error("TopBarPixiView: the manifest has no 'font.display' — the display face is missing.");
  return font.family;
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
