// client/src/ui/SettingsPopup.ts — SETTINGS, opened by the top bar's ☰. Step 57.
//
// Today: one row, SOUND, with an on/off switch that changes the setting AT ONCE
// (no OK button), and two reserved rows beneath it, held and drawn by nothing.
// It opens over the lobby and over any game, on the one shared dark cover;
// pressing the cover does nothing — only the close X closes it. Later: the
// reserved rows get their settings (music; notifications, language), each its
// own step.
//
// WHY ITS OWN FILE rather than a `Modal.ts` view: `Modal` is a plate with an
// icon, a message and buttons; this is a plate with rows and a switch. It reuses
// what is shared — the cover (`cover.ts`), the plate art, the title's place and
// style, the kit's close button (`Button.ts`) — and adds only the row.
//
// It knows nothing about storage: it reads and writes `core/settings.ts`, and
// follows it, so a change made anywhere shows here.
import type { Assets } from '../core/assets';
import { modal, settingsPopup } from '../core/layout';
import type { Rect } from '../core/layout';
import type { Settings } from '../core/settings';
import type { ReservedRegion } from '../core/layoutAudit';
import { createButton } from './Button';
import { createCover, hideCover, showWhenLoaded } from './cover';
import { installPanelOutlines } from './debugOutline';
import { applyBackground, applySprite } from './domAssets';
import { createLine, LAYER, TEXT } from './Panel';

/** The copy. Full words, like every string in the game. */
const COPY = { title: 'SETTINGS', sound: 'SOUND' } as const;

export interface SettingsPopup {
  open(): void;
  close(): void;
  readonly shown: boolean;
  /** TEMPORARY DEBUG: what is on screen. */
  read(): { readonly shown: boolean; readonly title: string; readonly label: string; readonly toggle: string; readonly sound: boolean };
  destroy(): void;
}

/** The popup's regions, on the STAGE, for the audit and `?debug=layout`. */
export function settingsRegions(): ReservedRegion[] {
  const at = (r: Rect): Rect => ({ x: modal.plate.x + r.x, y: modal.plate.y + r.y, width: r.width, height: r.height });
  const [row1, row2, row3] = settingsPopup.rows;
  return [
    { label: 'settings plate', rect: modal.plate, artId: 'modal.plate' },
    { label: 'settings title', rect: at(settingsPopup.title), artId: null },
    { label: 'settings close', rect: at(settingsPopup.close), artId: 'ui.button.close' },
    { label: 'settings row 1 — SOUND', rect: at(row1), artId: 'ui.row' },
    { label: 'settings row 1 label', rect: at({ ...settingsPopup.label, x: row1.x + settingsPopup.label.x, y: row1.y + settingsPopup.label.y }), artId: null },
    { label: 'settings toggle', rect: at(settingsPopup.toggle), artId: 'ui.toggle.off' },
    { label: 'settings row 2 — reserved', rect: at(row2), artId: null },
    { label: 'settings row 3 — reserved', rect: at(row3), artId: null },
  ];
}

/** Place an element at a rectangle, container-relative. */
function at(el: HTMLElement, r: Rect): void {
  Object.assign(el.style, {
    position: 'absolute',
    left: `${String(r.x)}px`,
    top: `${String(r.y)}px`,
    width: `${String(r.width)}px`,
    height: `${String(r.height)}px`,
  } satisfies Partial<CSSStyleDeclaration>);
}

export function createSettingsPopup(mount: HTMLElement, assets: Assets, settings: Settings): SettingsPopup {
  // The shared dark cover; no listener on it, so pressing it does nothing.
  const root = createCover(mount, 'settings', LAYER.settings);

  const plate = document.createElement('div');
  applyBackground(plate, assets, 'modal.plate');
  at(plate, modal.plate);
  root.append(plate);

  const title = createLine(plate, settingsPopup.title, modal.type.title, 'center', COPY.title, TEXT.title);

  const close = createButton(plate, assets, 'ui.button.close', settingsPopup.close, { name: 'Close' });
  close.onPress(() => {
    root.style.display = 'none';
  });

  // ROW 1 — SOUND. The row's art, its live label, and the switch.
  const [row1, row2, row3] = settingsPopup.rows;
  const row = document.createElement('div');
  applySprite(row, assets, 'ui.row');
  Object.assign(row.style, { position: 'absolute', left: `${String(row1.x)}px`, top: `${String(row1.y)}px` } satisfies Partial<CSSStyleDeclaration>);
  row.dataset.part = 'settings-row-sound';
  plate.append(row);
  const label = createLine(row, settingsPopup.label, settingsPopup.type.label, 'left', COPY.sound, TEXT.button);

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.setAttribute('aria-label', 'Sound');
  toggle.dataset.part = 'settings-toggle-sound';
  Object.assign(toggle.style, {
    position: 'absolute',
    left: `${String(settingsPopup.toggle.x)}px`,
    top: `${String(settingsPopup.toggle.y)}px`,
    border: 'none',
    padding: '0',
    margin: '0',
    outline: 'none',
    backgroundColor: 'transparent', // step 48's lesson: no grey box behind the art
    cursor: 'pointer',
  } satisfies Partial<CSSStyleDeclaration>);
  plate.append(toggle);
  const paint = (sound: boolean): void => {
    applySprite(toggle, assets, sound ? 'ui.toggle.on' : 'ui.toggle.off');
    toggle.setAttribute('aria-pressed', String(sound));
  };
  paint(settings.get().sound);
  // A PRESS FLIPS IT AT ONCE: the setting changes (and is kept on the device);
  // the switch follows the setting, not the press.
  toggle.addEventListener('click', () => {
    settings.set({ sound: !settings.get().sound });
  });
  const unsubscribe = settings.subscribe((next) => {
    paint(next.sound);
  });

  // ROWS 2 AND 3 — RESERVED: held open (empty, unpainted) so filling them later moves nothing.
  for (const [i, r] of [row2, row3].entries()) {
    const held = document.createElement('div');
    at(held, r);
    held.dataset.region = `settings row ${String(i + 2)} — reserved`;
    held.style.pointerEvents = 'none';
    plate.append(held);
  }

  installPanelOutlines(root, settingsRegions(), [assets], 'settings');

  return {
    open(): void {
      // STEP 68 (L1): shown when its pictures are decoded (`cover.ts`).
      showWhenLoaded(root);
    },
    close(): void {
      hideCover(root);
    },
    get shown(): boolean {
      return root.style.display !== 'none';
    },
    read() {
      return {
        shown: root.style.display !== 'none',
        title: title.text,
        label: label.text,
        toggle: toggle.dataset.assetId ?? '',
        sound: settings.get().sound,
      };
    },
    destroy(): void {
      unsubscribe();
      root.remove();
    },
  };
}
