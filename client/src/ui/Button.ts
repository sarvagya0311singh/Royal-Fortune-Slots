// client/src/ui/Button.ts — THE KIT's BUTTON: one fixed-size art button with
// four states, a live label and an optional icon. Step 47.
//
// Today: the profile panel's close X and DELETE ACCOUNT, and the popup's NO,
// YES and START A NEW GAME (`Modal.ts`). Later: every popup that follows —
// connection lost, out of coins, level up (debts 67, 84, 92) — builds its
// buttons here, from the same `ui.button.*` ids, so a new popup is copy and
// layout, never new button code.
//
// WHY ITS OWN FILE rather than inside `Modal.ts` or `ProfilePanel.ts`: both use
// it, and the states are the same rule for every button on the platform. It is
// DOM, like the panels it serves, so it lives in `ui/`.
//
// THE FOUR STATES ARE A SPRITE SWAP, never a CSS filter, opacity or transform
// (the owner's ruling): `normal` is the id itself, and `.hover`, `.pressed`,
// `.disabled` are the art's own frames, the same size (ART-BRIEF: states share
// geometry). WHICH state shows is NOT decided here: since step 61 (debt 137) it
// is the ONE shared rule, `buttonStates.ts` — hover never on touch, pressed
// until up or leave, disabled ignores presses — fed by `domStateButton` below,
// the DOM half of that rule (the Pixi half is `pixiButton.ts`). Step 47's own
// copy of the four states is gone. A disabled button is also a disabled
// <button>, which the browser sends no click to. A press is a `click`, so a
// pointer that goes down on the button and up elsewhere presses nothing.
//
// `domStateButton` LIVES HERE rather than in a file of its own: it is the DOM
// button's state glue, and both DOM users import it from here — this file's
// `createButton` and the lobby's top bar (`TopBarDomView`, which had it as a
// private `withStates` since step 56).
//
// THE LABEL IS LIVE TEXT that shrinks to fit its room (§1.5; ART-BRIEF: no text
// in art) — since step 48 in the display face, RFS Display (Orbitron). Nothing here knows any copy or any coordinate:
// both arrive from the caller, the rectangles from `core/layout.ts`.
import type { Assets } from '../core/assets';
import type { Rect } from '../core/layout';
import { createButtonLook } from './buttonStates';
import type { ButtonLook, ButtonLookControl } from './buttonStates';
import { applySprite } from './domAssets';
import { fitLine, TEXT, textCss } from './Panel';

/** Every kit button has all four states' art (`ui.button.*` in the manifest). */
const KIT_LOOKS: readonly ButtonLook[] = ['normal', 'hover', 'pressed', 'disabled'];

/**
 * STEP 56 (as `TopBarDomView`'s `withStates`), shared since step 61: give a DOM
 * sprite button its declared states by the shared rule (`buttonStates.ts`) —
 * the DOM's pointer events in, a sprite swap out. `paint` is called with the
 * art id whenever it changes (default: the sprite swap alone). The caller sets
 * `el.disabled` beside `setDisabled`: a disabled <button> gets no click.
 */
export function domStateButton(
  el: HTMLElement,
  assets: Assets,
  base: string,
  declared: readonly ButtonLook[],
  paint: (artId: string) => void = (id) => {
    applySprite(el, assets, id);
  },
): ButtonLookControl {
  const look = createButtonLook(base, declared, (id) => assets.hasFrame(id), paint);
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

export interface ButtonOptions {
  /** The label, or none (the close X carries its glyph in its art). */
  readonly label?: string;
  /** The label's room, BUTTON-relative. Default: the whole button less `inset` each side. */
  readonly labelRect?: Rect;
  /** Px kept clear each side of the label when `labelRect` is not given. */
  readonly inset?: number;
  /** The size the label starts at; it only ever shrinks. */
  readonly labelSize?: number;
  /** An icon in the button (the trash in DELETE ACCOUNT): its art id and BUTTON-relative rectangle. */
  readonly icon?: { readonly id: string; readonly rect: Rect };
  /** `aria-label` for a button with no label. */
  readonly name?: string;
}

export interface KitButton {
  readonly el: HTMLButtonElement;
  /** The art id of the normal state — `ui.button.wide.danger`. */
  readonly art: string;
  readonly state: ButtonLook;
  disabled: boolean;
  /** Replace the label, re-fitted. */
  label(copy: string): void;
  readonly text: string;
  /** What a press does. One handler; a later call replaces it. */
  onPress(press: () => void): void;
  destroy(): void;
}

/**
 * A button of art `art` at `rect` (container-relative) inside `parent`.
 * Its element is sized by the ART (the manifest's size), never stretched; the
 * audit (`?debug=layout`) holds the art to the rectangle's declared size.
 */
export function createButton(parent: HTMLElement, assets: Assets, art: string, rect: Rect, options: ButtonOptions = {}): KitButton {
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset.kit = 'button';
  el.dataset.art = art;
  if (options.name !== undefined) el.setAttribute('aria-label', options.name);
  Object.assign(el.style, {
    position: 'absolute',
    left: `${String(rect.x)}px`,
    top: `${String(rect.y)}px`,
    border: 'none',
    padding: '0',
    margin: '0',
    outline: 'none',
    // STEP 48: TRANSPARENT. A <button>'s own default background (the browser's
    // grey "buttonface") showed through every transparent pixel of the art's
    // glow margin — an opaque grey box behind each button. Found when the final,
    // glowing art arrived; step 47 had misread it as the placeholders' corners.
    backgroundColor: 'transparent',
    cursor: 'pointer',
    // STEP 48: the label is RFS Display (Orbitron), white — `Panel.ts`'s TEXT.button.
    ...textCss(TEXT.button),
  } satisfies Partial<CSSStyleDeclaration>);

  if (options.icon !== undefined) {
    const icon = document.createElement('span');
    applySprite(icon, assets, options.icon.id);
    Object.assign(icon.style, {
      position: 'absolute',
      left: `${String(options.icon.rect.x)}px`,
      top: `${String(options.icon.rect.y)}px`,
      pointerEvents: 'none',
    } satisfies Partial<CSSStyleDeclaration>);
    el.append(icon);
  }

  const inset = options.inset ?? 16;
  const room: Rect = options.labelRect ?? { x: inset, y: 0, width: rect.width - 2 * inset, height: rect.height };
  const labelSize = options.labelSize ?? 22;
  const span = document.createElement('span');
  Object.assign(span.style, {
    position: 'absolute',
    left: `${String(room.x)}px`,
    top: `${String(room.y)}px`,
    width: `${String(room.width)}px`,
    height: `${String(room.height)}px`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  el.append(span);
  parent.append(el);

  let press: (() => void) | null = null;
  // THE SHARED RULE decides the look; this only paints it, and marks it on the
  // element (`data-state`, read by the DEV handles and the proofs).
  const look = domStateButton(el, assets, art, KIT_LOOKS, (id) => {
    applySprite(el, assets, id);
    el.dataset.state = id === art ? 'normal' : id.slice(art.length + 1);
  });
  el.addEventListener('click', () => {
    if (!look.disabled) press?.();
  });

  const write = (copy: string): void => {
    span.textContent = copy;
    span.style.fontSize = `${String(fitLine(copy, room.width, labelSize, TEXT.button))}px`;
  };
  write(options.label ?? '');

  return {
    el,
    art,
    get state(): ButtonLook {
      return look.look;
    },
    get disabled(): boolean {
      return look.disabled;
    },
    set disabled(value: boolean) {
      el.disabled = value;
      look.setDisabled(value);
    },
    label: write,
    get text(): string {
      return span.textContent ?? '';
    },
    onPress(handler: () => void): void {
      press = handler;
    },
    destroy(): void {
      el.remove();
    },
  };
}
