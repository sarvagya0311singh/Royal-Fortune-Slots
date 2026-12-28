# Step 108 — The cover behind the reels, at 70 % (Q85) (NOTHING deployed)

**What this step did.** Asked to sign off the 50 % cover of step 107, the owner answered: **"70% make it"**. The cover is now black
at 70 % opacity. Nothing else about it changed: its id, size, place and order are step 107's (`107-reel-cover.md`). No client code
changed. He then saw it at 70 % and signed it off (**Q86**: "a: yes, signed off"), so **VR-ART is Done**.

## 1 · The change

- **One number, in the two places it is kept on purpose:** alpha 128 → **179** of 255 (70.2 %; 178 would be 69.8 %), in
  `tools/assetgen/reel_cover.py`, which makes the picture, and in `art_check.py`, which checks it.
- The pack was made again. Only the two `reel-cover` files and the cover's `source` line in the manifest changed; Viking Raid's
  other 20 files and the 221 of Synth Run and the platform have the same sha256.

## 2 · The proofs

- **`art_check.py` refused the old files:** with 179 asked for and the 50 % files still in the pack, every pixel was wrong. It passes now.
- **In the game,** one fixed screen at @1x, against the one before any cover: only the grid changed; 38.6 % of it is
  unchanged (the symbols and the dividers), 49.1 % is the background at 30 % of its brightness, the rest is soft edges.
- **Synth Run:** the same screen, 0 different pixels. No console error in either game.
- **Pictures**, in `docs/art/vr-art/`: `19-cover-70-base-game` · `20-cover-70-reels-moving` · **`21-cover-none-50-70`** (none, 50 %, 70 %).

## 3 · The checks

`pnpm -r build`, `pnpm lint`; **339 tests: 334 pass, 0 fail, 5 skipped** (they need a throwaway Postgres); `pnpm math:validate`, both games;
`pnpm golden` and `pnpm golden:viking`, same / same; `pnpm release:check viking-raid` PASS (38 pictures); `art_check.py` PASS;
`verify.py` PASS against the files being committed; no `w/mixed`, no secret.

**The project manager's per-agent check:** **PASS**, 2 paths, both its own: `docs/board/BOARD.md` and its note. (Its token usage was not reported.)

## Files

| file | new / changed, and why |
|---|---|
| `tools/assetgen/reel_cover.py`, `art_check.py` | the number, and the owner's words |
| `games/viking-raid/assets/**` | the two cover files, and the manifest's `source` |
| `docs/art/vr-art/19…21` | **new**: the 70 % screens |
| `docs/ART-BRIEF.md` | the opacity |
| `docs/board/**`, the project manager's note, `docs/runbooks/viking-raid-launch.md` | Q85 and Q86 answered; VR-ART Done; the runbook's two art lines ticked |
| `docs/decisions.md`, `CLAUDE.md`, this record | the step's lines |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| with the four terminals of step 107 running, reload Viking Raid (Ctrl+F5, or the browser may show the old picture) and spin | the background much darker behind the reels, still faintly there; symbols and frame as bright as before |
| `pnpm release:check viking-raid` | PASS. It asks only that the cover is there, not how dark it is |
| **break it:** `git show db09cc2:games/viking-raid/assets/v1/reel-cover.webp` holds the 50 % picture. Put it back with `git checkout db09cc2 -- games/viking-raid/assets/v1`, then run `art_check.py viking-raid` (it needs the packer's Python: `docker run --rm -v "${PWD}:/r" -w /r rfs-assetgen:50 python tools/assetgen/art_check.py viking-raid`) | FAIL: every pixel is not (0, 0, 0, 179). `git checkout HEAD -- games/viking-raid/assets/v1` puts the 70 % back |
