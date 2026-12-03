# Step 54 — Kit 3: the chrome's final art

**§14 row 54** (unit 1 of the run 54–58, from the owner's brief): *the chrome's final art through
`replace/`; the buttons' states; a fourth atlas for the settings and paytable pieces; SPIN / STOP /
AUTO become live text.*

**Branch:** `dev`, committed as "Step 54: kit 3's art". **Not pushed; `main` untouched.** No money
behaviour changed.

**Measured on:** Windows 11, Node 22.17.1; the asset container `rfs-assetgen:50` (python 3.11.18,
pillow 12.2.0, numpy 2.4.4); the in-app browser at 1180 × 800; platform :5051, slot service :5052,
Vite :5574 (the owner's own servers on :4000 / :5173 were left alone).

---

## 1 · THE RUN STOPPED ONCE, AND THE OWNER RULED

Kit 3 draws **no word into any file**. The brief named one code change (the spin label). Two
other things depended on words the OLD placeholders had baked in:

- **MOST POPULAR** was only a sprite in the lobby: with kit 3 the badge would have gone blank.
- **STORE**'s ink was `#462402`, a dark brown chosen for the old GOLD pill; on kit 3's dark-glass
  pill it is all but invisible.

The run stopped before any code change and asked. **The owner's ruling (a): fix both in step 54.**

## 2 · CONTROL, THEN REPRODUCTION

```
CONTROL (LF clone of 7a17cc9, the container): verify.py PASS · every JSON byte-identical
    (6 background/jackpot PNGs rewritten with identical pixels: step 03's zlib finding)
REPRODUCTION: python chrome.py replace/profile.avatar.default.png <tmp>
    68 of 68 files PIXEL-identical to the kit's out/ (decoded RGBA, worst channel delta 0)
    66 PNGs byte-different, pixels equal (the zlib finding again); lobby.bg.jpg and one PNG byte-identical
    able to fail: bar.info.hover's pixels under bar.info's name → delta 46, 6,326 pixels
```

## 3 · WHERE EVERYTHING WENT

- **The 29 shell ids** take kit 3's art through `replace/` (the bars, the lobby background, badge,
  tile and play button, the win frame, every top-bar and bottom-bar piece).
- **Their STATES** — 23 ids (`ui.py`'s `SHELL_STATES`) — go in `shell` beside them, which is
  repacked anyway: 26 → 49 frames. **The @2x sheet grows from 2048 × 1024 to 2048 × 2048**
  (427 → 527 KB; @1x 228 → 264 KB).
- **The new pieces** — `ui.toggle.off/on`, `ui.row`, `ui.panel.inset`, `ui.tab` (3), the two arrows
  (4 each) — go in a **fourth atlas `kit3`** (15 frames), so `kit` and `kit2` are not touched.
- **`ui.panel`** (800 × 600) is a **loose** file, `ui-panel.png`, like the other plates.
- **Licence and source** (`manifest.py`, the brief's words): "original work of this project";
  "drawn procedurally by tools/assetgen/chrome.py (Pillow 12.2.0, NumPy 2.4.4), no image model, no
  third-party content; supplied by the owner 2026-12-03". **`topbar.avatar.default`** keeps kit 1's
  licence and source, with a note that `chrome.py` downscaled it. The `bar.spin.*` faces' note:
  "no label: SPIN / STOP / AUTO are live text". **No shell id is `placeholder-generated` now.**
- The kit's optional `modal.plate` was ignored (the owner kept kit 1's).

## 4 · FOUND AND FIXED BEFORE COMMIT

**`lobby.playButton`'s two new states were accepted from `replace/` and then NOT packed.** `pack.py`
picked the lobby's shell items by exact name, so the manifest declared `lobby.playButton.hover` and
`.pressed` while the sheet did not hold them. That is the art lying about itself. The frame check
caught it (`KeyError: 'lobby.playButton.hover'`). It now picks them by prefix.

## 5 · THE CODE

- **SPIN / STOP / AUTO** (`GameScene.ts`): a `BitmapText` in `bitmapfont.bold`, white, centred on
  `game.spinButton`. `setSpinFace` changes it with the frame. It starts at `game.spinLabelSize` = 26
  (measured from `mock-2-game-idle.png`) and only shrinks, to the button's manifest width less
  `modal.buttonInset` each side (148). It dims with the button, as the button dims today.
- **MOST POPULAR** (`LobbyDomView.ts`): a line in the badge, RFS Display, white, 13 px, shrinking to
  the badge less 16 px each side (`lobby.popularBadgeLabel`).
- **STORE**: white, in the display face, in both bars. The DOM bar sets the face on its label. **The
  Pixi bar uses a canvas `Text` in the same web font** (`font.display`, found by manifest id),
  because the only bitmap font is Poppins.

## 6 · THE PROOFS

```
zero resize warnings · all 149 overrides listed (81 before + kit 3's 68)
frames: 67 PNG ids, 134 images (@2x = the source; @1x = the source downscaled independently): 0 mismatches, worst delta 0
        able to fail: bar.info's frame vs bar.info.hover's source → 46
verify.py (LF clone): only the replaced chrome is outside the envelope (bars, lobby background, shell sheet
        and JSON, manifest); new: kit3 (@1x, @2x), ui-panel (@1x, @2x); kit / kit2 / symbols untouched
the repository's run = the clone's (shell, kit3, ui-panel PNGs byte-identical; JSON equal)
a 100 × 100 bar.winBox.png → "!! bar.winBox: expected 640x100 (@2x), got 100x100 — resizing"
browser: lobby (MOST POPULAR, white STORE) and game (SPIN; STOP during the spin; SPIN after)
        spin label: SPIN 26 px, 59.72 wide of 148 · "SPIN AGAIN NOW AND AGAIN" → 10.19 px, 147.91 wide
build, lint, test (7, 8, 58, 3), math:validate, golden (1f1cf5f8…b984 / d15b7f71…476f: same)
the lobby's preloads identical to HEAD's; Pixi's Text adds one chunk, inside the renderer
```

## DECIDED IN THE STEP

- **The Pixi STORE is a canvas `Text` in the web font**, not a new bitmap sheet. A new sheet would
  mean a `fonts.py` run, which rebuilds the Poppins sheets; Poppins in the game only would make the
  two bars differ.
- **The type sizes**, measured from the kit's mocks: SPIN 26, MOST POPULAR 13. STORE stays 18.
- **The placeholders no longer draw a word** (the spin faces, PLAY, MOST POPULAR). Nothing in the
  output changes while `replace/` holds the art.

## DEBTS

**Added: 136.** `pnpm chars`, and so `pnpm lint`, reads every untracked file without a known
picture or font extension as text. With the owner's untracked `Claude outputs/kit3-chrome.zip`
(20 MB) it ran for minutes and did not finish. This step's checks ran with that folder excluded for
the run only (a `GIT_CONFIG_*` environment variable); the owner's git config was not touched. Not
fixed here.

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `tools/assetgen/chrome.py` | **The kit's generator, the owner's, verbatim.** It draws every chrome piece from one style block. Today it is the art's provenance and its reproduction (it is not run by `pack.py`). Later, a change of look is one number and a re-run, then the files go into `replace/`. It lives beside the other generators because it is the same toolchain. |
| `tools/assetgen/replace/*` (68) | the art: 67 PNGs and `lobby.bg.jpg` |
| `client/public/assets/v1/kit3*.png/.json`, `ui-panel*.png` | generated: the `kit3` atlas and the loose panel |
| `docs/art/kit3/` (mocks, sheet) · `docs/art/kit3-README.md` | the kit's source record: its mocks, its contact sheet, its README |
| `docs/steps/54-kit-3-art.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `tools/assetgen/ui.py` | `SHELL_STATES` and `shell_state` (the states' placeholders); kit 3's ids in `KIT_SIZES`, `TAB_STATES`, `build_kit3`; `build_kit` returns four; the spin, PLAY and badge placeholders draw no word | the states and new ids would be "unknown id — ignored" |
| `tools/assetgen/pack.py` | writes `kit3`; `apply_overrides` takes it; `lobby.playButton*` by prefix | no fourth sheet; the play button's states missing from the sheet |
| `tools/assetgen/manifest.py` | the `kit3` atlas; the chrome's licence and source; the states' entries; the default avatar's note; the faces' notes | every chrome id still labelled `placeholder-generated` |
| `client/public/assets/manifest.json`, `v1/shell*`, `topbar-bg*`, `bottombar-bg*`, `lobby-bg*` | generated | — |
| `client/src/core/assets.ts` | loads `kit3` | the new ids unknown to the client |
| `client/src/core/layout.ts` | `game.spinLabelSize`, `lobby.popularBadgeLabel` | type sizes outside the layout |
| `client/src/game/GameScene.ts` | the spin label, set with the face, fitted, dimmed with the button; a debug `spinLabel()` | a blank spin button |
| `client/src/lobby/LobbyDomView.ts` | MOST POPULAR as live text | a blank badge |
| `client/src/ui/topbar/TopBarDomView.ts`, `TopBarPixiView.ts` | STORE white, in the display face | STORE all but invisible |
| `docs/ART-BRIEF.md` · `tools/assetgen/README.md` · `ARCHITECTURE.md` §14 · `docs/decisions.md` | kit 3's table and notes · the generator's note · row 54 · step 54's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root: `pnpm -r build`, then `pnpm slot`, `pnpm platform`, `pnpm dev`.

| try this | what should happen |
|---|---|
| open the lobby and the game; compare with `docs\art\kit3\mocks\mock-1-lobby.png` and `mock-2-game-idle.png` | the same chrome; MOST POPULAR and STORE in white |
| press SPIN | the button says STOP while the reels run, then SPIN |
| **break it:** in `client\src\game\GameScene.ts` change `idle: 'SPIN'` to `idle: 'SPIN AGAIN NOW'` | the word shrinks to stay inside the button; it never grows. Undo it |
| **break it:** save a 100 × 100 PNG over `tools\assetgen\replace\bar.winBox.png` and run the generator (below) | `!! bar.winBox: expected 640x100 (@2x), got 100x100 — resizing`. Then `git checkout -- tools/assetgen/replace` and run it again |
| **reproduce the art:** `docker run --rm -v "${PWD}:/repo" -w /repo/tools/assetgen python:3.11-slim sh -c "pip install -q pillow==12.2.0 numpy==2.4.4 && python chrome.py replace/profile.avatar.default.png /tmp/kit3 && ls /tmp/kit3 | wc -l"` | `69 files` (68 plus the optional plate) |

The generator:

```powershell
docker run --rm -v "${PWD}:/repo" -w /repo python:3.11-slim sh -c "pip install -q pillow==12.2.0 numpy==2.4.4 && python tools/assetgen/pack.py && python tools/assetgen/manifest.py"
```
