# Step 38 — Synth Run's art and the thicker reel frame

**§14 row 38** (added by this step): *"The owner's final game art (ten symbols, background, frame,
hero) through `tools/assetgen/replace/`, with its source and licence in the manifest; `game.frame`
988 × 626 at (96, 96) with a 36px border and painted dividers, `FRAME_PADDING` 36, the grid area
unchanged at 916 × 554 and 12px higher; the jackpot strip's region removed; the dragon art tooling
deleted."* Done-when: ***"The generator reproduces the committed pack before the change (control)
and changes only the replaced art after it; every atlas frame is its intended symbol; the boot
refuses a stale frame size; the golden does not move."***

**Branch:** `step-38-synth-run-art`, from `main` at `23a6b10` (step 37 merged — after a first check
found it was not, and the owner merged it). **Not committed.**
**Measured on:** Windows 11 Home, Node 22.17.1 x64, pnpm 11.25.0, Docker Desktop 4.100.0; the
generator in `python:3.11-slim` (Python 3.11.18, Pillow 12.2.0, NumPy 2.4.4).

| the brief's test | status |
|---|---|
| the supplied files exist at exactly the stated sizes | **MEASURED**: 13 of 13 |
| `replace/` covers every id | **READ** in `pack.py` |
| a · control run reproduces the committed pack | **MEASURED**: PASS on a fresh LF clone (details: the Windows tree's CRLF) |
| b · real run changes only the replaced art; numbers per file | **MEASURED** |
| c · atlas frames are their intended symbols (independent check) | **MEASURED**: 40 of 40 |
| the layout: derived numbers; the boot refuses a stale frame | **MEASURED** |
| the dividers: offsets; overlap with symbols | **MEASURED**: ≤ 2.5px @2x; no overlap |
| 1 · build, lint, test, math:validate, chars, golden (unchanged) | **MEASURED** |
| 2 · native, screenshots in headless Chrome | **MEASURED** — **the lobby shows no hero (see §5)** |
| 3 · Compose from a fresh clone; nginx serves the new atlases | **MEASURED** |
| 4 · no Lambda redeploy needed | **MEASURED** |
| 5 · leftovers | **LISTED** |
| 6 · no `w/mixed`; no secret | **MEASURED** |

---

## 0 · FOUND FIRST

- **Step 37 was not merged** when this step began (main and origin/main were at step 36). A branch
  created too early was deleted unused; the owner merged; `main` = `origin/main` = `23a6b10`.
- **The supplied files** (`C:\Users\psarv\Downloads\final assets`), every size exact:
  `game-bg@2x.jpg` 2360 × 1600 (RGB) · `frame@2x.png` 1976 × 1252 (RGBA) · `hero@2x.png`
  760 × 1120 (RGB) · `dragon-run-symbols\{pic1,pic2,pic3,pic4,wild,a,k,q,10,9}@2x.png` 360 × 360
  (RGBA). The @1x, `*-blur` and `logo_nosun.png` files were not used (rulings 1, 5).
- **`replace/` covers every id:** `apply_overrides` matches a file's stem against `SYMBOL_ID` (the
  ten symbols) and against `scene.py`'s `A[...]` keys (`game.bg`, `game.frame`, `jackpot.strip`,
  `lobby.hero.synth-run`), takes `.png`/`.jpg`, and resizes a wrong-sized file "with a warning".
- **No "art pass" lines exist in `decisions.md`.** The Dragon Run symbols came in commit `9e074d1`
  ("new assets added", manifest source "drawn 2026-10-26") and were never recorded there. The
  `replace/` mechanism's line is step 00 review's (2026-09-02).
- **Nothing outside `art/` imports `art/`** (`sym`, `draw2`, `head`, `dragons3` import only each
  other); the Noto subset is used only by `art/sym.py`; `fonts-src/README.md` never mentioned it.
- **No code draws reel dividers.** The game's only `Graphics` are two masks — the reels' clipping
  rectangle (`ReelView.ts`) and the spin button's hold-fill (`GameScene.ts`).
- **The game draws no payline stroke:** wins are shown by `overlay.winFrame` boxes (`WinOverlay.ts`).

---

## 1 · THE DECISIONS

| decision | who | why |
|---|---|---|
| Only the @2x files enter; `pack.py` derives @1x and blur | owner (ruling 1) | ART-BRIEF rule 1 |
| Source/licence wording on 23 entries | owner (ruling 2) | ART-BRIEF rule 5 |
| Dividers accepted as drawn, measured | owner (ruling 3) | — |
| Dragon Run art tooling and the Noto subset deleted; `OFL.txt` kept | owner (ruling 4) | git history keeps them |
| No logo | owner (ruling 5) | no place shows a wordmark |
| Jackpot region removed, asset kept, debt 115 | owner (ruling 6) | no room above the new frame |
| **The control run re-done on a fresh LF clone inside the container** | decided | on the Windows tree `verify.py` compares CRLF text files with `git archive`'s LF and reports false BYTES failures; the clone removes that variable |
| **Byte-only, pixel-identical rewrites restored to the committed bytes** | decided | the PNG encoder rewrites untouched files with new bytes and identical pixels; keeping them would put 14 meaningless binary changes in the diff |
| **`mock.py` not run** | decided | it writes `docs/reference/` (history); debt 118 |
| **§18's quick reference updated to the current numbers**, old values beside | decided | its frame, columns and rows were all stale |
| **The lobby's empty hero column NOT changed** | — | the owner's step-04 ruling; raised (§5) |

---

## 2 · WHAT CHANGED

### Replaced art — `tools/assetgen/replace/` (inputs; the generator writes the pack from them)

| file | from | change |
|---|---|---|
| `symbol.pic1.png` … `symbol.9.png` (10) | `dragon-run-symbols\<name>@2x.png` | **overwritten** (were the Dragon Run symbols); byte-identical copies |
| `game.bg.jpg`, `game.frame.png`, `lobby.hero.synth-run.png` | `game-bg@2x.jpg`, `frame@2x.png`, `hero@2x.png` | **new**; byte-identical copies |

### Regenerated by the pipeline — `games/synth-run/assets/`

`v1/symbols.png`, `symbols@2x.png`, `symbols-blur.png`, `symbols-blur@2x.png`, `frame.png`,
`frame@2x.png` (now 988 × 626 / 1976 × 1252), `game-bg.jpg`, `game-bg@2x.jpg`, `hero.png`,
`hero@2x.png`, and `manifest.json` (23 source/licence pairs; `game.frame` 988 × 626 and its note;
`jackpot.strip`'s note). The atlas JSONs, the shell atlas, the bars, `jackpot-strip` and the fonts
are unchanged.

### Deleted

`tools/assetgen/art/dragon_run_symbols.py`, `dragons3.py`, `draw2.py`, `head.py`, `sym.py`;
`tools/assetgen/fonts-src/NotoSerifTC-DragonRun-Bold.ttf`. In git history at `9e074d1`.

### Changed

| file | what changed | why |
|---|---|---|
| `tools/assetgen/manifest.py` | the dragon symbols' source/licence replaced by the owner's wording, on the symbols, blur, `game.bg`, `game.frame`, hero; `game.frame` 988 × 626 and its note; `jackpot.strip`'s note | ruling 2; the generated manifest would otherwise declare the old frame size |
| `tools/assetgen/scene.py` | the placeholder frame 988 × 626 (and the preview sheet's paste); the placeholder hero's text "SYNTH RUN" | `pack.py` checks a replacement against this size — otherwise it would resize the real frame |
| `client/src/core/layout.ts` | `REEL_FRAME` → { 96, 96, 988, 626 }; `FRAME_PADDING` → 36; `GRID_CLOSES`' rows → [223, 409, 595]; `JACKPOT_STRIP_SIZE`, `MIDDLE_PADDING_V` and `game.jackpotStrip` removed; comments (old words kept beside) | the frame art changed; the boot would refuse otherwise (measured) |
| `client/src/game/gameRegions.ts` | the jackpot row removed; the grid label reads the padding | the region no longer exists |
| `client/src/core/layoutAudit.ts` | comments; the stale-frame message says "the frame's border" for "gold band" | the art is neon now |
| `client/src/game/GameScene.ts` | the frame comment (size, border, painted dividers) | — |
| `docs/ART-BRIEF.md` | title; a dated note; the style section (neon synthwave); each symbol's description; the frame (size, position, border, dividers) and its note; the jackpot strip unplaced; the hero not shown; the licence | the brief described the dragon art |
| `tools/assetgen/README.md` | title; a dated note; the "everything is a placeholder" paragraph | — |
| `ERRATA-design-brief.md` | a new entry: §3's frame, padding, rows, jackpot strip and the symbol theme superseded by step 38 | — |
| `ARCHITECTURE.md` | §14 row 38; §18's frame, grid, columns and rows | — |
| `docs/decisions.md` | step 38's lines | rule 4 |

**No change** under `games/synth-run/service`, `games/synth-run/math`, the platform, the packages
or the slot service. No new dependency.

---

## 3 · ACCEPTANCE — raw output

### a · the control run (before any change)

On the Windows working tree:

```
pack.py: replaced with real art: symbol.10 … symbol.wild (the Dragon Run symbols then in replace/)
verify.py: FAIL — 3 asset(s): fonts/OFL.txt, poppins-bold-64.fnt, poppins-medium-64.fnt  BYTES differs
```

All three are CRLF only — `i/lf w/crlf`, identical once CR is stripped, `git diff` empty: the
Windows checkout's text bytes against `git archive`'s LF (**WINDOWS ENVIRONMENT**, debt 117). Every
image printed nothing — differing area 0. Re-run on a **fresh LF clone of HEAD made inside the
container** (nothing written to the repo):

```
verify.py (against HEAD) → PASS — non-text assets pixel-identical; text assets within their envelopes.
   (no asset printed: differing area 0 for every image, text-bearing included; every JSON/.fnt/.txt byte-identical)
git status (bytes): 16 PNGs rewritten with new bytes and identical pixels — the encoder, as the README says
```

### b · the real run

```
pack.py: replaced with real art: game.bg, game.frame, lobby.hero.synth-run, symbol.10 … symbol.wild
         game.frame ('frame.png', (988, 626)) · resize warnings: 0
verify.py (against HEAD), 40 files walked — the ones that printed:
  games/synth-run/assets/manifest.json          BYTES       differs (not a raster)
  games/synth-run/assets/v1/frame.png           SIZE        dimensions changed
  games/synth-run/assets/v1/frame@2x.png        SIZE        dimensions changed
  games/synth-run/assets/v1/game-bg.jpg         NON-TEXT    area 100.000%  strong 33.5332%  mean 66.2   max 254
  games/synth-run/assets/v1/game-bg@2x.jpg      NON-TEXT    area 100.000%  strong 33.2002%  mean 66.5   max 254
  games/synth-run/assets/v1/hero.png            text OVER   area 100.000%  strong 61.0742%  mean 105.2  max 255
  games/synth-run/assets/v1/hero@2x.png         text OVER   area 100.000%  strong 61.0838%  mean 106.0  max 255
  games/synth-run/assets/v1/symbols-blur.png    text OVER   area  57.428%  strong 39.0753%  mean 89.5   max 255
  games/synth-run/assets/v1/symbols-blur@2x.png text OVER   area  57.401%  strong 39.1030%  mean 89.8   max 255
  games/synth-run/assets/v1/symbols.png         text OVER   area  47.708%  strong 43.8036%  mean 164.9  max 255
  games/synth-run/assets/v1/symbols@2x.png      text OVER   area  47.008%  strong 43.7618%  mean 169.0  max 255
  (+ the same three CRLF-only text files as the control)
```

Every image NOT listed sat at its control value — differing area 0: `shell.png`, `shell@2x.png`,
`topbar-bg(@2x).png`, `bottombar-bg(@2x).png`, `lobby-bg(@2x).jpg`, `jackpot-strip(@2x).png`,
`docs/reference/*`. The atlas JSONs are content-identical (`git diff` empty: same frame rects).
Those files' byte-only rewrites were restored to their committed bytes.

### c · every atlas frame is its intended symbol

Cut by each atlas's OWN JSON rects; nearest source by mean |Δ| over RGBA, by a throwaway script
(not `pack.py`'s code):

```
symbols@2x.png       10/10 · own distance 0.45–1.91 · next 42.5–66.3 · margin ×29.8–×120.4
symbols.png          10/10 · own distance 1.55–2.74 (sources box-downscaled independently) · margin ×19.5–×37.2
symbols-blur@2x.png  10/10 · own 0.39–0.74 against my smear+paste model · margin ×31.0–×98.6
symbols-blur.png     10/10 · own 0.53–1.05 · margin ×26.9–×66.8
VERDICT: every frame is its intended symbol
```

The blur check took three tries — **HARNESS FAULTS**, re-done: comparing blurred frames with sharp
sources does not discriminate; nor did a premultiplied smear; the decisive fix was modelling
`paste(..., mask=im)` onto a transparent atlas, which stores **alpha × alpha / 255**. That is a
real, pre-existing property of `pack.py` (**debt 116**): every semi-transparent pixel in every atlas
is fainter than the art.

### The layout

Broken first — the regenerated 988 × 626 manifest against the old `REEL_FRAME`:

```
Could not load "synth-run"
layout: REEL_FRAME has gone stale against the manifest.
  core/layout.ts says = 936×574
  'game.frame' really is = 988×626
  The grid area is the frame inset by 10px, so it should be 968×606 and core/layout.ts has it as 916×554. …
    at assertReelFrameSize (layoutAudit.ts) · at #boot (GameScreen.ts)
```

Restored — read from the live module in the browser:

```
reelFrame {x:96,y:96,width:988,height:626} · framePadding 36 · gridArea {x:132,y:132,width:916,height:554}
cell 178×180 gap 6 · columnCentres [222,406,590,774,958] · rowCentres [223,409,595] · jackpotStrip: absent
```

So: first column centre 132 + 1 + 89 = **222** (unchanged); first row centre 132 + 1 + 90 = **223**
(was 235). The win boxes are positioned from these centres and move up 12px with them (screenshots).

### The dividers (`frame@2x.png`, frame coordinates, @2x)

```
layout gap centres: 436, 804, 1172, 1540 · cells (74,430) (442,798) (810,1166) (1178,1534) (1546,1902)
window: 97.4% fully transparent (rows 92–1160)
band (alpha ≥ 0.5)   columns      width  centre   gap   offset
  1                  433..442     10px   437.5    436   +1.5 @2x (+0.8 on screen)
  2                  800..809     10px   804.5    804   +0.5 @2x (+0.3)
  3                  1166..1175   10px   1170.5   1172  −1.5 @2x (−0.8)
  4                  1533..1542   10px   1537.5   1540  −2.5 @2x (−1.2)
symbol opaque columns within the 360px sprite: 12..347 (pic1–pic4, wild, a, 9) · k 32..326 · q 28..330 · 10 14..344
overlaps (divider ≥ 0.5 vs symbol alpha ≥ 128): 0 · (divider ≥ 0.1 vs symbol alpha ≥ 1): 0
```

Each band reaches 1–3px past the 12px gap into a cell's edge, but every symbol keeps ≥ 12px @2x of
empty margin, so no divider pixel touches a symbol's opaque pixels.

### 1 · the gates

```
pnpm -r build        every package Done                                         EXIT=0
pnpm lint                                                                       EXIT=0
pnpm test            platform 8/8 · math-engine 58/58 · synth-run-service 3/3    EXIT=0
pnpm math:validate   34 rules checked, all pass.                                EXIT=0
pnpm chars           223 tracked text files · no character nobody can see       EXIT=0
pnpm golden          spin 1f1cf5f8…b984 same · maths d15b7f71…476f same          EXIT=0   ← UNCHANGED from step 37
```

### 2 · native, screenshots (installed Chrome, headless, throwaway profile, DevTools protocol)

`pnpm slot` (later restarted with `$env:SLOT_DEBUG='1'` for the forced win — `*** DEBUG GATE OPEN
***` — and stopped afterwards), `pnpm platform`, `pnpm dev`. Six screenshots at 2360 × 1600 were
sent to the owner:

| shot | what it shows |
|---|---|
| 1 lobby | the name **Synth Run** over the shell's placeholder tile (star, "GAME TITLE / PLACEHOLDER TILE"); **no hero** (§5) |
| 2 game at rest | the frame between the bars; 15 symbols centred in 5 columns; the painted dividers in the gaps |
| 3 spin in flight | the blur variants, FSM `STOPPING` |
| 4–6 forced win `[5,23,26,15,5]` | settled `win 580000 · FORCED`; the win boxes on the right cells, cycling a zig-zag (car · wild · wild · car) and a top-row line (robot · wild · wild); the win box reads 580,000 |

Console: three PixiJS "[Cache] already has key: Poppins-bitmap" warnings (pre-existing).

### 3 · Compose — fresh clone `C:\rfs-fresh-38`, project `rfs-step38`

The clone: `main` at `23a6b10` + this step's diff (18 MB, binary) + the three new `replace/` files;
its changes equal the working tree's (36 entries); `w/mixed` 0. Ports overridden outside the repo
(4601/8081).

```
up --build EXIT=0 (well over 10 minutes; the timer printed 31,724 s — a HARNESS FAULT in my arithmetic)
db healthy · slot healthy · platform · client · config 200 · spin settled · psql: step38-compose | synth-run | t
nginx (sha256, served vs file): manifest.json, symbols(.png/@2x), symbols-blur(.png/@2x), frame(.png/@2x),
  game-bg(.jpg/@2x), hero(.png/@2x) — all 200, all SAME · served manifest: game.frame w 988 h 626
down -v --rmi local
```

### 4 · the Lambda

`git status` under `games/synth-run/service` and `games/synth-run/math`: **0 entries**. The
package is built from those two folders only, so **no redeploy**.

### 6 · line endings and secrets

`git ls-files --eol`: no `w/mixed` (one was introduced in `layout.ts` by a replacement and fixed —
**HARNESS FAULT**). `git grep -n "AKIA"`: only step 36's doc quoting the command.

---

## 4 · THE DEBT LIST

**Added:**

| # | item | who owns it |
|---|---|---|
| **115** | **The jackpot strip has no place on screen** (ruling 6). The placeholder asset stays, unused. | the owner |
| **116** | **`pack.py` packs atlases with `paste(im, box, mask=im)`**, storing alpha²/255: every semi-transparent atlas pixel (symbol edges, the whole blur strip) is fainter than the art. Pre-existing since step 00. | a later step |
| **117** | **`verify.py` on a Windows checkout reports false BYTES failures** for text files (CRLF vs `git archive`'s LF). Run it on an LF clone, as step 38 did. | a later step |
| **118** | **`mock.py` still composes the old frame** at (122, 134) and the old row centres; `docs/reference/mock-*.png` are history and were not regenerated. | a later step |
| **119** | **The hero art is shown nowhere**: the lobby's hero column is empty by the owner's step-04 ruling. | **the owner** |

---

## 5 · THE OPEN QUESTION — the lobby

The brief asked for a lobby screenshot showing **the new hero**. The lobby shows none, and that is
the owner's **step-04 ruling**, not a defect of this step: the hero / MOST POPULAR column stays
empty ("one game cannot be 'most'"), and the game sits in the grid's first tile with the generic
`lobby.tile.placeholder` art (348 × 270, which itself still reads "GAME TITLE / PLACEHOLDER TILE"
under the live name "Synth Run" — the doubled-title risk the brief named is the placeholder's, not
the hero's). Showing the hero means changing `LobbyDomView.ts` and reversing that ruling — not done.

---

## 6 · LEFTOVERS — `git grep -n -i dragon` outside the history docs and `docs/reference`

| where | why it stays |
|---|---|
| ARCHITECTURE.md:7 (the step-37 note), the §13 rows 00/09/11, §14 rows 36 and 37, the line naming `dragon-run-paylines.png` | history / step-37 rename notes |
| ERRATA-design-brief.md, the step-37 entry (4 lines) | step-37 rename note |
| docs/ART-BRIEF.md:13 (the step-37 note), :62 (the step-38 text saying the old placeholders printed names) | dated notes |
| tools/assetgen/README.md:9, :17 | the step-38 and step-37 notes |
| tools/assetgen/manifest.py:14 | the step-38 comment saying what the symbols were |
| games/synth-run/math/paylines.json (provenance naming `dragon-run-paylines.png`) | a history file's name; editing it would move the maths hash |
| games/synth-run/service/test/golden.json (step 37's re-record note) | history |
| paths: `Claude outputs/dragon-run-symbols.png` | **the owner's to decide** (below) |

### `Claude outputs/` — old previews, for the owner to decide (not deleted)

| file | bytes | last commit |
|---|---|---|
| `atlas-verified.png` | 510,747 | 9e074d1 (2026-11-02) |
| `dragon-run-symbols.png` | 741,441 | 9e074d1 |
| `symbol.pic1.png` | 132,606 | 9e074d1 |
| `symbol.pic2.png` | 105,458 | 9e074d1 |
| `symbol.wild.png` | 127,360 | 9e074d1 |

---

## WHAT WAS PROVED

- The container generator reproduces the committed pack exactly (control), and the real run
  changes only the replaced art; the frame's new size passes with no resize warning.
- Every frame of the four new atlases is its intended symbol, by an independent check.
- The layout derives a 916 × 554 grid at (132, 132) from the new frame; the boot refuses the old
  frame size; the dividers sit within 2.5px (@2x) of the gaps and touch no symbol.
- The game plays with the new art natively and in Compose, the forced win's boxes land on the right
  cells, nginx serves the new files byte-for-byte, and the golden did not move.

## WHAT WAS NOT

- **The lobby's hero** — not shown, by the step-04 ruling (§5).
- **The owner's eye**: whether the dividers and the art look right is his (ruling 3, rule 5).
- **The real Lambda** was not called this step (no redeploy was needed, measured).
- **`mock.py` and `docs/reference/`**, **a browser other than Chrome**, **phones**.
- **The shell's art** — still placeholder.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING — PowerShell

Three windows in the repository: `pnpm slot`, `pnpm platform`, `pnpm dev`. Open
**http://localhost:5173**, enter Synth Run, spin.

| try this | what should happen |
|---|---|
| look at the game at rest | the neon frame between the bars, 15 symbols centred in 5 columns, the dividers in the gaps between them |
| spin | the blurred symbols while the reels run |
| a forced win: close `pnpm slot`, then `$env:SLOT_DEBUG='1'; pnpm slot` (close that window afterwards); in the browser console `window.spinSource.debugForceOffsets([5,23,26,15,5])`, then SPIN | 580,000; the win boxes on the robot/car and the two wilds |
| in `client\src\core\layout.ts` set `REEL_FRAME` back to `{ x: 122, y: 134, width: 936, height: 574 }`, reload `/synth-run` | *Could not load "synth-run"* — "REEL_FRAME has gone stale against the manifest". Undo with `git checkout -- client/src/core/layout.ts` only if nothing else of yours is in that file; otherwise put the line back. |
| set `FRAME_PADDING` to 30 | the page refuses to load: GRID_CLOSES ("the derived grid area no longer matches") |
| `pnpm golden` | spin `1f1cf5f8…` same · maths `d15b7f71…` same |

**To change any of this art later:** replace the file in `tools\assetgen\replace\` (named by its
manifest id, at @2x), then regenerate in the container exactly as this step did (the command is in
`tools/assetgen/README.md`'s step-38 note: `pack.py`, `manifest.py`, `verify.py` in
`python:3.11-slim` with `requirements.txt`) — never copy into `games/synth-run/assets/v1/` by hand.

---

## NOT DONE HERE

- No lobby change, no logo, no shell art, no `mock.py`, no Lambda redeploy, nothing committed.
- **Left on this machine:** the clone `C:\rfs-fresh-38`; the images `python:3.11-slim` and
  `rfs-lambda-build:37`; the screenshots and scripts in the session's scratch folder.
