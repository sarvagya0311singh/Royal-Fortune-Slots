# Step 03 — The lobby shell

**Goal (ARCHITECTURE §13):** the 1180 × 800 page — background, the MOST POPULAR row region
(empty), the reserved tile slots, the reserved 86px bottom band. **The Pixi boot leaves the
lobby**, paying the debt step 02 recorded.
**Done when:** the built bundle contains **no Pixi chunks at all** — measurable, not asserted.
Hiding the reserved-region outlines moves nothing.

Everything below was watched succeed **and** watched fail before this doc was written.

---

## What was built

The lobby as a real page, and the removal of 481 KB of renderer from it. Two new files, five
changed. The page is mostly *empty on purpose*: one background, one badge, and seven rectangles
that hold space and paint nothing.

### New files — one line each

**`client/src/lobby/LobbyDomView.ts`** (136) — the lobby page in DOM. Today: the background by
manifest id, the MOST POPULAR badge, and seven empty held regions. Later: step 04 fills the hero
column and tile slots from the catalog; step 05 mounts and unmounts it through the router. It
has its own folder beside `ui/topbar/` because the lobby is a **screen** and the bar is a
**component that appears on two screens** — the bar's files are shared, nothing in here ever
will be. **It is the file that keeps §6.1 true: it imports no renderer, and the bundle listing
below is the proof.**

**`client/src/ui/debugOutline.ts`** (86) — **dev only, and not in the production bundle.** Today:
a dashed outline and a name label over every held region. Later: unchanged in shape — step 06's
reserved jackpot strip is another region and gets outlined by the same call. It is a *separate
module* because that is the entire mechanism: `main.ts` reaches it through a **dynamic** import
inside `if (import.meta.env.DEV)`, Vite substitutes the literal `false`, Rollup drops the branch
and with it the only edge into this module. A static import could not be dropped — an `import`
at the top of a file happens whether or not the code using it is reachable.

### Changes to existing files — what changed, and what would have broken

**`client/src/main.ts`** — **the deliverable.** Dropped `import { createApp }` and
`import { addScaffoldRectangle }` and their two calls; mounts `LobbyDomView` instead. Added the
DEV-gated dynamic import of the outlines, and `window.lobby` beside `window.topBar`.
*What would have broken otherwise:* nothing visible — which is the problem. The import graph
**is** the bundle. Leaving one `import` from `core/app.ts` reachable here keeps every byte of
pixi.js on a page that renders nothing with it, and no test in the project before this step
would have said a word about it.

**`client/src/core/layout.ts`** — added a `lobby` region set (and `Rect`, `stage`) beside the
**untouched** `topBar`. The middle's height and the bottom band's `y` are **derived** from one
`LOBBY_BOTTOM_BAR_HEIGHT` constant, not typed.
*What would have broken otherwise:* if the middle's 648 were typed as a literal, deleting the
86px reservation would leave the middle unchanged and the reservation would be decorative. The
derivation is what makes break test 3 below actually prove something.

**`client/src/core/assets.ts`** — added `densityUrlsFor(id)` and the `DensityUrls` type,
returning **both** lanes of a standalone asset. It reuses the same `name@2x.ext` derivation the
lane-picking code already does, hoisted into one `at2x` const so there is still exactly one
place a filename is derived. Throws two different messages: one for a typo, one for an atlas id
(which has no loose file), because those need different fixes.
*What would have broken otherwise:* `frameFor` only ever returns the **one** lane this module
picked at boot. Building `image-set()` from it would have meant writing `lobby-bg@2x.jpg`
somewhere in the lobby — a hardcoded filename, which is the rule this project is built around.

**`client/src/ui/domAssets.ts`** — added `applyBackground(el, assets, id)`: `image-set()` from
both lanes, `background-size` at the manifest's logical size.
*What would have broken otherwise:* nothing, but the background would have been soft on Retina
or 81 KB too heavy on a 1x screen, and the lane would have gone stale on browser zoom.

**`client/index.html`** — the `#top-bar { z-index: 1 }` comment described a Pixi canvas that no
longer exists on this page; corrected, and `#lobby { z-index: 0 }` added so "which one is on
top" does not depend on the order of two lines in `main.ts`. `#stage-root canvas` **kept**, with
its comment corrected to say it is inert until step 06 — it is a reset rule, not layout, and
deleting-then-restoring it is churn. Flagging that as a judgement call rather than an obvious
one.

**`client/tsconfig.json`** — added `"types": ["vite/client"]` with a comment saying what it is
for. *What would have broken otherwise:* `import.meta.env.DEV` fails to compile with a type
error. Vite injects that object at build time either way — what is missing without this line is
the **type**, so the failure is at `tsc`, not in a browser.

**`client/src/core/app.ts`** — **code untouched**, header rewritten to say nothing calls
`createApp` as of step 03, that this is the deliverable rather than a regression, and that
**step 06 is what calls it**. Staged, not dead — and still type-checked and still buildable, so
step 06 starts from something known to work.

**`client/src/scaffold-rectangle.ts`** — **code untouched**, header rewritten to say what is now
true: nothing imports it, an unimported module is not in the bundle, and it survives as the
worked reference for constructing a Pixi display object and adding it to the stage. Step 05
deletes it, per its own schedule.

**`package.json` (root)** — added a `dev` script. **`pnpm dev` did not exist**: the root had only
`build` and `lint`, so `pnpm dev` fell through to a recursive exec and failed with
`[ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL] Command "dev" not found`. That is a gap left over from step
01, and it is why a `.claude/launch.json` briefly got committed — tooling config papering over a
missing script. Fixed where the owner can read it, with a `"//dev"` note saying why it is
`pnpm --filter @rfs/client dev` and not `pnpm -r dev` (recursive would try `dev` in every package
and only the client has one).
*What would have broken otherwise:* nothing at runtime — but the documented way to run the
project would have stayed one machine's private config.

**`.gitignore`** — `.claude/` added, and `.claude/launch.json` removed from the index. One
machine's tooling config is not project truth.

**`tools/assetgen/scene.py` and `tools/assetgen/manifest.py`** — `lobby.tile.placeholder` from
290 × 195 to **348 × 270**. `art_slot()` takes logical pixels and `M()` doubles them, so this
emits **696 × 540** at @2x with no other change. The preview contact sheet's paste size and the
lobby-bg thumbnail beside it were adjusted so the wider tile does not overlap.
*What would have broken otherwise:* the band would not close, and step 04 would drop a 290-wide
tile into a 348-wide slot — the exact failure reserving space is supposed to prevent.

---

## The two measurements you asked for

### i · The band — **the mock's geometry was defective; the band was rebuilt**

**What was found first** (`mock.py`'s numbers, carried in verbatim on the first pass):

| From | To | Span | What it is |
|---|---|---|---|
| 0 | 32 | 32 | left gutter |
| 32 | 412 | 380 | hero |
| 412 | 440 | **28** | gap, hero → grid |
| 440 | 730 | 290 | tile |
| 730 | 750 | **20** | gap, column → column |
| 750 | 1040 | 290 | tile |
| 1040 | 1148 | **108** | left over |

Left margin **32** against a right margin of **108**; three gaps that disagreed (28 / 20 / 25);
**145px of dead height** below the grid; and the 108 was *unusable* rather than spare — a third
column at that pitch runs 1060 → 1350 against a content box ending at 1148.

**Rebuilt, on the owner's decision, to fill the region.** One gap constant, everything else
derived, and it closes exactly in both axes:

```
  32 + 380 + 20                = 432     grid left
  432 + 348 + 20 + 348         = 1148    grid right == content right
  126 + 270 + 20 + 270         = 686     grid bottom == hero bottom
```

Re-measured **from the rendered page**, not from the source:

```
THE BAND, RE-MEASURED FROM THE RENDERED PAGE
  left margin        32
  hero               x 32 -> 412   (380 wide)
  gap hero -> grid   20
  tile               348 x 270
  gap column->column 20
  gap row->row       20
  grid right edge    1148
  right margin       32

  hero bottom        686
  grid bottom        686
  dead height        0

  SYMMETRIC?         left 32 == right 32  -> true
  ONE GAP?           20 / 20 / 20
```

**32 / 32, gap 20 throughout, zero slack in either axis.**

This is why it had to happen now rather than at step 04: the whole justification for reserving
space in step 03 is that step 04 drops tiles in and *nothing moves*. Space reserved at the wrong
size does not do that.

`core/layout.ts` now derives all of it from `BAND_GAP`, `TILE_REGION` and `HERO_REGION`, and
carries **`BAND_CLOSES`** — a module-load check that throws if the two equalities above ever stop
holding. Watched it fail: setting `BAND_GAP = 21` gives

```
layout: the lobby band no longer closes.
  grid right  = 1150, content right = 1148
  grid bottom = 687, hero bottom   = 686
Both pairs must be equal, or the reserved space is the wrong size and step 04 will move
things when it fills it.
```

**One number is written rather than derived, deliberately:** `BAND_TOP = 126`. It is
`80 + 36 + 10` — content top, the badge's height, the badge's gap. The 36 is
`lobby.badge.popular`'s size and lives in the **manifest**, not in `layout.ts` (§6.4, and step
02's positions-only decision), so this file cannot do that addition without holding a copy of a
number it does not own. The arithmetic is in a comment instead of in code.

**And one gap is not 20:** the badge's 10px gap above the band. It sits *between* the badge and
the band rather than inside it, so it is outside `BAND_GAP`'s remit. Flagged rather than silently
unified — it is the owner's number.

### Is the tile a real asset? **Yes** — unlike the lobby's bottom bar

Asked before changing anything, because the bottom bar turned out to be a `mock.py` rectangle
with no asset behind it. The tile is not:

```
$ manifest entry (client/public/assets/manifest.json)
{ "id": "lobby.tile.placeholder", "w": 290, "h": 195, "anchor": [0,0],
  "atlas": "shell", "frame": "lobby.tile.placeholder", … }

$ packed frames
client/public/assets/v1/shell.json    -> {'lobby.tile.placeholder': {'x':0,'y':0,'w':290,'h':195}}
client/public/assets/v1/shell@2x.json -> {'lobby.tile.placeholder': {'x':0,'y':0,'w':580,'h':390}}

$ grep -rn tile tools/assetgen/*.py
tools/assetgen/manifest.py:65  ("lobby.tile.placeholder",None,290,195,…)
tools/assetgen/scene.py:139    A['lobby.tile.placeholder'] = art_slot(290, 195, …)
tools/assetgen/pack.py:127     shell_items['lobby.tile.placeholder'] = scA['lobby.tile.placeholder']
```

Real entry, real frames in both density lanes, really generated. So the generator was updated:
`scene.py` now calls `art_slot(348, 270, …)` and `manifest.py` declares `348, 270`. `art_slot`
takes logical pixels and `M()` doubles them, so it emits **696 × 540** at @2x with no other
change — the generator was already density-aware.

**The atlas was NOT regenerated, and that is a blocker, not an omission.** See Outstanding below.

### ii · The bottom bar's height — **86 is right, and the documents do not disagree**

**There are two different bottom bars.** Every "78 at y 722" citation is the **game screen**;
every "86 at y 714" citation is the **lobby**. Nothing needs correcting.

| Source | Says | Which bar |
|---|---|---|
| design brief §1.5 | "Bottom bar — 1180 × 78, **game only**" | game |
| design brief §3 | `Bottom bar \| 1180 × 78 \| (0, 722)` — in a table that also lists the reel frame | game |
| `docs/ART-BRIEF.md:87` | `bar.bg → bottombar-bg.png \| 1180 × 78 \| … at (0,722)` | game |
| assetgen `README.md:89` | "bottom bar at (0,722)" — in a sentence about the reel frame and column centres | game |
| design brief §1.2 | "**86px bottom bar**: reserved, empty" | **lobby** |
| design brief §1.6 | `Lobby bottom bar \| 86px` | **lobby** |
| `docs/ART-BRIEF.md:141` | `800 − 66 (top bar) − 86 (reserved bottom bar) = 648` | **lobby** |

`tools/assetgen/mock.py` settles it structurally — the two functions do different things:

```python
def game_screen(...):
    blitp(c, img(f'{SHELL}/bottombar-bg.png'), 0, 722)     # 78px, has an asset

def lobby():
    d.rectangle([0,714,1180,800], fill=(10,5,24,235))      # 86px, no asset at all
```

The lobby's band has **no asset** because nothing is drawn in it. `800 − 714 = 86`. Built at 86,
and `layout.ts` carries a comment warning that the two are easy to confuse.

---

## Acceptance tests — raw output

### A · No Pixi chunks in the production bundle

**BEFORE** (`git stash` this step, or check out `bfcbc98`), `pnpm --filter @rfs/client build`:

```
✓ 720 modules transformed.
dist/assets/webworkerAll-RDW8M1D_.js                0.05 kB │ gzip:  0.06 kB
dist/assets/WebGLRenderer-ClQxge6i.js               0.07 kB │ gzip:  0.07 kB
dist/assets/CanvasRenderer-B2s9yz8S.js              0.07 kB │ gzip:  0.08 kB
dist/assets/WebGPURenderer-tO_P2CPj.js              0.07 kB │ gzip:  0.08 kB
dist/assets/getTextureBatchBindGroup-CtAvoxrS.js    0.34 kB │ gzip:  0.26 kB
dist/assets/CanvasPool-DhEZXKGR.js                  0.75 kB │ gzip:  0.42 kB
dist/assets/canvasUtils-BdbY8HhG.js                 6.02 kB │ gzip:  2.01 kB
dist/assets/BufferResource-DLNT2bZI.js             11.03 kB │ gzip:  2.82 kB
dist/assets/index-C-rijKZo.js                      15.35 kB │ gzip:  5.89 kB
dist/assets/init-IIcOQHKs.js                       15.58 kB │ gzip:  4.89 kB
dist/assets/init-BznYXipG.js                       24.67 kB │ gzip:  8.48 kB
dist/assets/browserAll-pFVXNe2x.js                 42.64 kB │ gzip: 11.13 kB
dist/assets/WebGPURenderer-DfE4R4u3.js             45.46 kB │ gzip: 13.09 kB
dist/assets/WebGLRenderer-DA9MuB6R.js              71.31 kB │ gzip: 19.45 kB
dist/assets/RenderTargetSystem-m0QiHY3a.js         76.67 kB │ gzip: 21.80 kB
dist/assets/CanvasRenderer-B5PH-i6B.js             88.41 kB │ gzip: 27.76 kB
dist/assets/Geometry-BnBtZe5G.js                  104.14 kB │ gzip: 31.75 kB
✓ built in 127ms
EXIT=0

chunks: 17
bytes:  502,711
```

**AFTER:**

```
✓ 14 modules transformed.
dist/index.html                 2.41 kB │ gzip: 1.20 kB
dist/assets/index-CEeyS5J_.js  11.03 kB │ gzip: 4.23 kB
✓ built in 40ms
EXIT=0

$ ls -la client/dist/assets/*.js
-rw-r--r--@ 1 sarvagyasingh  staff  11030 Sep  5 13:24 client/dist/assets/index-CEeyS5J_.js

chunks: 1
bytes:  11,030

$ ls client/dist/assets/ | grep -Ei 'geometry|renderer|rendertarget|buffer|canvaspool|webgl|webgpu|browserall|webworkerall|canvasutils|batch|init-'
(none)

$ grep -c -Ei 'pixi|WebGLRenderer|RenderTargetSystem|GraphicsContext' client/dist/assets/*.js
0
```

**720 modules → 14. 17 chunks → 1. 502,711 bytes → 11,030.** 491,681 bytes (480 KB) removed,
**97.8%** of the JavaScript. **PASS.**

> Sizes above are byte counts (`cat …/*.js | wc -c`), not `du`. `du` reports disk blocks and
> rounds 17 small files up to 536 KB — a 33 KB overstatement, and the reason the total is quoted
> as bytes throughout.

### B · The debug outlines are not in the production bundle

```
rfs-debug-layout         0 hits in dist
#ff2d95                  0 hits in dist
ff2d95                   0 hits in dist
installLayoutOutlines    0 hits in dist
debug=layout             0 hits in dist
STALE ASSET              0 hits in dist
band gap                 0 hits in dist

-- same needles against SOURCE, to prove they are real --
rfs-debug-layout         1 hits in client/src
#ff2d95                  1 hits in client/src
installLayoutOutlines    3 hits in client/src
STALE ASSET              1 hits in client/src
```

The second block matters: a grep that finds nothing anywhere proves nothing. **PASS.**

### C · Toggling the outlines moves nothing

Two ways, because one of them could be a coincidence.

**In-document toggle** — outlines removed with no reload, forced reflow, boxes re-read:

```
TEST C — OUTLINES ON -> OFF, same document, with `outline`
  on : middle                                         x=0 y=66 w=1180 h=648
  off: middle                                         x=0 y=66 w=1180 h=648
  on : heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=380 h=560
  off: heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=380 h=560
  on : tileSlot 1                                     x=432 y=126 w=348 h=270
  off: tileSlot 1                                     x=432 y=126 w=348 h=270
  on : tileSlot 2                                     x=800 y=126 w=348 h=270
  off: tileSlot 2                                     x=800 y=126 w=348 h=270
  on : tileSlot 3                                     x=432 y=416 w=348 h=270
  off: tileSlot 3                                     x=432 y=416 w=348 h=270
  on : tileSlot 4                                     x=800 y=416 w=348 h=270
  off: tileSlot 4                                     x=800 y=416 w=348 h=270
  on : bottomBar — reserved, empty in v1              x=0 y=714 w=1180 h=86
  off: bottomBar — reserved, empty in v1              x=0 y=714 w=1180 h=86

regions compared: 7
boxes that MOVED: 0
```

**And the same test in its FAILING form**, so the re-run is proven capable of failing rather than
merely passing. `outline` → `border` in `ui/debugOutline.ts`:

```
TEST C, FAILING FORM — `border` INSTEAD OF `outline`
  on : middle                                         x=0 y=66 w=1182 h=650
  off: middle                                         x=0 y=66 w=1180 h=648
  on : heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=382 h=562
  off: heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=380 h=560
  on : tileSlot 1                                     x=432 y=126 w=350 h=272
  off: tileSlot 1                                     x=432 y=126 w=348 h=270
  on : tileSlot 2                                     x=800 y=126 w=350 h=272
  off: tileSlot 2                                     x=800 y=126 w=348 h=270
  on : tileSlot 3                                     x=432 y=416 w=350 h=272
  off: tileSlot 3                                     x=432 y=416 w=348 h=270
  on : tileSlot 4                                     x=800 y=416 w=350 h=272
  off: tileSlot 4                                     x=800 y=416 w=348 h=270
  on : bottomBar — reserved, empty in v1              x=0 y=714 w=1182 h=88
  off: bottomBar — reserved, empty in v1              x=0 y=714 w=1180 h=86

regions compared: 7
boxes that MOVED: 7
```

**0 of 7 with `outline`, 7 of 7 with `border`. PASS**, and demonstrably able to fail. A border is
part of the box model; an outline is drawn outside it and takes part in no layout calculation.
The second independent reason nothing can move: every region is `position: absolute` at a
rectangle from `layout.ts`, so there is no flow to disturb.

**The dev console, same run:**

```
[info] [debug] layout outlines on — 7 regions, band gap 20px throughout.
        grid right 1148 == content right, grid bottom 686 == hero bottom 686.
        Remove ?debug=layout to turn them off; nothing should move.
[warn] [debug] STALE ASSET: 'lobby.tile.placeholder' is 290×195 in the manifest but its
        reserved slot is 348×270.
        tools/assetgen has been updated; the atlas has not been regenerated. See
        "Outstanding" in docs/steps/03-lobby-shell.md.
```

That warning is the blocked regeneration announcing itself. It is a **warning, not a throw**, so
the page still runs and can still be broken on purpose — and it is dev-only, which is why test B
greps for `STALE ASSET` too and finds nothing in production.

### D · Build and lint

```
########## FINAL: pnpm -r build ##########
Scope: 5 of 6 workspace projects
packages/math-engine build: Done
packages/contracts build: Done
games/dragon-run build: Done
services/platform build: Done
client build: ✓ 14 modules transformed.
client build: dist/assets/index-CEeyS5J_.js  11.03 kB │ gzip: 4.23 kB
client build: Done
EXIT CODE = 0

########## FINAL: pnpm lint ##########
$ eslint .
EXIT CODE = 0
```

**PASS.**

### Also measured — the things that had to keep working

Background, by id, lane chosen by the browser (this display is DPR 2):

```
data-asset-id      = lobby.bg
background-image   = image-set(url("…/assets/v1/lobby-bg.jpg") 1dppx,
                               url("…/assets/v1/lobby-bg@2x.jpg") 2dppx)
background-size    = 1180px 800px
devicePixelRatio   = 2

$ network requests matching lobby-bg
GET …/assets/v1/lobby-bg@2x.jpg → 200 OK
GET …/assets/v1/lobby-bg@2x.jpg → 304 Not Modified
```

`lobby-bg.jpg` was **never requested** — the browser fetched one lane, not both. That is the
81 KB / 33 KB saving on a 1x display, from the other direction.

Badge: `x=32 y=80 w=176 h=36` — `mock.py`'s `blitp(c, S['lobby.badge.popular'], 32, 80)` exactly.

Top bar, against step 02's own table:

```
#top-bar            x=0 y=0 w=1180 h=66
topbar.home          x=18 y=11 44x44
topbar.profile.ring  x=70 y=-1 68x68
topbar.coin          x=143 y=16 34x34
topbar.balancePill   x=136 y=7 250x52
topbar.store         x=490 y=7 200x52
topbar.levelBadge    x=738 y=11 44x44
topbar.menu          x=1118 y=11 44x44
home disabled       = true   (route = lobby)
balance text        = 50,000,000
caption             = 66% TO LEVEL 5
fonts loaded        = true
assetScale          = 2
```

Every row matches step 02 to the pixel, including the profile ring's deliberate `y=-1` overhang.

---

## What to run, and what to try breaking

```bash
pnpm install
```

```bash
pnpm dev
```

Open **http://localhost:5173/** — background, top bar, MOST POPULAR badge, and otherwise
*nothing*, because everything else is reserved space. Then
**http://localhost:5173/?debug=layout** to see the seven rectangles that are holding it.

### 1. The bundle. This is the step.

```bash
pnpm --filter @rfs/client build && ls -la client/dist/assets/*.js
```

**Expect one chunk, ~10.5 KB.** Compare against step 02:

```bash
git stash && pnpm --filter @rfs/client build && ls -la client/dist/assets/*.js; git stash pop
```

**Expect 17 chunks and 502,711 bytes**, with `Geometry`, `CanvasRenderer`, `RenderTargetSystem`,
`WebGLRenderer` and `WebGPURenderer` among them.

### 2. Sneak Pixi back in — and watch which test catches it

The interesting part is which one *doesn't*. In `client/src/lobby/LobbyDomView.ts`, add after
the imports:

```ts
import { createApp } from '../core/app';
void createApp;
```

Then:

```bash
pnpm lint                                   # expect EXIT 0 — GREEN
pnpm --filter @rfs/client build             # expect EXIT 0 — GREEN
ls -la client/dist/assets/*.js
```

**Expect both to pass, and the bundle to have quietly gone from 1 chunk / 11,030 bytes to
5 chunks / 205,436 bytes.** Measured exactly that (the 12.34 kB `index` chunk below is the
10.5 kB the lobby had at the time plus Pixi's entry code):

```
✓ 720 modules transformed.
dist/assets/webworkerAll-C9eugVIZ.js    0.05 kB
dist/assets/index-B3io7VML.js          12.34 kB
dist/assets/browserAll-olJd9vLX.js     42.61 kB
dist/assets/init-DEnjzUy0.js           43.56 kB
dist/assets/init-CWuRhJw3.js          106.86 kB
chunks: 5   bytes: 205436
$ pnpm lint
LINT EXIT=0
```

**The tier lint stays green, and it is right to.** `lobby/` importing `core/app.ts` is Tier 1
being imported inward — not a tier violation, and no rule in this repo forbids it. Only listing
the bundle catches it, which is exactly why the step's acceptance test is a measurement and not
an assertion. Put the two lines back afterwards.

Try the sneakier version too: a **type-only** import —

```ts
import type { Application } from 'pixi.js';
export type StepSixWillUse = Application;
```

**Expect the bundle to stay at exactly 1 chunk, unchanged byte for byte.** Verified. Types are
erased before the bundler sees them and carry no runtime edge. So the rule to carry forward is
"a **value** import pulls the renderer in", not "the word pixi does".

**There is deliberately no lint rule for this, and that is a decision rather than an omission.**
The invariant is *the lobby ships no renderer* — a property of the **bundle**, not of the import
graph. Any rule that enumerates module names is permanently one clever import behind: `@pixi/core`
directly, or any package that pulls a renderer in transitively. A rule that is trivially evaded is
worse than no rule, because it reads as protection. So the **measurement** is the guard —
hand-run, and recorded in every step doc — until the build order reaches a step that legitimately
introduces automated checks. Not before: CLAUDE.md is explicit that a CI matrix built now is a
guess.

### 3. Delete the bottom bar's reservation and watch the middle grow

In `client/src/core/layout.ts`:

```ts
const LOBBY_BOTTOM_BAR_HEIGHT = 86;   →   const LOBBY_BOTTOM_BAR_HEIGHT = 0;
```

Reload `/?debug=layout`. **Expect the middle to grow into the space and the band to vanish:**

```
middle                               y=66 h=734 bottom=800     (was h=648)
bottomBar — reserved, empty in v1    y=800 h=0  bottom=800     (was y=714 h=86)
```

Verified exactly that. The reservation is real because the middle's height is **derived** from
it — had 648 been typed as a literal, this edit would have changed nothing and the 86px band
would have been a rectangle that merely happened to be the right size. Put it back.

### 4. Toggle the outlines off — nothing may move

With `/?debug=layout` open, in the console:

```js
lobby.regions().map(r => [r.name, r.el.getBoundingClientRect()])   // note them
lobby.regions().forEach(r => r.el.classList.remove('rfs-debug-layout'))
```

**Expect every box identical.** Then break it on purpose — in `ui/debugOutline.ts`, change
`outline: 1px dashed` to `border: 1px dashed` (and drop the `outline-offset`), reload, and
toggle again. **Expect every region to be 2px larger** while the outlines are on. Ran it:

```
WITH `border` INSTEAD OF `outline`
  on : middle                                         x=0 y=66 w=1182 h=650
  off: middle                                         x=0 y=66 w=1180 h=648
  on : heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=382 h=562
  off: heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=380 h=560
  on : tileSlot 1                                     x=440 y=126 w=292 h=197
  off: tileSlot 1                                     x=440 y=126 w=290 h=195
  on : tileSlot 2                                     x=750 y=126 w=292 h=197
  off: tileSlot 2                                     x=750 y=126 w=290 h=195
  on : tileSlot 3                                     x=440 y=346 w=292 h=197
  off: tileSlot 3                                     x=440 y=346 w=290 h=195
  on : tileSlot 4                                     x=750 y=346 w=292 h=197
  off: tileSlot 4                                     x=750 y=346 w=290 h=195
  on : bottomBar — reserved, empty in v1              x=0 y=714 w=1182 h=88
  off: bottomBar — reserved, empty in v1              x=0 y=714 w=1180 h=86

regions compared: 7
boxes that MOVED: 7
```

**7 of 7**, against 0 of 7 with `outline`. A border is part of the box model; an outline is
drawn outside it and takes part in no layout calculation. That is the whole reason the file uses
`outline`, and this is the version of the test that fails — which is what makes the passing one
worth anything.

### 5. Narrow the window to 320px — it clips, and that is correct

Drag the window to ~320px wide. **Expect the page to be cut off at the right, not to reflow:**

```
window.innerWidth      = 320
#lobby   w=1180 h=800   (unchanged => it does NOT reflow)
#top-bar w=1180
tileSlot 4 right edge  = 1040  -> OFF SCREEN, clipped
document scrollWidth   = 320 (overflow:hidden, so no scrollbar)
```

**This is correct until step 07**, which adds scale-to-fit with letterboxing. Same posture as
step 01's rectangle and step 02's bar: the honest partial state, not a half-built step 07. A
lobby that reflowed would stop being the same 1180 × 800 stage the game screen shares a top bar
with — which is the whole point of §6.0.

### 6. Break the band and watch `layout.ts` refuse to load

In `client/src/core/layout.ts`:

```ts
const BAND_GAP = 20;   →   const BAND_GAP = 21;
```

**Expect a blank page and one error carrying the arithmetic.** Ran it:

```
layout: the lobby band no longer closes.
  grid right  = 1150, content right = 1148
  grid bottom = 687, hero bottom   = 686
Both pairs must be equal, or the reserved space is the wrong size and step 04 will move
things when it fills it.
```

This is the guard that stops the band drifting back to what the mock had. Try
`TILE_REGION = { width: 340, height: 270 }` too — same refusal, different numbers. Then find the
*one* other value of `BAND_GAP` that closes horizontally, and note that it does **not** close
vertically; the two equalities together are what pin the geometry.

### 7. Change the tile's reserved size and watch the stale-asset warning follow

In `layout.ts`, set `TILE_REGION` to `{ width: 290, height: 195 }` — the old size — and reload
`/?debug=layout`.

**Expect the band guard to fire first** (290 does not close). Now instead regenerate the atlas
per Outstanding above and reload with `TILE_REGION` back at 348 × 270. **Expect the `STALE ASSET`
warning to disappear**, because the manifest and the region finally agree:

```
[warn] [debug] STALE ASSET: 'lobby.tile.placeholder' is 290×195 in the manifest but its
        reserved slot is 348×270.
```

That warning is the seam between art and layout, and it is the thing that makes step 04 safe.

### 8. Ask the background for a lane it cannot have

In `LobbyDomView.ts`, change `applyBackground(root, assets, 'lobby.bg')` to
`'lobby.badge.popular'`. **Expect a specific error, not a blank background:**

```
assets: 'lobby.badge.popular' is packed in an atlas and has no standalone file,
so it has no density lanes. Use frameFor() for an atlas asset.
```

Then try `'lobby.bgg'` and expect the other message, naming the id and listing the standalone
ids. Two messages because they need two different fixes.

### 9. MUST STAY WORKING — the top bar is exactly step 02's

Nothing in this step touched `ui/topbar/`. In the console:

```js
topBar.model.balance = 12345678      // only the number changes
topBar.model.xp = 1900               // fill 132px -> 190px, caption 95%
topBar.model.route = 'game'          // home lights up
topBar.model.route = 'lobby'         // home goes dark again
```

**Expect `home` disabled on load** (route is `lobby`), `50,000,000` in the pill, `66% TO LEVEL 5`
under the track, and every element on the coordinates in step 02's table. Verified above, row by
row. And step 02's own coordinate test still holds: change `menu: { x: 1140 }` in `layout.ts`
and **only the hamburger moves** — the lobby regions below it in the same file are untouched.

---

## Outstanding

### Blocked in this session — needs one command on a machine with Python 3.11+

**The atlas was not regenerated.** `tools/assetgen` now says 348 × 270, but
`client/public/assets/` still contains the old 290 × 195 tile, so the committed assets are
**stale relative to the generator**. Nothing on screen is wrong today — step 03 draws no tile —
and the dev console warns about it on every load.

Why it is blocked, measured rather than assumed:

```
$ python3 --version
Python 3.9.6
$ command -v python3.11 python3.12 python3.13     → (nothing)
$ python3 -c "import PIL"
ModuleNotFoundError: No module named 'PIL'
$ ls tools/assetgen/.venv                          → No such file or directory
$ python3 tools/assetgen/pack.py
ModuleNotFoundError: No module named 'PIL'
```

The only route to 3.11+ here is a Homebrew install. **I did not install one** — that is a
system-level change, and `docs/decisions.md` records two prior sessions being told not to. Say
the word and I will; otherwise:

```bash
python3.11 -m venv tools/assetgen/.venv
tools/assetgen/.venv/bin/pip install -r tools/assetgen/requirements.txt
tools/assetgen/.venv/bin/python tools/assetgen/pack.py
tools/assetgen/.venv/bin/python tools/assetgen/manifest.py
tools/assetgen/.venv/bin/python tools/assetgen/mock.py
```

Afterwards the `STALE ASSET` warning stops, `lobby.tile.placeholder` reads 348 × 270 / 696 × 540
in both atlases, and this is also the first real opportunity to run the
**regenerate → `git status` clean** reproducibility check that has been pending since step 00.

### Owed by the owner's session, not this one

Four documentation corrections. **None of these files were edited.**

1. **`docs/ART-BRIEF.md`** — horizontal padding **16 → 32**.
2. **`ERRATA-design-brief.md`** — §1.2 is currently in the "Nothing below has changed" list and
   should not be; plus a superseding entry, "230px wide column" → **380 × 560**.
3. **`ARCHITECTURE.md` §6.1** — a line saying the lobby's bottom bar (86) and the game's (78) are
   **different bars**.
4. **`docs/ART-BRIEF.md`** — the tile entry at **348 × 270 (@2x 696 × 540)**, alongside the
   padding correction in (1).

## Not done here, deliberately

No tiles, no tile component, no tile config array, no hero art, no PLAY button, no jackpot line
— the hero column and all four tile slots are **empty rectangles** (step 04). No catalog, no
`SlotConfig`, no HTTP client, no fetch (step 04). No router, no routes, no navigation, no
`client/src/router/` (step 05). No hover states. No bottom bar buttons — the band is reserved
space, not a bar, and it has no asset. No scale-to-fit and no letterbox (step 07). No
`TopBarPixiView` (step 08). Nothing under `packages/`, `services/` or `games/`. `core/app.ts`
and `scaffold-rectangle.ts` both survive untouched but unimported.

Step 04 is the platform service and the catalog. We do not start it now.
