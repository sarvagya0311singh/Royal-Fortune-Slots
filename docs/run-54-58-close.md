# The run of steps 54–58 — the close (2026-12-03)

Five steps, back to back on `dev`. Each was finished, proved, recorded and **committed** before the
next began (the owner's permission for this run, as in 50–53). **Nothing was pushed. `main` was not
touched.**

The run **stopped once**, inside step 54, before any code change. Kit 3 draws no word, and two
things the brief did not mention depended on words baked into the old placeholders: MOST POPULAR
would have gone blank, and STORE's dark-brown ink would have been all but invisible. **The owner
ruled (a): fix both in step 54, then continue.**

| step | commit | record | what it left |
|---|---|---|---|
| **54** | `bcfc9f2` | `docs/steps/54-kit-3-art.md` | Kit 3 ("Dark glass", `tools/assetgen/chrome.py`) through `replace/`: the 29 shell ids' final art, their 23 states in `shell`, a fourth atlas `kit3` (15 frames) and a loose `ui.panel`. SPIN / STOP / AUTO live on the button; MOST POPULAR live on the badge; STORE white in the display face in both bars. No shell id is a placeholder any more. |
| **55** | `d8e29a9` | `docs/steps/55-chrome-layout.md` | The approved layout: the pill at 269, the coin at 170, the balance's room derived (195 … 378) and shared by both bars; MOST POPULAR at 222; `bar.info` at (40, 761); four reserved slots refused at load if they touch a neighbour; ☰ named "Settings". |
| **56** | `1907fc4` | `docs/steps/56-button-states.md` | One state rule for both renderers (`ui/buttonStates.ts`) and its Pixi glue (`ui/pixiButton.ts`); every chrome button shows kit 3's hover, pressed and disabled art from the existing verdicts. |
| **57** | `dede9cf` | `docs/steps/57-settings-popup.md` | SETTINGS (☰): SOUND, kept on the device (`core/settings.ts`, one localStorage key, default ON); two reserved rows. |
| **58** | `60d8e31` | `docs/steps/58-paytable-shell.md` | The PAYTABLE's platform frame (`i`): tabs, an empty well, a pager; `i` dead while a round runs. |

---

## 1 · EVERY CHECK, EVERY STEP

| check | 54 | 55 | 56 | 57 | 58 |
|---|---|---|---|---|---|
| `pnpm -r build` (typechecks) | pass | pass | pass | pass | pass |
| `pnpm lint` (chars, covers, eslint) * | pass | pass | pass | pass | pass |
| `pnpm test` (7, 8, 58, 3) | pass | pass | pass | pass | pass |
| `pnpm math:validate` | pass | pass | pass | pass | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | same | same | same | same | same |
| no `w/mixed` line ending · no secret | yes | yes | yes | yes | yes |

\* **Debt 136, found in step 54:** `pnpm chars` reads every UNTRACKED file without a picture or font
extension as text. Your untracked `Claude outputs/kit3-chrome.zip` (20 MB) made it run for minutes
without finishing. Every lint in this run ran with that folder excluded **for the run only** (a
`GIT_CONFIG_*` environment variable). Your git config was not touched. Your own `pnpm lint` will
hang the same way until the zip is moved or the debt is fixed.

**No step changed money behaviour.** No server, contract or migration changed.

## 2 · chrome.py — THE PIXEL REPRODUCTION

```
CONTROL (LF clone of 7a17cc9, python:3.11 + pillow 12.2.0 + numpy 2.4.4): verify.py PASS, every JSON byte-identical
python chrome.py replace/profile.avatar.default.png <tmp>:
    68 of 68 files PIXEL-identical to the kit (decoded RGBA, worst channel delta 0)
    66 PNGs differ in bytes only (zlib, step 03's finding); lobby.bg.jpg and one PNG byte-identical
    able to fail: one file swapped for another → delta 46, 6,326 pixels
after packing: 67 PNG ids, 134 frames (@2x = the source, @1x = the source downscaled independently): 0 mismatches
```

## 3 · DECIDED WITHOUT THE OWNER — every item, one table

Each step's document has the reasoning.

| # | step | decision | to reverse |
|---|---|---|---|
| D54-1 | 54 | The Pixi bar's STORE is a canvas `Text` in the web font (no RFS Display bitmap sheet exists) | a `fonts.py` sheet for the display face |
| D54-2 | 54 | Sizes from the mocks: SPIN 26, MOST POPULAR 13 (STORE stays 18) | `layout.ts` |
| D54-3 | 54 | The spin, PLAY and badge placeholders draw no word | — |
| D55-1 | 55 | The bars' neighbours' art sizes are written in `layout.ts` (`CHROME_ART`) and held to the manifest at boot | read them from the art (and lose the check) |
| D55-2 | 55 | The level caption's line counts as a neighbour | drop it from `chromeSlotGroups` |
| D56-1 | 56 | STOP and AUTO keep the step-17 dim when disabled (they have no disabled art) | disabled art for them |
| D56-2 | 56 | The spin label dims whenever the button is disabled | `dimSpin` |
| D56-3 | 56 | Turbo: two families on one sprite, one active | — |
| D57-1 | 57 | SETTINGS' title narrowed to 60 … 500, so it does not run under the X | `settingsPopup.title` |
| D57-2 | 57 | ☰ opens SETTINGS whatever the round is doing (the brief gates only the paytable) | gate it like `i` |
| D57-3 | 57 | Layer 996 (below the level-up and the connection overlay) | `LAYER` |
| D57-4 | 57 | `rectsClose` names the group in its message | — |
| D58-1 | 58 | "A round running" = anything but IDLE or PRESENTING, or autoplay on; the connection is not an input | `applyEnablement` |
| D58-2 | 58 | A non-selected tab shows `.hover` under a mouse (never on touch) | `PaytablePopup.ts` |
| D58-3 | 58 | Layer 995 | `LAYER` |
| — | 57, 58 | `topbar.menu`'s and `bar.info`'s manifest notes rewritten (`manifest.py` alone; one line each) | — |

## 4 · THE DEBTS

| | debts |
|---|---|
| **Added** | **136** `pnpm chars` reads untracked binaries as text and hangs on a 20 MB zip (step 54) · **137** the kit's `Button.ts` keeps its own copy of the four states and hovers on touch (step 56) · **138** `setCursor` on a removed canvas after pressing home in the game: seen once in a long-lived dev page, not reproduced in five tries (step 56) |
| **Closed** | none |
| **Next, not debt** | the paytable's content (pays from the server's config, the 50 lines, the rules) and real paging (step 58) · `lobby.playButton`, unplaced until a tile has a real game (step 55) |

**Found and fixed before commit (step 54):** `pack.py` accepted `lobby.playButton`'s new states from
`replace/` but did not pack them. The frame check caught it.

**Found and said (step 55):** the two top bars match in geometry, not in every pixel. The balance
digits come from two text engines (DOM web font 114.75 px wide, Pixi bitmap font 121.25 px), and
home is greyer in the lobby, where it is disabled. Also: **the brief's "move a slot 20 px into the
store" test does not refuse**, because the slot ends 30 px short of the store. 40 px does.

## 5 · WHAT TO RUN AND TRY BREAKING — one ordered list

PowerShell, from the repository root. First, so `pnpm lint` does not hang (debt 136), move
`Claude outputs\kit3-chrome.zip` out of the repository (or into a folder named in `.gitignore`).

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

| # | step | try this | what should happen |
|---|---|---|---|
| 1 | 54 | open the lobby and the game; compare with `docs\art\kit3\mocks\mock-1-lobby.png` and `mock-2-game-idle.png` | the same chrome; MOST POPULAR and STORE in white |
| 2 | 54 | in `client\src\game\GameScene.ts` change `idle: 'SPIN'` to `idle: 'SPIN AGAIN NOW'`; look at the button | the words shrink to stay inside the button; they never grow. Undo it |
| 3 | 54 | save a 100 × 100 PNG over `tools\assetgen\replace\bar.winBox.png`; run the generator (step 54's command) | `!! bar.winBox: expected 640x100 (@2x), got 100x100 — resizing`. Then `git checkout -- tools/assetgen/replace client/public/assets` |
| 4 | 55 | screenshot the top bar in the lobby and in the game; compare them pixel for pixel | everything in the same place; the balance centred on the same point. **The digits' edges differ** (two text engines) and home is greyer in the lobby: that is the measured state, not a regression |
| 5 | 55 | in `client\src\core\layout.ts` change `{ x: 438 - 22, y: 33 - 22` to `{ x: 438 + 40 - 22, …` | the page fails at load: "the top bar reserved slot 1 … overlaps the store …". (With `+ 20` it still loads: 10 px are left.) Undo it |
| 6 | 55 | `http://localhost:5173/synth-run?debug=layout` | the four reserved slots outlined, touching nothing |
| 7 | 56 | hover and press every button in both bars; drag off a pressed one | hover art, then pressed art while held; drag off and it goes back to normal with no press |
| 8 | 56 | press `−` until the bet is 1,000 | `−` turns grey and does nothing |
| 9 | 56 | DevTools → device toolbar (touch); tap `i`, `−`, ☰ | pressed while the finger is down; **hover never sticks** |
| 10 | 57 | press ☰ in the lobby, then in the game | SETTINGS over each, on the dark cover |
| 11 | 57 | flip SOUND; reload | it is remembered |
| 12 | 57 | press the dark cover | nothing closes; only the X |
| 13 | 57 | DevTools → Application → Clear site data; reload; open SETTINGS | SOUND is ON |
| 14 | 58 | in the game press `i`; switch tabs; compare with `mock-5-paytable.png` | PAYS selected on open; the pressed tab lights; the well empty; both arrows grey; "PAGE 1 / 1" |
| 15 | 58 | press SPIN and try `i` while the reels run; hold SPIN for autoplay and try `i` | `i` is grey and does nothing; live once the round is in |
| 16 | 58 | in `client\src\ui\PaytablePopup.ts` make `title: 'PAYTABLE'` very long | it shrinks inside its box; it never grows. Undo it |

## 6 · THE RELEASE — the owner's

`git log --oneline origin/main..dev` shows steps 54 to 58 and this close. Review, then push `dev`.
The `main` merge is the owner's alone (`git merge --ff-only dev`).

**Expected on Railway:** only the **client** rebuilds (`client/**`: new art, sheets and code). The
platform and the Lambda have no change. No migration, no contract change, so deploy order does not
matter this time.

**Left on this machine:** the image `rfs-assetgen:50` and the Postgres container `rfs50-pg`, as
before (neither was touched); scratch folders in the session's temp directory. My test servers on
:5051, :5052 and :5574 are stopped. Your own servers on :4000 and :5173 were left running and never
touched.
