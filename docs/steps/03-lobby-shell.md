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

**`client/src/core/layoutAudit.ts`** (128) — Tier 1. Where `core/layout.ts`'s numbers are checked
against the art they must fit. Today: `assertLayoutAnchors` re-does BAND_TOP's arithmetic against
the real manifest and **throws**; `auditReservedSizes` compares every reserved region to the asset
that will fill it and **returns** the disagreements. Later: every screen with reserved space uses
the same two — step 06's jackpot strip, step 07's reel frame — so "nothing stretches" is enforced
once instead of remembered per step. It is a separate file from `layout.ts` because `layout.ts`
must stay **pure and synchronous**: the moment it reaches into the manifest it stops being the file
you read top to bottom to find out where everything is. The literals live there; the checking lives
here, after the await. It is kernel and not `ui/` because it touches no DOM and step 08's Pixi
screens need the identical check without importing DOM code.

### Changes to existing files — what changed, and what would have broken

**`client/src/main.ts`** — **the deliverable.** Dropped `import { createApp }` and
`import { addScaffoldRectangle }` and their two calls; mounts `LobbyDomView` instead. Added the
DEV-gated dynamic import of the outlines, and `window.lobby` beside `window.topBar`.
*What would have broken otherwise:* nothing visible — which is the problem. The import graph
**is** the bundle. Leaving one `import` from `core/app.ts` reachable here keeps every byte of
pixi.js on a page that renders nothing with it, and no test in the project before this step
would have said a word about it.

**`client/src/core/layout.ts`** — `BADGE_GAP` promoted from an inline 10 to a named, exported
constant, so `assertLayoutAnchors` can re-do BAND_TOP's arithmetic against it and so its comment
can say out loud that it must not be merged into `BAND_GAP`. Also added a `lobby` region set (and
`Rect`, `stage`) beside the **untouched** `topBar`. The middle's height and the bottom band's `y` are **derived** from one
`LOBBY_BOTTOM_BAR_HEIGHT` constant, not typed.
*What would have broken otherwise:* if the middle's 648 were typed as a literal, deleting the
86px reservation would leave the middle unchanged and the reservation would be decorative. The
derivation is what makes break test 3 below actually prove something.

**`client/src/core/assets.ts`** — added `hasFrame(id)`, because "absent" and "wrong" are
different answers: the layout audit must SKIP a region whose art lives in a pack the client has
not loaded yet (the game's hero, until step 12) rather than report it as a mismatch. Asking
`frameFor` and catching its throw would turn a normal condition into exception handling. Also
added `densityUrlsFor(id)` and the `DensityUrls` type,
returning **both** lanes of a standalone asset. It reuses the same `name@2x.ext` derivation the
lane-picking code already does, hoisted into one `at2x` const so there is still exactly one
place a filename is derived. Throws two different messages: one for a typo, one for an atlas id
(which has no loose file), because those need different fixes.
*What would have broken otherwise:* `frameFor` only ever returns the **one** lane this module
picked at boot. Building `image-set()` from it would have meant writing `lobby-bg@2x.jpg`
somewhere in the lobby — a hardcoded filename, which is the rule this project is built around.

**`client/src/lobby/LobbyDomView.ts`** — every held region now declares the art that will fill it
(`artId`, or `null` for space that is never a picture), and `HeldRegion` extends the kernel's
`ReservedRegion`. The art id is declared in the **view**, not in `layout.ts`: which picture goes in
which rectangle is a screen's decision, and `layout.ts` holds no art ids at all.
*What would have broken otherwise:* the size audit would have had nothing to compare against, or
`layout.ts` would have grown asset ids and stopped being pure geometry.

**`client/src/ui/debugOutline.ts`** — the one-tile staleness check replaced by the general audit
over **every** region. *What would have broken otherwise:* it was scaffolding for one asset on one
step; the rule it actually enforces — nothing stretches — applies to every region on every step.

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

**One number is written rather than derived, deliberately — and it is now GUARDED.** `BAND_TOP`
is 126, which is `80 + 36 + 10`: the badge's top edge, the badge's height, the badge's gap. Only
the middle term is art, and it lives in the **manifest** (§6.4, step 02's positions-only
decision). Deriving it would mean either holding a copy of a number `layout.ts` does not own, or
reaching into the manifest — which would make `layout.ts` asynchronous and destroy the property
that makes it useful. So the literal stays, and `assertLayoutAnchors` re-does the addition
against the real manifest at boot and refuses to run if it stops holding. **A literal that cannot
silently go stale is a different thing from a literal nobody checks.** Test E below.

> A note on the formula, since it differed from the brief. The instruction wrote
> `BAND_TOP === topBar.y + badge.height + 10`, but `topBar.y` is 0, and `0 + 36 + 10 = 46`, not
> 126. I read it as the badge's **top edge** — `topBar.height + TOP_BAR_GAP` = `66 + 14` = 80 —
> which is also what the `80 + 36 + 10` in the same instruction says. Implemented as
> `topBar.height + lobby.topBarGap + badge.height + lobby.badgeGap`. Flagging the shorthand
> rather than silently correcting it.

**And one gap is deliberately not 20:** `BADGE_GAP`, the 10px above the band. It sits *between*
the badge and the band; `BAND_GAP` is the spacing *inside* the band. They are two different
measurements that happen to be near each other, and unifying them would be a coincidence dressed
up as a rule — the next person to change one would silently move the other. The constant now says
so in its own comment, so it does not get "tidied" later.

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
dist/assets/index-BX8KBDHe.js  11.69 kB │ gzip: 4.48 kB
✓ built in 50ms
EXIT=0

$ ls -la client/dist/assets/*.js
-rw-r--r--@ 1 sarvagyasingh  staff  11699 Sep  5 13:39 client/dist/assets/index-BX8KBDHe.js

chunks: 1
bytes:  11,699

$ ls client/dist/assets/ | grep -Ei 'geometry|renderer|rendertarget|buffer|canvaspool|webgl|webgpu|browserall|webworkerall|canvasutils|batch|init-'
(none)

$ grep -c -Ei 'pixi|WebGLRenderer|RenderTargetSystem|GraphicsContext' client/dist/assets/*.js
0
```

**720 modules → 14. 17 chunks → 1. 502,711 bytes → 11,699.** 491,012 bytes (479 KB) removed,
**97.7%** of the JavaScript. **PASS.**

The 669 bytes added since the previous pass are `layoutAudit.ts`'s anchor check, which **does**
ship — see test B.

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
Nothing stretches        0 hits in dist
region sizes             0 hits in dist

-- same needles against SOURCE, to prove they are real --
rfs-debug-layout         1 hits in client/src
#ff2d95                  1 hits in client/src
installLayoutOutlines    3 hits in client/src
STALE ASSET              1 hits in client/src
Nothing stretches        2 hits in client/src
```

The second block matters: a grep that finds nothing anywhere proves nothing. **PASS.**

**And one string that SHOULD ship, checked in the same breath:**

```
$ grep -c -F 'BAND_TOP has gone stale' client/dist/assets/*.js
1
```

The anchor guard is not debug scaffolding — it is a correctness check, it throws, and the
manifest lives in `public/` where it can change without this bundle changing. So it belongs in
production, and test B asserting "zero hits" for it would have been the wrong test.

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
[warn] [debug] STALE ASSET — 4 reserved region(s) do not match their art:
        tileSlot 1: reserved 348×270, but 'lobby.tile.placeholder' is 290×195 in the manifest
        tileSlot 2: reserved 348×270, but 'lobby.tile.placeholder' is 290×195 in the manifest
        tileSlot 3: reserved 348×270, but 'lobby.tile.placeholder' is 290×195 in the manifest
        tileSlot 4: reserved 348×270, but 'lobby.tile.placeholder' is 290×195 in the manifest
        Nothing stretches (CLAUDE.md): a region and its asset must be the same size.
        See "Outstanding" in docs/steps/03-lobby-shell.md.
```

Four findings, not one — the check is now over every region. `heroColumn` is correctly **skipped**
(its art is `lobby.hero.dragon-run`, which lives in the game's pack and is not in this manifest
until step 12), and `middle` and `bottomBar` are skipped because they have no art by design.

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

### E · The BAND_TOP guard fires

Two ways, because they fail for different reasons.

**Break the code side** — `BADGE_GAP` 10 → 12 in `core/layout.ts`:

```
layout: BAND_TOP has gone stale against the manifest.
  BAND_TOP (core/layout.ts) = 126
  the manifest says         = 128
    top bar 66 + gap 14 = 80 (badge top)
    + badge height 36 (lobby.badge.popular)
    + badge gap 12
The badge art changed size. Update BAND_TOP to the second number.
```

**Break the ART side, which is the scenario the guard actually exists for** — `lobby.badge.popular`
height 36 → 40 in `client/public/assets/manifest.json`, **no code changed at all**:

```
layout: BAND_TOP has gone stale against the manifest.
  BAND_TOP (core/layout.ts) = 126
  the manifest says         = 130
    top bar 66 + gap 14 = 80 (badge top)
    + badge height 40 (lobby.badge.popular)
    + badge gap 10
The badge art changed size. Update BAND_TOP to the second number.
```

Blank page, one error, and the fix is the second number. **That is the whole point:** art is
replaceable without touching code (§6.4), which is also exactly how a hand-written anchor goes
quietly wrong — a 4px taller badge would have started overlapping the band with nothing anywhere
reporting a problem. Both restored; the page loads and the guard is silent. **PASS, and watched to
fail in both directions.**

### F · The generalised size check fires on a region it was not watching

`bottomBar`'s `artId` changed from `null` to `'topbar.bg'` (1180 × 66, against a reserved
1180 × 86):

```
[warn] [debug] STALE ASSET — 5 reserved region(s) do not match their art:
        tileSlot 1: reserved 348×270, but 'lobby.tile.placeholder' is 290×195 in the manifest
        tileSlot 2: reserved 348×270, but 'lobby.tile.placeholder' is 290×195 in the manifest
        tileSlot 3: reserved 348×270, but 'lobby.tile.placeholder' is 290×195 in the manifest
        tileSlot 4: reserved 348×270, but 'lobby.tile.placeholder' is 290×195 in the manifest
        bottomBar — reserved, empty in v1: reserved 1180×86, but 'topbar.bg' is 1180×66 in the manifest
        Nothing stretches (CLAUDE.md): a region and its asset must be the same size.
        See "Outstanding" in docs/steps/03-lobby-shell.md.
```

4 → 5, and note it caught a **height-only** difference where the widths matched exactly — a
mismatch that would be easy to miss by eye and impossible to miss here. Reverted.

**And the other direction — can it reach silence?** The atlas cannot be regenerated on this
machine (see Outstanding), so I simulated the result: `lobby.tile.placeholder` set to 348 × 270 in
the manifest, atlas PNG untouched.

```
[info] [debug] region sizes: all 7 regions agree with their art (or have none,
        or have art this manifest does not carry).
```

Silent. So the check is not stuck warning — the **only** thing it is complaining about is the
un-regenerated atlas, and a real `pack.py` run will quiet it. Manifest restored to its committed
bytes afterwards (`git status` clean for `client/public/`). **PASS, both directions.**

### The size audit, region by region — what the 4 findings are

The count alone does not say whether the check is healthy, so here is every region and its
verdict:

```
auditReservedSizes — every region, with its verdict
  middle                                         1180×648   SKIPPED  no art by design
  heroColumn — MOST POPULAR, tiles at step 04    380×560    SKIPPED  'lobby.hero.dragon-run' not in this manifest
  tileSlot 1                                     348×270    MISMATCH 'lobby.tile.placeholder' is 290×195
  tileSlot 2                                     348×270    MISMATCH 'lobby.tile.placeholder' is 290×195
  tileSlot 3                                     348×270    MISMATCH 'lobby.tile.placeholder' is 290×195
  tileSlot 4                                     348×270    MISMATCH 'lobby.tile.placeholder' is 290×195

  bottomBar — reserved, empty in v1              1180×86    SKIPPED  no art by design

regions: 7   findings: 4
```

- **The four `tileSlot` findings are NOT legitimate** — they are the un-regenerated atlas, and
  they are supposed to be there until it is regenerated. They go away when `pack.py` runs; that
  was confirmed by simulation in test F, where setting the manifest tile to 348 × 270 made the
  audit go fully silent.
- **`middle` and `bottomBar` are skipped legitimately and permanently.** Neither is ever a
  picture. The bottom band in particular has no asset *by design* (§1.6) — reserving space is the
  whole feature.
- **`heroColumn` is skipped legitimately and temporarily.** `lobby.hero.dragon-run` lives in the
  game's pack, which the client does not load until step 12. Absent is not the same as wrong, and
  a check that cried about the hero for nine steps is a check you would learn to ignore. It starts
  being checked the moment that pack is loaded, with no code change.

### On the tests after Phase 2

**The assets were reverted, so nothing the tests measure changed.** A, B and D were re-run and are
unchanged: 1 chunk / 11,699 bytes, no Pixi, every debug needle 0 in production, `BAND_TOP has gone
stale` still present at 1 hit, both exit 0. `auditReservedSizes` still reports **4** — the four
tile slots — because the regenerated atlas is deliberately not committed. Its 0-finding state was
observed during the run and is recorded in test F.

C, E and F were not re-run in this pass. Their purpose after a regeneration is to confirm nothing
broke *from committing new assets*, and the assets were not committed. Re-running them against an
unchanged tree would reproduce the previous output exactly, and pasting it as if fresh would
misrepresent what was done.

### On re-running C, E and F in the previous session

**They were not re-run, and pasting their previous output as though they were would be the
dishonest option.** No source file changed in this pass — the work was the font-path
investigation, which ended in a stop. A, B and D were re-run because they are cheap and confirm
the tree is still green (identical results: 1 chunk / 11,699 bytes, every needle 0, both exit 0,
and `BAND_TOP has gone stale` still present at 1 hit as it should be). C, E and F involve
deliberately breaking and restoring source, and their purpose in this round was to confirm nothing
broke *from regenerating the atlas* — which did not happen. Their raw output from the previous
pass stands unchanged and is above.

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

### 7. Break the anchor from the ART side — no code change at all

This is the one worth doing by hand, because it is the failure the guard exists for and it looks
like nothing is wrong. In `client/public/assets/manifest.json`, find `lobby.badge.popular` and
change `"h": 36` to `"h": 40` — as if an artist redrew the badge slightly taller.

**Expect a blank page and this, with no source file touched:**

```
layout: BAND_TOP has gone stale against the manifest.
  BAND_TOP (core/layout.ts) = 126
  the manifest says         = 130
    top bar 66 + gap 14 = 80 (badge top)
    + badge height 40 (lobby.badge.popular)
    + badge gap 10
The badge art changed size. Update BAND_TOP to the second number.
```

Now do what the message says — `BAND_TOP = 130` — and the page loads with the band 4px lower,
correctly clear of the taller badge. **That round trip is the mechanism:** art changes, the code
is told exactly what to change, and the wrong version is never a thing you have to notice. Put
both back.

Then the code-side version: `BADGE_GAP` 10 → 12 in `layout.ts`, same guard, different arithmetic.

### 7b. Break the size audit — point a region at the wrong art

In `LobbyDomView.ts`, change `bottomBar`'s art from `null` to `'topbar.bg'`:

```ts
this.#hold(root, 'bottomBar — reserved, empty in v1', lobby.bottomBar, 'topbar.bg');
```

Reload `/?debug=layout`. **Expect the warning to go from 4 regions to 5**, with:

```
bottomBar — reserved, empty in v1: reserved 1180×86, but 'topbar.bg' is 1180×66 in the manifest
```

Note it catches a **height-only** mismatch where the widths are identical. Then try the opposite —
point `heroColumn` at `'lobby.badge.popular'` and watch it report; point it back at
`'lobby.hero.dragon-run'` and watch it go **silent again**, because that id is not in the shell
manifest at all. *Absent is not the same as wrong*, and a check that cried about the game's art
before step 12 loads it would be noise you learned to ignore.

### 7c. Delete a font face and watch the generator explain itself

The generator's faces are committed in `tools/assetgen/fonts-src/`. Move one aside:

```bash
mv tools/assetgen/fonts-src/Poppins-Bold.ttf /tmp/
.venv/bin/python tools/assetgen/pack.py
```

**Expect this, not Pillow's `OSError: cannot open resource`:**

```
assetgen: missing font face Poppins-Bold.ttf
  expected at: tools/assetgen/fonts-src/Poppins-Bold.ttf
  Every face the generator draws with is committed in tools/assetgen/fonts-src/.
  If it is gone, restore it from git (git checkout -- tools/assetgen/fonts-src/) —
  do NOT substitute a system font: the committed assets were drawn with these exact
  files, and a different cut of the same family regenerates different pixels.
  Provenance and SHA-256: tools/assetgen/fonts-src/README.md
```

Put it back with `git checkout -- tools/assetgen/fonts-src/` and confirm the hash:

```bash
shasum -a 256 tools/assetgen/fonts-src/Poppins-Bold.ttf
# 983676516167748b74de6f4771fb384c664fd913acb8b471122ecacf5da5ea6c
```

The message exists for the same reason the tier lint's does: the filesystem enforces the rule
either way, and the words are there so the failure explains itself instead of needing to be
investigated. **The "do NOT substitute a system font" line is the load-bearing one** — the
obvious workaround is the one that silently changes the output.

### 7d. Prove that a byte diff on a PNG means nothing by itself

The lesson from this step's regeneration, reproducible in one command. Regenerate, then compare
bytes and pixels:

```bash
.venv/bin/python tools/assetgen/pack.py
git status --short games/dragon-run/assets    # many files "changed"
```

Then ask what actually changed. Extract `HEAD` beside it and compare pixel-wise:

```bash
rm -rf /tmp/committed && mkdir -p /tmp/committed
git archive HEAD games/dragon-run/assets client/public/assets docs/reference | tar -x -C /tmp/committed
```

```bash
.venv/bin/python -c "
from PIL import Image, ImageChops
import pathlib
for f in sorted(pathlib.Path('games/dragon-run/assets/v1').glob('*.png')):
    old = Image.open('/tmp/committed/' + str(f)).convert('RGBA')
    new = Image.open(f).convert('RGBA')
    same_bytes = open('/tmp/committed/' + str(f),'rb').read() == f.read_bytes()
    if same_bytes: continue
    box = ImageChops.difference(old, new).getbbox() if old.size == new.size else 'SIZE'
    print(f'{f.name:26} bytes differ, pixels', 'IDENTICAL' if box is None else 'differ')
"
```

**Expect `frame.png`,
`hero.png`, `topbar-bg.png`, `bottombar-bg.png`, `jackpot-strip.png` and both mockups to be
byte-different and pixel-IDENTICAL.** They are the same image re-compressed: this machine's Pillow
links zlib-ng, the committed pack was built against ordinary zlib, and the two make different but
equally valid DEFLATE choices.

Then look at `symbols.png`, which really does differ — **1.06% of the sheet, all of it at text
edges, three of ten cells pixel-perfect.** `git checkout -- games/dragon-run/assets` afterwards.

The rule worth taking away: **`git status` is not a reproducibility check for binary art.** It
answers "did the bytes change", and the question is "did the picture change".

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

### The atlas: the generator is fixed, the regeneration RAN, and it must not be committed yet

**The tile is still 290 × 195 in the committed assets, and `auditReservedSizes` still reports 4
findings.** Not for want of trying — the regeneration ran successfully, and its output is being
held back on purpose. This section is the result, because the result is the point.

#### The two blockers, both now cleared

**Blocker 1 — the pins needed a newer Python than this machine had.** `pillow==12.2.0` requires
≥ 3.10, `numpy==2.4.4` requires ≥ 3.11; the 3.9 ceilings are Pillow 11.3.0 and NumPy 2.0.2. The
pins were **not** loosened — lowering a pin because the machine cannot meet it establishes "when
the environment fights the pins, lower the pins", which is backwards. Cleared with `uv`: a
standalone CPython 3.11.16 in uv's own directory, `~/.local/bin` for the binaries, `/usr/bin/python3`
still 3.9.6 and untouched. `uv pip install -r tools/assetgen/requirements.txt` then gave
`pillow==12.2.0` and `numpy==2.4.4` — both matching the pins character for character.

**Blocker 2 — the generator resolved fonts by absolute Linux system path.** `kit.py:20–22` and
`fonts.py:28–29` named Poppins-Bold, Poppins-Medium and DejaVuSerif-Bold under
`/usr/share/fonts/truetype/`; none exists on macOS and the directory does not exist at all.
Cleared by vendoring the three faces into `tools/assetgen/fonts-src/` with provenance and
SHA-256 — recorded as tool maintenance, not a numbered step. See that directory's README.

#### The run

```
$ .venv/bin/python tools/assetgen/pack.py
no overrides in tools/assetgen/replace/ — all placeholders
symbols atlas {'@1x': ('symbols.png', (2048, 256), 10), '@2x': ('symbols@2x.png', (2048, 1024), 10)}
blur atlas    {'@1x': ('symbols-blur.png', (2048, 256), 10), '@2x': ('symbols-blur@2x.png', (2048, 1024), 10)}
shell atlas   {'@1x': ('shell.png', (2048, 512), 26), '@2x': ('shell@2x.png', (2048, 1024), 26)}
$ .venv/bin/python tools/assetgen/manifest.py
game assets: 24  shell assets: 29
$ .venv/bin/python tools/assetgen/mock.py
wrote docs/reference/mock-game.png and mock-lobby.png
```

#### The diff — 39 files compared, 21 changed

No file appeared or vanished. Byte deltas:

```
IDENTICAL: 18
CHANGED  : 21

  client/public/assets/manifest.json                      12907 ->    12976  (+69)
  client/public/assets/v1/shell.json                       8520 ->     8521  (+1)
  client/public/assets/v1/shell@2x.json                    8576 ->     8577  (+1)
  client/public/assets/v1/shell.png                      195751 ->   229089  (+33338)
  client/public/assets/v1/shell@2x.png                   368642 ->   414634  (+45992)
  docs/reference/mock-game.png                           543418 ->   546402  (+2984)
  docs/reference/mock-lobby.png                          358111 ->   359661  (+1550)
  client/public/assets/v1/bottombar-bg.png                 2364 ->     2281  (-83)
  client/public/assets/v1/bottombar-bg@2x.png              4558 ->     4365  (-193)
  client/public/assets/v1/topbar-bg.png                    2775 ->     2647  (-128)
  client/public/assets/v1/topbar-bg@2x.png                 4060 ->     3863  (-197)
  games/dragon-run/assets/v1/frame.png                    22255 ->    22755  (+500)
  games/dragon-run/assets/v1/frame@2x.png                 43017 ->    43951  (+934)
  games/dragon-run/assets/v1/hero.png                    131953 ->   132550  (+597)
  games/dragon-run/assets/v1/hero@2x.png                 284920 ->   276769  (-8151)
  games/dragon-run/assets/v1/jackpot-strip.png             2521 ->     2570  (+49)
  games/dragon-run/assets/v1/jackpot-strip@2x.png          2542 ->     2507  (-35)
  games/dragon-run/assets/v1/symbols.png                 267439 ->   269844  (+2405)
  games/dragon-run/assets/v1/symbols@2x.png              458644 ->   451193  (-7451)
  games/dragon-run/assets/v1/symbols-blur.png            466543 ->   496934  (+30391)
  games/dragon-run/assets/v1/symbols-blur@2x.png        1361799 ->  1394450  (+32651)
```

**A byte diff on a PNG is not evidence of anything on its own**, so every changed image was also
compared **pixel by pixel** against the committed version:

```
  bottombar-bg.png / @2x        IDENTICAL PIXELS (encoder only)
  topbar-bg.png / @2x           IDENTICAL PIXELS (encoder only)
  frame.png / @2x               IDENTICAL PIXELS (encoder only)
  hero.png / @2x                IDENTICAL PIXELS (encoder only)
  jackpot-strip.png / @2x       IDENTICAL PIXELS (encoder only)
  mock-game.png                 IDENTICAL PIXELS (encoder only)
  mock-lobby.png                IDENTICAL PIXELS (encoder only)

  shell.png                     SIZE (2048,256) -> (2048,512)
  shell@2x.png                  PIXELS DIFFER  max=250  px=1,074,471
  symbols.png                   PIXELS DIFFER  max=115  px=5,558
  symbols@2x.png                PIXELS DIFFER  max=226  px=5,451
  symbols-blur.png              PIXELS DIFFER  max=21   px=22,280
  symbols-blur@2x.png           PIXELS DIFFER  max=44   px=54,067

identical pixels, different bytes : 12
genuinely different pixels        : 6
```

**That reclassifies almost everything.** Twelve of the twenty-one "changes" are the same image
re-compressed: this machine's Pillow links **zlib-ng 1.3.1** where the Linux run had ordinary
zlib, and zlib-ng makes different (equally valid) DEFLATE choices. `mock-lobby.png` is in that
list — the band moved in `layout.ts`, but the mock draws its own rectangles from `mock.py`, which
this pass did not change.

So: **7 expected changes** (the five shell/manifest files carrying the new tile, plus two mockups
that turned out to be encoder-only), **12 encoder-only**, and **2 genuinely unexpected** —
`symbols.png` and `symbols@2x.png`, with the two `symbols-blur` files inheriting it, since
`pack.py` derives the blur atlas from the sharp one rather than drawing it.

#### The unexpected two, localised

Per symbol cell:

```
  frame     differing px   max
  9              2755      105
  K               224      111
  PIC1            150      109
  PIC2            180      115
  PIC3            405      112
  PIC4            434      115
  WILD           1410      111
  10                0        0
  A                 0        0
  Q                 0        0
```

**Only text differs, and only faintly.** 5,558 pixels out of 524,288 — **1.06% of the sheet** —
and 60% of those differ by ≤ 8/255, which is the signature of antialiasing at glyph edges rather
than anything moving. Three cells are pixel-perfect.

**It is not the vendored fonts.** That was the first hypothesis and it is wrong: `hero.png`
carries Poppins Bold at 52px and Poppins Medium at 26px, and it came back **pixel-identical**. The
faces committed to `fonts-src/` are demonstrably the same ones the Linux run used.

What is left is the text rasteriser. `requirements.txt` pins Pillow's *version*, but a Pillow
wheel **bundles its own FreeType**, and the macOS aarch64 wheel need not bundle the same one the
Linux wheel does. This machine reports:

```
Pillow            : 12.2.0
freetype2         : 2.14.3
zlib              : 1.3.1.zlib-ng
libjpeg_turbo     : 3.1.4.1
```

FreeType changes hinting and AA per glyph and per size between releases, which fits the evidence
exactly: some glyphs at 30px differ, the same family at 52px does not. **Strongly indicated, not
proven** — I cannot inspect the FreeType the Linux run used. The test that would settle it is
recording `PIL.features.version('freetype2')` at generation time; that is a change to the
generator and was not made.

#### What this actually proves — stated precisely

The committed pack was generated on Linux with distro fonts. This run was macOS, a different
CPython build, a different Pillow wheel, and now vendored faces. Against that, **every
non-text asset reproduced to the pixel** — backgrounds, the reel frame, the jackpot strip, the
hero art including its Poppins text, and both composed mockups. That is real second-machine
evidence and it closes most of the step-00 reproducibility question: **the geometry, the
gradients, the bevels, the glows, the masks and the resampling are all deterministic across
platforms.**

What it does *not* close is text. Small text rasterises slightly differently, and the pins do not
reach the thing responsible. The step-00 check as written — *"regenerate → `git status` clean"* —
**cannot pass on a second machine today**, and now we know exactly why and exactly how much: two
atlases, 1% of one sheet, at glyph edges.

That is a better outcome than a clean run, because a clean run on this machine would have proved
that this machine agrees with itself. This names the one uncontrolled input left.

#### Why the regeneration is NOT committed

Per the instruction: anything unrelated to the tile and the mockups changed, so **stop and show,
do not commit it as re-encoding.** The generated trees were reverted to `HEAD` and verified
byte-identical (39/39). What *is* committed is the tool maintenance — `fonts-src/`, the two
repointed scripts, the loud failure, the READMEs, the gitignore fixes.

Three ways forward, none taken:

1. **Accept the diff.** The pixel differences are invisible at 1% of one sheet with max delta
   115/255 at glyph edges. Commit all 21 files, and record that the symbol atlases were
   regenerated on macOS/FreeType 2.14.3.
2. **Pin FreeType too**, by generating in a container that fixes the whole native stack. Makes
   *"regenerate → `git status` clean"* achievable — and makes the generator need Docker.
3. **Narrow the check.** Keep the byte-identity requirement for non-text assets, and compare text
   assets by a perceptual threshold instead. Cheapest, and honest about what is actually
   controllable.

### Owed by the owner's session, not this one

Five documentation corrections. **`docs/ART-BRIEF.md`, `ERRATA-design-brief.md`,
`ARCHITECTURE.md` and `CLAUDE.md` were not edited.**

1. **`docs/ART-BRIEF.md`** — horizontal padding **16 → 32**.
2. **`docs/ART-BRIEF.md`** — tile **290 × 195 → 348 × 270** (@2x **696 × 540**).
3. **`docs/ART-BRIEF.md`** — the three source faces as declared inputs, with their provenance
   (Poppins-Bold 4.004, Poppins-Medium 4.004, DejaVuSerif-Bold 2.37; hashes in
   `tools/assetgen/fonts-src/README.md`).
4. **`ERRATA-design-brief.md`** — remove §1.2 from the "Nothing below has changed" list; add the
   superseding entry, "230px wide column" → **380 × 560**.
5. **`ARCHITECTURE.md` §6.1** — a line saying the lobby's bottom bar (86) and the game's (78) are
   **different bars**.

### Found in passing, and not fixed

**The shipped fonts redistribute Poppins without the licence text travelling with them.**
`client/public/assets/v1/fonts/` holds `poppins-{bold,medium}.woff2` (subsets) and the
`poppins-*-64.fnt` + PNG pairs (rasterisations). Both are OFL "Modified Versions" — the licence's
definition covers derivatives made *"by changing formats"*. OFL clause 2 asks that each copy carry
the copyright notice **and the licence**; the manifest carries a `licence: "SIL Open Font License
1.1"` string, which names it but is not it.

Vendoring `OFL.txt` into `fonts-src/` discharges this for the *source* faces. It does not reach
the shipped outputs, which are the actual redistribution. The fix is for the generator to emit
`OFL.txt` beside the fonts it writes — **deliberately not done in this pass**, because it would
have added an unexplained new file to the byte-for-byte regeneration diff the same session was
using as reproducibility evidence.

Also read out of the OFL rather than assumed: **Poppins declares no Reserved Font Name.** Its
copyright statement is bare, so clause 3 — which would forbid a Modified Version from using the
primary font name — has nothing to bite on. That matters here, because the manifest declares the
subsets as `family: "Poppins"` and the CSS asks for `font-family: Poppins`. Had an RFN been
declared, the subsets would have needed renaming. Worth re-checking if the faces are ever
re-vendored: an RFN is declared per release by the copyright holder, not by the licence.

## Not done here, deliberately

No tiles, no tile component, no tile config array, no hero art, no PLAY button, no jackpot line
— the hero column and all four tile slots are **empty rectangles** (step 04). No catalog, no
`SlotConfig`, no HTTP client, no fetch (step 04). No router, no routes, no navigation, no
`client/src/router/` (step 05). No hover states. No bottom bar buttons — the band is reserved
space, not a bar, and it has no asset. No scale-to-fit and no letterbox (step 07). No
`TopBarPixiView` (step 08). Nothing under `packages/`, `services/` or `games/`. `core/app.ts`
and `scaffold-rectangle.ts` both survive untouched but unimported.

Step 04 is the platform service and the catalog. We do not start it now.
