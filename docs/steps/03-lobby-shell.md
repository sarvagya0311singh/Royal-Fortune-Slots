# Step 03 — The lobby shell

**Goal (ARCHITECTURE §13):** the 1180 × 800 page — background, the MOST POPULAR row region
(empty), the reserved tile slots, the reserved 86px bottom band. **The Pixi boot leaves the
lobby**, paying the debt step 02 recorded.
**Done when:** the built bundle contains **no Pixi chunks at all** — measurable, not asserted.
Hiding the reserved-region outlines moves nothing.

**Status: CLOSED.** Everything below was watched succeed **and** watched fail before this doc was
written. Two conclusions in an earlier draft were reached through a broken measurement; the
correction is stated ahead of the finding it replaces rather than quietly folded in.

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

### Tests A–F, re-run after the regeneration

Source and assets have both changed, so these can finally fail for a real reason.

**A** — 1 chunk, **11,699 bytes**, no Pixi chunk names, 0 Pixi identifiers, exit 0.
**B** — `rfs-debug-layout`, `#ff2d95`, `installLayoutOutlines`, `debug=layout`, `STALE ASSET`,
`Nothing stretches`: **0 hits each** in production. `BAND_TOP has gone stale`: **1 hit**, as it
should be — a correctness check ships, a debug affordance does not.
**C** — 7 regions, **0 moved**; in its failing form (`border` for `outline`) **7 of 7 moved**.
**D** — `pnpm -r build` and `pnpm lint` both **exit 0**.
**E** — the badge's height changed 36 → 40 in the manifest with **no code touched**:

```
layout: BAND_TOP has gone stale against the manifest.
  BAND_TOP (core/layout.ts) = 126
  the manifest says         = 130
    top bar 66 + gap 14 = 80 (badge top)
    + badge height 40 (lobby.badge.popular)
    + badge gap 10
```

**F** — `bottomBar` pointed at `topbar.bg`: findings **0 → 1**, catching a height-only mismatch
(1180×86 reserved against 1180×66 art) where the widths were identical. Restored, back to 0.

### On the tests in the previous pass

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

The faces are committed in `tools/assetgen/fonts-src/`. Move one aside:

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

Restore it and confirm the hash:

```bash
git checkout -- tools/assetgen/fonts-src/
shasum -a 256 tools/assetgen/fonts-src/Poppins-Bold.ttf
# 983676516167748b74de6f4771fb384c664fd913acb8b471122ecacf5da5ea6c
```

**The load-bearing sentence is "do NOT substitute a system font"** — the obvious workaround is
precisely the one that silently changes the output, which is the failure the whole `fonts-src/`
directory exists to prevent.

### 7d. Break the art and watch the reproducibility check catch it

The check that replaced `regenerate → git status clean`. First see it pass:

```bash
.venv/bin/python tools/assetgen/pack.py
.venv/bin/python tools/assetgen/verify.py
```

**Expect `PASS`, exit 0, and no rows** — regeneration is deterministic on one machine.

Now break one thing. In `tools/assetgen/symbols.py`, line 88:

```python
fnt = f(FONT_UI, 30)     →     fnt = f(FONT_SERIF, 30)
```

```bash
.venv/bin/python tools/assetgen/pack.py && .venv/bin/python tools/assetgen/verify.py
```

**Expect exit 1 and all four symbol atlases over their envelopes:**

```
  symbols.png           text OVER  area 0.999%  strong 0.4107%  mean 72.7  | caps strong 0.3136% mean 44.8
  symbols@2x.png        text OVER  area 0.472%  strong 0.3636%  mean 149.6 | caps strong 0.2760% mean 166.0
  symbols-blur.png      text OVER  area 5.886%  strong 0.0000%  mean 11.2  | caps strong 0.0002% mean 8.6
  symbols-blur@2x.png   text OVER  area 4.492%  strong 0.0000%  mean 14.6  | caps strong 0.0002% mean 13.6
FAIL — 4 asset(s) outside the envelope
```

Note **`area` went DOWN** on `symbols.png` — 0.999% against the innocent run's 1.212%. A check
built on area would have passed the broken build and failed the good one. That is why the metric
is `strong`, and why the blur atlases fall back to `mean`. `git checkout -- tools/assetgen` and
regenerate to restore.

Then the other direction, which is the reason the check exists at all:

```bash
.venv/bin/python tools/assetgen/verify.py --against HEAD~1
```

**Expect every text asset to pass its envelope** while the shell/manifest files flag, because
`HEAD~1` predates the tile resize. Those rows *are* the cross-platform baseline: a Linux-built
pack against a macOS regeneration, non-text assets identical to the pixel.

### 7e. Prove that a byte diff on a PNG means nothing by itself

```bash
.venv/bin/python tools/assetgen/pack.py
git status --short games/dragon-run/assets    # files "changed"
.venv/bin/python tools/assetgen/verify.py     # PASS
```

On this machine regeneration is byte-stable, so try it the honest way — compare against the
Linux-built pack in history, where twelve assets came back byte-different and pixel-identical:

```bash
.venv/bin/python tools/assetgen/verify.py --against HEAD~1
```

`topbar-bg`, `bottombar-bg`, `frame` and `jackpot-strip` do not appear in the output at all —
different bytes, identical pixels, nothing to report. **`git status` is not a reproducibility
check for binary art.** It answers "did the bytes change"; the question is "did the picture
change".

And the trap one level down, which cost this step four wrong conclusions: do **not** test identity
with `ImageChops.difference(a, b).getbbox() is None`. It treats alpha-0 pixels as empty, the alpha
difference is zero for two renders of the same art, and it returns `None` while the colours differ
by 234/255. `verify.py`'s header spells it out.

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

### CORRECTION FIRST — four earlier conclusions in this document were wrong

The previous pass reported that twelve assets came back "IDENTICAL PIXELS", that `hero.png`
proved the vendored Poppins was correct, and that 25 shell frames with baked text were untouched.
**All of that used an invalid test.** The correction changes the finding, so it goes before the
finding.

```python
ImageChops.difference(a, b).getbbox() is None      # NOT an identity test for RGBA
```

`getbbox()` treats a pixel as empty when its **alpha** is zero. The alpha channel of a difference
image is zero wherever the two inputs share an alpha value — which, for two renders of the same
artwork, is everywhere. So the bbox comes back `None` while the colour channels differ:

```
  hero.png, HEAD~1 (Linux) vs regenerated (macOS)
    RGBA difference bbox      : None            <- what was reported
    …then .convert('L') bbox  : (116, 493, 281, 541)
    channel R extrema: (0, 227)
    channel G extrema: (0, 234)
    channel B extrema: (0, 212)
    channel A extrema: (0, 0)                   <- why getbbox() lied
```

`.convert('L')` is the second trap and would have been the obvious fix: it **drops alpha**, and
these images differ in alpha too — up to 218/255 on the symbol atlases.

The correct test is the **maximum across all four channels**, and identity means every channel's
extrema are zero. `tools/assetgen/verify.py` uses that and its header says why, because this is
the kind of mistake that reads as a passing check.

### What the corrected measurement actually shows — and it is cleaner

Re-run properly, the Linux-built pack against a macOS regeneration with the same pinned Pillow and
the same vendored faces:

```
truly identical : 17
differing       : 10

  shell.png                SIZE          (the tile — expected)
  shell@2x.png             DIFFERS  (255, 249, 255, 255)
  mock-game.png            DIFFERS  (234, 234, 171, 0)
  mock-lobby.png           DIFFERS  (229, 246, 206, 0)
  hero.png                 DIFFERS  (227, 234, 212, 0)
  hero@2x.png              DIFFERS  (239, 245, 227, 0)
  symbols.png              DIFFERS  (114, 116, 113, 135)
  symbols@2x.png           DIFFERS  (225, 228, 217, 218)
  symbols-blur.png         DIFFERS  ( 25,  22,  16,  25)
  symbols-blur@2x.png      DIFFERS  ( 54,  46,  32,  48)
```

**Every asset that differs contains rendered text. Every asset without text is pixel-identical.**
That is a far cleaner result than the muddle the broken test produced, and it removes the
contradiction the previous pass could not resolve.

Per shell frame, correctly tested: 21 identical, 5 differing — and the five are
`bar.spin.idle` ("SPIN"), `bar.spin.stop` ("STOP"), `bar.spin.auto` ("AUTO"),
`lobby.badge.popular` ("MOST POPULAR") and the resized tile. `lobby.playButton` ("PLAY") and both
`bar.turbo.*` ("TURBO") came back identical **despite** carrying text, so it is per glyph and per
size, not blanket.

### §1 — the DejaVu hypothesis, tested and REFUTED

The question was whether the vendored DejaVu is a different build from the distro's, since
`fonts-dejavu` is routinely patched downstream. Per-cell, splitting each 360px symbol cell into
the DejaVu rank-glyph band and the Poppins label band:

```
symbol   faces used                          GLYPH band (DejaVu)   LABEL band (Poppins)
  10     DejaVu glyph + Poppins label                0 px                  0 px
  9      DejaVu glyph + Poppins label             2290 px                315 px
  A      DejaVu glyph + Poppins label                0 px                  0 px
  K      DejaVu glyph + Poppins label                0 px                277 px
  Q      DejaVu glyph + Poppins label                0 px                  0 px
  PIC1   Poppins label only                          0 px                130 px
  PIC2   Poppins label only                          0 px                204 px
  PIC3   Poppins label only                          0 px                485 px
  PIC4   Poppins label only                          0 px                498 px
  WILD   Poppins 62 + Poppins 30                   829 px                423 px
```

**Refuted, decisively.** `PIC1`–`PIC4` contain **no DejaVu at all** — `pic()` calls only
`label()`, which is Poppins Bold 30 — and all four differ. And four of the five DejaVu rank
glyphs (`10`, `A`, `K`, `Q`) are pixel-perfect; only `9` differs. A patched distro build would
not change one glyph of five and leave the Poppins-only cells alone.

Visually, the differences are hollow **glyph-edge outlines** — in `PIC3` only the "PIC" differs,
not the "3". Subpixel edge shifts, not moved or reshaped glyphs.

**What survives is the third bullet: the rasteriser.** Both faces are affected, per glyph and per
size, and the fonts are exonerated — the same vendored Poppins reproduces `PLAY` and `TURBO` to
the pixel while differing on `SPIN` and `PIC`. A Pillow wheel bundles its own FreeType (2.14.3
here) and `requirements.txt` cannot pin it.

**Stated honestly: the mechanism is not fully isolated.** "FreeType differs" predicts blanket
divergence, and what is observed is selective. Neither `stroke` nor size nor face explains the
pattern on its own — `ui.py` draws with `stroke=0` and is mostly identical, but WILD's `stroke=0`
62px text differs while hero's `stroke=6` 52px text does not. The test that would settle it is
recording `PIL.features.version('freetype2')` at generation time and comparing two known
FreeType builds. That is a generator change and was not made.

**Per the instruction, no threshold was written around a DejaVu artefact** — the DejaVu bullet is
the one that was refuted, so the envelope below is calibrated on the surviving evidence.

### §4 — the licence now travels with the shipped fonts

`pack.py` copies `OFL.txt` into `client/public/assets/v1/fonts/`, beside the `.woff2` subsets and
the `.fnt` pairs. That is where redistribution to a browser actually happens, and OFL clause 2
asks each copy to carry the copyright notice **and the licence** — the manifest's
`licence: "SIL Open Font License 1.1"` names it but is not it.

It is copied by `pack.py` rather than `fonts.py`, which is the script that actually writes that
directory, for one practical reason: `fonts.py` needs **`fontTools`** (which is *not* in
`requirements.txt` — a fourth unpinned input, recorded but not fixed) and runs only when the
character set changes. `pack.py` runs on every regeneration, and the licence must not depend on
remembering the rarer script. The assetgen README says the file is generated so nobody deletes it
as stray.

### The regeneration, committed

```
$ .venv/bin/python tools/assetgen/pack.py
licence       client/public/assets/v1/fonts/OFL.txt
shell atlas   {'@1x': ('shell.png', (2048, 512), 26), '@2x': ('shell@2x.png', (2048, 1024), 26)}
$ .venv/bin/python tools/assetgen/manifest.py
game assets: 24  shell assets: 29
$ .venv/bin/python tools/assetgen/mock.py

  lobby.tile.placeholder 348 x 270      (manifest)
  shell.json             348 x 270
  shell@2x.json          696 x 540
```

`auditReservedSizes` after it, region by region:

```
  middle                                         1180×648   SKIPPED  no art by design
  heroColumn — MOST POPULAR, tiles at step 04    380×560    SKIPPED  'lobby.hero.dragon-run' not in this manifest
  tileSlot 1                                     348×270    OK  'lobby.tile.placeholder' 348×270
  tileSlot 2                                     348×270    OK  'lobby.tile.placeholder' 348×270
  tileSlot 3                                     348×270    OK  'lobby.tile.placeholder' 348×270
  tileSlot 4                                     348×270    OK  'lobby.tile.placeholder' 348×270
  bottomBar — reserved, empty in v1              1180×86    SKIPPED  no art by design

regions: 7   findings: 0
```

**4 → 0**, `heroColumn` still skipped until step 12, `middle` and `bottomBar` permanently skipped.
The `STALE ASSET` warning is gone; the console now reads *"all 7 regions agree with their art"*.

### §3 — the reproducibility check, and proof it can fail

`tools/assetgen/verify.py`. Non-text assets: exact pixel identity, no tolerance. Text-bearing
assets: a **per-asset** envelope.

Per-asset because a global threshold demonstrably cannot work — the worst *innocent*
cross-platform difference (`hero.png`, 0.3604% strong pixels) is larger than a genuinely *broken*
`symbols@2x.png` (0.3636%). An asset compared only against itself is what makes the check mean
anything.

Two metrics, because neither alone works. Measured against a deliberate break — one symbol
label's face swapped Poppins → DejaVu, nothing else touched:

| asset | scenario | area% | strong% | mean | max |
|---|---|---|---|---|---|
| symbols.png | cross-plat | 1.212% | 0.1568% | 22.4 | 135 |
| | **FACE SWAP** | 0.999% | **0.4107%** | 72.7 | 255 |
| symbols@2x.png | cross-plat | 0.271% | 0.1380% | 83.0 | 228 |
| | **FACE SWAP** | 0.472% | **0.3636%** | 149.6 | 233 |
| symbols-blur.png | cross-plat | 4.841% | 0.0000% | 4.3 | 25 |
| | **FACE SWAP** | 5.886% | 0.0000% | **11.2** | 61 |
| symbols-blur@2x.png | cross-plat | 2.779% | 0.0000% | 6.8 | 54 |
| | **FACE SWAP** | 4.492% | 0.0000% | **14.6** | 57 |

**Area does not discriminate** — the break changes *less* of `symbols.png` (0.999%) than the
innocent run does (1.212%), because swapped glyphs overlap the originals heavily. **Max does not
either**: 228 against 233. **Strong** (pixels differing by more than 64/255) separates the sharp
atlases by a consistent **2.6×**: edge antialiasing is faint, a changed glyph shape moves ink. The
**blur** atlases smear everything below the strong threshold to 0.0000% in both scenarios and
cannot discriminate at all — there **mean** does the work, at 2.6× and 2.1×.

Each asset is checked on both, against its own baseline, with a 2× margin.

**Proven capable of failing.** Three scenarios:

```
S1  working tree vs HEAD (same machine)          PASS, exit 0, silent
S2  macOS regen vs the LINUX pack (--against)     every text asset inside its envelope:
      symbols.png      area 1.212%  strong 0.1568%  mean 22.4  | caps strong 0.3136% mean 44.8
      symbols@2x.png   area 0.271%  strong 0.1380%  mean 83.0  | caps strong 0.2760% mean 166.0
      hero.png         area 2.180%  strong 0.3604%  mean 27.0  | caps strong 0.7208% mean 54.0
      mock-lobby.png   area 0.918%  strong 0.3557%  mean 61.4  | caps strong 0.7114% mean 122.8
S3  one symbol label's face swapped Poppins -> DejaVu:
      symbols.png           text OVER  strong 0.4107% > 0.3136%   mean 72.7 > 44.8
      symbols@2x.png        text OVER  strong 0.3636% > 0.2760%
      symbols-blur.png      text OVER  mean 11.2 > 8.6
      symbols-blur@2x.png   text OVER  mean 14.6 > 13.6
    FAIL — 4 asset(s) outside the envelope
    EXIT CODE = 1
```

**All four catch it**, and it prints the numbers every run so drift is visible rather than only
threshold crossings.

> One more bug found and fixed in the checker itself: `committed_copy` extracted over a previous
> run's leftovers, silently mixing two references and producing a **false 2.000% on `hero.png`**.
> It `rmtree`s first now. A verification tool that can lie about its own reference is worse than
> no tool, because its output is trusted — which is the same lesson as the `getbbox()` correction
> above, twice in one session.

### Close-out — three loose ends, and one new finding

**`verify.py` hardened structurally.** The stale-leftover bug is fixed at the mechanism, not
documented around: a fresh `tempfile.mkdtemp()` every run, never a fixed path, so stale state is
impossible rather than a discipline someone has to remember. Regression test — two consecutive
runs, no cleanup between:

```
--- RUN 1 ---
  mock-lobby.png  text OK  area 0.918%  strong 0.3557%  mean 61.4  max 246
  hero.png        text OK  area 2.180%  strong 0.3604%  mean 27.0  max 234
  hero@2x.png     text OK  area 0.538%  strong 0.2770%  mean 94.8  max 245
  symbols.png     text OK  area 1.212%  strong 0.1568%  mean 22.4  max 135
--- RUN 2 (no cleanup) ---
  ...identical, line for line...

IDENTICAL — the stale-leftover bug cannot recur
```

The now-dead `.verify-committed/` gitignore entry was removed with it.

**The `getbbox()` lesson is a standing warning in the code**, at the top of `kit.py` and
`pack.py` — the files someone adding a comparison will actually be reading — not only in the
decisions log. It says what the trap is (`Image.getbbox()` on RGBA is computed from the alpha
channel alone), that `.convert('L')` fails the same way from the other side, and what to do
instead.

**`fontTools` pinned.** `requirements.txt` is a file this side owns and maintains, so leaving it
as prose debt would have been passing along a bug rather than recording a decision:

```
pillow==12.2.0
numpy==2.4.4
fonttools==4.64.0
brotli==1.2.0
zopfli==0.4.3
```

`brotli` is not optional — woff2 output fails *inside* the subsetter with
`ImportError: No module named brotli`, which reads as a fontTools bug rather than a missing
dependency. Validated from a **clean** venv rebuilt from the updated file: `fonts.py`, `pack.py`,
`manifest.py` and `mock.py` all exit 0.

#### New finding: the bitmap font METRICS are environment-sensitive, and this is not committed

Running `fonts.py` for the first time since the pack was created produced a result worth
recording:

| output | regenerated on macOS |
|---|---|
| `poppins-bold.woff2` | **byte-identical** |
| `poppins-medium.woff2` | **byte-identical** |
| `poppins-bold-64.fnt` | 144 glyph lines differ |
| `poppins-bold-64.png` | **10.08%** of pixels differ, max 255 |

fontTools' subsetting is deterministic across platforms — the `.woff2` files reproduce exactly.
The **rasterised** bitmap atlases do not, which is the same text story as everywhere else in this
step. But this one goes further than antialiasing:

```
xadvance CHANGED:  id=35 '#'  58 -> 57
                   id=38 '&'  51 -> 50
                   tabular digits  43 (Linux)  ->  44 (macOS)
```

**`xadvance` is what lays text out at runtime**, not merely how it is antialiased. The step-02
invariant survives — all ten digits still share a single advance, so a rolling counter still will
not jitter — but the *value* differs by platform. **Not committed:** the run was to validate the
dependency pin, not to change art, and this is a larger change than this step authorised. It is a
live question for **step 08**, which is the first step that actually renders with these files.

### Owed by the owner's session, not this one

Six documentation corrections. **`docs/ART-BRIEF.md`, `ERRATA-design-brief.md`,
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
6. **`ARCHITECTURE.md`** — a line saying the reproducibility primitive is **pixel identity, not
   byte identity**, with the reason: PNG byte-identity is a property of the encoder, and this
   repo has a measured case of correct output failing a byte check.

### Found in passing, and not fixed

**`fonts.py` needed `fontTools`, which was not in `requirements.txt`.** ~~Recorded, not fixed.~~
**Fixed in the close-out above** — `requirements.txt` is a file this side owns, so this was a bug
in scope rather than owner's prose. The licence copy still lives in `pack.py`, because `fonts.py`
runs only when the character set changes.

**The `licence:` field in the manifest is a name, not a licence.** Now belt-and-braces: the real
`OFL.txt` ships beside the fonts, so the field can stay as the human-readable label it is.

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

**Step 03 is closed.** One open question is carried forward and blocks nothing: the exact
mechanism behind the cross-platform text difference is not isolated. The settling test — record
`PIL.features.version('freetype2')` at generation time and compare two known builds — is **not
implemented**, and `verify.py`'s envelope bounds the effect either way. The bitmap-font `xadvance`
difference above is the same question wearing different clothes, and lands at step 08.

Step 04 is the platform service and the catalog. We do not start it now.
