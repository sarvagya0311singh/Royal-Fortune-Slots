// client/src/ui/AvatarChooser.ts — THE AVATAR CHOOSER: the profile's right card,
// its first tab. Step 53 (debt 95).
//
// Today: "CHOOSE AVATAR" (live, RFS Display) over eight choices in rows of 3, 3,
// 2 — each `profile.avatar.0N.thumb` (64 × 64) under `ui.avatar.choice` (80 × 80),
// whose hole is clear, with three states by sprite swap: normal, hover (the
// pointer over it) and selected (the avatar the SERVER says the player has).
// Pressing one hands its number to `choose`; the profile panel saves it and
// writes the server's answer back with `select`. Later: unchanged when more
// avatars arrive — the layout gains rectangles, this file loops over them.
//
// WHY ITS OWN FILE and not `Button.ts`: a kit button has normal / hover / pressed
// / disabled and a label; a choice has normal / hover / SELECTED, a picture and
// no label, and "selected" is the server's fact, not the pointer's. Not inside
// `ProfilePanel.ts`: that file is already the panel's frame and the name's rules.
//
// WHAT IT DECIDES: NOTHING THAT IS THE SERVER's. `select` is called with the
// server's avatar only; a press never marks its own choice selected.
import type { Assets } from '../core/assets';
import { profilePanel } from '../core/layout';
import type { Rect } from '../core/layout';
import { avatarThumbId } from './avatarArt';
import { applySprite } from './domAssets';
import { createLine, TEXT } from './Panel';

export const CHOOSER_COPY = { title: 'CHOOSE AVATAR' } as const;

type ChoiceState = 'normal' | 'hover' | 'selected';
const SUFFIX: Readonly<Record<ChoiceState, string>> = { normal: '', hover: '.hover', selected: '.selected' };

export interface AvatarChooser {
  /** The server's avatar (null: none chosen) — that choice shows `selected`. */
  select(avatar: number | null): void;
  /** For the tests: each choice's state, and its element (a real press needs its box). */
  read(): { readonly selected: number | null; readonly states: readonly ChoiceState[] };
  elements(): readonly HTMLButtonElement[];
}

function at(el: HTMLElement, rect: Rect): void {
  Object.assign(el.style, { position: 'absolute', left: `${String(rect.x)}px`, top: `${String(rect.y)}px` } satisfies Partial<CSSStyleDeclaration>);
}

/** Build the chooser inside `tab` (the tab's element; every rectangle is tab-relative). */
export function createAvatarChooser(tab: HTMLElement, assets: Assets, choose: (avatar: number) => void): AvatarChooser {
  const c = profilePanel.tabs.avatar;
  createLine(tab, c.title, profilePanel.chooserType.title, 'center', CHOOSER_COPY.title, TEXT.title);

  let selected: number | null = null;
  const states: ChoiceState[] = [];
  const buttons = c.choices.map((rect, i) => {
    const n = i + 1;
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.kit = 'avatar-choice';
    el.dataset.avatar = String(n);
    el.setAttribute('aria-label', `Avatar ${String(n)}`);
    at(el, rect);
    Object.assign(el.style, { border: 'none', padding: '0', margin: '0', outline: 'none', backgroundColor: 'transparent', cursor: 'pointer' } satisfies Partial<CSSStyleDeclaration>);
    // The thumbnail UNDER the ring. A button's own background is painted beneath
    // its children, so the RING is a child too, appended after the thumbnail.
    const thumb = document.createElement('span');
    applySprite(thumb, assets, avatarThumbId(n));
    at(thumb, profilePanel.choiceThumb);
    thumb.style.pointerEvents = 'none';
    const ring = document.createElement('span');
    at(ring, { x: 0, y: 0, width: rect.width, height: rect.height });
    ring.style.pointerEvents = 'none';
    el.append(thumb, ring);
    // The button is the size of the ring's art; the ring's frame says how big.
    const frame = assets.frameFor('ui.avatar.choice');
    el.style.width = `${String(frame.width)}px`;
    el.style.height = `${String(frame.height)}px`;
    tab.append(el);

    let inside = false;
    const draw = (): void => {
      const state: ChoiceState = selected === n ? 'selected' : inside ? 'hover' : 'normal';
      states[i] = state;
      applySprite(ring, assets, `ui.avatar.choice${SUFFIX[state]}`);
      el.dataset.state = state;
      el.setAttribute('aria-pressed', String(selected === n));
    };
    el.addEventListener('pointerenter', (e) => {
      // STEP 61: hover NEVER on touch — the shared rule's line (`buttonStates.ts`),
      // as the paytable's tabs already do. A finger "enters" when it lands and
      // nothing on a touch screen ever leaves, so the ring stuck lit after a tap.
      inside = e.pointerType !== 'touch';
      draw();
    });
    el.addEventListener('pointerleave', () => {
      inside = false;
      draw();
    });
    el.addEventListener('click', () => {
      if (selected !== n) choose(n); // pressing the one you have saves nothing
    });
    draw();
    return { el, draw };
  });

  return {
    select(avatar: number | null): void {
      selected = avatar;
      for (const b of buttons) b.draw();
    },
    read: () => ({ selected, states: [...states] }),
    elements: () => buttons.map((b) => b.el),
  };
}
