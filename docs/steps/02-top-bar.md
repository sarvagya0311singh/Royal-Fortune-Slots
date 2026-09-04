# Step 02 — The top bar

**Goal (ARCHITECTURE §13, §6.3):** `TopBarModel` + `TopBarController` + `TopBarDomView`,
standing alone on the lobby page.
**Done when:** balance and level render from the model; `home` is disabled because the route
says so, not a flag.

Everything below was watched succeed **and** watched fail before this doc was written.

---

## What was built

The 1180 × 66 bar, in DOM, driven by a model it does not own. Seven new files, 856 lines
including comments — the count is high because this one step produces the *first* instance of
four separate project rules: the first coordinate, the first formatted number, the first asset
loaded by id, and the first font.

The bar is complete even where the behaviour is not. `profile`, `store` and `menu` are drawn,
positioned, focusable, keyboard-operable and log a click. That is what "inert is a state you
build" means (§6.3).

### New files — one line each

**`client/src/core/layout.ts`** (67) — Tier 1. **The only place a coordinate lives.** Today:
the bar's 1180 × 66 and one anchor position per element. Later: step 07 grows it into the full
1180 × 800 rectangle set plus scale-to-fit. It is kernel rather than part of the bar because
step 08's Pixi view reads these same numbers — one set of coordinates is what stops the two
bars drifting apart between screens.

**`client/src/core/money.ts`** (40) — Tier 1. `formatCoins` only. Later: step 21 adds
`fitText`, tabular figures and the counters, all calling through here. Kernel because the
balance, the bet value and the win box must print a number the same way (§9.5); a formatter
inside any one of them would be three formatters within two steps.

**`client/src/core/assets.ts`** (208) — Tier 1, **renderer-agnostic**. Today: reads the
manifest, picks the density lane, and answers `frameFor(id)` with a frame rectangle. Later:
step 13 replaces it with the real loader. It returns rectangles and not CSS precisely so the
Pixi view at step 08 can read the same manifest without importing a line of DOM code.

**`client/src/ui/domAssets.ts`** (77) — shared UI. Today: `spriteStyle(id)` → CSS, and
`installFonts()` via the FontFace API. Later: the lobby (step 03) uses the same two functions.
It is in `ui/` and not `core/` because everything in it is CSS and DOM APIs.

**`client/src/ui/topbar/TopBarModel.ts`** (135) — five facts and a change notification. Later:
the balance is written by server payloads, `level`/`xp`/`xpToNext` by the `levelUp` event
(§9.7), the route by the router — all writes to fields that already exist. It knows nothing
about pixels.

**`client/src/ui/topbar/TopBarController.ts`** (94) — clicks in, model changes out. Holds the
three-line `TopBarView` interface §6.3 names, and `TopBarIntents`, which is what the view is
actually handed.

**`client/src/ui/topbar/TopBarDomView.ts`** (235) — the bar in DOM, and the only file that
knows about CSS or derives anything.

### Changes to existing files

- **`client/index.html`** — `#stage-root` gains `position: relative`, and `#top-bar` gets
  `z-index: 1`. Without the first, the bar's absolute positioning would escape to the document
  and the coordinates would mean nothing; without the second it would render underneath the
  Pixi canvas and be invisible.
- **`client/src/main.ts`** — now loads the manifest and fonts before booting, then builds
  model → controller → view. Also installs the `window.topBar` debug handle. Nothing from step
  01 was removed: `createApp` and the scaffold rectangle still run, which is the §6.1 debt
  below.

**`client/src/core/app.ts` was not touched.** Making the canvas fill a sized element rather
than the window is step 07's job.

---

## The three ideas this step exists to teach

### 1. The model is separated from the view before there are two views

At step 08 a Pixi view is added for the game screen and **the model and controller must not
change**. That is the test of whether the split is drawn in the right place. Two things make it
likely to hold: the model stores facts and knows nothing about pixels, and the view is handed
a `TopBarIntents` interface — four method names — rather than the controller class.

### 2. Derived values are derived, never stored

Two places, same rule:

- **`homeEnabled` is a getter**, `route !== 'lobby'`. There is deliberately nothing to assign,
  so no code path exists that could set the button's state without setting the route.
- **The level percentage is not in the model at all** (§9.7). The model holds `level`, `xp`,
  `xpToNext`; the fill width and the `66% TO LEVEL 5` caption are both computed in the view.
  A later `1,320 / 2,000 XP` readout needs no model change.

### 3. Every coordinate and every type size was measured, not guessed

The mock was decoded with a pure-stdlib Python PNG decoder (no Pillow on this machine) and each
element's column run measured. Reading the rendered DOM back afterwards:

| Element | Mock | Rendered |
|---|---|---|
| `topbar.home` | x 18–61, y 11–54 | x 18, y 11, 44 × 44 |
| `topbar.profile.ring` | x 70–137 | x 70, y −1, 68 × 68 |
| `topbar.coin` | x 143–176 | x 143, 34 × 34 |
| `topbar.balancePill` | x 136–386, y 7–58 | x 136, y 7, 250 × 52 |
| `topbar.store` | x 490–689, y 7–58 | x 490, y 7, 200 × 52 |
| `topbar.levelBadge` | x 738–781 | x 738, y 11, 44 × 44 |
| level fill | x 790–921 (**132px**) | x 790, clip **132px** |
| `topbar.menu` | x 1118–1161 | x 1118, y 11, 44 × 44 |

The profile ring is 68px in a 66px bar, so it overflows 1px top and bottom. That is what the
mock shows, not a mistake.

Type sizes came from the mock's ink **widths** solved back through real Poppins metrics —
balance 20px, STORE 18px, caption 10px, no letter-spacing. Measuring the ink *height* instead
gives the wrong answer: the mock's text carries a glow that inflated the balance to a suggested
25px, which is 25% too big. Rendered STORE spans 575.3–632.7 against the mock's 576–633.

---

## @2x — why it is here and not at step 13

Step 13 builds the **Pixi** loader for the game screen. It will never touch the DOM sprite
helper, so deferring this would have meant the bar stayed soft for the rest of the project.

The two sheets are packed **independently** — `topbar.home` is at (892, 199) in `shell.json`
and at (1752, 510) in `shell@2x.json` — so you cannot point at the big sheet with the small
sheet's numbers. The lane is chosen once at load, and every frame carries the scale it was
measured in. One code path serves both:

```
background-size     = sheet size ÷ scale      → 1024px 512px for the @2x sheet
background-position = frame origin ÷ scale    → −876px −255px  (= 1752/2, 510/2)
element width/height = the manifest's logical size, unchanged
```

Measured in the browser at DPR 2: `shell@2x.png`, `background-size: 1024px 512px`,
`background-position: -876px -255px`. The standalone background picked up `topbar-bg@2x.png`
by the `name@2x.ext` convention — the single place in the client where a filename is derived
rather than read.

---

## Verification — raw output

```
########## FINAL: pnpm -r build ##########
EXIT CODE = 0
client build: dist/assets/Geometry-BnBtZe5G.js                  104.14 kB │ gzip: 31.75 kB
client build: ✓ built in 95ms
client build: Done

########## FINAL: pnpm lint ##########
$ eslint .
EXIT CODE = 0
```

**Driving the model live** (`window.topBar.model`, values read back from the DOM):

```
step                    text                                              fillPx  home.disabled
initial                 50,000,000 · STORE · 4 · 66% TO LEVEL 5           132     true
balance = 12_345_678    12,345,678 · STORE · 4 · 66% TO LEVEL 5           132     true
xp = 1900               12,345,678 · STORE · 4 · 95% TO LEVEL 5           190     true
route = 'game'          12,345,678 · STORE · 4 · 95% TO LEVEL 5           190     false
route = 'lobby'         12,345,678 · STORE · 4 · 95% TO LEVEL 5           190     true
```

Row 2: the balance changed and **nothing else did**. Row 3: `xp` moved the fill (132 → 190px,
which is 95% of the 200px track) and the caption **together**, and touched neither the balance
nor the badge. Rows 4–5: the route flips `home` both ways.

**Clicks:**

```
[topbar] profile pressed — inert in v1 (ARCHITECTURE §6.3)
[topbar] store pressed — inert in v1 (ARCHITECTURE §6.3)
[topbar] menu pressed — inert in v1 (ERRATA §1.8)
[topbar] home pressed — returns to the lobby once the router exists (step 05)
```

Pressing `home` **while disabled** logged nothing at all and threw nothing — ignored, per the
illegal-event rule (§10.2). The fourth line is `home` after `route = 'game'`.

**Fonts:** both faces report `status: "loaded"`, and `document.fonts.check('700 25px Poppins')`
is `true` — so the bar is really in Poppins, not silently in the fallback.

**Console:** on a fresh tab, only Vite's two HMR debug lines. No errors.

---

## What to run, and what to try breaking

```bash
pnpm install
```

```bash
pnpm --filter @rfs/client dev
```

Open http://localhost:5173/. The bar at the top; step 01's rectangle below it standing in for
the middle of the screen. Everything you need is on `window.topBar` in the console.

### 1. The balance, and why step 21 exists

```js
topBar.model.balance = 12345678      // only the number changes
topBar.model.balance = 100000000000000
```

**Expect** the second one — `100,000,000,000,000`, 19 characters — to **overflow the pill and
spill out of its right edge.** Measured: 213px of text, running from x 194.5 to x 407.5 in a
pill that ends at 386. It overhangs by 21.5px and it looks wrong.

**That is the correct behaviour today.** `fitText` is step 21, and §9.5 says the fix is to
*reduce the type*, never to widen the pill — nothing in this game stretches. This is the step
that makes step 21 obviously necessary rather than a line in a plan.

```js
topBar.model.balance = 1.5           // expect a THROW naming the rule
```

**Expect:**

```
TopBarModel.balance must be a finite integer, got 1.5.
Coins are whole integers (ARCHITECTURE §9.1).
```

— and, importantly, **the bar keeps working**: the balance still reads `50,000,000` and the
next `topBar.model.xp = …` still moves the fill. Coins are whole integers (§9.1), so a fraction
is a programmer error, and a pill quietly reading `1.5` would hide it.

> This throw moved during the step, and the move is worth knowing about. `formatCoins` threw on
> a fraction from the start, but that was too late: the model had already stored the bad value,
> so every *later* change to any unrelated field re-rendered, re-formatted it and threw again —
> one bad assignment wedged the entire bar, and the stack blamed whichever innocent setter ran
> next (`set xpToNext`, in the run that found it). The model now rejects the value before
> storing it. Found by testing the break test, not by designing it.

### 2. Break the derivation — the lesson of the step

In `client/src/ui/topbar/TopBarModel.ts`, replace the getter body:

```ts
get homeEnabled(): boolean {
  return false;                       // was: this.#route !== 'lobby'
}
```

Reload, then:

```js
topBar.model.route = 'game'
```

**Expect** the model's route to change — `topBar.model.route` reads `'game'` — while the button
**stays disabled**. Verified exactly that. Two things that must agree have stopped agreeing,
and nothing errored, which is the point: a stored flag fails *silently*. Put the getter back
and the button follows the route again.

### 3. Force the @1x sheet on a Retina screen

In `client/src/core/assets.ts`:

```ts
const scale = 1;                      // was: window.devicePixelRatio >= 2 ? 2 : 1
```

**Expect** the bar to go visibly **soft** — fuzzy icon edges and mushy gold pill borders,
clearest on the STORE pill and the coin. In devtools the sprites now read
`background-image: shell.png` with `background-size: 2048px 256px`, where they read
`shell@2x.png` at `1024px 512px` before. Same logical size, half the source pixels.

Honest caveat: I verified the *numbers* changed (`assetScale` 1, `shell.png`, natural sheet
size) but my screenshots are downscaled by the tooling, so I did not see the softening in my
own captures — you will see it on your display, which is exactly why this is your break test.

### 4. Ask for an id that is not in the manifest

In `TopBarDomView.ts` change `'topbar.home'` to `'topbar.hoem'`.

**Expect** a blank page and one error naming the id:

```
assets: unknown id 'topbar.hoem'. It is not in /assets/manifest.json.
Known ids: bar.betMinus, bar.betPlus, bar.betValue, bar.bg, bar.info, …
```

Never a missing sprite you have to notice. Then the sharper version — in `core/assets.ts`
change `MANIFEST_URL` to `/assets/manifest-typo.json`:

```
assets: /assets/manifest-typo.json returned HTML, not JSON — the file is almost
certainly missing. The dev server and the built site both answer an unknown path
with index.html and HTTP 200, so a typo in a filename looks like success.
```

That guard exists because of what step 01 measured. Confirm it yourself:
`curl -I http://localhost:5173/assets/manifest-typo.json` → **200**, `text/html`. Not a 404.

### 5. Move the XP and watch what does NOT move

```js
topBar.model.xp = 1900
```

**Expect** the fill to grow from 132px to 190px and the caption to read `95% TO LEVEL 5` —
**together, because both are derived from the same two numbers** — while the balance and the
badge do not flicker. Then:

```js
topBar.model.xpToNext = 0             // expect the fill EMPTY, not Infinity or NaN
topBar.model.level = 9                // badge 9, caption "…TO LEVEL 10"
topBar.model.xp = 99999               // expect the fill to CLAMP at the track, not overhang
```

Verified: `xpToNext = 0` gives `fill 0px` and `0% TO LEVEL 5`; `level = 9` gives badge `9` and
`95% TO LEVEL 10`; the overshoot clamps at `fill 200px` and `100% TO LEVEL 10`. The fill is the
one thing on the bar that is *allowed* to change width, and it still may not exceed its track.

### 6. This one must STAY WORKING — the coordinate rule

Open `client/src/core/layout.ts` and change one number:

```ts
menu: { x: 1140, y: 33 },   →   menu: { x: 1000, y: 33 },
```

**Expect the hamburger to move, and nothing else to.** Verified: the menu goes from x 1118 to
x 978 (centre 1000) and every other element's box is unchanged to the pixel. Then
`grep -rn 1140 client/src/` — the only hit is `layout.ts`, because positions exist in exactly
one file. At step 08 this same edit will move the hamburger on **both** bars.

And the companion, which must also stay working: change a *size* in
`client/public/assets/manifest.json` — say `topbar.menu` from `44` to `60` — and reload.
**Expect the element to resize without a single code change**, because sizes come from the
manifest and never from `layout.ts`. Verified: the hamburger became 60 × 60 and stayed centred
on x 1140 (left edge 1110), with `home` untouched at 44 × 44. Put both back afterwards.

---

## Known debt, stated plainly

**This page boots Pixi, and ARCHITECTURE §6.1 says the lobby must never do that.** A visitor
who never opens a game is supposed to download no renderer and no atlases. There is no router
until step 05, so there is only one page: the DOM bar sits at (0, 0) over step 01's Pixi
scaffold rectangle. This is a known, temporary violation, owed to step 05, where the two paths
separate and the lobby stops importing any of it. It is recorded in `docs/decisions.md` rather
than left to be discovered.

**Two smaller ones.** The bar is pinned at (0, 0) and clips below 1180px of window width —
centring the stage with letterboxing is step 07. And disabled `home` is a CSS filter on the
real art, standing in for a `topbar.home.disabled` frame that does not exist yet; when an
artist draws one this becomes an id swap.

---

## Not done here, deliberately

No `TopBarPixiView` (step 08 — the payoff, not the setup). No bitmap font usage; the two
`.fnt` files were not touched. No lobby content, no tiles, no reserved regions (step 03). No
router — `route` is a plain value you set by hand (step 05). No scale-to-fit, no letterbox, no
full layout config (step 07). No `fitText`, no counters, no rollup (step 21). No XP earning, no
`levels.json`, no level-up event (step 13+). No server (step 04). Nothing under `packages/`,
`services/` or `games/`.

Step 03 is the lobby. We do not start it now.
