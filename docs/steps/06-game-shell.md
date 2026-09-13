# Step 06 — Game shell

**Goal (ARCHITECTURE §13, row 06):** Pixi boots — background, reel frame outline, bottom bar,
win box reading `PRESS SPIN TO PLAY`.
**Done when:** entering and leaving ten times grows no memory and doubles no listeners.

Everything below was watched succeed **and** watched fail before this doc was written. Two of the
failures did not behave the way the step predicted, and both are reported as they actually were.

---

## The blocking question, asked before any code was written

**The game's asset pack was not reachable from the browser at all.** Vite's root is `client/`, so
`games/` sits outside it. Measured on the dev server before anything was built:

```
/assets/manifest.json                    200 application/json 12976   (shell pack — fine)
/games/dragon-run/assets/manifest.json   200 text/html         4133   <- index.html
/games/dragon-run/assets/v1/frame.png    200 text/html         4133   <- index.html
```

Note what those are **not**: they are not 404s. That is step 01's recorded trap — Vite's SPA
fallback answers an unknown path with `index.html` and HTTP 200. So the step's own premise (§4b:
"a shell loading `games/<id>/assets/` will 404") was not what happens, and before this step a
request for a real game and a request for a nonexistent one were **indistinguishable to a loader**.

`game.bg` and `game.frame` are the two assets this step must draw and both live only in the game's
pack, so the step could not start until this was settled. It went to the owner rather than being
resolved quietly (CLAUDE.md rule 6). **The owner chose `vite.config.ts` + a plugin.**

The obvious shortcut was tried first and rejected on evidence, not taste: a symlink
`client/public/games -> ../../games` works in dev **and** in the production build — and `vite build`
then copied `games/dragon-run/math/reelStrips.json` and `paylines.json` into `dist/`. ARCHITECTURE
§6.5 says no maths ever ships with the client. A mechanism that publishes the reel strips to the
browser as a side effect is not a shortcut.

---

## What was built

A dev/build plugin that serves one directory, a synchronous screen that loads a renderer chunk, the
Pixi scene it loads, four rectangles, and the deletion of step 05's placeholder. No dependency was
added. Nothing under `services/`, `packages/` or `games/` was touched, and neither were
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` or `CLAUDE.md`.

### New files — one line each

**`client/vite.config.ts`** (236) — **the first Vite config, and it reverses a step-01 decision.**
Today: serves `games/<id>/assets/**` in dev with a real 404, and copies only each game's `assets/`
into `dist/` at build. Later: unchanged in shape; step 13's atlases and step 12's config travel the
same route. It exists because the defaults cannot express "serve one directory from outside the
root" — and step 01's decision was against a config that **restated defaults**, which this does not
do. **Serving only `assets/` is ARCHITECTURE §6.5 made mechanical**: `math/`, `src/` and
`service/` under a game are 404, enforced by the only code that could have exposed them.

**`client/src/game/GameScreen.ts`** (247) — the game screen's **lifecycle**: mounts a host element
synchronously, starts the chunk and the pack together, fills itself in when they land, revokes them
if the player leaves first, and renders a loud on-screen failure if the pack does not exist. Later:
step 12's config fetch and step 13's atlas are two more things started here and revoked here.
**It imports no renderer** — it is statically imported by `main.ts`, so anything at the top of this
file is in the lobby's bundle.

**`client/src/game/GameScene.ts`** (396) — the Pixi half: one `Application`, four sprites and one
line of bitmap text, and a `destroy` that releases what it made and nothing it borrowed. Later: the
3×5 grid (13), the payline overlay (19), the win presentation (20). It is a separate file from
`GameScreen` for the same reason `LobbyDomView` is separate from `LobbyScreen` — one draws, the
other knows about time — and here that split also **is** the chunk boundary.

### Changes to existing files — what changed, why, and what would have broken

**`client/src/main.ts`** — one import and one `return` in the route table, plus a rewritten header.
`PlaceholderGameScreen` → `GameScreen`. It is **not** handed `navigate`, which the placeholder was:
the placeholder drew its own "Back to the lobby" button because it had nothing else, and the real
shell's way back is the top bar's `home`, already live on a game route. A screen that takes a
dependency it never uses is one somebody later assumes is meaningful. *What would have broken
otherwise:* nothing functionally — this is the point. The header's §6.1 paragraph had to change, and
that is §1 below.

**`client/src/core/app.ts`** — `createApp` now returns `{ app, destroy }` instead of `Application`.
Step 01 wrote the `window` resize listener as deliberately permanent, with a comment saying the
teardown requirement "arrives at step 06". It has. **The premise changed rather than the
conclusion**: there is now one renderer *per visit*, so a listener that lives as long as the page
doubles on every lap. *What would have broken otherwise:* ten laps, ten resize handlers, nine of
them resizing renderers that no longer exist — measured below as `winLive=2` on the game screen and
`0` on the lobby, which is only true because of this. **No scaling behaviour was changed** — see §5.

**`client/src/core/assets.ts`** — `loadShellAssets` generalised into one `loadPack(url, atlasKey)`
with a second caller, `loadGamePack(gameId)`. Two real callers, not a guess. Three consequences:
`fonts` and `atlases` became optional (a game's pack has no fonts); an asset in an atlas the pack
did not load now throws **naming that atlas** rather than claiming the id is unknown; and
`basePath` resolution was **fixed**. *What would have broken otherwise:* `basePath` is `assets/v1/`
in both manifests and is relative to the **pack root**, not the site root. The old
`` `/${manifest.basePath}` `` gave the right answer for the shell only because the shell's pack root
*is* the site root — for a game it would have resolved to `/assets/v1/` and silently fetched the
**shell's** files under the game's ids.

**`client/src/core/layout.ts`** — a `game` object with the four rectangles this step draws, and
nothing else (§5). Header updated: it now holds step 02's, 03's and 06's numbers, and step 07 is
still the full §3 set.

**`client/src/core/layoutAudit.ts`** — a third check, `assertGameBarHeight`, and a header noting
that there is now a **pattern** with two instances: a coordinate derived from an art size cannot be
derived in `layout.ts` (which must stay synchronous), so it is written with its arithmetic beside it
and re-done here against the real manifest at boot. Watched failing below.

**`client/src/router/Screen.ts`** — comment only. The step-05 prediction it carried ("replaces the
placeholder by being named in one line of main.ts… Nothing else changes") came true and now says so,
including the part that mattered: **`mount` stayed synchronous under the screen that most wanted it
not to be.**

**`client/src/lobby/LobbyScreen.ts`** — comment only; its cross-reference pointed at the deleted
placeholder.

**`client/index.html`** — `#game-root` joins `#lobby` at `z-index: 0`, deliberately the *same*
value, because only one screen is ever mounted and a different value would encode a paint order
between two elements that are never on the page together. The `#stage-root canvas { display: block }`
rule, written at step 01 and inert since, is live for the first time.

### Deleted

**`client/src/router/PlaceholderGameScreen.ts`** — its own header said "SCAFFOLDING. Delete at step
06."

---

## 1 · The step-03 invariant changed. Old form and new form, side by side

> **OLD (step 03, ARCHITECTURE §13 row 03):** *"The built bundle contains **no Pixi chunks at
> all**."* Measured then as **1 JS chunk, 0 occurrences of `pixi`, 10,531 bytes.**

That sentence cannot survive a step whose job is to render with Pixi. It was **not** preserved by
accident and **not** quietly broken — it was replaced with the promise it was always standing in
for:

> **NEW (§6.1):** *"A visitor who never opens a game downloads **no game engine**."*

The difference is that the old form is a property of the **bundle** (a total) and the new form is a
property of an **edge** (what `/` actually fetches). Both are measured in test B. **This supersedes
a measured claim in step 03's doc, so ARCHITECTURE §13's step-03 row needs a footnote — raised as
owner debt item 13, not edited here.**

---

## 2 · The async import did not change step 05's contract

`Screen.mount()` is still synchronous and `resolve()` is still synchronous. `GameScreen#boot`
follows `LobbyScreen#loadCatalog`'s shape — capture what this run was started for, re-check
`this.#host !== host` after every `await` — and it **differs in exactly one way, forced rather than
chosen**:

> The lobby's continuation only ever **writes into** a view that already exists, so an early
> `return` is enough. This one **creates** something expensive — a WebGL context — so the last
> check must `scene.destroy()` rather than walk away.

That one line is watched being load-bearing in test E. Nothing about `resolve` was made async.

---

## 3 · Application lifetime: created on entry, destroyed on exit

The default the step named, taken, and for §6.1's reason carried to its conclusion: **a visitor
sitting in the lobby should hold no WebGL context at all.** Measured — on the lobby, before any
game has been opened, `glLive = 0`.

`booted.destroy()` omits `Application.destroy`'s second argument, so every option defaults to
`false`. That omission is deliberate and is the same decision as the scene's `textureSource: false`.

---

## ACCEPTANCE TESTS — raw output

Three processes: `pnpm platform` (:4000), `pnpm dev` (:5173), and `vite preview` (:4173) for the
built site. Browser at devicePixelRatio **2**, so every measurement below is on the **@2x lane**.

### A · The shell renders on /dragon-run, cited against its sources

Measured off the live display objects (`window.game.measure()`), not read back out of `layout.ts` —
a check that compared the layout to itself would pass whatever was on screen.

```
  game.bg          x=   0 y=  0  1180×800
  game.frame       x=  94 y=134  936×574
  bar.bg           x=   0 y=722  1180×78
  bar.winBox       x= 430 y=736  320×50
  winBox.message   x= 491 y=743  198×28      "PRESS SPIN TO PLAY"
```

Where every number came from:

| element | position | source | size | source |
|---|---|---|---|---|
| `game.bg` | (0, 0) | design brief §3, "Canvas (logical) 1180 × 800" | 1180×800 | manifest |
| `game.frame` | (94, 134) | design brief §3, **"Reel frame 936 × 574 (94, 134)"**; `docs/ART-BRIEF.md` agrees | 936×574 | manifest |
| `bar.bg` | (0, 722) | **derived**: `800 − 78`. §3 gives "Bottom bar 1180 × 78 (0, 722)" | 1180×78 | manifest |
| `bar.winBox` | (430, 736) | **derived**: §1.5 item 3, "320 × 50, **centred in the bar**" | 320×50 | manifest |
| message | centred in the box | measured off the box's bounds | — | — |

**The win box's position is stored as (590, 761), not (430, 736)**, and that is `layout.ts`'s own
convention doing its job: every position in that file is the asset's **own anchor point** (see its
header), and `bar.winBox` is anchored `[0.5, 0.5]`. So its anchor point is its centre, and the
centre of a box centred in the bar is just the centre of the bar — **the box's own 320 × 50 cancels
out and never appears in `layout.ts` at all.** Cross-checked against `tools/assetgen/mock.py`, the
structural authority the lobby's 86-vs-78 question was settled with: `game_screen()` blits
`bar.winBox` centred at **(590, 761)**. Identical.

It was written as a top-left first, and the page said so — the box rendered 160 left and 25 up,
exactly half its own width and height.

**The bottom-bar placeholder has no buttons baked into it.** Checked rather than assumed:
`bottombar-bg.png` is 1180 × 78 and its centre row is **one single colour** (`16,6,37`) across the
whole width. So there is nothing in those pixels that could be mistaken for a built control.

### B · The chunk split — BOTH sides measured

**Side one, the built bundle.** 25 JS chunks, 586,286 bytes total. `index.html` loads exactly two:

```
<script type="module" src="/assets/index-g6WOKNSD.js">
<link rel="modulepreload" href="/assets/preload-helper-mnjJMN9u.js">
```

```
chunk                                        bytes   occurrences of "pixi"
index-g6WOKNSD.js            (the entry)     17836   0
preload-helper-mnjJMN9u.js                    2630   0
GameScene-BpiGvivQ.js                        44016   0
Geometry-DoNiSHBh.js                         65328   5
GraphicsContext-Yj8THsAs.js                  61717   4
RenderTargetSystem-B824JeB_.js               57418   4
WebGLRenderer-DcBYQZor.js                    71386   0
WebGPURenderer-B8OvpQi2.js                   45538   0
browserAll-yO_b9Bns.js                       42673   0
Filter-BeWrUtwb.js                           38926   2
BitmapFont-DtTc4R3M.js                       33431   0
…19 more, all reached only from GameScene
```

The entry chunk **names** the renderer chunks as strings — that is the dynamic import's preload
list — and contains none of their code.

**Side two, the browser, on the BUILT site (`vite preview`), which is the artifact that ships.**

```
on /            2 JS files fetched,   8,031 bytes
                index-g6WOKNSD.js, preload-helper-mnjJMN9u.js
                a Pixi chunk fetched?  FALSE

then navigate to /dragon-run — +19 files, 166,770 bytes total (+158,739)
                GameScene-BpiGvivQ.js 14513   Geometry-DoNiSHBh.js 21226
                Filter-BeWrUtwb.js 11077      init-YByiFbgl.js 8187
                canvasUtils-C68kG0EC.js 2018  Cache-DIULBoAG.js 554
                RenderTargetSystem 16042      GCManagedHash 6254
                GraphicsContext 20513         getTextureBatchBindGroup 342
                CanvasRenderer-ClG_ktfT 7882  BitmapFont-DtTc4R3M 11065
                CanvasPool 756                WebGLRenderer-BFK2e8Ki 75
                BufferResource 2863           WebGLRenderer-DcBYQZor 19331
                init-DlzDZMiR 4870            browserAll-yO_b9Bns 11102
                BitmapFont-xbMdjhVd 69
```

**8,031 bytes on the lobby. The engine arrives on the click and not before.**

### C · TEN LAPS — nothing grows, and lap 10 renders identically to lap 1

Graded in both directions, because "nothing grows" alone can be passed by a screen that destroys too
much and renders nothing on lap two.

Instrumented from the **browser**, not from the app: `window.addEventListener` /
`removeEventListener` tracked as a **live Set of handlers per type**, `HTMLCanvasElement.getContext`
tracked per context with `isContextLost()`, `createTexture` / `deleteTexture` counted. Ticker
listeners and shared-source state come from the app, because Pixi keeps both privately.

Baseline on the lobby, before any game has ever been opened:

```
winLive=0 {}   canvases=0   glMade=0  glLive=0   texLive=0   stageKids=2   dom=36
```

Ten laps, dev server:

```
lap  1  GAME  canvas=1 glLive=2/3  texLive=1 winLive=2{"pointerup":1,"resize":1} kids=2 dom=29 ticker=2 srcAlive=4/4 px=1691626947 == lap1
        LOBBY canvas=0 glLive=1/3  texLive=0 winLive=0{}                         kids=2 dom=36 handle=null
lap  2  GAME  canvas=1 glLive=2/4  texLive=1 winLive=2{"pointerup":1,"resize":1} kids=2 dom=29 ticker=2 srcAlive=4/4 px=1691626947 == lap1
        LOBBY canvas=0 glLive=1/4  texLive=0 winLive=0{}                         kids=2 dom=36 handle=null
…
lap 10  GAME  canvas=1 glLive=2/12 texLive=1 winLive=2{"pointerup":1,"resize":1} kids=2 dom=29 ticker=2 srcAlive=4/4 px=1691626947 == lap1
        LOBBY canvas=0 glLive=1/12 texLive=0 winLive=0{}                         kids=2 dom=36 handle=null

all ten laps pixel-identical to lap 1: true
```

And the same ten laps against the **built site**, which also carries step 05's session invariant:

```
lap  1  GAME  canvas=1 glLive=2/3  texLive=1 winLive=2{"pointerup":1,"resize":1} kids=2 dom=48 ticker=2 uids=[3,4,5,6] px=1691626947
        LOBBY canvas=0 glLive=1    texLive=0 winLive=0                           kids=2 dom=55 handle=null
…
lap 10  GAME  canvas=1 glLive=2/12 texLive=1 winLive=2{"pointerup":1,"resize":1} kids=2 dom=48 ticker=2 uids=[3,4,5,6] px=1691626947
        LOBBY canvas=0 glLive=1    texLive=0 winLive=0                           kids=2 dom=55 handle=null

all ten pixel-identical: true   sprite tables identical: true   source uids stable: true
sessionOpens after 10 laps: 1
```

**Nothing grows.** Ticker listeners 2, every lap. Window listeners 2 on the game screen and **0** on
the lobby — every one removed. Live `<canvas>` 1 / 0. `#stage-root.children` **2**, step 05's
measured constant, unchanged. DOM nodes constant. GPU textures 1 / 0.

**And lap 10 renders identically to lap 1**, proven two ways: the measured sprite table is
byte-identical across all ten, and the canvas's own pixels (`toDataURL`, 107,418 bytes) hash to
**1691626947 on every lap on both servers**.

**WebGL contexts, reported in full.** 12 created over ten laps = 1 `isWebGLSupported` probe + 1
`getTestContext` probe + **10 renderers, one per entry**. Live at any moment: **2 on the game
screen, 1 on the lobby** — never growing. Every renderer context is released by
`app.destroy({ removeView: true })`; the one that survives is Pixi's own `getTestContext` capability
probe, created **once** at module load inside the renderer chunk, attached to no DOM element, and
held for the life of the page. It is the library's, not ours, it does not accumulate, and a visitor
who never opens a game still holds **zero**.

### D · The over-destroy failure — installed deliberately, and it did NOT behave as predicted

The step named the trap: *"destroying textures that belong to the shared asset cache blanks the
second entry."* One word was flipped — `textureSource: false` → `true` — and **lap 2 was not
blank.** Reported as it was, not as predicted.

```
WITH THE BUG  (textureSource: true)
lap 1  px=1691626947  uids=[3,4,5,6]      destroyed=[false,false,false,false]
lap 2  px=1691626947  uids=[9,10,11,12]   destroyed=[false,false,false,false]
lap 3  px=1691626947  uids=[14,15,16,17]  destroyed=[false,false,false,false]
lap 4  px=1691626947  uids=[19,20,21,22]  destroyed=[false,false,false,false]

CORRECT  (textureSource: false)
lap 1  px=1691626947  uids=[3,4,5,6]
lap 2  px=1691626947  uids=[3,4,5,6]
lap 3  px=1691626947  uids=[3,4,5,6]
lap 4  px=1691626947  uids=[3,4,5,6]
```

**On Pixi 8.20.1 the over-destroy is worse than the predicted failure, because it is invisible.**
Destroying a cached `TextureSource` evicts it from the cache, and the next `Assets.load` silently
re-fetches and re-decodes it. The picture is pixel-identical, the pixel hash is identical, every
counter in test C reads the same, and a screenshot comparison passes. The only thing that changes is
that **all four images are decoded again on every single entry**.

Finding the instrument for it took two goes, which is the part worth keeping. `destroyed` was the
obvious thing to check and it reads **`false` in both cases** — because the source was not left
destroyed, it was destroyed and **replaced**. Pixi's per-object `uid` is what separates "the same
decoded image came back" from "a new one was made", and it is now in `stats()` with that comment
beside it.

The measured contrast is `uids=[3,4,5,6]` on every lap versus a fresh set every lap. The bug was
removed; the ten-lap output above is the restored code.

### E · Navigate away mid-load, under real throttling

A temporary 1500 ms delay was added to the dev middleware (`RFS_SLOW_ASSETS`, since removed) so the
window is wide and deterministic rather than a race:

```
$ curl -w "%{http_code} in %{time_total}s" /games/dragon-run/assets/manifest.json
200 in 1.510875s
```

**Leaving before the pack lands** — nothing is created, so nothing can leak:

```
left after    0ms ->  +2.5s: canvas=0 gameRoot=false window.game=null errBox=false glLive=0/0 texLive=0 winLive=0{} kids=2 dom=38
left after   50ms ->  +2.5s: canvas=0 gameRoot=false window.game=null errBox=false glLive=0/0 texLive=0 winLive=0{} kids=2 dom=38
left after  200ms ->  +2.5s: canvas=0 gameRoot=false window.game=null errBox=false glLive=0/0 texLive=0 winLive=0{} kids=2 dom=38
left after  700ms ->  +2.5s: canvas=0 gameRoot=false window.game=null errBox=false glLive=0/0 texLive=0 winLive=0{} kids=2 dom=38
left after 1400ms ->  +2.5s: canvas=0 gameRoot=false window.game=null errBox=false glLive=0/0 texLive=0 winLive=0{} kids=2 dom=38
```

`glMade=0` — the renderer was never even created, because `createGameScene` only runs after the pack
resolves.

**Leaving after the pack lands, while the renderer is booting** — the case the `scene.destroy()`
line exists for. `during` shows the renderer genuinely alive at the moment of leaving:

```
left after 1600ms | during: canvas=1 glLive=2/3 root=true
                 | +4.0s : canvas=0 root=false handle=null glLive=1/3 texLive=0 winLive=0{} kids=2 dom=38
left after 1800ms | during: canvas=1 glLive=2/4 root=true
                 | +4.0s : canvas=0 root=false handle=null glLive=1/4 texLive=0 winLive=0{} kids=2 dom=38
left after 2200ms | during: canvas=1 glLive=2/5 root=true
                 | +4.0s : canvas=0 root=false handle=null glLive=1/5 texLive=0 winLive=0{} kids=2 dom=38
left after 3000ms | during: canvas=1 glLive=2/6 root=true
                 | +4.0s : canvas=0 root=false handle=null glLive=1/6 texLive=0 winLive=0{} kids=2 dom=38
```

**Watched failing.** `scene.destroy()` replaced by a bare `return`, same five aborts:

```
WITH THE BUG — back on the lobby each time
  abort 1:  glLive=2/3  canvasElements=0  winLive=2{"pointerup":1,"resize":1}  texLive=1
  abort 2:  glLive=2/4  canvasElements=0  winLive=2{"pointerup":1,"resize":1}  texLive=1
  abort 3:  glLive=2/5  canvasElements=0  winLive=2{"pointerup":1,"resize":1}  texLive=1
  abort 4:  glLive=2/6  canvasElements=0  winLive=2{"pointerup":1,"resize":1}  texLive=1
  abort 5:  glLive=2/7  canvasElements=0  winLive=2{"pointerup":1,"resize":1}  texLive=6

CORRECT — same five aborts
  abort 1:  glLive=1/3  canvasElements=0  winLive=0{}  texLive=0
  abort 2:  glLive=1/4  canvasElements=0  winLive=0{}  texLive=0
  abort 3:  glLive=1/5  canvasElements=0  winLive=0{}  texLive=0
  abort 4:  glLive=1/6  canvasElements=0  winLive=0{}  texLive=0
  abort 5:  glLive=1/7  canvasElements=0  winLive=0{}  texLive=0
```

The bug leaves the **lobby** holding a live WebGL context and two live `window` listeners that
belong to a screen the player left. **Stated honestly: it plateaus at 2 rather than climbing to 6**,
because the abandoned contexts are unreferenced and the browser reclaims some of them on its own
schedule — four of the five showed `isContextLost() === true` by the time it was read. That is
exactly why leaving it to the garbage collector is not a teardown strategy: the leak is real, and
whether you *see* it is up to timing.

### F · Ten laps against an unknown id

```
lap  1  GAME  err=true canvas=0 glLive=1/6 texLive=0 winLive=0{} kids=2 dom=31 scene=null
        LOBBY canvas=0 glLive=1   texLive=0 winLive=0   kids=2 dom=36 handle=null
lap  2  GAME  err=true canvas=0 glLive=1/6 texLive=0 winLive=0{} kids=2 dom=31 scene=null
…
lap 10  GAME  err=true canvas=0 glLive=1/6 texLive=0 winLive=0{} kids=2 dom=31 scene=null
        LOBBY canvas=0 glLive=1   texLive=0 winLive=0   kids=2 dom=36 handle=null
```

`glMade` is **6 on lap 1 and still 6 on lap 10** — a bad id creates no renderer at all, because
`createGameScene` is never reached. The failed state tears down exactly as cleanly as the good one:
every counter constant, the lobby clean, the error box gone.

On screen (dev server):

> **Could not load "this-game-does-not-exist"**
> No asset pack was found at /games/this-game-does-not-exist/assets/manifest.json.
> assets: /games/this-game-does-not-exist/assets/manifest.json returned HTTP 404.

**A real asymmetry worth knowing about.** On the **built site** the same URL returns **200 +
index.html**, not a 404 — `vite preview` applies the SPA fallback under `/games/` too. The failure
is still loud, via step 01's other message:

> assets: … returned HTML, not JSON — the file is almost certainly missing. The dev server and the
> built site both answer an unknown path with index.html and HTTP 200, so a typo in a filename looks
> like success.

Both paths fail loudly and both name the id. That the client survives the second one at all is step
01's finding paying off three steps later. **Production hosting must not SPA-fallback under
`/games/` — raised as owner debt item 14**, and it pairs with step 05's item 12 (production *must*
fallback for routes). Those are two opposite rules on two path prefixes.

No redirect, no retry, no designed error page. `textContent`, never `innerHTML`.

### G · Build, lint, and the tier rule

```
$ pnpm -r build
BUILD EXIT=0

$ pnpm lint
$ eslint .
LINT EXIT=0
```

**No new lint exception, and the deny-by-default rule still bites.** Verified by writing a real code
import from `games/` into `GameScene.ts`:

```
  1:1  error  '../../../games/dragon-run/src/index' import is restricted from being used by a
              pattern. Tier violation: nothing may import a game (Tier 3)…  no-restricted-imports
✖ 1 problem (1 error, 0 warnings)
```

Removed; lint back to 0. **The game's art is loaded as DATA by manifest id over HTTP** —
`/games/<id>/assets/manifest.json` is a URL segment, not a module specifier — so no exception was
needed and none was added. `eslint.config.js` was not touched.

### H · Still true from earlier steps

```
sessionOpens after ten laps:            1        (step 05's invariant; the game screen opens none)
#stage-root.children:                   2        constant, every lap, both servers
lobby reserved regions:                 7
  middle                                          x=   0 y= 66 1180×648
  heroColumn — MOST POPULAR, reserved             x=  32 y=126  380×560
  tileSlot 1                                      x= 432 y=126  348×270
  tileSlot 2                                      x= 800 y=126  348×270
  tileSlot 3                                      x= 432 y=416  348×270
  tileSlot 4                                      x= 800 y=416  348×270
  bottomBar — reserved, empty in v1               x=   0 y=714 1180×86

?debug=layout outlines:                 7 outlined
every rectangle identical on vs off:    true
outline elements with ?debug removed:   0

[debug] layout outlines on — 7 regions, band gap 20px throughout.
        grid right 1148 == content right, grid bottom 686 == hero bottom 686.
[debug] region sizes: all 7 regions agree with their art (…).

$ .venv/bin/python tools/assetgen/verify.py
PASS — non-text assets pixel-identical; text assets within their envelopes.
EXIT=0                                           (this step touched no art)
```

The console during a full lap contains **no errors and no warnings** from this code — only Vite's
HMR chatter, Chrome's slow-network font notice, and the two `[debug]` lines above.

A real mouse click on the tile boots the shell, and `home` comes back:

```
before   url=/dragon-run  route=game   homeEnabled=true   canvas=1
after    url=/            route=lobby  homeEnabled=false  canvas=0  tiles=1  window.game=null
sessionOpens=1
```

### The new boot-time guard, watched failing

`bar.bg`'s height changed **in the manifest only** — no code touched, no rebuild:

```
layout: GAME_BOTTOM_BAR_HEIGHT has gone stale against the manifest.
  core/layout.ts says = 78
  'bar.bg' really is  = 86
  Two positions depend on it: the bar sits at y 722 (should be 714),
  and the win box is centred in the bar at y 761 (should be 757).
  The bar art changed height. Update GAME_BOTTOM_BAR_HEIGHT to the second number.
```

Manifest restored; `git status` clean on it.

---

## 4 · Two questions this step made live. REPORTED, NOT RESOLVED

### a) The bitmap font — **step 06 is the step, not step 08**

`docs/decisions.md` parks the tabular-digit `xadvance` question for *"whichever step first renders
with these files — currently step 08."* `PRESS SPIN TO PLAY` is drawn with **`BitmapText` from
`poppins-bold-64.fnt`**, so **that step is this one**, and the parked entry's "step 08" wants
updating to "step 06".

Why the `.fnt` and not a canvas `Text`: the manifest's own `bitmapfont.bold` entry says
`use: "Pixi — numbers, labels, every counter"`. Choosing a different type stack for the shell than
step 21's counters will use, on a step whose job is to find out what the shell costs, would have
made both measurements meaner.

**The measurement, and what it does and does not touch:**

```
file            client/public/assets/v1/fonts/poppins-bold-64.fnt
sha256          a87dab5c4e235168…          git status: clean — not touched this step
fonts.py        NOT re-run

PRESS SPIN TO PLAY — digits used: NONE
advances used   ' '14  A47  E35  I19  L31  N48  O50  P40  R42  S39  T38  Y43
sum at 64px     632px   ->  at fontSize 20: 197.5px     measured on screen: 198px

TABULAR DIGITS in the committed file: xadvance = 43 for all ten (the LINUX value).
The macOS regeneration produced 44. That is the parked question.
```

**So: this step renders from the disputed file, but not from the disputed number.** The message
contains no digits, so the 43-vs-44 difference changes nothing visible today — and the predicted
198px landing within half a pixel of the `.fnt`'s own advances confirms the metrics are genuinely
driving layout, which is what makes the question real for step 21's counters. **The ruling stays the
owner's.** `fonts.py` was not re-run; the standing rule is that regenerating it is a layout change
requiring review.

### b) The unknown game id

Step 05 deliberately did not validate ids, on the grounds that nothing could resolve one. That
changed here, and the owner's ruling (fail loudly and visibly, no redirect, no retry, no designed
page, and tear down cleanly) is implemented and measured in test F. **Reported, not extended**: the
built-site 200-instead-of-404 asymmetry above is the part that needs the owner's decision, because
the fix is a hosting rule, not client code.

---

## What to run, and what to try breaking

```bash
pnpm -r build
```

```bash
pnpm platform
```

```bash
pnpm dev
```

Open **http://localhost:5173/** and click the Dragon Run tile.

### 1. The step itself

You should get: the background, the gold reel frame with an **empty** middle, the dark bottom bar,
and the win box reading `PRESS SPIN TO PLAY`. Nothing inside the frame; nothing in the bar is a
control (its pixels are one flat colour — there are no buttons drawn in it to mistake for one).
Press `home`. Go back in. Do it a lot.

```js
window.game.measure()   // the four sprites, where they actually are
window.game.stats()     // ticker listeners, the shared sources, and their uids
window.sessionOpens()   // must stay 1, however many laps
```

### 2. Break the teardown — the thing this step is graded on

In `client/src/game/GameScene.ts`, change `textureSource: false` to `true`. Enter, leave, enter.
**The screen will look perfect.** Then watch what actually happened:

```js
window.game.stats().sharedSources.map(s => s.uid)   // [3,4,5,6] correct; a new set every lap = the bug
```

That is the point of the test: the failure the step predicted (a blank second entry) is not what
Pixi 8 does, and the real one is invisible to every counter *and* to a screenshot. Put it back.

### 3. Break the mid-load abort

In `client/src/game/GameScreen.ts`, delete the `scene.destroy()` in `#boot`'s
`if (this.#host !== host)` branch. To make the window wide enough to hit by hand, put the throttle
back temporarily (the step doc's test E shows exactly where). Enter a game and press `home` about
two seconds later, five times, then on the lobby:

```js
document.querySelectorAll('canvas').length   // 0 either way — the canvas is not the leak
```

The leak is a WebGL context and a `resize` listener belonging to a screen you already left. Browsers
cap live contexts around 16.

### 4. Break the layout guard

In `client/public/assets/manifest.json`, change `bar.bg`'s `h` from 78 to 86 and reload — **no
rebuild.** The page must refuse to start and name both positions that depend on it. This is the
scenario it exists for: art can change without the bundle changing.

### 5. Make up a game

`http://localhost:5173/anything-you-like`. You should get a readable message naming exactly that
string and the file that was looked for, and a console error. Then press `home` — it must come back
to a clean lobby. Do that ten times and check nothing accumulates.

### 6. MUST STAY WORKING

```bash
pnpm --filter @rfs/client build && ls client/dist/assets/*.js | wc -l
```

Then open the built site and watch the network panel: `/` must fetch **two** JS files and no
renderer. Also:

```bash
ls client/dist/games/dragon-run/          # must contain ONLY assets/ — never math/
```

```bash
.venv/bin/python tools/assetgen/verify.py     # still PASS; this step touched no art
```

And `/?debug=layout` — seven outlined regions, nothing moves when you take the outlines off.

---

## Outstanding — owed by the owner's session, not this one

Items 1–12 are unchanged from steps 03, 04 and 05 and **none of those files were edited**.

1. **`docs/ART-BRIEF.md`** — horizontal padding **16 → 32**.
2. **`docs/ART-BRIEF.md`** — tile **348 × 270** (@2x **696 × 540**).
3. **`docs/ART-BRIEF.md`** — the three source faces as declared inputs, with provenance.
4. **`ERRATA-design-brief.md`** — §1.2's "230px wide column" → **380 × 560**.
5. **`ARCHITECTURE.md` §6.1** — the lobby bar (86) and the game bar (78) are different bars.
   *`core/layout.ts` now names them separately, eleven lines apart, so the code can no longer conflate
   them — but the document still describes one bottom bar.*
6. **`ARCHITECTURE.md`** — the reproducibility primitive is **pixel identity, not byte identity**.
7. **`ARCHITECTURE.md` §12** — a §12.0 for the platform contracts.
8. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
9. **`eslint.config.js`'s header predicts a step-05 exception** that neither step 05 nor step 06
   needed. Step 06 confirms the correction: loading a game's **art as data over HTTP** needs no
   exception, and the registry that will need one belongs to whichever step first imports a game's
   **code module**.
10. **`ARCHITECTURE.md` §6** — a §6.5 for the screen lifecycle.
11. **`?debug=layout` does not survive a navigation.** Unchanged, and now slightly more visible: the
    game screen has no outlines either way, so the only way to audit the lobby's regions is still a
    hard load.
12. **Production hosting needs the SPA fallback** so `/dragon-run` serves `index.html`.

### Raised by this step

13. **`ARCHITECTURE.md` §13, the step-03 row** needs a footnote. Its done-when reads *"the built
    bundle contains **no Pixi chunks at all**"*, which step 06 necessarily ends. The promise that
    survives is §6.1's: a visitor who never opens a game downloads no game engine. Both forms are
    measured in test B above. This supersedes a **measured** claim, which is why it is worth a
    footnote rather than a silent edit.
14. **Production hosting must NOT SPA-fallback under `/games/`** — the exact opposite of item 12,
    on a different path prefix. Measured on `vite preview`: an unknown pack returns 200 +
    `index.html` instead of 404. The client survives it (step 01's HTML-not-JSON message), but a
    real 404 is the honest answer and the dev server already gives one. Two rules, two prefixes,
    and they need writing down together before step 24's deploy shape.
15. **`ARCHITECTURE.md`'s repository tree gives the game screen no folder.** `client/src/game/` was
    created because the thing now exists and step 05 explicitly declined to name a folder after
    something that did not. The tree lists `src/lobby/` and `src/router/` and nothing for this.
    Placement call, not a rule — raised rather than decided by adding one quietly.
16. **`client/src/scaffold-rectangle.ts` is still present and still unimported.** Step 03's doc
    scheduled it to die at step 05 ("keeps its own schedule and dies at step 05"); step 05 did not
    delete it. It costs no bytes — an unimported module is not in the bundle — and deleting another
    step's file was not this step's to do. It is now genuinely superseded: `GameScene.ts` is the
    worked reference for constructing a Pixi display object and adding it to the stage.

---

## Not done here, deliberately

No scale-to-fit, no letterbox, no rectangle consolidation — **step 07**, and `core/app.ts`'s scaling
behaviour was read and left exactly as step 01 wrote it (renderer sized to `window.innerWidth` /
`innerHeight`, resolution re-read from `devicePixelRatio` on resize, no debounce). The game screen is
pinned at 1180 × 800 and **clips** in a narrow window, the same honest partial state as step 01's
rectangle, step 02's bar and step 03's lobby. No `TopBarPixiView` — the DOM bar still outlives every
screen (step 08). No symbols, no 3×5 grid, no masked container, no sprite pool, no symbol atlas —
and `loadGamePack` deliberately loads **no atlas at all**, so asking for `symbol.pic1` throws a
message naming the atlas it is in (step 13). No spin/stop/auto/turbo buttons and no button behaviour
(15, 17, 18). No `SlotModel`, no config fetch, no `/slot/*` endpoint (11, 12). No maths, no paylines,
no payline overlay (09, 10, 19). No state machine (17). No money formatting or counters (21) — the
win box's type size is a literal that has been measured to fit rather than one `fitText` guarantees.
No `games/dragon-run/manifest.json`; it still does not exist. No registry and no tier-lint exception.
No changes to `services/platform` or `packages/contracts`.

Step 07 is the layout config. We do not start it now.
