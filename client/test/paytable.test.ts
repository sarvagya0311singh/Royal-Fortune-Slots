// client/test/paytable.test.ts — what the PAYTABLE shows (step 66), checked
// against sources the popup does not use.
//
// Today: the PAYS values (every paying symbol × 3, 4, 5 at every bet on the
// ladder) recomputed HERE from games/synth-run/math/paytable.json × the bet and
// formatted by this file's own `Intl` (not `formatCoins`); R4's grouping and the
// page counts; the lines against ARCHITECTURE.md's Appendix A (read from the
// document, not from paylines.json); the RULES sentences, and a config without
// `wilds`. Later: a second game's paytable gets its own cases here.
//
// WHY THE POPUP's FILE CAN BE TESTED IN NODE: `ui/paytablePages.ts` imports a
// type and `core/money.ts`, which imports nothing — no DOM, Pixi or
// `import.meta.env`. The config below is built from the math folder the way the
// slot service projects it (`games/synth-run/service/src/math.ts`).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { isLit, linePages, pageCounts, payColumns, payPages, paysCaption, wildRules } from '../src/ui/paytablePages.ts';
import type { PaytableSource } from '../src/ui/paytablePages.ts';

const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
const MATH = '../../games/synth-run/math/';

type Row = Record<string, number>;
const paytableFile = read<{ paytable: Record<string, Row> }>(`${MATH}paytable.json`);
const symbolsFile = read<{ symbols: { id: string; substitutes: boolean }[] }>(`${MATH}symbols.json`);
const paylinesFile = read<{ paylines: number[][] }>(`${MATH}paylines.json`);
const stripsFile = read<{ base: string[][] }>(`${MATH}reelStrips.json`);
const betsFile = read<{ betLevels: number[] }>(`${MATH}betLevels.json`);

/** Synth Run's config as the slot service projects it (step 64: `wilds` included). */
const SYNTH: PaytableSource = {
  symbols: symbolsFile.symbols.map((s) => s.id),
  paytable: paytableFile.paytable,
  paylines: paylinesFile.paylines,
  reelset: { base: stripsFile.base },
  wilds: symbolsFile.symbols.filter((s) => s.substitutes).map((s) => s.id),
};

/** This file's OWN formatter — not the popup's `formatCoins`. */
const commas = new Intl.NumberFormat('en-US');

test('PAYS: every value shown is paytable.json × the total bet, at every bet on the ladder (R2)', () => {
  const paying = Object.keys(paytableFile.paytable);
  for (const bet of betsFile.betLevels) {
    const shown = payPages(SYNTH).flatMap((page) => payColumns(SYNTH, page, bet));
    assert.deepEqual(shown.map((c) => c.symbol).sort(), [...paying].sort(), 'every paying symbol once, no other');
    for (const column of shown) {
      assert.deepEqual(column.rows.map((r) => r.count), [5, 4, 3], `${column.symbol}: rows 5, 4, 3`);
      for (const row of column.rows) {
        const multiplier = paytableFile.paytable[column.symbol]?.[String(row.count)];
        assert.ok(multiplier !== undefined);
        assert.equal(row.coins, commas.format(Math.round(multiplier * bet)), `${column.symbol} × ${String(row.count)} at ${String(bet)}`);
      }
    }
    assert.equal(paysCaption(bet), `WINS AT YOUR TOTAL BET OF ${commas.format(bet)}`);
  }
  // Two numbers worked by hand from §8.5, so the arithmetic is not only checked against itself,
  // at the ladder's two ends (step 82's 100,000 and 10,000,000; they were 1,000 and 2,000,000):
  // PIC1 × 5 = 8 × 100,000; 9 × 3 = 0.1 × 10,000,000 (step 86's retuned pays, SR-3: every three
  // of a kind 0.1 ×). Step 83's were 50 × 100,000 = 5,000,000 and 1 × 10,000,000 = 10,000,000.
  assert.equal(payColumns(SYNTH, ['PIC1'], 100000)[0]?.rows[0]?.coins, '800,000');
  assert.equal(payColumns(SYNTH, ['9'], 10000000)[0]?.rows[2]?.coins, '1,000,000');
});

test('STEP 85: a DECIMAL pay shows the coins the engine pays, rounded to the nearest coin (Q36 b, Q39 b)', () => {
  // A made-up row, worked by hand: 0.1 × 100,000 = 10,000; 2.3 × 100,000 = 230,000 (JavaScript's
  // own product is 229,999.99999999997, which `formatCoins` would refuse); 5 × 100,000 = 500,000.
  const src: PaytableSource = { symbols: ['a'], paytable: { a: { '3': 0.1, '4': 2.3, '5': 5 } }, paylines: [], reelset: {}, wilds: [] };
  assert.deepEqual(payColumns(src, ['a'], 100000)[0]?.rows.map((r) => r.coins), ['500,000', '230,000', '10,000']);
});

test("R4's grouping: PIC1, PIC2, PIC3, PIC4 then A, K, Q, 10, 9; pages PAYS 2, LINES 2, RULES 1", () => {
  assert.deepEqual(payPages(SYNTH), [
    ['PIC1', 'PIC2', 'PIC3', 'PIC4'],
    ['A', 'K', 'Q', '10', '9'],
  ]);
  assert.deepEqual(pageCounts(SYNTH), { pays: 2, lines: 2, rules: 1 });
});

test("R4's grouping rule on made-up paytables: a group is never split unless it alone is larger than a page", () => {
  const row = (five: number): Row => ({ '3': 1, '4': 2, '5': five });
  const make = (rows: [string, number][]): PaytableSource => ({
    symbols: rows.map(([id]) => id),
    paytable: Object.fromEntries(rows.map(([id, five]) => [id, row(five)])),
    paylines: [],
    reelset: {},
    wilds: [],
  });
  // 3 + 3 identical: the second group does not fit beside the first, so it starts page 2.
  assert.deepEqual(payPages(make([['a', 9], ['b', 9], ['c', 9], ['d', 5], ['e', 5], ['f', 5]])), [['a', 'b', 'c'], ['d', 'e', 'f']]);
  // a group of 7: cut into 5 and 2; the 2 then share a page with the next group.
  assert.deepEqual(
    payPages(make([['x', 1], ['a', 9], ['b', 9], ['c', 9], ['d', 9], ['e', 9], ['f', 9], ['g', 9]])),
    [['a', 'b', 'c', 'd', 'e'], ['f', 'g', 'x']],
  );
  // highest 5-of-a-kind first; ties stay in `symbols` order; non-paying symbols left out.
  const tie = make([['low', 2], ['hiB', 7], ['hiA', 7]]);
  assert.deepEqual(payPages({ ...tie, symbols: ['low', 'hiB', 'WILD', 'hiA'] }), [['hiB', 'hiA', 'low']]);
});

/** Appendix A, read from ARCHITECTURE.md itself (the owner's lines as documented). */
function appendixA(): Map<number, number[]> {
  const doc = readFileSync(new URL('../../ARCHITECTURE.md', import.meta.url), 'utf8');
  const start = doc.indexOf('## Appendix A');
  const block = doc.slice(start, doc.indexOf('## Appendix B', start));
  const lines = new Map<number, number[]>();
  for (const m of block.matchAll(/(\d+)\s+\[([0-2]),([0-2]),([0-2]),([0-2]),([0-2])\]/g)) {
    lines.set(Number(m[1]), m.slice(2, 7).map(Number));
  }
  return lines;
}

test('LINES: two pages of 25; line 1 is the middle row; lines 4, 14, 18, 37 and 50 match Appendix A', () => {
  const pages = linePages(SYNTH.paylines);
  assert.deepEqual(pages.map((p) => p.length), [25, 25]);
  const all = pages.flat();
  const line = (n: number) => {
    const found = all.find((l) => l.number === n);
    assert.ok(found, `line ${String(n)} is shown`);
    return found;
  };
  /** The lit row on each reel of line n's diagram (−1 if none). */
  const lit = (n: number): number[] => [0, 1, 2, 3, 4].map((reel) => [0, 1, 2].find((row) => isLit(line(n), reel, row)) ?? -1);
  const litCount = (n: number): number => [0, 1, 2, 3, 4].reduce((sum, reel) => sum + [0, 1, 2].filter((row) => isLit(line(n), reel, row)).length, 0);

  // Line 1: the MIDDLE row (row 1) on every reel — §8.4, and exactly five cells lit.
  assert.deepEqual(lit(1), [1, 1, 1, 1, 1]);
  assert.equal(litCount(1), 5);
  assert.equal(pages[0]?.[0]?.number, 1);
  assert.equal(pages[1]?.[0]?.number, 26);

  const doc = appendixA();
  assert.equal(doc.size, 50, 'Appendix A read whole');
  for (const n of [4, 14, 18, 37, 50]) {
    assert.deepEqual(lit(n), doc.get(n), `line ${String(n)} against Appendix A`);
    assert.equal(litCount(n), 5, `line ${String(n)}: one lit cell per reel`);
  }
});

test('RULES: the sentences are generated from the config (R3)', () => {
  assert.deepEqual(wildRules(SYNTH), {
    kind: 'wild',
    id: 'WILD',
    sentences: ['WILD replaces every paying symbol.', 'WILD pays nothing on its own.', 'WILD appears only on reels 2, 3, 4 and 5.'],
    others: 0,
  });
  // On every reel, and with a paytable row: those two sentences follow the data.
  const everywhere: PaytableSource = { ...SYNTH, reelset: { base: stripsFile.base.map((s) => [...s, 'WILD']) }, paytable: { ...SYNTH.paytable, WILD: { '3': 1, '4': 2, '5': 3 } } };
  assert.deepEqual(wildRules(everywhere), {
    kind: 'wild',
    id: 'WILD',
    sentences: ['WILD replaces every paying symbol.', 'WILD appears on every reel.'],
    others: 0,
  });
  // One reel only.
  const one: PaytableSource = { ...SYNTH, reelset: { base: stripsFile.base.map((s, i) => (i === 2 ? s : s.filter((x) => x !== 'WILD'))) } };
  const oneRules = wildRules(one);
  assert.ok(oneRules.kind === 'wild');
  assert.equal(oneRules.sentences[2], 'WILD appears only on reel 3.');
});

test('RULES: a config WITHOUT `wilds` (an older slot service) is "absent"; an empty list is "none"; nothing throws', () => {
  const { wilds: _dropped, ...old } = SYNTH;
  assert.deepEqual(wildRules(old), { kind: 'absent' });
  assert.deepEqual(wildRules({ ...SYNTH, wilds: undefined }), { kind: 'absent' });
  assert.deepEqual(wildRules({ ...SYNTH, wilds: 'WILD' }), { kind: 'absent' }, 'not a list: treated as absent, never trusted');
  assert.deepEqual(wildRules({ ...SYNTH, wilds: [] }), { kind: 'none' });
  assert.deepEqual(pageCounts(old), { pays: 2, lines: 2, rules: 1 });
});
