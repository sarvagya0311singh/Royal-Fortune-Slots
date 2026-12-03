# Step 61 — One button rule (debt 137)

**§14 row 61** (from the brief for run 59–62): *the profile kit's DOM buttons use the ONE shared
state rule; the duplicate logic is deleted.*

**Branch:** `dev`, committed as "Step 61: one button rule for the kit". **Not pushed; `main`
untouched.** No money behaviour, server, contract or migration changed.

**This step ran on its own, out of the brief's order.** Step 59 stopped at the bug reproduction and
waits for the owner's ruling. The owner then said to do only what could easily be done here and
leave the rest to his other account. Step 60 went to that account by his choice (its rule has an
open question), and step 62 went too (it needs Docker and Railway). See `docs/run-59-62-close.md`.

---

## 1 · WHAT CHANGED

**No new file.**

| file | what changed | why | what would have broken otherwise |
|---|---|---|---|
| `client/src/ui/Button.ts` | Step 47's own copy of the four states is **deleted**: the `ButtonState` type, the `SUFFIX` table, the `inside` / `down` / `disabled` flags, `draw`, `settle` and its five pointer listeners. The look now comes from `createButtonLook` (`buttonStates.ts`) through `domStateButton`, which now lives here. `state` returns the shared rule's `ButtonLook` (the same four words). `disabled` sets the `<button>`'s own `disabled` and the rule's. The click still presses only when not disabled. `data-state` is still written on every change. | Debt 137: two copies of one rule had already drifted. The kit's copy hovered on touch, and its "pressed" needed both down and inside. | A tap on any kit button showed `.hover` as the finger landed, and still showed it when the finger lifted, until the browser sent a leave. |
| `client/src/ui/topbar/TopBarDomView.ts` | Its private `withStates` (step 56) is **removed** and the three calls use `domStateButton` from `../Button` instead. Two imports changed with it. | One DOM glue for one rule. Two DOM buttons needed it, and the second one had its own copy. | Nothing yet. The two copies would have drifted the way step 47's did. |
| `client/src/ui/AvatarChooser.ts` | `pointerenter` sets `inside = e.pointerType !== 'touch'` (it was `true`). | The brief's proof covers the chooser's buttons too. It has a third state (SELECTED, the server's fact), so it is not a four-state button and keeps its own small `draw`. Only the hover line is the shared rule's. The paytable's tabs already do exactly this (step 58, D58-2). | After a tap, a choice's ring stayed lit. |
| `client/src/ui/buttonStates.ts` | Header comments only: the DOM glue is `domStateButton` in `Button.ts`, and debt 137 is closed. | It named debt 137 as open and `TopBarDomView` as the glue's home. | A stale comment. |
| `ARCHITECTURE.md` | §14 row 61. | The build order records every step. | — |

**Same art ids; nothing moves.** Every kit id (`ui.button.close`, `.wide.primary`, `.wide.danger`,
`.small.primary`, `.small.secondary`, `.small.danger`, `.arrow.left`, `.arrow.right`) has all four
states in the manifest. The kit button declares all four (`KIT_LOOKS`), and the shared rule checks
each one at construction, as step 56's buttons are checked.

**Two small differences in behaviour, both the shared rule's:**
- Disabling a kit button now also clears its hover (step 56's reason: a disabled button gets no
  pointer events, so the hover would stick when it comes back).
- A press is "down until up or leave". The old "down AND inside" gave the same result, because a
  leave already cleared down.

## 2 · THE PROOFS (local: `pnpm slot`, the platform in memory, `pnpm dev`)

```
REAL MOUSE (the browser pane's own pointer):
  profile DELETE ACCOUNT → hover · profile X → hover, DELETE ACCOUNT back to normal · pointer away → both normal
  lobby ☰ (the moved glue) → topbar.menu.hover; away → normal
  a real click on NO closed the delete popup; a real click on the X closed the profile (presses still work)

SCRIPTED POINTER EVENTS on each element (touch = pointerType 'touch'; a tap with NO leave after it):
  profile X, DELETE ACCOUNT, popup NO, popup YES:
    touch  over:normal enter:normal down:pressed up:normal
    mouse  enter:hover down:pressed up:hover down:pressed leave:normal
  the eight avatar choices:
    touch  over:normal enter:normal down:normal up:normal
    mouse  enter:hover … leave:normal
  the paytable's arrows (disabled): enter / down / up / leave → disabled throughout
  lobby ☰: touch down → pressed art, touch up → normal art

THE SAME TOUCH SEQUENCE ON THE OLD CODE (the change stashed) — THE CHECK CAN FAIL:
  ui.button.close, ui.button.wide.danger:  over:normal enter:hover down:pressed up:hover
  avatar 3:                                over:normal enter:hover down:hover up:hover

the game loads after the change (IDLE), no console error
```

**Not covered:** a real finger on a real phone. The touch cases are pointer events dispatched with
`pointerType: 'touch'`. They go through the same listeners a finger reaches, but the browser's own
touch handling did not take part.

## 3 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (7, 8, 58, 3) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | same |
| no `w/mixed` · no secret | yes |

## 4 · WHAT TO RUN AND TRY TO BREAK

```powershell
pnpm -r build
```
```powershell
pnpm slot
```
```powershell
pnpm platform
```
```powershell
pnpm dev
```

| # | try this | what should happen |
|---|---|---|
| 1 | with a mouse, open the profile; hover and press the X and DELETE ACCOUNT; drag off a pressed one | hover art, then pressed art while held; drag off → normal, and nothing is pressed |
| 2 | press DELETE ACCOUNT; hover NO and YES; press NO | the same states; NO closes the popup |
| 3 | DevTools → device toolbar (touch). Tap the X, DELETE ACCOUNT, NO, and an avatar choice | pressed while the finger is down; **no hover, ever, and none left after the tap** |
| 4 | the same with a mouse on the avatar choices | the ring lights under the pointer and goes out when it leaves |
| 5 | in `client/src/ui/Button.ts` change `KIT_LOOKS` to `['normal', 'hover']` and reload | the page fails as soon as a kit button is disabled (the paytable's arrows are, at boot): "buttonStates: ui.button.arrow.left has no disabled art … must never be disabled". A kit button never silently loses a state. Undo it |
| 6 | in `client/src/ui/buttonStates.ts` delete the line `if (pointerType === 'touch') return;` and repeat #3 | hover comes back on touch, on the kit buttons AND the top bar at once: one rule, one place. Undo it |
