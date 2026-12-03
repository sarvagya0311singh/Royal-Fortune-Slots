# Step 57 — The SETTINGS popup (☰)

**§14 row 57** (unit 4 of the run 54–58): *☰ opens SETTINGS over the lobby and any game: one row,
SOUND, an on/off switch kept on the device; two reserved rows.*

**Provenance:** the owner's approved wireframe, 2026-12-03 (its Settings board). Everything below
is plate-relative unless it says otherwise.

**Branch:** `dev`, committed as "Step 57: the SETTINGS popup". **Not pushed; `main` untouched.** No
money behaviour changed, and no server, contract or migration change.

---

## 1 · THE POPUP

| piece | where | what |
|---|---|---|
| cover | the stage | the ONE shared dark cover (`createCover`), layer `settings` 996. **Pressing it does nothing** |
| plate | the modal's place, (310, 200) on the stage | kit 1's `modal.plate`, unchanged |
| title | 60 … 500 × 10 … 72 | SETTINGS, live, centred, the popups' title style |
| close | (500, 12), 48 × 48 | `ui.button.close`. **The only way out** |
| row 1 | (40, 96), 480 × 56 | `ui.row`; SOUND, live (RFS Display, white, 20 px), 20 px in, shrinking to fit 332 |
| switch | (412, 102), 96 × 44 | `ui.toggle.on` / `.off`; **a press flips it at once**, with no OK button |
| rows 2, 3 | (40, 164), (40, 232), 480 × 56 | **reserved**: held as empty elements, audited, drawn by nothing |

Both groups join `rectsClose` at load: the plate's five rectangles, and row 1's label and switch
inside the row.

## 2 · THE SETTING — ON THIS DEVICE

`client/src/core/settings.ts`: `get()`, `set()` and `subscribe()`, so the future audio step only
reads it.

- **One localStorage key**, `rfs.sound`, holding `'on'` or `'off'`. Anything else, or nothing, is
  the default: **ON**.
- **It survives a reload.** It is read once when the page loads and written on every change.
- **If localStorage throws** (storage blocked, or a full quota), the value lives in memory for this
  page and one line is logged. It is forgotten on reload, which is the only honest outcome without
  storage.
- **Why device-local:** sound is a fact about this browser on this machine (on at a desk, off on a
  phone in a meeting). It moves no money and the server has no use for it, so there is no contract,
  route or migration.

The switch follows the **setting**, not the press. A change made anywhere shows in the popup.

## 3 · THE PROOFS

```
BROWSER, real clicks: the lobby's ☰ → SETTINGS over the lobby; the game's Pixi ☰ → SETTINGS over the game
  default: nothing stored, the switch ON · a press → OFF at once, rfs.sound = 'off'
  the cover pressed → still open · the X → closed · reload → OFF · into the game → OFF
  localStorage cleared, reload → ON
NODE (core/settings.ts with stand-ins for storage):
  throwing storage → starts ON, one "[settings] reading localStorage failed … kept for this page only" line,
    set OFF → OFF, subscriber told, no second line on the failed write
  a working store: set OFF → 'off' stored, a new page reads OFF · a junk value → ON · no storage at all → ON
THE AUDIT: the close moved to x 480 → REFUSED "'settings' group's 'title' and 'close' overlap"
           row 2 moved to y 150 → REFUSED "'row 1 (SOUND)' and 'row 2 (reserved)' overlap"
build, lint, test (7, 8, 58, 3), math:validate, golden (same)
```

Screenshots beside `docs/art/kit3/mocks/mock-4b-settings-old-plate.png` (kit 1's plate, the one
kept): the same layout, title, row and switch.

## DECIDED IN THE STEP

- **The title is narrowed to 60 … 500**, centred, so it ends where the close X starts. The popups'
  usual 32 … 528 runs under the X, and `rectsClose` refuses that overlap.
- **☰ opens SETTINGS whatever the round is doing.** The brief gates the paytable during a round and
  does not gate SETTINGS. The cover hides the bar until SETTINGS is closed, and the round carries on
  underneath.
- **Layer 996**, below everything that can arrive on its own (a level-up, a lost connection), which
  must show over it.
- **`rectsClose` names the group in its message.** It said "the profile panel" for every group.
- **The manifest note for `topbar.menu`** is now "opens SETTINGS (step 57)". `manifest.py` was run
  alone in the container (no size changed), and one line of the manifest differs.

## DEBTS

None added.

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/core/settings.ts` | **The device's settings**: one value (sound), get / set / subscribe, kept in localStorage. In `core/` because it is neither UI nor the server's; the popup is its first reader and audio will be the second. |
| `client/src/ui/SettingsPopup.ts` | **SETTINGS**: the cover, the plate, the title, the close X, the SOUND row and its switch, two reserved rows. Its own file because it is a plate of rows, not `Modal`'s icon, message and buttons. |
| `docs/steps/57-settings-popup.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/core/layout.ts` | `settingsPopup`; its two groups in `profileGroups`; `rectsClose` names the group | positions outside the layout; an unaudited popup |
| `client/src/ui/Panel.ts` | `LAYER.settings` 996 | — |
| `client/src/ui/topbar/TopBarController.ts` | `onMenu`; `menu()` calls it | ☰ inert |
| `client/src/main.ts` | creates the settings and the popup; passes `onMenu`; a DEV `window.net.settings()` | — |
| `tools/assetgen/manifest.py`, `client/public/assets/manifest.json` · `docs/ART-BRIEF.md` | `topbar.menu`'s note | a note saying "inert" |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 57 · step 57's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root: `pnpm -r build`, then `pnpm slot`, `pnpm platform`, `pnpm dev`.

| try this | what should happen |
|---|---|
| press ☰ in the lobby, then in the game | SETTINGS over each, on the dark cover |
| flip SOUND, reload | it is remembered |
| press anywhere on the dark cover | nothing closes; only the X does |
| DevTools → Application → Storage → Clear site data, reload | SOUND is ON again |
| **break it:** Chrome settings → Privacy → Third-party cookies → "Block all cookies" for `localhost`, reload | SOUND still flips for this page; the console says "[settings] … failed … kept for this page only"; after a reload it is ON again. Undo the block |
| **break it:** in `client\src\core\layout.ts` change the settings close to `{ x: 480, …` | the page fails at load: "'settings' group's 'title' and 'close' overlap". Undo it |
