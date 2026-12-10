// client/src/ui/Panel.ts — ONE SCRIM-AND-BOXES PANEL, for every DOM layer that
// sits over the stage. Step 31.
//
// Today: a full-stage scrim (a colour at alpha) holding fixed-size `bar.winBox`
// boxes placed at positions from `core/layout.ts`, each carrying ONE line of
// live text that shrinks to fit (§1.5, §9.5's `fitText`). Three callers: the
// connection overlay (step 26), the out-of-coins pop-up (step 29) and the
// profile panel (step 31). Later: the art pass. A panel and button art arrive in
// the shell atlas, and THIS file swaps `bar.winBox` for them — one edit instead
// of three (debts 67 and 84).
//
// WHY IT EXISTS NOW AND NOT AT STEP 29. Step 29's pop-up copied the connection
// overlay's builder "by design rather than sharing it": with two improvisations
// a shared helper would have been a third thing to unpick, and CLAUDE.md's bar
// for an abstraction is two real cases to compare. Step 31's profile panel is
// the THIRD, and the comparison is in: all three need exactly the same five
// things — the scrim root, the font, the ruler, the box and the fitted write —
// and differ only in their copy and what their buttons do. So this closes a
// duplication that exists rather than inventing an abstraction that might.
//
// WHAT IT DOES NOT DO: decide anything. It knows no copy, no connection state,
// no money and no name. A caller asks for boxes at layout positions and writes
// text into them; what is shown when is the caller's.
//
// NOTHING HERE IS DRAWN. The scrim is a CSS colour (step 26's ruling 3: a colour
// is not art); every box is `bar.winBox`, the one fixed-size box in the shell
// atlas that takes a line of live text. No `Graphics`, no CSS-drawn panel.
import type { Assets } from '../core/assets';
import type { Point, Rect } from '../core/layout';
import { fitText } from '../core/money';
import { createCover, hideCover, showWhenLoaded } from './cover';
import { applySprite } from './domAssets';

/**
 * STEP 47 — THE LAYER ORDER, IN ONE PLACE. Step 31 had connection 1000 >
 * out-of-coins 999 > profile 998, each number in its own file. Step 47 puts the
 * DELETE ACCOUNT popup (and its "deleted" screen) ABOVE the profile panel it
 * opens from, so the profile and the out-of-coins pop-up each move down one,
 * and the order is written here once, top to bottom:
 *
 *   loading    1002  STEP 68: the LOADING covers (the opening cover, a slot's cover) — over
 *                    everything: nothing of a screen still loading may show, and a popup
 *                    that arrives meanwhile shows when the cover lifts
 *   accountDeleted 1001  STEP 49: "THIS ACCOUNT WAS DELETED" — terminal; it sits over the
 *                    connection overlay because the 4002 close that brings it ALSO drops
 *                    the connection, and "connection lost" would be the wrong story
 *   connection 1000  a dropped connection is what the player must see, over anything else
 *   popup       999  `Modal.ts` — DELETE ACCOUNT and its deleted screen (later popups too)
 *   outOfCoins  998  shown only on a spin press, which the profile's scrim covers anyway
 *   profile     997  the profile panel
 *   settings    996  STEP 57: SETTINGS (☰) — below everything that can arrive on its own
 *                    (a level-up, a lost connection), which must show over it
 *   paytable    995  STEP 58: the PAYTABLE (the game bar's `i`) — the same reason
 */
export const LAYER = { loading: 1002, accountDeleted: 1001, connection: 1000, popup: 999, outOfCoins: 998, profile: 997, settings: 996, paytable: 995 } as const;

// STEP 50: the scrim colour that lived here (`rgba(8, 6, 20, 0.66)`, also copied
// into `Modal.ts`) is now `COVER` in `cover.ts`, defined once for every overlay.
const FONT_STACK = "Poppins, system-ui, -apple-system, 'Segoe UI', sans-serif";
const WEIGHT = 700;
/** The size a box's text starts at; `fitText` only ever shrinks it (§1.5: nothing stretches). */
const FULL_SIZE = 20;
/** The one fixed-size box in the atlas that takes live text. The art pass changes THIS line. */
const BOX_ID = 'bar.winBox';

/** One fixed-size box and the line of text in it. */
export interface PanelBox {
  readonly el: HTMLElement;
  readonly text: HTMLSpanElement;
}

export interface PanelOptions {
  /** `data-overlay` on the root — what a test or a person finds it by. */
  readonly name: string;
  /** Which layer wins: connection 1000 over out-of-coins 999 over profile 998. */
  readonly zIndex: number;
  /** The box's own text inset, from `core/layout.ts`. */
  readonly textInset: number;
}

export interface Panel {
  /** The scrim. Children are the boxes (and anything a caller appends). */
  readonly root: HTMLDivElement;
  /** A `bar.winBox` at its anchor point `at`, holding `copy` fitted to the box. */
  box(tag: 'div' | 'button', at: Point, copy?: string): PanelBox;
  /** Replace a box's line, re-fitted. The only way text goes into a box. */
  write(box: Pick<PanelBox, 'text'>, copy: string): void;
  /** The room a line has, in px: the box's width less its inset each side. */
  readonly textRoom: number;
  /** The fitted size for a line in a box — for a caller whose text is not a span (an `<input>`). */
  fitSize(copy: string): number;
  show(): void;
  hide(): void;
  readonly shown: boolean;
  /** Every node this panel owns, the root included — the teardown tests count it. */
  nodeCount(): number;
  destroy(): void;
}

/** One canvas ruler for every panel: measuring is the same question for all of them. */
let ruler: CanvasRenderingContext2D | null = null;
function measureIn(style: { readonly family: string; readonly weight: number }) {
  return (text: string, size: number): number => {
    ruler ??= document.createElement('canvas').getContext('2d');
    if (ruler === null) return 0;
    ruler.font = `${String(style.weight)} ${String(size)}px ${style.family}`;
    return ruler.measureText(text).width;
  };
}
/** Step 31's measure: the panels' Poppins Bold. */
const measure = measureIn({ family: FONT_STACK, weight: WEIGHT });

/** The font every panel box uses, for a caller styling an element it built itself. */
export const PANEL_FONT = { family: FONT_STACK, weight: WEIGHT } as const;

/**
 * STEP 48 — THE DISPLAY FACE: "RFS Display", Orbitron Bold subset and renamed
 * (`tools/assetgen/fonts.py` says why), registered from the manifest
 * (`font.display`) by `installFonts` like Poppins. Poppins is the fallback, so a
 * page whose display font failed to load still reads.
 */
const DISPLAY_STACK = "'RFS Display', Poppins, system-ui, sans-serif";

/** One kind of live text: its face, weight, colour, and an optional glow (CSS, never art). */
export interface TextStyle {
  readonly family: string;
  readonly weight: number;
  readonly color: string;
  /** A glow colour, drawn as a CSS text-shadow; `null` for none. */
  readonly glow: string | null;
}

/**
 * STEP 48 — THE KIT's TEXT, from the art's README (`docs/art/profile-kit-README.md`)
 * and the owner's mocks: RFS Display (Orbitron) for titles and button labels,
 * Poppins for field labels, values and messages. Labels cyan #00E5FF; values
 * and titles white; a title glows magenta #FF2EC4, a DANGER popup's title
 * red-magenta #FF2E6A. Colour and glow are CSS on live text: nothing is baked
 * into the art. `panel` is step 31's style, which the older overlays keep.
 */
export const TEXT = {
  panel: { family: FONT_STACK, weight: WEIGHT, color: '#FFFFFF', glow: null },
  title: { family: DISPLAY_STACK, weight: 700, color: '#FFFFFF', glow: '#FF2EC4' },
  dangerTitle: { family: DISPLAY_STACK, weight: 700, color: '#FFFFFF', glow: '#FF2E6A' },
  button: { family: DISPLAY_STACK, weight: 700, color: '#FFFFFF', glow: null },
  label: { family: FONT_STACK, weight: 700, color: '#00E5FF', glow: null },
  value: { family: FONT_STACK, weight: 500, color: '#FFFFFF', glow: null },
  message: { family: FONT_STACK, weight: 500, color: '#FFFFFF', glow: null },
} as const satisfies Record<string, TextStyle>;

/** The CSS a style puts on an element. */
export function textCss(style: TextStyle): Partial<CSSStyleDeclaration> {
  return {
    fontFamily: style.family,
    fontWeight: String(style.weight),
    color: style.color,
    textShadow: style.glow === null ? 'none' : `0 0 6px ${style.glow}, 0 0 14px ${style.glow}`,
  };
}

/**
 * STEP 47: the size one line of `copy` must be to fit `room` px, starting at
 * `full` and only ever shrinking (§1.5) — for the kit (`Button.ts`, `Modal.ts`)
 * and the redesigned profile, whose boxes are not `bar.winBox`. The same ruler
 * and the same `fitText` every panel box uses. STEP 48: measured in `style`'s
 * own face and weight, so Orbitron's wider letters shrink to fit too.
 */
export function fitLine(copy: string, room: number, full: number, style: TextStyle = TEXT.panel): number {
  return fitText(copy, room, full, measureIn(style));
}

/** STEP 47: one line of live text in a rectangle — the kit's and the redesigned profile's. */
export interface Line {
  readonly el: HTMLSpanElement;
  /** Replace the text, re-fitted to the rectangle's width. */
  write(copy: string): void;
  /** STEP 48: change the line's style (a popup's title is danger or not), re-fitted. */
  restyle(style: TextStyle): void;
  readonly text: string;
}

/**
 * STEP 47: a line of live text at `rect` (container-relative) in `parent`,
 * vertically centred, aligned `align`, starting at `full` px and shrinking to
 * fit the rectangle's width (§1.5). Nothing drawn: text only. STEP 48: in a
 * `TextStyle` (step 31's panel style by default).
 */
export function createLine(
  parent: HTMLElement,
  rect: Rect,
  full: number,
  align: 'left' | 'center',
  copy = '',
  style: TextStyle = TEXT.panel,
): Line {
  const el = document.createElement('span');
  Object.assign(el.style, {
    position: 'absolute',
    left: `${String(rect.x)}px`,
    top: `${String(rect.y)}px`,
    width: `${String(rect.width)}px`,
    height: `${String(rect.height)}px`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: align === 'left' ? 'flex-start' : 'center',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  parent.append(el);
  let current = style;
  const write = (text: string): void => {
    el.textContent = text;
    el.style.fontSize = `${String(fitText(text, rect.width, full, measureIn(current)))}px`;
  };
  const restyle = (next: TextStyle): void => {
    current = next;
    Object.assign(el.style, textCss(next));
    write(el.textContent ?? '');
  };
  Object.assign(el.style, textCss(style));
  write(copy);
  return {
    el,
    write,
    restyle,
    get text(): string {
      return el.textContent ?? '';
    },
  };
}

/** Build a hidden panel inside `mount` (the stage), above the game's canvas. */
export function createPanel(mount: HTMLElement, assets: Assets, options: PanelOptions): Panel {
  const frame = assets.frameFor(BOX_ID);
  const textRoom = frame.width - 2 * options.textInset;

  // STEP 50: the root IS the shared dark cover (`cover.ts`), defined once.
  const root = createCover(mount, options.name, options.zIndex);

  const fitSize = (copy: string): number => fitText(copy, textRoom, FULL_SIZE, measure);
  const write = (box: Pick<PanelBox, 'text'>, copy: string): void => {
    box.text.textContent = copy;
    box.text.style.fontSize = `${String(fitSize(copy))}px`;
  };

  let shown = false;

  return {
    root,
    textRoom,
    fitSize,
    write,
    box(tag, at, copy) {
      const el = document.createElement(tag);
      applySprite(el, assets, BOX_ID);
      Object.assign(el.style, {
        position: 'absolute',
        left: `${String(at.x - frame.anchor[0] * frame.width)}px`,
        top: `${String(at.y - frame.anchor[1] * frame.height)}px`,
        border: 'none',
        padding: '0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: FONT_STACK,
        fontWeight: String(WEIGHT),
        color: '#ffffff',
        whiteSpace: 'nowrap',
        cursor: tag === 'button' ? 'pointer' : 'default',
      } satisfies Partial<CSSStyleDeclaration>);
      const text = document.createElement('span');
      el.append(text);
      root.append(el);
      const made = { el, text };
      if (copy !== undefined) write(made, copy);
      return made;
    },
    show(): void {
      shown = true;
      // STEP 68 (L1): shown when its pictures are decoded (`cover.ts`).
      showWhenLoaded(root);
    },
    hide(): void {
      shown = false;
      hideCover(root);
    },
    get shown(): boolean {
      return shown;
    },
    nodeCount: () => root.querySelectorAll('*').length + 1,
    destroy(): void {
      root.remove();
    },
  };
}
