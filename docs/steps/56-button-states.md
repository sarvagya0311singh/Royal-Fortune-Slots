# Step 56 — The chrome buttons' states

**§14 row 56** (unit 3 of the run 54–58): *one small shared state rule for both renderers; the
chrome buttons show kit 3's hover, pressed and disabled art.*

**Branch:** `dev`, committed as "Step 56: the chrome buttons' states". **Not pushed; `main`
untouched.** No money behaviour changed: every enable/disable verdict is the one that existed
before; only what a verdict LOOKS like changed.

---

## 1 · THE RULE, ONCE

`client/src/ui/buttonStates.ts` holds it, with no DOM and no Pixi in it:

| the facts | the art |
|---|---|
| the caller says disabled | `<id>.disabled`, and the button ignores presses |
| a pointer is down on it (until up or leave) | `<id>.pressed` |
| a pointer is over it, **never on touch** | `<id>.hover` |
| otherwise | `<id>` |

- **A button declares its states**, and only those are asked for. Turbo declares hover only, so a
  press keeps its hover.
- **No silent fallback.** Every declared state is checked against the manifest when the button is
  made; a missing frame throws. Disabling a button that has no disabled art also throws.
- **Disabling ends any hover or press on the button.** A disabled button receives no pointer
  events, so nothing else would clear them, and the hover would stick when it comes back.
- **The glue is per renderer and small.** The DOM bar's `withStates` swaps the sprite;
  `ui/pixiButton.ts` swaps the texture. That second file is reachable only from the renderer
  chunk.

## 2 · THE BUTTONS

| button | states | disabled by |
|---|---|---|
| `topbar.home` | all four | the lobby (today's rule). Its `.disabled` art **replaces** step 08's grayscale filter (DOM) and tint (Pixi) |
| `topbar.menu`, `topbar.store` | hover, pressed | — |
| `bar.info` | all four | nothing yet (step 58) |
| `bar.betMinus` / `bar.betPlus` | all four | the **existing** `setBetEnabled` verdict: `−` at level 0, `+` at the top or at a locked rung. Its `.disabled` replaces step 22's alpha dim |
| `bar.spin.idle` | all four | the **existing** `setSpinEnabled` verdict. Its `.disabled` replaces the 0.45 dim on the SPIN face |
| `bar.turbo.off` / `.on` | hover | — (two families on one sprite; the active one paints) |

**STOP and AUTO keep the step-17 dim.** Each is a single frame with no states and no disabled art,
and the brief adds no art. While either face shows, the SPIN family tracks the pointer but leaves
the texture alone. When the button is disabled on one of those faces (after a STOP is pressed,
until the reels are down) the face keeps today's alpha 0.45. The live label dims whenever the
button is disabled.

## 3 · THE PROOFS

```
REAL MOUSE, both bars (read back through window.game.looks() and the DOM's data-asset-id):
  lobby: home = topbar.home.disabled (no filter, no opacity) · store hover → topbar.store.hover · leave → topbar.store
         menu hover → topbar.menu.hover
  game:  info, minus, turbo, SPIN, menu → each .hover under the pointer, normal after it leaves
POINTER EVENTS on the canvas (bar.info):
  mouse over → .hover · down → .pressed · dragged off → normal · released off → normal
  touch over → normal (never hovers) · down → .pressed · up → normal
THE BET: pressed down to 1,000 → bar.betMinus.disabled, minus dead; + is .disabled at level 1 (the next rung is locked)
A ROUND: SPIN → the STOP face (live), both bet buttons .disabled → landed → bar.spin.idle
THE SCENE DRIVEN: SPIN disabled → bar.spin.idle.disabled, label dimmed · STOP disabled → its frame at alpha 0.45
TURBO (real hover): off.hover → click → on.hover → click → off.hover
THE RULE REFUSES: "topbar.menu has no disabled art … must never be disabled" · "declares topbar.menu.disabled, which the manifest does not have"
TEARDOWN: in and out of the game twice: every shared sheet alive (shell.png uid 6 …), no error
build, lint, test (7, 8, 58, 3), math:validate, golden (same)
the lobby downloads the same chunks; the shared one is now named after buttonStates (50.2 → 54.2 KB, no Pixi)
```

**Seen once and not reproduced (debt 138).** In a dev page that had been open through many hot
reloads and my synthetic pointer events, pressing home in the game bar logged `Cannot read
properties of null (reading 'style') at EventSystem.setCursor`. It did not happen again in five
tries on a fresh page (a plain click, hover then click, turbo then home, synthetic touch then
home), nor on step 55's code. The likely cause is that a tap which navigates tears the Pixi app
down while Pixi is still inside its own pointer-up handling, and Pixi then sets the cursor on a
canvas that is gone. It is harmless when it happens, because the lobby is already up.

## DECIDED IN THE STEP

- **STOP and AUTO keep the dim** (above).
- **The label dims whenever the button is disabled.** White words on the grey disabled art would
  read as live.
- **Two families on one sprite for turbo**, one active at a time, rather than one button whose
  base id changes.

## DEBTS

**137:** the kit's `Button.ts` (step 47: the profile and the popups) keeps its own copy of the same
four states, and hovers on touch. It was not in this brief's list, so it was not refactored.
**138:** the `setCursor` error above, seen once.

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/ui/buttonStates.ts` | **The state rule**, written once: `lookFor` and `createButtonLook`. Its own file with no DOM and no Pixi, so both renderers share it and neither drags the other into its bundle. Later, PLAY and the paytable's tabs and arrows use it too. |
| `client/src/ui/pixiButton.ts` | **The rule on a Pixi sprite.** It loads the declared states' textures, feeds pointer events in, swaps the texture, and owns the spare textures for teardown. Its own file because it imports Pixi. |
| `docs/steps/56-button-states.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/ui/topbar/TopBarDomView.ts` | `withStates`; home, store and menu stateful; home's filter and opacity removed | a grey filter standing in for real art |
| `client/src/ui/topbar/TopBarPixiView.ts` | home, store and menu stateful; home's tint removed (it stays for the profile ring); their spare textures released; a DEV `looks()` | — |
| `client/src/game/GameScene.ts` | info, minus, plus, SPIN and turbo stateful; `setBetEnabled` and `setSpinEnabled` drive `.disabled`; the STOP/AUTO dim; teardown releases the spares; a DEV `looks()` | the alpha dims; state textures leaking on every exit |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 56 · step 56's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root: `pnpm -r build`, then `pnpm slot`, `pnpm platform`, `pnpm dev`.

| try this | what should happen |
|---|---|
| hover and press every button in the lobby's top bar and the game's two bars | each shows its hover, then its pressed art while held; drag off while held and it goes back to normal without a press |
| look at home in the lobby | its own grey disabled art (no filter) |
| press `−` until the bet is 1,000 | `−` turns grey and does nothing |
| press SPIN | the STOP face while the reels run; both bet buttons grey; SPIN again after |
| DevTools → toggle device toolbar (touch), tap `i` and the others | they flash pressed while the finger is down; **hover never sticks** after the tap |
| **break it:** in `client\src\ui\topbar\TopBarDomView.ts` add `'disabled'` to the menu's list `['normal', 'hover', 'pressed']` | the page fails at load: "topbar.menu declares topbar.menu.disabled, which the manifest does not have". Undo it |
