// client/src/ui/paytablePages.ts — WHAT the PAYTABLE shows, page by page, worked
// out from the slot's config. Step 66.
//
// Today: the PAYS pages (the paying symbols, ordered and grouped into pages, each
// count's pay in coins at the player's total bet), the LINES pages (25 lines a
// page, which cell of each line's diagram is lit) and the RULES page (the wild's
// sentences, generated from the data). `PaytablePopup.ts` draws what this returns.
// Later: a second game's paytable is the same code with its own config.
//
// AN INFORMATION SCREEN, NOT THE WIN PRESENTATION (the owner's ruling R1,
// 2026-12-03). §12.3 keeps the presentation of a ROUND away from the maths; this
// is not that. It reads `paytable`, `paylines`, `reelset`, `symbols` and `wilds`,
// which the server already sends in the slot's config, and SCORES NOTHING: the
// only arithmetic is R2's `paytable[symbol][count] × totalBet`, a product of two
// server numbers, shown and never used for a balance or a win. STEP 85: the
// multiplier may be a decimal (0.1 = a tenth of the bet, the owner's Q36 b), so
// the product is rounded to the nearest coin exactly as the engine rounds a win
// (Q39 b); without it 2.3 × 100,000 = 229,999.99999999997 and `formatCoins`
// throws. The validator's C2 keeps the rounding from ever changing a value.
//
// PLATFORM, NOT GAME: no game is named here. A symbol pays when it has a paytable
// row; a wild is whatever the server lists in `wilds`.
//
// WHY ITS OWN FILE, AND NO DOM OR VITE IN IT: the step's proofs (the shown values,
// the grouping, the lines) are tests in Node (`client/test/paytable.test.ts`), and
// Node cannot load a file that touches the DOM, Pixi or `import.meta.env`.
import type { SlotDefinition } from '@rfs/contracts';

import { formatCoins } from '../core/money';

/** At most this many symbols on one PAYS page (R4), and lines on one LINES page. */
export const PAYS_PER_PAGE = 5;
export const LINES_PER_PAGE = 25;

/** What this file reads. `wilds` is `unknown`: an older slot service omits it (D64-1). */
export type PaytableSource = Pick<SlotDefinition, 'symbols' | 'paytable' | 'paylines' | 'reelset'> & {
  readonly wilds?: unknown;
};

/** One row of a PAYS column: "5" and its coins. */
export interface PayRow {
  readonly count: number;
  /** `paytable[symbol][count] × totalBet`, with full comma separators. */
  readonly coins: string;
}

/** One PAYS column: a symbol and its rows, highest count first. */
export interface PayColumn {
  readonly symbol: string;
  readonly rows: readonly PayRow[];
}

/** A symbol's counts, highest first ("5", "4", "3"). */
function countsOf(row: Readonly<Record<string, number>>): number[] {
  return Object.keys(row)
    .map(Number)
    .filter((n) => Number.isInteger(n))
    .sort((a, b) => b - a);
}

/** The pay at a row's highest count — "the 5-of-a-kind pay" for a five-reel game. */
function topPay(row: Readonly<Record<string, number>>): number {
  const top = countsOf(row)[0];
  return top === undefined ? 0 : (row[String(top)] ?? 0);
}

/** A row as one comparable string: identical rows have identical keys. */
function rowKey(row: Readonly<Record<string, number>>): string {
  return countsOf(row)
    .map((n) => `${String(n)}:${String(row[String(n)])}`)
    .join(',');
}

/**
 * R4's ORDER: the paying symbols — those with a paytable row — highest
 * 5-of-a-kind pay first, ties in `symbols` order (a stable sort keeps it).
 */
export function payingSymbols(src: PaytableSource): string[] {
  return src.symbols
    .filter((id) => src.paytable[id] !== undefined)
    .map((id, i) => ({ id, i, pay: topPay(src.paytable[id] ?? {}) }))
    .sort((a, b) => b.pay - a.pay || a.i - b.i)
    .map((s) => s.id);
}

/**
 * R4's PAGES: pages of at most `PAYS_PER_PAGE` symbols, never splitting a group
 * of IDENTICAL pay rows unless that group alone is larger than a page. A group is
 * a RUN of neighbours in the order above with the same row (identical rows have
 * the same top pay, so they sit together unless a different row ties with them).
 * A group too big for any page is cut into full pages, and its remainder starts
 * the next page like any group.
 */
export function payPages(src: PaytableSource): string[][] {
  const order = payingSymbols(src);
  const groups: string[][] = [];
  for (const id of order) {
    const last = groups[groups.length - 1];
    const prev = last?.[last.length - 1];
    if (last !== undefined && prev !== undefined && rowKey(src.paytable[prev] ?? {}) === rowKey(src.paytable[id] ?? {})) last.push(id);
    else groups.push([id]);
  }
  const pages: string[][] = [];
  let page: string[] = [];
  for (const group of groups) {
    let rest = group;
    while (rest.length > PAYS_PER_PAGE) {
      if (page.length > 0) pages.push(page);
      pages.push(rest.slice(0, PAYS_PER_PAGE));
      page = [];
      rest = rest.slice(PAYS_PER_PAGE);
    }
    if (page.length + rest.length > PAYS_PER_PAGE) {
      pages.push(page);
      page = [];
    }
    page = [...page, ...rest];
  }
  if (page.length > 0) pages.push(page);
  return pages;
}

/**
 * R2: one page's columns, each count's pay in coins AT THE TOTAL BET —
 * `paytable[symbol][count] × totalBet`, for display only.
 */
export function payColumns(src: PaytableSource, page: readonly string[], totalBet: number): PayColumn[] {
  return page.map((symbol) => {
    const row = src.paytable[symbol] ?? {};
    // Math.round: the engine's rule for a win (step 85, Q39 b), so the screen shows what a line pays.
    return { symbol, rows: countsOf(row).map((count) => ({ count, coins: formatCoins(Math.round((row[String(count)] ?? 0) * totalBet)) })) };
  });
}

/** R2's caption, with the real bet. */
export function paysCaption(totalBet: number): string {
  return `WINS AT YOUR TOTAL BET OF ${formatCoins(totalBet)}`;
}

/** One line on the LINES page: its number (1-based) and the row it runs on, reel by reel. */
export interface LineDiagram {
  readonly number: number;
  readonly rows: readonly number[];
}

/** R4: the lines, `LINES_PER_PAGE` a page. Line n is `paylines[n − 1]` (the contract's note). */
export function linePages(paylines: readonly (readonly number[])[]): LineDiagram[][] {
  const pages: LineDiagram[][] = [];
  paylines.forEach((rows, i) => {
    const p = Math.floor(i / LINES_PER_PAGE);
    (pages[p] ??= []).push({ number: i + 1, rows });
  });
  return pages;
}

/** Whether a line's diagram lights the cell at (reel, row): `paylines[i][reel]` is the row. */
export function isLit(line: LineDiagram, reel: number, row: number): boolean {
  return line.rows[reel] === row;
}

/**
 * What the RULES page says about the wild (R3), or why it says nothing:
 *  - 'absent': the config has NO `wilds` field (an older slot service) — no wild
 *    section, and the popup logs it once;
 *  - 'none': `wilds` is an empty list — the server says this game has no wild;
 *  - 'wild': the FIRST wild the server names, with sentences GENERATED from the
 *    config. The layout holds one wild section; the maths validator allows
 *    exactly one substituting symbol (S4), and `others` counts any beyond it.
 */
export type WildRules =
  | { readonly kind: 'absent' }
  | { readonly kind: 'none' }
  | { readonly kind: 'wild'; readonly id: string; readonly sentences: readonly string[]; readonly others: number };

/** "2", "2 and 3", "2, 3, 4 and 5". */
function inWords(numbers: readonly number[]): string {
  const words = numbers.map(String);
  return words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${String(words[words.length - 1])}`;
}

export function wildRules(src: PaytableSource): WildRules {
  const wilds: unknown = src.wilds;
  if (!Array.isArray(wilds)) return { kind: 'absent' };
  const named = wilds.filter((w): w is string => typeof w === 'string');
  const id = named[0];
  if (id === undefined) return { kind: 'none' };
  const sentences = [`${id} replaces every paying symbol.`];
  if (src.paytable[id] === undefined) sentences.push(`${id} pays nothing on its own.`);
  const base = src.reelset.base;
  if (base !== undefined) {
    const reels = base.flatMap((strip, i) => (strip.includes(id) ? [i + 1] : []));
    if (reels.length === base.length) sentences.push(`${id} appears on every reel.`);
    else if (reels.length === 0) sentences.push(`${id} appears on no reel.`);
    else sentences.push(`${id} appears only on ${reels.length === 1 ? 'reel' : 'reels'} ${inWords(reels)}.`);
  }
  return { kind: 'wild', id, sentences, others: named.length - 1 };
}

/** How many pages each tab has (R4): PAYS by grouping, LINES by 25, RULES one. */
export function pageCounts(src: PaytableSource): { readonly pays: number; readonly lines: number; readonly rules: number } {
  return { pays: Math.max(1, payPages(src).length), lines: Math.max(1, linePages(src.paylines).length), rules: 1 };
}
