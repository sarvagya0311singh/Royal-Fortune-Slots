# Step 58 — The PAYTABLE popup's frame (the `i` button)

**§14 row 58** (unit 5 of the run 54–58): *`i` opens the platform's PAYTABLE frame over the game:
the panel, the title, three tabs and a reserved one, an empty content well, a pager.*

**Provenance:** the owner's approved wireframe, 2026-12-03 (its Paytable board), and the brief's
body-relative numbers, which agree with it.

**Branch:** `dev`, committed as "Step 58: the paytable's frame". **Not pushed; `main` untouched.** No
money behaviour changed, and no server change. **The frame is platform UI: no game is named in its
code**, and nothing in it reads a paytable.

---

## 1 · THE FRAME

| piece | body-relative | what |
|---|---|---|
| cover | the stage | the ONE shared dark cover, layer `paytable` 995. **Pressing it does nothing** |
| panel | (190, 100) on the stage, 800 × 600 | `ui.panel` |
| title | 32 … 712 × 10 … 72 | PAYTABLE, live, left-aligned, RFS Display 30 px, shrinking only |
| close | (744, 12) | `ui.button.close`. **The only way out** |
| tabs | PAYS (40, 88) · LINES (216, 88) · RULES (392, 88), 160 × 44 | `ui.tab`; live labels (18 px). The pressed tab is `.selected`, the others normal; **PAYS on every open** |
| reserved tab | (568, 88), 192 × 44 | held, not drawn |
| inset | (40, 148), 720 × 372 | `ui.panel.inset`, **EMPTY**; its content is a later step |
| arrows | (40, 536) and (712, 536), 48 × 48 | `ui.button.arrow.left` / `.right`, both `.disabled` while there is one page |
| caption | (280, 536), 240 × 48 | "PAGE 1 / 1", live |

Both groups join `rectsClose` at load: the body's ten rectangles, and a tab's label inside its tab.

## 2 · WHEN `i` WORKS

`i` is **disabled while a round runs**, so the paytable never opens over a spin. The verdict sits in
`applyEnablement`, beside the spin button's and the profile's. `i` is live only in **IDLE or
PRESENTING with autoplay off**. Every other state counts as a round running: SPINNING, STOPPING,
and an unresolved round (ERROR, RECOVERING). A disabled `i` shows `bar.info.disabled` (step 56's
rule) and takes no presses. **The connection is not an input**, because the brief names only the
round.

## 3 · THE PROOFS

```
i (real click) → the frame: PAYS ui.tab.selected · LINES, RULES ui.tab · arrows ui.button.arrow.left.disabled,
  ui.button.arrow.right.disabled · "PAGE 1 / 1" · the inset has 0 children
LINES pressed → LINES .selected, PAYS normal · the cover pressed → still open · X → closed · reopened → PAYS
A SPIN: i = bar.info.disabled; a press on it → the paytable stays closed · landed → bar.info
AUTOPLAY: on → bar.info.disabled · off and landed → bar.info
the title made "PAYTABLE AND EVERY RULE OF THIS GAME, IN FULL, ON ONE LINE" → 17.67 px inside its 680 (restored)
the reserved tab moved to x 540 → REFUSED "'paytable' group's 'tab RULES' and 'reserved tab' overlap"
no game named: grep for the game's name and id in the new files → nothing
build, lint, test (7, 8, 58, 3), math:validate, golden (same)
```

**Seen whole beside `docs/art/kit3/mocks/mock-5-paytable.png`** (corrected at the run's close):
panel, title, close, tabs, empty well, grey arrows and caption, where the mock has them. The first
screenshots this step took came back cropped by the in-app browser pane's zoom, not by the page,
which measured 1180 × 800 at scale 1. A later one, at the close, showed the whole frame.

## DECIDED IN THE STEP

- **What "a round running" means** (above), and that the connection is not an input.
- **Tab hover.** A non-selected tab under a mouse shows `ui.tab.hover`, never on touch. The art
  exists, and the avatar chooser does the same.
- **The tabs switch only their own look.** There is no content to switch yet.
- **Layer 995**, beside SETTINGS (996), for the same reason.
- **The manifest note for `bar.info`** is now "opens the PAYTABLE (step 58); disabled while a round
  runs". `manifest.py` was run alone, and one line of the manifest differs.

## DEBTS

None added. **Next, not a debt:** the inset's content (each symbol's pays from the server's config,
the 50 lines, the rules) and real paging. That is the brief's "later step".

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/ui/PaytablePopup.ts` | **The PAYTABLE's frame**: the cover, panel, title, close, tabs, reserved tab, empty inset, pager. Its own file because it is a large plate with tabs and a pager; it names no game, so any game's content can sit in it later. |
| `docs/steps/58-paytable-shell.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/core/layout.ts` | `paytable`, `PAYTABLE_TABS`; its two groups in `profileGroups` | positions outside the layout; an unaudited popup |
| `client/src/ui/Panel.ts` | `LAYER.paytable` 995 | — |
| `client/src/game/GameScene.ts` | `onInfo` (the press, reported); `setInfoEnabled` | `i` inert |
| `client/src/game/GameScreen.ts` | `onInfo`, passed to the scene; `i`'s verdict in `applyEnablement` | a paytable that opens over a spin |
| `client/src/main.ts` | the popup, one for the page, opened by the screen; a DEV `window.net.paytable()` | — |
| `tools/assetgen/manifest.py`, `client/public/assets/manifest.json` · `docs/ART-BRIEF.md` | `bar.info`'s note | a note saying "inert" |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 58 · step 58's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root: `pnpm -r build`, then `pnpm slot`, `pnpm platform`, `pnpm dev`.

| try this | what should happen |
|---|---|
| in the game press `i`; compare with `docs\art\kit3\mocks\mock-5-paytable.png` | the frame, PAYS selected, the well empty, both arrows grey, "PAGE 1 / 1" |
| press LINES, then RULES | the pressed tab lights, the others go back to normal |
| press the dark cover | nothing closes; only the X does |
| close it, open it again | PAYS is selected again |
| press SPIN, then `i` while the reels run; hold SPIN for autoplay and try `i` | `i` is grey and does nothing; live again once the round is in |
| **break it:** in `client\src\ui\PaytablePopup.ts` make `title: 'PAYTABLE'` very long | it shrinks to stay in its box; it never grows. Undo it |
| **break it:** in `client\src\core\layout.ts` change `reservedTab: { x: 568` to `x: 540` | the page fails at load: "'paytable' group's 'tab RULES' and 'reserved tab' overlap". Undo it |
