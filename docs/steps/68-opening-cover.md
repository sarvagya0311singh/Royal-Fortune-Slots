# Step 68 — The opening cover

**§14 row 68**, unit 2 of the run 67–69, built from the owner's rulings **L1–L4 and L7 (2026-12-10)**.
When the site opens on the lobby, a cover is shown until every picture the lobby uses is downloaded and
DECODED; it stays at least 0.8 s; the lobby then appears whole, in one frame. Then the platform's popups
and every game's splash load in the background, and a popup opened before its pictures are in waits
for them.

**Branch:** `dev`, committed as "Step 68: the opening cover". **Not pushed; `main` untouched.**

**Measured on:** the owner's Windows PC, Chrome 158.0.8127.89 headless driven through the DevTools protocol (the
protocol DevTools itself uses), against the PRODUCTION build (`vite build` + `vite preview` on :5173)
with the platform (`pnpm platform`, in-memory) and the slot service (`pnpm slot`) on localhost; the
viewport 1180 × 800 at device-pixel-ratio 2, so the **@2x lane** (the owner's). The level-up proof used
the dev server (it needs a DEV handle).

---

## 1 · WHAT THE PLAYER SEES

1. **The page's own background** (`#05070d`, as before) while the fonts and the bar's two pieces load
   (kit 3's sheet: 123,575 bytes at @2x, D67-6).
2. **The opening cover:** opaque black (the shared cover's colour, opaque), **ROYAL FORTUNE SLOTS** in the
   display face (live text, 56 px, the title's pink glow), the bar at the bottom (`ui.loading.track`,
   the fill CLIPPED over it from the left). The bar follows the bytes of the lobby's pictures.
3. **The lobby, whole, in one frame** — once every picture is decoded and the cover has been up 0.8 s.
4. Behind it, nothing visible: the platform's popups and the games' splashes load in the background.

If a picture fails three times, the cover says **COULD NOT LOAD · TAP TO RETRY** (live) above the bar;
a tap asks again for what failed only.

## 2 · HOW

| piece | what it does |
|---|---|
| **lazy painting** (`ui/domAssets.ts`) | `applySprite` and `applyBackground` set an element's size and position at once, but its PICTURE only when the loader has decoded it — and then the in-memory copy (`blob:`), never the file's address. Every element marks the file it is drawn from (`data-paint-url`). It never fetches: a picture loads only because a list asked for it, so the popups built at page load do not compete with the lobby (L4) |
| **the opening cover** (`ui/LoadingCover.ts`, `main.ts`) | made by `cover.ts`'s `createCover` (the standing rule) at the new top layer `LAYER.loading` = 1002; `until(load)` follows a load, shows the retry message on a failure and waits for the tap, and holds until 0.8 s after the cover's first PAINTED frame; `reveal` hides it |
| **the lobby's list** (`main.ts`'s `openTheLobby`) | READ OFF THE PAGE AS BUILT: every `data-paint-url` under the stage outside a popup (`paintUrlsIn`) — the top bar and the lobby. What exists at once starts at once; the featured game's art is known only when the catalog arrives (`LobbyScreen.settled()`), and the bar follows the WHOLE list from then. Measured on @2x: `kit3`, `topbar-bg`, `shell`, `kit2`, `lobby-bg`, `hero` — 3,476,975 bytes |
| **the background** (`openTheLobby`, after the reveal) | every `profile.`, `ui.` and `modal.` id (the profile, settings, level-up, the paytable's frame, every kit sheet, the burst) and, for each catalogued game, its `game.splash` if its manifest has one (Synth Run gets one in step 69) |
| **a popup waits** (`ui/cover.ts`'s `showWhenLoaded` / `hideCover`) | used by all four show paths (`Modal`, `Panel`, `SettingsPopup`, `PaytablePopup`), so by every popup: it reads the files its own elements name, asks for the missing ones URGENTLY (ahead of the background) and shows the popup when they are in; a close meanwhile cancels the show |
| **L2** | `timing.coverMinimumMs` = 800, with the owner's reason |
| **positions** | `core/layout.ts`'s `loadingCover`, with their arithmetic, from the owner's mock (`mock.splash-with-bar.png`): the bar at (290, 720), 600 × 16 — (1180 − 600) / 2 and 800 − 64 − 16; the message 12 px above it; the title centred. A `rectsClose` group keeps them inside the stage and apart |

## 3 · THE PROOFS

**The instrument.** Chrome driven through the DevTools protocol: `Network.emulateNetworkConditions` with
DevTools' own presets, read from devtools-frontend's `front_end/core/sdk/NetworkManager.ts` (main,
2026-12-10) — **Fast 4G** 1,012,500 B/s down (`9 * 1000 * 1000 / 8 * .9`), 168,750 up, 165 ms
latency (`60 * 2.75`); **Slow 4G** 180,000 B/s down (`1.6 * 1000 * 1000 / 8 * .9`), 84,375 up,
562.5 ms (`150 * 3.75`) —; `Network.setCacheDisabled` ("Disable cache"); `Network.setBlockedURLs`
("Block request URL"); `Page.startScreencast` (every composited frame, timestamped); and the Network
events (the network panel). Every frame is CLASSIFIED by a script: the page's background, the COVER
(black everywhere outside the title, message and bar), a COMPLETE screen (within 1 % of that screen's
settled frame), or **PARTIAL** — the failure L1 forbids. The featured card's idle glow is a CSS
animation (`lobby-featured-breathe`, step 39), so a ring around the card's edge is left out of the
comparison (10.9 % of the stage; the card's own art inside it still counts).

### a · First load, cache disabled — no frame with part of the lobby

| | Fast 4G | Slow 4G |
|---|---:|---:|
| navigation → the cover on screen | 1,718 ms | 5,762 ms |
| the cover up | 3,844 ms | 19,782 ms |
| navigation → the COMPLETE lobby | 5,559 ms | 25,531 ms |
| frames: cover / lobby / profile | 250 / 66 / 24 | 1,241 / 433 / 21 |
| **PARTIAL frames** after the navigation | **0** | **0** |

(Each run's first two frames, 0 and ~220 ms, are Chrome's own blank page before the navigation.)
Contact sheets, one frame every ~100 ms: `docs/art/loading/68-opening-fast4g-every-100ms.jpg`,
`68-opening-slow4g-every-100ms.jpg`.

### b · After the reveal, no lobby picture is downloaded

Both throttles: **0** lobby pictures downloaded after the reveal. After it, only the BACKGROUND: the
profile's header and two cards, `kit`, `modal-plate`, `levelup-burst`, `ui-panel` (the `ui.`/`profile.`/
`modal.` sheets) and Synth Run's manifest (for a splash it does not have yet). The network panel also
lists `blob:` entries of 0 bytes: those are the decodes of the in-memory copies, not downloads.

### c · A popup opened right after the reveal is complete

| | Fast 4G | Slow 4G |
|---|---:|---:|
| PROFILE (a real click on the ring) — waited for its pictures | 4,573 ms | 24,523 ms |
| LEVEL UP (queued at the reveal, dev server) — waited | 6,099 ms | 30,112 ms |
| PARTIAL frames | **0** | **0** |

Each showed nothing until its pictures were in, then appeared complete in one frame
(`68-levelup-fast4g-every-100ms.jpg`, `68-levelup-slow4g-every-100ms.jpg`; the profile is the last rows
of the opening sheets). **The waits are long because the files are large** (§5).

### d · A warm reload still shows the cover ≥ 0.8 s

Cache enabled, no throttle, two reloads after each run: the cover was up **806, 809 ms** and **807,
804 ms** (navigation → cover 95 … 159 ms).

### e · L7

`*shell@2x.png` blocked → after three attempts the cover says **COULD NOT LOAD · TAP TO RETRY**
(`68-l7-could-not-load.jpg`; the bar stops where the downloads stopped); unblocked, a tap → the lobby,
complete (`68-l7-after-the-tap.jpg`). Both throttles.

### f · Each check can fail

| broken on purpose | the check |
|---|---|
| the cover lifted without waiting (`until` replaced by a bare `load`) | **114 PARTIAL frames** (16 – 31 % of the stage wrong), Fast 4G |
| painters given the file's URL instead of the in-memory copy | **`kit2@2x.png` downloaded AGAIN after the reveal** — and, the finding behind D67-1, Chrome's memory cache did not save the second download |
| the paint hook run a task late (`whenDecoded`) | the new Node test fails ("…BEFORE done resolves") |

## 4 · A DEFECT FOUND, NOT OURS TO FIX HERE — THE LOBBY DOWNLOADS PIXI CODE

**PRODUCT DEFECT, pre-existing.** The released build (`d594d40`) already makes `/` load a 57,737-byte
shared chunk (`levelProgress-*.js`) containing Pixi code, and preload 10 of Pixi's chunks — step 03's
promise ("a visitor who never opens a game downloads no game engine") has not held since some earlier
change (the bundler merges code the lobby and the game share with Pixi's). **Step 67 made it worse:**
its `import 'pixi.js/prepare'` in `ui/pixiAssets.ts` grew that chunk to 122,011 bytes and 14 preloads.
**Step 68 moved the import to `game/GameScene.ts`**, which brings it back to 61,907 bytes and the
released build's 11 preloaded files (the 4 KB is the loader and the cover, which the lobby does need).
The defect itself is recorded as a debt (§6) and left: fixing the bundler's chunking was not asked.

## 5 · DECIDED WITHOUT THE OWNER

| # | decision | why | to reverse |
|---|---|---|---|
| D68-1 | An element paints its picture only once decoded, and never fetches it itself | L1 for every DOM picture at one place; L4's order (popups built at page load must not load before the lobby) | let `whenDecoded` start a load |
| D68-2 | **Step 03's `image-set()` is reversed**: a loose background paints the lane `core/assets.ts` chose | a lane the browser picks at paint time is a file the loader did not load; at DPR 1.25 / 1.5 the browser picks @2x while the JS lane is @1x. Lost: the re-pick on zoom | load both lanes |
| D68-3 | A popup's list is read from its own elements (`data-paint-url`); the lobby's from the page as built | no hand-kept list to fall out of date; a popup's list is exactly what it draws | name ids per popup |
| D68-4 | The cover's bar follows the WHOLE lobby list, from the moment the catalog arrives (it is at 0 until then; the downloads already started count when it starts) | the featured art is unknown before the catalog; following a smaller list first would make the bar go back or stall | — |
| D68-5 | The reveal is a cut (one frame), not a fade | L1's "in ONE frame"; a fade's middle frames are neither the cover nor the lobby, which the proof could not tell from pieces | a CSS opacity transition on the cover |
| D68-6 | L2 counts from the cover's first PAINTED frame (two animation frames after `show`) | what the player sees; the page is still being built beneath it in the first frame | count from `show` |
| D68-7 | The loading covers' layer is 1002, above everything | nothing of a loading screen may show; a popup that arrives meanwhile shows when the cover lifts | `LAYER.loading` |
| D68-8 | The background list is every `profile.`, `ui.`, `modal.` id plus each catalogued game's `game.splash` | L4's list, by family, so a new popup piece is in it with no edit | — |
| D68-9 | The opaque colour is `rgb(0, 0, 0)` (`COVER_OPAQUE`), made by `createCover`'s new `opaque` option; the DEV audit accepts it | "the shared cover's colour, opaque" | — |
| D68-10 | The retry message sits 12 px above the bar, in the title style (display face, pink glow), 20 px; the title 56 px | the owner's mock shows only the bar; the message must be near it and readable on the slot's splash too | `loadingCover` in `layout.ts` |
| D68-11 | A page opened on a GAME's address shows no opening cover (the game's own cover is step 69's) | L4: the opening cover loads the lobby only | — |
| D68-12 | A waiting popup shows nothing while it waits; if its pictures cannot be loaded it stays unshown and the console says so; the next open asks again | L1 forbids showing it unfinished; no ruling for an in-between | a small bar on the popup's own cover |
| D68-13 | `import 'pixi.js/prepare'` moved to `game/GameScene.ts` | §4 | — |
| D68-14 | A DEV-only handle `window.net.queueLevelUp(up)` | to open the level-up the moment the cover lifts, for the proof | — |
| D68-15 | The proofs run headless Chrome through the DevTools protocol with DevTools' own presets, against `vite preview`, and save CONTACT SHEETS (one frame per ~100 ms) rather than hundreds of files; every frame (345 and 1,701) is classified by a script | repeatable and measurable; the repository does not hold 2,000 screenshots | the owner's own DevTools run (§ WHAT TO RUN) |

**Classified failures during the step:** one **HARNESS FAULT** (mine): the first probe timed the reveal
with `performance.timeOrigin + performance.now()`, which drifts from the network panel's wall clock, so
the background's first requests seemed to start before the reveal; with `Date.now()` they start at it
(−1 … 0 ms). One **PRODUCT DEFECT**, pre-existing (§4).

## 6 · DEBTS

- **The lobby downloads Pixi code** (§4): a 61,907-byte shared chunk and 10 Pixi chunks on `/`
  (57,737 and 10 at `d594d40`). PRODUCT DEFECT, pre-existing; not fixed (not asked).
- **The sizes** (step 67's table): on @2x the lobby waits for 3.48 MB — `kit2@2x.png` alone (1.29 MB) is
  there for the top bar's avatar and balance glow; the profile waits for 2.68 MB, the level-up for
  `levelup-burst@2x.png` (1.65 MB) and `modal-plate@2x.png` (0.83 MB). For the step that shrinks files.
- **A waiting popup gives no sign** (D68-12): on Slow 4G the profile waited 24.5 s after the press.
- **The connection overlay waits like every popup**: were its pictures never loaded (the network died
  before the background reached them), it would not show; the console says so.
- **Re-entering the lobby from a game shows no cover** (none was ruled): its pictures are the visit's,
  so it paints whole, but its featured card waits for the catalog, as before.

## 7 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` (chars 321 text / 229 binaries; covers 78 files; eslint) | pass |
| `pnpm test` — contracts 7, math-engine 58, platform 11, **client 29**, slot service 8 | pass |
| `pnpm math:validate` | pass |
| golden: spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no `AKIA` + 16 key characters | yes · 0 |

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/ui/LoadingCover.ts` | **A loading cover**: opaque, a title, the bar (the fill clipped, never stretched), the retry message; `until` follows a load, retries on a tap, holds 0.8 s; `reveal` lifts it. Today the opening cover; step 69 adds the slot's splash. Its own file because two covers share it and it is not a popup. |
| `docs/art/loading/68-*.jpg` | the six screenshots of §3 |
| `docs/steps/68-opening-cover.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/main.ts` | the bar's pieces first; the cover; `openTheLobby` (the lobby's list, the reveal, the background); DEV `queueLevelUp` | the lobby appeared in pieces (the owner's report) |
| `client/src/ui/domAssets.ts` | lazy painting (`paintWhenDecoded`, `data-paint-url`); `paintUrlsIn`; `applyBackground` paints the chosen lane (D68-2) | the browser downloaded pictures itself, half-drawn, while a screen was up |
| `client/src/ui/cover.ts` | `COVER_OPAQUE` and `createCover`'s `opaque` option; `showWhenLoaded` / `hideCover`; the audit accepts the opaque colour | a popup could show before its pictures |
| `client/src/ui/Modal.ts`, `Panel.ts`, `SettingsPopup.ts`, `PaytablePopup.ts` | show and hide through `showWhenLoaded` / `hideCover`; `LAYER.loading` | as above |
| `client/src/core/preload.ts` | `whenDecoded` (paint as the picture enters the cache, before any `done`) | a screen revealed on `done` could miss a picture by a task |
| `client/src/core/layout.ts` | `loadingCover` with its arithmetic, and its `rectsClose` | coordinates outside `layout.ts` |
| `client/src/core/timing.ts` | `coverMinimumMs: 800` with the owner's reason | L2 in no one place |
| `client/src/lobby/LobbyScreen.ts` | `settled()`: the catalog asked for and the tiles built | the cover could not know the featured art |
| `client/src/lobby/LobbyDomView.ts` | a comment that still said `image-set` | — |
| `client/src/ui/pixiAssets.ts`, `client/src/game/GameScene.ts` | the prepare import moved (§4) | the lobby's bundle grew by 64 KB |
| `client/test/preload.test.ts` | the paint hook's test (13 in the file, 29 in the client) | — |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 68 · the step's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

PowerShell, three terminals, from the repository root, after `pnpm -r build`: `pnpm slot`;
`pnpm platform`; `pnpm --filter @rfs/client exec vite preview --port 5173 --strictPort`. Chrome at
http://localhost:5173/, DevTools open (F12), **Network** tab.

| try this | what should happen |
|---|---|
| tick **Disable cache**, set **Slow 4G**, reload | the dark page, then the cover with ROYAL FORTUNE SLOTS and the bar filling; the lobby appears all at once — never the background without the hero, never the top bar without its pictures |
| scroll the Network panel past the moment the lobby appeared | no lobby picture again; the profile's, `kit`, `modal-plate`, `levelup-burst`, `ui-panel` (the background); `blob:` lines are decodes |
| right after the lobby appears, click your avatar ring | nothing for a while (Slow 4G: ~25 s), then the profile, whole |
| untick Disable cache, No throttling, reload a few times | the cover still shows about 0.8 s every time |
| **break it:** right-click `shell@2x.png` → **Block request URL**, reload | COULD NOT LOAD · TAP TO RETRY; unblock it (Network request blocking tab), click the cover → the lobby |
| **break it:** in `client\src\core\timing.ts` set `coverMinimumMs: 0`, rebuild, restart the preview, warm reload | the cover flashes for a frame or two; set it back |
| **break it:** in `client\src\ui\LoadingCover.ts` change `if (fraction <= progress) return;` to `if (fraction === progress) return;` | nothing visible on a good line (the loader never sends a smaller number); the guard is for a retry. Undo it |
