# Step 08 — Top bar, second view

`ARCHITECTURE.md` §13 row 08, §6.3. **Done when:** *"The bar looks identical on both screens;
changing one layout number moves both."* Both are measured below, not asserted.

The MVC split built at step 02 was built for this step and nothing else. Six steps later the
question it was built to answer gets asked: **does adding a second renderer force a change in the
model?** It does not. `TopBarModel.ts` is byte-identical to what step 02 wrote.

---

## What was built

`TopBarPixiView` draws the top bar on the game screen, from the same `core/layout.ts` positions
and the same manifest ids as the DOM bar, against the same model and the same controller. The
controller grew `attach`/`detach`; the DOM view grew `setVisible`; `GameScene` builds the Pixi
view and hands it to the controller; `main.ts` passes the controller into `GameScreen`.

### New files — one line each

| file | what it is |
|---|---|
| `client/src/ui/topbar/TopBarView.ts` | The three interfaces the bar's files agree on — `TopBarView` (render / setVisible / destroy), `TopBarIntents` (four presses), `TopBarViewHost` (attach / detach, extending the intents). Pixi-free, DOM-free, one type import. **Today:** the contract between the controller and two views. **Later:** unchanged in shape — steps 12, 21 and 22 write to the *model*, not to this. **Why it is not still inside `TopBarController.ts`:** three files now need these types, and one of them (`TopBarPixiView`) lives in the renderer chunk while another (`GameScreen`) lives in the lobby's bundle. Leaving them in the controller would have both of those naming the controller's module, and the day one of those `import type`s loses the word `type`, the controller joins the renderer chunk with nothing to complain. Same split, same reason, as `router/Screen.ts` sitting beside `Router.ts`. |
| `client/src/ui/pixiAssets.ts` | `ui/domAssets.ts`'s twin: id in, **display object** out. `pixiSprite(assets, id, at)`, `frameTexture(frame, dynamic)`, `bitmapFontFamily(assets, weight)`. **Today:** serves both Pixi views. **Later:** step 13's symbols and step 19's overlay ask it for their art. **Why it exists now and not at step 06:** step 06 wrote `sprite()` and `frameTexture()` as private helpers inside `GameScene.ts`, correctly — there was one caller. There are two now, and `frameTexture`'s thirty-line header is knowledge found the hard way; a second copy is a copy that goes stale. |
| `client/src/ui/topbar/TopBarPixiView.ts` | The bar, drawn in Pixi, for the game screen. **Today:** sixteen display objects, the same four re-rendered. **Later:** step 21's `fitText` replaces the fixed type sizes here and in the DOM view at once. **Why here rather than in `game/`:** it is the top bar, which belongs to no screen; `game/` is the screen that happens to host it. It is reachable only from `GameScene.ts`, which is what keeps it in the renderer chunk. |

### Changed files — what, why, and what would have broken

**`client/src/ui/topbar/TopBarController.ts`** — the substantive change. One `#view` became one
`#pageView` (page lifetime, built by the factory, hidden not destroyed) plus a `Set` of
`#screenViews`. `#renderAll` is now the one place state reaches a view. `attach(view)` adds,
hides the page view, and paints the new view immediately; `detach(view)` removes, and shows the
page view again if that was the last one. `destroy()` clears the set and destroys **only** the
page view. It now implements `TopBarViewHost` as well as `TopBarIntents`.
*Would have broken otherwise:* with one swapped reference, a stale `detach` from a screen already
replaced would silently unhook the **new** screen's view — and there would be nothing to push
state to two views through.

**`client/src/ui/topbar/TopBarDomView.ts`** — three changes, all small.
(1) imports its interfaces from `./TopBarView` instead of from `./TopBarController`;
(2) gains `setVisible(visible)`, which sets `display` to `''` or `'none'`;
(3) its two `'0'` literals for the bar's origin now read `topBar.background`.
*Why `display: none` and not `visibility: hidden`:* `#top-bar` is z-index 1 and the game canvas is
z-index 0, so a merely invisible bar is still the topmost element at every point it covers and
**swallows every press aimed at the Pixi bar underneath**. That is watched failing in test G.

**`client/src/core/layout.ts`** — one addition: `topBar.background = { x: 0, y: 0 }`.
*Why:* a coordinate moving **into** the file, not a new one invented. The DOM view wrote
`left: '0'` from step 02; the Pixi view needs the same point, and `game.background` is already in
this file for the identical stated reason — *"no coordinate appears anywhere except
core/layout.ts has no exception for the easy ones"*. **No other number in the file changed.**

**`client/src/game/GameScene.ts`** — four changes.
(1) `sprite()` and `frameTexture()` **moved out** to `ui/pixiAssets.ts`, unchanged; the four
sprite lines now say `pixiSprite`.
(2) `idleMessage` asks `bitmapFontFamily(shell, 700)` instead of looking the font up inline — and
its `fontFamily` is now the **manifest id**, not `'Poppins'`. That is a behaviour change forced by
§4's finding below.
(3) builds `TopBarPixiView` into `app.stage` **as a sibling of `root`**, attaches it, and in
`destroy()` detaches then destroys it *before* `root.destroy(...)`. A sibling rather than a child
because `root.destroy({ children: true })` knows nothing about the controller still holding a
reference.
(4) `measure()` walks **the whole stage** rather than `root.children`, and reports two decimals
rather than whole pixels. *Would have broken otherwise:* the ten-lap sprite-bounds hash is
computed from this table, and a table built from `root.children` would be blind to the sixteen
objects this step added — the same defect the maintenance pass found in the canvas pixel hash,
one step later. The two decimals matter because rounding `x` and `width` independently moved a
derived **centre** by up to half a pixel, which is the quantity test A compares.
(5) `borrow(shell, 'topbar.bg')` — a fifth shared source, because the bar draws from
`topbar-bg.png` and the over-destroy check is only as good as the list it walks. The bitmap fonts
are deliberately **not** in that list: they are not Textures and a row that could only throw is
worse than an honest gap.

**`client/src/game/GameScreen.ts`** — one constructor parameter, `topBar: TopBarViewHost`, held
and passed to `createGameScene`. Used nowhere else in the file. *Why it is not the controller
class:* so the screen cannot reach the model, the DOM view, or `destroy`. *Why the screen does not
build the view itself:* this file is statically imported by `main.ts`, so anything it names at the
top is in the lobby's bundle.

**`client/src/main.ts`** — the route table passes `controller` to `new GameScreen(...)`, plus
header corrections. `controller` is declared **below** `resolve`, which is safe rather than
accidental: `resolve` is not called until `router.start()` at the bottom of the file. The cycle
resolve → controller → router → resolve is real and exactly one edge must be deferred; this is the
second, beside `onHome`. Step 06's prediction that "step 08's `TopBarPixiView` is a second view
built by the same controller, a few lines down" was **half wrong and is corrected in the header**:
same controller, but not built here, because building it here would put the renderer in the
lobby's bundle.

---

## 1 · Lifetime — a refinement of a recorded decision, not a reversal

Step 06 recorded:

> *"The bar is built before the router and outlives every screen, because it is the one thing on
> the page that does not belong to a screen (§6.3). What would have broken otherwise: a bar torn
> down and rebuilt per route would be two bars wearing the same name."*

**That decision is intact.** It is about the bar's STATE, and the state has not moved:

- **The model and the controller keep page lifetime.** Unchanged. Two models would be two sources
  of truth, which is exactly what that line protects. `TopBarModel.ts` was not edited at all.
- **The views get screen lifetime — because one of them physically must.** A Pixi view lives
  inside an `Application`, which steps 06 and 07 established is created on entry and destroyed on
  exit. §6.3 has always called for two *views*.

### The ruling as built

- The controller holds **attached views** and pushes state to all of them. Attach/detach, a `Set`,
  not a swapped reference.
- The DOM view keeps page lifetime and is **hidden** when the Pixi view attaches, **shown** when
  it detaches. Never destroyed.
- The hide is triggered by **the Pixi view attaching**, not by navigation.

### Why hide-on-attach, measured

The game screen's chunk and pack take time to load. If the DOM bar disappeared at navigation there
would be a visible gap with no bar at all, for exactly as long as that took — longest on the
slowest connection, which is the worst place to put it. Hiding on attach closes that gap **by
construction** rather than by timing.

**It also paid off somewhere nobody designed for.** When the game screen fails to boot (test H's
falsified `game.frame`), `attach` never runs, so the DOM bar simply stays up and the error box is
drawn under a working bar. Measured: `domBarDisplay: "block"` with `window.game === undefined`.

---

## 2 · The chunk boundary

`TopBarPixiView` imports Pixi; the controller does not and must not. The view interface lives in
`TopBarView.ts`, which imports one type and nothing else. `TopBarPixiView.ts` is named by exactly
one module — `game/GameScene.ts` — which is itself reachable only through the single dynamic
`import()` in `game/GameScreen.ts`.

**The controller never needed to import the Pixi view to type anything.** That was the stated
signal for the interface being in the wrong place; it never fired.

Re-measured on the built site — see test E. `/` still fetches **two JS files and no renderer
chunk**.

---

## 3 · What the Pixi bar draws

All sixteen. Same art ids, same `core/layout.ts` positions, same manifest sizes and anchors, same
derivations (progress, caption string, fill width computed in the view from the model's three raw
level numbers).

`home` is live and enabled on a game route. `profile`, `store` and the hamburger menu are drawn,
positioned, hit-testable and log a click. The level bar sits at the fixed percentage the DOM bar
already uses (1320 / 2000 → 132 of 200 px). **"Inert is a state that gets built."**

Two implementation notes:

- **The fill is clipped by narrowing its own texture frame**, not by a mask and not by a scale.
  Pixi has no `overflow: hidden`; the two candidates were a `Graphics` rectangle mask — and this
  file contains no `Graphics` — or the texture frame, which is smaller and needs no second display
  object. Both show less of the art rather than squashing it. `dynamic: true` on that texture is
  load-bearing: a Sprite subscribes to its texture's `update` event only when the texture declares
  itself dynamic, and without the subscription the sprite's **bounds** would keep the full width
  while the picture narrowed — a measurement that passes while the screen is wrong.
- **A disabled `home` is a tint and an alpha, and is never reached in v1.** `home` is disabled only
  in the lobby and the lobby has no Pixi bar. It is implemented anyway, because a view renders the
  state it is *given*, not the state it expects.

---

## 4 · The bitmap font, on the disputed number — reported, not resolved

`fonts.py` was **not** re-run. Regenerating a font is a layout change and the ruling stays the
owner's.

### 4a · The measurement asked for: `50,000,000` in both type stacks

| | rendered width of `50,000,000` at 20px |
|---|---|
| DOM bar — Poppins Bold `.woff2` | **115.77 px** (measured off the live element; `measureText` agrees at 115.76) |
| Pixi bar — `poppins-bold-64.fnt` as committed (digit `xadvance` **43**) | **118.75 px** |
| the same file regenerated on macOS (digit `xadvance` **44**) | **121.25 px** |

They do not agree, and they were never going to. Measured per-glyph advances at 64px:

| | digit | comma |
|---|---|---|
| the `.woff2` the DOM bar paints with | **41.728** | 18.368 |
| the `.fnt` the Pixi bar paints with | **43** | 18 |

**The `.fnt`'s 43 is not a rounding of the woff2's 41.728 — it is a different figure set.** The
manifest says so in its own `use` field: *"Digits are tabular."* `fonts.py` bakes tabular figures,
which are wider than Poppins' proportional ones by construction. So the disputed 43-vs-44 is the
rounding of a **tabular** advance, and the DOM/Pixi width difference of 2.98 px is the
proportional-vs-tabular difference, not an error in either file.

### 4b · Does the disputed number move anything? Today, no. At step 21, yes.

| string | at 43 | at 44 | `maxWidth` |
|---|---|---|---|
| `50,000,000` (today's balance) | 118.75 | 121.25 | 186 |
| `1,000,000,000,000` (§6.4's own stress case) | 197.19 | 201.25 | 186 |

The balance is **centred** at x 301 and nothing is positioned relative to it, so at 43 it spans
241.6–360.4 and at 44 it would span 240.4–361.6 — 1.25 px wider on each side, comfortably inside
the 250-wide pill and clear of the coin (which ends at 177). **Nothing on the bar moves.**

Where it does matter is step 21: both stress-case widths exceed `maxWidth` 186, so `fitText` will
shrink, and the required factor changes from 186/197.19 = **0.943** to 186/201.25 = **0.924** — a
2% difference in rendered type size. That is the step at which the ruling has consequences.

### 4c · FINDING — both `.fnt` files declare `face="Poppins"`, so they collide in Pixi's cache

This step is the first to load two bitmap fonts at once, and it immediately produced:

```
PixiJS Warning:  [Cache] already has key: Poppins-bitmap
```

Confirmed at source. `client/public/assets/v1/fonts/`:

```
poppins-bold-64.fnt   : info face="Poppins" size=64 bold=1 ...
poppins-medium-64.fnt : info face="Poppins" size=64 bold=0 ...
```

and Pixi 8.20.1's bitmap-font cache plugin (`loadBitmapFont.mjs`):

```js
out[`${asset.fontFamily}-bitmap`] = asset;   // fontFamily comes from `info face=`
```

So the second file to land collides with the first, and **`fontFamily: 'Poppins'` resolves to
whichever won the load race**. The manifest cannot separate them either — both entries give
`family: "Poppins"`. Left alone, the caption's weight would have depended on network timing.

**Worked around without touching the art, and the workaround is the project's own rule.** The same
cache plugin registers a font under every *key* it was loaded with, so `bitmapFontFamily` loads
with `alias: font.id` and returns that id. `bitmapfont.bold` and `bitmapfont.medium` are now usable
`fontFamily` values — by id, never by path (§6.4), for type exactly as for pictures. No filename is
written and nothing depends on which file won.

**The warning is deliberately left in the console.** It is the thing that points at the real
defect, which is in `tools/assetgen/fonts.py`: two faces of one family are being written with an
identical `face` name. **Raised for the owner, not fixed** — carried into the surviving debt list
as item 4.

---

## 5 · How "identical" was proved, and why not with pixels

Debt item 3 stands: the canvas readback is a cleared framebuffer, so a screenshot diff of the two
bars would compare a real DOM bar against a black rectangle and could not fail.

But **geometry is the right test on the merits**, not merely as a workaround. §4 above measures
exactly how far apart a `.woff2` and a `.fnt` are on the same string; §6.3's requirement is about
SHAPE. So test A is element-by-element measured rectangles, and the ten-lap check uses the
**sprite-bounds hash** the maintenance pass introduced — now covering 23 display objects instead of
6, because the bar's sprites joined the scene. It was re-proved sensitive before being trusted.

`preserveDrawingBuffer: true` and Pixi's `extract` API remain the two routes to a real readback and
**both remain decisions, not fixes.** Neither was taken.

---

## ACCEPTANCE TESTS — raw output

Measured on the dev server at `1300 × 900` unless a test says otherwise. Both bars are measured in
**logical stage pixels**: the DOM side's `getBoundingClientRect` divided by the stage-fit scale with
the stage's origin subtracted, the Pixi side's `getBounds()` as reported.

### A · The bar is identical on both screens

The pairing between the two tables is **checked, not assumed**: every DOM element that carries the
art id that drew it (`data-asset-id`, 11 of them) must match the label its row claims.
`pairingMismatches = []`.

```
allSame=true  domDisplayOnGame=none  pairing=[]

label                    kind   dom=[x,y,w,h]                   pixi=[x,y,w,h]                   anchor dom      anchor pixi
topbar.bg                sprite [0,0,1180,66]                   [0,0,1180,66]                    (590,33)        (590,33)     SAME
topbar.home              sprite [18,11,44,44]                   [18,11,44,44]                    (40,33)         (40,33)      SAME
topbar.profile.ring      sprite [70,-1,68,68]                   [70,-1,68,68]                    (104,33)        (104,33)     SAME
topbar.avatar.default    sprite [76,5,56,56]                    [76,5,56,56]                     (104,33)        (104,33)     SAME
topbar.balancePill       sprite [136,7,250,52]                  [136,7,250,52]                   (261,33)        (261,33)     SAME
topbar.coin              sprite [143,16,34,34]                  [143,16,34,34]                   (160,33)        (160,33)     SAME
topbar.balanceText       text   [243.12,18,115.77,30]           [241.63,15.19,118.75,28.44]      (301.01,33)     (301.01,33)  SAME
topbar.store             sprite [490,7,200,52]                  [490,7,200,52]                   (590,33)        (590,33)     SAME
topbar.store.icon        sprite [516,21,24,24]                  [516,21,24,24]                   (528,33)        (528,33)     SAME
topbar.storeLabel        text   [575.33,19.25,57.34,27.5]       [575.31,16.97,57.38,25.59]       (604,33)        (604,33)     SAME
topbar.levelBadge        sprite [738,11,44,44]                  [738,11,44,44]                   (760,33)        (760,33)     SAME
topbar.levelBadgeText    text   [753.23,18,13.55,30]            [753.28,15.19,13.44,28.44]       (760.01,33)     (760,33)     SAME
topbar.levelTrack        sprite [790,26,200,14]                 [790,26,200,14]                  (890,33)        (890,33)     SAME
topbar.levelFill         sprite [790,26,132,14]                 [790,26,132,14]                  (856,33)        (856,33)     SAME
topbar.levelCaption      text   [791,41.5,74.75,15]             [791,40.09,74.84,14.22]          (791,49)        (791,49)     SAME
topbar.menu              sprite [1118,11,44,44]                 [1118,11,44,44]                  (1140,33)       (1140,33)    SAME
```

**All twelve sprites: rectangle-identical to the pixel.** The four text elements have different
boxes, which is §4's subject and is expected — but their **anchor points**, which are what
`core/layout.ts` actually stores, agree to within 0.02 px.

#### A finding inside test A: Pixi's own text bounds are displaced, and the ink is not

The four text rows' *y*-anchors first came out 3.2–3.6 px apart. That was **the measurement, not
the picture**. Pixi 8.20.1's `BitmapText.updateBounds()`:

```js
bounds.minY = -anchor._y * (height + offset);   // offset = font lineHeight - base
bounds.maxY = bounds.minY + height;             // …but maxY does not include it
```

so the reported box sits `anchor.y × offsetY × scale` **above** the glyphs it contains. For these
fonts `offsetY = lineHeight − base = 91 − 68 = 23` at 64px. Correcting by that derived constant
puts all four exactly on their layout point:

```
balanceText     fontSize 20  reported 29.41 + 23/64*20*0.5 = 33.004   layout says 33   ✓
storeLabel      fontSize 18  reported 29.77 + 23/64*18*0.5 = 33.004   layout says 33   ✓
levelBadgeText  fontSize 20  reported 29.41 + 23/64*20*0.5 = 33.004   layout says 33   ✓
levelCaption    fontSize 10  reported 47.20 + 23/64*10*0.5 = 48.997   layout says 49   ✓
```

Four different type sizes, one derived constant, four exact hits — which is what tells a real
displacement apart from a fudge factor. **Confirmed independently by eye** before it was trusted:
the DOM bar was un-hidden over the Pixi one with its text tinted red, and every string —
`50,000,000`, `STORE`, `4`, `66% TO LEVEL 5` — rendered as one crisp string rather than as doubled
text, at a scale where 3.6 logical px would have been ~2.4 screen px of obvious offset.

**Nothing in the product reads `BitmapText` bounds**, so this affects the instrument only. It is
the mirror image of debt item 3: there the check was blind, here it is pessimistic.

#### The one real difference between the two bars: the profile ring's 1px overhang

`topbar.profile.ring` is **68 px tall on a 66 px bar** — the only element on the bar that exceeds
it. Anchored at y 33, it spans y ∈ [−1, 67].

- The DOM bar has `overflow: hidden` on a 66-tall root, so it **paints 1180 × 66** and the ring's
  top and bottom rows are clipped.
- The Pixi bar has no clip — Pixi has no `overflow`, and the only mechanism is a mask, which is a
  `Graphics` call — so its container bounds read **`top-bar x=0 y=-1 1180×68`** and it paints one
  extra row at y 66 over the game background.

**Raised, not fixed.** The geometry of every element is identical (the table above); what differs
is one row of clipping. The fix is a mask, and a mask is a `Graphics` call, which CLAUDE.md speaks
to — so it is the owner's ruling, not this step's. Carried as surviving debt item 5.

### B · Changing one layout number moves both

`topBar.levelBadge` `x: 760` → `700`, one line in `core/layout.ts`, then put back.

```
topbar.levelBadge      dom=[678,11,44,44]        pixi=[678,11,44,44]         anchorDom=(700,33)   anchorPixi=(700,33)   SAME
topbar.levelBadgeText  dom=[693.23,18,13.55,30]  pixi=[693.28,15.19,13.44,28.44]  anchorDom=(700.01,33)  anchorPixi=(700,33)  SAME
topbar.levelTrack      dom=[790,26,200,14]       pixi=[790,26,200,14]        anchorDom=(890,33)   anchorPixi=(890,33)   SAME
topbar.levelFill       dom=[790,26,132,14]       pixi=[790,26,132,14]        anchorDom=(856,33)   anchorPixi=(856,33)   SAME
topbar.levelCaption    dom=[791,41.5,74.75,15]   pixi=[791,40.09,74.84,14.22] anchorDom=(791,49)  anchorPixi=(791,49)   SAME
topbar.store           dom=[490,7,200,52]        pixi=[490,7,200,52]         anchorDom=(590,33)   anchorPixi=(590,33)   SAME
allSame=true
```

**One number moved two elements per view — the badge sprite and the badge number — by the same 60
px in both views, and moved nothing else.** The badge chosen deliberately because two things read
it: a number that moved only one element would not have distinguished "both views read the layout"
from "both views happen to agree".

### C · The handover under throttling — **no frame with no bar**

Every request for the game's pack held for 2000 ms, which is what a slow connection does to
`GameScreen#boot`'s `Promise.all`.

**The instrument had to be changed, and the reason is worth keeping.** `requestAnimationFrame`
sampling is unusable in this harness: with the Browser pane not compositing, rAF was throttled to
~1 Hz in the first run and delivered **zero** callbacks across five seconds in the second. A
sampler that does not run cannot report a gap. So the measurement is **task-level**: a paint can
only happen *between* tasks, so a state that no task ever observes is a state no frame can ever
show — which is a stronger claim than frame sampling, not a weaker one.

```
packDelayMs: 2000
navigate → attach: 2129 ms
task samples at 4 ms:                    1243
samples with NO bar visible:                0
largest gap between samples:          under 30 ms (no gap exceeded it anywhere in the 5 s)

last sample with the DOM bar shown:   t = 4282.1   D-
attach() (the hide):                  t = 4286.4
next sample:                          t = 4286.7   -P      <- 0.3 ms later, Pixi bar present
```

**There is no bar-less state, at any granularity the platform can paint at.** The reason is
structural rather than lucky: `createTopBarPixiView` adds the whole bar to the scene graph
*before* `attach` is called, so at the instant the DOM bar is hidden the Pixi bar already exists;
and the next rendering opportunity runs Pixi's ticker (a rAF callback) before paint, so the hidden
DOM bar and the drawn Pixi bar land in the same composite.

### D · Clicks

`elementFromPoint` at each button's anchor, on the game screen, with the DOM bar hidden:

```
barDisplay: none    #top-bar z-index: 1    #game-root z-index: 0
home  (40,33)   -> CANVAS
profile (104,33)-> CANVAS
store (590,33)  -> CANVAS
menu  (1140,33) -> CANVAS
balancePill     -> CANVAS
mid-game (590,400) -> CANVAS
```

Real clicks (not dispatched events) at those points, on the game screen:

```
[topbar] profile pressed — inert in v1 (ARCHITECTURE §6.3)
[topbar] store pressed — inert in v1 (ARCHITECTURE §6.3)
[topbar] menu pressed — inert in v1 (ERRATA §1.8)
```

`home` on the Pixi bar:

```
route: "/"   domBarDisplay: "block"   window.game: null
#stage-root children: ["top-bar","lobby"]   lobby regions: 7
```

On the lobby, the DOM bar: `home` is `disabled: true` with
`filter: grayscale(1) brightness(0.55)`, a click on it leaves the route at `/`, and one click on
`store` logs exactly once:

```
lobbyStorePress: ["[topbar] store pressed — inert in v1 (ARCHITECTURE §6.3)"]
```

*(An earlier run of this showed every press logged twice. That was the test's own
`console.log` wrapper installed twice over the same array, not a doubled intent — re-run from a
clean page load, one press logs once.)*

### E · The chunk split, re-measured on the BUILT site

```
$ pnpm -r build          EXIT=0
25 JS chunks

index.html loads 2 JS files:
  ./assets/index-HAHjcI_e.js   19,355 bytes
  ./assets/money-D7-LeY0V.js    5,048 bytes

renderer markers in EVERYTHING the lobby fetches:
  pixi                 0
  BitmapText           0
  Texture              1      <- see below
  Container            0
  Application          0
  Sprite               0

renderer chunk:  assets/GameScene-jsYOtoec.js   46,815 bytes
  BitmapText          11
  topbar.levelFill     2
  topbar.balancePill   1

client/dist/games/dragon-run/:  assets          (only assets/ — never math/)
reelStrips.json / paylines.json in dist:  0
debugOutline in dist:  0 files
```

The single `Texture` hit in the entry is the string
`"assets/getTextureBatchBindGroup-B05Qra7O.js"` inside Vite's preload **manifest** — a chunk
filename in a table, not code, and those files are fetched only when the dynamic import runs.

**The second file `/` fetches changed identity, and that is worth recording.** Built at HEAD for
comparison:

```
HEAD:     index-D_I2bEYe.js  +  preload-helper-Bgec_v3R.js     25 chunks
step 08:  index-HAHjcI_e.js  +  money-D7-LeY0V.js              25 chunks
```

Still two files, still zero `pixi`, same chunk count. `money-*.js` is the **shared kernel** —
`core/layout.ts`'s `topBar` object plus `core/money.ts` — hoisted into its own chunk because
`formatCoins` is now called from *both* sides of the chunk boundary, and the tiny preload helper
folded into the entry. A shared kernel chunk is the correct shape for a number two renderers must
agree on.

### F · Ten laps with the Pixi bar in the scene

Instrumented **after** page load, so the listener and context columns are per-lap **deltas**
rather than the absolutes step 07 printed. That is the right question here: *does a lap add
anything a lap does not remove?*

```
lap  1  GAME  canvas=1 glMade=3  pointerup=1 mql=1 kids=2 dom=29 domBar=hidden fit=1.101695 ticker=2 objs=23 uids=[3,4,5,6,9] anyDestroyed=false sprites=-2042024947
lap  1  LOBBY canvas=0 glMade=3  pointerup=0 mql=0 kids=2 dom=38 domBar=shown  fit=1.101695 handle=null
lap  2  GAME  canvas=1 glMade=4  pointerup=1 mql=1 kids=2 dom=29 domBar=hidden fit=1.101695 ticker=2 objs=23 uids=[3,4,5,6,9] anyDestroyed=false sprites=-2042024947
lap  2  LOBBY canvas=0 glMade=4  pointerup=0 mql=0 kids=2 dom=38 domBar=shown  fit=1.101695 handle=null
…
lap 10  GAME  canvas=1 glMade=12 pointerup=1 mql=1 kids=2 dom=29 domBar=hidden fit=1.101695 ticker=2 objs=23 uids=[3,4,5,6,9] anyDestroyed=false sprites=-2042024947
lap 10  LOBBY canvas=0 glMade=12 pointerup=0 mql=0 kids=2 dom=38 domBar=shown  fit=1.101695 handle=null

sessionOpens after 10 laps: 1
GAME  rows identical lap 1..10 (glMade excluded, cumulative by design): true
LOBBY rows identical lap 1..10 (same exclusion):                        true
sprite-bounds hash lap 1 === lap 10: true  (-2042024947)
```

Nothing grows. Identical to step 07 and to the maintenance pass in every shared column: ticker 2,
one `MediaQueryList` listener per visit and none left behind, live canvases 1 / 0,
`#stage-root.children` 2, DOM 29 / 38, one session. `objs` is 23 — the game shell's 6 (container
plus five) and the bar's 17 (container plus sixteen).

`uids` is now **five** sources rather than four; `topbar-bg.png` joined, and `anyDestroyed` is
`false` on every lap, so the bar borrows from the shared cache without releasing anything it
borrowed.

**The `window`-listener instrument was wrong on its first cut, and the correction is the useful
part.** One signed counter per event type went **negative** and kept falling:

```
raw tallies over the ten laps:
  adds    = {"pointerup": 10}
  removes = {"resize": 30, "pointerup": 10, "keydown": 10}
```

`pointerup` is 10 added and 10 removed — **exactly one `window` listener per visit to the game,
removed on exit**, which is step 07's number. The `resize: 30` and `keydown: 10` removes have
**zero** matching adds: they are no-op `removeEventListener` calls in Pixi's teardown for listeners
it never added under this configuration, three and one per `Application`. A counter that a no-op
can drive negative is not measuring what it claims to; adds and removes are now tallied separately.

**The sprite-bounds hash was re-proved sensitive before being trusted**, exactly as the
maintenance pass proved it:

```
hash of the live 23-object table:                 -2042024947
the same table with ONE bar sprite moved by 1 px:    69265422
sensitive: true
```

### G · WATCHED FAILING — both directions

**(1) `detach` without showing the DOM view.** The one line in `TopBarController.detach` commented
out; enter the game, press home:

```
route: "/"   domBarDisplay: "none"   window.game: null
#stage-root children: ["top-bar","lobby"]   canvases: 0
```

The lobby renders with **no top bar at all** — the MOST POPULAR badge sitting against the top of
the stage where the bar should be. Restored; the bar comes back.

**(2) `attach` without hiding the DOM view.** The other line commented out; enter the game:

```
domBarDisplay: "block"   pixiBarPresent: true
elementFromPoint(40,33)   -> BUTTON[topbar.home]
elementFromPoint(590,33)  -> BUTTON[topbar.store]
```

**Two bars at once — and the screenshot looks perfect**, because they are superimposed to the
pixel (which is test A, arriving as a liability). The failure is invisible to the eye and obvious
to `elementFromPoint`: the hidden-bar-that-is-not-hidden is z-index 1 over the canvas's 0, so
**every press aimed at the Pixi bar lands on the DOM one instead**. That is why §1 asked for
`elementFromPoint` and a real click rather than reasoning about `display: none`, and it is why the
hide is `display: none` and not `visibility: hidden`. Restored; `elementFromPoint` reads `CANVAS`
again (test D).

### H · Still true from steps 03–07 and the maintenance pass

**The lobby's seven regions**, at their post-centring coordinates:

```
regions 7
middle                               x=   0 y= 66 1180×648
heroColumn — MOST POPULAR, reserved  x=  32 y=126 380×560
tileSlot 1                           x= 432 y=126 348×270
tileSlot 2                           x= 800 y=126 348×270
tileSlot 3                           x= 432 y=416 348×270
tileSlot 4                           x= 800 y=416 348×270
bottomBar — reserved, empty in v1    x=   0 y=714 1180×86
```

**The game's twenty-one**, and the frame at x 122 with the middle column at 590:

```
game regions outlined: 21
middle — 1180×656                    x=0   y=66  1180×656
jackpotStrip — reserved              x=122 y=80  936×44
reelFrame                            x=122 y=134 936×574
gridArea — frame inset by 10         x=132 y=144 916×554
cell r1c1 … r3c5                     x=133/317/501/685/869  y=145/331/517   178×180
bottomBar                            x=0   y=722 1180×78
winBox                               x=430 y=736 320×50

frame measured off the display object: x=122 y=134 936×574
middle column centre: 501 + 178/2 = 590
```

**`GRID_CLOSES` armed — both of its checks.** `CELL.width` 178 → 179:

```
layout: the 3×5 grid no longer fits its grid area.
  5 cells + 4 gaps = 919, grid area width  = 916
  3 rows  + 2 gaps = 552, grid area height = 554
A cell, the gap, or the grid area is wrong — design brief §3.
```

`REEL_FRAME.x` 122 → 94 (§3's superseded value):

```
layout: the derived grid centres no longer match the design.
  columns derived    = [194, 378, 562, 746, 930]
  the design says    = [222, 406, 590, 774, 958]
  rows    derived    = [235, 421, 607]
  the design says    = [235, 421, 607]
  ("the design" = design brief §3 AS AMENDED BY ERRATA-design-brief.md. The ROWS are
  §3's own; the COLUMNS are the errata's — §3 says [194, 378, 562, 746, 930], superseded
  when the reel frame was centred at x 122.)
One of the cell size, the gap, the frame padding or the frame origin has changed.
Either the change is wrong, or the errata needs another entry — this file is not
allowed to decide which.
```

**The frame guard armed.** `game.frame`'s height falsified in the game's manifest, 574 → 582:

```
Could not load "dragon-run"
Its asset pack was looked for at /games/dragon-run/assets/manifest.json.
layout: REEL_FRAME has gone stale against the manifest.
  core/layout.ts says = 936×574
  'game.frame' really is = 936×582
  The grid area is the frame inset by 10px, so it should be 916×562
  and core/layout.ts has it as 916×554. ALL FIFTEEN SYMBOL CELLS are positioned
  from the grid area, so every one of them has moved relative to the gold band.
  …
domBarDisplay: "block"    <- the DOM bar stays up when the screen fails to boot
```

All three restored afterwards; `git diff` on `core/layout.ts` is the twelve added lines for
`topBar.background` and nothing else, and the game's manifest is unchanged.

**`?debug=layout` moves nothing, on either screen.** The game screen's 23-object table with the
flag on and with it off:

```
objsOn  = 23   hashOn  = -2042024947
objsOff = 23   hashOff = -2042024947
identical: true   differingObjects: []
```

— the bar included. The lobby's seven regions are unchanged by it (they are the table above, taken
with the flag on).

**The stage-fit scale, agreeing across every reporter at three window sizes.**

```
win          screen        stageFit   #stage-root   #top-bar   tile     canvas   #game-root   letterbox   frame
900 × 700    lobby         0.762712   0.762712      0.762712   0.762712  —        —           0 / 90       —
900 × 700    /dragon-run   0.762712   0.762712      —          —         0.762712 0.762712    0 / 90       122,134,936×574
1280 × 720   lobby         0.900000   0.900000      0.900000   0.900000  —        —           218 / 0      —
1280 × 720   /dragon-run   0.900000   0.900000      —          —         0.900000 0.900000    218 / 0      122,134,936×574
1600 × 1000  lobby         1.250000   1.250000      1.250000   1.250000  —        —           125 / 0      —
1600 × 1000  /dragon-run   1.250000   1.250000      —          —         1.250000 1.250000    125 / 0      122,134,936×574
```

`allAgree: true` on all six rows, and the middle column centre is 590 at every size.
**Instrument note, stated rather than glossed:** *the Browser pane delivers no `resize` event when
its emulated viewport changes* — `window.innerWidth` updates and the listener never runs, so
`stageFit()` keeps the previous answer. This is the same limitation step 07 recorded for
devicePixelRatio. The event was therefore dispatched explicitly with
`window.dispatchEvent(new Event('resize'))`, which exercises the real listener and the real
`fitFor`; it does **not** prove the browser fires it, and the first run of this test (before the
dispatch was added) reported 0.762712 at all three sizes, which is what caught it.

**The tier lint, with no new exception.** `eslint.config.js` is untouched — `git diff` is empty —
and the rule still bites:

```
client/src/ui/topbar/TopBarPixiView.ts
  45:1  error  '../../../../games/dragon-run/src/index' import is restricted from being used by
        a pattern. Tier violation: nothing may import a game (Tier 3)… no step has yet.
        no-restricted-imports
✖ 1 problem (1 error, 0 warnings)
```

Removed; lint back to 0.

**`verify.py`:**

```
$ .venv/bin/python tools/assetgen/verify.py
comparing the working tree against HEAD
PASS — non-text assets pixel-identical; text assets within their envelopes.
VERIFY EXIT=0
```

No asset was regenerated this step. `fonts.py` was not run.

### I · Build and lint

```
$ pnpm -r build
BUILD EXIT=0

$ pnpm lint
LINT EXIT=0
```

---

## SURVIVING DEBT — carried forward, renumbered

Items 1–3 are the maintenance pass's, unchanged. Items 4 and 5 are new this step.

1. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
   Regenerates a shipped asset and moves the shell atlases' `verify.py` baselines. Until it is
   done, a catalog tile's live name has to sit at the **top** of the tile rather than at the
   bottom where `docs/reference/mock-lobby.png` puts it.
2. **`?debug=layout` does not survive a navigation.** A design decision about query-string
   handling, needing its own ruling. Unchanged by this step, and slightly more visible now that
   both screens carry a bar worth auditing.
3. **The ten-lap tables' canvas pixel hash measures a cleared framebuffer.** Replaced by the
   sprite-bounds hash, which this step extended to 23 objects and re-proved sensitive. A real
   framebuffer readback needs either `preserveDrawingBuffer: true` or Pixi's `extract` API, and
   both are decisions rather than fixes. **Neither was taken.**
4. **NEW — both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font
   cache.** `PixiJS Warning: [Cache] already has key: Poppins-bitmap`, every load. Worked around
   by addressing fonts by manifest id (§4c), which is the id-not-path rule and is arguably better
   than the `family` field was — but the underlying defect is in `tools/assetgen/fonts.py`, which
   writes two faces of one family under one name. **Fixing it regenerates a font, which is a
   layout change; the ruling is the owner's.** The console warning is left in place deliberately
   as the pointer to it.
5. **NEW — the Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does.**
   `topbar.profile.ring` is 68 tall on a 66 bar and is the only element that exceeds it. The DOM
   bar paints 1180 × 66 (`overflow: hidden`); the Pixi bar's container measures
   `x=0 y=-1 1180×68` and paints one row at y 66 over the game background. Every element's
   geometry is identical (test A); what differs is one row of clipping. **The only Pixi mechanism
   is a mask, and a mask is a `Graphics` call — a decision, not a fix.**
6. **NEW, minor — Pixi 8.20.1's `BitmapText` bounds are displaced upward** by
   `anchor.y × (lineHeight − base) × fontSize / 64` relative to the glyphs they contain. Nothing
   in the product reads those bounds, so this is a note for whoever next measures Pixi text (step
   21). The derivation and the four-size confirmation are in test A.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm -r build && pnpm --filter @rfs/platform start
```

```bash
pnpm dev
```

Open `http://localhost:5173/`, then click the Dragon Run tile.

### 1 · Look at it

The bar must be **the same bar** on both screens. Cross between them a few times and watch the
top 66 px: nothing should move, flicker, resize or change weight. On the game screen, press
`home` to come back.

### 2 · Break the thing the step is about

- **Move one number.** In `client/src/core/layout.ts`, change any `topBar.*` x or y — say
  `menu: { x: 1140 }` to `1000`. Both bars must move by the same amount. If only one moves, a
  view is carrying its own coordinate, which is the whole failure this step exists to rule out.
- **Break the handover.** In `client/src/ui/topbar/TopBarController.ts`, comment out
  `this.#pageView.setVisible(false)` in `attach`. The game screen now has **two** bars — and they
  look like one. Prove it with the console:
  ```js
  document.elementFromPoint(innerWidth/2, 30)   // BUTTON[topbar.store], not CANVAS
  ```
  Then put it back and comment out the `setVisible(true)` in `detach` instead: press `home` and
  the lobby has **no** bar at all.
- **Hide it the wrong way.** In `TopBarDomView.setVisible`, change `display` to `visibility`
  (`visible` / `hidden`). The game screen looks perfect and every press on its bar is swallowed by
  the invisible DOM one above it. This is the one that a screenshot cannot catch.
- **Destroy instead of hide.** Make `detach` call `view.destroy()` on the page view. Everything
  works once and the lobby is bar-less for the rest of the session.

### 3 · Break the chunk split

Add `import { createTopBarPixiView } from './ui/topbar/TopBarPixiView';` to the top of
`client/src/main.ts` and use it. `pnpm lint` and `pnpm -r build` both stay at **exit 0** while the
lobby starts downloading the renderer. The measurement is the only guard:

```bash
pnpm -r build && grep -o '/assets/[^"]*\.js' client/dist/index.html
```

Two files, and `grep -c pixi` on each of them must be 0.

### 4 · Break the model/view split

- In `TopBarModel.ts`, replace the `homeEnabled` **getter** with a stored boolean. Changing route
  stops moving the button — on both bars now, which is step 02's break test with twice the
  surface.
- Set `window.topBar.model.balance = 1_000_000_000_000` on the game screen. Both the number and
  its width change; note it overflows the pill, which is §4b's stress case and step 21's job.
- Set `window.topBar.model.xp = 2000`. The fill reaches the end of the track on both bars, clipped
  and not stretched — the rounded cap must stay round.

### 5 · MUST STAY WORKING

Everything in test H: seven lobby regions, twenty-one game regions, the frame at x 122 with the
middle column at 590, both `GRID_CLOSES` branches and the frame guard, `?debug=layout` moving
nothing, one stage-fit scale at every window size, the tier lint, `verify.py` PASS, ten laps
growing nothing, and one session however many times you cross between the screens.

---

**STOP.** Step 09 is the math data — six JSON files under `games/dragon-run/math/` plus a schema
validator — and it is not this step's. Nothing here touched maths, reels or symbols.
