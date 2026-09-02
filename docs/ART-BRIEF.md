# Art brief — Royal Fortune Slots / Dragon Run

For whoever draws the real art, whether that is you, someone you commission, or an image tool.

Everything currently in the pack is a generated placeholder. This document is the specification
those placeholders are standing in for: **every file, its exact size, and what it depicts.**
Match the sizes and the game needs no code changes at all.

---

## The five rules

1. **Author at @2x, always.** Every asset has an `@2x` file at exactly twice the logical size.
   The @1x version is produced by downscaling — never drawn separately, or the two drift.

2. **Nothing stretches. Ever.** There is no 9-slice in this project. Every button, pill and box is
   one fixed-size image, and **text shrinks to fit inside it** rather than the box growing. So the
   balance pill is drawn once at 250 × 52 and holds `1,000,000,000,000` at full size; a longer
   number reduces the type, it does not widen the pill. Draw to the size given and no other.

3. **Transparent where it must be.** `game.frame` and `overlay.winFrame` are frames — their
   centres must be fully transparent, because reels and symbols show through them. So must every
   symbol's surround: symbols sit on a 180 × 180 transparent square, not on a filled tile.

4. **Symbols are square, centred, with breathing room.** Draw inside 180 × 180 (360 × 360 at @2x)
   and keep about 6px of empty margin on every side at @1x. The renderer centres the square into
   a 178 × 180 cell with a 6px gap between cells; art that fills its square edge to edge will
   touch its neighbours.

5. **Record the licence.** Every asset carries `licence` and `source` in the manifest. If you
   cannot establish a licence, do not add the file. An empty licence field is a launch blocker,
   and in phase 2 QA is expected to fail the build on one.

## Style the placeholders are aiming at

Deep purple and violet grounds, polished gold metal for every frame and rim, magenta and cyan as
accents, a soft specular highlight across the top of anything raised, and a darker shade along the
bottom. Symbols are jewel-like plates with gold bevelled edges. Nothing is flat.

You are not obliged to keep any of it. Only the sizes are load-bearing.

## One thing to remove

Every placeholder symbol has its **name printed on it** — `PIC1`, `WILD`, `10`. That is a
debugging aid, so the reels can be read by eye and checked against `reelStrips.json` by hand.
Real art should not carry the names.

---

## The complete list

### Symbols — `games/dragon-run/assets/v1/symbols@2x.png`

| id | @1x | @2x | what it is |
|---|---|---|---|
| `symbol.pic1` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.pic2` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.pic3` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.pic4` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.wild` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.a` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.k` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.q` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.10` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |
| `symbol.9` | 180 × 180 | 360 × 360 | drawn on a 180x180 square; renderer centres it into the 178x180 cell |

### Motion-blur variants — `symbols-blur@2x.png`

| id | @1x | @2x | what it is |
|---|---|---|---|
| all ten `symbol.blur.*` | 180 × 180 | 360 × 360 | the same symbol, blurred vertically, shown while the reel is spinning |

### Backgrounds and large art — loose files

| id | @1x | @2x | what it is |
|---|---|---|---|
| `game.bg` → `game-bg.jpg` | 1180 × 800 | ×2 | full logical canvas |
| `game.frame` → `frame.png` | 936 × 574 | ×2 | sits at (94,134); centre is transparent |
| `jackpot.strip` → `jackpot-strip.png` | 936 × 44 | ×2 | reserved region at (94,80); not drawn in v1 |
| `lobby.hero.dragon-run` → `hero.png` | 380 × 560 | ×2 | lobby key art for this game |

### Shell UI — `client/public/assets/v1/shell@2x.png`

| id | @1x | @2x | what it is |
|---|---|---|---|
| `topbar.bg` → `topbar-bg.png` | 1180 × 66 | 2360 × 132 | top bar background at (0,0) |
| `bar.bg` → `bottombar-bg.png` | 1180 × 78 | 2360 × 156 | bottom bar background at (0,722) |
| `lobby.bg` → `lobby-bg.jpg` | 1180 × 800 | 2360 × 1600 |  |
| `topbar.home` | 44 × 44 | 88 × 88 | live; disabled while in the lobby |
| `topbar.menu` | 44 × 44 | 88 × 88 | inert in v1; logs a click |
| `topbar.profile.ring` | 68 × 68 | 136 × 136 | decorative ring around the avatar |
| `topbar.avatar.default` | 56 × 56 | 112 × 112 | default avatar |
| `topbar.coin` | 34 × 34 | 68 × 68 | sits inside the balance pill, left |
| `topbar.balancePill` | 250 × 52 | 500 × 104 | FIXED SIZE - text shrinks to fit, box never grows |
| `topbar.store` | 200 × 52 | 400 × 104 | inert in v1; STORE label is drawn as text |
| `topbar.store.icon` | 24 × 24 | 48 × 48 |  |
| `topbar.levelBadge` | 44 × 44 | 88 × 88 | shows the level number as text |
| `topbar.levelTrack` | 200 × 14 | 400 × 28 |  |
| `topbar.levelFill` | 200 × 14 | 400 × 28 | clipped horizontally by the code; never stretched |
| `bar.info` | 44 × 46 | 88 × 92 | inert in v1; logs a click |
| `bar.betMinus` | 44 × 46 | 88 × 92 |  |
| `bar.betPlus` | 44 × 46 | 88 × 92 |  |
| `bar.betValue` | 140 × 46 | 280 × 92 | FIXED SIZE - text shrinks to fit |
| `bar.winBox` | 320 × 50 | 640 × 100 | FIXED SIZE - one line of text only |
| `bar.turbo.off` | 64 × 50 | 128 × 100 |  |
| `bar.turbo.on` | 64 × 50 | 128 × 100 |  |
| `bar.spin.idle` | 180 × 56 | 360 × 112 | label baked in |
| `bar.spin.stop` | 180 × 56 | 360 × 112 | label baked in |
| `bar.spin.auto` | 180 × 56 | 360 × 112 | label baked in |
| `bar.spin.holdFill` | 180 × 56 | 360 × 112 | white overlay revealed left-to-right during a 600ms hold |
| `overlay.winFrame` | 178 × 180 | 356 × 360 | drawn over a winning cell; centre is transparent |
| `lobby.playButton` | 140 × 48 | 280 × 96 |  |
| `lobby.badge.popular` | 176 × 36 | 352 × 72 |  |
| `lobby.tile.placeholder` | 290 × 195 | 580 × 390 | thumbnail for a game with no art yet |
---

## Notes on particular assets

**`game.frame`** — the gold band is 10px at @1x. That is not a style choice: the design brief
puts the reel frame at 936 × 574 at (94,134) with 10px of padding before the grid area at
(104,144). A thicker band overlaps the outer column of symbols.

**`overlay.winFrame`** — drawn over a winning cell during the win presentation. 178 × 180, fully
transparent inside, glowing edge. It must not dim or tint the symbol underneath.

**`bar.spin.*`** — three states, `idle` / `stop` / `auto`, with their labels baked in. If you would
rather the label were live text, say so and it moves to code — but then all three states become
one asset.

**`bar.spin.holdFill`** — a white translucent pill revealed left to right while the spin button is
held for 600ms. It exists because a hold gesture is invisible otherwise and nobody discovers
autoplay.

**`topbar.levelFill`** — clipped horizontally by the code to show progress. Clipping is not
stretching: draw it at full 200px width and it will be cut, never scaled.

**`topbar.store`** — the gold pill only. The word STORE is drawn as text on top, so it can change
without new art. `topbar.store.icon` is the separate bag glyph.

**`lobby.hero.dragon-run`** — 380 × 560 key art for the lobby tile. It fits the lobby's middle
region exactly: 800 − 66 (top bar) − 86 (reserved bottom bar) = 648, less padding and the
MOST POPULAR badge above it.

**`jackpot.strip`** — 936 × 44 at (94,80). Reserved space, not drawn in v1. It exists now so that
adding the jackpot meter later moves nothing on screen.

**Motion blur** — the ten `symbol.blur.*` frames are pre-rendered, not a runtime filter. Running a
blur filter on five containers every frame is expensive; swapping to a blurred texture costs
nothing. If you redraw the symbols, redraw these too — `pack.py` generates them automatically from
the sharp versions.
