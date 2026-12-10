# Step 67 — The loader, and the loading bar's art

**§14 row 67**, unit 1 of the run 67–69 (load before show), built from the owner's rulings **L1–L8
(2026-12-10)**. The loader and its tests, the Pixi helper, the bar's two pictures and the
measurements. **Nothing on screen changes yet:** no screen asks the loader for anything until step 68
(the opening cover) and step 69 (the slot's cover).

**Branch:** `dev`, committed as "Step 67: the loader, and the loading bar's art". **Not pushed;
`main` untouched.**

**Measured on:** the owner's Windows PC (Windows 11), Node 22.17.1; the asset container
`rfs-assetgen:50` (python 3.11.18, Pillow 12.2.0, NumPy 2.4.4) on an LF clone of `d594d40`.

---

## 1 · THE LOADER — `client/src/core/preload.ts`

**One loader for the visit** (`preloader`, like the session: one per page). A screen hands it a
**list** of picture URLs and gets a **job**: `done` (resolves when every file is decoded) and
`progress()` (0 … 1).

| ruling | what the loader does |
|---|---|
| **L1** decoded | each file is downloaded by `fetch`, then decoded by `Image.decode()`, which resolves only when the picture is DECODED. The image is never put in the page |
| **L1** nothing twice | the decoded copy gets an in-memory address (`URL.createObjectURL`, a `blob:` URL), and every painter is to use THAT address (`paintUrl(url)`): steps 68 and 69 make `ui/domAssets.ts` and `ui/pixiAssets.ts` ask for it. A CSS `url()` of the file's own address would download it again whenever the browser's cache does not answer — with DevTools' cache disabled, always |
| **L3** progress | one number per request. Each file's share is weighed by its **bytes** where the server says them (`Content-Length`, ignored when the body is compressed); a file whose size is not yet known is weighed as the average of the known ones; if none is known, **by files**. It is the highest value shown so far (a retry restarting a file from 0 bytes cannot pull it back), capped at 0.99 until the **last decode**, and exactly 1 then |
| **L7** retry | a file that fails (a network error, a non-2xx status, an HTML answer — step 01's missing-file fallback —, or a decode error) is tried twice more after `timing.preloadRetryMs` = 300 and 900 ms; then the request rejects with a `PreloadFailure` naming every file that failed. A failed file leaves the queue, so asking again re-downloads ONLY it: what loaded is kept |
| **L4** queue | four files at a time (`PRELOAD_CONCURRENCY`); an `urgent` request's files go to the FRONT of those not yet started — a waiting popup's files start before the background's |
| **L8** memory | every decoded picture is kept for the visit, keyed by URL; `stats()` reports files, bytes and the decoded estimate (width × height × 4) |

**The list, from the manifest.** `listFor(assets, ids)` turns ids into the files they are drawn from:
each atlas sheet once however many of its frames are named, each loose file, on the lane
`core/assets.ts` chose, in the order first named, no duplicate; an id the pack does not hold THROWS (a
list with a hole is a screen in pieces). `idsWithPrefix(assets, ['topbar.', 'lobby.'])` names a family,
from the new `Assets.ids()`.

## 2 · THE PIXI SIDE — `client/src/ui/pixiAssets.ts`

- **`sheetSource(url, scale)`** (inside `frameTexture`): a sheet the loader holds becomes ONE
  `ImageSource` on the decoded picture, with the lane's `resolution` and `alphaMode:
  'premultiply-alpha-on-upload'` — exactly what Pixi's own texture loader (`loadTextures`) sets — and is
  put in Pixi's `Cache` under the sheet's URL, where `PixiAssets.load` would have put it, so the
  scene's over-destroy check (`PixiAssets.get(url)`) still answers. A sheet the loader does not hold
  falls back to `PixiAssets.load`, exactly as before (every sheet, until step 69).
- **`uploadToGpu(renderer, root)`**: Pixi v8's **prepare system**, `renderer.prepare.upload(...)`. Pixi
  does not install it by default; `import 'pixi.js/prepare'` does — the way Pixi's own documentation of
  `PrepareSystem` gives it ("import 'pixi.js/prepare'" … "app.renderer.prepare.upload(...)"; in
  `node_modules/pixi.js/lib/prepare/PrepareSystem.d.ts`, 8.20.1). It uploads everything in the scene
  (sprites' sheets, bitmap text, graphics) AND every sheet made from a preloaded picture, including
  those nothing shows yet (the blurred symbols, SPIN's other faces). The import sits behind the game's
  dynamic `import()`, so the lobby's bundle does not grow.

## 3 · THE TESTS — `client/test/preload.test.ts` (12)

A fake network (Node's own `Response` over a stream the test feeds byte by byte) and a fake decoder the
test resolves by hand. **Each proved able to fail** by a mutation of `preload.ts`, run, then restored:

| mutation | fails |
|---|---|
| the list without its dedupe | the list (×2) |
| progress by files even when sizes are known | by bytes; the retry's 0.9 |
| no cap before the last decode (`BEFORE_LAST_DECODE` = 1) | "exactly 1 only after the LAST decode"; the retry |
| the bar may go backwards (`next !== shown`) | "a retry restarts a file from 0 bytes and the bar does not go back" |
| one retry, not two | three attempts then failure; "fails twice then arrives" |
| an urgent NEW file not put at the front | queue jumping |
| an urgent WAITING file not moved | queue jumping |
| no session cache | the cache test (and four others) |
| a failed file kept in the task map | "a tap retries only what failed" |
| an HTML answer accepted | the HTML test |

The client now runs **28** tests (16 + 12).

## 4 · THE BAR'S ART

`chrome.py`'s new `loading_bar()`, called after `payline_cells()`: **`ui.loading.track`** — the top
bar's level track recipe at 600 × 16 (the recessed well, rim 0.30) — and **`ui.loading.fill`** — the
level fill's recipe at 600 × 16 (the accent gradient magenta → violet → cyan across all 600 px, a light
along its top, the pill 2.5 px in). The code will CLIP the fill from the left, as it clips
`topbar.levelFill`, and never stretch it. In `ui.py`'s `KIT_SIZES` (`kit3`, with placeholders in
`build_kit3`); in `manifest.py` with kit 3's licence and a source line that says step 67 drew them on
2026-12-10 (as step 65 did for the cells).

```
CONTROL (LF clone of d594d40, container): pack.py → manifest.py → verify.py PASS; only the jackpot
    strip's two PNGs rewritten in bytes (step 03's zlib finding, as at step 65)
chrome.py → 73 outputs: the 70 existing ones PIXEL-identical to replace/ (worst delta 0); 2 new
    (1200 × 32 each). Able to fail: bar.info.hover's pixels under bar.info's name →
    "DIFF bar.info.png: worst delta 46, 6326 pixels" (step 54's and 65's own number)
pack.py: no "!!" line; ui.loading.track and ui.loading.fill in "replaced with real art"
    kit3: 17 → 19 frames, sheets still 2048 × 512 (@1x) and 2048 × 1024 (@2x)
    MOVED: only ui.payline.cell and ui.payline.cell.on (the packer sorts by height; the bar is taller)
manifest.py: shell assets 138 → 140 (30 lines added, 0 removed)
verify.py: outside the envelope only both kit3 sheets, their JSONs and the shell manifest
BYTE-IDENTICAL to HEAD: shell, kit, kit2, ui-panel (both lanes)
all 38 kit3 frames cut back out of both sheets = their replace/ source (@2x) or it halved (@1x):
    worst delta 0
```

**The bar's two pieces are in kit 3's sheet, as ruled, so loading them FIRST (step 68) means loading
that sheet: 66,681 bytes at @1x, 123,575 at @2x** — not "a few KB" (D67-6).

## 5 · MEASURED: EVERY PICTURE FILE, BOTH LANES

For the step that will shrink them. Decoded = width × height × 4 (L8's estimate).

platform
| file | what | lane | bytes | pixels | decoded (w × h × 4) |
|---|---|---|---:|---|---:|
| `bottombar-bg.png` | bar.bg | @1x | 4,160 | 1180 × 78 | 368,160 |
| `kit.png` | kit (sheet) | @1x | 411,806 | 2048 × 512 | 4,194,304 |
| `kit2.png` | kit2 (sheet) | @1x | 407,174 | 2048 × 256 | 2,097,152 |
| `kit3.png` | kit3 (sheet) | @1x | 66,681 | 2048 × 512 | 4,194,304 |
| `levelup-burst.png` | ui.levelup.burst | @1x | 521,814 | 880 × 630 | 2,217,600 |
| `lobby-bg.jpg` | lobby.bg | @1x | 25,406 | 1180 × 800 | 3,776,000 |
| `modal-plate.png` | modal.plate | @1x | 213,638 | 560 × 400 | 896,000 |
| `profile-card-left.png` | profile.card.left | @1x | 166,719 | 400 × 404 | 646,400 |
| `profile-card-right.png` | profile.card.right | @1x | 146,692 | 304 × 404 | 491,264 |
| `profile-header.png` | profile.header | @1x | 47,482 | 800 × 72 | 230,400 |
| `shell.png` | shell (sheet) | @1x | 263,788 | 2048 × 512 | 4,194,304 |
| `topbar-bg.png` | topbar.bg | @1x | 3,852 | 1180 × 66 | 311,520 |
| `ui-panel.png` | ui.panel | @1x | 33,629 | 800 × 600 | 1,920,000 |
| `bottombar-bg@2x.png` | bar.bg | @2x | 7,587 | 2360 × 156 | 1,472,640 |
| `kit@2x.png` | kit (sheet) | @2x | 1,316,316 | 2048 × 2048 | 16,777,216 |
| `kit2@2x.png` | kit2 (sheet) | @2x | 1,294,625 | 2048 × 1024 | 8,388,608 |
| `kit3@2x.png` | kit3 (sheet) | @2x | 123,575 | 2048 × 1024 | 8,388,608 |
| `levelup-burst@2x.png` | ui.levelup.burst | @2x | 1,648,713 | 1760 × 1260 | 8,870,400 |
| `lobby-bg@2x.jpg` | lobby.bg | @2x | 87,194 | 2360 × 1600 | 15,104,000 |
| `modal-plate@2x.png` | modal.plate | @2x | 827,266 | 1120 × 800 | 3,584,000 |
| `profile-card-left@2x.png` | profile.card.left | @2x | 670,564 | 800 × 808 | 2,585,600 |
| `profile-card-right@2x.png` | profile.card.right | @2x | 533,453 | 608 × 808 | 1,965,056 |
| `profile-header@2x.png` | profile.header | @2x | 154,438 | 1600 × 144 | 921,600 |
| `shell@2x.png` | shell (sheet) | @2x | 526,761 | 2048 × 2048 | 16,777,216 |
| `topbar-bg@2x.png` | topbar.bg | @2x | 7,172 | 2360 × 132 | 1,246,080 |
| `ui-panel@2x.png` | ui.panel | @2x | 58,364 | 1600 × 1200 | 7,680,000 |

synth-run
| file | what | lane | bytes | pixels | decoded (w × h × 4) |
|---|---|---|---:|---|---:|
| `frame.png` | game.frame | @1x | 207,914 | 988 × 626 | 2,473,952 |
| `game-bg.jpg` | game.bg | @1x | 180,237 | 1180 × 800 | 3,776,000 |
| `hero.png` | lobby.hero.synth-run | @1x | 408,268 | 380 × 560 | 851,200 |
| `jackpot-strip.png` | jackpot.strip | @1x | 2,570 | 936 × 44 | 164,736 |
| `symbols-blur.png` | symbols-blur (sheet) | @1x | 587,265 | 2048 × 256 | 2,097,152 |
| `symbols-thumb.png` | symbols-thumb (sheet) | @1x | 222,429 | 2048 × 128 | 1,048,576 |
| `symbols.png` | symbols (sheet) | @1x | 438,741 | 2048 × 256 | 2,097,152 |
| `frame@2x.png` | game.frame | @2x | 628,082 | 1976 × 1252 | 9,895,808 |
| `game-bg@2x.jpg` | game.bg | @2x | 559,039 | 2360 × 1600 | 15,104,000 |
| `hero@2x.png` | lobby.hero.synth-run | @2x | 1,436,391 | 760 × 1120 | 3,404,800 |
| `jackpot-strip@2x.png` | jackpot.strip | @2x | 2,507 | 1872 × 88 | 658,944 |
| `symbols-blur@2x.png` | symbols-blur (sheet) | @2x | 2,066,820 | 2048 × 1024 | 8,388,608 |
| `symbols-thumb@2x.png` | symbols-thumb (sheet) | @2x | 726,454 | 2048 × 512 | 4,194,304 |
| `symbols@2x.png` | symbols (sheet) | @2x | 1,421,049 | 2048 × 1024 | 8,388,608 |

| pack, lane | files | bytes | decoded |
|---|---:|---:|---:|
| platform @1x | 13 | 2,312,841 | 25,537,408 |
| platform @2x | 13 | 7,256,028 | 93,761,024 |
| synth-run @1x | 7 | 2,047,424 | 12,508,768 |
| synth-run @2x | 7 | 6,840,342 | 50,035,072 |

**Not in the packs' lists:** the two bitmap fonts' pages, `poppins-bold-64.png` (49,453 bytes) and
`poppins-medium-64.png` (50,761), 1024 × 256 each (1,048,576 decoded), one lane; Pixi's bitmap-font
loader fetches them with the `.fnt` (step 69 loads them under the slot's cover).

**The owner's numbers, confirmed:** the platform's @2x lane is 7,256,028 bytes (13 files), Synth Run's
6,840,342 (7). Decoded, if a visit loads all of both at @2x: **143.8 MB** of pictures (93.8 + 50.0);
at @1x, 38.0 MB. Step 69 states which part of that is also on the GPU.

## 6 · DECIDED WITHOUT THE OWNER

| # | decision | why | to reverse |
|---|---|---|---|
| D67-1 | Painters use the decoded copy's in-memory `blob:` address, not the file's | a CSS `url()` of the file asks the network again whenever the cache does not answer (DevTools' disabled cache: always); the in-memory address cannot be downloaded twice | paint the file's URL and rely on the browser's memory cache |
| D67-2 | `Image.decode()`, not `createImageBitmap` | CSS can paint the same decoded image by its address; an `ImageBitmap` is Pixi's alone, so the DOM would decode again | decode twice |
| D67-3 | Four files at a time | few enough that an urgent popup's file gets the next free place; enough to keep the line busy | `PRELOAD_CONCURRENCY` |
| D67-4 | Retries after 300 and 900 ms | quick: a cover is waiting; two retries cover a dropped packet, not an outage (that is the tap's) | `timing.preloadRetryMs` |
| D67-5 | A file of unknown size weighs as the average known size; the bar holds at 0.99 until the last decode | L3 says "by bytes where the size is known; otherwise by files" and "never backwards": a fixed set of files, weighed this way, and the highest value shown, satisfy both | `fraction()` |
| D67-6 | The bar's pieces in `kit3`, as ruled, so the first thing loaded is that sheet (66,681 / 123,575 bytes), not "a few KB" | "put the two new files … in the kit3 atlas" is the instruction; "(a few KB)" an estimate | two loose files, about 5 KB each |
| D67-7 | The two payline cells moved within `kit3` | the packer sorts by height; the sheet did not grow and every position is read from its JSON | pack the bar after the cells |
| D67-8 | A Pixi sheet built from the decoded `HTMLImageElement` with Pixi's own loader's alpha mode, in Pixi's `Cache` under its URL | same look as before; the scene's `PixiAssets.get(url)` checks still answer | — |
| D67-9 | `Assets.ids()` added to the kernel's manifest reader | lists are built by family (`topbar.`), so a new id in a family needs no edit | name every id |
| D67-10 | An HTML answer is a failure | step 01: a missing file answers 200 with `index.html` | — |

## 7 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` (chars: 319 text files, 223 binaries; covers: 77 files; eslint) | pass |
| `pnpm test` — contracts 7, math-engine 58, platform 11, **client 28**, slot service 8 | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no `AKIA` + 16 key characters | yes · 0 |

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/core/preload.ts` | **The loader** (§1): download, decode, keep for the visit; progress, retry, queue; the list from the manifest. Today nothing calls it; step 68's opening cover and step 69's slot cover will, and the popups will wait on it. Kernel, because its callers are in three folders and its input is the manifest. |
| `client/test/preload.test.ts` | **Its 12 tests** (§3), in Node with a fake network. |
| `tools/assetgen/replace/ui.loading.track.png`, `ui.loading.fill.png` | **The bar's two pictures at @2x**, `chrome.py`'s output entering the pack through `replace/` like the rest of kit 3. |
| `docs/steps/67-the-loader.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/core/assets.ts` | `Assets.ids()` | lists could not name a family of ids |
| `client/src/core/timing.ts` | `preloadRetryMs: [300, 900]` | the retry's waits would be numbers in a file of their own (§11.3: one object) |
| `client/src/ui/pixiAssets.ts` | `sheetSource` (a texture from the decoded picture) and `uploadToGpu` (Pixi's prepare system, its import) | the game would download every sheet a second time and upload it at first draw |
| `tools/assetgen/chrome.py` | `loading_bar()`, called last | no bar to draw (nothing an artist draws is a `Graphics` call) |
| `tools/assetgen/ui.py` | the two ids in `KIT_SIZES` (`kit3`) and their placeholders | `apply_overrides` would ignore them as unknown ids |
| `tools/assetgen/manifest.py` | their notes and source line (`CHROME_SRC_67`) | the client could not name them |
| `client/public/assets/manifest.json`, `v1/kit3.*` | regenerated (the two ids; the cells' positions) | — |
| `ARCHITECTURE.md` §14 · `docs/ART-BRIEF.md` · `docs/art/kit3-README.md` · `tools/assetgen/README.md` · `docs/decisions.md` | row 67; the two pieces; the step's lines | the asset documents would not list every asset |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, from the repository root.

| try this | what should happen |
|---|---|
| `pnpm --filter @rfs/client test` | 28 pass |
| **break it:** in `client\src\core\preload.ts` change `if (next > shown) {` to `if (next !== shown) {` and run the same | "a retry restarts a file from 0 bytes and the bar does not go back" FAILS: a broken download pulled the bar back. Undo it |
| **break it:** in `client\src\core\timing.ts` change `preloadRetryMs: [300, 900]` to `[300]` | two tests fail: a file is now tried twice, not three times. Undo it |
| **break it:** in `preload.ts` change `const BEFORE_LAST_DECODE = 0.99;` to `1` | "exactly 1 only after the LAST decode" fails: the bar reached the end while a picture was still being decoded. Undo it |
| open `tools\assetgen\replace\ui.loading.fill.png` | a thin pill, magenta → violet → cyan, a light along its top |
| `docker run --rm -v "${PWD}:/repo" -w /repo/tools/assetgen rfs-assetgen:50 sh -c "python chrome.py replace/profile.avatar.default.png /tmp/k3 && ls /tmp/k3 \| wc -l"` | `73 files` and `73` |
