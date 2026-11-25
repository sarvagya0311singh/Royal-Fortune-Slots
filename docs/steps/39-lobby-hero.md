# Step 39 — Synth Run's key art as the lobby's featured card, with hover, press and idle glow

**§14 row 39** (added by this step): *"The catalog's first entry is featured in the lobby's hero
column under MOST POPULAR: its key art `lobby.hero.<id>` (found by convention in that game's own
pack, JSON only) at the column's exact size, as a button into the game, with hover, press and an
idle glow (off under reduced motion); no tile for it; a fallback tile and one warning if the art
is missing. Reverses step 04's empty-hero ruling."* Done-when: ***"The card shows the art at its
exact size at rest and hovered, opens the game by click and by keyboard, falls back to a tile when
the manifest is blocked, and the lobby still downloads no Pixi."***

**Branch:** `dev` (new — see §0), from `main` at `109bf17`. **Not committed.**
**Measured on:** Windows 11 Home, Node 22.17.1 x64, pnpm 11.25.0, Docker Desktop 4.100.0, the
installed Chrome headless over the DevTools protocol.

| the brief's proof | status |
|---|---|
| 1 · screenshots: rest, hover, pressed, idle at two moments, reduced motion | **MEASURED**, sent to the owner |
| 2 · exact size at rest and hovered; no scaling | **MEASURED** |
| 3 · click, keyboard (Tab + Enter), Home back; no listener leaks | **MEASURED** |
| 4 · the fallback with the manifest blocked | **MEASURED** |
| 5 · `?debug=layout`: the audit passes; the card sits exactly in `lobby.heroColumn` | **MEASURED** |
| 6 · build, lint, test, math:validate, chars, golden (unchanged) | **MEASURED** |
| 7 · Compose, production build behind nginx; Pixi still absent from the lobby | **MEASURED** (§3) |
| 8 · no `w/mixed`; no secret | **MEASURED** |

---

## 0 · THE ONE-OFF GIT SETUP — the owner's ruling

Checked first: the tree was clean, on `main`, `main` = `origin/main` = `109bf17`; no `dev` existed.
`git switch -c dev` then `git push -u origin dev` → `* [new branch] dev -> dev`, tracking
`origin/dev`; `dev == main`. From now on all development is on `dev`; `main` moves only when the
owner merges `dev` (Railway deploys from `main` from step 40); no per-step branches. Recorded first
among step 39's lines in `docs/decisions.md`.

---

## 1 · THE DECISIONS

| decision | who | why |
|---|---|---|
| **The catalog's FIRST entry is featured** in the hero column, as a button into the game; MOST POPULAR stays above it — **reverses step 04** | **owner** (ruling 1) | the key art was shown nowhere (debt 119, closed); "first" is a stand-in for popularity until there is data |
| **The featured game gets no tile** | owner (ruling 2) | — |
| **Hover lift 4 + neon glow; press sinks to 1 + dims; idle breathing glow, off under reduced motion** | owner (ruling 3) | — |
| **The art is found by CONVENTION, `lobby.hero.<id>` in that game's own pack** (`heroArtId`) | the brief | no game named in the lobby; a second game needs no lobby change |
| **A new kernel export `loadGameArt(id)`**: the manifest JSON only | decided | `loadGamePack` also fetches two atlas JSONs the lobby never reads; `loadPack` stays private; `core/assets.ts` imports nothing, so no renderer reaches the lobby |
| **The hero region's audit art is set when the featured game is known** | decided | the literal `'lobby.hero.synth-run'` it carried since step 37 named a game in the lobby |
| **The featured card and the tiles render together**, after the art lookup | decided | otherwise a tile would appear and then jump into the hero column |
| **One `log.warn` naming the id and the manifest URL** on a missing or failed pack; never a throw | the brief | the lobby must not fail because a picture did |
| **The two offsets are `lobby.featuredCard` in `core/layout.ts`**, passed to the CSS as custom properties | the brief | no coordinate outside layout.ts |
| **The glow is a CSS stand-in** (debt 120) | the brief | until an artist supplies hover / pressed art |
| **No focus style set or suppressed** | the brief | the browser's own ring and keyboard behaviour |

---

## 2 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `docs/steps/39-lobby-hero.md` | This document. |

### Changed files

| file | what changed | why — and what would break otherwise |
|---|---|---|
| `client/src/lobby/LobbyDomView.ts` | `heroArtId(gameId)` (the convention, written once); the hero region held EMPTY with no game named; `renderCatalog(games, featuredArt)` features the first entry when its art arrived and tiles the rest; `#feature` builds the card — a `<button>`, `aria-label` = the catalog name, no text, `applyBackground` at the art's exact size, the two offsets as CSS custom properties, one click listener removed in `destroy`; the region's audit art set by convention | without it the key art is shown nowhere and a game stays named in the lobby |
| `client/src/lobby/LobbyScreen.ts` | `#featuredArt(first)`: loads the first entry's pack with `loadGameArt`, checks `heroArtId(id)`, warns once and returns null on any failure; the catalog renders after it | a broken pack would otherwise have nowhere to fall back |
| `client/src/core/assets.ts` | `loadGameArt(gameId)` = `loadPack(gamePackUrl(gameId), [])` | the lobby needs a game's loose files without its atlases |
| `client/src/core/layout.ts` | `lobby.featuredCard: { hoverLift: 4, pressedLift: 1 }`; the hero column's comment | the offsets are positions, and positions live here |
| `client/index.html` | `.lobby-featured`: transitions on `transform` and `filter`; `:hover` (lift + magenta/cyan drop-shadows, no animation); `:active` (sink + `brightness(0.85)`); `@keyframes lobby-featured-breathe`; `@media (prefers-reduced-motion: reduce)` turns animation and transitions off | — |
| `ARCHITECTURE.md` | §6.1 the featured card; the catalog section's guarantee restated with the convention; §14 row 39 (old words kept) | — |
| `docs/ART-BRIEF.md` | the hero is now shown; the convention; the hover / pressed art an artist could supply | — |
| `docs/decisions.md` | the `dev` line first, then step 39's | rule 4 |

No change to the game screen, the platform, the slot service, the maths or any asset. No new
dependency.

---

## 3 · ACCEPTANCE — raw output

**Harness faults first, because they changed which servers answered.** The owner's own
`pnpm dev` (5173, since 09:36) and platform (4000, since 09:36) were running; my `pnpm platform`
died on `EADDRINUSE` and my `pnpm dev` moved to 5174, so the first proof run used the OWNER's
servers (same working tree, same code — the card was there). Everything below is the RE-RUN on an
isolated stack: my `pnpm slot` (4100), my platform on 4600 (`ALLOWED_ORIGINS=http://localhost:5174`),
my dev on 5174 (`VITE_PLATFORM_URL=http://localhost:4600`). The owner's servers were not touched.
And the first Home click aimed at the DOM top bar's Home, which is zero-size on the GAME screen
(there the bar is drawn on the canvas, step 08); re-done at `layout.ts`'s `topBar.home` (40, 33).

### 1 · the lobby, hover, press, idle, reduced motion (viewport 1180 × 800, DPR 2)

```
card = BUTTON · aria-label "Synth Run" · text "" · data-asset-id lobby.hero.synth-run
       box {x 32, y 126, w 380, h 560} · offset 380×560 · transform none · animation lobby-featured-breathe
       background-image image-set(…/hero.png 1dppx, …/hero@2x.png 2dppx) · background-size 380px 560px · zoom 1
       parent region "heroColumn — MOST POPULAR / featured" · data-game-id synth-run
tiles: tileSlot 1–4 — no game, no button (the featured game has no tile)
badge: {x 32, y 80, w 176, h 36}
hover:   box {x 32, y 122, w 380, h 560} · transform matrix(1,0,0,1,0,-4) · filter drop-shadow(rgba(255,46,196,0.85) 0 0 10px) drop-shadow(rgba(0,229,255,0.55) 0 0 22px) · animation none
pressed: box {x 32, y 125, w 380, h 560} · transform matrix(1,0,0,1,0,-1) · filter brightness(0.85) drop-shadow(… 6px) drop-shadow(… 12px) · :active true
         (released OUTSIDE the card → still at /, no click)
idle:    t0     drop-shadow(rgba(255,46,196,0.42) 0 0 8.61px) drop-shadow(rgba(0,229,255,0.19) 0 0 3.74px)
         t+1.6s drop-shadow(rgba(255,46,196,0.21) 0 0 3.31px) drop-shadow(rgba(0,229,255,0.01) 0 0 0.20px)   changed: true
reduced motion (emulated): animation none · t0 "none" · t+1.6s "none" · changed: false
```

Screenshots sent: `1-lobby-rest`, `2-hover-crop`, `3-pressed-crop`, `4-idle-a` / `4-idle-b`,
`5-reduced-a` / `5-reduced-b`, `6-keyboard-focus`, `7-fallback`, `9-production-lobby`.

### 2 · exact size, nothing scaled

```
image the browser chose at DPR 2: …/hero@2x.png · natural 760 × 1120
the card's box: 380 × 560 at rest, 380 × 560 hovered, 380 × 560 pressed — only y moves (126 → 122 → 125)
transforms on the card and every ancestor: the card's own translateY only; #stage-root matrix(1,0,0,1,-590,-400)
  (its translate(-50%,-50%) scale(1) — scale 1 at this viewport); scale none and zoom 1 everywhere
```

### 3 · click, keyboard, Home, listeners

```
listeners at the lobby (first visit): card click 1 · window 5 · document 0 · #lobby nodes 9
click the card → /synth-run · game canvas present
Home (40, 33) → / · featured card back
listeners back at the lobby:          card click 1 · window 5 · document 0 · #lobby nodes 9   (identical)
Tab presses to reach the card: 1 · focused "Synth Run" · :focus-visible true · outline auto 1px (the browser's own)
Enter → /synth-run
```

### 4 · the fallback (CDP `Network.setBlockedURLs ['*/games/synth-run/assets/manifest.json']`)

```
BLOCKED:   featured card false · hero region children 0 · tiles ["Synth Run"]
           warning: [lobby] could not load 'lobby.hero.synth-run' (/games/synth-run/assets/manifest.json: Failed to fetch) — no featured card; 'Synth Run' is shown as an ordinary tile.
           (exactly one lobby warning)
UNBLOCKED: featured card true · tiles 0
```

### 5 · `?debug=layout` and the audit

```
/?debug=layout: no warning or error in the console
card vs lobby.heroColumn: heroColumn {32, 126, 380, 560} · card in stage {32, 126, 380, 560} · same rect: true
auditReservedSizes([heroColumn → the card's art id], [shell pack, Synth Run's pack]) → [] (no mismatch) · art 380 × 560
```

### 6 · the gates

```
pnpm -r build        every package Done · client: ✓ 765 modules transformed           EXIT=0
pnpm lint                                                                             EXIT=0
pnpm test            platform 8/8 · math-engine 58/58 · synth-run-service 3/3          EXIT=0
pnpm math:validate   34 rules checked, all pass.                                      EXIT=0
pnpm chars           224 tracked text files · no character nobody can see             EXIT=0
pnpm golden          spin 1f1cf5f8…b984 same · maths d15b7f71…476f same                EXIT=0
```

### 7 · Compose — the production build behind nginx, and Pixi on the lobby

A fresh clone of `dev` (`109bf17`) at `C:\rfs-fresh-39b` plus this step's diff (30,819 bytes);
its changes equal the working tree's (8 files); `w/mixed` 0. Project `rfs-step39`, with an
override file OUTSIDE the repo: platform published on 4601 (`ALLOWED_ORIGINS=http://localhost:8081`),
client on 8081, the client built with `VITE_PLATFORM_URL=http://localhost:4601` (the bundle bakes
the address, debt 106 — the owner's own platform held 4000).

```
up --build -d EXIT=0 in ~60 s · db healthy · slot healthy · platform · client · nginx / 200

LOBBY (production, nginx, DPR 2, cache disabled): 2 JS file(s), 78,073 bytes on the wire
   200 /assets/index-D8bFMjqw.js          69,368 B
   200 /assets/levelProgress-B4MhaMYY.js   8,705 B
   Pixi chunks fetched: 0
   images: /assets/v1/topbar-bg@2x.png · /assets/v1/shell@2x.png · /assets/v1/lobby-bg@2x.jpg · /games/synth-run/assets/v1/hero@2x.png
   json:   /assets/manifest.json · /assets/v1/shell@2x.json · /games/synth-run/assets/manifest.json   (no game atlas JSON)
   featured card: aria "Synth Run" · lobby.hero.synth-run · box [32, 126, 380, 560] · tiles 0

CONTROL — click the card → /synth-run: 19 JS files, 544,735 bytes, Pixi chunks fetched: 18
   (Filter, Geometry, GameScene, canvasUtils, init ×2, RenderTargetSystem, getTextureBatchBindGroup, CanvasPool,
    GCManagedHash, CanvasRenderer, BitmapFont ×2, GraphicsContext, WebGLRenderer ×2, BufferResource, browserAll)
   json: the game's manifest, symbols@2x.json, symbols-blur@2x.json
down -v --rmi local
```

**Step 03's numbers, re-measured for what the LOBBY downloads.** At step 03 the whole client was
the lobby: 1 chunk, 11,699 bytes, 14 modules, no Pixi. The client now holds the game too (765
modules in the build), split so that Pixi lives only in lazy chunks: **the lobby fetches 2 chunks,
78,073 bytes, and 0 Pixi chunks**; the same check sees 18 Pixi chunks arrive the moment the game
opens, so it can fail. In `dist/index.html` the entry script and its one `modulepreload`
(`levelProgress`) are the two files above. The entry chunk's text mentions two Pixi chunk NAMES
(`RenderTargetSystem-…js`) — they are entries in Vite's preload map for the lazy game `import()`,
file names and not code, and nothing fetches them until the game route opens (measured above).
Step 39 added `loadGameArt` (a few lines in the kernel) and the lobby code; the extra lobby
downloads are one JSON file (the game's manifest) and one image (the key art).

---

## 4 · THE DEBT LIST

**Closed:** **119** — the hero art is shown (the featured card).

**Added:**

| # | item | who owns it |
|---|---|---|
| **120** | **The featured card's hover / pressed / idle glow is a CSS stand-in** (`filter: drop-shadow`, `brightness`) on the real art, until an artist supplies hover and pressed art at the same 380 × 560. | the owner / an art pass |

Still open: the placeholder tile carries a baked "GAME TITLE / PLACEHOLDER TILE" (debt 1) — no game
uses it today.

---

## WHAT WAS PROVED

- The first catalog entry's key art fills the hero column at its exact size, found by convention
  with no game named; hover, press and the idle glow change only its y and its filter; the idle
  glow stops under reduced motion.
- It opens the game by click and by keyboard, the browser's focus ring intact; Home returns; no
  listener survives the round trip.
- A missing or blocked pack costs the card, not the lobby: one warning and an ordinary tile.
- The production build behind nginx shows the card and the lobby fetches no Pixi chunk; every gate
  passes and the golden did not move.

## WHAT WAS NOT

- **The owner's eye** (rule 5): whether the glow, the lift and the pulse feel right.
- **A real "show animations" setting off** — reduced motion was EMULATED in Chrome; the Windows
  setting itself is the owner's to try.
- **Touch screens** (there is no hover on touch), **Firefox / Safari**, **a screen reader**.
- **More than one game** — the tiles' half of the layout is exercised only by the fallback.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING — PowerShell

Three windows in the repository (on `dev`): `pnpm slot`, `pnpm platform`, `pnpm dev`. Open
**http://localhost:5173**.

| try this | what should happen |
|---|---|
| rest the pointer away from the card and wait | a faint magenta/cyan glow breathes around it, every ~3 seconds |
| hover over the card | it lifts 4px and glows brightly; nothing grows |
| press and hold on it | it sinks back and dims slightly while held |
| click it | the game opens at /synth-run; the Home button brings you back to the card |
| press Tab once, then Enter | the browser's focus ring appears on the card; Enter opens the game |
| Windows Settings → Accessibility → Visual effects → **Animation effects OFF**, reload | no breathing glow; hover and press still change it, instantly |
| DevTools (F12) → Network → right-click `manifest.json` under `/games/synth-run/assets/` → **Block request URL**, reload | no card; "Synth Run" appears as an ordinary tile; one warning in the Console. Unblock and reload: the card returns. |
| `http://localhost:5173/?debug=layout` | the hero column's outline sits exactly on the card |

---

## NOT DONE HERE

- Nothing committed (the owner commits to `dev`); no change to `main`; no Railway (step 40).
- **Left on this machine:** `C:\rfs-fresh-39b` (the Compose clone); **`C:\rfs-fresh-39`**, an EMPTY
  61 KB folder from an HTTPS clone of `dev` that hung on a credential prompt — my removal of it was
  blocked by a safety check, so it is the owner's to delete.
