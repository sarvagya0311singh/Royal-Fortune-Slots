> **2026-12-28 · Step 107 · The cover behind the reels.** `reel_cover.py` (new) makes `game.reelCover`, a flat colour
> the size of the reel grid (read from the client's `core/layout.ts`), for the games in its `COVERS`. `pack.py` packs it, unless
> `replace/<game>/game.reelCover.png` exists; `manifest.py` describes it; `webp.py` gains a fifth kind, `exact`; `art_check.py`
> measures every pixel of it. Synth Run has none, and its pack is byte for byte the same.
>
> **2026-12-24 · Step 105 · A second game's own art.** `replace/<game>/` (a FOLDER) holds the sources of a
> game other than Synth Run; the files directly in `replace/` stay the platform's and Synth Run's.
> `pack.py` packs every such folder, then everything else; `pack.py viking-raid` packs that game alone.
> It has no placeholder to fall back on, so a missing picture, a wrong size or an unknown name STOPS it.
> `manifest.py` describes it (its `GAMES` record: the symbols, the licence, the source). `art_check.py
> <game>` (new) asks whether the finished pack is sound and the game's own. `verify.py` covers it too.
> `standins.py` is deleted with the stand-ins it made. The JSON is written with LF on Windows as well.
>
> **2026-12-23 · Step 101 · The pack is WebP.** `webp.py` (new) is the one writer of every sheet and
> loose picture: `pack.py` (and, until step 105, `standins.py`) calls `webp.save(image, path)`, which encodes by KIND (sharp:
> near-lossless; blur, soft, photo: lossy), reads the file back, prints how far it is from its source and
> STOPS the run when that is out of bounds. Two runs in the pinned container give the same bytes. The
> artist's originals in `replace/` stay PNG and JPG. The two bitmap-font sheets (`fonts.py`) stay PNG.
> Old notes below that say `.png` or `.jpg` for a file of the pack describe it before this step.
>
> **2026-12-10 · Step 69 · The slot's splash.** `game.splash` (1180 × 800, JPG, anchored (0, 0)) in Synth
> Run's manifest: `scene.py` draws its placeholder (a dark gradient, no text) LAST, `pack.py` writes
> `splash.jpg` / `splash@2x.jpg` as it writes `game.bg`, and the owner's `replace/game.splash.jpg`
> (2360 × 1600, supplied 2026-12-10) replaces it. Every other output is pixel-identical; only the game's
> manifest changed (14 lines added).
>
> **2026-12-10 · Step 67 · The loading bar.** `chrome.py` gains `loading_bar()`: `ui.loading.track` and
> `ui.loading.fill` (600 × 16), kit 3's level track and fill at this size, drawn after every other
> piece; the other 70 files still come out pixel-identical to `replace/`. `ui.py`'s `KIT_SIZES` adds
> both to `kit3` (with placeholders): 17 → 19 frames, sheet sizes unchanged, the two payline cells
> moved (the packer sorts by height). `shell`, `kit`, `kit2` and `ui-panel` are byte-identical.
>
> **2026-12-04 · Step 65 · The paytable's art.** `pack.py` now ALSO derives `symbol.thumb.*` (120 × 120
> @1x, all ten) from the symbols after the overrides, exactly where the blur is derived, into the
> game's own `symbols-thumb` atlas (the reels' sheets are not repacked). `chrome.py` gains
> `payline_cells()`: `ui.payline.cell` and `ui.payline.cell.on` (18 × 12), drawn after every other
> piece; the other 68 files still come out pixel-identical to `replace/`. `ui.py`'s `KIT_SIZES` adds
> both cells to `kit3` (with placeholders), which grows from 15 to 17 frames; `shell`, `kit`, `kit2`,
> `symbols` and `symbols-blur` are byte-identical.
>
> **2026-12-03 · Step 54 · Kit 3, the chrome's FINAL ART.** `chrome.py` (new, the owner's, verbatim) draws
> every piece of the chrome procedurally; `python chrome.py replace/profile.avatar.default.png <dir>`
> reproduces the 68 files in `replace/` PIXEL for pixel (66 PNGs byte-different: the zlib finding).
> `ui.py`'s `SHELL_STATES` adds the chrome buttons' states to `shell` (with placeholders derived from the
> normal frame); its `KIT_SIZES` adds kit 3's new pieces to a FOURTH atlas `kit3` and a loose `ui.panel`
> (`ui-panel.png`). `pack.py` packs `lobby.playButton*` by prefix (its states were left out of the sheet
> at first; found by the frame check). The spin, PLAY and MOST POPULAR placeholders no longer draw a
> word: those are live text. Every shell id now has final art (no `placeholder-generated` left).
>
> **2026-12-02 · Step 48 · The kit's FINAL ART and a display face.** `replace/` now also holds the
> owner's 36 kit files (@2x, named by id); the control run on an LF clone reproduced step 47's pack
> exactly first. `fonts.py` now ALSO writes `rfs-display-bold.woff2` (Orbitron Bold, subset and
> renamed "RFS Display": the font declares Reserved Font Name "Orbitron"; `fonts-src/README.md`),
> and its glyph sheets are pasted WITHOUT a mask (debt 126 closed, the same fix as step 44's). Any
> run of `fonts.py` rebuilds the Poppins sheets; the committed ones are this toolchain's since step
> 48 (the earlier ones were not reproducible from it). `pack.py` copies `OFL-RFS-Display.txt`
> beside the fonts. The kit art's source record: `docs/art/profile-kit-README.md`.
>
> **2026-12-01 · Step 47 · The platform's popup and button kit (placeholders).** `ui.py`'s
> `build_kit()` draws 36 shell entries (16 ids, their states) at the sizes in its `KIT_SIZES`
> table, which `manifest.py` also reads. The four large plates are LOOSE files
> (`profile-header`, `profile-card-left`, `profile-card-right`, `modal-plate`); the rest is a SECOND
> shell atlas, `kit.png` (2048 × 512; @2x 2048 × 2048), so `shell.png` is not repacked.
> `apply_overrides` takes the kit too: `replace/modal.plate.png` or
> `replace/ui.button.wide.danger.hover.png` lands like any symbol. The table and the rules:
> `docs/ART-BRIEF.md`, "Shell (platform) — the popup and button kit".
>
# The asset system — Royal Fortune Slots / Synth Run

> **2026-11-25 · Step 38 · Synth Run's final art.** `replace/` now holds the owner's @2x files,
> named by manifest id: the ten `symbol.*.png`, `game.bg.jpg`, `game.frame.png` and
> `lobby.hero.synth-run.png` (source and licence in `manifest.py`: ChatGPT image generation from
> prompts written with Claude; used under OpenAI's Terms of Use). `game.frame` is **988 × 626**
> (36px border, dividers painted in) — `scene.py`'s placeholder states the same size, because
> that is what `pack.py` checks a replacement against. The jackpot strip is unplaced (debt). The
> Dragon Run art tooling (`art/` and the Noto Serif TC subset) was DELETED; git history keeps it.
> Run in a `python:3.11-slim` container (no Python 3.11 here): `pack.py`, `manifest.py`,
> `verify.py` — NOT `mock.py`, which writes `docs/reference/` (history). The shell is still
> generated placeholder art.
>
> **2026-11-24 · Step 37 · The game is now Synth Run (`synth-run`).** Paths and ids here were
> renamed (`games/synth-run/assets/`, `lobby.hero.synth-run`, the manifest's `scope`). The art,
> `art/`, `fonts-src/` and the symbols' `source` strings in `manifest.py` were NOT: they described
> the dragon placeholder art then still in use (replaced at step 38). Why: `docs/decisions.md`, step 37.
> This step's manifests were regenerated by `manifest.py` ALONE, in a `python:3.11-slim`
> container (this Windows machine has no Python 3.11): no size changed, so "Never run
> `manifest.py` on its own" (below) did not apply, and `pack.py` was not run — no image was touched.

This document describes the asset system: where the assets live, how they are produced, and how to
replace them. It sits next to the generator (`tools/assetgen/`) that produces them — the code and
its documentation in one place.

Since step 38 the GAME's art (symbols, background, frame, hero) is the owner's final art, entering
through `replace/`; every other asset is still a **placeholder**, drawn programmatically by this
generator. The placeholders are licensed from nowhere; there is nothing to attribute for them. The
placeholders' job is not to look finished — it is to make sure **no step of the build is ever
blocked on art, and that replacing the art is never a code change.**

---

## Where these files live

The pack was moved out of its `assets-pack/` wrapper and into place during the step 00 review.
These are the final locations:

```
client/public/assets/manifest.json      the shell manifest
client/public/assets/v1/…               top bar, bottom bar, lobby chrome
games/synth-run/assets/manifest.json   this game's manifest
games/synth-run/assets/v1/…            symbols, backgrounds, frame, hero art
tools/assetgen/…                        the generator (this folder), so the pack is reproducible
docs/ART-BRIEF.md                       every asset, its exact size, and the replacement rules
docs/reference/mock-game.png            verification mockups (see below)
docs/reference/mock-lobby.png
```

The split follows the ownership map: `games/*/assets/**` belongs to one game (the artist agent's
folder in phase 2), and `client/public/assets/**` is the shell every game shares.

## The rule that makes replacement free

**Nothing is ever loaded by path.** Every sprite in the codebase is fetched by its **manifest id**:

```ts
assets.get('symbol.pic1')     // ✅
assets.get('bar.spin.idle')   // ✅
new Sprite(Texture.from('v1/symbols.png'))   // ❌ never
graphics.roundRect(...)                       // ❌ never, for anything an artist will draw
```

So swapping in real art is: overwrite the PNG, re-run the packer, reload. No file in `src/`
changes, no coordinate moves, nothing to hunt for.

## Replacing one asset

The `replace/` folder is the whole "swap art, no code change" mechanism. The **manifest id** is the
contract; the drawing code just fills it until an artist does.

1. Author the art at its **@2x** size — twice the manifest's `w`/`h`; see `docs/ART-BRIEF.md` — and
   drop it into `tools/assetgen/replace/<manifest-id>.png` (or `.jpg`). The ids are exactly the ones
   in the two `manifest.json` files (e.g. `symbol.wild`, `game.frame`, `lobby.hero.synth-run`).
2. Run the packer from the repo root (see "Regenerating everything"). It picks up everything in
   `replace/`, uses it instead of the placeholder, repacks both atlases and regenerates the @1x
   versions by downscaling.
3. **A wrong-sized file is resized to the expected size, with a warning** naming expected vs actual
   — treat that as "fix the source," not "fine." An **unknown id is reported and ignored**, so a
   typo in the filename silently changes nothing.
4. **Blur variants are derived automatically** from the replaced symbol (`symbol.blur.*` follows
   `symbol.*`). Never author a blur frame by hand.
5. The packer prints which ids it overrode. For each, update its `licence` and `source` in the
   manifest. **An asset with an empty licence field is a launch blocker**, and in phase 2 QA is
   expected to fail on it.

**With `replace/` empty, the generator reproduces the committed assets exactly** — re-run it and
`git status` stays clean. That determinism is the point of the whole setup; do not break it.

Sizes must not change. If a size genuinely has to change, it changes in `core/layout.ts` and the
manifest together, in one step, with a line in `docs/decisions.md`.

## What is in the pack

| | count |
|---|---|
| Symbols (`PIC1–4`, `A K Q 10 9`, `WILD`) | 10 |
| Pre-rendered motion-blur variants of the same | 10 |
| Shell UI — top bar, bottom bar, lobby chrome | 29 |
| Backgrounds, frame, hero, jackpot strip | 7 |

Each exists at **@1x and @2x**. Symbols and UI are packed into texture atlases
(TexturePacker JSON hash format, which Pixi reads directly); large single images are loose files.

## Two things to notice in the mockups

`docs/reference/mock-game.png` and `docs/reference/mock-lobby.png` are the pack composed at the **real** layout coordinates —
1180 × 800, top bar at (0,0), reel frame 936 × 574 at (94,134), column centres 194 / 378 / 562 /
746 / 930, row centres 235 / 421 / 607, bottom bar at (0,722). They are proof the sizes fit,
not a design.

The reels in `docs/reference/mock-game.png` are the real `games/synth-run/math/reelStrips.json` at
offsets `[5,4,7,6,2]`, so you can trace every symbol on screen by hand in the strip file. That is exactly the acceptance test for
build step 13 — and it only works because **every placeholder symbol carries its own name**.
When real art arrives, the names go with the placeholders.

## The toolchain is three things, not two

Reproducing this pack byte for byte needs all three pinned. Two of them were pinned from the
start; the third was found missing at step 03.

1. **Python 3.11+.** macOS ships 3.9 — do not install into the system Python.
2. **Pillow and NumPy, at exact versions** (`requirements.txt`). Not floors: a different Pillow
   encodes JPEG and resamples LANCZOS differently, which would make regeneration produce
   different bytes for the same input and break the "re-run → `git status` clean" check.
3. **The three font faces** — `tools/assetgen/fonts-src/`. **See that directory's README for
   provenance and SHA-256.**

### Why the faces are committed rather than installed

The generator used to load them from `/usr/share/fonts/truetype/google-fonts/` and
`/usr/share/fonts/truetype/dejavu/`: absolute Linux paths, at whatever version the host distro's
font packages carried. That made the pins in (2) a guarantee this generator could not honour —
every pin green, and the actual pixels coming from an uncontrolled input. Different glyph rasters,
different atlas packing, a different `.fnt` with different metrics, and **nothing anywhere would
have said so**. A guarantee that fails silently is worse than an obvious failure.

Vendoring is not the macOS workaround it looks like. It is what makes (1) and (2) mean anything.

| File | Source | Version | SHA-256 (first 16) |
|---|---|---|---|
| `Poppins-Bold.ttf` | google/fonts `ofl/poppins` @ `8b0a1d0` | 4.004 | `983676516167748b…` |
| `Poppins-Medium.ttf` | google/fonts `ofl/poppins` @ `8b0a1d0` | 4.004 | `90373e7d838d3246…` |
| `DejaVuSerif-Bold.ttf` | dejavu-fonts release `version_2_37` | 2.37 | `c47b5527bcdc8dcf…` |

Full hashes, links and the licence analysis (including why Poppins' lack of a Reserved Font Name
matters to the `.woff2` subsets) are in `fonts-src/README.md`. A missing face fails with a message
naming the file and pointing there — never Pillow's bare `OSError: cannot open resource`.

### Setting up

```bash
uv python install 3.11
uv venv --python 3.11
uv pip install -r tools/assetgen/requirements.txt
```

`uv` installs a standalone CPython into its own directory and touches no system Python. A
`python3.11 -m venv` works equally well if 3.11 is already present. Either way the venv lives at
the repo root (`.venv/`, gitignored) and the commands below use `.venv/bin/python`.

## Regenerating everything

Run from the repo root, using the venv's Python, **in this order**:

```bash
.venv/bin/python tools/assetgen/pack.py
.venv/bin/python tools/assetgen/manifest.py
.venv/bin/python tools/assetgen/mock.py
```

### Then verify

```bash
.venv/bin/python tools/assetgen/verify.py
```

Compares the regenerated tree against the committed assets. **Not `git status`** — that answers
"did the bytes change", and the question is "did the picture change". Step 03 measured twelve
assets coming back byte-different and pixel-identical on a correct run, because this machine's
Pillow links zlib-ng. Non-text assets must be pixel-identical; text-bearing ones have a measured
per-asset envelope. `--against <commit>` compares to any commit. Its header explains the metrics
and the two RGBA comparison traps.

### `client/public/assets/v1/fonts/OFL.txt` is GENERATED — do not delete it

`pack.py` copies it there on every run. That directory is where Poppins is actually
redistributed — the `.woff2` are subsets and the `.fnt` pairs rasterisations, both OFL "Modified
Versions" — and clause 2 requires the licence to travel with them. It lives in `pack.py` rather
than `fonts.py`, which writes the font files themselves, because `fonts.py` needs `fontTools`
(not in `requirements.txt`) and runs only when the character set changes.

### Never run `manifest.py` on its own

`pack.py` draws and packs the atlases; `manifest.py` only writes JSON *describing* them. Run alone
after a size change, it emits a manifest declaring — say — a 348 × 270 tile over an atlas still
packed at 290 × 195. **That is art lying about itself**, and every consumer downstream believes
it: the client sizes an element from the manifest, positions it from the layout, and draws the
wrong frame rectangle out of the sheet. Nothing errors. The `manifest.py`-only shortcut is
tempting exactly when a size has changed, which is exactly when it is most damaging.

The scripts derive every path from their own location, so they write **straight into the repo** —
`client/public/assets/`, `games/synth-run/assets/` and `docs/reference/`. There is no staging
folder any more.

`kit.py` holds the drawing primitives (gradients, bevelled metal rings, speculars, glows) and the
path constants the others share; `symbols.py`, `ui.py` and `scene.py` draw the three families;
`pack.py` packs and writes both scales; `manifest.py` writes the two manifests; `mock.py` composes
the verification screens. Run on their own, `symbols.py`/`ui.py`/`scene.py` also drop contact
sheets in `tools/assetgen/preview/` — scratch output, gitignored.
