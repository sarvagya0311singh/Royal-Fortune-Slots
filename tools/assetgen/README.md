# Placeholder asset pack — Royal Fortune Slots / Dragon Run

Generated 28 Aug 2026. Every file here is a **placeholder**, drawn programmatically. None of it
is licensed from anywhere; there is nothing to attribute and nothing to remove later.

Its job is not to look finished. Its job is to make sure that **no step of the build is ever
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

1. Draw it at the **@2x** size given in `docs/ART-BRIEF.md` (twice the manifest's `w`/`h`).
2. Drop it into `tools/assetgen/replace/<id>.png`.
3. Run `python3 tools/assetgen/pack.py` — it repacks both atlases, regenerates the @1x versions
   by downscaling, and rewrites the atlas JSON.
4. Update that asset's `licence` and `source` fields in the manifest. **An asset with an empty
   licence field is a launch blocker**, and in phase 2 QA is expected to fail on it.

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

## Regenerating everything

Run from the repo root:

```bash
python3 tools/assetgen/pack.py
python3 tools/assetgen/manifest.py
python3 tools/assetgen/mock.py
```

The scripts derive every path from their own location, so they write **straight into the repo** —
`client/public/assets/`, `games/dragon-run/assets/` and `docs/reference/`. There is no staging
folder any more.

**Requirements:** Python 3 with Pillow and NumPy.

`kit.py` holds the drawing primitives (gradients, bevelled metal rings, speculars, glows) and the
path constants the others share; `symbols.py`, `ui.py` and `scene.py` draw the three families;
`pack.py` packs and writes both scales; `manifest.py` writes the two manifests; `mock.py` composes
the verification screens. Run on their own, `symbols.py`/`ui.py`/`scene.py` also drop contact
sheets in `tools/assetgen/preview/` — scratch output, gitignored.
