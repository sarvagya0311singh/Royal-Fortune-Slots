# Art brief — Royal Fortune Slots / Synth Run

> **2026-11-25 · Step 38 · Synth Run's final art is in.** The ten symbols, `game.bg`,
> `game.frame` and `lobby.hero.synth-run` are the owner's files — generated with ChatGPT image
> generation (OpenAI) from prompts written with Claude — entering through
> `tools/assetgen/replace/`. The frame grew to **988 × 626 at (96, 96)** with a **36px border** and
> the column dividers painted in. The jackpot strip has **no place on screen** any more. The shell
> (bars, buttons, pills, lobby) is still the generated placeholder. Why, and the measurements:
> `docs/decisions.md` and `docs/steps/38-synth-run-art.md`.
>
> **2026-11-24 · Step 37 · The game is now Synth Run (`synth-run`).** The ids and paths below
> were renamed (`games/synth-run/assets/`, `lobby.hero.synth-run`). The art they describe was
> NOT: it is still Dragon Run's placeholder art — the hero image still reads "DRAGON RUN" in its
> pixels — until step 38 replaces every asset. The title above names the art this brief
> specifies today. Why: `docs/decisions.md`, step 37.

> **2026-12-24 · Step 105 · Viking Raid has its own final art.** Its list is in "Viking Raid" below. A
> game other than Synth Run keeps its sources in its own folder, `tools/assetgen/replace/<game>/`,
> because two games use the same ids. There a wrong size, a missing picture or an unknown name STOPS
> the packer.

For whoever draws the real art, whether that is you, someone you commission, or an image tool.

The GAME's art is final (step 38); the SHELL's is still a generated placeholder — except step
48's popup and button kit, which is the owner's final art. This document is
the specification for both: **every file, its exact size, and what it depicts.** Match the sizes
and the game needs no code changes at all.

---


> **Step 101 (2026-12-23): the pack is WebP.** You still supply art as PNG (or JPG for a full-screen
> picture) at @2x, named by its manifest id, in `tools/assetgen/replace/`. The packer writes WebP from it:
> symbols, UI and frame near-lossless (no channel moves more than 8 of 255), backgrounds, splashes, key art
> and the spinning blur lossy at high quality. It refuses a file that ends up too far from its source.
> Supply the best original you have, never a WebP: a second lossy pass shows.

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

### Text in the art — the owner's rulings (step 76, 2026-12-12)

Three rulings, written here because Viking Raid's GDD (findings F1 and F2, step 75) asked where
"no text in the art" applies:

- **Card ranks are allowed on a GAME's symbols.** A, K, Q, 10 and 9, carved or drawn, are symbols,
  not words. (Synth Run's "No symbol carries text", below, is Synth Run's style, not this rule.)
- **A game's KEY ART may show the GAME'S TITLE**: the lobby hero (`lobby.hero.<id>`) and
  `game.splash`, as Synth Run's do.
- **The PLATFORM's UI art never carries text** (unchanged: the kit's rule 1, "No text in the art",
  below). Every title, label and value on it is live text.

## Style — Synth Run is neon synthwave (step 38)

A night city of neon towers on a mirrored, gridded floor under a striped retro sun; hot magenta
and electric cyan neon for every edge, with violet and purple grounds. The reel frame is a double
neon outline (magenta outside, cyan inside) with metal corner brackets. The high symbols are 1980s
objects drawn as glossy stickers with soft neon rims; the low symbols are cut gems, each its own
shape and colour, so a reel can be read by shape alone. No symbol carries text.

The SHELL (bars, buttons, pills, the lobby) is still the placeholder style — deep purple and
violet, polished gold rims, a soft specular highlight across anything raised — until its own art
pass. Only the sizes are load-bearing.

## The symbols carry no names

The Dragon Run placeholders printed each symbol's name on it (`PIC1`, `WILD`, `10`) as a
debugging aid. The step-38 art does not, as this section always asked; read the reels against
`reelStrips.json` by the descriptions in the table below.

---

## The complete list

### Symbols — `games/synth-run/assets/v1/symbols@2x.webp`

| id | @1x | @2x | what it is |
|---|---|---|---|
Every symbol is drawn on a 180 × 180 square (360 × 360 at @2x) and the renderer centres it into the
178 × 180 cell. The ids, pays and maths are unchanged by the step-38 art; only the pictures are new.

| id | @1x | @2x | what it is (step 38) |
|---|---|---|---|
| `symbol.pic1` | 180 × 180 | 360 × 360 | a cyber cat — a cat's face in neon visor goggles |
| `symbol.pic2` | 180 × 180 | 360 × 360 | a chrome robot head with a glowing visor and headphones |
| `symbol.pic3` | 180 × 180 | 360 × 360 | a neon sports car |
| `symbol.pic4` | 180 × 180 | 360 × 360 | a cassette tape |
| `symbol.wild` | 180 × 180 | 360 × 360 | a golden lightning bolt on a neon hexagon badge — **no text** |
| `symbol.a` | 180 × 180 | 360 × 360 | a cyan triangle gem |
| `symbol.k` | 180 × 180 | 360 × 360 | a magenta hexagon gem |
| `symbol.q` | 180 × 180 | 360 × 360 | a purple diamond gem |
| `symbol.10` | 180 × 180 | 360 × 360 | an amber orb |
| `symbol.9` | 180 × 180 | 360 × 360 | a lime-green square gem |

### Motion-blur variants — `symbols-blur@2x.webp`

| id | @1x | @2x | what it is |
|---|---|---|---|
| all ten `symbol.blur.*` | 180 × 180 | 360 × 360 | the same symbol, blurred vertically, shown while the reel is spinning |

### Paytable thumbs — `symbols-thumb@2x.webp` (step 65)

| id | @1x | @2x | what it is |
|---|---|---|---|
| all ten `symbol.thumb.*` (the wild included) | 120 × 120 | 240 × 240 | the paytable's picture of a symbol: the symbol's art scaled down by `pack.py`, **derived, never authored** — like the blur, replacing a symbol replaces its thumb. Their own sheet, so the reels' sheets are not repacked. Anchored top-left (the paytable places it by its corner) |

### Backgrounds and large art — loose files

| id | @1x | @2x | what it is |
|---|---|---|---|
| `game.bg` → `game-bg.webp` | 1180 × 800 | ×2 | full logical canvas — the neon city, mirrored grid floor and retro sun |
| `game.splash` → `splash.webp` | 1180 × 800 | ×2 | **step 69 (L5):** the slot's cover, full screen behind the loading bar (the bar at (290, 720), 600 × 16: keep that strip calm). Supply `replace/game.splash.jpg` at 2360 × 1600; without it the generator draws a placeholder (a dark gradient, no text). The owner's file arrived 2026-12-10 |
| `game.frame` → `frame.webp` | **988 × 626** | ×2 | sits at **(96,96)**; a **36px** border; centre transparent; the four column dividers are **painted in** (step 38; was 936 × 574 at (122,134)) |
| `jackpot.strip` → `jackpot-strip.webp` | 936 × 44 | ×2 | placeholder, **UNUSED — no place on screen since step 38** |
| `lobby.hero.synth-run` → `hero.webp` | 380 × 560 | ×2 | lobby key art for this game — SHOWN since step 39 as the FEATURED card in the lobby's hero column, under MOST POPULAR (step 38: "in the pack, but … not shown") |

### Viking Raid — `games/viking-raid/assets/v1/` (step 105)

Sources: `tools/assetgen/replace/viking-raid/<id>.png`, @2x. What each picture shows: its GDD, §8. The
style is cold steel blue, ember orange and weathered wood. The blurs and the paytable thumbs are derived,
as above. `python tools/assetgen/art_check.py viking-raid` measures all the rules below.

| id | @1x | @2x | what it is |
|---|---|---|---|
| `symbol.helmet` · `.axe` · `.longship` · `.raven` · `.wild` · `.scatter` · `.a` · `.k` · `.q` · `.10` · `.9` | 180 × 180 | 360 × 360 | the eleven symbols, at least 12 px of empty margin at @2x. `wild` is Thor's hammer; `scatter` is the red shield with two war horns crossed over it (Q58 a) |
| `game.bg` | 1180 × 800 | ×2 | a fjord at dusk, a dock and a moored ship at the edges; opaque |
| `game.splash` | 1180 × 800 | ×2 | the cover, with the title; opaque; calm water under the loading bar at (290, 720) |
| `game.frame` | 988 × 626 | ×2 | wood and steel, 36 px border, centre transparent, four dividers painted in. At @2x they are 12 px wide, centred at 436, 804, 1172 and 1540: 2 px right of the gaps' centres |
| `game.plate` | 360 × 28 | 720 × 56 | behind the free-games counter, at (410, 67); a calm dark middle, no text in the art |
| `game.reelCover` → `reel-cover.webp` | 916 × 554 | 1832 × 1108 | **step 107, OPTIONAL per game:** the cover behind the reels, at the grid area (132, 132), above `game.bg` and below `game.frame`. Black at **70 %** opacity (alpha 179; step 107 had 50 %), every pixel the same: the owner's words are in Q79 and Q85. **Generated** by `tools/assetgen/reel_cover.py`, licence "original work of this project" |

**To replace the cover:** put a PNG of exactly 1832 × 1108 at `tools/assetgen/replace/viking-raid/game.reelCover.png` and run the
packer. It is used instead of the generated one, and no code changes. Then correct its licence and source: the manifest gives a
supplied file the game's own. It is stored lossless, so its opacity is exactly what was drawn. **Another opacity** needs no
picture: one number in `reel_cover.py`, and the same in `art_check.py`. **Synth Run has no cover**, and a game without one draws
exactly what it drew before. A game that may not be released without one says so in `tools/release-check/required.json`.

### Shell UI — `client/public/assets/v1/shell@2x.webp`

**Since step 54 every id below is the owner's FINAL ART — kit 3, "Dark glass"** (drawn procedurally by
`tools/assetgen/chrome.py`, no image model; source record `docs/art/kit3-README.md`, mocks in
`docs/art/kit3/`), with the buttons' states beside them in the same sheet (kit 3, below). Licence
"original work of this project" — except `topbar.avatar.default`, kit 1's `profile.avatar.default`
downscaled by `chrome.py`, which keeps kit 1's. **No word is in any of it any more**: SPIN / STOP /
AUTO, STORE, MOST POPULAR and PLAY are live text.

| id | @1x | @2x | what it is |
|---|---|---|---|
| `topbar.bg` → `topbar-bg.webp` | 1180 × 66 | 2360 × 132 | top bar background at (0,0) |
| `bar.bg` → `bottombar-bg.webp` | 1180 × 78 | 2360 × 156 | bottom bar background at (0,722) |
| `lobby.bg` → `lobby-bg.webp` | 1180 × 800 | 2360 × 1600 |  |
| `topbar.home` | 44 × 44 | 88 × 88 | live; disabled while in the lobby |
| `topbar.menu` | 44 × 44 | 88 × 88 | opens SETTINGS (step 57; inert until then) |
| `topbar.profile.ring` | 68 × 68 | 136 × 136 | decorative ring around the avatar |
| `topbar.avatar.default` | 56 × 56 | 112 × 112 | default avatar |
| `topbar.coin` | 34 × 34 | 68 × 68 | sits inside the balance pill, left |
| `topbar.balancePill` | 250 × 52 | 500 × 104 | FIXED SIZE - text shrinks to fit, box never grows |
| `topbar.store` | 200 × 52 | 400 × 104 | inert in v1; STORE label is drawn as text |
| `topbar.store.icon` | 24 × 24 | 48 × 48 |  |
| `topbar.levelBadge` | 44 × 44 | 88 × 88 | shows the level number as text |
| `topbar.levelTrack` | 200 × 14 | 400 × 28 |  |
| `topbar.levelFill` | 200 × 14 | 400 × 28 | clipped horizontally by the code; never stretched |
| `bar.info` | 44 × 46 | 88 × 92 | opens the PAYTABLE (step 58); disabled while a round runs |
| `bar.betMinus` | 44 × 46 | 88 × 92 |  |
| `bar.betPlus` | 44 × 46 | 88 × 92 |  |
| `bar.betValue` | 140 × 46 | 280 × 92 | FIXED SIZE - text shrinks to fit |
| `bar.winBox` | 320 × 50 | 640 × 100 | FIXED SIZE - one line of text only |
| `bar.turbo.off` | 64 × 50 | 128 × 100 |  |
| `bar.turbo.on` | 64 × 50 | 128 × 100 |  |
| `bar.spin.idle` | 180 × 56 | 360 × 112 | no label: SPIN / STOP / AUTO are live text (step 54; was "label baked in") |
| `bar.spin.stop` | 180 × 56 | 360 × 112 | no label (step 54) |
| `bar.spin.auto` | 180 × 56 | 360 × 112 | no label (step 54) |
| `bar.spin.holdFill` | 180 × 56 | 360 × 112 | white overlay revealed left-to-right during a 600ms hold |
| `overlay.winFrame` | 178 × 180 | 356 × 360 | drawn over a winning cell; centre is transparent |
| `lobby.playButton` | 140 × 48 | 280 × 96 | no label: PLAY is live text (step 54) |
| `lobby.badge.popular` | 176 × 36 | 352 × 72 | no label: MOST POPULAR is live text (step 54) |
| `lobby.tile.placeholder` | 348 × 270 | 696 × 540 | thumbnail for a game with no art yet; 348 × 270 is what makes the lobby band close with a single 20px gap (step 03) |

### Shell (platform) — the popup and button kit (step 47)

**Platform UI, not slot UI.** The profile panel, its DELETE ACCOUNT popup, and every later popup
(connection lost, out of coins, level up) belong to Royal Fortune Slots, not to a game. So these
assets are in the **SHELL** pack (`client/public/assets/`), by generic ids, and never in
`games/*/assets`. **Since step 48 every one is the owner's FINAL ART** (ChatGPT image generation with his approved
mocks as style references, processed by his art chat; source record `docs/art/profile-kit-README.md`),
entering through `tools/assetgen/replace/<id>.png` with no code change. Text on it is live: titles
and button labels in **RFS Display** (Orbitron Bold, renamed), field labels and values in Poppins;
labels cyan `#00E5FF`, values and titles white, a title glow magenta `#FF2EC4` (red-magenta
`#FF2E6A` on a danger popup) — all CSS, none of it in the art.

| id | @1x | @2x | states | where | what it is |
|---|---|---|---|---|---|
| `profile.header` | 800 × 72 | 1600 × 144 | — | loose `profile-header.webp` | the profile panel's title band; PROFILE is live text, left-aligned |
| `profile.card.left` | 400 × 404 | 800 × 808 | — | loose `profile-card-left.webp` | the card holding the avatar and the three fields |
| `profile.card.right` | 304 × 404 | 608 × 808 | — | loose `profile-card-right.webp` | the card holding the five reserved regions |
| `profile.avatar.ring` | 168 × 168 | 336 × 336 | — | `kit` atlas | the large ring; its **centre must be transparent** (the avatar shows through) |
| `profile.avatar.default` | 136 × 136 | 272 × 272 | — | `kit` atlas | the default avatar, inside the ring |
| `ui.field` | 360 × 56 | 720 × 112 | normal, `.focus`, `.error` | `kit` atlas | one field: a label and a value, both live text |
| `ui.button.close` | 48 × 48 | 96 × 96 | normal, `.hover`, `.pressed`, `.disabled` | `kit` atlas | the close X (the X is part of the art — a glyph, not a word) |
| `ui.button.wide.danger` | 320 × 64 | 640 × 128 | the same four | `kit` atlas | DELETE ACCOUNT |
| `ui.button.wide.primary` | 320 × 64 | 640 × 128 | the same four | `kit` atlas | START A NEW GAME |
| `ui.button.small.danger` | 200 × 64 | 400 × 128 | the same four | `kit` atlas | YES |
| `ui.button.small.secondary` | 200 × 64 | 400 × 128 | the same four | `kit` atlas | NO |
| `ui.button.small.primary` | 200 × 64 | 400 × 128 | the same four | `kit` atlas | for later popups; **unused today** |
| `ui.icon.trash` | 28 × 28 | 56 × 56 | — | `kit` atlas | left of DELETE ACCOUNT's label |
| `modal.plate` | 560 × 400 | 1120 × 800 | — | loose `modal-plate.webp` | every popup's plate; the **title band is its top 72 px** (144 at @2x) |
| `ui.icon.warning` | 96 × 88 | 192 × 176 | — | `kit` atlas | the DELETE ACCOUNT confirmation |
| `ui.icon.success` | 96 × 88 | 192 × 176 | — | `kit` atlas | the "deleted" screen |

### Shell (platform) — kit 2: the other popups, the credit glow, the avatars (step 51)

The owner's FINAL art (`docs/art/kit2-README.md`), in a third shell atlas `kit2` (so `kit` keeps
every frame where step 48 put it), and one loose file. Same rules as kit 1, below.

| id | @1x | @2x | states | where | what it is |
|---|---|---|---|---|---|
| `ui.icon.disconnected` | 96 × 88 | 192 × 176 | — | `kit2` | CONNECTION LOST (step 52) |
| `ui.icon.coins.empty` | 96 × 88 | 192 × 176 | — | `kit2` | OUT OF COINS (step 52) |
| `ui.icon.levelup` | 96 × 88 | 192 × 176 | — | `kit2` | LEVEL UP (step 52) |
| `ui.levelup.burst` | 880 × 630 | 1760 × 1260 | — | loose `levelup-burst.webp` | behind the level-up plate, above the dark cover; alpha 0 at the edges and in the central ellipse; the rays reach past the plate |
| `topbar.balance.glow` | 290 × 92 | 580 × 184 | — | `kit2` | centred on the 250 × 52 balance pill; its 250 × 52 capsule centre is transparent |
| `ui.avatar.choice` | 80 × 80 | 160 × 160 | normal, `.hover`, `.selected` | `kit2` | the chooser's ring; a 68 px-radius hole at @2x, transparent |
| `profile.avatar.01` … `08` | 136 × 136 | 272 × 272 | — | `kit2` | the chosen avatar in the profile ring; transparent outside the circle |
| `profile.avatar.01.thumb` … `08.thumb` | 64 × 64 | 128 × 128 | — | `kit2` | the chooser's pictures |
| `topbar.avatar.01` … `08` | 56 × 56 | 112 × 112 | — | `kit2` | the chosen avatar in the top bar's ring |

Source: ChatGPT image generation (OpenAI), model '6 luna medium', 2 December 2026, with kit 1 as
style references, processed by the art chat's own Python (licence as kit 1's). The burst: drawn
procedurally by the art chat's own Python, licence "original work of this project".

### Shell (platform) — kit 3: the chrome's final art, its states, settings and paytable (step 54)

The owner's FINAL art for the whole chrome (`docs/art/kit3-README.md`; mocks and a contact sheet in
`docs/art/kit3/`), drawn procedurally by `tools/assetgen/chrome.py` (Pillow 12.2.0, NumPy 2.4.4) —
which reproduces every file pixel for pixel from kit 1's `profile.avatar.default`. Licence "original
work of this project". The 29 shell ids above take it through `replace/`; their STATES go in `shell`
beside them (it is repacked anyway); the NEW pieces go in a FOURTH atlas `kit3`, so `kit` and `kit2`
are not repacked; `ui.panel` is loose, like the other plates. Same rules as kit 1, below.

| id | @1x | @2x | states | where | what it is |
|---|---|---|---|---|---|
| `topbar.home` | 44 × 44 | 88 × 88 | `.hover`, `.pressed`, `.disabled` | `shell` | disabled in the lobby |
| `topbar.menu` | 44 × 44 | 88 × 88 | `.hover`, `.pressed` | `shell` | SETTINGS (step 57) |
| `topbar.store` | 200 × 52 | 400 × 104 | `.hover`, `.pressed` | `shell` | STORE is live text |
| `bar.info`, `bar.betMinus`, `bar.betPlus` | 44 × 46 | 88 × 92 | `.hover`, `.pressed`, `.disabled` | `shell` | the bottom bar's small buttons |
| `bar.spin.idle` | 180 × 56 | 360 × 112 | `.hover`, `.pressed`, `.disabled` | `shell` | SPIN is live text |
| `bar.turbo.off`, `bar.turbo.on` | 64 × 50 | 128 × 100 | `.hover` | `shell` | |
| `lobby.playButton` | 140 × 48 | 280 × 96 | `.hover`, `.pressed` | `shell` | PLAY is live text; unplaced |
| `ui.panel` | 800 × 600 | 1600 × 1200 | — | loose `ui-panel.webp` | the large popup plate (PAYTABLE); 10 px glow margin, title band its top 72 px |
| `ui.panel.inset` | 720 × 372 | 1440 × 744 | — | `kit3` | the paytable's content well |
| `ui.tab` | 160 × 44 | 320 × 88 | normal, `.hover`, `.selected` | `kit3` | PAYS · LINES · RULES; the label is live text |
| `ui.button.arrow.left` / `.right` | 48 × 48 | 96 × 96 | normal, `.hover`, `.pressed`, `.disabled` | `kit3` | the paytable's pager |
| `ui.row` | 480 × 56 | 960 × 112 | — | `kit3` | one settings row's plate |
| `ui.toggle.off` / `ui.toggle.on` | 96 × 44 | 192 × 88 | — | `kit3` | the SOUND switch |
| `ui.payline.cell` / `ui.payline.cell.on` | 18 × 12 | 36 × 24 | — (two ids, one shape) | `kit3` | the paytable's LINES diagram: one cell per reel and row; `.on` where the line runs. Added to `chrome.py` by step 65 (2026-12-04) |
| `ui.loading.track` / `ui.loading.fill` | 600 × 16 | 1200 × 32 | — (two ids, one shape) | `kit3` | the covers' progress bar: the track, and the fill the code CLIPS from the left (never stretched), as it clips `topbar.levelFill`. Added to `chrome.py` by step 67 (2026-12-10) |

The kit's optional dark-glass `modal.plate` was NOT taken: the owner kept kit 1's.

**A state is its own file**, named by the id plus its suffix: `ui.button.wide.danger.hover.png`,
`ui.field.error.png`. The id without a suffix is the normal state. A missing state file keeps that
state's placeholder.

**The rules for this kit** (on top of the five above):

1. **No text in the art.** Every title, label and value is live text that shrinks to fit. A glyph
   (the X, the trash can, the warning mark, the tick) is art; a word is not.
2. **@2x only.** Drop the @2x file in `replace/`; the packer makes the @1x.
3. **States share geometry.** Every state of one button is the same size and the same outline,
   so nothing shifts when the pointer moves onto it. Only colour, rim and lighting change.
4. **No slot imagery.** No reels, symbols, fruit, coins-as-symbols or game logos: this is the
   platform's, and it opens over every game.
5. **Every popup sits on the shared dark cover; art never bakes a background behind a popup**
   (step 50). The game draws a near-black cover (`rgba(0, 0, 0, 0.80)`, `client/src/ui/cover.ts`)
   behind every popup itself; a plate's transparent margin must stay transparent, so the cover —
   not the art — is what darkens the screen.

**Why the large plates are loose files and the rest a second atlas** (`kit`, beside `shell`):
`docs/decisions.md`, step 47.
---

### Type — the three source faces are DECLARED INPUTS

Not assets, and not something to match by eye — **inputs to the generator, pinned the way
`requirements.txt` pins Pillow.** Every glyph in the pack is rasterised from one of these three
files: the bitmap fonts Pixi draws counters with, the `.woff2` subsets the DOM uses, the labels
baked into `bar.spin.*`, and the debugging names printed on the placeholder symbols.

They are committed in `tools/assetgen/fonts-src/`. Until step 03 the generator resolved them from
`/usr/share/fonts/truetype/...` — absolute Linux paths at whatever version the host happened to
carry — so every version pin could be green and the output still differ, with nothing anywhere
reporting it.

| File | Source | Version | SHA-256 |
|---|---|---|---|
| `Poppins-Bold.ttf` | [google/fonts](https://github.com/google/fonts), `ofl/poppins/Poppins-Bold.ttf` at commit [`8b0a1d0`](https://github.com/google/fonts/commit/8b0a1d0f5983c89bc2b93f1b5fb55f9e252744b5) | name-table **4.004** | `98367651…5da5ea6c` |
| `Poppins-Medium.ttf` | same commit, `ofl/poppins/Poppins-Medium.ttf` | name-table **4.004** | `90373e7d…1ba1fd05` |
| `DejaVuSerif-Bold.ttf` | [dejavu-fonts](https://github.com/dejavu-fonts/dejavu-fonts), release `version_2_37`, `ttf/DejaVuSerif-Bold.ttf` | **2.37** | `c47b5527…39cbf07f` |

**Full hashes, the archive they came from, and how to re-verify them live in
`tools/assetgen/fonts-src/README.md`** — that file is the pin, and this table points at it rather
than duplicating it, because two copies of a hash is one copy that goes stale.

**If you replace a face, that is a LAYOUT change, not an art change.** Different faces have
different advance widths, so every baked label, every counter and every atlas repacks — and the
standing rule is that re-running `fonts.py` requires review for exactly that reason. Say so before
you do it rather than after.

---

## Notes on particular assets

**`game.frame`** — SINCE STEP 38: **988 × 626 at (96,96), a 36px border**, and the grid area
inside it at (132,132) is unchanged at 916 × 554. It is centred on the stage (96 + 988 + 96 =
1180) and fills the height between the bars exactly (96 + 626 = 722). **The four dividers are
painted into the art**, not drawn by code; step 38 measured their centres within 2.5px (@2x) of
the column gaps, and no divider pixel touches a symbol's opaque pixels. Redrawing the frame means
keeping the border at 36px (72 at @2x) and the dividers on the gaps — `client/src/core/layout.ts`
checks the size at boot and refuses a mismatch.

Before step 38: the gold band is 10px at @1x. That is not a style choice: the frame is
936 × 574 at (122,134) with 10px of padding before the grid area at (132,144). A thicker band
overlaps the outer column of symbols.

The SIZE was design brief §3's; the **x is the errata's** — §3 says 94, which left 94 on the left
and 150 on the right and put the middle reel column 28px left of the win box below it. See
`ERRATA-design-brief.md`, "§3 · The reel frame is CENTRED".

**`overlay.winFrame`** — drawn over a winning cell during the win presentation. 178 × 180, fully
transparent inside, glowing edge. It must not dim or tint the symbol underneath.

**Its 178 × 180 IS THE CELL SIZE, and a symbol's 180 × 180 is not.** Those are the two numbers in
this document that are easy to swap, and they are two pixels apart, so getting it wrong is
invisible until five reels of it drift. A cell is 178 wide with a 6px gap (design brief §3); a
symbol is drawn on a 180 × 180 square and the renderer **centres** that square into the cell
(rule 4 above). `overlay.winFrame` is drawn *over a cell*, so it is the one asset whose size is
the cell's — which is why the client audits all fifteen declared cells against it and
deliberately not against the symbols.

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

**`lobby.hero.<id>`, the featured card (step 39).** Every game may supply `lobby.hero.<its id>`
at 380 × 560 in its own manifest; the catalog's FIRST entry is drawn in the hero column as a
button into the game when its pack has the id (the lobby does not search further down the list). **The title belongs IN the picture** — nothing is printed over the card.
Its hover and pressed looks are today a CSS stand-in on this same art (a 4px lift and a
magenta/cyan glow; a 1px lift and a slight dim), and the idle state breathes a faint glow. An
artist can later supply real states at the same 380 × 560 — e.g. `lobby.hero.<id>.hover` and
`lobby.hero.<id>.pressed`, with any glow drawn INSIDE the 380 × 560, since nothing may grow past
its box — and the CSS stand-in is removed (a recorded debt). A game WITHOUT the id is not an
error: it gets an ordinary placeholder tile and one console warning.

**`lobby.hero.synth-run`** — 380 × 560 key art for the lobby tile. It fits the lobby's middle
region exactly: 800 − 66 (top bar) − 86 (reserved bottom bar) = 648, less the badge above it and
the gaps around it. It supersedes design brief §1.2's "230px wide column" — the same element, an
early number the art overtook.

**The lobby's horizontal margin is a 32px GUTTER, not 16.** Design brief §3 said "padding 16
horizontal" and an earlier revision of this document repeated it; both were wrong and the 16 is
now void (`ERRATA-design-brief.md`). 32 is what the lobby actually uses, measured at step 03
against the mock, and it is what makes the band close: hero at x 32, tile grid's right edge at
1148, which is 1180 − 32.

**`jackpot.strip`** — **UNPLACED SINCE STEP 38.** The step-38 frame starts 30px below the top bar,
so there is no room for a 44px strip above it; its reserved region was removed from the layout
and "the jackpot strip has no place on screen" is a debt. The 936 × 44 placeholder stays in the
pack, unused. (Before step 38: 936 × 44 at (122,80) — it shares the reel frame's x, so it moved
with it when the frame was centred. Reserved space, not drawn in v1. It existed so that adding the
jackpot meter later would move nothing on screen.)

**Licence of the step-38 art** — every one of the ten symbols, their blur variants, `game.bg`,
`game.frame` and the hero carries, in the manifest: source *"generated with ChatGPT image
generation (OpenAI) from prompts written with Claude; final files supplied by the owner,
2026-11-24"*, licence *"AI-generated for this personal, non-commercial project; used under
OpenAI's Terms of Use"*. Only the owner's @2x files enter the pipeline (rule 1).

**Motion blur** — the ten `symbol.blur.*` frames are pre-rendered, not a runtime filter. Running a
blur filter on five containers every frame is expensive; swapping to a blurred texture costs
nothing. If you redraw the symbols, redraw these too — `pack.py` generates them automatically from
the sharp versions.
