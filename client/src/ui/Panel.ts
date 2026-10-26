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
import type { Point } from '../core/layout';
import { fitText } from '../core/money';
import { applySprite } from './domAssets';

/** The scrim: the same colour all three layers used, now named once. */
const SCRIM = 'rgba(8, 6, 20, 0.66)';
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
function measure(text: string, size: number): number {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (ruler === null) return 0;
  ruler.font = `${String(WEIGHT)} ${String(size)}px ${FONT_STACK}`;
  return ruler.measureText(text).width;
}

/** The font every panel box uses, for a caller styling an element it built itself. */
export const PANEL_FONT = { family: FONT_STACK, weight: WEIGHT } as const;

/** Build a hidden panel inside `mount` (the stage), above the game's canvas. */
export function createPanel(mount: HTMLElement, assets: Assets, options: PanelOptions): Panel {
  const frame = assets.frameFor(BOX_ID);
  const textRoom = frame.width - 2 * options.textInset;

  const root = document.createElement('div');
  root.dataset.overlay = options.name;
  Object.assign(root.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: '100%',
    height: '100%',
    background: SCRIM,
    zIndex: String(options.zIndex),
    display: 'none',
    // THE SCRIM BLOCKS: no press reaches anything underneath while it is up.
    pointerEvents: 'auto',
  } satisfies Partial<CSSStyleDeclaration>);
  mount.append(root);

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
      root.style.display = 'block';
    },
    hide(): void {
      shown = false;
      root.style.display = 'none';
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
