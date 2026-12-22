// client/src/ui/PaytablePopup.ts — the PAYTABLE, opened by the game bar's `i`.
// Step 58 (the frame), step 66 (the content).
//
// Today: `ui.panel` on the shared dark cover, the title, the close X, three tabs
// (PAYS · LINES · RULES) and a reserved fourth, the content well (`ui.panel.inset`)
// and a pager. STEP 66 fills the well from the slot's config: PAYS (each paying
// symbol's thumb and its 5 / 4 / 3 pays in coins at the player's total bet),
// LINES (25 lines a page, each a 5 × 3 diagram of two tiny art pieces) and RULES
// (the wild, in sentences generated from the data; STEP 97: then ONE section the
// game's own client code may supply, ARCHITECTURE §6.7). The pager moves within the
// current tab; a tab press goes back to page 1; every open starts on PAYS page 1.
// Pressing the cover does nothing; only the X closes it.
//
// AN INFORMATION SCREEN (the owner's ruling R1, 2026-12-03): it reads the config
// the server already sent and scores nothing. WHAT is shown is worked out in
// `paytablePages.ts` (no DOM, so the step's proofs run in Node); this file only
// places it. PLATFORM, NOT GAME: no game is named here.
//
// WHY ITS OWN FILE: it is a large plate with tabs and a pager, not `Modal`'s
// icon-and-buttons; it reuses the cover, the kit's close and arrow buttons
// (`Button.ts`, whose four states the arrows have) and the title styles.
import type { Assets } from '../core/assets';
import type { RulesSection } from '../core/gameClient';
import { linesSlot, paylineCell, paysColumn, paytable, paytableContent, PAYTABLE_TABS } from '../core/layout';
import type { Rect } from '../core/layout';
import type { ReservedRegion } from '../core/layoutAudit';
import { log } from '../core/log';
import { createButton } from './Button';
import { createCover, hideCover, showWhenLoaded } from './cover';
import { installPanelOutlines } from './debugOutline';
import { applyBackground, applySprite } from './domAssets';
import { createLine, LAYER, TEXT } from './Panel';
import { isLit, linePages, pageCounts, payColumns, payPages, paysCaption, wildRules } from './paytablePages';
import type { PaytableSource } from './paytablePages';

type TabName = (typeof PAYTABLE_TABS)[number];

/** The copy. Full words. */
const COPY = { title: 'PAYTABLE', pays: 'PAYS', lines: 'LINES', rules: 'RULES' } as const;

/** The pager's caption for page `n` of `of`. */
function caption(n: number, of: number): string {
  return `PAGE ${String(n)} / ${String(of)}`;
}

/**
 * STEP 66: what an open needs — handed over by the game screen at the moment `i`
 * is pressed (the bet cannot change while the popup covers the bar).
 */
export interface PaytableContent {
  /** The slot's config, as the server sent it (R1). */
  readonly source: PaytableSource;
  /** The GAME's pack: the symbols' thumbs (`symbol.thumb.*`, step 65) live there. */
  readonly art: Assets;
  /** The player's current total bet, whole coins (R2). */
  readonly totalBet: number;
  /** STEP 97: the section this game's own client code supplies for RULES; null = none. */
  readonly supplied: RulesSection | null;
}

/** The symbol's thumb's manifest id — the reels' convention (`ReelView.manifestIdFor`). */
function thumbId(symbol: string): string {
  return `symbol.thumb.${symbol.toLowerCase()}`;
}

export interface PaytablePopup {
  open(content: PaytableContent): void;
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
    /** STEP 66: the page's live text in document order, and its art ids. */
    readonly texts: readonly string[];
    readonly art: readonly string[];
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
    { label: 'paytable inset', rect: at(paytable.inset), artId: 'ui.panel.inset' },
    { label: 'paytable content', rect: at({ ...paytableContent.content, x: paytable.inset.x + paytableContent.content.x, y: paytable.inset.y + paytableContent.content.y }), artId: null },
    { label: 'paytable arrow left', rect: at(paytable.arrowLeft), artId: 'ui.button.arrow.left' },
    { label: 'paytable caption', rect: at(paytable.caption), artId: null },
    { label: 'paytable arrow right', rect: at(paytable.arrowRight), artId: 'ui.button.arrow.right' },
  ];
}

function place(el: HTMLElement, r: Rect): void {
  Object.assign(el.style, { position: 'absolute', left: `${String(r.x)}px`, top: `${String(r.y)}px` } satisfies Partial<CSSStyleDeclaration>);
}

/** A positioned, empty box of `r`'s size — a group's container. */
function box(parent: HTMLElement, r: Rect, part: string): HTMLDivElement {
  const el = document.createElement('div');
  place(el, r);
  Object.assign(el.style, { width: `${String(r.width)}px`, height: `${String(r.height)}px` } satisfies Partial<CSSStyleDeclaration>);
  el.dataset.part = part;
  parent.append(el);
  return el;
}

/** A sprite at `r`'s corner, at the ART's own size (nothing stretches). */
function sprite(parent: HTMLElement, assets: Assets, id: string, r: Rect): HTMLDivElement {
  const el = document.createElement('div');
  applySprite(el, assets, id);
  place(el, r);
  parent.append(el);
  return el;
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

  // THE STATE: which tab, which page of it, and what an open handed over.
  let selected: TabName = 'pays';
  let pageIndex = 0;
  let content: PaytableContent | null = null;
  // STEP 66 (moved from step 64): a config with NO `wilds` (an older slot service)
  // is logged ONCE for the page, however many times RULES is shown.
  let warnedNoWilds = false;

  // THE TABS: the pressed one shows `.selected`, the others normal — and, under a
  // mouse, `.hover` (never on touch), the kit's chooser rule. Labels are live.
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

  // The reserved fourth tab: held, empty, unpainted.
  const reserved = document.createElement('div');
  place(reserved, paytable.reservedTab);
  Object.assign(reserved.style, { width: `${String(paytable.reservedTab.width)}px`, height: `${String(paytable.reservedTab.height)}px`, pointerEvents: 'none' } satisfies Partial<CSSStyleDeclaration>);
  reserved.dataset.region = 'paytable reserved tab';
  panel.append(reserved);

  // The content well, and inside it (20 px in) the box every page is drawn in.
  const inset = document.createElement('div');
  applySprite(inset, assets, 'ui.panel.inset');
  place(inset, paytable.inset);
  inset.dataset.part = 'paytable-inset';
  panel.append(inset);
  const well = box(inset, paytableContent.content, 'paytable-content');

  // The pager.
  const left = createButton(panel, assets, 'ui.button.arrow.left', paytable.arrowLeft, { name: 'Previous page' });
  const right = createButton(panel, assets, 'ui.button.arrow.right', paytable.arrowRight, { name: 'Next page' });
  const pageLine = createLine(panel, paytable.caption, paytable.type.caption, 'center', caption(1, 1), TEXT.message);

  const t = paytableContent.type;

  /** PAYS: the caption, then one column per symbol on this page (R2, R4). */
  const drawPays = (c: PaytableContent): void => {
    createLine(well, paytableContent.pays.caption, t.caption, 'center', paysCaption(c.totalBet), TEXT.message);
    const page = payPages(c.source)[pageIndex] ?? [];
    payColumns(c.source, page, c.totalBet).forEach((col, i) => {
      const column = box(well, paysColumn(i, page.length), `paytable-pays-${col.symbol}`);
      sprite(column, c.art, thumbId(col.symbol), paytableContent.pays.thumb);
      // The layout holds three rows ("5", "4", "3"); a row's highest counts first.
      col.rows.slice(0, paytableContent.pays.rows.length).forEach((row, r) => {
        const rect = paytableContent.pays.rows[r];
        if (rect === undefined) return;
        const line = box(column, rect, 'paytable-pays-row');
        createLine(line, paytableContent.pays.count, t.count, 'left', String(row.count), TEXT.label);
        createLine(line, paytableContent.pays.coins, t.coins, 'left', row.coins, TEXT.value);
      });
    });
  };

  /** LINES: 25 a page; each its number over a 5 × 3 diagram of the two cell pieces (R4, R5). */
  const drawLines = (c: PaytableContent): void => {
    const page = linePages(c.source.paylines)[pageIndex] ?? [];
    page.forEach((line, i) => {
      const slot = box(well, linesSlot(i), `paytable-line-${String(line.number)}`);
      createLine(slot, paytableContent.lines.number, t.lineNumber, 'center', String(line.number), TEXT.label);
      const diagram = box(slot, paytableContent.lines.diagram, 'paytable-line-diagram');
      for (let reel = 0; reel < line.rows.length; reel += 1) {
        for (let row = 0; row < 3; row += 1) {
          sprite(diagram, assets, isLit(line, reel, row) ? 'ui.payline.cell.on' : 'ui.payline.cell', paylineCell(reel, row));
        }
      }
    });
  };

  /** STEP 97: RULES' second section, whatever the game supplied; this file knows only its shape. */
  const drawSupplied = (c: PaytableContent): void => {
    if (c.supplied === null) return;
    const at = paytableContent.rules.supplied;
    sprite(well, c.art, c.supplied.picture, at.thumb);
    createLine(well, at.name, t.name, 'left', c.supplied.title, TEXT.title);
    c.supplied.sentences.forEach((s, i) => {
      const rect = at.sentences[i];
      if (rect !== undefined) createLine(well, rect, t.suppliedSentence, 'left', s, TEXT.message);
    });
  };

  /** RULES' first section: the wild's thumb, its name, and sentences generated from the data (R3). */
  const drawWild = (c: PaytableContent): void => {
    const rules = wildRules(c.source);
    if (rules.kind === 'absent') {
      // An older slot service sends no `wilds` (D64-1): no wild section, and say so once.
      if (!warnedNoWilds) {
        warnedNoWilds = true;
        log.warn("paytable: this slot's config has no `wilds` (an older slot service), so RULES shows no wild section.");
      }
      return;
    }
    if (rules.kind === 'none') return;
    sprite(well, c.art, thumbId(rules.id), paytableContent.rules.thumb);
    createLine(well, paytableContent.rules.name, t.name, 'left', rules.id, TEXT.title);
    rules.sentences.forEach((s, i) => {
      const rect = paytableContent.rules.sentences[i];
      if (rect !== undefined) createLine(well, rect, t.sentence, 'left', s, TEXT.message);
    });
  };

  /** Draw the selected tab's current page, and set the pager to match. */
  const render = (): void => {
    well.replaceChildren();
    const c = content;
    const pages = c === null ? 1 : pageCounts(c.source)[selected];
    pageIndex = Math.min(Math.max(pageIndex, 0), pages - 1);
    if (c !== null) {
      if (selected === 'pays') drawPays(c);
      else if (selected === 'lines') drawLines(c);
      else {
        drawWild(c);
        drawSupplied(c);
      }
    }
    left.disabled = pageIndex <= 0;
    right.disabled = pageIndex >= pages - 1;
    pageLine.write(caption(pageIndex + 1, pages));
  };

  /** A tab press: that tab, page 1 (R4). */
  const select = (name: TabName): void => {
    selected = name;
    pageIndex = 0;
    for (const tab of tabs) tab.paint();
    render();
  };
  const turn = (delta: -1 | 1): void => {
    pageIndex += delta;
    render();
  };
  left.onPress(() => {
    turn(-1);
  });
  right.onPress(() => {
    turn(1);
  });
  select('pays');

  installPanelOutlines(root, paytableRegions(), [assets], 'paytable');

  return {
    open(next: PaytableContent): void {
      content = next;
      select('pays'); // PAYS page 1 on every open (R4)
      // STEP 68 (L1): shown when its pictures are decoded (`cover.ts`). The
      // slot's cover (step 69) loads the thumbs and kit 3, so `i` does not wait.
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
        selected,
        tabs: tabs.map((tab) => ({ name: tab.name, label: tab.label.text, art: tab.el.dataset.assetId ?? '' })),
        caption: pageLine.text,
        arrows: [left.el.dataset.assetId ?? '', right.el.dataset.assetId ?? ''],
        insetChildren: inset.childElementCount,
        texts: Array.from(well.querySelectorAll('span'), (s) => s.textContent ?? ''),
        art: Array.from(well.querySelectorAll<HTMLElement>('[data-asset-id]'), (e) => e.dataset.assetId ?? ''),
      };
    },
    destroy(): void {
      root.remove();
    },
  };
}
