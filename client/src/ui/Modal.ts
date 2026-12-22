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
import { createCover, hideCover, showWhenLoaded } from './cover';
import { createLine, TEXT } from './Panel';

// STEP 50: the scrim colour is `COVER` in `cover.ts` now, defined once; a popup
// over a panel draws its OWN cover, so the layer behind darkens again.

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
  /** One line of message — or, STEP 52, `lines` instead. */
  readonly message: string;
  /** STEP 52: up to TWO lines in the message's place (the connection overlay, out of coins). */
  readonly lines?: readonly string[];
  /**
   * STEP 52: a LARGE value under the icon (level up's new level), in Orbitron.
   * With it, `lines` move to the level-up rows (`modal.levelUp`).
   */
  readonly big?: string;
  /** STEP 52: draw `ui.levelup.burst` behind the plate, above the cover (level up). */
  readonly burst?: boolean;
  /** One wide or small button (by its art), or a small pair. */
  /** STEP 93: none, for a popup that closes by itself (`ui/GamePopup.ts`). */
  readonly actions: readonly [] | readonly [ModalAction] | readonly [ModalAction, ModalAction];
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
    readonly lines: readonly string[];
    readonly big: string;
    readonly burst: boolean;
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
    // STEP 52: the small single OK, and the level-up burst (on the stage, behind the plate).
    { label: 'popup one SMALL button', rect: at(modal.singleSmall), artId: 'ui.button.small.primary' },
    { label: 'level-up burst', rect: modal.burst, artId: 'ui.levelup.burst' },
  ];
}

export function createModal(mount: HTMLElement, assets: Assets, options: { readonly name: string; readonly zIndex: number }): Modal {
  const root = createCover(mount, options.name, options.zIndex); // step 50: the shared cover

  // STEP 52: the level-up burst — a child of the cover, BEFORE the plate, so it
  // is drawn above the darkening (not dimmed) and behind the plate (its rays
  // around it). Hidden unless a view asks for it.
  const burst = document.createElement('div');
  applyBackground(burst, assets, 'ui.levelup.burst');
  Object.assign(burst.style, {
    position: 'absolute',
    left: `${String(modal.burst.x)}px`,
    top: `${String(modal.burst.y)}px`,
    width: `${String(modal.burst.width)}px`,
    height: `${String(modal.burst.height)}px`,
    display: 'none',
    pointerEvents: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  burst.dataset.part = 'burst';
  root.append(burst);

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
  // STEP 52: the two-line rows, and level up's big value and its two rows.
  const lines = modal.lines.map((r) => createLine(plate, r, modal.type.line, 'center', '', TEXT.message));
  const big = createLine(plate, modal.levelUp.big, modal.type.big, 'center', '', TEXT.button);
  const upLines = [modal.levelUp.line1, modal.levelUp.line2].map((r) => createLine(plate, r, modal.type.line, 'center', '', TEXT.message));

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
      // STEP 52: one message, OR two lines, OR (level up) a big value and its lines.
      const rows = view.lines ?? [];
      const levelUp = view.big !== undefined;
      message.write(rows.length === 0 && !levelUp ? view.message : '');
      lines.forEach((line, i) => {
        line.write(!levelUp ? (rows[i] ?? '') : '');
      });
      big.write(view.big ?? '');
      upLines.forEach((line, i) => {
        line.write(levelUp ? (rows[i] ?? '') : '');
      });
      burst.style.display = view.burst === true ? 'block' : 'none';
      iconId = view.icon;
      if (view.icon === null) {
        icon.style.display = 'none';
      } else {
        applySprite(icon, assets, view.icon);
        icon.style.display = 'block';
      }
      for (const button of shown) button.destroy();
      // One button sits WIDE or SMALL by its art (step 52: a small primary OK).
      shown =
        view.actions.length === 0
          ? []
          : view.actions.length === 1
          ? [place(view.actions[0], view.actions[0].art.includes('.small.') ? modal.singleSmall : modal.single)]
          : [place(view.actions[0], modal.left), place(view.actions[1], modal.right)];
      // STEP 68 (L1): shown when its pictures are decoded (`cover.ts`).
      showWhenLoaded(root);
    },
    hide(): void {
      hideCover(root);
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
        lines: [...lines, ...upLines].map((l) => l.text).filter((t) => t !== ''),
        big: big.text,
        burst: burst.style.display !== 'none',
        buttons: shown.map((b) => ({ label: b.text, art: b.art, state: b.state })),
      };
    },
    nodeCount: () => root.querySelectorAll('*').length + 1,
    destroy(): void {
      root.remove();
    },
  };
}
