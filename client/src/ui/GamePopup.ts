// client/src/ui/GamePopup.ts — STEP 93 (ARCHITECTURE §6.7; GDD D19, D22, D37):
// THE POPUP A GAME's OWN CLIENT CODE MAY SHOW.
//
// Today: `ui/Modal.ts`'s one plate on the shared dark cover, with the words the
// game gives, and one small button or none. Who shows it, when, and what follows
// is the game's; when it may open and close is `game/GameSeam.ts`'s. Later: a
// game's popup that needs more than two lines and a button is a design question
// first, not a parameter here.
//
// WHY A FILE OF ITS OWN AND NOT A CALL TO `createModal` IN THE SCREEN: it fixes
// what a game cannot choose (the plate, the button's art, the layer, the cover),
// as OutOfCoinsPopup and LevelUpPopup do. No picture and no coordinate is new.
import type { Assets } from '../core/assets';
import type { GamePopup } from '../core/gameClient';
import { log } from '../core/log';
import { createModal } from './Modal';
import { LAYER } from './Panel';

export interface GamePopupView {
  show(view: GamePopup, pressed: () => void): void;
  hide(): void;
  /** What is on screen, for a test or a person. */
  read(): { readonly shown: boolean; readonly title: string; readonly lines: readonly string[]; readonly button: string };
  destroy(): void;
}

export function createGamePopup(mount: HTMLElement, shell: Assets): GamePopupView {
  const popup = createModal(mount, shell, { name: 'game', zIndex: LAYER.popup });
  return {
    show(view, pressed): void {
      if (import.meta.env.DEV) log.present(() => `[game popup] ${view.title} · ${view.lines.join(' · ')} · ${'button' in view ? `[${view.button}]` : `closes itself in ${String(view.closeAfterMs)} ms`}`);
      popup.show({
        title: view.title,
        icon: null,
        message: '',
        lines: view.lines.slice(0, 2),
        actions: 'button' in view ? [{ art: 'ui.button.small.primary', label: view.button, press: pressed }] : [],
      });
    },
    hide(): void {
      popup.hide();
    },
    read() {
      const r = popup.read();
      return { shown: r.shown, title: r.title, lines: r.lines, button: r.buttons[0]?.label ?? '' };
    },
    destroy(): void {
      popup.destroy();
    },
  };
}
