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

**`.claude/launch.json`** — new, and not part of the step: tells the tooling how to start the
dev server (`pnpm --filter @rfs/client dev`, port 5173).

---

## The two measurements you asked for

### i · The band's right margin — **the band is lopsided, and the arithmetic is below**

Content box: **x 32 → 1148** (gutter 32 both sides), **width 1116**.

| From | To | Span | What it is |
|---|---|---|---|
| 0 | 32 | **32** | left gutter |
| 32 | 412 | 380 | `heroColumn` |
| 412 | 440 | **28** | gap, hero → tile grid |
| 440 | 730 | 290 | `tileSlot 1` / `3` |
| 730 | 750 | **20** | gap, column 1 → column 2 |
| 750 | 1040 | 290 | `tileSlot 2` / `4` |
| 1040 | 1148 | **108** | left over |
| 1148 | 1180 | 32 | right gutter |

**Left margin 32, right margin 108.** Three inconsistencies, none of which I have touched:

1. **The 108.** Nothing occupies it, and it is 3.4× the left gutter. The band reads
   left-weighted on screen.
2. **The two gaps disagree** — 28 between the hero and the grid, 20 between the grid's own
   columns. `mock.py`'s `x = 440 + j·310` produces the 20; the 28 falls out of wherever the hero
   happens to end.
3. **A third column does not fit.** At the same 310 pitch it would run 1060 → 1350, and the
   content box ends at 1148. So 108px is not "room for a bit more" — it is unusable at this
   pitch.

Vertically, same picture: rows at `y = 126 + i·220` with 195-tall tiles gives a **25px row gap**
(126→321, 346→541), while the badge-to-hero gap is **10**. And the grid bottoms out at **541**
inside a band whose hero runs to **686** — **145px of the tile grid's own height is unused**.

`290 × 195` is `lobby.tile.placeholder`'s art size and is not mine to change. **The gutters are
open, and I have changed none of them** — every number above is `mock.py`'s, carried into
`layout.ts` verbatim and written out literally there so the lopsidedness is visible in the source.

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
dist/assets/index-CppIDdHl.js  10.53 kB │ gzip: 3.92 kB
✓ built in 54ms
EXIT=0

$ ls -la client/dist/assets/*.js
-rw-r--r--@ 1 sarvagyasingh  staff  10531 Sep  5 12:58 client/dist/assets/index-CppIDdHl.js

chunks: 1
bytes:  10,531

$ ls client/dist/assets/ | grep -Ei 'geometry|renderer|rendertarget|buffer|canvaspool|webgl|webgpu|browserall|webworkerall|canvasutils|batch|init-'
(none)

$ grep -c -Ei 'pixi|WebGLRenderer|RenderTargetSystem|GraphicsContext' client/dist/assets/*.js
0
```

**720 modules → 14. 17 chunks → 1. 502,711 bytes → 10,531.** 492,180 bytes (481 KB) removed,
**97.9%** of the JavaScript. **PASS.**

> Sizes above are byte counts (`cat …/*.js | wc -c`), not `du`. `du` reports disk blocks and
> rounds 17 small files up to 536 KB — a 33 KB overstatement, and the reason the total is quoted
> as bytes throughout.

### B · The debug outlines are not in the production bundle

```
rfs-debug-layout         0 hits
#ff2d95                  0 hits
ff2d95                   0 hits
installLayoutOutlines    0 hits
debug=layout             0 hits
outlines on              0 hits

-- and the same greps against the SOURCE, to prove the needles are real --
rfs-debug-layout         1 hits in client/src
#ff2d95                  1 hits in client/src
installLayoutOutlines    3 hits in client/src
```

The second block matters: a grep that finds nothing anywhere proves nothing. **PASS.**

### C · Toggling the outlines moves nothing

Two ways, because one of them could be a coincidence.

**In-document toggle** — outlines removed with no reload, forced reflow, boxes re-read:

```
OUTLINES ON  -> OFF, same document
  middle                                         x=0 y=66 w=1180 h=648
  middle                                         x=0 y=66 w=1180 h=648
  heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=380 h=560
  heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=380 h=560
  tileSlot 1                                     x=440 y=126 w=290 h=195
  tileSlot 1                                     x=440 y=126 w=290 h=195
  tileSlot 2                                     x=750 y=126 w=290 h=195
  tileSlot 2                                     x=750 y=126 w=290 h=195
  tileSlot 3                                     x=440 y=346 w=290 h=195
  tileSlot 3                                     x=440 y=346 w=290 h=195
  tileSlot 4                                     x=750 y=346 w=290 h=195
  tileSlot 4                                     x=750 y=346 w=290 h=195
  bottomBar — reserved, empty in v1              x=0 y=714 w=1180 h=86
  bottomBar — reserved, empty in v1              x=0 y=714 w=1180 h=86

regions compared: 7
boxes that MOVED: 0
```

**Across a reload, with the flag absent entirely:**

```
NO FLAG (/?  no debug param)
  middle                                         x=0 y=66 w=1180 h=648
  heroColumn — MOST POPULAR, tiles at step 04    x=32 y=126 w=380 h=560
  tileSlot 1                                     x=440 y=126 w=290 h=195
  tileSlot 2                                     x=750 y=126 w=290 h=195
  tileSlot 3                                     x=440 y=346 w=290 h=195
  tileSlot 4                                     x=750 y=346 w=290 h=195
  bottomBar — reserved, empty in v1              x=0 y=714 w=1180 h=86

elements with an outline: 0
debug elements in the DOM: 0
styleSheets injected: 1
```

Identical to the pixel. **PASS.** It is structural, not lucky, for two independent reasons:
`outline` takes part in no layout calculation (a `border` would have), and every region is
already `position: absolute` at a rectangle from `layout.ts`, so there is no flow to disturb.

### D · Build and lint

```
########## FINAL: pnpm -r build ##########
Scope: 5 of 6 workspace projects
packages/math-engine build: Done
packages/contracts build: Done
games/dragon-run build: Done
services/platform build: Done
client build: ✓ 14 modules transformed.
client build: dist/assets/index-CppIDdHl.js  10.53 kB │ gzip: 3.92 kB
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
pnpm --filter @rfs/client dev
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

**Expect both to pass, and the bundle to have quietly gone from 1 chunk / 10,531 bytes to
5 chunks / 205,436 bytes.** Measured exactly that:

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

**Expect the bundle to stay at exactly 1 chunk / 10,531 bytes.** Verified: unchanged, byte for
byte. Types are erased before the bundler sees them and carry no runtime edge. So the rule to
carry forward is "a **value** import pulls the renderer in", not "the word pixi does".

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

### 6. Ask the background for a lane it cannot have

In `LobbyDomView.ts`, change `applyBackground(root, assets, 'lobby.bg')` to
`'lobby.badge.popular'`. **Expect a specific error, not a blank background:**

```
assets: 'lobby.badge.popular' is packed in an atlas and has no standalone file,
so it has no density lanes. Use frameFor() for an atlas asset.
```

Then try `'lobby.bgg'` and expect the other message, naming the id and listing the standalone
ids. Two messages because they need two different fixes.

### 7. MUST STAY WORKING — the top bar is exactly step 02's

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

## Outstanding — owed by the owner's session, not this one

Two documentation corrections that fall out of this step's decisions. **Neither file was
edited.**

1. **`docs/ART-BRIEF.md`** — horizontal padding **16 → 32**. Line 141's arithmetic
   (`800 − 66 − 86 = 648`) is right; the padding figure it sits beside is not.
2. **`ERRATA-design-brief.md`** — **§1.2 is currently listed in the "Nothing below has changed"
   section, which is now wrong.** It needs removing from that list, plus a superseding entry:
   design brief §1.2's "230px wide column" → **380 × 560**, on the grounds that
   `docs/ART-BRIEF.md` owns every asset's exact size and the asset is drawn at 380 × 560.

---

## Not done here, deliberately

No tiles, no tile component, no tile config array, no hero art, no PLAY button, no jackpot line
— the hero column and all four tile slots are **empty rectangles** (step 04). No catalog, no
`SlotConfig`, no HTTP client, no fetch (step 04). No router, no routes, no navigation, no
`client/src/router/` (step 05). No hover states. No bottom bar buttons — the band is reserved
space, not a bar, and it has no asset. No scale-to-fit and no letterbox (step 07). No
`TopBarPixiView` (step 08). Nothing under `packages/`, `services/` or `games/`. `core/app.ts`
and `scaffold-rectangle.ts` both survive untouched but unimported.

Step 04 is the platform service and the catalog. We do not start it now.
