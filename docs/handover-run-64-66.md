# Handover — run 64–66, the steps left to do (2026-12-03)

**For the next Claude session, on the owner's Windows PC with Docker Desktop.** The owner gave run
64–66 (the PAYTABLE's content) to one session. That session ran on the Mac, which has **no Docker**,
built **step 64**, and stopped at step 65: `chrome.py` and the control run need the python:3.11
container. Read `CLAUDE.md` first; its six rules still hold.

| step | state | record |
|---|---|---|
| 64 `wilds` in the slot definition | **DONE** — `ef2e1c8` | `docs/steps/64-wilds-in-definition.md` |
| 65 the paytable's art (thumbs, payline cells) | **not started** — needs Docker | below |
| 66 the PAYTABLE's content | **not started** — needs step 65's art | below |
| the close | partial (`docs/run-64-66-close.md`) | to be **updated**, not rewritten |

Step numbers 62 and 63 stay RESERVED for debts 122 and 139 (not done; do not touch them).

---

## THE PROMPT (the owner pastes this on the Windows PC)

```text
Read CLAUDE.md, then docs/handover-run-64-66.md, then docs/run-64-66-close.md, then
docs/steps/64-wilds-in-definition.md.

Run 64–66 (the PAYTABLE's content) was started by another Claude session on a Mac with no Docker.
Step 64 is DONE (ef2e1c8) — do not redo it. STEPS 65 AND 66 ARE YOURS, in order. Their briefs, and
the owner's rulings R1–R5 for this run, are in the handover, unchanged. This machine has Docker
Desktop, so step 65's container runs here. Step numbers 62 and 63 stay reserved: do not touch them.

One requirement moved from step 64 to step 66 (see the handover): the RULES page is the first
reader of SlotConfig.wilds, and on a config WITHOUT wilds (an older slot service) it shows no wild
section and logs once. Prove it.

Same rules: each step its own docs/steps/<NN>-<name>.md, its own decisions.md lines, every check
green (pnpm -r build, pnpm lint, pnpm test (now 7, 58, 10, 7, 8), pnpm math:validate, golden hashes
spin 1f1cf5f8…b984 / maths d15b7f71…476f, no w/mixed, no secret), its own commit on dev, before the
next step begins. If a step fails or meets a question the brief does not answer: stop, commit what
is complete and green, report. Never guess. Commit on dev only; do not push unless I say so; never
touch main. Classify every failure: PRODUCT DEFECT / WINDOWS / AWS / RAILWAY ENVIRONMENT / HARNESS
FAULT. Prove every new check can fail before trusting it. When both are done, UPDATE
docs/run-64-66-close.md as the handover's "THE CLOSE" says, then stop.

Start state to check, and stop if it is false: on dev, clean tree; dev = origin/dev = the commit
that added docs/handover-run-64-66.md; main = origin/main = cf32591, an ancestor of dev.
```

---

## THE OWNER'S RULINGS FOR THIS RUN (2026-12-03), unchanged

**R1 THE DATA COMES FROM THE SERVER.** The paytable popup reads `SlotConfig.paytable`,
`SlotConfig.paylines`, `SlotConfig.reelset` and `SlotConfig.symbols`, which the client already
receives. (Recorded in decisions.md by step 64: the popup is an INFORMATION screen, NOT the win
presentation that §12.3 keeps away from the maths. It scores nothing.)

**R2 PAYS ARE SHOWN IN COINS AT THE CURRENT TOTAL BET:** `paytable[symbol][count] × totalBet`, an
integer product of two server numbers, for display only. Never used for a balance or a win. Full
comma separators. A caption on each PAYS page: "WINS AT YOUR TOTAL BET OF 1,000" (live text, the
real bet).

**R3 THE WILD IS SAID BY THE SERVER.** `SlotDefinition` gains `wilds: readonly string[]` (DONE in
step 64). The rest of the RULES page is DERIVED by the platform from data it already has: a wild has
no paytable row (pays nothing on its own); the reels it appears on come from `reelset.base`. Nothing
about a wild is written by hand. No game is named in platform code.

**R4 PAGES:**
- PAYS: the paying symbols (those with a paytable row), highest 5-of-a-kind pay first (ties in
  `symbols` order). Grouped into PAGES OF AT MOST 5 WITHOUT SPLITTING A GROUP OF IDENTICAL PAY ROWS,
  unless a group alone is larger than 5. For Synth Run that is page 1 PIC1, PIC2, PIC3, PIC4 and
  page 2 A, K, Q, 10, 9 — prove it.
- LINES: all 50, two pages of 25, as five columns × five rows.
- RULES: one page.
- The pager moves within the current tab ("PAGE n / N"; the arrows `.disabled` at the ends);
  switching tabs goes back to page 1; PAYS page 1 is shown on open.

**R5 NO STRETCHING, NO DRAWING CODE:** symbol pictures are derived THUMBS (step 65); line diagrams
are two tiny art pieces positioned by layout (step 65). No `Graphics` call, no CSS-drawn art.

---

## STEP 65 — The paytable's art: symbol thumbs and payline cells (the brief, unchanged)

- SYMBOL THUMBS: `pack.py` derives `symbol.thumb.<id>` for all ten symbols, 120 × 120 @1x (240 @2x),
  from the replaced symbol art, exactly as it derives `symbol.blur.*` (never authored by hand). Same
  licence/source as the symbol. In the game's manifest, in their own atlas (`symbols-thumb`), so the
  reel atlases are not repacked. Note: "the paytable's picture of a symbol".
- PAYLINE CELLS: extend `tools/assetgen/chrome.py` with two pieces in kit 3's style (dark glass,
  magenta→cyan accents), 18 × 12 @1x:
  - `ui.payline.cell`: a dark glass cell with a faint neutral rim;
  - `ui.payline.cell.on`: filled with the accent gradient, a slight glow kept inside the bounds.
  Run `chrome.py` in the python:3.11 container with the pinned versions. Prove the other 68 files
  are STILL pixel-identical to `replace/`. Copy only the 2 new files into `replace/`. Add them to the
  kit3 atlas. Licence/source as kit 3's.
- Control run first (LF clone, container), as always. The packer reports every new id; no size
  warnings.

Write `docs/steps/65-paytable-art.md`. Commit.

**Pointers:** step 54's doc (`docs/steps/54-kit-3-art.md` §§ 30, 80, 144–149) has the container
commands (`python:3.11-slim`, `pillow==12.2.0`, `numpy==2.4.4`), the control run and `verify.py`; run
54–58's close §2 has the pixel reproduction method.

---

## STEP 66 — The PAYTABLE's content (the brief, unchanged, plus one moved requirement)

In the existing popup (step 58), inside `ui.panel.inset` (720 × 372), 20 px padding (680 × 332
usable). Every rectangle goes in `core/layout.ts` with its arithmetic, and joins the `rectsClose`
audit.
- PAYS (R2, R4): the caption line at the top (WINS AT YOUR TOTAL BET OF …). Then one column per
  symbol, spread evenly (4 or 5 columns). Each column: the symbol's thumb (120 × 120), then three
  rows of live text, "5", "4", "3" on the left and the coin value on the right, shrinking to fit,
  never growing.
- LINES (R4): 25 per page, 5 × 5 slots of 136 × 66. Each slot: the line's number (1–50, live text)
  over a 5 × 3 diagram of `ui.payline.cell`, with `ui.payline.cell.on` where `paylines[i][reel]` is
  the row. Cells 18 × 12 with 2 px gaps (98 × 40). Line i is `paylines[i-1]` (the contract's note).
- RULES (R3): the wild's thumb, the title WILD, then three sentences, each GENERATED from data,
  never hard-coded per game:
  - "<WILD> replaces every paying symbol."
  - "<WILD> pays nothing on its own." (only if it has no paytable row)
  - "<WILD> appears only on reels 2, 3, 4 and 5." (from `reelset.base`; "on every reel" if all five)
  Words in full; no game named in platform code.
- The pager and tabs as R4.
- Prove with screenshots against the design: PAYS page 1 and 2 at bet 1,000 and at another bet;
  LINES page 1 and 2; RULES.
- Prove the values: for every symbol and count, the shown coins equal paytable × bet, computed
  independently in the test (not by calling the popup's own function). Prove that test fails if one
  multiplier is changed.
- Line 1 is the middle row (check against ARCHITECTURE Appendix A); spot-check 5 other lines against
  Appendix A.

**MOVED HERE FROM STEP 64 (its compatibility clause; the RULES page did not exist then):** a client
must not break on a config WITHOUT `wilds` (an older slot service; the platform forwards it as it
came, never inventing `[]`). The RULES page then shows **no wild section** and **logs once**. Prove
it: run the new client and platform against a slot service from `main` (`cf32591`, no `wilds`), as
step 64 §2 case B did, and open RULES. Note `wilds` is required in the TypeScript type (D64-1), so
the reader must guard the wire value at run time (`Array.isArray`).

**The client now has tests** (step 59: `client/test/*.test.ts`, Node's own runner, no `import.meta.env`
in what they import). The "values" proof can live there if the paging and pay arithmetic sit in a
file with no Pixi and no Vite-only code. The test must compute `paytable × bet` itself.

Write `docs/steps/66-paytable-content.md`. Commit.

---

## THE CLOSE (update `docs/run-64-66-close.md`)

As earlier closes:
- the steps, commits, checks;
- decisions taken without the owner;
- debts added or closed;
- ONE ordered list of what the owner runs and tries to break, including: open the paytable at two
  different bets and see PAYS change; page through LINES; read RULES; temporarily change one
  multiplier in `paytable.json` and see PAYS follow after a restart (then restore it);
- the RELEASE ORDER with exact commands: Lambda first (step 64 §6 has them), then merge `dev` to
  `main` (platform and client redeploy together; both orders of old/new are safe per step 64's
  compatibility check, §2).

Debts 122 and 139 are still open; say so. Then STOP.
