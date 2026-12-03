# Step 66 — The PAYTABLE's content

**§14 row 66**, unit 3 of the run 64–66, built to the owner's rulings R1–R5 (2026-12-03), with one
requirement moved here from step 64 (a config without `wilds`).

**Branch:** `dev`, committed as "Step 66: the paytable's content". **Not pushed; `main` untouched.**
No server, contract, maths or money behaviour changed.

**Measured on:** the owner's Windows PC, Node 22.17.1; the in-app browser at a 1180 × 800 viewport
(the pane shows it scaled into 800 × 542, so the saved screenshots are that size, as step 58 found);
my own servers on platform :5051, slot service :5052, Vite :5574, in-memory storage. The owner's
servers on :4000 and :5173 were left alone.

---

## 1 · R1, RECORDED AGAIN WHERE IT IS USED

**The PAYTABLE is an INFORMATION screen, not the win presentation §12.3 keeps away from the maths.**
It reads `SlotConfig.paytable`, `.paylines`, `.reelset`, `.symbols` and `.wilds`, which the client
already receives on entering the game, and it scores nothing. The only arithmetic is R2's
`paytable[symbol][count] × totalBet`: an integer product of two server numbers, shown with full
comma separators and never used for a balance or a win. (First recorded at the run's start,
2026-12-03; restated here because this is the step that reads the fields.)

## 2 · WHAT IS ON SCREEN

Inside `ui.panel.inset` (720 × 372) with 20 px padding: 680 × 332. Every rectangle is in
`core/layout.ts` (`paytableContent`, `paysColumn`, `linesSlot`, `paylineCell`) with its arithmetic,
and every group joins the `rectsClose` audit at load.

| tab | pages for Synth Run | what a page holds |
|---|---|---|
| **PAYS** | **2**: PIC1, PIC2, PIC3, PIC4 · A, K, Q, 10, 9 | the caption "WINS AT YOUR TOTAL BET OF 1,000" (live, the real bet); one 128-wide column per symbol, spread evenly (5 columns: x 4 + 136 i; 4 columns: x 21 + 170 i); each the symbol's thumb (120 × 120, step 65) and rows "5", "4", "3" (cyan) with the coins LEFT-aligned close beside them (white; right-aligned until the owner's correction, §6) |
| **LINES** | **2**: 1–25 · 26–50 | 5 × 5 slots of 136 × 66; each the line's number over a 98 × 40 diagram of 15 cells, `ui.payline.cell.on` where `paylines[n − 1][reel]` is the row, `ui.payline.cell` elsewhere |
| **RULES** | **1** | the wild's thumb, its id as a title, then sentences GENERATED from the config: "WILD replaces every paying symbol." · "WILD pays nothing on its own." (only if it has no paytable row) · "WILD appears only on reels 2, 3, 4 and 5." (from `reelset.base`; "on every reel" when all) |

**The pager** moves within the current tab ("PAGE n / N"); an arrow is `.disabled` at its end; a tab
press goes back to page 1; every open starts on PAYS page 1. Text is live and only shrinks
(`createLine`): at the top bet the widest value, 100,000,000, measures 106.7 px at 18 px against its
88 px box and shrinks to fit (not seen on screen: a level-1 player cannot reach that bet).

**R4's grouping**, in `paytablePages.ts`: the paying symbols (a `paytable` row) sorted by the pay at
their highest count, ties in `symbols` order; neighbours with identical rows are a group; pages hold
at most 5 and a group moves whole to the next page unless it alone is larger than 5, in which case
it is cut into pages of 5 and its remainder starts the next page.

**A config WITHOUT `wilds`** (an older slot service, D64-1): RULES shows no wild section and
`log.warn`s ONCE for the page: "paytable: this slot's config has no `wilds` (an older slot
service), so RULES shows no wild section." `wilds` that is not a list is treated the same; an EMPTY
list means "this game has no wild" and says nothing.

**Where the data comes from:** `i` → `GameScreen` hands the popup `{ source: config, art: pack,
totalBet: ladder[betLevel] }` (the config this entry fetched, the game's pack, the bet on the stepper
now). The cover hides the stepper while the popup is open, so the bet cannot change under it.
`loadGamePack` now also asks for `symbols-thumb`: one small JSON per entry; the PNG is fetched by the
browser only when the paytable first paints a thumb, and Pixi never loads it.

## 3 · THE PROOFS

```
TESTS (client/test/paytable.test.ts, Node's runner, 6 new; the client now runs 13)
  1 PAYS: at all six bets, every symbol × 5, 4, 3 = paytable.json × bet, formatted by the test's OWN
    Intl (not formatCoins); every paying symbol once; rows 5, 4, 3; the caption; two values by hand
    (PIC1 × 5 at 1,000 = 50,000; 9 × 3 at 2,000,000 = 4,000,000)
  2 grouping: [[PIC1, PIC2, PIC3, PIC4], [A, K, Q, 10, 9]]; pages PAYS 2, LINES 2, RULES 1
  3 the rule on made-up paytables: 3 + 3 → two pages; a group of 7 → 5, then 2 beside the next; ties
  4 LINES: 25 + 25; line 1 = the middle row, 5 cells lit; lines 4, 14, 18, 37, 50 = Appendix A,
    READ FROM ARCHITECTURE.md (all 50 parsed), not from paylines.json
  5 RULES: the three sentences; "on every reel" and no "pays nothing" when the data says so; "reel 3"
  6 no `wilds` → 'absent'; `wilds: 'WILD'` → 'absent'; `[]` → 'none'; page counts unchanged
ABLE TO FAIL
  (a) the config the popup reads with PIC2 × 4 = 13 (paytable.json says 12):
      not ok 1 … expected '12,000' actual '13,000'
  (b) the popup's arithmetic mutated (the 3 row reads the 4 multiplier): not ok 1
  (c) pages of 4 instead of 5: not ok 2, 3, 6     (d) diagrams drawn upside down: not ok 4
  every mutation undone; 6 / 6 pass
LAYOUT AUDIT (a mutated copy of layout.ts loaded in Node; as written: LOADED)
  RULES name at x 150 → REFUSED "'paytable RULES' group's 'thumb' and 'name' overlap"
  LINES slots 67 tall → REFUSED "'paytable LINES' group's 'slot 1' and 'slot 6' overlap"
  PAYS columns 140 wide → REFUSED "'paytable PAYS (5 columns)' group's 'column 1' … leaves the body"
  a cell 21 wide → REFUSED "'paytable LINES diagram' group's 'cell 5,1' … leaves the body"
BROWSER (real clicks; the popup's DEV read-back `window.net.paytable()`)
  bet 20,000, i → PAYS · PAGE 1 / 2 · left arrow .disabled · PIC1..PIC4 thumbs · 1,000,000 / 400,000 /
    160,000 and 600,000 / 240,000 / 100,000 ×3 · right arrow → PAGE 2 / 2, A K Q 10 9 at 300,000 /
    100,000 / 40,000, right arrow .disabled
  X, bet − twice (1,000), i → PAYS PAGE 1 / 2 again (it was closed on page 2): 50,000 / 20,000 / 8,000
    and 30,000 / 12,000 / 5,000; page 2: 15,000 / 5,000 / 2,000
  LINES (from PAYS page 2) → PAGE 1 / 2, numbers 1–25, 375 cells, 125 lit; → PAGE 2 / 2, 26–50;
    read back from the DOM: line 26 [0,2,1,0,2], 37 [1,2,2,1,0], 50 [2,0,1,0,2] — Appendix A's
  RULES → PAGE 1 / 1, both arrows .disabled, symbol.thumb.wild and the four lines above
  SPIN, then i during the spin → the paytable stays closed (i grey, step 58)
  no console error
NO WILDS (step 64's case B, moved here): a git worktree of main (cf32591), its slot service built
  and run on :5062 (`curl` → no `wilds` field); the NEW platform and client against it; RULES →
  no wild section, PAGE 1 / 1, no error; RULES shown three times (tab, tab again, close and reopen)
  → the warning printed ONCE. The worktree was removed afterwards.
```

Screenshots, `docs/art/paytable/`: `pays-1-bet-20000.jpg`, `pays-2-bet-20000.jpg`,
`pays-1-bet-1000.jpg`, `pays-2-bet-1000.jpg`, `lines-1.jpg`, `lines-2.jpg`, `rules.jpg`,
`rules-no-wilds.jpg`. Against the design (`docs/art/kit3/mocks/mock-5-paytable.png`): the same
frame and column shape (thumb, then 5 / 4 / 3); the mock's "× —" placeholders are now the coins,
its first column (the wild) is now on RULES (R4: PAYS shows paying symbols only), and its "PAGE 1 / 3"
is now this game's real count.

## 4 · DECIDED WITHOUT THE OWNER

| # | decision | why | to reverse |
|---|---|---|---|
| D66-1 | **What the page shows is worked out in `ui/paytablePages.ts`, a file with no DOM** | the proofs run in Node; `PaytablePopup.ts` only places what it returns | — |
| D66-2 | The sort key is the pay at a row's HIGHEST count (5 here), and a "group" is a run of NEIGHBOURS with identical rows | R4 names the 5-of-a-kind pay; identical rows share it, so they are neighbours unless a different row ties with them, and then `symbols` order (R4's tie rule) wins over keeping them together | group by row across the list |
| D66-3 | A group larger than a page is cut into full pages; its remainder starts the next page and may share it | R4 allows the split and says nothing of the remainder | start a fresh page after it |
| D66-4 | Columns are 128 wide at every count, centred in equal slots of floor(680 / n) | 5 × 128 + gaps fits; one column shape for one audit | a width per count |
| D66-5 | The rows show a symbol's counts highest first, at most three (the layout's rows) | the brief's "5", "4", "3"; every row in this paytable has exactly those | more rows in the layout |
| D66-6 | RULES shows the FIRST wild only (`others` counts the rest, unused) | the layout holds one wild section and the validator allows one (S4) | a section per wild |
| D66-7 | `wilds` that is not a list is treated as absent; an EMPTY list shows nothing and logs nothing | absent = "too old to say"; `[]` = "no wild" (D64-2's distinction); a wrong type is not trusted | — |
| D66-8 | The "logs once" is `log.warn` (every build), once per page load | the one channel that prints in production; once, however often RULES is shown | — |
| D66-9 | "Appears on no reel" and "only on reel N" are the wordings for those cases | R3 gives the two-reel-and-more and all-reels wordings only | — |
| D66-10 | The wild's title is its id as sent (`WILD`), in the display face | "its name": the server sends ids, and there is no name field | a name in the config |
| D66-11 | The thumbs come from the GAME's pack handed over at open; the cells from the shell's | the thumbs are game art (step 65), the cells platform art | — |
| D66-12 | `createLine` gains `'right'` alignment — **REVERSED by the owner's correction (§6)**: the coins are left-aligned and `createLine` is as it was | the coins end under the thumb's right edge | — |
| D66-13 | Type sizes: caption 18, counts 18, coins 18, line numbers 15, the wild's title 26, sentences 18 | CHOSEN, not measured: the pager caption's 18 for every line of text, 15 for the line numbers (a 20 px row), 26 for the title; the mock's "5 × —" rows look about 15 px but hold no coins. They only shrink | `paytableContent.type` |

## 5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (contracts 7, math-engine 58, platform 10, **client 13**, slot service 8) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** (no maths changed) |
| no `w/mixed` · no secret | yes |

**The client's count is 13, not the brief's 7**: the six new tests are this step's proofs.

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/ui/paytablePages.ts` | **What the paytable shows, from the config**: the PAYS order, grouping and coins, the LINES pages and lit cells, the RULES sentences (or why there are none), the page counts. No DOM, so it is tested in Node. Later: unchanged for a second game; only its config differs. |
| `client/test/paytable.test.ts` | **The step's proofs** (§3), each comparing against a source the popup does not use (`paytable.json` and the test's own formatter; Appendix A in `ARCHITECTURE.md`). |
| `docs/art/paytable/*.jpg` | the eight screenshots in §3 |
| `docs/steps/66-paytable-content.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/ui/PaytablePopup.ts` | `open(content)`; the well's content per tab; the pager per tab; tab press → page 1; the once-only warning; `read()` reports the page's text and art | the well stayed empty, "PAGE 1 / 1" forever |
| `client/src/core/layout.ts` | `paytableContent`, `paysColumn`, `linesSlot`, `paylineCell`; eleven new audit groups | positions outside the layout; an unaudited page |
| `client/src/game/GameScreen.ts` | `onInfo` hands the config, the pack and the bet | the popup would have nothing to show |
| `client/src/main.ts` | passes them to `open` | — |
| `client/src/core/assets.ts` | `loadGamePack` also loads `symbols-thumb` | `frameFor('symbol.thumb.pic1')` would throw ("in an atlas this pack did not load") |
| `client/src/ui/Panel.ts` | `createLine` could align right — **taken back out by §6**, so its net change since step 65 is none | — |
| `tools/assetgen/manifest.py`, `client/public/assets/manifest.json` | `ui.panel.inset`'s note: "the pages are drawn 20 px inside it (step 66)" (was "empty until its content step"); `manifest.py` run ALONE in the container, one line of the manifest differs, no size changed (step 58's precedent) | a note that is now false |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 66 · step 66's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root: `pnpm -r build`, then `pnpm slot`, `pnpm platform`, `pnpm dev`.

| try this | what should happen |
|---|---|
| enter Synth Run, press `i` | PAYS, "WINS AT YOUR TOTAL BET OF 20,000", PIC1–PIC4, PAGE 1 / 2, left arrow grey |
| close it, press `−` twice, press `i` | the caption says 1,000 and every value is 20 times smaller (PIC1 × 5 = 50,000) |
| the right arrow; then LINES; page through; then RULES | A K Q 10 9; lines 1–25 then 26–50; the wild and three sentences, PAGE 1 / 1 |
| compare three lines with the reels after a win | a winning line's lit cells (the round's line number) match the win frames on the reels |
| press SPIN and then `i` while the reels run | `i` is grey and nothing opens |
| **break it:** in `games\synth-run\math\paytable.json` change `"PIC2": { "3": 5, "4": 12` to `"4": 13`; restart `pnpm slot`; reload and press `i` | PIC2's 4 row follows (13,000 at a bet of 1,000) while PIC3 and PIC4 still show 12,000 (`pnpm math:validate` still passes). Undo it and restart |
| **break it:** in `client\src\core\layout.ts` change the RULES `name: { x: 184` to `x: 150` | the page refuses to load: "'paytable RULES' group's 'thumb' and 'name' overlap". Undo it |
| **break it:** `pnpm --filter @rfs/client test` after changing `PAYS_PER_PAGE = 5` to `4` in `client\src\ui\paytablePages.ts` | three tests fail (the grouping). Undo it |

## 6 · THE OWNER's CORRECTION (2026-12-04, after the commit)

The owner looked at both PAYS pages and asked for two changes. Committed separately as "Step 66:
the owner's correction" — the same step, not a new one.

**1 · The coins sit beside their count, left-aligned.** They were right-aligned in 36 … 124, so a
short value ("160,000") stood far from its "3" and the values did not line up on the left. Now
(`core/layout.ts`, ROW-relative): the count 16 wide at x 4, the coins LEFT-aligned from x 26 to 124.
Measured in the browser: every value in a column starts at the same x, and the gap from the digit's
ink to its value is 9.8 … 11.1 px. The type still starts at 18 px and nothing shrank. `createLine`'s
right alignment (D66-12) had no other user and was taken back out.

**2 · The close X: the same gap above and to the right.** Measured from the art: `ui.panel`'s visible
edge is 10 px in on every side (790 on the right); `ui.button.close`'s disc is 10 … 38 × 10 … 37.5
inside its 48 × 48. At (744, 12) the gaps were 8 to the right and 12 above. **Now (744, 8): 8 and 8**,
measured in the browser. This was step 58's position; only the paytable's X moved (the profile's and
SETTINGS' are other rectangles).

The seven screenshots in `docs/art/paytable/` were taken again after the correction. **`rules-no-wilds.jpg`
was not** (it needs `main`'s slot service again): it shows the X at its old place, and nothing else
on it changed. Build, lint, test (7, 58, 10, 13, 8), math:validate pass; golden same; no w/mixed; no
secret.

**Try it:** open the paytable: each column's values start at one x, just after "5", "4", "3"; the X
sits as far below the plate's top edge as it sits in from the right one. **Break it:** in
`clientsrccorelayout.ts` set the paytable's `close: { x: 744, y: 8` to `y: -2` → the page refuses
to load ("'paytable' group's 'close' … leaves the body"). Undo it.
