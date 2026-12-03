// client/src/ui/PaytablePopup.ts — the PAYTABLE's FRAME, opened by the game bar's
// `i`. Step 58.
//
// Today: the platform's frame only — `ui.panel` on the shared dark cover, the
// title, the close X, three tabs (PAYS · LINES · RULES) and a reserved fourth,
// the content well (`ui.panel.inset`), EMPTY, and a pager whose arrows are
// disabled because there is one page. Pressing the cover does nothing; only
// the X closes it. Later: the inset shows the GAME's content — each symbol's
// pays from the server's config, the 50 lines, the rules — a later step.
//
// PLATFORM, NOT GAME: no game is named anywhere here, and nothing here reads a
// paytable. The frame is the same for every game.
//
// WHY ITS OWN FILE: it is a large plate with tabs and a pager, not `Modal`'s
// icon-and-buttons; it reuses the cover, the kit's close and arrow buttons
// (`Button.ts`, whose four states the arrows have) and the title styles.
import type { Assets } from '../core/assets';
import { paytable, PAYTABLE_TABS } from '../core/layout';
import type { Rect } from '../core/layout';
import type { ReservedRegion } from '../core/layoutAudit';
import { createButton } from './Button';
import { createCover } from './cover';
import { installPanelOutlines } from './debugOutline';
import { applyBackground, applySprite } from './domAssets';
import { createLine, LAYER, TEXT } from './Panel';

type TabName = (typeof PAYTABLE_TABS)[number];

/** The copy. Full words. */
const COPY = { title: 'PAYTABLE', pays: 'PAYS', lines: 'LINES', rules: 'RULES' } as const;

/** The pager's caption for page `n` of `of`. One page until the content step. */
function caption(n: number, of: number): string {
  return `PAGE ${String(n)} / ${String(of)}`;
}

export interface PaytablePopup {
  open(): void;
  close(): void;
  readonly shown: boolean;
  /** TEMPORARY DEBUG: what is on screen. */
  read(): {
    readonly shown: boolean;
    readonly title: string;
    readonly selected: TabName;
    readonly tabs: readonly { readonly name: TabName; readonly label: string; readonly art: string }[];
    readonly caption: string;
    readonly arrows: readonly string[];
    readonly insetChildren: number;
  };
  destroy(): void;
}

/** The frame's regions, on the STAGE, for the audit and `?debug=layout`. */
export function paytableRegions(): ReservedRegion[] {
  const at = (r: Rect): Rect => ({ x: paytable.body.x + r.x, y: paytable.body.y + r.y, width: r.width, height: r.height });
  return [
    { label: 'paytable panel', rect: paytable.body, artId: 'ui.panel' },
    { label: 'paytable title', rect: at(paytable.title), artId: null },
    { label: 'paytable close', rect: at(paytable.close), artId: 'ui.button.close' },
    ...PAYTABLE_TABS.map((t) => ({ label: `paytable tab ${t}`, rect: at(paytable.tabs[t]), artId: 'ui.tab' })),
    { label: 'paytable reserved tab', rect: at(paytable.reservedTab), artId: null },
    { label: 'paytable inset (empty)', rect: at(paytable.inset), artId: 'ui.panel.inset' },
    { label: 'paytable arrow left', rect: at(paytable.arrowLeft), artId: 'ui.button.arrow.left' },
    { label: 'paytable caption', rect: at(paytable.caption), artId: null },
    { label: 'paytable arrow right', rect: at(paytable.arrowRight), artId: 'ui.button.arrow.right' },
  ];
}

function place(el: HTMLElement, r: Rect): void {
  Object.assign(el.style, { position: 'absolute', left: `${String(r.x)}px`, top: `${String(r.y)}px` } satisfies Partial<CSSStyleDeclaration>);
}

export function createPaytablePopup(mount: HTMLElement, assets: Assets): PaytablePopup {
  // The shared dark cover; no listener on it, so pressing it does nothing.
  const root = createCover(mount, 'paytable', LAYER.paytable);

  const panel = document.createElement('div');
  applyBackground(panel, assets, 'ui.panel');
  place(panel, paytable.body);
  Object.assign(panel.style, { width: `${String(paytable.body.width)}px`, height: `${String(paytable.body.height)}px` } satisfies Partial<CSSStyleDeclaration>);
  root.append(panel);

  const title = createLine(panel, paytable.title, paytable.type.title, 'left', COPY.title, TEXT.title);

  const close = createButton(panel, assets, 'ui.button.close', paytable.close, { name: 'Close' });
  close.onPress(() => {
    root.style.display = 'none';
  });

  // THE TABS: the pressed one shows `.selected`, the others normal — and, under a
  // mouse, `.hover` (never on touch), the kit's chooser rule. Labels are live.
  let selected: TabName = 'pays';
  const tabs = PAYTABLE_TABS.map((name) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.part = `paytable-tab-${name}`;
    Object.assign(el.style, { border: 'none', padding: '0', margin: '0', outline: 'none', backgroundColor: 'transparent', cursor: 'pointer' } satisfies Partial<CSSStyleDeclaration>);
    place(el, paytable.tabs[name]);
    panel.append(el);
    const label = createLine(el, paytable.tabLabel, paytable.type.tab, 'center', COPY[name], TEXT.button);
    let over = false;
    const paint = (): void => {
      applySprite(el, assets, name === selected ? 'ui.tab.selected' : over ? 'ui.tab.hover' : 'ui.tab');
      el.setAttribute('aria-pressed', String(name === selected));
    };
    el.addEventListener('pointerenter', (e) => {
      over = e.pointerType !== 'touch';
      paint();
    });
    el.addEventListener('pointerleave', () => {
      over = false;
      paint();
    });
    el.addEventListener('click', () => {
      select(name);
    });
    return { name, el, label, paint };
  });
  const select = (name: TabName): void => {
    selected = name;
    for (const tab of tabs) tab.paint();
  };
  select('pays');

  // The reserved fourth tab: held, empty, unpainted.
  const reserved = document.createElement('div');
  place(reserved, paytable.reservedTab);
  Object.assign(reserved.style, { width: `${String(paytable.reservedTab.width)}px`, height: `${String(paytable.reservedTab.height)}px`, pointerEvents: 'none' } satisfies Partial<CSSStyleDeclaration>);
  reserved.dataset.region = 'paytable reserved tab';
  panel.append(reserved);

  // The content well — EMPTY until the content step.
  const inset = document.createElement('div');
  applySprite(inset, assets, 'ui.panel.inset');
  place(inset, paytable.inset);
  inset.dataset.part = 'paytable-inset';
  panel.append(inset);

  // The pager: one page, so both arrows are disabled.
  const left = createButton(panel, assets, 'ui.button.arrow.left', paytable.arrowLeft, { name: 'Previous page' });
  const right = createButton(panel, assets, 'ui.button.arrow.right', paytable.arrowRight, { name: 'Next page' });
  const pages = 1;
  left.disabled = pages <= 1;
  right.disabled = pages <= 1;
  const pageLine = createLine(panel, paytable.caption, paytable.type.caption, 'center', caption(1, pages), TEXT.message);

  installPanelOutlines(root, paytableRegions(), [assets], 'paytable');

  return {
    open(): void {
      select('pays'); // PAYS is selected on every open
      root.style.display = 'block';
    },
    close(): void {
      root.style.display = 'none';
    },
    get shown(): boolean {
      return root.style.display !== 'none';
    },
    read() {
      return {
        shown: root.style.display !== 'none',
        title: title.text,
        selected,
        tabs: tabs.map((t) => ({ name: t.name, label: t.label.text, art: t.el.dataset.assetId ?? '' })),
        caption: pageLine.text,
        arrows: [left.el.dataset.assetId ?? '', right.el.dataset.assetId ?? ''],
        insetChildren: inset.childElementCount,
      };
    },
    destroy(): void {
      root.remove();
    },
  };
}
