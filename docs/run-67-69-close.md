# The run of steps 67–69 — the close (2026-12-10)

**ALL THREE STEPS ARE BUILT**, on the owner's Windows PC, in one session, each its own commit on
`dev`. **Nothing was pushed; `main` was not touched.** The rulings: **L1–L8 (the owner, 2026-12-10)** —
load before show.

| step | state | commit | record |
|---|---|---|---|
| **67** the loader, and the loading bar's art | **DONE** | `00cdb6a` | `docs/steps/67-the-loader.md` |
| **68** the opening cover | **DONE** | `449fdba` | `docs/steps/68-opening-cover.md` |
| **69** the slot's cover | **DONE** | `fbe6730` | `docs/steps/69-slot-cover.md` |

**Start state, checked:** on `dev`, clean; `dev` = `origin/dev` = `d594d40`; `main` = `origin/main` =
`ad83409`, an ancestor of `dev`. All true.

**Before the run began:** the owner supplied the FINAL splash (`game.splash.jpg`, 2360 × 1600) and a
mock with the bar. One question was asked and answered: the splash's licence and source are the
Synth Run art's. Nothing else was asked; nothing stopped the run.

---

## 1 · CHECKS (every step)

| | 67 | 68 | 69 |
|---|---|---|---|
| `pnpm -r build` | pass | pass | pass |
| `pnpm lint` (chars, covers, eslint) | pass | pass | pass |
| `pnpm test` — contracts, math-engine, platform, **client**, slot service | 7, 58, 11, **28**, 8 | 7, 58, 11, **29**, 8 | 7, 58, 11, **30**, 8 |
| `pnpm math:validate` | pass | pass | pass |
| golden spin `1f1cf5f8…b984` / maths `d15b7f71…476f` | same | same | same |
| no `w/mixed` · no secret (`AKIA` + 16) | yes · 0 | yes · 0 | yes · 0 |

Every new check was shown failing first: 10 mutations of the loader (step 67); the frame check (the
cover lifted early → 114 and 17 PARTIAL frames), the network check (the file's URL painted → a lobby
picture downloaded again; the cache ignored → every slot picture again on re-entry), the list (a family
dropped → the DEV warning and a waiting paytable), the paint hook's and the urgent order's tests.

## 2 · MEASUREMENTS

**Instrument:** Chrome 158 headless through the DevTools protocol; DevTools' own presets — Fast 4G
1,012,500 B/s · 165 ms, Slow 4G 180,000 B/s · 562.5 ms (devtools-frontend `NetworkManager.ts`); cache
disabled; @2x; the production build (`vite preview`) and the platform and slot service on localhost.
Times from runs WITHOUT the screencast (it slows the page, step 69 §7); frames from runs with it.

### Sizes (step 67's table, both lanes)

| | @2x | @1x |
|---|---:|---:|
| platform, 13 files | 7,256,028 bytes · 93.8 MB decoded | 2,312,841 · 25.5 MB |
| Synth Run, 8 files (with the splash) | 7,420,278 · 65.1 MB | 2,245,130 · 16.3 MB |
| the lobby's list (kit3, topbar-bg, shell, kit2, lobby-bg, hero) | 3,476,975 | — |

### Times

| | Fast 4G | Slow 4G |
|---|---:|---:|
| page open → the opening cover (fonts, kit 3's sheet, the JS) | 1.7 s | 5.7 s |
| page open → the COMPLETE lobby | 5.5 s | 25.1 s |
| a warm reload's cover (no throttle) | 808 – 810 ms | 805 – 807 ms |
| profile pressed right after the lobby → shown complete | 5.0 s | 27.4 s |
| level-up queued at the reveal → shown complete (dev server, with screencast) | 6.1 s | 30.1 s |
| tap → the slot's cover | 39 ms | 108 ms |
| the splash fades in (from the frames) | ~4 s | ~25 s |
| **first entry: tap → the game** | **12.3 s** | **66.3 s** |
| **re-entry: tap → the game** (0 pictures downloaded) | **0.83 s** | **1.51 s** |
| `i` right after the game appears → the paytable, complete | 66 – 88 ms | 66 – 88 ms |

**Step 68's own document gives its times from runs WITH the screencast** (lobby 5.6 / 25.5 s, profile
4.6 / 24.5 s); the table above re-measures them without it. They are close; these are the ones to
quote.

### Frames — never a screen in pieces

| run | frames | PARTIAL |
|---|---:|---:|
| opening, Fast 4G / Slow 4G | 345 / 1,701 | 0 / 0 |
| level-up after the reveal, Fast 4G / Slow 4G | 94 / 471 | 0 / 0 |
| the slot, Fast 4G / Slow 4G | 435 / 502 | 0 / 0 |

### Memory (L8)

| | @2x | @1x |
|---|---:|---:|
| decoded, kept for the visit (everything both packs show; 20 files) | 158,241,152 bytes | 41,657,440 |
| on the GPU while the game is up (8 sheets + 2 font pages) | 71,758,720 bytes | 19,512,544 |

## 3 · DECIDED WITHOUT THE OWNER — every item, one table

| # | decision | step doc |
|---|---|---|
| D67-1 | painters use the decoded in-memory copy (`blob:`), never the file's URL | 67 §6 |
| D67-2 | `Image.decode()`, not `createImageBitmap` (the DOM can paint it too) | 67 §6 |
| D67-3 | four files at a time | 67 §6 |
| D67-4 | retries after 300 and 900 ms | 67 §6 |
| D67-5 | an unknown size weighs as the average known size; the bar holds at 0.99 until the last decode | 67 §6 |
| D67-6 | the bar in `kit3` as ruled: the first load is that sheet (123,575 bytes at @2x), not "a few KB" | 67 §6 |
| D67-7 | the two payline cells moved within `kit3` | 67 §6 |
| D67-8 | Pixi sheets from the decoded picture, Pixi's own alpha mode, in Pixi's `Cache` | 67 §6 |
| D67-9 | `Assets.ids()` | 67 §6 |
| D67-10 | an HTML answer is a failure | 67 §6 |
| D68-1 | a DOM picture paints only once decoded and never fetches itself | 68 §5 |
| D68-2 | **step 03's `image-set()` reversed** (the lane is the one chosen at boot; no re-pick on zoom) | 68 §5 |
| D68-3 | lists read off the page and off each popup's own elements | 68 §5 |
| D68-4 | the opening bar follows the whole lobby list from the catalog's arrival | 68 §5 |
| D68-5 | the reveal is a cut, not a fade | 68 §5 |
| D68-6 | L2 counted from the cover's first painted frame | 68 §5 |
| D68-7 | the loading covers' layer is 1002, above everything | 68 §5 |
| D68-8 | the background: every `profile.`/`ui.`/`modal.` id and each game's splash | 68 §5 |
| D68-9 | `COVER_OPAQUE` = rgb(0, 0, 0) | 68 §5 |
| D68-10 | the retry message 12 px above the bar, title style, 20 px; the title 56 px | 68 §5 |
| D68-11 | a game's address gets no opening cover (the game's own instead) | 68 §5 |
| D68-12 | a waiting popup shows nothing until complete; a failed one stays unshown | 68 §5 |
| D68-13 | `import 'pixi.js/prepare'` moved to `game/GameScene.ts` (bundle size) | 68 §4 |
| D68-14 | DEV `window.net.queueLevelUp` | 68 §5 |
| D68-15 | proofs by the DevTools protocol; contact sheets, classified frames | 68 §5 |
| D69-1 | the owner's splash used now; the placeholder kept for a game without one | 69 §6 |
| D69-2 | the splash re-encoded at quality 88 like `game.bg` | 69 §6 |
| D69-3 | the slot's list by family; the splash first; urgent | 69 §6 |
| D69-4 | the bitmap fonts' pages left to Pixi's loader (beneath the cover) | 69 §6 |
| D69-5 | the scene built beneath the cover after the load ("created" read as "shown") | 69 §6 |
| D69-6 | load → build → upload → L2 → reveal | 69 §6 |
| D69-7 | the splash fades in over 200 ms | 69 §6 |
| D69-8 | a non-picture failure lifts the cover for the error box | 69 §6 |
| D69-9 | a game's address gets the slot's cover | 69 §6 |
| D69-10 | the game's JSON manifests still fetched per entry | 69 §6 |
| D69-11 | the urgent order fixed | 69 §4 |

## 4 · DEFECTS FOUND, AND HOW THEY WERE CLASSIFIED

| what | class | state |
|---|---|---|
| the lobby downloads Pixi code (a shared chunk and 10 Pixi chunks on `/`), already in the released `d594d40` | **PRODUCT DEFECT, pre-existing** | **open (debt)**; step 67 had made it worse (122 KB), step 68 put it back (61,907 bytes, 11 files) |
| an urgent request reversed its own order (step 67's code) | **PRODUCT DEFECT, mine** | fixed in step 69, with a test |
| the probe timed the reveal with a drifting clock | HARNESS FAULT, mine | fixed (`Date.now()`) |
| the PNG screencast slowed the page (a paytable press measured 5.5 s) | HARNESS FAULT, mine | fixed (times without it; JPEG frames) |
| a 16-bit overflow in the frame classifier hid the splash's fade | HARNESS FAULT, mine | fixed |

No WINDOWS, AWS or RAILWAY environment failure occurred.

## 5 · DEBTS

1. **The lobby downloads Pixi code** (§4). Not asked; not fixed.
2. **The sizes.** On @2x a first visit waits 25 s for the lobby and 66 s for the slot on Slow 4G.
   `kit2@2x.png` (1.29 MB) is in the lobby's list only for the top bar's avatar and balance glow; the
   level-up waits for `levelup-burst@2x.png` (1.65 MB) and `modal-plate@2x.png` (0.83 MB). Step 67's
   table is the input to the step that shrinks the files.
3. **A waiting popup gives no sign** (27 s for the profile on Slow 4G).
4. **The connection overlay waits for its pictures like every popup**; if they never loaded, it would
   not show (the console says so).
5. **The slot's splash shares the line** with three other files; loaded alone first it would show sooner
   at no cost to the total.
6. **Re-entering the slot on a slow line takes 1.5 s**: the game's manifest and atlas JSONs, fetched on
   every entry.
7. **A zoomed page keeps its boot lane** until reloaded (D68-2).
8. **The lobby, re-entered from a game, has no cover** (none was ruled): its pictures are the visit's,
   so it paints whole, but its featured card waits for the catalog, as before.

## 6 · WHAT THE OWNER RUNS AND TRIES TO BREAK — in this order

PowerShell, from the repository root, after `pnpm -r build`; three terminals: `pnpm slot`;
`pnpm platform`; `pnpm --filter @rfs/client exec vite preview --port 5173 --strictPort`. Chrome at
http://localhost:5173/, DevTools open (F12) on the **Network** tab.

1. **A throttled first load.** Tick *Disable cache*, choose *Slow 4G*, reload. The dark page, then the
   cover (ROYAL FORTUNE SLOTS, the bar filling); the lobby appears all at once. Watch for a frame with
   the background but no top bar, or no featured card: there should be none.
2. **The network after the lobby.** Scroll the Network panel past the moment the lobby appeared: no
   lobby picture again, only the background (the profile's, `kit`, `modal-plate`, `levelup-burst`,
   `ui-panel`); `blob:` lines are decodes, not downloads.
3. **A popup during background loading.** Reload (still Slow 4G) and, the moment the lobby appears,
   click your avatar ring: nothing for a while, then the profile, complete. Try ☰ (SETTINGS) the same
   way.
4. **A warm reload.** Untick *Disable cache*, *No throttling*, reload several times: the cover is still
   there for about 0.8 s each time.
5. **A blocked file, and the retry.** Right-click `shell@2x.png` → *Block request URL*, tick *Disable
   cache*, reload: COULD NOT LOAD · TAP TO RETRY. Unblock it (the *Network request blocking* tab), click
   the cover: the lobby. Then block `symbols-blur@2x.png` and open Synth Run: the same message over the
   splash; unblock, click: the game.
6. **Entering the slot.** *Disable cache*, *Slow 4G*: click Synth Run. A dark cover with the bar running;
   the cat fades in; much later the game, whole. Never the frame without symbols.
7. **The paytable right after entry.** The moment the game appears, press `i`, then LINES, then RULES:
   each complete at once.
8. **Re-entering the slot.** Home, then Synth Run again (cache still disabled): the splash cover for
   about 0.8 – 1.5 s, and no picture in the Network panel.
9. **Try to break it in code** (each in its step doc): `coverMinimumMs: 0` (the cover flashes);
   `['game.', 'symbol.']` → `['game.']` in `GameScreen.ts` under `pnpm dev` (a console warning, a
   waiting paytable); move `replace\game.splash.jpg` out and re-pack (the dark placeholder).

## 7 · THE RELEASE NOTE

**CLIENT-ONLY.** `git diff --name-only main..dev` (58 files): `client/` 23, `docs/` 22, `tools/` 9,
`games/synth-run/assets/` 3, `ARCHITECTURE.md` 1. **Empty, path by path:** `services/`, `packages/`,
`games/synth-run/service`, `games/synth-run/math`, `Dockerfile`, `compose.yaml`, `.dockerignore`, the
root `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `client/package.json`,
`client/nginx.conf`. So:

- the merge redeploys **the client only** on Railway (`/client/**` and `/games/*/assets/**` are its
  watch paths; `games/synth-run/assets/` holds the new splash and the game's manifest, served by the
  client);
- **the platform is not rebuilt** (none of its watch paths changed), and **the Synth Run Lambda needs no
  redeploy** (nothing under its folders; its package does not include `assets/`);
- no contract, no migration, no dependency changed; the golden hashes are the same.

**The splash is the owner's final art**, not a placeholder: he supplied it with the rulings. The
placeholder (a dark gradient) remains the generator's fallback for a game without one.

Nothing is pushed. The release, when the owner decides it, is as before: `git push origin dev`,
`git checkout main`, `git merge --ff-only dev`, `git push origin main`, then a live check of item 1–8 of
§6 on https://client-production-d98bf824.up.railway.app/ (with DevTools' throttling, as here).

## 8 · LEFT ON THIS MACHINE

The session's scratch folder: the LF clone used for the asset runs, the proof harness (the DevTools
protocol driver, the frame classifier), every raw frame and report. The repository holds the
screenshots that matter (`docs/art/loading/`, 15 files). The servers started for the proofs were
stopped.
