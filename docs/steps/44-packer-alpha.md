# Step 44 — The packer keeps the art's transparency exactly (debt 116)

**§14 row 44** (added by this step): *"`pack.py`'s `shelf_pack` pastes each frame onto the empty
atlas WITHOUT a mask, so a frame cut back out of an atlas equals its source in all four channels;
the six atlases regenerated; `verify.py`'s six stale text baselines removed (those images hold no
rendered text since step 38), re-measured across two CPU architectures."* Done-when: ***"Before the
fix every atlas frame differs from its source (max alpha error per atlas shown); after it, every
frame of every atlas equals its source exactly; every atlas JSON is byte-identical; the regenerated
pack reproduces under the new `verify.py`."***

**Unit 4 of the run of steps 41–44.** **Branch:** `dev`, committed as "Step 44: …"; not pushed.
**Measured on:** `python:3.11-slim` (Python 3.11.18, Pillow 12.2.0, NumPy 2.4.4 — the pinned
requirements) on x86_64, and the same image on **aarch64** (Docker's emulation), each on a fresh
LF clone made inside the container from `dev` at `9a3601c`. Screenshots: a local stack (slot :4730,
platform :4731 in memory, Vite :5182) in the in-app browser.

---

## 1 · THE DEFECT, AND THE OLD LINE (rule 3)

```python
for name, im, px, py in place: atlas.paste(im, (px, py), im)      # until step 44
for name, im, px, py in place: atlas.paste(im, (px, py))          # step 44
```

Pasting an image **with itself as the mask** tells Pillow to blend it onto what is already there:
each output channel is `im × a/255 + sheet × (1 − a/255)`. The sheet is fully transparent black, so
**alpha became a²/255 and colour was darkened by a/255.** A pixel at half opacity (a = 128) was
stored at 64; its colour at half brightness. Fully opaque and fully transparent pixels were
unharmed, so the symbols looked right at a glance — but every soft edge, glow and the whole motion
blur strip was fainter and darker than the art. Frames never overlap (`pad = 4`) and the sheet is
empty, so there is nothing to blend with: **a plain paste copies the pixels, which is the whole job.**
What would have kept breaking otherwise: every regeneration, every new piece of art.

## 2 · DECIDED WITHOUT THE OWNER

| # | decision | reasoning | to reverse |
|---|---|---|---|
| D44-1 | **The fix is the mask argument removed — nothing else** | the smallest change; the frame rects, sizes and JSON are untouched (measured: byte-identical) | put `, im` back |
| D44-2 | **The six `symbols*` / `hero*` entries are REMOVED from `verify.py`'s `BASELINE`** (old values kept in a comment) — they become exact-identity assets | they were step 03's cross-platform envelopes for placeholder art with rendered TEXT; since step 38 those images are the owner's art with no text; measured here: x86_64 vs aarch64, every image identical | restore the six lines |
| D44-3 | **The shell atlases stay "no baseline"** though this regeneration measured 0 across x86_64/aarch64 | they DO hold rendered text, and the platform whose text differs (macOS, step 03) cannot run here; a Linux-vs-Linux 0 is not that measurement | set them once a macOS run exists |
| D44-4 | **`fonts.py`'s glyph sheets — the same self-masked paste — are NOT changed** (debt 126) | the brief's scope is `pack.py`; `fonts.py` needs fontTools and regenerates the font atlases, a separate measurement | apply the same one-word fix there |
| D44-5 | **Only the six atlases whose pixels changed were copied into the repo**; byte-only rewrites of untouched files were not | step 38's rule: the diff holds real changes only | — |

## 3 · THE PROOFS — raw output

The checker (`check44.py`, outside the repo) cuts every frame out of each atlas by its JSON rect and
compares it with a source it builds itself, **all four channels as integers** (never `getbbox()`,
never `convert('L')`): the owner's `replace/symbol.*.png` at @2x; the same image downscaled by the
checker (LANCZOS, half size) for @1x; `motion_blur` (copied verbatim) of that source for the blur
strips; the shell's placeholders regenerated directly with `ui.build()` / `scene.build()`.
`max dRGB` counts only pixels the source shows (alpha > 0).

### BEFORE the fix (x86_64) — and the control

```
clone at 9a3601c · Python 3.11.18 · x86_64 · Pillow 12.2.0 · NumPy 2.4.4
verify.py (the regeneration against the clone's HEAD): PASS — the generator reproduces the committed pack
atlas            frames  exact  max dA  max dRGB (a>0)  mean dA (a>0)  px 0<a<255
symbols@2x           10      0      64             254           2.86     662,223
symbols              10      0      64             254           3.32     168,993
symbols-blur@2x      10      0      64              95          39.11   1,106,220
symbols-blur         10      0      64             254          38.93     278,060
shell@2x             26      3      64             254           4.74      81,332
shell                26      0      64             254           5.02      26,965
WORST channel error across every frame: 254
```

**Max alpha error 64 in every atlas** — exactly `a − a²/255` at a = 128. The blur strips, which are
almost all semi-transparent, sat **39 alpha levels** fainter on average. (Three shell@2x frames
were exact: art with no semi-transparent pixel.)

### AFTER the fix (x86_64)

```
atlas            frames  exact  max dA  max dRGB (a>0)  mean dA (a>0)  px 0<a<255
symbols@2x           10     10       0               0           0.00     662,223
symbols              10     10       0               0           0.00     168,993
symbols-blur@2x      10     10       0               0           0.00   1,106,220
symbols-blur         10     10       0               0           0.00     278,060
shell@2x             26     26       0               0           0.00      81,332
shell                26     26       0               0           0.00      26,965
WORST channel error across every frame: 0
```

**Tolerance stated: 0.** All 112 frames equal their sources in R, G, B and A.

### What moved — `verify.py` (the fixed regeneration against the pre-fix commit)

```
client/public/assets/v1/shell.png             NO BASE    area  2.572%  strong 1.4720%  mean 75.6  max 254
client/public/assets/v1/shell@2x.png          NO BASE    area  3.878%  strong 2.6197%  mean 88.7  max 254
games/synth-run/assets/v1/symbols-blur.png    text OVER  area 53.036%  strong 0.0803%  mean 39.8  max 254
games/synth-run/assets/v1/symbols-blur@2x.png text OVER  area 52.907%  strong 0.1786%  mean 39.8  max 95
games/synth-run/assets/v1/symbols.png         text OVER  area 32.469%  strong 1.0229%  mean 8.1   max 254
games/synth-run/assets/v1/symbols@2x.png      text OVER  area 31.641%  strong 0.5631%  mean 5.3   max 254
(every other image: area 0; every JSON / .fnt / .txt: byte-identical — no BYTES line)
```

**The PNGs that changed: exactly these six.** Every atlas JSON, both manifests, `hero`, `frame`,
the backgrounds and the font atlases are unchanged — **no client change**.

### Re-measuring the baselines: aarch64

```
clone at 9a3601c · Python 3.11.18 · aarch64 · Pillow 12.2.0 · NumPy 2.4.4   (453 s under emulation)
frames against sources: 112 / 112 exact, worst 0
x86_64 pack vs aarch64 pack, verify.py's metric, every file:
  every image (22 PNG/JPG, the six atlases and the hero included): area 0.0000% · max 0
  every non-image: byte-identical
```

### The committed state reproduces

A fresh LF clone with this step's eight files applied and committed (inside the container), then
`pack.py` and the NEW `verify.py` against that commit: **PASS — non-text assets pixel-identical.**
(**Harness fault, recorded:** the first attempt's patch was written by PowerShell's `>` as UTF-16,
`git apply` refused it, and the unpatched clone's PASS meant nothing; re-done with
`git diff --output`, and the script stops on any failure.)

### Screenshots (in-app browser, 800 × 600 view; sent to the owner, not committed)

| | before (pre-fix atlases) | after |
|---|---|---|
| at rest | `1-before-rest.jpg`, zoom `2-before-rest-zoom.png` | `4-after-rest.jpg`, zoom `5-after-rest-zoom.png` |
| mid-spin (0.6 s after SPIN) | `3-before-midspin.jpg` — the blur strips dim and grey | `6-after-midspin.jpg` — the blur strips at the art's colour |

The browser was served the new files (`symbols-blur@2x.png` served 2,066,820 B = the new file;
the pre-fix one is 1,788,028 B). At rest the difference is in the soft edges and glows; mid-spin
it is the whole strip.

### The gates

```
pnpm -r build · lint · test · math:validate (34 rules) · chars (232 files) — all EXIT=0
golden: spin 1f1cf5f8…b984 same · maths d15b7f71…476f same · no w/mixed
```

## 4 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `docs/steps/44-packer-alpha.md` | This document. |

### Changed files

| file | what changed | why — and what would break otherwise |
|---|---|---|
| `tools/assetgen/pack.py` | `shelf_pack` pastes without a mask; the old line and the arithmetic in a comment | every semi-transparent pixel was stored fainter and darker (debt 116) |
| `tools/assetgen/verify.py` | six `BASELINE` lines removed (kept in a comment with why); the shell note says what was and was not measured | the six described text that is no longer in those images; with them, the atlases' real change would be read against an envelope for something else |
| `games/synth-run/assets/v1/symbols.png`, `symbols@2x.png`, `symbols-blur.png`, `symbols-blur@2x.png` | regenerated | the fix |
| `client/public/assets/v1/shell.png`, `shell@2x.png` | regenerated | the fix |
| `ARCHITECTURE.md` | §14 row 44 | rule |
| `docs/decisions.md` | step 44's lines | rule 4 |

## 5 · THE DEBT LIST

**Closed:** **116** — every atlas frame equals its source exactly.

**Added:**

| # | item | who owns it |
|---|---|---|
| **126** | **`fonts.py` builds the bitmap-font glyph sheets with the same self-masked paste** (`sheet.paste(g['img'], (x, y), g['img'])`), so antialiased glyph edges are fainter too. Not changed: `fonts.py` needs fontTools and its own measurement. | a later step |

Still open: **117** (`verify.py` on a Windows checkout reports CRLF-only BYTES failures — this step
ran it on LF clones only).

## WHAT WAS PROVED

- The defect, measured frame by frame: alpha off by up to 64 in every atlas, colour by up to 254;
  the blur strips ~39 levels faint.
- After the fix every frame equals its source exactly, on x86_64 and on aarch64, and the two
  architectures' packs are pixel-identical.
- Exactly six PNGs changed; every JSON is byte-identical; the committed pack reproduces under the
  new `verify.py`.

## WHAT WAS NOT

- **macOS** — the platform whose text rendering differs; the shell's baseline still waits for it.
- **The owner's eye** on the edges and the spinning strips (rule 5).
- **The fonts' glyph sheets** (debt 126).

## WHAT TO RUN, AND WHAT TO TRY BREAKING

`pnpm slot`, `pnpm platform`, `pnpm dev`; open the game.

| try this | what should happen |
|---|---|
| press SPIN and watch the reels while they spin | the motion-blurred symbols are as bright as the symbols themselves (before: noticeably dimmer and greyer) |
| look closely at a symbol's glowing edge at rest | the glow fades smoothly into the background instead of stopping short |
| in `pack.py`, put `, im` back at the end of the paste line and regenerate (README: `python:3.11-slim`) | `verify.py` against HEAD flags the six atlases again |
