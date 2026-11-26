# The Dragon Run art pass (commit `9e074d1`, 2026-11-02) — HISTORY

> **SUPERSEDED BY STEP 38.** Everything this pass added to the game was replaced by the owner's
> final Synth Run art at step 38, and its tooling was deleted there (owner's ruling 4). This record
> exists because the pass itself was never written down when it happened. **Written after the fact,
> on 2026-11-26, in the maintenance pass after step 44, from the commit alone** — nothing below is
> remembered; each line says where it comes from.

## What it was

A **maintenance pass, not a numbered step** — which is why ARCHITECTURE §14 has no row 33 (the
owner's statement in the run-41-44 brief; step 34 had raised the gap). It drew real symbols for the
first slot, then called Dragon Run, in place of the generated placeholders. The manifest's source
line dates the drawing **2026-10-26** ("drawn 2026-10-26 by tools/assetgen/art/dragon_run_symbols.py");
the owner committed it on **2026-11-02** as `9e074d1` "new assets added", after `79fe2be` "game
final checks" (2026-10-26).

## What it added (27 files in the commit)

| what | where | what it did |
|---|---|---|
| **The art tooling** | `tools/assetgen/art/` — `sym.py` (jewel plates, carved bevels, gold rims; font resolution), `draw2.py` (curve tooling: paths, béziers, tapered strokes, mirroring), `head.py` (one dragon head in profile), `dragons3.py` (PIC1, PIC2 and WILD as three dragons sharing that head), `dragon_run_symbols.py` (all ten symbols, writing 360 × 360 @2x PNGs) | drew the symbols in Python with Pillow and NumPy; nothing outside `art/` imported it (step 38 checked) |
| **The Noto subset** | `tools/assetgen/fonts-src/NotoSerifTC-DragonRun-Bold.ttf` (9,512 bytes) | a subset of Noto Serif CJK TC holding only the fourteen characters the symbols draw — "9 KB instead of 27 MB, and traditional forms" (`sym.py`'s comment); SIL OFL 1.1 |
| **The symbols, through `replace/`** | `tools/assetgen/replace/symbol.{9,10,q,k,a,pic1,pic2,pic3,pic4,wild}.png` | `dragon_run_symbols.py` wrote them there by manifest id; `pack.py`'s override mechanism (step 00 review) took them into the atlases with no code change — the mechanism's first real use |
| **The regenerated atlases** | `games/dragon-run/assets/v1/symbols(@2x).png`, `symbols-blur(@2x).png`, `manifest.json` | `pack.py`'s output |
| **The manifest's licence and source** | `tools/assetgen/manifest.py` | `SYM_LIC = "original work, part of this repository"` and the source line above, because "placeholder-generated" had become wrong (ART-BRIEF rule 5) |
| **Previews** | `Claude outputs/` — `atlas-verified.png`, `dragon-run-symbols.png`, `symbol.pic1.png`, `symbol.pic2.png`, `symbol.wild.png` | pictures of the result; removed from the tree in this maintenance pass (git history keeps them) |

The ten symbols (from `dragon_run_symbols.py` and `atlas-verified.png`): ranks **9 · 10 · Q · K · A**
as square tablets in cyan, jade, violet, crimson and royal blue, each with a Chinese character
(玖 拾 后 王 尊); **PIC1** a dragon head in profile chasing the flaming pearl on a gold-rimmed disc;
**PIC2** a whole serpentine jade dragon with no plate; **PIC3** a gold cash coin reading 招財進寶;
**PIC4** a red lantern (福); **WILD** twin dragons across the word on a magenta octagon.

## The control run

`atlas-verified.png` shows the ten frames above their motion-blur frames, read back from the
packed atlases — the only trace in the commit of a check that the packed symbols were the drawn
ones. What was compared, and how, is not recorded. (Step 38 re-did a proper control run — the
generator reproducing the committed pack on a fresh LF clone — before replacing this art.)

## What was abandoned

- **A front-facing dragon head.** `head.py`'s own docstring: "the first attempt was front-facing
  and read as a frog. A face seen head-on is carried by modelling and shading, which is what this
  toolkit is worst at. A profile is carried by SILHOUETTE", so the head was redrawn in profile.
  `draw2.py` keeps a mirroring helper whose comment still says "Front-facing dragons are symmetric".
- **A yuanbao ingot** — named in the owner's brief for this record. **The commit holds no trace of
  it**: `ingot`, `yuanbao`, `sycee` and `元宝` appear nowhere in `9e074d1`. Whatever it was, it did
  not survive into the committed files (PIC3 is the cash coin).

## What became of it

Step 37 renamed the game Synth Run with no art change; step 38 replaced all ten symbols (and the
background, frame and hero) with the owner's final art and deleted `tools/assetgen/art/` and the
Noto subset (git history keeps them, e.g. at `9e074d1`). Step 44 fixed the packer's
alpha, which had made this art's soft edges fainter too (debt 116).
