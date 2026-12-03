# Step 65 — The paytable's art: symbol thumbs and payline cells

**§14 row 65**, unit 2 of the run 64–66 (the paytable's content), built from the owner's brief and
rulings R1–R5 (2026-12-03). **Art only: no client, server, contract or maths change.**

**Branch:** `dev`, committed as "Step 65: the paytable's art". **Not pushed; `main` untouched.**

**Measured on:** the owner's Windows PC (Windows 11, Docker Desktop 29.9.3), the asset container
`rfs-assetgen:50` (python 3.11.18, Pillow 12.2.0, NumPy 2.4.4: the pinned `requirements.txt`), on an LF
clone of `035bae0` in the session's scratch folder. Node 22.17.1 for the repository's checks.

---

## 1 · CONTROL FIRST

```
LF clone of 035bae0 (core.autocrlf=false: 305 w/lf, 209 -text), in the container:
pack.py → manifest.py → verify.py:  PASS · every JSON byte-identical · no "!!" line
    git status: only jackpot-strip.png and jackpot-strip@2x.png, bytes only (step 03's zlib finding;
    verify.py found their pixels identical)
```

The committed pack is reproducible from `replace/` as it was, so anything that changes after this
is this step's.

## 2 · WHAT WAS MADE

**Symbol thumbs — `symbol.thumb.<id>`, all ten (the wild included: RULES shows it).** `pack.py` derives
them right beside the blur, from the symbols AFTER the overrides: the @2x art (360 × 360) scaled to
240 × 240 (LANCZOS), and `write_atlas` halves that to 120 × 120 for @1x, as it does every sheet. Their
own atlas, `symbols-thumb` (@1x 2048 × 128, @2x 2048 × 512, 10 frames each), so `symbols` and
`symbols-blur` are not repacked. In the game's manifest, anchored top-left (the paytable places them
by their corner), with the symbols' licence and source and the note "the paytable's picture of a
symbol; derived from the symbol by pack.py, never drawn by hand". Replacing a symbol replaces its
thumb, as it replaces its blur.

**Payline cells — `ui.payline.cell`, `ui.payline.cell.on`, 18 × 12.** `chrome.py`'s new
`payline_cells()`, in kit 3's style from its STYLE block, called after every other piece:

- `ui.payline.cell`: kit 3's dark glass (`GLASS_TOP` → `GLASS_BOT`, body 0.85), a faint neutral rim
  (alpha 0.22, 1 px), no sheen (at 12 px tall the sheen's hairline reads as noise);
- `ui.payline.cell.on`: the SAME rounded shape (1 px in from every edge, radius 3), filled with the
  accent gradient magenta → violet → cyan across the cell, a light from the top, an inner light, and
  a slight outer glow drawn with `glow_out`, which fades to nothing before the canvas edge (measured:
  the brightest pixel on the canvas border has alpha 1/255).

**One shape for both**, as every state of a kit-3 button shares its geometry, so a lit cell sits
exactly where an unlit one would. Two ids rather than a state, like `ui.toggle.off` / `.on`: a line's
cell is on or off, it is not a pointer state. `.on` is not a suffix `kit_base` strips, so each is its
own base id in `ui.py`'s `KIT_SIZES` (`kit3`), with a placeholder in `build_kit3` (an inset box; the
lit one filled cyan) for when `replace/` lacks the file. **Only the 2 new files were copied into
`replace/`.** Licence "original work of this project", as kit 3's; the source names `chrome.py` as
kit 3's does, but says step 65 added them on 2026-12-04 (D65-2).

Seen at 4× as line 4 (`[0,1,2,1,0]`), on the well's colour: a clear zig-zag of lit cells among dark
ones. That preview was scratch output and is not committed; the real diagrams are step 66's
screenshots.

## 3 · THE PROOFS

```
chrome.py replace/profile.avatar.default.png <tmp>  →  71 outputs (68 + the optional plate + 2 new)
    the other 68: 68 PIXEL-identical to replace/ (decoded RGBA, worst channel delta 0); 2 byte-identical
    able to fail: bar.info.hover's pixels under bar.info's name → "DIFF bar.info.png: worst delta 46,
        6326 pixels", exit 1 (step 54's own number)
    new: ui.payline.cell.png, ui.payline.cell.on.png (36 × 24 each)

pack.py (LF clone, container): no "!!" line (no size warning, no unknown id)
    replaced with real art: … ui.payline.cell, ui.payline.cell.on …
    thumb atlas {'@1x': ('symbols-thumb.png', (2048, 128), 10), '@2x': ('symbols-thumb@2x.png', (2048, 512), 10)}
      new ids: symbol.thumb.pic1 (PIC1) … symbol.thumb.9 (9)   — all ten
    kit3 atlas  15 → 17 frames, sheet sizes unchanged (@1x 2048 × 512, @2x 2048 × 1024)
manifest.py: game assets 24 → 34, shell assets 136 → 138

verify.py: outside the envelope ONLY what this step meant to change — both manifests, kit3 (.png,
    @2x.png, .json, @2x.json); new: symbols-thumb (4 files)
BYTE-IDENTICAL to HEAD (sha256): shell, kit, kit2 (png and json, both lanes), symbols, symbols-blur
    (both lanes), ui-panel (both lanes)
every JSON change is pure ADDITION (kit3.json +48 lines, 0 removed): no existing kit3 frame moved

frames cut back out of the sheets (decoded RGBA):
    kit3: 34 frames (17 × 2 lanes) = source (@2x) / source halved (@1x): worst delta 0
    symbols-thumb: 20 frames = the symbol's replace/ art at 240 (@2x) / halved (@1x): worst delta 0
    able to fail: each thumb against the NEXT symbol's art → 20 mismatches, worst delta 255
every manifest atlas entry resolves to a frame of its size: shell 258, game 60, 0 bad
```

## 4 · DECIDED WITHOUT THE OWNER

| # | decision | why | to reverse |
|---|---|---|---|
| D65-1 | The thumbs are anchored TOP-LEFT (the symbols are centred) | the paytable is DOM and places them by their corner in `core/layout.ts`, as every kit piece is | the anchor in `manifest.py` |
| D65-2 | The cells' manifest SOURCE is kit 3's words with "added to chrome.py in kit 3's style by step 65, 2026-12-04" in place of "supplied by the owner 2026-12-03"; the licence is kit 3's, unchanged | the brief says "licence and source as kit 3's"; kit 3's source line states a date and a supplier that are false for these two files | use `CHROME_SRC` for them |
| D65-3 | `manifest.py` was run a SECOND time ALONE, after D65-2 | only two source strings changed, no size; the README's warning is about a manifest that disagrees with the sheets' sizes | — |
| D65-4 | Thumbs scaled from the @2x art straight to 240, then halved to 120 | it is `write_atlas`'s rule for every sheet: @1x is always the @2x frame halved | derive @1x from the 360 art directly |
| D65-5 | The cells have no sheen; the lit cell's outer glow is 0.55 × `glow_out(d, 1.2 px)` | at 12 px tall a sheen hairline reads as noise; a stronger glow would bleed into the 2 px gap | the numbers in `payline_cells()` |

## 5 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` (typechecks) | pass |
| `pnpm lint` (chars, covers, eslint) | pass |
| `pnpm test` (contracts 7, math-engine 58, platform 10, client 7, slot service 8) | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** (no maths changed) |
| no `w/mixed` · no secret | yes |

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `games/synth-run/assets/v1/symbols-thumb.png`, `@2x.png`, `.json`, `@2x.json` | **The paytable's pictures of the ten symbols**, a sheet of their own. Generated by `pack.py`; today nothing draws them; step 66's PAYS and RULES pages will. Their own sheet so the reels' sheets never move for a screen the reels do not use. |
| `tools/assetgen/replace/ui.payline.cell.png`, `ui.payline.cell.on.png` | **The two payline cells at @2x**, `chrome.py`'s output, entering the pack through `replace/` like the rest of kit 3. Step 66's LINES page will place 15 of them per line. |
| `docs/steps/65-paytable-art.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `tools/assetgen/chrome.py` | `payline_cells()`, called last in `__main__` | no cells to draw a line with (R5 forbids drawing them in code) |
| `tools/assetgen/ui.py` | the two cells in `KIT_SIZES` (`kit3`) and their placeholders in `build_kit3` | `apply_overrides` would report them as unknown ids and ignore them; `build_kit`'s count assertion would fail without placeholders |
| `tools/assetgen/pack.py` | derives the thumbs after the overrides; writes `symbols-thumb`; prints the new ids | — |
| `tools/assetgen/manifest.py` | the `symbols-thumb` atlas and its ten entries; the cells' notes and source (D65-2) | the client could not name a thumb or a cell by id |
| `client/public/assets/manifest.json`, `v1/kit3.*` · `games/synth-run/assets/manifest.json` | regenerated (additions only) | — |
| `docs/art/kit3-README.md` · `docs/ART-BRIEF.md` · `tools/assetgen/README.md` | the two cells; the thumbs; the step's note | the asset documents would not list every asset |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 65 · step 65's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root, Docker Desktop running.

| try this | what should happen |
|---|---|
| `docker run --rm -v "${PWD}:/repo" -w /repo/tools/assetgen rfs-assetgen:50 sh -c "python chrome.py replace/profile.avatar.default.png /tmp/k3 && ls /tmp/k3 \| wc -l"` | `71 files` and `71` |
| open `games\synth-run\assets\v1\symbols-thumb@2x.png` | the ten symbols, small, the wild among them |
| open `tools\assetgen\replace\ui.payline.cell.on.png` and zoom in | a tiny magenta → cyan pill with a soft glow that stops before the edge |
| **break it:** move `tools\assetgen\replace\ui.payline.cell.on.png` out of the folder, then `docker run --rm -v "${PWD}:/repo" -w /repo rfs-assetgen:50 python tools/assetgen/pack.py` | `ui.payline.cell.on` is no longer in "replaced with real art", and `client\public\assets\v1\kit3@2x.png` now holds the flat cyan placeholder. Put the file back, re-run the same command, and `git status` shows kit3 clean again (or bytes only) |
| **break it:** in `tools\assetgen\pack.py` change `THUMB = 120` to `THUMB = 100` and run the same command | `git diff games\synth-run\assets\v1\symbols-thumb.json` shows every frame `"w": 100` while the manifest still says 120: the art lying about itself, which step 66's page would show as cut-off pictures. Undo it and re-run |
| **break it:** in `tools\assetgen\chrome.py` change the cell's `rim_a=0.22` to `0.6` and re-run `chrome.py` | still 68 of 68 identical (the cells touch nothing else); only `ui.payline.cell` changes. Undo it |
