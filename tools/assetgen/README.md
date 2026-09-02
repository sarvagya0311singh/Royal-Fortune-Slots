# The asset system — Royal Fortune Slots / Dragon Run

This document describes the asset system: where the assets live, how they are produced, and how to
replace them. It sits next to the generator (`tools/assetgen/`) that produces them — the code and
its documentation in one place.

Every asset in the repo today is a **placeholder**, drawn programmatically by this generator. None
of it is licensed from anywhere; there is nothing to attribute and nothing to remove later. The
placeholders' job is not to look finished — it is to make sure **no step of the build is ever
blocked on art, and that replacing the art is never a code change.**

---

## Where these files live

The pack was moved out of its `assets-pack/` wrapper and into place during the step 00 review.
These are the final locations:

```
client/public/assets/manifest.json      the shell manifest
client/public/assets/v1/…               top bar, bottom bar, lobby chrome
games/dragon-run/assets/manifest.json   this game's manifest
games/dragon-run/assets/v1/…            symbols, backgrounds, frame, hero art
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
   in the two `manifest.json` files (e.g. `symbol.wild`, `game.frame`, `lobby.hero.dragon-run`).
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

The reels in `docs/reference/mock-game.png` are the real `games/dragon-run/math/reelStrips.json` at
offsets `[5,4,7,6,2]`, so you can trace every symbol on screen by hand in the strip file. That is exactly the acceptance test for
build step 13 — and it only works because **every placeholder symbol carries its own name**.
When real art arrives, the names go with the placeholders.

## Setting up

The generator needs **Python 3.11+**. macOS ships 3.9 — do not install into the system Python.
Create a virtualenv beside the generator and install the pinned deps:

```bash
python3.11 -m venv tools/assetgen/.venv
tools/assetgen/.venv/bin/pip install -r tools/assetgen/requirements.txt
```

`requirements.txt` pins Pillow and NumPy to **exact** versions, not floors (`>=`): a different
Pillow encodes JPEG and resamples LANCZOS differently, so a floor would make regeneration produce
different bytes for the same input and break the "re-run → `git status` clean" reproducibility check.

Once set up, run the generator commands below with `tools/assetgen/.venv/bin/python`.

## Regenerating everything

Run from the repo root, using the venv's Python:

```bash
tools/assetgen/.venv/bin/python tools/assetgen/pack.py
tools/assetgen/.venv/bin/python tools/assetgen/manifest.py
tools/assetgen/.venv/bin/python tools/assetgen/mock.py
```

The scripts derive every path from their own location, so they write **straight into the repo** —
`client/public/assets/`, `games/dragon-run/assets/` and `docs/reference/`. There is no staging
folder any more.

`kit.py` holds the drawing primitives (gradients, bevelled metal rings, speculars, glows) and the
path constants the others share; `symbols.py`, `ui.py` and `scene.py` draw the three families;
`pack.py` packs and writes both scales; `manifest.py` writes the two manifests; `mock.py` composes
the verification screens. Run on their own, `symbols.py`/`ui.py`/`scene.py` also drop contact
sheets in `tools/assetgen/preview/` — scratch output, gitignored.
