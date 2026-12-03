// client/src/ui/topbar/TopBarDomView.ts — the bar, drawn in DOM, for the lobby.
//
// Today: builds the bar's elements once from core/layout.ts (positions) and the
// asset manifest (sizes and art), then re-renders the four things that can
// change. STEP 08 ARRIVED AND THE PREDICTION HELD: `TopBarPixiView` now sits
// beside it for the game screen, implementing the same interface against the
// same model and controller, and this file needed no structural change to make
// room for it. Later: step 21's `fitText` replaces the fixed type sizes here and
// in the Pixi view at once.
//
// IT HAS PAGE LIFETIME AND IS HIDDEN, NEVER DESTROYED, while the game screen's
// Pixi bar is up — see `setVisible` and `TopBarController`'s header. `display:
// none` is deliberate rather than `visibility: hidden` or `opacity: 0`: the bar
// sits ABOVE the canvas at z-index 1 (index.html), and the other two would keep
// eating every click aimed at the Pixi bar underneath it. Measured with
// `elementFromPoint` and a real click in docs/steps/08-top-bar-pixi-view.md.
//
// It is the ONLY file in the bar that knows about CSS, and the only one that
// derives anything. The percentage, the caption string and the fill width are
// all computed here from the model's raw numbers (§9.7): deriving is a view's
// job, and a value derived in two views from the same facts cannot disagree the
// way two stored copies could.
//
// Nothing here draws art. Every visible thing on the bar is a manifest id
// pulled from the atlas (§6.4); the only CSS colours are text colours, which
// are type, not art.
import { topBar } from '../../core/layout';
import { fitText, formatCoins } from '../../core/money';
import { timing } from '../../core/timing';
import type { Assets } from '../../core/assets';
import { applySprite } from '../domAssets';
import { topBarAvatarId } from '../avatarArt';
import type { TopBarIntents, TopBarView } from './TopBarView';
import type { TopBarState } from './TopBarModel';
import { readLevel } from './levelProgress';
import { TEXT } from '../Panel';
import { createButtonLook } from '../buttonStates';
import type { ButtonLook, ButtonLookControl } from '../buttonStates';

// Type colours, sampled from docs/reference/mock-lobby.png. Not art: these are
// the colours of live text drawn on top of the art, which is exactly why the
// labels are text and not baked into the atlas.
//
// The type SIZES below were not guessed either: each string's ink width was
// measured in mock-lobby.png, then solved back through the real Poppins metrics
// with a canvas measureText — balance 20px, STORE 18px, caption 10px, all with
// no letter-spacing. Guessing from the ink HEIGHT gives the wrong answer,
// because the mock's text carries a glow that inflates it by several pixels.
const INK_BALANCE = '#ffecba';
// STEP 54: STORE IS WHITE in the display face (RFS Display), as kit 3's mocks show
// (the owner's ruling). It was #462402, a dark brown chosen for the old GOLD pill;
// on kit 3's dark-glass pill that brown is all but invisible.
const INK_STORE = '#ffffff';
const INK_CAPTION = '#c4b4e0';
const INK_BADGE = '#ffffff';

/** The balance's full type size and weight — step 02's, solved from the mock. */
const BALANCE_SIZE = 20;
const BALANCE_WEIGHT = 700;
/** The font stack every label is set in; the canvas ruler must use the same one. */
const FONT_STACK = "Poppins, system-ui, -apple-system, 'Segoe UI', sans-serif";

/**
 * STEP 21 — THE DOM BAR's RULER for `fitText`. A canvas 2D `measureText` in the
 * same web font, weight and size the element uses, so the size `fitText` picks
 * is the size that fits THIS renderer's glyphs (the `.woff2` metrics are not the
 * bitmap font's: step 08 measured `50,000,000` at 115.77 here against 118.75 in
 * Pixi). One canvas, made on first use, reused; it is never on the page.
 */
let rulerContext: CanvasRenderingContext2D | null = null;
function measureDom(text: string, size: number): number {
  rulerContext ??= document.createElement('canvas').getContext('2d');
  if (rulerContext === null) return 0;
  rulerContext.font = `${String(BALANCE_WEIGHT)} ${String(size)}px ${FONT_STACK}`;
  return rulerContext.measureText(text).width;
}

/** Position an element so `point` lands on the asset's own anchor. */
function place(el: HTMLElement, assets: Assets, id: string, point: { x: number; y: number }): void {
  const { width, height, anchor } = assets.frameFor(id);
  el.style.position = 'absolute';
  el.style.left = `${String(point.x - anchor[0] * width)}px`;
  el.style.top = `${String(point.y - anchor[1] * height)}px`;
}

/** A sprite element: art from the manifest, position from the layout. */
function sprite(assets: Assets, id: string, point: { x: number; y: number }): HTMLDivElement {
  const el = document.createElement('div');
  applySprite(el, assets, id);
  place(el, assets, id, point);
  return el;
}

/** A live-text element, centred on `point` unless told to align left. */
function label(
  point: { x: number; y: number },
  size: number,
  weight: 500 | 700,
  colour: string,
  align: 'centre' | 'left' = 'centre',
  family: string = FONT_STACK,
): HTMLDivElement {
  const el = document.createElement('div');
  el.style.position = 'absolute';
  el.style.top = `${String(point.y)}px`;
  el.style.left = `${String(point.x)}px`;
  // translate(-50%) rather than a measured width: the text has no fixed size
  // until it is laid out, and step 21's fitText will change it again.
  el.style.transform = align === 'centre' ? 'translate(-50%, -50%)' : 'translate(0, -50%)';
  el.style.whiteSpace = 'nowrap';
  el.style.fontFamily = family; // step 54: STORE passes the display face
  el.style.fontWeight = String(weight);
  el.style.fontSize = `${String(size)}px`;
  el.style.color = colour;
  el.style.pointerEvents = 'none'; // labels sit on buttons; never eat the click
  return el;
}

/**
 * STEP 56: give a sprite button its declared states by the shared rule
 * (`buttonStates.ts`): the DOM's pointer events in, a sprite swap out. A disabled
 * <button> gets no pointer events and no click, so it ignores presses.
 */
function withStates(el: HTMLButtonElement, assets: Assets, base: string, declared: readonly ButtonLook[]): ButtonLookControl {
  const look = createButtonLook(base, declared, (id) => assets.hasFrame(id), (id) => {
    applySprite(el, assets, id);
  });
  el.addEventListener('pointerenter', (e) => {
    look.enter(e.pointerType);
  });
  el.addEventListener('pointerleave', () => {
    look.leave();
  });
  el.addEventListener('pointerdown', () => {
    look.down();
  });
  el.addEventListener('pointerup', () => {
    look.up();
  });
  el.addEventListener('pointercancel', () => {
    look.up();
  });
  return look;
}

/** A <button> wrapping one sprite, so it is focusable and keyboard-operable. */
function spriteButton(
  assets: Assets,
  id: string,
  point: { x: number; y: number },
  name: string,
  onClick: () => void,
): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.setAttribute('aria-label', name);
  el.style.padding = '0';
  el.style.border = 'none';
  el.style.background = 'transparent';
  el.style.cursor = 'pointer';
  applySprite(el, assets, id);
  place(el, assets, id, point);
  el.addEventListener('click', onClick);
  return el;
}

export class TopBarDomView implements TopBarView {
  readonly #root: HTMLDivElement;

  // The four things that change. Everything else is built once and never
  // touched again — a bar that rebuilt itself on every balance change would
  // throw away the artwork sixty times a second at step 21.
  readonly #home: HTMLButtonElement;
  /** STEP 56: home's state control (its `.disabled` art in the lobby). */
  readonly #homeLook: ButtonLookControl;
  /** STEP 31: the profile ring, enabled from the model like `#home`. */
  readonly #profile: HTMLButtonElement;
  readonly #balanceText: HTMLDivElement;
  /** STEP 53: the picture in the ring — the model's avatar, swapped when it changes. */
  readonly #avatar: HTMLDivElement;
  readonly #assets: Assets;
  /** STEP 52 (debt 40): the credit glow, and what the pill showed last (a credit is a rise). */
  readonly #glow: HTMLElement;
  #shownBalance: number | null = null;
  #shownPredicted = false;
  #glowAnimation: Animation | null = null;
  #glowTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Fade the glow in and out ONCE over `timing.flash.credit` (a restart, never a
   * queue, like the Pixi bar's flash); under `prefers-reduced-motion: reduce`,
   * show it still for `timing.creditGlowStill`, then hide it. CSS opacity on the
   * art; nothing is drawn.
   */
  #flashGlow(): void {
    this.#glowAnimation?.cancel();
    if (this.#glowTimer !== null) clearTimeout(this.#glowTimer);
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      this.#glow.style.opacity = '1';
      this.#glowTimer = setTimeout(() => {
        this.#glow.style.opacity = '0';
        this.#glowTimer = null;
      }, timing.creditGlowStill);
      return;
    }
    this.#glow.style.opacity = '0';
    this.#glowAnimation = this.#glow.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: timing.flash.credit, easing: 'ease-in-out' });
  }
  readonly #badgeText: HTMLDivElement;
  readonly #fillClip: HTMLDivElement;
  readonly #caption: HTMLDivElement;
  readonly #trackWidth: number;
  /** The last state rendered, so the balance can be re-fitted when the web font arrives. */
  #last: TopBarState | null = null;

  constructor(mount: HTMLElement, assets: Assets, intents: TopBarIntents) {
    const root = document.createElement('div');
    root.id = 'top-bar';
    root.style.position = 'absolute';
    // (0, 0) of the 1180 × 800 stage — design brief §3. Centring the stage in
    // the window with letterboxing is step 07, not here.
    //
    // FROM core/layout.ts AS OF STEP 08, not from two `'0'` literals written
    // here. The Pixi view needs the same point, and two views each writing their
    // own zero is the drift that "no coordinate appears anywhere except
    // core/layout.ts" exists to prevent — however uninteresting the zero.
    root.style.left = `${String(topBar.background.x)}px`;
    root.style.top = `${String(topBar.background.y)}px`;
    root.style.width = `${String(topBar.width)}px`;
    root.style.height = `${String(topBar.height)}px`;
    root.style.overflow = 'hidden';
    applySprite(root, assets, 'topbar.bg');
    this.#root = root;

    // --- home ------------------------------------------------------------
    this.#home = spriteButton(assets, 'topbar.home', topBar.home, 'Home', () => {
      intents.home();
    });
    root.appendChild(this.#home);
    this.#homeLook = withStates(this.#home, assets, 'topbar.home', ['normal', 'hover', 'pressed', 'disabled']); // step 56

    // --- profile: ring + avatar, one button ------------------------------
    this.#profile = spriteButton(assets, 'topbar.profile.ring', topBar.profileRing, 'Profile', () => {
      intents.profile();
    });
    root.appendChild(this.#profile);
    this.#assets = assets;
    this.#avatar = sprite(assets, topBarAvatarId(null), topBar.avatar);
    this.#avatar.style.pointerEvents = 'none'; // the ring is the button
    root.appendChild(this.#avatar);

    // --- balance: pill + coin + number -----------------------------------
    root.appendChild(sprite(assets, 'topbar.balancePill', topBar.balancePill));
    // STEP 52 (debt 40): the credit glow, over the pill (its centre is clear),
    // invisible at rest; `render` fades it in and out once on a credit.
    this.#glow = sprite(assets, 'topbar.balance.glow', topBar.balanceGlow);
    this.#glow.style.opacity = '0';
    this.#glow.style.pointerEvents = 'none';
    this.#glow.dataset.part = 'balance-glow';
    root.appendChild(this.#glow);
    root.appendChild(sprite(assets, 'topbar.coin', topBar.coin));
    this.#balanceText = label(topBar.balanceText, BALANCE_SIZE, BALANCE_WEIGHT, INK_BALANCE);
    root.appendChild(this.#balanceText);

    // --- store: pill + icon + live label ---------------------------------
    const store = spriteButton(assets, 'topbar.store', topBar.store, 'Store', () => {
      intents.store();
    });
    root.appendChild(store);
    withStates(store, assets, 'topbar.store', ['normal', 'hover', 'pressed']); // step 56
    const storeIcon = sprite(assets, 'topbar.store.icon', topBar.storeIcon);
    storeIcon.style.pointerEvents = 'none';
    root.appendChild(storeIcon);
    // Text, never baked into the art, so the word can change or be translated
    // without anybody redrawing a pill.
    // STEP 54: in the display face (`TEXT.button`'s RFS Display), white.
    const storeLabel = label(topBar.storeLabel, 18, 700, INK_STORE, 'centre', TEXT.button.family);
    storeLabel.textContent = 'STORE';
    root.appendChild(storeLabel);

    // --- level: badge + track + fill + caption ---------------------------
    root.appendChild(sprite(assets, 'topbar.levelBadge', topBar.levelBadge));
    this.#badgeText = label(topBar.levelBadge, 20, 700, INK_BADGE);
    root.appendChild(this.#badgeText);

    root.appendChild(sprite(assets, 'topbar.levelTrack', topBar.levelTrack));

    // The fill is CLIPPED, never scaled (docs/ART-BRIEF.md). A wrapper of the
    // progress width with overflow:hidden holds a full-size fill sprite, so the
    // art keeps its proportions and only less of it is visible. Scaling it with
    // a transform would stretch the rounded cap into an oval.
    this.#trackWidth = assets.frameFor('topbar.levelTrack').width;
    const fillClip = document.createElement('div');
    // The clip sits exactly where the fill would sit; render() then narrows it.
    place(fillClip, assets, 'topbar.levelFill', topBar.levelTrack);
    fillClip.style.height = `${String(assets.frameFor('topbar.levelFill').height)}px`;
    fillClip.style.overflow = 'hidden';
    // Full-size fill art pinned to the clip's top-left, so narrowing the clip
    // reveals less of it rather than squashing it.
    const fillArt = document.createElement('div');
    applySprite(fillArt, assets, 'topbar.levelFill');
    fillArt.style.position = 'absolute';
    fillArt.style.left = '0';
    fillArt.style.top = '0';
    fillClip.appendChild(fillArt);
    root.appendChild(fillClip);
    this.#fillClip = fillClip;

    this.#caption = label(topBar.levelCaption, 10, 500, INK_CAPTION, 'left');
    root.appendChild(this.#caption);

    // --- menu -------------------------------------------------------------
    // STEP 55: its accessible name is "Settings" — the button opens SETTINGS (step 57).
    const menu = spriteButton(assets, 'topbar.menu', topBar.menu, 'Settings', () => {
      intents.menu();
    });
    root.appendChild(menu);
    withStates(menu, assets, 'topbar.menu', ['normal', 'hover', 'pressed']); // step 56

    mount.appendChild(root);

    // RE-FIT ONCE THE WEB FONT HAS ARRIVED. A canvas measures with whatever
    // font is loaded at that moment, and before Poppins arrives that is the
    // fallback — so a size fitted on the first render could be fitted to the
    // wrong glyphs. One re-render when `document.fonts` settles closes that.
    void document.fonts.ready.then(() => {
      if (this.#last !== null) this.render(this.#last);
    });
  }

  /**
   * Render a state snapshot.
   *
   * Everything below the balance is DERIVED here, from the model's three raw
   * level numbers — never read from a stored percentage.
   */
  render(state: TopBarState): void {
    this.#last = state;
    // STEP 53: the chosen avatar (or the default), CENTRED on `topBar.avatar` —
    // the ring's centre. Not `place`: the manifest anchors the default at its
    // centre but kit 2's eight at their corner, and anchoring a chosen one there
    // put its corner on the ring's centre (measured: half a picture off).
    const avatarId = topBarAvatarId(state.avatar);
    if (this.#avatar.dataset.assetId !== avatarId) {
      applySprite(this.#avatar, this.#assets, avatarId);
      const { width, height } = this.#assets.frameFor(avatarId);
      this.#avatar.style.left = `${String(topBar.avatar.x - width / 2)}px`;
      this.#avatar.style.top = `${String(topBar.avatar.y - height / 2)}px`;
    }
    // STEP 21 — THE PILL NEVER GROWS; THE TYPE SHRINKS (§9.5). The same kernel
    // `fitText` the Pixi bar uses, fed this renderer's own ruler. Called
    // directly rather than through a cached fitter: the lobby bar renders only
    // when the model changes, never from a ticker, so there is nothing to cache.
    // STEP 52 (debt 40): A CREDIT GLOWS — the same rule as the Pixi bar's: the
    // balance went UP, and not because a prediction was withdrawn (step 23's
    // debt 44: a guess corrected upward is not money won). The first render is
    // not a credit.
    if (this.#shownBalance !== null && state.balance > this.#shownBalance && !(this.#shownPredicted && !state.predicted)) {
      this.#flashGlow();
    }
    this.#shownBalance = state.balance;
    this.#shownPredicted = state.predicted;
    const text = formatCoins(state.balance);
    this.#balanceText.textContent = text;
    const size = fitText(text, topBar.balanceText.maxWidth, BALANCE_SIZE, measureDom);
    this.#balanceText.style.fontSize = `${String(size)}px`;

    this.#badgeText.textContent = String(state.level);

    // STEP 30: the fill and the caption from ONE derivation shared with the
    // Pixi bar (`levelProgress.ts`), which also owns the top of the table.
    const level = readLevel(state);
    // Whole pixels. A fractional width puts the fill's clipped edge on a half
    // pixel and softens it — the same crispness rule as step 01.
    this.#fillClip.style.width = `${String(Math.round(level.fraction * this.#trackWidth))}px`;
    this.#caption.textContent = level.caption;

    // Derived from the route, arriving here already computed by the model.
    // The view never decides whether home is enabled; it only shows it.
    this.#home.disabled = !state.homeEnabled;
    this.#home.style.cursor = state.homeEnabled ? 'pointer' : 'default';
    // STEP 56: THE ID SWAP step 08 promised — `topbar.home.disabled` (kit 3) by the
    // shared state rule. The grayscale filter and opacity that stood in are gone.
    if (this.#homeLook.disabled === state.homeEnabled) this.#homeLook.setDisabled(!state.homeEnabled);
    // STEP 31: the profile ring, the same placeholder disabled look as home.
    this.#profile.disabled = !state.profileEnabled;
    this.#profile.style.cursor = state.profileEnabled ? 'pointer' : 'default';
    this.#profile.style.filter = state.profileEnabled ? 'none' : 'grayscale(1) brightness(0.55)';
    this.#profile.style.opacity = state.profileEnabled ? '1' : '0.65';
  }

  /**
   * Show or hide the whole bar. STEP 08, and the only method here that exists
   * because of a lifetime rather than because of drawing.
   *
   * `display: none` and not `visibility: hidden`: `#top-bar` is z-index 1 and
   * the game canvas is z-index 0, so a merely invisible bar would still be the
   * topmost element at every point it covers and would swallow every press aimed
   * at the Pixi bar below it. `display: none` takes it out of hit-testing
   * entirely — proved with `elementFromPoint` and a real click rather than
   * reasoned about, in the step doc.
   *
   * The empty string rather than `'block'` puts the element back on whatever the
   * stylesheet says, instead of pinning it to a value this file invented.
   */
  setVisible(visible: boolean): void {
    this.#root.style.display = visible ? '' : 'none';
  }

  destroy(): void {
    this.#glowAnimation?.cancel();
    if (this.#glowTimer !== null) clearTimeout(this.#glowTimer); // step 52
    this.#root.remove();
  }
}
