# Step 105 — VR-ART: Viking Raid's own art (NOTHING deployed)

**What this step did.** Viking Raid shows its own pictures everywhere: the symbols, the background, the splash, the
frame, and a plate behind the free-games counter. Nothing borrowed from Synth Run is left in it, and
`pnpm release:check viking-raid` passes. **Synth Run did not change by one byte.** No maths, service, platform or client code
changed. VR-ART is in Lead Review for the owner's sign-off; VR-3 can now be played on the real art.

## 1 · The sources, unchanged

Fifteen pictures from `Downloads\viking-raid-assets` (only read) are in `tools/assetgen/replace/viking-raid/`. **A folder of
its own**, because the flat `replace/` already holds Synth Run's `symbol.wild.png` and `game.frame.png`. The logo is in
`docs/art/vr-art/source/`, used nowhere (Q77). The art director's test picture was not copied.

| file | sha256 of the original | the copy |
|---|---|---|
| `game.bg.png` | `3a9e7bd8b3d29afbe40a4c2bf858cf3804d2cc3b116371653c34bcc3fbc94509` | equal |
| `game.frame.png` | `bd2721f90057a47c4b479a230ee841d703e78284f87227a9a3c8cdb455c4fb30` | equal |
| `game.plate.png` | `5b47564330f08dd91dd4fd6a9156ed582a30e10592c47415acfcf5d9ee7173d8` | equal |
| `game.splash.png` | `69581f72ffc40e7764e0594250332af8bc111933fd2243045763335f25ab1348` | equal |
| `symbol.10.png` | `946d24a695d8a475d77646771e437a7f841ba67596f0cd953748b8ad8ca3578d` | equal |
| `symbol.9.png` | `52525e45961be1a6d1cc38c92bf797ffedd90c4b0a898d6794c69a75a9d67f20` | equal |
| `symbol.a.png` | `215eebc086c7dd4f95856df3116623d0561211be42bc2df8cfd93d83034cb966` | equal |
| `symbol.axe.png` | `dd847ef0a6b56526eba48d18fb8d1aa55d3eb9c299297a084e45dfc8dcd1c5b9` | equal |
| `symbol.helmet.png` | `6a45f808650da4cf1216f14cab2f96bf8be35e8c202809a9f6aa9b107f17c60c` | equal |
| `symbol.k.png` | `ffa680aa23e25c2c4e80fee5a37872ca15f453309c19d29b2cfe670c3fbc6725` | equal |
| `symbol.longship.png` | `2f08e4579b889a926a5b2a763870f9128032496a9566c7d563afaf4eb132eeab` | equal |
| `symbol.q.png` | `73f8dc650cb3e47a8b571d7b896b76a8e5d9c6aac595b405e7e8b673fa41ff0d` | equal |
| `symbol.raven.png` | `3cf4ea479577b5c9663e3ec967e649ef715da33436674b193c8544983a2798e3` | equal |
| `symbol.scatter.png` | `f471c3e31675733a5fe48e7caf38d1245980715a6136b0864fa61e7247a1e226` | equal |
| `symbol.wild.png` | `4e526a5c1eb4e60ab6d19b5b88623bb788d3d86a03f55bd199709e1f8b6692a7` | equal |
| `viking-raid-logo.png` | `f6035cfd8ebe3edde135653042183d2b1f7c7273d74ed60ea4b66d55018fbc81` | equal |

## 2 · The pack

- **Made by the same packer:** @1x by downscaling; the 11 blurs and 11 thumbs derived; WebP by step 101's rules. 37 pictures.
- **The scatter is in the symbols' sheets now**, like the other ten. Its ids did not change; it was loose only because Synth Run had
  none to lend.
- **The @2x symbol sheets are 4096 × 512**, not 2048 × 2048, which eleven symbols would need at the old width: 8 MB of
  graphics memory each, not 16. Synth Run's sheets are as they were.
- **A game's folder is packed strictly:** a missing picture, a wrong size and an unknown name were each refused, with nothing written.
- **Repeatable:** the whole pack, made again from nothing on a copy: 56 WebP files byte for byte the same, 25 text files the same.

## 3 · The checks on the art — `tools/assetgen/art_check.py viking-raid`

**Synth Run and the platform, before and after:** 221 files (the sources in `replace/`, `games/synth-run/assets`,
`client/public/assets`), every sha256 the same. The list is `docs/art/vr-art/synth-run-and-platform.sha256`.

**The frame, @2x, from its left edge.** Every divider is 12 px wide, with its centre 2 px right of the gap's centre:

| divider | pixels | centre | expected | free pixels to the nearest symbol, left / right |
|---|---|---|---|---|
| 1 | 430–441 | 436 | 436 | 12 / 8 |
| 2 | 798–809 | 804 | 804 | 12 / 8 |
| 3 | 1166–1177 | 1172 | 1172 | 12 / 8 |
| 4 | 1534–1545 | 1540 | 1540 | 12 / 8 |

No divider pixel touches any symbol, in any reel (every pixel that is not fully transparent counts). The client accepts the frame at boot.

**Margins:** at least 12 px at @2x on every side of every symbol. **Corners** of the 11 symbols and the plate: clear.
**Background and splash:** opaque everywhere.

**The finished pictures against the sources** (side by side, with the difference × 8: `docs/art/vr-art/webp-*.jpg`):

| picture | kind | largest channel difference, @1x / @2x, of 255 | brightness, dB |
|---|---|---|---|
| symbols | sharp | 8 / 8 | 40.1 / 40.0 |
| thumbs | sharp | 8 / 8 | 40.1 / 40.1 |
| frame | sharp | 6 / 4 | 44.3 / 44.1 |
| plate | sharp | 6 / 7 | 46.6 / 47.3 |
| background | photo | 83 / 50 | 44.2 / 46.1 |
| splash | photo | 114 / 119 | 42.4 / 43.9 |

The two photos are lossy, as Synth Run's are: a few single pixels at hard edges move far, the picture does not (the bound is 38 dB).

**Nothing of Synth Run's:** 74 pictures against Synth Run's 70, both sizes, as decoded pixels: no two alike. The closest pair,
two blurs, differs by 28.7 levels on average; the check refuses anything under 2.

**Able to fail,** on throwaway copies:

| check | broken on purpose | result |
|---|---|---|
| `release:check` | one picture marked `standIn` · one licence emptied · Synth Run's splash copied in · `game.plate` left out | 4 of 4 refused, the control passes |
| `art_check.py` | a symbol 3 px left · a hole in the background · a plate corner filled · a divider pixel on a symbol · the frame saved too lossy · Synth Run's background **saved again** · Synth Run's cat inside the sheet · a left-over file · a picture dropped from the manifest | 9 of 9 refused, the control passes |
| `verify.py` | one pixel of `symbols.webp` changed | fails; the good pack passes |

## 4 · Seen live (headless Chrome, the local stack, forced stops)

`docs/art/vr-art/`: `01-lobby` · `02-splash-with-bar` · `03-base-game` · `04-reels-moving` · `05-after-spins` · `06-paytable-*` ·
`07-trigger` · `08-free-game-counter` · `09-counter-close` (3 ×) · `10-retrigger` · `11-feature-completed` · `12-synth-run-unchanged`.
- **The counter is readable now:** white on the plate's dark middle. That was step 98's known gap.
- **The bar lies over calm water, and the title is clear of it.** The bar is the platform's pink and blue, not the orange of the art
  director's test picture: it is shared by every game.
- After the tap, only Viking Raid's own pictures are asked for. No console error; Pixi's known "already has key" warning is left out of that.
- The platform ran without a database, so the balances were not compared with one. No code that touches money changed.

**The download** (@2x, cache off, the production build):

| tap → Viking Raid | on stand-ins | its own art |
|---|---:|---:|
| Fast 4G, three runs each, alternating | 8.4 · 8.7 · 11.2 s | 8.8 · 9.2 · 9.7 s |
| Fast 4G, the last picture has arrived | 6.6–6.9 s | 7.0–7.2 s |
| Slow 4G, one run each | 41.0 s | 42.4 s |
| the pack's pictures, @2x / @1x | 2,714,412 / 898,022 bytes | **3,151,126 / 1,026,444 bytes** (+16 % / +14 %) |

**About a third of a second longer on Fast 4G, about 1.4 s on Slow 4G:** what the extra 437 KB should cost. Earlier Fast 4G runs, on a busier
PC, gave 9.3–12.6 s for the stand-ins and 11.0–18.8 s for the new art. So the cause was looked for: the new sheets
decode and upload as fast as the old ones, and the time after the last picture is spent on the same things in both packs. Those runs are not in the table.
To make it shorter, start with the splash: 639 KB, Synth Run's is 431 KB. *(Seen on the way, both games, not changed: the two bitmap fonts and
their code are asked for only after the pictures, one after another, about 1 s on Fast 4G.)*

## 5 · The board

The project manager moved VR-ART to Lead Review and ticked VR-5's three art lines. **Per-agent check: PASS**, 3 paths, all its own (98,004
tokens, 27 tool uses, 102 s). It used Bash once to read files, outside its role file, and said so.

## 6 · For the owner to judge (in QUESTIONS.md)

- **Q77** what the logo is for. · **Q78** on the splash, the title's soft shadow ends in a straight line below and to the right.
- **Q79** the dock's posts and the moored ship's dragon head are seen through reels 1 and 5. · **Q80** the 10 and the 9 are both pale wood.

**All checks green before the commit:** `pnpm -r build`, `pnpm lint`; 334 tests: 329 pass, 0 fail, 5 skipped (they need a throwaway
Postgres); `pnpm math:validate`, both games; `pnpm golden`, Synth Run same / same, and Viking Raid's same / same; no `w/mixed`, no secret; no
maths, service, platform or client file changed.

**HARNESS FAULTS, mine:** a wait for the idle state after a win; a check that counted the lobby's own background load of
Synth Run's splash as Viking Raid's; a load measurement with no platform running. Each corrected and run again. **WINDOWS:** Python wrote two
manifests with CRLF, Synth Run's among them. The sha256 list caught it; they were put back, and the writer now uses LF.

## Files

| file | new / changed, and why |
|---|---|
| `tools/assetgen/replace/viking-raid/*.png` | **new**, 15: the sources. Later, a corrected picture replaces its file here |
| `tools/assetgen/art_check.py` | **new**: is a game's pack sound, and its own? Apart from `verify.py`, which asks only whether it changed |
| `tools/assetgen/pack.py` | packs each game's folder; `pack.py viking-raid` packs one; LF |
| `tools/assetgen/manifest.py` | describes such a game, and refuses a list that does not match the sheets |
| `tools/assetgen/verify.py`, `webp.py` | cover Viking Raid's pack; the loose scatter's line is gone |
| `tools/assetgen/standins.py` | **deleted**: run by accident, it would put Synth Run's art back |
| `games/viking-raid/assets/**` | the new pack; six loose scatter files out, two plate files in |
| `docs/art/vr-art/**` | **new**: the screens, the side-by-sides, the sha256 list, the logo |
| `docs/ART-BRIEF.md`, `tools/assetgen/README.md` | Viking Raid's list; the folder |
| `docs/board/**`, the project manager's note | the move, the checklist, Q77–Q80 |
| `docs/decisions.md`, `CLAUDE.md`, this record | the step's lines |

## What the owner runs, and tries to break

`pnpm -r build`, then four terminals: `pnpm slot` · `pnpm slot:viking:debug` · `pnpm platform:local` · `pnpm dev`, and http://localhost:5173/.

| run | expect |
|---|---|
| open Viking Raid; in the console `window.spinSource.debugForceOffsets([16,10,6,9,9])`, then SPIN | the shields land, FREE GAMES, START, and the counter on its wooden plate |
| `pnpm release:check viking-raid` | `37 pictures · none is a stand-in or a placeholder · PASS` |
| **break it:** in `games/viking-raid/assets/manifest.json` add `"standIn": true,` to one picture and run it again | FAIL, naming that picture. Take it out |
| **break it:** copy `games/synth-run/assets/v1/splash.webp` over `games/viking-raid/assets/v1/splash.webp` and run it again | FAIL: it is, byte for byte, Synth Run's. `git checkout games/viking-raid/assets` puts it back |
| **break it:** rename `games/viking-raid/assets/v1/frame.webp` and open the game (on a @2x screen, `frame@2x.webp`) | COULD NOT LOAD, never a game without its frame. Rename it back |
