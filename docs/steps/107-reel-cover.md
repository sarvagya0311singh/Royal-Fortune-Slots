# Step 107 — The cover behind the reels (Q79, Q81 b, Q82 a) (NOTHING deployed)

**What this step did.** Viking Raid has a black cover at 50 % opacity behind its reels, as the owner asked: "we can have a cover
behind the reel in a way like the background cover is seen but not completely like having a black cover with 50% opacity". It is
**a picture of its own**, `game.reelCover`. `pnpm release:check viking-raid` now fails without it. **Synth Run has none and is
the same at every pixel.** VR-ART waits in Lead Review for the owner's sign-off of the cover (**Q85**).

## 1 · The picture

- **`game.reelCover`**, 916 × 554 (1832 × 1108 at @2x), every pixel (0, 0, 0, 128). The size is the client's `gridArea`: the packer
  reads `core/layout.ts`, so the number is written in one place.
- **Generated** by `tools/assetgen/reel_cover.py`. Packed twice from nothing: 25 files, byte for byte the same. Stored lossless,
  62 and 124 bytes. On the graphics card at @2x it takes about 8 MB (1832 × 1108 × 4), like any picture of that size.
- **An artist can replace it** with `replace/viking-raid/game.reelCover.png`; no code changes (`docs/ART-BRIEF.md`).

## 2 · The kernel: the order behind the reels

```
game.bg  →  game.reelCover (only if the pack has one)  →  game.frame  →  the reels
```

`GameScene` used to add the background and the frame itself. Those lines moved to `client/src/game/backdrop.ts`, with the cover
between them. **Why a file of its own:** `GameScene` needs a browser; the order can now be tested without one. The kernel asks the
pack for the picture and names no game. The preloader needed no change: it already fetches every `game.` picture.

## 3 · The proofs

**Synth Run, before and after,** three fixed screens at @1x and @2x: **0 different pixels** on all six. "Before" was taken
twice first, and the two were identical, so the comparison has no noise. Its 221 files (with the platform's): every sha256 the same.
**Able to fail:** Synth Run given a cover by mistake, in the browser only: 278,292 pixels differ.

**Viking Raid, before and after,** the same three screens at both sizes: only the reel grid changed. In it, 39–42 % is
unchanged (the symbols and the dividers, so the cover is under them), 47–52 % is the background at half its brightness, and the rest
is the symbols' soft edges. Nothing is brighter.

| check | broken on purpose | result |
|---|---|---|
| `client/test/backdrop.test.ts`, 4 new tests | never drawn · drawn without asking the pack · at the frame's corner · above the frame · under the background · left out of the size audit | 6 of 6 caught; every test failed at least once |
| `art_check.py` | 2 px too narrow · one pixel at 127 · one pixel's red at 1, @1x · left out of the manifest · generator and files both slipped to 60 % | 5 of 5 refused; the real pack passes |
| `release:check`, 1 new test | the cover not packed yet · the cover taken out of the real manifest | fails, naming it; passes with it (38 pictures) |

**Seen live** (headless Chrome, a local stack of its own): spins, a forced trigger, a whole feature to COLLECT, and three times out
and in again. No console error; Synth Run asked for no cover. The platform ran without a database; no code that touches money changed.

`docs/art/vr-art/`: `13-cover-base-game` · `14-cover-reels-moving` · `15-cover-trigger` · `16-cover-free-game` ·
**`17-cover-without-and-with`** (left without, right with) · `18-cover-synth-run-unchanged`.

**For the owner to judge:** the dock's posts and the ship's dragon head are dimmer, not gone. The head shows most while reel 5 moves
(picture 14).

## 4 · The board

VR-ART stays in Lead Review; VR-5 and the runbook's § 0 say "installed, awaiting sign-off", with his sign-off as a line of its own.
**Per-agent check: PASS**, 3 paths, all its own (94,367 tokens, 29 tool uses, 143 s). It read some files through Bash, outside
its role file, and said so. The GDD's art list (§ 8.3) does not have the cover yet: that file is the product manager's.

## 5 · The checks

`pnpm -r build`, `pnpm lint`; **339 tests: 334 pass, 0 fail, 5 skipped** (they need a throwaway Postgres); `pnpm math:validate`, both games;
`pnpm golden` and `pnpm golden:viking`, same / same; `pnpm release:check viking-raid` PASS; `art_check.py` PASS; no `w/mixed`, no secret.
`verify.py` passes against the files being committed. Against step 106 it names one file, Viking Raid's `manifest.json`, which is this
step's change.

## Files

| file | new / changed, and why |
|---|---|
| `client/src/game/backdrop.ts` | **new**: draws what is behind the reels, in order. Later, another such picture is a line here |
| `client/test/backdrop.test.ts` | **new**: the order, the place, and a pack with no cover |
| `client/src/game/GameScene.ts` | calls it; lists the cover among the pictures it borrows. Otherwise the cover would never be drawn |
| `client/src/game/gameRegions.ts` | the size audit checks a cover against the grid, so a wrong size is reported |
| `client/src/core/layout.ts` | a comment: the grid area is also the cover's size. No number changed |
| `tools/assetgen/reel_cover.py` | **new**: makes the cover. Its own file because three scripts need it |
| `tools/assetgen/pack.py`, `manifest.py` | pack and describe it, only for a game that has one |
| `tools/assetgen/webp.py` | a fifth kind, `exact`. The usual one may move a channel by 8 levels, and here the opacity is everything |
| `tools/assetgen/art_check.py` | measures every pixel of the cover |
| `tools/release-check/required.json` | **new**: what a game may not be released without, outside the pack. Later, the next such picture |
| `tools/release-check/pack.ts`, `index.ts`, `test/pack.test.ts` | read that list; the test |
| `games/viking-raid/assets/**` | the two files and the manifest's entry |
| `docs/art/vr-art/13…18` | **new**: the screenshots |
| `docs/ART-BRIEF.md`, `tools/assetgen/README.md`, `package.json` | the new picture, and what the release check now asks |
| `docs/runbooks/viking-raid-launch.md`, `docs/board/**`, the project manager's note | the cover installed; Q85 |
| `docs/decisions.md`, `CLAUDE.md`, this record | the step's lines |

## What the owner runs, and tries to break

`pnpm -r build`, then four terminals: `pnpm slot` · `pnpm slot:viking:debug` · `pnpm platform:local` · `pnpm dev`, and http://localhost:5173/.
(If they are still running from before, only reload the page.)

| run | expect |
|---|---|
| open Viking Raid, spin, watch reel 5 while it moves | the background dimmed behind the reels; symbols and frame as bright as before |
| `pnpm release:check viking-raid` | 38 pictures, `has the required game.reelCover`, PASS |
| **break it:** in `games/viking-raid/assets/manifest.json` rename the id `game.reelCover` to `game.x`, then run it again | FAIL: `missing, and the owner wants the cover…`. Reload the game: it plays on, without the cover. `git checkout games/viking-raid/assets` puts it back |
| **break it:** in `client/src/game/backdrop.ts` move the cover's line below the frame's, then `pnpm --filter @rfs/client test` | FAIL: "background, cover, frame, from the back to the front". Put it back |
| **break it:** copy that manifest entry into `games/synth-run/assets/manifest.json` and both `reel-cover` files beside Synth Run's, and open Synth Run | its city goes dark behind the reels: what the pixel comparison caught. Remove all three |
