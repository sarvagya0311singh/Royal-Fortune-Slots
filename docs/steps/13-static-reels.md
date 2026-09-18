# Step 13 — Static reels

`ARCHITECTURE.md` §13 row 13, §11, §6.4, §12.3. **Done when:** *"Typing `[5,4,7,6,2]` puts exactly
the symbols you can trace by hand in the strips."*

**Nothing moves.** No motion, no blur sheet, no RNG, no spin endpoint, no button. The offsets are
typed by a human into `window.reels.setOffsets([…])`, and the grid changes only when they are.
`git diff games/` is empty.

Those five numbers already had **three** independent answers in this repository — hand-traced off
Appendix B at step 10, computed by `@rfs/math-engine` at step 10, and composed by
`tools/assetgen/mock.py` in Python months earlier. This step set out to add a fourth (the live
display objects) and ended up adding a **fifth**: the framebuffer itself. All five agree.

---

## 0 · REPORT BEFORE BUILDING

### 0a · `loadGamePack` as it stood, and the pack's two atlases

Step 06 loaded **no atlas at all**, deliberately, and made the consequence loud:

```ts
export async function loadGamePack(gameId: string): Promise<Assets> {
  return loadPack(gamePackUrl(gameId), null);       // ← null: no atlas
}
```

`loadPack`'s loop put every atlas asset into an `unloaded` map instead of a frame, so
`frameFor('symbol.pic1')` threw *"is packed in the 'symbols' atlas, which this pack did not load"*.

The game pack declares **two** atlases and **twenty-four** assets:

| atlas | lanes | assets |
|---|---|---|
| `symbols` | `symbols.json` / `symbols@2x.json` | ten — `symbol.pic1`…`symbol.pic4`, `symbol.wild`, `symbol.a`, `symbol.k`, `symbol.q`, `symbol.10`, `symbol.9` |
| `symbols-blur` | `symbols-blur.json` / `symbols-blur@2x.json` | ten — `symbol.blur.*`, the same ten ids with `blur.` inserted |

plus four standalone files: `game.bg` (1180 × 800), `game.frame` (936 × 574), `jackpot.strip`
(936 × 44) and `lobby.hero.dragon-run` (380 × 560).

**Every symbol is 180 × 180 with anchor `[0.5, 0.5]`, in both atlases.** The two sheets use the
**same frame names** — `PIC1`, `WILD`, `10` … — because they are the same ten pictures sharp and
blurred. That fact turned out to matter a great deal; see §2.

> **Note for the record: the blur ids are `symbol.blur.pic1`, not `symbol.pic1.blur`.** The step
> brief used the latter spelling. The manifest is the authority and it says `symbol.blur.*`.

### 0b · `core/layout.ts`'s fifteen rectangles

Step 07 declared them and `?debug=layout` outlined them; nothing had ever drawn inside one.

```
gridArea       916 × 554 at (132, 144)      — REEL_FRAME inset by FRAME_PADDING 10
cell           178 × 180, gap 6
columnCentres  [222, 406, 590, 774, 958]
rowCentres     [235, 421, 607]
```

All four are checked against design brief §3 by `GRID_CLOSES` at module load. **This step fills
them and moves none of them** — test E reads all fifteen back and every one is still where step 07
put it.

The row pitch is `cell.height + cell.gap` = **186**, and `235 + 186 = 421`, `235 + 372 = 607`.
The pool's four buffer rows are extrapolated from that, and `ReelView` refuses to build if the
extrapolation stops reproducing `rowCentres`.

### 0c · `GameScene.ts` as it stood

Five sprites (`game.bg`, `game.frame`, `bar.bg`, `bar.winBox`, plus the bitmap-text message), a
`borrow()` list of five shared sheet URLs feeding `stats().sharedSources`, and the teardown rule
this project is most careful about:

```ts
root.destroy({ children: true, texture: true, textureSource: false });
```

`measure()` walks **`app.stage`**, not `root` — step 08 changed that so the top bar, a sibling of
`root`, would be visible to it. **That change is what made this step's sprite-bounds hash work
without any further edit**: `ReelView` is also a sibling, and `measure()` picked up all forty-six
of its display objects for free. Confirmed rather than assumed — test G prints the labels.

### 0d · `SlotModel` as it stood

It held a whole `SlotConfig` — `reelset`, `paytable`, `paylines`, `symbols`, `grid`, `betLevels`,
`defaultLevel`, `balance` — and exposed exactly three things: `config`, `destroyed`, `record()`,
plus `destroy()`. **It had no method that did anything with the numbers**, which is where the grid
had to come from.

---

## What was built

### New file — one line

| file | what it is |
|---|---|
| `client/src/game/ReelView.ts` | **The 3 × 5 grid on screen.** Five masked containers, seven sprites each, ten textures, `setGrid(ids)`. **Today:** draws the symbols it is handed. **Later:** step 16 moves the same sprites and swaps the same textures; nothing in its shape changes. **Why a separate file from `GameScene.ts`:** the scene draws the shell and owns the renderer's lifetime; this owns a pool and ten textures and has its own `destroy` — the same split, and the same reason, as `TopBarPixiView`. |

### Changed files — what changed, why, and what would have broken

| file | what changed | why |
|---|---|---|
| `client/src/game/SlotModel.ts` | Gained `gridAt(offsets, pad)` and a private `#reelsetStrips()`. Imports `window()` from `@rfs/math-engine`. | §1. The model computes the grid so the presentation never touches a strip. Without it, `strip[(offset+row)%n]` would live in the presentation folder and step 19's acceptance test would be unpassable by construction. |
| `client/src/core/assets.ts` | `loadGamePack` asks for the `symbols` atlas; the loop gained **`asset.atlas !== atlasKey`**; `frameFor`'s message says which atlas WAS loaded. | §2. The second of those is a **bug fix**, not a tidy-up — without it `symbol.blur.pic1` resolved to the sharp sheet. |
| `client/src/game/GameScene.ts` | One parameter (`ReelSetup`), one sibling container, `setGrid`/`reels()` on the interface, a sixth `borrow()`, and `reels.destroy()` before `root.destroy`. | §3, §4. Without the explicit destroy, `root.destroy({texture:true})` would destroy each of ten shared textures up to seven times. |
| `client/src/game/GameScreen.ts` | `INITIAL_OFFSETS`, `REEL_PAD_ROWS`, the `window.reels` debug handle, `#readGrid`. | §5. This is the only object holding both the model and the scene, so it is the only place that can cross §12.3's line. |
| `client/package.json` | `@rfs/math-engine` as a dependency, with a `//` note saying what it replaces. | §1. |
| `pnpm-lock.yaml` | Records the new workspace edge. **No third-party package entered the tree.** | — |

**Not touched:** `packages/*` (the engine is used, not changed), `services/*`, `games/**` (`git
diff games/` empty — math, assets and manifests all byte-identical), `core/layout.ts`,
`eslint.config.js`, `client/vite.config.ts`, `main.ts`.

---

## 1 · WHERE THE WINDOW ARITHMETIC LIVES — AND WHY §12.3 SURVIVES IT

§12.3 is absolute: *"The presentation layer never opens the paytable, the strips or the payline
table. It renders the payload."* But **a grid is in no payload** — §12.2 sends `reelStops`, five
integers — so something on the client must turn five numbers plus a reelset into fifteen ids.

**RULING: the MODEL computes the grid; the PRESENTATION renders ids it is handed.**

```
SlotModel.gridAt([5,4,7,6,2], 2)  ──ids──▶  GameScreen  ──ids──▶  GameScene  ──▶  ReelView
   holds the reelset                          the wiring                          draws strings
```

`ReelView.ts` imports **Pixi, `core/layout`, `core/assets` and `ui/pixiAssets`** — and nothing
else. There is no reelset in it, no paytable, no payline table, no offset and no `%`. **Deleting
every maths import from the presentation folder breaks nothing, because there isn't one** — which
is step 19's acceptance test, arriving six steps early on the first presentation file that could
plausibly have failed it.

The alternative, handing the view the reelset and letting it index, would have put §8.2 inside the
presentation folder and made step 19 unpassable by construction.

### It uses `@rfs/math-engine`'s `window()`

Not a reimplementation. The engine enforces `% n` **per reel** (§8.1's strips need not stay 30
long), refuses an offset that is not a position on the strip it was handed, and is tested with two
strips of different lengths in one call precisely to prove it.

Two things `gridAt` adds on top, and both earn their place:

- **A per-reel offset check before calling.** The engine is handed one strip and one number and
  cannot know it is the fourth of five, so its message cannot name the reel. A debug handle a
  human types five numbers into deserves to be told *which* one was wrong. Measured in test B.
- **The wrap for `pad`.** `((offset - pad) % n + n) % n`, because JavaScript's `%` keeps the sign
  of the dividend and `(0 - 2) % 30` is `-2`, which `window()` would rightly refuse.

### `#reelsetStrips()` NAMES NO REELSET, and refuses rather than guesses

§8.1 keys `reelStrips.json` by set name so a free-spins reelset later is a new key; §12.2's
`SpinResult` carries `reelStops` and **no set name**. So today there is exactly one set and nothing
to choose between. Writing `reelset.base` would put one reelset's name in the client and silently
pick the first of two the day a second arrives.

It takes the only one, and **throws the moment there are two**, saying what the payload would have
to gain. The ambiguity becomes real exactly when a second set exists, and that is when a person
should be looking at it.

### WHAT THE IMPORT COST — measured, not assumed

**The evaluator did not survive into the bundle.** Greps of the built client:

```
evaluateSpin     0        readLine         0        totalWin   0
lineWin          0        balanceAfterBet  0        substitutes 0
```

and `window()` demonstrably *did* — its own three messages are in there:

```
"was given an empty strip"          1
"is not a position on this strip"   1
"was asked for"                     1
"never a shared constant"           1
```

**The byte cost, by A/B build** — the same client built twice, once importing `window()` and once
with a four-line local copy in its place:

```
window() inlined locally : 24,418 bytes
@rfs/math-engine imported: 25,350 bytes
                           ─────────────
THE IMPORT COSTS           +932 bytes
```

**All 932 bytes are the three validation messages**, which is exactly what is being bought: the
four-line inline version silently accepts a negative or out-of-range offset and reads the wrong
symbol off the strip.

And the step's total on the lobby's bundle:

```
lobby JS at step 12 : 27,174 bytes
lobby JS at step 13 : 30,506 bytes   (+3,332)
```

> **A consequence worth stating plainly: `window()` is in the LOBBY's bundle.** `SlotModel.ts` is
> statically imported by `GameScreen`, which `main.ts` names, so everything it imports ships with
> the lobby — that was step 12's decision and this step inherits it. What ships is §8.2's geometry
> and **no data**: no strip, no paytable, no payline. §6.1's promise is about the ENGINE, and the
> renderer chunk is still not fetched by `/`.

---

## 2 · THE ATLAS — AND A BUG THE STEP'S OWN ACCEPTANCE TEST CAUGHT

### Step 06's prediction was one step optimistic, and this step says so

`core/assets.ts` used to read: *"the game's pack declares two — `symbols` and `symbols-blur` — and
BOTH ARE STEP 13's"*. Half of that held.

`symbols` **is** this step's. `symbols-blur` **is not**, and §11.4 says why in its own words: *"for
motion blur, pre-render blurred symbol variants into the atlas"*. **Nothing moves until step 16.**
A blur sheet loaded now is a second 2048px texture downloaded, decoded and uploaded to the GPU so
that nothing can draw it — the cost step 06 declined to pay early, one atlas over.

Same shape of correction as step 05's, which recorded that `eslint.config.js`'s predicted exception
did not arrive when predicted. A prediction that was *measured* is worth correcting out loud.

**Measured on the built site: the blur sheet is fetched by nothing.**

```
every symbols file fetched on a full page load + entering the game:
  /games/dragon-run/assets/v1/symbols@2x.json
symbols-blur fetched by anything: false
```

### THE BUG: `frameFor('symbol.blur.pic1')` RESOLVED — TO THE SHARP SHEET

The step's §2 required that `symbol.blur.*` **keep throwing** once `symbols` was loaded. It did
not. Raw output, before the fix:

```
symbol.pic1        OK  sheet=symbols@2x.png at (0,364) 180x180 scale=2
symbol.blur.pic1   OK  sheet=symbols@2x.png at (0,364) 180x180 scale=2      ← THE SAME FRAME
symbol.blur.wild   OK  sheet=symbols@2x.png at (1456,364) 180x180 scale=2
```

**`loadPack`'s loop never checked which atlas an asset belonged to.** When an atlas was loaded, it
looked every atlas asset's `frame` name up in that one atlas — and the two sheets use **identical
frame names**, so every blur id found a match and resolved to the sharp picture.

It was invisible at step 06 because `atlas === null` sent everything down the `unloaded` branch.
**Loading a single atlas is what exposed it**, and only because this step's acceptance test asked
for the negative case rather than only the positive one.

**Why it mattered more than it looks.** It is not a crash, it is a confident wrong answer — the
failure mode `core/assets.ts` exists to prevent. It would have surfaced at **step 16** as *"the
motion blur does not look blurred"*, which points at the animation code and not at the loader.

**Fixed, not deferred**, because §2 of this step is the requirement it violates:

```ts
if (atlas === null || asset.atlas !== atlasKey) {
  unloaded.set(asset.id, asset.atlas ?? '(unnamed atlas)');
  continue;
}
```

After:

```
symbol.pic1       OK  symbols@2x.png (0,364)
symbol.wild       OK  symbols@2x.png (1456,364)
symbol.blur.pic1  THROWS — assets: 'symbol.blur.pic1' is packed in the 'symbols-blur' atlas,
                  which this pack did not load (it loaded 'symbols'). Atlas frames are loaded by
                  whichever step needs them — `symbols` at step 13, and `symbols-blur` at step 16,
                  because pre-rendered blur variants are for MOTION (§11.4) and nothing moves
                  until then.
```

**`loadPack` still takes ONE atlas and not a list.** Two would be a guess about what varies until
something genuinely needs both, and step 16 is where that happens.

### Everything by manifest id

`PIC1` → `symbol.pic1`, derived by lowercasing, and **every one of the ten is resolved at
construction** rather than when a symbol first happens to land on screen — a `WILD` appears on four
reels out of five and could otherwise go a long time before anyone found out. `frameFor` throws by
name, so a mis-derived id fails with a sentence rather than a blank cell.

There is no `Graphics` standing in for any picture, and no path anywhere.

---

## 3 · THE MASK — THE FIRST `Graphics` IN THIS CODEBASE

Steps 06, 07 and 08 each recorded, as a measured fact, that `GameScene.ts` contains no `Graphics`
call at all. §11.4 requires a masked container per reel, and Pixi's only clipping mechanism is a
mask. This file has five.

**CLAUDE.md's rule is about ART:** *"Nothing an artist will draw is ever a `Graphics` call."* The
rule exists because a rectangle drawn in code is a stand-in for a picture that has not arrived — a
placeholder that looks finished, gets shipped, and has to be deleted when the real asset lands. The
reel frame is a `Sprite` for exactly that reason, even though an outline would have been three
lines.

**A mask is not that.** It is invisible geometry. No artist will ever draw it, it has no manifest
id, it is never composited, and no future asset replaces it — its rectangle comes from
`core/layout.ts` like every other rectangle in the client. The question the rule is really asking
is *"would an artist be handed this to draw?"*, and here the answer is no in a way it is not for a
reel frame.

It is written at length **in the file**, because the next reader will see a `Graphics` call in a
codebase that has proudly had none, and the alternative to writing it down is that they either
delete it or copy it for the wrong reason.

### WHAT THIS MEANS FOR DEBT ITEM 5 — raised, not acted on

Debt item 5 is *"the Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does"*. It
was deferred on the grounds that **"the only Pixi mechanism is a mask, and a mask is a `Graphics`
call — a decision, not a fix."**

**That argument no longer holds, because this step takes the decision.** Masks-as-clipping are
established, with the reasoning written down. Item 5 is still open and still the owner's — nothing
on the top bar was touched — but the reason it was parked has gone, and it should be re-read in
that light.

### The mask is load-bearing today, with nothing moving

Because the pool is seven deep and only three sprites are inside the window. Reel 3's seven, with
their real bounds:

```
slot 0 row=null 9     bounds y -227 .. -47     ← off-stage entirely
slot 1 row=null K     bounds y  -41 .. 139     ← would be over the TOP BAR
slot 2 row=0    10    bounds y  145 .. 325
slot 3 row=1    PIC3  bounds y  331 .. 511
slot 4 row=2    9     bounds y  517 .. 697
slot 5 row=null A     bounds y  703 .. 883     ← would be over the WIN BOX
slot 6 row=null PIC1  bounds y  889 .. 1069    ← off-stage entirely
```

The mask also clips **horizontally**, and that matters standing still too: a symbol is 180 wide in
a 178 cell, so every one overhangs its cell by exactly 1px on each side (test E measures `L-1
R+1`). Unclipped, neighbouring symbols' overhangs would meet in the middle of the 6px gap.

---

## 4 · THE POOL — SEVEN PER REEL, TEXTURE SWAPPING

§11.4: *"A masked container per reel with a pool of 7 sprites: 3 visible, 2 buffer rows above, 2
below. The sprite leaving the bottom moves to the top and swaps its texture. Nothing is created or
destroyed while spinning."*

Seven now rather than three now and seven at step 16 — §11.4 specifies seven, so this is following
a spec rather than building ahead, and a three-deep pool would be rebuilt at step 16, which is the
rework the number exists to avoid. **The four buffer sprites hold real symbols**, from
`gridAt(offsets, 2)`, because a buffer holding nothing is a buffer nobody has tested.

**Ten textures, thirty-five sprites.** Sharing is what makes a swap *possible*: a texture per
sprite would leave nothing to swap to. `setGrid` is thirty-five assignments and no allocation —
there is no `new Sprite`, no `new Texture` and no `addChild` in it.

**That is also why `ReelView` is a sibling of `root` and owns its own `destroy`.**
`root.destroy({ children: true, texture: true })` destroys each child's texture, and with ten
textures shared seven ways that is each of them destroyed up to seven times. The top bar is a
sibling for the same class of reason. The decoded 2048px sheet underneath is **borrowed** —
`textureSource` is never touched, which is step 06's rule applied to an atlas instead of four loose
images.

> **`POOL_DEPTH` was wrong in the first draft** — written `1 + 2 * PAD_ROWS`, which is 5. It failed
> instantly and by name: *`ReelView.setGrid: reel 1 got 7 rows, expected 5 (3 visible + 2 above + 2
> below, §11.4)`*. That check was written for a **caller's** mistake and caught the **callee's**
> instead, which is the argument for having written it. It is now
> `game.rowCentres.length + 2 * PAD_ROWS`, derived from the layout rather than typed.

---

## 5 · `[5,4,7,6,2]` — FIVE WAYS

### The four that were asked for

| # | source | where it comes from |
|---|---|---|
| 1 | **hand-traced off Appendix B** | `docs/steps/10-math-engine.md` |
| 2 | **`@rfs/math-engine`'s `window()`** | via `SlotModel.gridAt`, running in the browser |
| 3 | **`tools/assetgen/mock.py`** | `game_screen(offsets=(5,4,7,6,2))`, `st[(o+row)%n]` at `COLX=[222,406,590,774,958]`, `ROWY=[235,421,607]` — written months before step 09 |
| 4 | **the live display objects** | `ReelView.readCells()` |

**Answer 4 does not compare anything to itself.** It does not read back a label this code wrote and
it does not re-call `window()`. For each of the thirty-five sprites it takes
`sprite.texture.frame` — the rectangle the GPU actually samples — multiplies it back into sheet
pixels, and looks it up in a `sheet-rect → symbol` map built by **re-reading the manifest at call
time**. The chain is *display object → texture → sheet coordinates → manifest*, so a forward map
that had put PIC2's rectangle under `PIC1` would be caught rather than confirmed.

### Cell by cell, all four agreeing

```
          reel 1   reel 2   reel 3   reel 4   reel 5
row 0     PIC2     9        10       K        K
row 1     A        PIC1     PIC3     PIC3     PIC1
row 2     PIC3     10       9        10       PIC3
```

- **hand-trace (step 10, reel-major):** `[["PIC2","A","PIC3"],["9","PIC1","10"],["10","PIC3","9"],["K","PIC3","10"],["K","PIC1","PIC3"]]`
- **`window()` in the browser:** identical (the table above is `window.reels.grid()`)
- **Python, re-run against `reelStrips.json` this session:** identical
- **`readCells()` off the display objects:** identical

### THE FIFTH WAY — THE FRAMEBUFFER

Not asked for, and it exists because the fourth way still ends at a texture rather than at a
picture. `gl.readPixels` on the live WebGL context, with the background held constant by probing
**the same cell** with every symbol that can appear in it:

```
TEST A — WHAT IS ACTUALLY ON THE CANVAS, FROM PIXELS

r0c1  display-objects say PIC2  pixels say PIC2  157,98,68    AGREE
r0c2  display-objects say 9     pixels say 9     80,95,107    AGREE
r0c3  display-objects say 10    pixels say 10    85,118,65    AGREE
r0c4  display-objects say K     pixels say K     158,76,56    AGREE
r0c5  display-objects say K     pixels say K     157,76,55    AGREE
r1c1  display-objects say A     pixels say A     175,123,38   AGREE
r1c2  display-objects say PIC1  pixels say PIC1  170,138,65   AGREE
r1c3  display-objects say PIC3  pixels say PIC3  114,132,76   AGREE
r1c4  display-objects say PIC3  pixels say PIC3  114,132,76   AGREE
r1c5  display-objects say PIC1  pixels say PIC1  170,138,65   AGREE
r2c1  display-objects say PIC3  pixels say PIC3  114,132,76   AGREE
r2c2  display-objects say 10    pixels say 10    84,118,64    AGREE
r2c3  display-objects say 9     pixels say 9     79,95,107    AGREE
r2c4  display-objects say 10    pixels say 10    84,118,64    AGREE
r2c5  display-objects say PIC3  pixels say PIC3  114,132,76   AGREE

all fifteen agree: true
```

**"pixels say" is resolved independently of the claim.** For every cell, all thirty of that reel's
strip positions were swept and the framebuffer signature recorded per symbol; the live signature is
then looked up in that table. The check is only worth anything if the signatures **discriminate**,
so that was measured too:

```
c1: row0 9/9   row1 9/9   row2 9/9      ← reel 1 has nine symbols: §8.3, NO WILD
c2: row0 10/10 row1 10/10 row2 10/10
c3: row0 10/10 row1 10/10 row2 10/10
c4: row0 10/10 row1 10/10 row2 10/10
c5: row0 10/10 row1 10/10 row2 10/10
```

Every symbol has a distinct signature in every cell, so no cell's check is vacuous. **Reel 1's 9
rather than 10 is §8.3 showing up in the pixels** — there is no `WILD` on reel 1 and therefore no
offset that can put one there.

> **A FALSE PASS I CAUGHT, AND IT IS THE REASON THE DISTINCTNESS COLUMN EXISTS.** The first run of
> this test reported **"all fifteen match: true"** — and was wrong. It converted stage coordinates
> to framebuffer pixels through `stageFit()`'s scale and letterbox, but **the `<canvas>` backing
> store IS the logical stage at device density** (1180 × 800 → 2360 × 1600); the fit is a CSS
> transform on `#stage-root`. Applying it twice sampled points that drifted further right the
> further right the cell was, so reel 5's samples landed outside the grid entirely. What gave it
> away was not the verdict but the distinctness column: `c5r0: 10 symbols -> 1 distinct signature`.
> **Ten symbols that all look identical is not a pass, it is an instrument reading nothing** — the
> same shape as the cleared-framebuffer hash on this project's record (debt item 3). Corrected, the
> collapse disappears and the verdict stands on evidence.

### Other offsets, hand-traced — TEST B

Browser on the left, Python re-run against `reelStrips.json` on the right; identical in all four
cases.

```
offsets [0,0,0,0,0]
  row 0  PIC3 9    A    PIC3 PIC2
  row 1  PIC2 PIC1 10   A    9
  row 2  A    Q    PIC2 PIC1 K

offsets [29,28,29,28,29]          ← wraps on all five; WILD lands on reel 4
  row 0  K    A    K    WILD 10
  row 1  PIC3 PIC4 A    A    PIC2
  row 2  PIC2 9    10   PIC3 9

offsets [29,29,29,29,29]          ← every reel wraps: rows 1 and 2 come from positions 0 and 1
  row 0  K    PIC4 K    A    10
  row 1  PIC3 9    A    PIC3 PIC2
  row 2  PIC2 PIC1 10   A    9
```

And the refusals:

```
setOffsets([5,4,7,6,30])
  SlotModel.gridAt: reel 5 was given stop 30, but its strip holds 30 symbols, so its stops
  are 0..29. §8.2: an offset is only meaningful next to its own reel.

setOffsets([5,4,7])
  SlotModel.gridAt: this machine has 5 reels and was given 3 offsets. §8.2: "reelStops: five
  offsets, one per reel — this array is the entire spin."
```

---

## ACCEPTANCE TESTS — raw output

### C · The mask

Framebuffer sampled at each of reel 3's seven pool-row centres:

```
                MASK ON        MASK OFF       MASK BACK ON
slot 0  y=-137  off-stage      off-stage      off-stage
slot 1  y=  49  144,110,54     185,126,60     144,110,54     ← buffer appears
slot 2  y= 235  88,120,61      89,120,61      88,120,61
slot 3  y= 421  129,138,77     129,138,77     129,138,77
slot 4  y= 607  84,98,102      85,99,103      84,98,102
slot 5  y= 793  35,27,49       101,70,18      35,27,49       ← buffer appears
slot 6  y= 979  off-stage      off-stage      off-stage

rows that changed when the mask came off: 1, 2, 4, 5
mask on == mask back on: true
```

Slots 1 and 5 change completely — those are the buffer rows. Slots 2 and 4 change by one unit in a
channel: they are the rows whose 180px art meets the mask's edge at the grid area's 2px of slack,
so only their outermost row of pixels is affected. Slots 0 and 6 are off-stage at any setting.

The mask-off screenshot shows the buffer rows spilling over the top bar and across the win box.

`measure()` reports the containers the masks produce:

```
reels        914 × 554 at (133, 144)     ← the union of five masked columns
reel3        178 × 554 at (501, 144)     ← ONE CELL WIDE, the grid area's full height
reel3.mask     0 × 0   at (0, 0)         ← a mask is never rendered, so it has no bounds
r3s2         180 × 180 at (500, 145)
```

### D · Pooling — twenty offset changes

```
 1 offsets=[0,0,0,0,0]       objects=69 sprites=35 distinctUids=10
 2 offsets=[1,7,13,17,23]    objects=69 sprites=35 distinctUids=10
 …
20 offsets=[19,13,7,23,17]   objects=69 sprites=35 distinctUids=10

distinct object counts seen over twenty changes : [69]        ← one value
union of texture uids                           : [221 … 230]
how many textures                               : 10
a contiguous block minted once                  : true
sprites                                         : 35
sprites per texture                             : 3.5
```

**Nothing is allocated.** The display-object count never moves, and the ten texture identities are
a contiguous block minted at construction and never re-minted — an allocation would show as a uid
outside it.

> **My first pass at this reported "texture uids identical: false" and it was my comparison that
> was wrong, not the code.** A window with no `WILD` in it uses nine of the ten textures, so the
> set showing at one instant is 9 or 10 depending on the offsets. The invariant is the **union**
> across every state, which is exactly ten.

### E · Size and position — the fifteen cells, unmoved

```
cell r1c1  cell 178x180 @(133,145)  symbol PIC2  180x180 @(132,145)  proud L-1 T0 R1 B0
cell r1c2  cell 178x180 @(317,145)  symbol 9     180x180 @(316,145)  proud L-1 T0 R1 B0
cell r1c3  cell 178x180 @(501,145)  symbol 10    180x180 @(500,145)  proud L-1 T0 R1 B0
cell r1c4  cell 178x180 @(685,145)  symbol K     180x180 @(684,145)  proud L-1 T0 R1 B0
cell r1c5  cell 178x180 @(869,145)  symbol K     180x180 @(868,145)  proud L-1 T0 R1 B0
cell r2c1  cell 178x180 @(133,331)  symbol A     180x180 @(132,331)  proud L-1 T0 R1 B0
…
cell r3c5  cell 178x180 @(869,517)  symbol PIC3  180x180 @(868,517)  proud L-1 T0 R1 B0

every outline still 178x180 : true
every symbol exactly 180x180: true
every centre on layout's own column/row centre: true
```

**Every symbol is 180 × 180, centred, 1px proud on each side and 0 top and bottom** — which is
`docs/ART-BRIEF.md`'s "drawn on a 180x180 square; renderer centres it into the 178x180 cell", on
screen. There is no `sprite.width =` anywhere in `ReelView.ts`; the size comes from the texture,
which carries the density lane (`ui/pixiAssets.ts`'s `frameTexture`).

`?debug=layout` still reports **21 game regions** and **7 lobby regions**, and moves nothing.

> **A second measurement artefact of my own, recorded because it briefly looked like a defect.**
> Reading the outlines with `getBoundingClientRect()` and converting back through the fit produced
> a constant `T+42.5` on all fifteen cells. A *constant* offset on every cell is a bias in the
> conversion, not fifteen misplaced symbols — the outlines are positioned in stage coordinates by
> `installStageOutlines`, so reading `style.left`/`style.top` gives them directly, and then every
> offset is exactly `L-1 T0 R1 B0`.

### F · The maths is not in the build

§1 above, in full. Plus: the `ReelView` implementation is in the **renderer chunk**, not the entry —
probed by strings only the implementation has:

```
probe                            index-*.js   GameScene-*.js
"the row pitch does not close"        0             1
"no symbol has that frame"            0             1
```

The entry's only reel-related text is the debug handle's own call,
`o.setGrid(a.gridAt(e,B))` — a method name on a typed object. The one `Graphics` occurrence in the
entry is the string `"assets/GraphicsContext-Yj8THsAs.js"` in Vite's dynamic-import manifest, not
code.

`client/dist/games/dragon-run/` still contains `assets/` and nothing else.

### G · Ten laps, with reels

Dev server:

```
baseline LOBBY canvas=0 glLive=0/0  texLive=0 win=0{} kids=2 dom=28 tick=- obj=0  sess=1 | slot 0/0/0 f=0 | sprites=0  tex=0 sheet=-/-      src=-   hash=-       [-]
lap  1 GAME    canvas=1 glLive=2/3  texLive=1 win=1{"pointerup":1} kids=2 dom=19 tick=2 obj=69 sess=1 | slot 1/1/0 f=1 | sprites=35 tex=9 sheet=10/false src=6/6 hash=9bdb2f1 [PIC2,9,10,K,K]
lap  1 LOBBY   canvas=0 glLive=1/3  texLive=0 win=0{} kids=2 dom=28 tick=- obj=0  sess=1 | slot 0/1/1 f=1 | sprites=0  tex=0 sheet=-/-      src=-   hash=-       [-]
…
lap 10 GAME    canvas=1 glLive=2/12 texLive=1 win=1{"pointerup":1} kids=2 dom=19 tick=2 obj=69 sess=1 | slot 1/10/9 f=10 | sprites=35 tex=9 sheet=10/false src=6/6 hash=9bdb2f1 [PIC2,9,10,K,K]
lap 10 LOBBY   canvas=0 glLive=1/12 texLive=0 win=0{} kids=2 dom=28 tick=- obj=0  sess=1 | slot 0/10/10 f=10 | sprites=0 tex=0 sheet=-/-    src=-   hash=-       [-]

lap 10 bounds hash == lap 1  : true
all ten grids identical      : true
sprite count constant        : true
textures per entry constant  : true
symbols sheet uid constant   : true (10)
symbols sheet never destroyed: true
final: {"made":10,"gone":10,"live":0,"fetch":10,"sessionOpens":1}
```

Built site (`vite preview` :4173), same run:

```
lap  1 GAME  canvas=1 glLive=1/1  texLive=1 … obj=69 sprites=35 tex=9 sheet=10/false src=6/6 hash=9bdb2f1 [PIC2,9,10,K,K]
…
lap 10 GAME  canvas=1 glLive=1/10 texLive=1 … obj=69 sprites=35 tex=9 sheet=10/false src=6/6 hash=9bdb2f1 [PIC2,9,10,K,K]

lap 10 hash == lap 1: true     all grids identical: true     sheet uid constant: true
final: {"made":11,"gone":11,"live":0,"fetch":11,"sess":1}
```

**Everything step 12 counted is still constant**, and the new columns are too:

- **`obj=69`** every lap — 35 sprites + 5 masks + 5 columns + 1 reels container + the shell's 7 +
  the bar's 16. **`measure()` sees all forty-six new objects** (labels: `reels`, `reel1`,
  `reel1.mask`, `r1s0` …), so the sprite-bounds hash did not go blind. Confirmed by printing them.
- **`texLive=1`** — one GPU texture for all thirty-five sprites. The pool costs one upload.
- **`sheet=10/false`** — the symbols sheet's `TextureSource` uid is 10 on every lap and `destroyed`
  is false after every teardown. **The over-destroy check, applied to an atlas.**
- **`hash=9bdb2f1`** identical on all ten laps, both servers.
- **`src=6/6`** — all six borrowed sources alive.

### G(b) · Ten laps with the symbols atlas missing

`symbols.json` and `symbols@2x.json` moved aside.

```
lap  1 GAME  canvas=0 glLive=1/13 texLive=0 win=0{} kids=2 dom=21 tick=- obj=0 sess=1 | slot 0/11/11 f=12 | sprites=0 tex=0 … ERR
lap  1 LOBBY canvas=0 glLive=1/13 texLive=0 win=0{} kids=2 dom=28 tick=- obj=0 sess=1 | slot 0/11/11 f=12 | sprites=0 tex=0 …
…
lap 10 GAME  canvas=0 glLive=1/13 texLive=0 win=0{} kids=2 dom=21 tick=- obj=0 sess=1 | slot 0/11/11 f=21 | sprites=0 tex=0 … ERR
lap 10 LOBBY canvas=0 glLive=1/13 texLive=0 win=0{} kids=2 dom=28 tick=- obj=0 sess=1 | slot 0/11/11 f=21 | sprites=0 tex=0 …

final: {"made":11,"gone":11,"live":0,"fetch":22}
```

**`glMade` is 13 on lap 1 and still 13 on lap 10** — no renderer is created at all, because the
pack load rejects before `createGameScene`. No model is built either (the config still fetches,
which is why `f` rises), no sprite, no mask, no texture. **The failed path tears down through the
same one line as the good one.**

On screen:

> **Could not load "dragon-run"**
> assets: /games/dragon-run/assets/v1/symbols@2x.json returned HTTP 404.

Restored; `git diff games/` empty.

### H · Still true

```
pnpm -r build       clean, 0 errors
pnpm lint           clean
pnpm test           57 tests, 57 pass, 0 fail
pnpm math:validate  31 rules checked, all pass.
verify.py           PASS — non-text assets pixel-identical; text assets within their envelopes.

lobby reserved regions : 7
game regions           : 21
session opens          : 1 (after twenty navigations, both servers)
chunk split            : `/` fetches index-*.js + money-*.js and NO renderer chunk,
                         and NO symbols atlas — the sheet arrives on the game route
git diff games/        : (empty)
```

---

## SURVIVING DEBT — carried forward

Items 1–15 are steps 08–12's. **One of them moved and none was added.**

1. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
   Related and worth noting: the placeholder SYMBOL art also carries a baked id label under each
   picture, which is what made the first screenshot of this step hard to read by eye and pushed the
   verification to pixels. Not a new item — same cause, same fix.
2. **`?debug=layout` does not survive a navigation.** Re-confirmed; the outlines were read by hard-loading the URL.
3. **The ten-lap tables' canvas pixel hash measures a cleared framebuffer.** **Partly answered, not
   closed.** This step reads the live framebuffer with `gl.readPixels` inside a `requestAnimationFrame`
   and gets real colour with alpha 255, and the technique is written up in §5 — so a working
   instrument now exists. It is used for the grid, not for a whole-canvas hash, and the sprite-bounds
   hash remains what the ten-lap table carries. The remedy is available; taking it is still the owner's.
4. **Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache.**
5. **The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does.** **THE ARGUMENT
   THAT DEFERRED THIS HAS CHANGED** — see §3. Masks-as-clipping are now established with written
   reasoning. Still the owner's call; nothing on the top bar was touched.
6. **Pixi 8.20.1's `BitmapText` bounds are displaced upward.** A note for step 21.
7. **The grid will have TWO sources of truth** — `config.json` and §12.5's manifest. `gameId` is
   stated in four places (see step 12).
8. **`tools/math-validate` is not typechecked by `pnpm -r build`**, and is not importable as a function.
9. **Two documentation defects in the payline provenance.**
10. **"Twenty of the real paylines jump two rows" is twenty-two.**
11. **`ARCHITECTURE.md` §12.2's worked `lineWin` example is internally inconsistent.**
12. **`tools/assetgen/mock.py`'s `win_cells` highlights three different symbols.** Now checkable on
    screen rather than only in code: `docs/reference/mock-game.png` frames the middle row of reels
    1–3, and this step renders that grid as `A PIC1 PIC3` — three different symbols, no wild, a run
    of one. The mockup and the renderer agree about the SYMBOLS and disagree about the HIGHLIGHT,
    exactly as step 10 found.
13. **`ERRATA` §6.2's 28× / 45× / 2,250× are rev 2's flat-formula figures** (really 36× / 215× / 10,750×).
14. **The startup gate does not survive deployment** — step 24 needs a deploy-time equivalent.
15. **The platform proxy has no upstream timeout** — belongs with step 23's 8-second spin timeout.

**The cross-atlas resolution bug is NOT on this list, because it was fixed** (§2). It is recorded
in `docs/decisions.md` instead, where the reasoning lives.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

Three terminals:

```bash
pnpm -r build && pnpm platform
```

```bash
pnpm slot
```

```bash
pnpm dev
```

Then open `http://localhost:5173/dragon-run`. **Stop the services with
`lsof -ti:4000,4100 | xargs kill` when you are done.**

### 1 · TYPE FIVE NUMBERS — start here

```js
window.reels.setOffsets([5, 4, 7, 6, 2])
```

It returns the grid it just drew, read back off the display objects. Check it against Appendix B by
hand: reel 1's strip position 5 is `PIC2`, 6 is `A`, 7 is `PIC3` — that is column one, top to
bottom. Then hold the screen up against `docs/reference/mock-game.png`, which was composed from
these same five numbers months before any of this code existed.

Then try:

```js
window.reels.setOffsets([0, 0, 0, 0, 0])
window.reels.setOffsets([29, 28, 29, 28, 29])   // wraps on every reel; a WILD lands on reel 4
window.reels.setOffsets([5, 4, 7, 6, 30])       // must REFUSE and name reel 5
window.reels.setOffsets([5, 4, 7])              // must REFUSE and say five
```

**If a wrap ever shows the wrong symbol, `% n` is being done against the wrong `n`** — which is the
one thing §8.2 warns about twice.

### 2 · Turn the mask off

```js
window.reels.setMasked(false)
```

Four extra rows appear per reel — over the top bar and across the win box. That is what a
seven-deep pool looks like unclipped, and it is why the mask is load-bearing before anything moves.
`window.reels.setMasked(true)` puts it back.

### 3 · Break the pooling claim

```js
window.game.measure().length            // 69, and it must not move
window.reels.cells().length             // 35
new Set(window.reels.cells().map(c => c.textureUid)).size    // 9 or 10, never more
```

Set offsets fifty times and re-read all three. **If the object count climbs, something is
allocating per change** — which is the thing §11.4's "nothing is created or destroyed while
spinning" forbids, and the thing step 16 would be built on top of.

### 4 · Break the atlas

Rename `games/dragon-run/assets/v1/symbols@2x.json` and reload. The screen must fail loudly and
name that exact file, create **no** renderer, and leave the lobby clean when you go back. Put it
back.

Then check the one that is deliberately absent:

```js
const pack = await (await import('/src/core/assets.ts')).loadGamePack('dragon-run');
pack.frameFor('symbol.pic1')        // resolves
pack.frameFor('symbol.blur.pic1')   // must THROW and name 'symbols-blur'
```

**If the second one resolves, it is the bug this step found** — it returned the SHARP picture, with
no error, because both sheets use the same frame names.

### 5 · Check §12.3's line by reading the imports

Open `client/src/game/ReelView.ts` and read the import block. Pixi, the layout, the manifest, the
sprite helper. **No reelset, no paytable, no payline, no `%`.** Then try to make it draw the wrong
thing by editing a strip — you cannot, because it has never seen one.

### 6 · MUST STAY WORKING

```bash
pnpm -r build && pnpm lint && pnpm test && pnpm math:validate
```

---

## NOT BUILT — deliberately

**NO MOTION OF ANY KIND** — nothing accelerates, eases, staggers, blurs or settles (steps 16 and
18), and there is no ticker callback in `ReelView.ts` at all. **NO `symbols-blur` loading** — the
sheet is fetched by nothing, measured. NO `POST /spin`, NO RNG, NO `Rng` interface, NO `SeededRng`,
NO round records, NO idempotency, NO `forcedOffsets` — **step 14, the next step, and the thing this
step was most likely to drift into; the offsets are a `const` and a debug handle.** NO `SpinSource`
and no spin button, temporary or otherwise (step 15). NO state machine (step 17). NO win overlay,
NO payline drawing, NO `lineWin` rendering (step 19). **NO evaluation in the client, ever** — §12.3,
and `evaluateSpin` is measured absent from the bundle. NO bet stepper, NO wallet movement (step
22). NO rollup, NO counters, NO `fitText` (step 21). **NO action on debt item 5** — the changed
argument is raised in §3 and the top bar is untouched. NO `games/dragon-run/manifest.json`. **NO
edits to the math JSON or the asset manifests** — `git diff games/` is empty.
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and `CLAUDE.md` are untouched; the
debt list is fifteen items and is the owner's.
