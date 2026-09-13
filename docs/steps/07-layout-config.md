# Step 07 — Layout config

**Goal (ARCHITECTURE §13, row 07):** 1180 × 800, scale-to-fit with letterbox, every rectangle
from design brief §3 in one object.
**Done when:** correct on a laptop, a wide monitor and a narrow window; reserved regions still
empty.

Everything below was measured on the running page. Three things did not behave the way the step
assumed, and all three are reported as they actually were: `auditReservedSizes` passed a check it
could not possibly fail, its one-manifest signature would have silently skipped half the game
screen, and the devicePixelRatio trigger could not be fired in this harness at all.

---

## 0 · What was read before anything was changed

### a) Design brief §3, verbatim — the complete rectangle list

`ERRATA-design-brief.md` confirms §3 is entirely unchanged from the brief ("**§3** — the entire
layout. 1180 × 800, every rectangle, every column and row centre, and the rule that no coordinate
appears anywhere except the layout config"), so the brief is the number.

| Thing | Size | Position | In `layout.ts` before step 07? |
|---|---|---|---|
| Canvas (logical) | 1180 × 800 | — | yes — `stage` (step 03) |
| Top bar | 1180 × 66 | (0, 0) | yes — `topBar` (step 02) |
| Bottom bar | 1180 × 78 | (0, 722) | position only (step 06) |
| Middle region | 1180 × 656 | (0, 66), padding 14 vertical / 16 horizontal | **no** |
| Reserved jackpot strip | 936 × 44 | (94, 80) | **no** |
| **Reel frame** | **936 × 574** | **(94, 134)** | position only (step 06) |
| Grid area (frame padding 10) | 916 × 554 | (104, 144) | **no** |
| **Symbol cell** | **178 × 180**, 6px gap | — | **no** |

- **Column centres (x):** 194, 378, 562, 746, 930 — **not in the file**
- **Row centres (y):** 235, 421, 607 — **not in the file**
- "There is 2px of slack horizontally and vertically inside the grid area; centre the grid to
  absorb it." — **not in the file**

**Every one of those numbers closes.** Worked before a line was written:

```
5 cells + 4 gaps = 5×178 + 4×6 = 914,  grid area width  916  ->  2px slack
3 rows  + 2 gaps = 3×180 + 2×6 = 552,  grid area height 554  ->  2px slack
centred: 104 + 1 + 89 = 194, then +184 each -> 194 378 562 746 930   == §3
         144 + 1 + 90 = 235, then +186 each -> 235 421 607           == §3
frame inset by 10:  94+10=104  134+10=144  936−20=916  574−20=554    == §3
middle height:      800 − 66 − 78 = 656                              == §3
jackpot strip y:    66 + 14 (§3's own vertical padding) = 80         == §3
```

Cross-checked independently against `tools/assetgen/mock.py`, which is the structural authority
step 03 settled the 86-vs-78 bottom bar with:

```
tools/assetgen/mock.py:40   COLX=[194,378,562,746,930]; ROWY=[235,421,607]
tools/assetgen/mock.py:45   blitp(c,img(f'{GAME}/frame.png'),94,134)
```

Identical. Three sources agree.

**Two things in §3 are worth reporting rather than fixing:**

1. **The reel frame is NOT horizontally centred.** 94 on the left, `1180 − 94 − 936 = 150` on the
   right. `mock.py` blits it at 94 too, so this is in the design and in the mock, not a
   transcription slip here. §3 is unchanged per the errata, so the brief is the number and it was
   left exactly as given. Noted in `core/layout.ts` beside `reelFrame`.
2. **§3's "padding 16 horizontal" derives nothing and was not written into the file.** The reel
   frame sits at x 94, not 16. It is also the *same* 16 step 03 found to be wrong for the lobby
   (which uses a 32px gutter — owner debt item 1). The vertical 14 **was** written, because it
   derives the jackpot strip's y: 66 + 14 = 80, §3's own number. A number that nothing uses and
   that is already recorded as wrong is a defect imported for tidiness.

### b) `layout.ts`'s shape before this step, and the decision

Exports, verbatim, in file order:

```
export interface Point           step 02
export interface TextBox         step 02
export const topBar = { width, height, home, profileRing, avatar, balancePill,
                        coin, balanceText, store, storeIcon, storeLabel,
                        levelBadge, levelTrack, levelCaption, menu }        step 02
export interface Rect            step 03
export const stage = { width: 1180, height: 800 }                          step 03
export const lobby  = { gutter, topBarGap, bandGap, badgeGap, middle,
                        bottomBar, popularBadge, heroColumn, tileSlots,
                        bandCloses }                                       step 03
export const game   = { background, reelFrame, bottomBar, winBox, guarded } step 06
```

Module-private, in order: `LOBBY_BOTTOM_BAR_HEIGHT`, `GUTTER`, `TOP_BAR_GAP`, `BAND_GAP`,
`BADGE_GAP`, `BAND_TOP`, `HERO_REGION`, `TILE_REGION`, `TILE_COLUMNS`, `TILE_ROWS`,
`CONTENT_LEFT`, `CONTENT_RIGHT`, `GRID_LEFT`, `COLUMN_PITCH`, `ROW_PITCH`, `GRID_WIDTH`,
`GRID_HEIGHT`, `BAND_CLOSES`, `GAME_BOTTOM_BAR_HEIGHT`, `REEL_FRAME_ORIGIN`.

**Decision: ADD to the existing shape. No restructure.** The default was taken and it was the
right one, for a reason the file itself supplies rather than convenience: the shape is already
`topBar` / `lobby` / `game` — three named groups by screen, each with its private derivation
constants above it and a self-checking closure expression (`BAND_CLOSES`) at the end. §3's
remaining rectangles are all the game screen's, so they are one more group of entries under
`game`, with one more closure expression (`GRID_CLOSES`). A single nested literal would have
flattened away the thing that makes the file readable — that every number is either derived in
front of you or has a paragraph saying why it is written — and would have touched every import
site built in six steps to buy a different indentation.

### c) `core/app.ts`'s resize behaviour before this step, verbatim from the source

Step 06's doc summarised it as "sized to `window.innerWidth`/`innerHeight`, resolution re-read
from `devicePixelRatio` on resize, no debounce". Confirmed against the file — the summary was
exact:

```ts
  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    ...
    resolution: currentResolution(),
  });
  ...
  const handleResize = (): void => {
    app.renderer.resize(window.innerWidth, window.innerHeight, currentResolution());
  };
  window.addEventListener('resize', handleResize);
```

and in `destroy`, `window.removeEventListener('resize', handleResize)` **first**, before
`app.destroy`, with a comment giving the race it exists for.

### d) The DOM around `#stage-root`, before this step

```
body
└── #stage-root          height:100%  position:relative      (index.html, step 01)
    ├── #top-bar         position:absolute  z-index:1        (TopBarDomView, step 02)
    └── #lobby           position:absolute  1180×800  z-index:0   (LobbyDomView, step 03)
        or #game-root    position:absolute  1180×800  z-index:0   (GameScreen, step 06)
            └── canvas   display:block                            (GameScene, step 06)
```

**`#stage-root` is already the parent of both.** No container had to be added. It has been the
parent of both since step 06, and of the bar since step 02 — which is exactly why §6.0's promise
("one bar everywhere, at one scale, with nothing to drift") is achievable with one transform.

### e) The page's existing background

`client/index.html`, step 01, unchanged since:

```css
html, body { ... background: #05070d; }
```

and `core/app.ts` passes `background: 0x05070d` to `app.init` — the same colour. **That is the
letterbox.** No new colour was introduced, and no letterbox element exists: the bars are the page,
uncovered.

---

## What was built

Two new files, seven changed, nothing deleted. No dependency added. `services/platform`,
`packages/contracts`, `games/`, `eslint.config.js`, `ARCHITECTURE.md`, `ERRATA-design-brief.md`,
`docs/ART-BRIEF.md` and `CLAUDE.md` were not touched.

### New files — one line each

**`client/src/core/stageFit.ts`** — the ONE module in the client that knows what a browser window
is. Today: `fitFor(w, h)`, a pure `min(w/1180, h/800)` with the letterbox slack it implies, and
`installStageFit(root)`, which writes one CSS `transform` on `#stage-root` and keeps it written.
Later: unchanged in shape — step 08's Pixi bar and step 13's reels sit inside the same transform
and contain no line about window size. It is separate from `core/layout.ts` because layout.ts is
pure, synchronous and unit-free: the moment it read `innerWidth` it would stop being the file you
can read top to bottom and know where everything is.

**`client/src/game/gameRegions.ts`** — the game screen's eight kinds of reserved rectangle as a
plain list the kernel's audit can read. Today: middle, jackpot strip, reel frame, grid area,
fifteen cells, bottom bar, win box — 21 entries, each with the art id that must match its size.
Later: step 13 draws symbols *inside* rectangles this file already declares. It is not in
`GameScene.ts` (that is in the renderer chunk, and the outlines are DOM) and not in `layout.ts`
(which holds no art ids, because which picture goes in which rectangle is a screen's decision).

### Changes to existing files — what changed, why, and what would have broken

**`client/src/core/layout.ts`** — §3 completed under `game`: `middle`, `jackpotStrip`, `gridArea`,
`cell`, `columnCentres`, `rowCentres`, `framePadding`, `gridCloses`; `reelFrame` and `bottomBar`
became full `Rect`s; new private constants `REEL_FRAME` (now carrying §3's 936 × 574),
`JACKPOT_STRIP_SIZE`, `MIDDLE_PADDING_V`, `FRAME_PADDING`, `CELL`, `CELL_GAP`, `GRID_AREA`, and
`GRID_CLOSES`. *What would have broken otherwise:* §3's column and row centres would have arrived
at step 13 as fifteen literals in a reel renderer, checked against nothing, at the moment the code
around them was the thing being reviewed. `GRID_CLOSES` derives them from the cell, the gap and
the frame padding and **refuses to load** if they stop matching §3's own two lists — so the
brief's numbers are verified rather than pasted. Watched failing below.

**`client/src/core/app.ts`** — the renderer's logical size is now `stage.width × stage.height`,
permanently; the `window` `resize` listener is gone and a `devicePixelRatio` watcher
(`watchResolution`) replaces it. §2 below states the old and new behaviour side by side.
*What would have broken otherwise:* the two scalings fight — measured in test C.

**`client/src/core/layoutAudit.ts`** — `assertReelFrameSize` added as the third instance of
BAND_TOP's pattern, and `auditReservedSizes` widened from one `Assets` to a list of them.
*What would have broken otherwise:* §3 below. The widening is not cosmetic — with one parameter,
every region whose art lives in the pack that was not passed would have been **skipped**, and
"skipped" reads exactly like "agrees" in the output.

**`client/src/ui/debugOutline.ts`** — a second entry point, `installStageOutlines(host, regions,
packs)`, which makes its own `pointer-events: none` divs over the game's canvas and hands them to
the same code the lobby's outlines already went through. The shared half became `outline(regions,
packs, closes)`; the "what closes" line is passed in rather than branched on, so it never learns
which screen it is on. *What would have broken otherwise:* nothing — this is the reuse §3 asked
for, and the alternative was a second, incompatible mechanism.

**`client/src/game/GameScreen.ts`** — two additions and one correction. `assertReelFrameSize(pack)`
runs the moment the pack lands (this is the first code in the client that has ever held a manifest
containing `game.frame`), and the dev-only outlines are installed with the same dynamic-import
shape `LobbyScreen` uses. **The correction is the interesting one:** `#fail`'s message used to
read *"No asset pack was found at <url>"*, which was true while a missing pack was the only way to
reach it. Putting the frame guard inside the same `try` made that false, and the first run of that
test printed a stale-frame message underneath a sentence confidently blaming a missing file. It
now reads *"Its asset pack was looked for at <url>"* — true in both cases — and lets the error say
what went wrong. Both wordings are shown below.

**`client/src/main.ts`** — one import and one call, `installStageFit(mount)`, before the first
screen is mounted. Step 06 predicted "step 07 changes nothing here"; it was two lines out, and the
reason is worth keeping: the stage belongs to the **page**, not to a screen, so the only place it
can be installed is the one file that runs once per page load. `window.stageFit()` joins the debug
handles.

**`client/index.html`** — `#stage-root` went from `height: 100%; position: relative` to the fixed
1180 × 800 stage, absolutely positioned at the window's centre with `transform-origin: center` and
a starting `scale(1)`. The box is declared here and the **scale factor** is written by
`stageFit.ts`; splitting it this way means the element is already the right shape in the first
frame, before any module has run. *What would have broken otherwise:* a frame of unscaled,
full-window layout on every load, varying with how fast the module graph resolved.

**`client/src/lobby/LobbyDomView.ts`** — comment only. Its constructor comment said the lobby "does
NOT scale to the window, so in a narrow window the right-hand side is simply cut off. That is
correct today: scale-to-fit with letterboxing is step 07". It is step 07. **Not one line of code in
that file changed**, and that absence is the evidence for §6.0's design: the lobby is scaled by
exactly the number the game's canvas is, because it is a sibling of it inside the one element that
carries the transform.

---

## 1 · §3 consolidated, and where every number came from

Measured off `?debug=layout` on the game screen — the rectangles the page actually holds, not the
ones `layout.ts` says it holds:

```
middle — 1180×656, the band between the bars     x=    0 y=  66 1180×656
jackpotStrip — reserved, not drawn in v1         x=   94 y=  80 936×44
reelFrame                                        x=   94 y= 134 936×574
gridArea — frame inset by 10                     x=  104 y= 144 916×554
cell r1c1                                        x=  105 y= 145 178×180
cell r1c2                                        x=  289 y= 145 178×180
cell r1c3                                        x=  473 y= 145 178×180
cell r1c4                                        x=  657 y= 145 178×180
cell r1c5                                        x=  841 y= 145 178×180
cell r2c1                                        x=  105 y= 331 178×180
cell r2c2                                        x=  289 y= 331 178×180
cell r2c3                                        x=  473 y= 331 178×180
cell r2c4                                        x=  657 y= 331 178×180
cell r2c5                                        x=  841 y= 331 178×180
cell r3c1                                        x=  105 y= 517 178×180
cell r3c2                                        x=  289 y= 517 178×180
cell r3c3                                        x=  473 y= 517 178×180
cell r3c4                                        x=  657 y= 517 178×180
cell r3c5                                        x=  841 y= 517 178×180
bottomBar                                        x=    0 y= 722 1180×78
winBox                                           x=  430 y= 736 320×50
```

| entry | source of the position | source of the size |
|---|---|---|
| `middle` | **derived** `y = topBar.height` | **derived** `800 − 66 − 78`; §3 gives 656 |
| `jackpotStrip` | **derived** `x = REEL_FRAME.x`, `y = 66 + 14` | §3, "936 × 44" |
| `reelFrame` | §3, "(94, 134)" | §3, "936 × 574" |
| `gridArea` | **derived** frame + `FRAME_PADDING` | **derived** frame − 2 × padding; §3 gives 916 × 554 |
| `cell` | **derived** from the centres | §3, "178 × 180, 6px gap" |
| `columnCentres` / `rowCentres` | **derived**, then checked against §3's two lists | — |
| `bottomBar` | **derived** `800 − 78` | **derived** `stage.width` × `GAME_BOTTOM_BAR_HEIGHT` |
| `winBox` | **derived** bar centre (step 06) | the manifest's — §1.5's, not §3's |

**`middle` is 1180 × 656 and `lobby.middle` is 1180 × 648, and the eight pixels are why both
exist.** Each is the stage minus the top bar minus *its own* bottom bar, and the two bottom bars
are different elements: the lobby reserves an 86px band with no art at all, the game has a 78px bar
with real art. Both heights are derived, never typed. (`docs/ART-BRIEF.md` still describes a single
bottom bar — owner debt item 5, unchanged.)

**The cells are audited against `overlay.winFrame`, and the symbols deliberately are not.** A
symbol is 180 × 180 and a cell is 178 × 180 — `docs/ART-BRIEF.md`: "drawn on a 180x180 square;
renderer centres it into the 178x180 cell" — so auditing a cell against `symbol.pic1` would report
a two-pixel mismatch that is correct by design. `overlay.winFrame` is 178 × 180 because it is drawn
*over* a winning cell; its size **is** the cell's, and it is the only asset for which that is true.

### GRID_CLOSES, watched failing

`CELL_GAP` changed from 6 to 8, nothing else:

```
layout: the derived grid centres no longer match design brief §3.
  columns derived = [196, 382, 568, 754, 940]
  §3 says         = [194, 378, 562, 746, 930]
  rows    derived = [237, 425, 613]
  §3 says         = [235, 421, 607]
One of the cell size, the gap, the frame padding or the grid area has changed. Either the
change is wrong, or §3 needs an errata entry — this file is not allowed to decide which.
```

The page does not start. Restored; `git status` clean on it.

---

## 2 · The renderer's size. OLD AND NEW, SIDE BY SIDE

This is a direct reversal of what step 01 wrote and step 06 explicitly read and left alone, so both
forms are stated in full rather than the new one replacing the old silently.

> **OLD (step 01, re-read and preserved by step 06).** The renderer's LOGICAL SIZE was the window.
> `app.init` took `window.innerWidth` / `innerHeight`; a `window` `resize` listener called
> `renderer.resize(innerWidth, innerHeight, devicePixelRatio)` on every resize, with no debounce.
> The 1180 × 800 art simply **clipped** in a narrow window — the honest partial state steps 01 to 06
> all shared, recorded in step 06's doc as "the game screen is pinned at 1180 × 800 and **clips** in
> a narrow window".

> **NEW (step 07).** The renderer's LOGICAL SIZE IS FIXED AT 1180 × 800, permanently. It does not
> resize, ever, and `core/app.ts` adds **no `window` listener at all**. Fitting the stage to the
> window is one CSS `transform` on `#stage-root`, which scales the canvas exactly as it scales the
> lobby's DOM. `resolution` is still re-read from `devicePixelRatio`, but **only when that value
> actually changes** — `watchResolution` arms a `matchMedia('(resolution: Xdppx)')` query pinned to
> the current value, and re-arms at the new value each time it fires.

**Why the reversal.** A renderer sized to the window and a stage scaled to the window are two
different scalings of one picture, and they fight — measured in test C.

**The teardown counts changed with it, and this is the honest restatement of step 06's numbers.**
Step 06 measured `winLive=2 {"pointerup":1,"resize":1}` on the game screen. The `resize` listener
was this file's and is gone, so it is now `winLive=1 {"pointerup":1}` — Pixi's own. What replaced
it is a `MediaQueryList` listener, created per visit and removed per visit for exactly the same
reason, and it is counted separately in test F as `mql`. **The invariant that was graded — nothing
grows per lap — is unchanged; the absolute number is one lower.**

---

## 3 · The reserved-region audit on the game screen: reused, and two things found

Step 04 wrote `auditReservedSizes` to **return** findings rather than log them, "so step 08's Pixi
screens get the identical check without importing DOM code". It was tried here, one step early.
**It fits, and the shape it consumes (`ReservedRegion` — label, rect, artId, no element) needed no
change.** Two things had to be dealt with first, and both were found by measurement rather than
reasoning.

### a) The first version passed a check it could not fail

The game screen's rectangles were initially built from `(layout position + manifest size)`, which
is the arithmetic every sprite on the page already does. With `jackpot.strip`'s height deliberately
falsified in `games/dragon-run/assets/manifest.json` (44 → 52), the audit said:

```
[debug] region sizes: all 21 regions agree with their art (or have none, or have art this
        manifest does not carry).
```

**A rectangle derived FROM the art can never disagree WITH the art.** Five of the 21 regions were
being audited against themselves. The fix is not in the audit — it is that §3's rectangles carry
§3's sizes in `core/layout.ts`, which is the same call step 03 already made for `HERO_REGION` and
`TILE_REGION` ("these are REGION sizes … not art sizes"). With the sizes declared, the same
falsified manifest gives:

```
[debug] STALE ASSET — 1 reserved region(s) do not match their art:
        jackpotStrip — reserved, not drawn in v1: reserved 936×44, but 'jackpot.strip' is 936×52
        in the manifest
        Nothing stretches (CLAUDE.md): a region and its asset must be the same size.
```

**That is the first time any audit in this project has checked a GAME's manifest.** The lobby's one
game-pack region (`lobby.hero.dragon-run`) has been skipped since step 03 because the lobby never
loads a game's pack.

One region keeps a derived rectangle and carries `artId: null` for it: the **win box**. It is
§1.5's, not §3's, and step 06 deliberately kept its 320 × 50 out of `layout.ts` because its
position is stored at its own `[0.5, 0.5]` anchor and the size cancels out of that arithmetic
entirely. It has no declared size to audit against, and saying so is better than a check that
always passes.

### b) Its signature assumed one manifest, because until now a screen only had one

The lobby has one pack. The game screen has **two** — the shell's furniture (`bar.bg`,
`overlay.winFrame`) and the game's own art (`game.frame`, `jackpot.strip`). With
`auditReservedSizes(regions, assets)` taking a single pack, whichever one was not passed had its
regions silently **skipped**, and a skipped region is reported as "agrees".

Widened to `auditReservedSizes(regions, packs: readonly Assets[])`. The body is unchanged apart
from a `find`; the lobby's call site became `[assets]`. Both packs proved reachable — the shell's
side, with `overlay.winFrame` falsified to 176 × 180:

```
[debug] STALE ASSET — 15 reserved region(s) do not match their art:
        cell r1c1: reserved 178×180, but 'overlay.winFrame' is 176×180 in the manifest
        cell r1c2: reserved 178×180, but 'overlay.winFrame' is 176×180 in the manifest
        … all fifteen …
```

Both manifests restored; `git status` clean on both.

### c) The outlines are DOM, not `Graphics`, and that is load-bearing

`installLayoutOutlines` could not be reused as-is, because it takes regions that already **are**
elements and the game screen's regions are four numbers each. The second entry point makes the
divs and then runs the same code. They are DOM rather than Pixi `Graphics` for three reasons, in
the order that decided it:

1. `debugOutline.ts` is dev-only and is dropped from the production bundle; a `Graphics` outline
   would have to live in `GameScene.ts`, which is not.
2. `GameScene.ts` contains no `Graphics` at all today, and a file with none is easier to keep that
   way than a file with one exception.
3. **The useful one:** a DOM rectangle at a logical coordinate and a Pixi sprite at the same
   logical coordinate land in the same place *only if* the two are being scaled identically. That
   is exactly what §6.0 promises and what this step has to prove, so every game-screen outline is a
   live cross-check of the canvas against the page.

`pointer-events: none` on every one of them, which the lobby's regions deliberately do not have
(a tile is a child of its slot and must receive clicks). A debug flag that stopped the canvas being
clickable would be a debug flag that changes behaviour.

---

## ACCEPTANCE TESTS — raw output

Three processes: `pnpm platform` (:4000), `pnpm dev` (:5173), and `vite preview` (:4174) for the
built site. Browser at devicePixelRatio **2**.

### A · Three window shapes. FIVE independent reporters, ONE number

Each "reported" value is a measured on-screen width divided by the thing's logical width — read off
`getBoundingClientRect()` for the DOM ones and off the live display object for the reel frame. None
of them reads the scale factor; they are five separate ways of arriving at it.

```
win [1440, 900]     scale 1.125      painted 1327.50 × 900.00    letterbox 112.50 / 0.00   origin ( 56.25,   0.00)
  topBarOnLobby 1.125   lobbyTile 1.125   topBarOnGame 1.125   gameCanvas 1.125   reelFrame 1.125
  allAgreeWithScale: true    distinct values: 1

win [2560, 1080]    scale 1.35       painted 1593.00 × 1080.00   letterbox 967.00 / 0.00   origin (483.50,   0.00)
  topBarOnLobby 1.35    lobbyTile 1.35    topBarOnGame 1.35    gameCanvas 1.35    reelFrame 1.35
  allAgreeWithScale: true    distinct values: 1

win [800, 1000]     scale 0.677966   painted  800.00 × 542.37    letterbox 0.00 / 457.63   origin (  0.00, 228.81)
  topBarOnLobby 0.677966  lobbyTile 0.677966  topBarOnGame 0.677966  gameCanvas 0.677966  reelFrame 0.677966
  allAgreeWithScale: true    distinct values: 1
```

1440 × 900 is height-bound (900/800 = 1.125) and letterboxes left and right, 56.25 each side.
2560 × 1080 is height-bound (1080/800 = 1.35), 483.5 each side. 800 × 1000 is width-bound
(800/1180 = 0.677966) and letterboxes top and bottom, 228.81 each. **The drawing buffer stayed
2360 × 1600 at all three**, and the canvas element's CSS size stayed `1180px × 800px` — the
renderer never resized.

**No clamp was added, and here is the measurement that decided it.** The transform was forced to
`scale(0.355932)` — what a **420 × 1000** window would give, well below anything the test shapes
reach — and the page inspected. `50,000,000`, `STORE` and `PRESS SPIN TO PLAY` are all still
legible; the level caption (`66% TO LEVEL 5`, 9px art at full size) is at the edge of legibility at
roughly 3px. Nothing is broken, nothing overlaps, nothing is cut off. So nothing was clamped.

**One genuinely degenerate case, reported rather than clamped.** In a 0 × 0 viewport (the browser
pane before it is laid out) `min(0/1180, 0/800) = 0` and the stage is scaled to nothing. It is
correct arithmetic for a window with no area and there is nothing to see either way, but it is the
one input for which `fitFor` returns something a reader might not expect.

### B · Click accuracy at two scale factors, on BOTH a DOM element and a Pixi element

**Pixi.** The reel frame was made `eventMode: 'static'` from the console and a stage-level
`pointerdown` recorded `event.global` — the LOGICAL stage coordinate Pixi believes was clicked.
Real mouse clicks, not synthesised events.

```
scale 1.125, dpr 2
  client (304, 284)   ->  pixi global (220.22, 252.44)   target (220.22, 252.44)   err (0.00, 0.00)
  client (619, 450)   ->  pixi global (500.22, 400.00)   target (500,    400)      err (0.22, 0.00)
  client (169, 158)   ->  pixi global (100.22, 140.44)   target (100,    140)      err (0.22, 0.44)
  client (1204, 788)  ->  pixi global (1020.22, 700.44)  target (1020,   700)      err (0.22, 0.44)

scale 0.677966, dpr 2
  client (339, 500)   ->  pixi global (500.03, 400.00)   target (500,    400)      err (0.03, 0.00)
  client (68, 324)    ->  pixi global (100.30, 140.40)   target (100,    140)      err (0.30, 0.40)
  client (692, 703)   ->  pixi global (1020.70, 699.42)  target (1020,   700)      err (0.70, −0.58)
```

**Every error is the integer rounding of the click's own client coordinate**, not the hit-test:
0.25 client px at scale 1.125 is 0.22 logical px, and 0.5 client px at 0.678 is 0.74. Pixi 8's
`EventSystem` maps a pointer through `getBoundingClientRect()`, which already includes the CSS
transform, so a scaled canvas needs no correction and got none.

**DOM.** `document.elementFromPoint` — the browser's own hit-test — at the tile's centre, 1 logical
pixel inside each corner, and 1 logical pixel outside each corner. `tileSlot 1` spans logical
x 432–780, y 126–396.

```
scale 1.125
  logical (606, 261)  client (738.00, 293.63)  -> lobby-tile   isTile true
  logical (433, 127)  client (543.38, 142.88)  -> lobby-tile   isTile true
  logical (779, 395)  client (932.63, 444.38)  -> lobby-tile   isTile true
  logical (431, 125)  client (541.13, 140.63)  -> DIV          isTile false
  logical (781, 397)  client (934.88, 446.63)  -> DIV          isTile false

scale 0.677966
  logical (606, 261)  client (410.85, 405.76)  -> lobby-tile   isTile true
  logical (433, 127)  client (293.56, 314.92)  -> lobby-tile   isTile true
  logical (779, 395)  client (528.14, 496.61)  -> lobby-tile   isTile true
  logical (431, 125)  client (292.20, 313.56)  -> DIV          isTile false
  logical (781, 397)  client (529.49, 497.97)  -> DIV          isTile false
```

Exact to one logical pixel at both scales, including at 0.678 where one logical pixel is 0.68 CSS
pixels. Then end to end with a real mouse: a click on the tile at scale 0.678 →
`url=/dragon-run, canvas=1`; a click on the top bar's `home` (a 44 × 44 sprite button, 29.8 CSS px
at that scale) → `url=/, homeEnabled=false, canvas=0, tiles=1, window.game=null, sessionOpens=1`.

### C · WATCHED FAILING — step 01's resize behaviour put back on purpose

`window.addEventListener('resize', () => renderer.resize(innerWidth, innerHeight, dpr))` was
temporarily restored in `core/app.ts` alongside the new fixed-size init, and one resize fired, in a
950 × 1100 window (scale 0.805085):

```
                       BEFORE (step 07)          AFTER (step 01's handler fires)
renderer logical size  1180 × 800                950 × 1100
canvas CSS size        1180px × 800px            950px × 1100px
drawing buffer         2360 × 1600               1900 × 2200
canvas on screen       950.0 × 644.1             764.8 × 885.6
stage fit scale        0.805085                  0.805085   (unchanged — they do not agree, they just coexist)
```

**What breaks, measured:**

```
top bar on screen   x=0 y=228  950.0 × 53.1     (the DOM bar, 1180 × 66 scaled by 0.805)
#game-root on screen x=0 y=228  950.0 × 644.1   (the stage's 1180 × 800 box, same scale)
canvas on screen     x=0 y=228  764.8 × 885.6   <- 185px NARROWER than the bar above it
                                                   and 241px TALLER than the box it lives in
reel frame spans logical x 94..1030, viewport is now 950 wide   -> 80px of the gold band CLIPPED
bottom bar sits at logical y 722, viewport is now 1100 tall     -> floats 300px above the bottom edge
```

The picture: the canvas is visibly narrower than the top bar, the background no longer covers the
stage (dark gaps above and to the right of it), the reel frame's right-hand gold band is cut off at
the canvas edge, and the bottom bar has floated up into the middle of the screen.

**The frame does not visibly stretch, and saying so precisely is the point.** The renderer's
logical→CSS mapping stays 1:1 (that is `autoDensity`), so the frame still renders at 936 CSS px and
`936 × 0.805 = 753.56` on screen either way — the number is identical before and after. What
actually breaks is that **the canvas and the stage stop being the same size**, so the DOM bar and
the canvas art no longer line up, and everything the renderer draws past x 950 or y 800 is outside
its own viewport. That is why the test is worth watching rather than predicting: the failure is not
"the art is the wrong shape", it is "two things that must be the same size are not".

The temporary handler was removed. `core/app.ts` now contains no `window.addEventListener` at all,
and `grep` says so.

### D · A devicePixelRatio change — REPORTED HONESTLY, because the trigger could not be fired here

**What was proved:**

The query is armed correctly, exactly once per renderer. `window.matchMedia` was wrapped to record
every query the app asks for; entering the game records exactly one:

```
queries armed by createApp: ["(resolution: 2dppx)"]     (dpr was 2)
that query's .matches now:  true
```

And the callback's body — which is one line, `app.renderer.resize(stage.width, stage.height,
resolution)` — does resolution and **nothing else**:

```
                       resolution  drawing buffer  canvas CSS      renderer logical  stage transform
before                 2           2360 × 1600     1180px × 800px  1180 × 800        matrix(0.805085, …)
resize(1180, 800, 3)   3           3540 × 2400     1180px × 800px  1180 × 800        matrix(0.805085, …)
resize(1180, 800, 1)   1           1180 ×  800     1180px × 800px  1180 × 800        matrix(0.805085, …)
resize(1180, 800, 2)   2           2360 × 1600     1180px × 800px  1180 × 800        matrix(0.805085, …)

logical size never changed: true    css size never changed: true
transform never changed:    true    fit scale never changed: true
all five sprite positions never moved: true
```

**What could NOT be proved here, and why.** The Browser pane's viewport and colour-scheme emulation
change what `matchMedia(...).matches` and `window.innerWidth` **report**, without dispatching the
events a page listens for. Measured directly, with independent counters registered by hand:

```
four real colour-scheme flips (dark→light→dark→light→dark), verified by reading .matches:
  window 'resize' events delivered:                 0
  MediaQueryList 'change' events delivered:         0
```

(And the same harness delivered a `resize` for only one of two viewport changes in another run, so
it is intermittent rather than absent.) The pane also has no devicePixelRatio emulation, and the
`computer` tool's documentation says page-zoom shortcuts are not supported.

A substituted query was tried first — the same `MediaQueryList` API with the *subject* swapped for
one the harness could toggle — and it failed for the same reason: the event never arrived. That
attempt, and the patch it needed, were removed. **So: the mechanism is measured, the trigger is
not.** The owner's manual test is in "What to run" below, and it is one keystroke.

### E · The game screen's declared rectangles, outlined and empty

```
$ open http://localhost:5173/dragon-run?debug=layout

[debug] layout outlines on — 21 regions.
        grid 914×552 in a 916×554 area, slack 2/2 absorbed by centring.
        column centres [194, 378, 562, 746, 930], row centres [235, 421, 607] — design brief §3.
        Remove ?debug=layout to turn them off; nothing should move.
[debug] region sizes: all 21 regions agree with their art (or have none, or have art this
        manifest does not carry).

regions with a rectangle:            21
outlined:                            21
pointer-events: none on all of them: true
```

The full rectangle list is §1 above. **Nothing is drawn inside any of them** — the reel frame's
middle is the background, exactly as step 06 left it.

With the flag off:

```
outline elements in #game-root:  0
elements carrying .rfs-debug-layout: 0
sprite table identical to the debug run: true
canvas pixel hash WITH debug:    -1894544933
canvas pixel hash WITHOUT debug: -1894544933      identical
```

The pixel hash being identical is the strongest form of the invariant available on this screen: the
outlines are DOM **over** the canvas, so they cannot move a single thing the renderer draws, and the
canvas's own bytes prove it rather than a measurement of the outlines proving it about themselves.

### F · Everything from steps 03–06, still true

**Ten laps**, dev server, instrumented from the browser (live `Set` of `window` handlers per type,
`getContext` tracked per context with `isContextLost()`, `createTexture`/`deleteTexture` counted,
`MediaQueryList` listeners tracked as a live set — that last one new at step 07):

```
lap  1  GAME  canvas=1 glLive=2/3  texLive=1 winLive=1{"pointerup":1} mql=1 kids=2 dom=29 ticker=2 uids=[3,4,5,6] destroyed=[false,false,false,false] px=-1894544933 fit=1.125
        LOBBY canvas=0 glLive=1/3  texLive=0 winLive=0{}              mql=0 kids=2 dom=38 handle=null fit=1.125
lap  2  GAME  canvas=1 glLive=2/4  texLive=1 winLive=1{"pointerup":1} mql=1 kids=2 dom=29 ticker=2 uids=[3,4,5,6] destroyed=[false,false,false,false] px=-1894544933 fit=1.125
        LOBBY canvas=0 glLive=1/4  texLive=0 winLive=0{}              mql=0 kids=2 dom=38 handle=null fit=1.125
…
lap 10  GAME  canvas=1 glLive=2/12 texLive=1 winLive=1{"pointerup":1} mql=1 kids=2 dom=29 ticker=2 uids=[3,4,5,6] destroyed=[false,false,false,false] px=-1894544933 fit=1.125
        LOBBY canvas=0 glLive=1/12 texLive=0 winLive=0{}              mql=0 kids=2 dom=38 handle=null fit=1.125

sessionOpens after 10 laps: 1
```

**Nothing grows.** Ticker listeners 2 every lap. Live `<canvas>` 1 / 0. GPU textures 1 / 0. WebGL
contexts live 2 on the game screen and 1 on the lobby, never growing (12 created over ten laps =
1 `isWebGLSupported` probe + 1 `getTestContext` probe + 10 renderers). `#stage-root.children` = 2,
step 05's constant. DOM nodes 29 / 38. `sessionOpens` = 1.

Three columns are worth naming individually:

- **`winLive=1{"pointerup":1}`, where step 06 measured `2{"pointerup":1,"resize":1}`.** The
  `resize` listener was `core/app.ts`'s and no longer exists. Step 06's grade was "nothing
  doubles"; that still holds, one listener lower.
- **`mql=1` on the game screen and `0` on the lobby, every lap.** The new per-visit
  `MediaQueryList` listener, created by `createApp` and removed by `destroy`. It is the thing that
  replaced the `resize` listener and it obeys the same rule.
- **`uids=[3,4,5,6]` on every lap and `destroyed=[false,…]` after teardown.** Step 06's
  over-destroy check, unchanged and still correct: the shared `TextureSource`s are borrowed, not
  owned, and lap 10 gets back the same four decoded images lap 1 did.

**The lobby's seven regions and their audit:**

```
middle                                           x=   0 y= 66 1180×648
heroColumn — MOST POPULAR, reserved (one game cannot be "most")  x=  32 y=126 380×560
tileSlot 1                                       x= 432 y=126 348×270
tileSlot 2                                       x= 800 y=126 348×270
tileSlot 3                                       x= 432 y=416 348×270
tileSlot 4                                       x= 800 y=416 348×270
bottomBar — reserved, empty in v1                x=   0 y=714 1180×86

?debug=layout outlines:            7 outlined
outline elements with ?debug off:  0
rectangles identical on vs off:    true

[debug] layout outlines on — 7 regions.
        grid right 1148 == content right, grid bottom 686 == hero bottom 686.
[debug] region sizes: all 7 regions agree with their art (…).
```

**The chunk split from step 06 — the lobby still fetches no renderer.** Built site, `vite preview`,
measured from the browser's own resource timings:

```
$ pnpm -r build                           BUILD EXIT=0
25 JS chunks

index.html loads exactly two:
  <script type="module" src="/assets/index-DHeGkpDt.js">
  <link rel="modulepreload" href="/assets/preload-helper-BpFnkkPh.js">

entry chunk: 19,231 bytes, occurrences of "pixi": 0

on /                     2 JS files fetched,   9,854 bytes    a Pixi chunk fetched? FALSE
then to /dragon-run     +19 files            +164,510 bytes

$ ls client/dist/games/dragon-run/
assets                                    (only assets/ — never math/)

grep -rl "rfs-debug-layout|ff2d95" client/dist/assets/   ->  0 files
built site, /?debug=layout:  lobby outlines 0, game outlines 0, debug style tags 0
```

**The tier lint, with no new exception.** `eslint.config.js` was not touched, and the deny-by-
default rule still bites — verified against the new kernel file:

```
client/src/core/stageFit.ts
  1:1  error  '../../../games/dragon-run/src/index' import is restricted from being used by a
              pattern. Tier violation: nothing may import a game (Tier 3)…  no-restricted-imports
✖ 1 problem (1 error, 0 warnings)
```

Removed; lint back to 0.

**`verify.py`:**

```
$ .venv/bin/python tools/assetgen/verify.py
PASS — non-text assets pixel-identical; text assets within their envelopes.
EXIT=0                                           (this step touched no art)
```

**The unknown-id path still fails loudly**, with the new wording:

```
Could not load “this-game-does-not-exist”
Its asset pack was looked for at /games/this-game-does-not-exist/assets/manifest.json.
assets: /games/this-game-does-not-exist/assets/manifest.json returned HTTP 404.
```

### G · Build and lint

```
$ pnpm -r build
BUILD EXIT=0

$ pnpm lint
$ eslint .
LINT EXIT=0
```

### The new boot-time guard, watched failing

`game.frame`'s height changed **in the game's manifest only** — no code touched, no rebuild:

```
Could not load “dragon-run”
Its asset pack was looked for at /games/dragon-run/assets/manifest.json.
layout: REEL_FRAME has gone stale against the manifest.
  core/layout.ts says = 936×574
  'game.frame' really is = 936×582
  The grid area is the frame inset by 10px, so it should be 916×562
  and core/layout.ts has it as 916×554. ALL FIFTEEN SYMBOL CELLS are positioned
  from the grid area, so every one of them has moved relative to the gold band.
  The frame art changed size. Update REEL_FRAME to the second number — GRID_CLOSES
  will then say whether §3's column and row centres still derive.
```

**The first run of that test is what found the error-box defect.** It printed the message above
underneath the old sentence *"No asset pack was found at /games/dragon-run/assets/manifest.json"* —
a confident, wrong diagnosis, on a page whose pack had loaded perfectly. An error box that names
the wrong cause is worse than one that names none. Fixed; both failure paths are shown above.

Manifest restored; `git status` clean on it.

---

## What to run, and what to try breaking

```bash
pnpm -r build
```

```bash
pnpm platform
```

```bash
pnpm dev
```

Open **http://localhost:5173/**.

### 1. The step itself — resize the window

Drag the browser window around. The whole site — top bar, lobby, and the game screen after you
click the tile — scales as one piece, always fully visible, centred, with the page's own `#05070d`
showing through on whichever axis has slack. Nothing ever crops. Then check that it is genuinely
one number:

```js
window.stageFit()        // { scale, width, height, letterboxX, letterboxY, window }
```

and confirm the page agrees with it, from three unrelated places:

```js
document.getElementById('top-bar').getBoundingClientRect().width / 1180
document.querySelector('.lobby-tile').getBoundingClientRect().width / 348
document.querySelector('#game-root canvas').getBoundingClientRect().width / 1180
```

All three must equal `window.stageFit().scale`, at every size, on both screens.

### 2. Break the one-transform rule — the thing this step is about

In `client/src/core/app.ts`, put step 01's handler back at the bottom of `createApp`:

```js
window.addEventListener('resize', () =>
  app.renderer.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio),
);
```

Enter the game and resize the window once. The canvas stops being the same size as the stage it
lives in: the top bar sticks out past it, the background leaves dark gaps, the reel frame's gold
band is cut off at the canvas edge, and the bottom bar floats up into the middle. Test C has the
numbers. Take it out again.

### 3. Break the grid

In `client/src/core/layout.ts`, change `CELL_GAP` from 6 to 8 — or `FRAME_PADDING` from 10 to 12,
or a cell dimension. **The page must refuse to start**, with both lists printed:

```
layout: the derived grid centres no longer match design brief §3.
  columns derived = [196, 382, 568, 754, 940]
  §3 says         = [194, 378, 562, 746, 930]
```

This is the check that makes declaring fifteen empty rectangles worth doing a step early.

### 4. Break the frame — art only, no rebuild

In `games/dragon-run/assets/manifest.json`, change `game.frame`'s `h` from 574 to 582 and reload.
The game screen must refuse to render and name both numbers *and* the fifteen cells that depend on
them. Then put it back and change `jackpot.strip`'s `h` from 44 to 52 instead, and load
`/dragon-run?debug=layout` — that one is a **warning**, not a refusal, and it should name the
region, the reserved size and the art size. Two art changes, two different severities; the step doc
explains which is which and why.

### 5. The reserved regions

```
http://localhost:5173/dragon-run?debug=layout
```

Twenty-one outlined rectangles, every one empty: the middle band, the reserved jackpot strip above
the frame, the frame, the grid area inside it, the fifteen symbol cells, the bottom bar and the win
box. Take `?debug=layout` off — nothing moves. The cells are where step 13's symbols will go, and
you can check them against `docs/reference/mock-game.png` right now.

Also click through the canvas **while the outlines are on**: the outlines are `pointer-events:
none`, so the game must behave identically with and without them.

### 6. The devicePixelRatio path — THIS ONE NEEDS YOU

This is the one thing the step could not drive itself (test D). Open the game screen and note the
drawing buffer:

```js
const cv = document.querySelector('#game-root canvas');
[cv.width, cv.height, cv.style.width, cv.style.height, devicePixelRatio]
// [2360, 1600, "1180px", "800px", 2]
```

Now change devicePixelRatio for real — press **⌘ +** or **⌘ −** to zoom the browser, or drag the
window onto a monitor with different scaling. Read it again:

```js
[cv.width, cv.height, cv.style.width, cv.style.height, devicePixelRatio]
```

**`cv.width` / `cv.height` must change and `cv.style.width` / `cv.style.height` must NOT.** The
picture must stay exactly where it is — no rescale, no jump, no reflow. If the buffer does *not*
change, the `matchMedia` watcher is not firing on your machine and that is worth knowing; tell me
and it goes in the debt list.

### 7. MUST STAY WORKING

Everything from steps 03–06. In particular:

```bash
pnpm --filter @rfs/client build && ls client/dist/assets/*.js | wc -l
```

Open the built site and watch the network panel: `/` must fetch **two** JS files and no renderer.

```bash
ls client/dist/games/dragon-run/          # must contain ONLY assets/ — never math/
```

```bash
.venv/bin/python tools/assetgen/verify.py     # still PASS; this step touched no art
```

And `/?debug=layout` on the lobby — seven outlined regions, nothing moves when you take the
outlines off.

---

## Outstanding — owed by the owner's session, not this one

Items 1–16 are unchanged from steps 03–06 and **none of those files were edited**. Two of them are
now slightly more visible and one is now wrong in a new place:

- **Item 5** (`ARCHITECTURE.md` §6.1 — the lobby bar is 86 and the game bar is 78, two different
  bars) is more visible: `lobby.middle` is now 1180 × 648 and `game.middle` is 1180 × 656 in the
  same file, eight lines apart, and the eight pixels are entirely that distinction.
- **Item 11** (`?debug=layout` does not survive a navigation) is unchanged but now costs more: the
  game screen has outlines of its own, so a hard load is needed to audit **either** screen.

### Raised by this step

17. **`ARCHITECTURE.md` §6.2's teardown sentence names `window` listeners in a count that changed.**
    The game screen now holds one `window` listener rather than two, and one `MediaQueryList`
    listener that did not exist before. The rule is the same and the measurement is in test F; the
    document's wording is a step behind.
18. **`docs/ART-BRIEF.md` gives `overlay.winFrame` as 178 × 180 and the symbols as 180 × 180, and
    does not say that the first of those IS the cell size.** Step 07 now audits all fifteen cells
    against `overlay.winFrame` precisely because it is the only asset whose size is the cell's. That
    is currently a fact you have to derive by comparing two table rows; it is worth one sentence in
    the brief, because step 13 will depend on it.
19. **Design brief §3's "padding 16 horizontal" for the middle region is unused and probably wrong.**
    It pairs with owner debt item 1 (the same 16 → 32 correction in `docs/ART-BRIEF.md`). §3 is
    listed in the errata as *entirely unchanged*, so this cannot be corrected without the owner
    deciding whether §3 itself needs an errata entry. The 14 vertical is fine and is used.
20. **The reel frame is not horizontally centred: 94 left, 150 right.** In §3 and in `mock.py`, so
    not a transcription error. Left exactly as given. Worth a conscious ruling before step 13 draws
    inside it, because it is the kind of asymmetry somebody will later "fix" on sight.
21. **`client/src/scaffold-rectangle.ts` is still present and still unimported** — item 16 from
    step 06, repeated because step 07 also did not delete another step's file.

---

## Not done here, deliberately

**No `TopBarPixiView`** — the DOM bar is still the only bar, on both screens, and it is now provably
at the same scale on both (test A). Step 08. **No symbols, no masked container, no sprite pool, no
atlas beyond what step 06 loads** — the fifteen cells are outlined and empty (step 13). **Nothing is
drawn inside the reel frame.** No maths, no paylines, no `SlotModel`, no config fetch, no `/slot/*`
endpoint (09–12). No state machine, no spin/stop/turbo (15, 17, 18). **No scale clamp** — the
extreme-size measurement is in test A and it did not earn one. No changes to `services/platform` or
`packages/contracts`. `ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and
`CLAUDE.md` untouched.

Step 08 is `TopBarPixiView`. We do not start it now.
