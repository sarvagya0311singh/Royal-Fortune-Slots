// client/src/ui/Modal.ts — THE KIT's POPUP: one plate, a title in its band, an
// icon, one line of message, and one or two buttons. Step 47.
//
// Today: DELETE ACCOUNT's confirmation and its "deleted" screen
// (`DeleteAccountPopup.ts`). Later: the popups the platform still draws from
// win boxes — connection lost, out of coins — and the level-up one (debts 67,
// 84, 92) move onto this, each one a `show({ title, icon, message, actions })`
// and nothing else. That is why it knows no copy and decides nothing.
//
// WHY ITS OWN FILE rather than more of `Panel.ts`: `Panel.ts` is step 31's
// scrim of `bar.winBox` boxes, which the two older overlays still use; this is
// the art the owner asked for — `modal.plate` with its title band — and the
// shape every later popup is to share. When those move here, `Panel.ts`'s box
// half can go.
//
// GEOMETRY: `core/layout.ts`'s `modal` — the plate 560 × 400 centred on the
// stage, everything else plate-relative. ONE button is wide and centred; TWO
// are small, left and right. The first action of a pair is the LEFT one (NO).
//
// LAYERING: its own full-stage scrim at `LAYER.popup` (999) — above the profile
// panel it opens from, below the connection overlay (`Panel.ts`'s table).
import type { Assets } from '../core/assets';
import { modal } from '../core/layout';
import type { Rect } from '../core/layout';
import { createButton } from './Button';
import type { KitButton } from './Button';
import { installPanelOutlines } from './debugOutline';
import type { ReservedRegion } from '../core/layoutAudit';
import { applyBackground, applySprite } from './domAssets';
import { createLine, TEXT } from './Panel';

/** The scrim, the same colour as `Panel.ts`'s, so a popup over a panel darkens it once more. */
const SCRIM = 'rgba(8, 6, 20, 0.66)';

/** One button: its art (`ui.button.small.danger` …), its label, what a press does. */
export interface ModalAction {
  readonly art: string;
  readonly label: string;
  readonly press: () => void;
}

/** What a popup shows. One action is a wide button; two are a pair, left then right. */
export interface ModalView {
  readonly title: string;
  /** An icon id (`ui.icon.warning`, `ui.icon.success`) or none. */
  readonly icon: string | null;
  readonly message: string;
  readonly actions: readonly [ModalAction] | readonly [ModalAction, ModalAction];
  /**
   * STEP 48: a DANGER popup's title glows red-magenta (#FF2E6A), any other's
   * magenta (the art's README). Default: not danger.
   */
  readonly danger?: boolean;
}

export interface Modal {
  show(view: ModalView): void;
  hide(): void;
  readonly shown: boolean;
  /** Replace the message line only. */
  message(text: string): void;
  /** Disable or enable every button (while a request is in flight). */
  disableAll(disabled: boolean): void;
  /** The buttons now shown, left to right. */
  buttons(): readonly KitButton[];
  read(): {
    readonly shown: boolean;
    readonly title: string;
    readonly icon: string | null;
    readonly message: string;
    readonly buttons: readonly { readonly label: string; readonly art: string; readonly state: string }[];
  };
  nodeCount(): number;
  destroy(): void;
}

/** A popup's regions, on the STAGE, for the audit and `?debug=layout`. */
export function modalRegions(): ReservedRegion[] {
  const at = (r: Rect): Rect => ({ x: modal.plate.x + r.x, y: modal.plate.y + r.y, width: r.width, height: r.height });
  return [
    { label: 'popup plate', rect: modal.plate, artId: 'modal.plate' },
    { label: 'popup title', rect: at(modal.title), artId: null },
    { label: 'popup icon', rect: at(modal.icon), artId: 'ui.icon.warning' },
    { label: 'popup message', rect: at(modal.message), artId: null },
    { label: 'popup NO (left)', rect: at(modal.left), artId: 'ui.button.small.secondary' },
    { label: 'popup YES (right)', rect: at(modal.right), artId: 'ui.button.small.danger' },
    { label: 'popup one button', rect: at(modal.single), artId: 'ui.button.wide.primary' },
  ];
}

export function createModal(mount: HTMLElement, assets: Assets, options: { readonly name: string; readonly zIndex: number }): Modal {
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
    pointerEvents: 'auto', // THE SCRIM BLOCKS: nothing underneath can be pressed
  } satisfies Partial<CSSStyleDeclaration>);
  mount.append(root);

  const plate = document.createElement('div');
  applyBackground(plate, assets, 'modal.plate');
  Object.assign(plate.style, {
    position: 'absolute',
    left: `${String(modal.plate.x)}px`,
    top: `${String(modal.plate.y)}px`,
    width: `${String(modal.plate.width)}px`,
    height: `${String(modal.plate.height)}px`,
  } satisfies Partial<CSSStyleDeclaration>);
  root.append(plate);

  const title = createLine(plate, modal.title, modal.type.title, 'center', '', TEXT.title);
  const icon = document.createElement('div');
  Object.assign(icon.style, {
    position: 'absolute',
    left: `${String(modal.icon.x)}px`,
    top: `${String(modal.icon.y)}px`,
  } satisfies Partial<CSSStyleDeclaration>);
  plate.append(icon);
  const message = createLine(plate, modal.message, modal.type.message, 'center', '', TEXT.message);

  installPanelOutlines(root, modalRegions(), [assets], 'popup');

  let iconId: string | null = null;
  let shown: KitButton[] = [];

  const place = (action: ModalAction, rect: Rect): KitButton => {
    const button = createButton(plate, assets, action.art, rect, {
      label: action.label,
      inset: modal.buttonInset,
      labelSize: modal.type.button,
    });
    button.onPress(action.press);
    return button;
  };

  return {
    show(view: ModalView): void {
      title.restyle(view.danger === true ? TEXT.dangerTitle : TEXT.title);
      title.write(view.title);
      message.write(view.message);
      iconId = view.icon;
      if (view.icon === null) {
        icon.style.display = 'none';
      } else {
        applySprite(icon, assets, view.icon);
        icon.style.display = 'block';
      }
      for (const button of shown) button.destroy();
      shown =
        view.actions.length === 1
          ? [place(view.actions[0], modal.single)]
          : [place(view.actions[0], modal.left), place(view.actions[1], modal.right)];
      root.style.display = 'block';
    },
    hide(): void {
      root.style.display = 'none';
    },
    get shown(): boolean {
      return root.style.display !== 'none';
    },
    message: (text) => {
      message.write(text);
    },
    disableAll(disabled: boolean): void {
      for (const button of shown) button.disabled = disabled;
    },
    buttons: () => shown,
    read() {
      return {
        shown: root.style.display !== 'none',
        title: title.text,
        icon: iconId,
        message: message.text,
        buttons: shown.map((b) => ({ label: b.text, art: b.art, state: b.state })),
      };
    },
    nodeCount: () => root.querySelectorAll('*').length + 1,
    destroy(): void {
      root.remove();
    },
  };
}
