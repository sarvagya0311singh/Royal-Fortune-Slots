# Step 101 — Smaller art files (WebP), LOCAL

**What this step did.** Every picture of the pack is now a WebP file, about half the size, and looks the same.
The first load is shorter. No line of client code changed: pictures are loaded by manifest id, and the manifest
names the new files. Nothing is deployed.

| @2x, cache off, the production build | Fast 4G | Slow 4G |
|---|---:|---:|
| page → the lobby | 6.1–6.8 s → **3.8 s** | 27.5 s → **16.6 s** |
| tap → the game | 14.7–15.0 s → **8.6–8.9 s** | 72.0 s → **39.0 s** |
| pictures downloaded, page to game | 15.35 MB → **7.35 MB** | the same |

Two runs each on Fast 4G, one each on Slow 4G; the presets of steps 68–69 (Chrome's own). These "before" figures are
measured again today; step 69's were 12.3 s and 66.3 s for tap → game, on another day and before Viking Raid's splash was
in the background list. Compare only the figures of one table.

## 1 · What was decided: how lossy, per kind of picture

| kind | which | how | why |
|---|---|---|---|
| **sharp** | symbols, paytable thumbs, UI sheets, plates, top and bottom bar, the reel frame | **near-lossless**, or plain lossless when that is smaller | lossy WebP keeps colour at half resolution, which moves exactly the thin neon edges: at quality 95, 14 % of `symbols@2x`'s pixels moved by more than 16 of 255. Here no channel moves by more than 8 |
| **blur** | the spinning symbols | lossy 95, transparency exact | no edge to lose, and only seen moving |
| **soft** | the level-up burst, the lobby's key art | lossy 95, transparency exact | pictures, not UI |
| **photo** | the lobby's and the game's background, the splash | lossy 90, encoded from the ORIGINAL art | they were JPG already |

- **Near-lossless is not in Pillow**, so `webp.py` does libwebp's own published pre-pass itself: busy pixels move to
  the nearest multiple of 8, 4, then 2; a smooth gradient is left alone, so it cannot band.
- **The two bitmap-font sheets stay PNG** (100 KB in all): `fonts.py` writes them, and it was not run.

**Who can read WebP** (looked up 2026-12-22): Chrome, Edge and Firefox for years, and Safari from version 14
(https://caniuse.com/webp). The client's JavaScript is built for Vite 8's default browsers, Safari and iOS 16.4 and
Chrome 111 or newer (`vite/dist/node`, `ESBUILD_BASELINE_WIDELY_AVAILABLE_TARGET`), so every browser that can run the
game reads WebP. PixiJS 8.20.1 lists `.webp` among its textures (`assets/loader/parsers/textures/loadTextures`), and step 67's loader
hands it a decoded picture anyway.

## 2 · The sizes, in bytes

| | @1x | @2x |
|---|---|---|
| platform | 2,312,841 → 1,227,364 | 7,256,028 → **3,951,804** (−46 %) |
| synth-run | 2,245,130 → 948,412 | 7,420,278 → **2,864,638** (−61 %) |
| viking-raid | 1,925,393 → 898,022 | 6,239,032 → **2,714,412** (−56 %) |

| pack | sheet | kind | @1x | @2x |
|---|---|---|---|---|
| platform | `bottombar-bg` | sharp | 4,160 → 1,882 | 7,587 → **2,716** |
| platform | `kit` | sharp | 411,806 → 224,182 | 1,316,316 → **717,462** |
| platform | `kit2` | sharp | 407,174 → 227,732 | 1,294,625 → **769,252** |
| platform | `kit3` | sharp | 66,681 → 33,312 | 123,575 → **67,254** |
| platform | `levelup-burst` | soft | 521,814 → 202,450 | 1,648,713 → **559,616** |
| platform | `lobby-bg` | photo | 25,406 → 15,086 | 87,194 → **39,480** |
| platform | `modal-plate` | sharp | 213,638 → 142,948 | 827,266 → **554,622** |
| platform | `profile-card-left` | sharp | 166,719 → 111,988 | 670,564 → **446,304** |
| platform | `profile-card-right` | sharp | 146,692 → 94,972 | 533,453 → **372,006** |
| platform | `profile-header` | sharp | 47,482 → 27,432 | 154,438 → **98,126** |
| platform | `shell` | sharp | 263,788 → 127,992 | 526,761 → **294,042** |
| platform | `topbar-bg` | sharp | 3,852 → 1,810 | 7,172 → **2,590** |
| platform | `ui-panel` | sharp | 33,629 → 15,578 | 58,364 → **28,334** |
| synth-run | `frame` | sharp | 207,914 → 70,922 | 628,082 → **210,650** |
| synth-run | `game-bg` | photo | 180,237 → 139,486 | 559,039 → **381,500** |
| synth-run | `hero` | soft | 408,268 → 78,774 | 1,436,391 → **224,676** |
| synth-run | `jackpot-strip` | sharp | 2,570 → 1,788 | 2,507 → **998** |
| synth-run | `splash` | photo | 197,706 → 159,224 | 579,936 → **431,434** |
| synth-run | `symbols` | sharp | 438,741 → 219,974 | 1,421,049 → **766,790** |
| synth-run | `symbols-blur` | blur | 587,265 → 168,446 | 2,066,820 → **469,014** |
| synth-run | `symbols-thumb` | sharp | 222,429 → 109,798 | 726,454 → **379,576** |

Viking Raid's are Synth Run's files under its ids, and its scatter.

## 3 · The proofs

- **The control first:** the unchanged pipeline, on a clean clone, in the pinned container (Python 3.11.18, Pillow 12.2.0):
  only the unused jackpot strip's two PNGs changed bytes (step 03's zlib finding).
- **Deterministic:** three runs of the new pipeline, 83 files each, byte for byte the same.
- **The packer checks itself:** every file is read back and compared with its source, over black and over white; the
  numbers are printed and a file out of bounds stops the run. **Able to fail:** ten bad files, all refused: the symbols and
  the frame at lossy 95, five bits dropped, a frame moved by one pixel, the key art at 60, the background at 40, the blur at
  80 and at 40, its transparency flattened and roughened. Five good ones accepted. *(At first the blur at quality 40
  passed: its bound was too loose, and it got its own.)*
- **By eye:** every sheet side by side, `docs/art/webp/<pack>-<sheet>.jpg`: before, WebP, the difference × 8, and the busiest
  spot at 2:1. I see no banding and no fringe on a symbol, a glass edge or the frame.
- **No frame in pieces:** 495 frames (Fast 4G) and 1,078 (Slow 4G), from the empty page to the game: dark, cover, lobby,
  cover, the splash's fade, splash, game. **PARTIAL frames: 0.** The check refuses four made-up broken frames.
- **Both games play as before** (@2x, a real browser): 3 spins each with every balance right, both paytables, the level-up popup;
  every picture asked for is WebP but the two font sheets; no console error. Screens: `docs/art/webp/live-*.jpg`.

- **`verify.py` reads WebP now:** it passes the pack against itself, and FAILS when one pixel of `kit3.webp` is changed.

**All checks green before the commit:** `pnpm -r build`, `pnpm lint`; 314 tests: 309 pass, 0 fail, 5 skipped (they need
a throwaway Postgres); `pnpm math:validate`, both games; `pnpm golden`, Synth Run same / same; no `w/mixed`, no
secret; under `games/` only `assets/` changed; no client code, service or platform file changed.

**HARNESS FAULTS, mine:** too heavy a trial encoding for this machine's memory (stopped); a load-time script that waited for a
marker the cover does not have; a frame check that ran out of memory. Each was corrected and run again.

## 4 · NOT done, NOT measured

- Not opened in Safari or on a phone. The claim above rests on the documents.
- The time to DECODE was not measured apart; it is inside the load times.
- The biggest files left at @2x: `kit2` and `symbols` (770 KB each), `kit` (720 KB), `levelup-burst` and `modal-plate` (560 KB each).

## 5 · The release note, FOR LATER

Client only: the pictures, their sheets' JSON and the manifests, in one image with the page. `Cache-Control: no-cache`
already covers the new names (`client/nginx.conf`), and nginx knows `.webp`. No platform, no Lambda. A page left open across the
release still holds the old names: a picture it has not fetched yet answers COULD NOT LOAD until the page is reloaded.

## Files

| file | new / changed, and why |
|---|---|
| `tools/assetgen/webp.py` | **new**: the one writer of the pack's pictures, by kind, with the bounds. Its own file because both packers use it |
| `tools/assetgen/pack.py`, `standins.py` | save through it; the JPG branch is gone |
| `tools/assetgen/manifest.py`, `ui.py`, `mock.py`, `verify.py` | the new file names; `verify.py` would otherwise have skipped every WebP |
| `client/public/assets/**`, `games/*/assets/**` | 60 WebP files in, their 60 PNG and JPG twins out; each sheet's JSON and the manifests changed only in the names |
| `docs/ART-BRIEF.md`, `tools/assetgen/README.md` | the new names; an artist still supplies PNG or JPG |
| `docs/art/webp/*.jpg` | **new**: the side-by-sides and the live screens, for the owner's eye |
| `docs/decisions.md`, `CLAUDE.md`, this record | the step's lines |

## What the owner runs, and tries to break

| run | expect |
|---|---|
| open `docs/art/webp/synth-run-symbols.jpg` and `platform-shell.jpg` | left and middle look the same |
| the local stack (step 98's four commands), F12, Network, Disable cache, Slow 4G, reload | the lobby in about 17 s, whole; the pictures' names end in `.webp` |
| play both games; open `i` | as before |
| **break it:** rename `games/synth-run/assets/v1/symbols.webp` and open Synth Run (on a @2x screen, `symbols@2x.webp`) | COULD NOT LOAD · TAP TO RETRY, never a game without symbols. Rename it back and tap |
| **break it:** in `tools/assetgen/webp.py` set `SOFT_QUALITY = 60` and run the packer in its container (`tools/assetgen/README.md`) | it STOPS: "not close enough to its source". Put it back |
