# Step 51 — Kit 2's art into the pipeline (no feature code)

**§14 row 51** (unit 2 of the run 50–53, from the owner's brief): *"Kit 2's 32 ids in the shell
pack, with placeholders; the owner's 31 files and the new 1760 × 1260 burst through `replace/`;
only the new ids change; zero resize warnings."*

**Branch:** `dev`, committed as "Step 51: kit 2's art into the pipeline". **Not pushed; `main`
untouched.** The generator ran in `python:3.11-slim` with the pinned Pillow 12.2.0 and NumPy 2.4.4,
on an LF clone (step 38's method).

**No client code changed.** The ids exist in the manifest; step 52 is the first to draw them, and
loads the `kit2` atlas then.

---

## 1 · THE SOURCES, RE-VERIFIED (not trusting the architect's list)

```
final kit 2: 32 files · missing [] · beyond the 31 ['ui.levelup.burst'] (kit 2's own burst: NOT used)
every one of the 31: exact @2x size, RGBA, 0 size/mode mismatches
  icons, glow, choice ring: edge alpha max 0
  profile / thumb / top-bar avatars: alpha outside the circle max 0
  ui.avatar.choice (3 states): hole (r < 68 @2x) alpha max 0
  topbar.balance.glow: the 500 x 104 opening transparent (row 92: clear from x 40 to 539; column 290: clear from y 40 to 143;
    a capsule mask 1 px inside the boundary: alpha max 0 — the 46 non-zero pixels sit ON its antialiased edge)
  choice hover / selected: solid outline (alpha >= 200) differs from normal by 0 px · a 1 px shift gives 548
the NEW burst (burst update 1760x1260): (1760, 1260) RGBA · alpha within 20 px of the edges max 0 ·
  inside the central ellipse (a = 440, b = 315) max 0 · visible pixels OUTSIDE the plate's area: 192,945
```

## 2 · THE IDS, AND WHERE THEY LIVE

All 32 ids are in the **shell** pack (platform UI, nothing under `games/`), in `ui.py`'s `KIT_SIZES`,
which `manifest.py` reads. Each has a generated placeholder, so a missing `replace/` file always has
a correctly sized stand-in (distinct hues for the eight avatars, a ring per state, rays for the
burst, no words).

**DECIDED WITHOUT THE OWNER, by the brief's criteria:**
- **A THIRD shell atlas, `kit2`, for 31 frames.** Adding them to `kit` would repack it and move
  every one of step 48's frames, against "every other asset stays at its control value". `kit2` is
  2048 × 256 at @1x and 2048 × 1024 at @2x: within the 2048 width. Its image is fetched only when a
  frame is painted, so the lobby's first load does not pay for it.
- **The burst is LOOSE** (`levelup-burst.png`, 880 × 630 / 1760 × 1260). It is the size of a quarter
  of the @2x atlas on its own, and is seen only behind the level-up popup.
- **Both pass through `apply_overrides`**, as kit 1 does (`*more` now takes `kit2`).

## 3 · CONTROL FIRST, THEN THE ART

```
1 · CONTROL (LF clone of 0a36284, the committed generator): resize warnings 0 · verify.py PASS · JSON byte-identical
    (6 background/jackpot PNGs rewritten with identical pixels: step 03's zlib finding)
2 · this step's generator, kit 2 as PLACEHOLDERS: resize warnings 0 · verify.py: only manifest.json differs
    (32 new entries); every existing raster pixel-identical; new: kit2.png/.json (@1x, @2x), levelup-burst.png (@1x, @2x)
3 · the 31 kit-2 files + the NEW burst in replace/ (81 files in all): resize warnings 0 ·
    verify.py: still only manifest.json outside the envelope · kit2.png, kit2@2x.png, levelup-burst.png and @2x
    changed from the placeholder run · kit2.json and kit2@2x.json SAME (same geometry) · kit.png untouched
```

## 4 · SOURCE AND LICENCE (`manifest.py`)

- **Kit 2's 31:** *"ChatGPT image generation (OpenAI), model '6 luna medium', 2 December 2026, with
  kit 1 as style references; processed by the art chat's own Python; supplied by the owner
  2026-12-02"*. The licence is kit 1's.
- **`ui.levelup.burst`:** *"drawn procedurally by the art chat's own Python (Pillow, NumPy), no
  image model, no third-party content; supplied by the owner 2026-12-02"*. Licence: *"original work
  of this project"*.
- **Records:** kit 2's README is kept at `docs/art/kit2-README.md`, with a note on why the burst was
  replaced (the 1120 × 800 one hid behind `modal.plate`). The table is in `docs/ART-BRIEF.md`'s SHELL
  section.

## 5 · THE PROOF

```
32 kit-2 ids · 64 images checked (@1x and @2x) · size or pixel mismatches: 0 · worst channel delta 0
   (@2x: the atlas frame cut by its own JSON rect = the source; @1x: = the source downscaled here, independently,
    with LANCZOS; all four channels as integers — no getbbox(), no convert('L'))
able to fail: frame profile.avatar.01 vs source profile.avatar.02 → max delta 255, 59,857 pixels
build, lint, test (7, 8, 58, 3), math:validate, chars, golden (spin 1f1cf5f8…b984, maths d15b7f71…476f: same) · no w/mixed · no secret
```

## WHAT CHANGED

| file | new / changed | what, and why |
|---|---|---|
| `tools/assetgen/replace/` (32 PNGs) | new | the owner's art: kit 2's 31 and the new burst |
| `client/public/assets/v1/kit2*.png/.json`, `levelup-burst*.png` | new (generated) | the `kit2` atlas and the loose burst |
| `client/public/assets/manifest.json` | changed (generated) | 32 new entries (shell assets 65 → 97) |
| `tools/assetgen/ui.py` | changed | kit 2's ids in `KIT_SIZES`; `CHOICE_STATES`; `build_kit2` (the placeholders); `build_kit` returns three |
| `tools/assetgen/pack.py` | changed | writes the `kit2` atlas; `apply_overrides` takes it |
| `tools/assetgen/manifest.py` | changed | the `kit2` atlas; kit 2's and the burst's source and licence |
| `docs/art/kit2-README.md` | new | kit 2's source record, with the burst note |
| `docs/ART-BRIEF.md` · `ARCHITECTURE.md` §14 · `docs/decisions.md` | changed | the table · row 51 · step 51's lines |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

The generator, in Docker, from the repository root:

```powershell
docker run --rm -v "${PWD}:/repo" -w /repo python:3.11-slim sh -c "pip install -q pillow==12.2.0 numpy==2.4.4 && python tools/assetgen/pack.py && python tools/assetgen/manifest.py"
```

Afterwards `git checkout --` the six background/jackpot PNGs and any JSON with unchanged content
(step 03's zlib finding).

| try this | what should happen |
|---|---|
| the generator as above | `kit2 atlas {'@1x': ('kit2.png', (2048, 256), 31) …}`; no `!!` line; `git status` shows nothing new |
| **break it:** `Rename-Item tools\assetgen\replace\profile.avatar.03.png x.png`, run the generator | it still runs; avatar 03 becomes the placeholder (a magenta disc with a person glyph). Rename it back and run again |
| **break it:** save any 100 × 100 PNG as `tools\assetgen\replace\ui.icon.levelup.png`, run | `!! ui.icon.levelup: expected 192x176 (@2x), got 100x100 — resizing`. `git checkout -- tools/assetgen/replace` |
| open `client\public\assets\v1\kit2@2x.png` | the eight avatars, their thumbs and top-bar sizes, the three rings, three icons and the glow, one sheet |
