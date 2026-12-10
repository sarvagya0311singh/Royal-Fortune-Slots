# Step 69 — The slot's cover

**§14 row 69**, unit 3 of the run 67–69, built from the owner's rulings **L1, L2, L5–L8
(2026-12-10)**. Tapping a game shows its cover — the game's splash, full screen, with the bar at the
bottom — until every picture the slot uses is downloaded, decoded and on the GPU, and for at least
0.8 s; then the game appears in one frame. The same on every entry; a re-entry downloads nothing.

**Branch:** `dev`, committed as "Step 69: the slot's cover". **Not pushed; `main` untouched.**

**Measured on:** as step 68 — Chrome 158.0.8127.89 headless through the DevTools protocol, DevTools'
presets, cache disabled, @2x, against the production build (`vite preview`) with the platform and the
slot service on localhost; the GPU figure and the able-to-fail runs on the dev server.

---

## 1 · `game.splash` (L5)

**The owner supplied the final splash with the rulings** (`game.splash.jpg`, 2360 × 1600, and a mock
with the bar), so it is in from the start. **Asked and answered before the run: its licence and source
are the Synth Run art's** — "AI-generated for this personal, non-commercial project; used under OpenAI's
Terms of Use" / "generated with ChatGPT image generation (OpenAI); final file supplied by the owner,
2026-12-10".

- `scene.py` draws the **placeholder** (a dark gradient, no text, 2360 × 1600), LAST, so nothing above it
  changes; it is what `pack.py` checks a replacement's size against and what is used without the file.
- `pack.py` writes `splash.jpg` / `splash@2x.jpg` exactly as it writes `game.bg` (JPG, quality 88, @1x
  derived by LANCZOS); `manifest.py` adds `game.splash`, 1180 × 800, anchored (0, 0).
- `tools/assetgen/replace/game.splash.jpg` is the owner's file, byte for byte.

```
CONTROL (LF clone of 449fdba, container): pack → manifest → verify PASS; git diff empty but for the
    jackpot strip's bytes (step 03's zlib finding)
WITH THE SPLASH: no "!!" line (the owner's file is the right size); game.splash in "replaced with real art"
verify.py: outside the envelope ONLY games/synth-run/assets/manifest.json (14 lines added, 0 removed);
    new: splash.jpg (197,706 bytes), splash@2x.jpg (579,936 bytes); every other picture pixel-identical
splash@2x vs the owner's file: mean delta 2.14, 99th percentile 29 (the quality-88 re-encode game.bg has)
placeholder alone: 2360 × 1600, a vertical gradient (4, 2, 10) … (22, 10, 44), one colour per row: no text
```

The owner's mock is kept beside the screenshots (`docs/art/loading/owner-mock-splash-with-bar.jpg`): the
bar's position (290, 720) is measured from it (step 68).

## 2 · THE COVER (L6)

| moment | what happens |
|---|---|
| **the tap** | the router mounts the game screen; its cover is shown AT ONCE (`GameScreen.mount`): opaque, the bar empty. Its own pictures (the bar) were the page's first load |
| **the pack's manifest** | the slot's list is asked for URGENTLY — ahead of any background loading — **the splash first**; the splash is put behind the bar and FADES IN over 200 ms (`SPLASH_FADE_MS`) the moment it is decoded; until then the cover is dark and the bar already runs |
| **the list** | from the manifests (`GameScreen.#slotList`): the splash; every `game.` and `symbol.` id of the game's pack (`game.bg`, `game.frame`, the symbols, the blurred symbols, the paytable's thumbs); every `bar.`, `topbar.`, `overlay.` id of the shell (the bottom bar, the Pixi top bar, the win frame) and every `profile.`, `ui.`, `modal.` id (any popup sheet not yet loaded, the paytable's frame among them). Files the visit holds are not fetched |
| **all decoded** | only now is the scene built (`createGameScene`), beneath the cover: the Pixi sheets are made from the decoded pictures (step 67) |
| **the GPU** | `scene.uploadToGpu()`: Pixi's prepare system uploads the scene and every preloaded sheet (the blurred symbols included) |
| **L2** | the cover holds until it has been up 0.8 s (from its first painted frame) |
| **the game** | the cover is removed in one frame |

A failure of a picture after the loader's retries: **COULD NOT LOAD · TAP TO RETRY** on the splash, and
NOTHING of the game is built; a tap asks again for what failed. A failure that is not a picture (an
unknown game, a config that never came) lifts the cover so the existing error box can be read.

## 3 · THE PROOFS

Each run opens the lobby first (its opening cover, cache disabled), then taps the featured card. Times
are from runs WITHOUT the screencast (it slows the page: §5); frames from runs with it.

### a · Tap → game: never the frame without the symbols, never a missing background

| | Fast 4G | Slow 4G |
|---|---:|---:|
| tap → the cover on screen | 39 ms | 108 ms |
| the splash fades in (from the frames) | ~4 s after the tap | ~25 s |
| tap → the game | **12,307 ms** | **66,266 ms** |
| frames classified | 435 | 502 |
| **PARTIAL frames** | **0** | **0** |

Fast 4G, in order: LOBBY (15), the card's own press feedback (2), COVER dark (109), **SPLASH-FADE** (9 frames,
each exactly α × the splash, α 0.07 → 0.91), SPLASH (236), GAME, then PAYS, LINES, RULES, GAME. Slow 4G the
same shape. Sheets: `docs/art/loading/69-slot-fast4g-every-100ms.jpg`, `69-slot-slow4g-every-100ms.jpg`.

### b · The paytable opened at once shows all three tabs complete

`i` pressed 150 ms after the game appeared: shown after **66 … 88 ms** (no wait) on every throttle;
every picture element painted from its decoded in-memory copy — **PAYS 12, LINES 383, RULES 9, unpainted
0** (`69-paytable-at-once-pays.jpg`, `-lines.jpg`, `-rules.jpg`; LINES shows the cells step 67 moved
within kit 3's sheet, drawn right).

### c · Re-entry: the same cover, ≥ 0.8 s, no picture downloaded

Home, then the card again (cache still disabled):

| | Fast 4G | Slow 4G |
|---|---:|---:|
| the cover up | 817 ms | 1,499 ms |
| tap → the game | 826 ms | 1,508 ms |
| **pictures downloaded** | **0** | **0** |

The only requests are the game's manifest and its three atlas JSONs (`loadGamePack`, every entry since
step 06; 3.6 KB, not pictures), which on Slow 4G's 562 ms latency is why that cover is up 1.5 s.

### d · L7 with a game sheet blocked

`*symbols-blur@2x.png` blocked → **COULD NOT LOAD · TAP TO RETRY** over the splash, and no canvas exists
(`69-l7-could-not-load.jpg`); unblocked, a tap → the game after 3.9 s (Fast 4G) / 15.8 s (Slow 4G)
(`69-l7-after-the-tap.jpg`).

### e · Each check can fail (dev server, Fast 4G)

| broken on purpose | the check |
|---|---|
| the slot's cover lifted at once | **17 PARTIAL frames** (26 – 47 % of the stage wrong) |
| `symbol.` dropped from the slot's list | the DEV warning names `symbols@2x.png` and `symbols-blur@2x.png` ("drawn by Pixi without being preloaded"); the paytable waits **1,184 ms** for its thumbs; 6 sheets on the GPU, not 8 |
| the visit's cache ignored | the re-entry downloads **every picture again** (splash, symbols, blur, thumbs, game.bg, frame, top and bottom bars, shell, the profile's …) |
| an urgent request's order reversed | the new Node test fails (§4) |

## 4 · A DEFECT OF STEP 67, FOUND AND FIXED HERE

**PRODUCT DEFECT (step 67's, mine).** An urgent request put each of its files at the front ONE BY ONE,
which REVERSED its order: the slot's splash, named first, started LAST — in the first runs it faded in
at 10 s (Fast 4G) and 57 s (Slow 4G) into a 12 s / 66 s load. Now an urgent request's waiting files go to
the front together, in the request's order (splash at ~4 s and ~25 s). Step 67's queue test SORTED the
two names it checked, which is why it passed; it now checks the order, and a new test checks a
three-file urgent request; both fail under the old code.

## 5 · L8 — MEMORY

| | @2x | @1x (estimate) |
|---|---:|---:|
| **decoded, for the visit** (every picture of the platform and Synth Run but the unused jackpot strip; measured on the dev server: 20 files) | **158,241,152 bytes** | 41,657,440 |
| **on the GPU while the game is up**: 8 sheets — `game-bg`, `frame`, `symbols`, `symbols-blur`, `shell`, `kit2` (the Pixi top bar's avatar and glow), `topbar-bg`, `bottombar-bg` (measured: 69,661,568) — plus the bitmap fonts' 2 pages (2,097,152) | **71,758,720 bytes** | 19,512,544 |

Estimates as ruled: width × height × 4, no mipmaps. The GPU's copy is freed with the renderer when the
player leaves (step 06) and re-uploaded on each entry; the decoded copies stay for the visit.

## 6 · DECIDED WITHOUT THE OWNER

| # | decision | why | to reverse |
|---|---|---|---|
| D69-1 | The owner's splash is used now; the placeholder is still drawn and used without the file | he supplied it with the rulings; L5's placeholder rule stands for any game without one | delete `replace/game.splash.jpg` |
| D69-2 | The splash is re-encoded at quality 88 like `game.bg` | one pipeline for every JPG; @1x has to be derived anyway | copy the file through |
| D69-3 | The slot's list by family: `game.`, `symbol.` (the game); `bar.`, `topbar.`, `overlay.`, `profile.`, `ui.`, `modal.` (the shell); the splash first; urgent | L6's list; a new piece in a family is in it with no edit; the DEV warning catches a hole | name ids |
| D69-4 | The bitmap fonts' pages are not in the list | Pixi's bitmap-font loader fetches them with the `.fnt`; they load beneath the cover while the scene is built, so nothing shows without them | preload them and hand Pixi the decoded pages |
| D69-5 | The scene (renderer, canvas) is BUILT beneath the cover after the load — "nothing is created" read as "nothing is shown" | the GPU upload needs the renderer | — |
| D69-6 | Load → build → upload → hold L2 → reveal | L6's order ("Then the Pixi upload; then L2; then the game") | — |
| D69-7 | The splash fades in over 200 ms | L6: "a short fade" | `SPLASH_FADE_MS` |
| D69-8 | A failure that is not a picture lifts the cover and shows the existing error box | an unknown game or a dead platform must still be told | — |
| D69-9 | A page opened on a game's address gets the slot's cover (and its list holds the popups) | L6: "the same on every entry" | — |
| D69-10 | The game's manifest and atlas JSONs are still fetched on every entry | step 06's choice; JSON, not pictures (L8 names pictures) | keep the pack for the visit |
| D69-11 | Urgent order fixed (§4) | a defect | — |

## 7 · DEBTS

- **The splash shares the line**: four files download at once, so it appears ~4 s (Fast 4G) / ~25 s
  (Slow 4G) into the load. Loading it alone first would show it sooner at no cost to the total.
- **The sizes**: a first entry waits 12 s (Fast 4G) / 66 s (Slow 4G) at @2x — the slot's own 6.3 MB
  and, by L6, any popup sheet still missing. For the step that shrinks files (step 67's table).
- **Re-entry on a slow line is 1.5 s**, the JSON manifests' round trips (D69-10).

**Classified failures during the step:** the PRODUCT DEFECT of §4 (mine, step 67). Two **HARNESS
FAULTS** (mine): the PNG screencast at DPR 2 slowed the page so much that the first paytable press
measured 5.5 s (98 – 114 ms without it), so every time is now measured in a run without the screencast,
and frames are JPEG; and the frame classifier multiplied 16-bit integers that overflowed, so it missed
the splash's fade until fixed. Neither was the product's.

## 8 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` (chars 322 text / 241 binaries; covers 78 files; eslint) | pass |
| `pnpm test` — contracts 7, math-engine 58, platform 11, **client 30**, slot service 8 | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no `AKIA` + 16 key characters | yes · 0 |
| `services/`, `packages/`, `games/synth-run/service`, `games/synth-run/math` | unchanged |

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `tools/assetgen/replace/game.splash.jpg` | **the owner's splash**, 2360 × 1600, entering the pack through `replace/` |
| `games/synth-run/assets/v1/splash.jpg`, `splash@2x.jpg` | **the splash, packed** (both lanes); the slot's cover shows it |
| `docs/art/loading/69-*.jpg`, `owner-mock-splash-with-bar.jpg` | the screenshots of §3, and the owner's mock the bar's position comes from |
| `docs/steps/69-slot-cover.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/game/GameScreen.ts` | the cover from `mount`; `#slotList`; the load before the scene; upload, hold, reveal; the cover removed in `teardown`, lifted on a non-picture failure | the game appeared in pieces (the owner's report) |
| `client/src/game/GameScene.ts` | `uploadToGpu()` on the scene | the textures would be uploaded at first draw, after the reveal |
| `client/src/ui/LoadingCover.ts` | `setSplash` (painted when decoded, a 200 ms fade), `hold`, `until`'s `hold: false` | no splash; L2 before the upload |
| `client/src/ui/pixiAssets.ts` | `uploadToGpu` reports sheets and bytes; the DEV "not preloaded" warning | no L8 figure; a hole in the list would be silent |
| `client/src/core/preload.ts` | an urgent request keeps its order (§4) | the splash last |
| `client/src/core/layout.ts` | `loadingCover.splash` | a coordinate outside `layout.ts` |
| `client/test/preload.test.ts` | the order checked (14 in the file, 30 in the client) | — |
| `tools/assetgen/scene.py`, `pack.py`, `manifest.py` | the placeholder; the JPG pair; the manifest entry | no `game.splash` |
| `games/synth-run/assets/manifest.json` | `game.splash` (14 lines added) | — |
| `docs/ART-BRIEF.md` · `tools/assetgen/README.md` · `ARCHITECTURE.md` §14 · `docs/decisions.md` | the asset; row 69; the step's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

As step 68 (three terminals, `vite preview` on :5173, Chrome with DevTools' Network tab open).

| try this | what should happen |
|---|---|
| Disable cache, Slow 4G, reload; when the lobby is up, click Synth Run | at once a dark cover with the bar running; the splash fades in; long later, the game whole — never the frame without symbols, never a missing background |
| the moment the game appears, press `i`, then LINES, then RULES | each page complete at once |
| home, then Synth Run again (cache still disabled) | the splash cover for about 0.8 – 1.5 s; the Network panel shows no picture, only four small JSON files |
| **break it:** block `symbols-blur@2x.png`, reload, open the game | COULD NOT LOAD · TAP TO RETRY on the splash; unblock, click → the game |
| **break it:** move `tools\assetgen\replace\game.splash.jpg` out, run `docker run --rm -v "${PWD}:/repo" -w /repo rfs-assetgen:50 python tools/assetgen/pack.py`, rebuild | the cover shows the dark placeholder gradient instead of the cat; put the file back and re-run: `git status` clean for the splash |
| **break it:** in `client\src\game\GameScreen.ts` change `['game.', 'symbol.']` to `['game.']`, `pnpm dev`, open the game | the console warns that `symbols@2x.png` was drawn without being preloaded; `i` waits before the paytable shows. Undo it |
