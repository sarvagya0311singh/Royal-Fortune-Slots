# Step 01 — Client boots

**Goal (ARCHITECTURE §13):** Vite + TS + Pixi. One centred rectangle, crisp on high-DPI,
surviving a resize.
**Done when:** the rectangle stays centred and sharp at any window size.

Everything below was watched succeed *and* watched fail before this doc was written.

---

## What was built

The renderer, and nothing else. One `Application`, one canvas filling the window, one
rectangle in the middle of it. The rectangle is not the deliverable — it is the instrument
that proves the renderer booted, the ticker is running, the resize path works and the
high-DPI settings are right. **It gets deleted at step 05.**

Four new files, 205 lines including comments. There is no state, no layout system, no
loader, no router and no game.

### New files — one line each

- **`client/index.html`** (41 lines) — Vite's entry document, and the only HTML document the
  site will ever have. Today: viewport meta, a reset that kills the body margin and page
  scrollbars so a full-window canvas has nothing to fight, a `#stage-root` div, and the one
  `<script type="module">` naming `main.ts`. Later: the lobby DOM (§6.1) and the game canvas
  (§6.2) both mount inside `#stage-root`. It is at the package root because Vite treats the
  HTML file as the **build entry**, not an asset — move it into `src/` and there is no build.

- **`client/src/main.ts`** (32 lines) — the browser entry point, the only module `index.html`
  names. Today: find the mount, `await createApp()`, add the rectangle. Later: the router's
  front door (step 05), reading the URL and mounting either the lobby or a game. It exists
  separately from `core/app.ts` for one reason that arrives at step 05 — **this file must be
  able to *not* load Pixi**, which is what keeps the renderer off the lobby path (§6.1). If
  the boot were inline here, that would be impossible.

- **`client/src/core/app.ts`** (75 lines) — Tier 1 kernel; the file §6.1 names by hand.
  Creates the one `Application` the whole site shares, configures it for high-DPI, and owns
  the single resize handler. Later: unchanged in shape — the game shell (step 06) and the
  layout system (step 07) build on this same `Application`. It is kernel because every
  screen shares one renderer, and it names no game.

- **`client/src/scaffold-rectangle.ts`** (57 lines) — **temporary; delete at step 05.** Draws
  the rectangle and re-centres it on resize. It sits *outside* `core/` deliberately, and the
  reason is the two rules it breaks: CLAUDE.md says no coordinate appears anywhere except
  `core/layout.ts`, and nothing an artist will draw is ever a `Graphics` call. Both are true
  of this file. Neither matters, because nobody will draw this rectangle and it does not
  survive — but both *would* matter inside the kernel. Keeping the throwaway out of `core/`
  keeps both rules literally true of every permanent file, and makes the deletion one file
  plus one import line.

**No `vite.config.ts`.** Every default is already right: root = the package dir, entry =
`index.html`, `publicDir` = `public/`, `outDir` = `dist/`. A config restating defaults is
noise. One arrives when step 07 has a real reason for it.

### Changes to existing files

- **`client/tsconfig.json` — rewritten.** It was library-shaped (`rootDir`/`outDir`, and
  `declaration: true` inherited from the base), which is wrong for an app: nothing imports
  the client's types, and it is **esbuild, not tsc, that emits the JavaScript**. Now
  `noEmit: true` and `declaration: false` — tsc's whole job here is to be the type checker.
  Two additions that are not cosmetic:
  - `lib: ["ES2022", "DOM", "DOM.Iterable"]`. **Without this the step does not compile at
    all.** `tsconfig.base.json` sets no `lib`, so the default for `target: ES2022` is the
    ES2022 library and *no DOM whatsoever* — `window`, `document` and `HTMLElement` are all
    unknown. It goes in the client and not the base because the services are Node and must
    not silently inherit browser globals.
  - `isolatedModules: true`. Guards the direction the type check cannot: esbuild transpiles
    one file at a time and cannot see across modules, so this rejects the constructs that
    need whole-program knowledge instead of letting tsc pass code esbuild would emit wrongly.

  The annotations inside `compilerOptions` are real JSONC comments rather than the
  `"// key": "..."` pattern `tsconfig.base.json` uses. That pattern only works at the top
  level — inside `compilerOptions` tsc rejects an unknown key with **TS5025**, which is how
  the first build attempt failed.

- **`client/package.json`** — `build` changed from `tsc -p tsconfig.json` to
  **`tsc -p tsconfig.json && vite build`**, plus new `dev` and `preview` scripts, plus the
  two dependencies. The `&&` is the whole point: **a type error exits non-zero and Vite never
  runs.** What would have broken otherwise: `vite build` alone strips types with esbuild and
  never checks them, so a type error would have shipped silently. That is worse than having
  no check at all, so it was verified by planting one (below).

- **`client/src/core/index.ts`** — one comment line. It said "Empty now — the boot code
  arrives at step 01", which had just become false. It still `export {}`s, and that is
  honest: the client is an app, so nothing imports its kernel by package name — `main.ts`
  reaches `app.ts` by relative path. A barrel re-exporting the kernel would be a guess about
  an importer that does not exist.

- **`pnpm-lock.yaml`** — regenerated by `pnpm add`. Commit it.

### Dependencies added

| Package | Where | Why |
|---|---|---|
| `pixi.js@^8.20.1` | **`dependencies`** | Its code is imported by `src/` and ends up **inside the shipped bundle** — it is part of the product at runtime. |
| `vite@^8.2.2` | **`devDependencies`** | It *builds* the product; none of it reaches a browser. |

Both in `client/package.json`, not the root — the root holds only shared dev tooling
(`typescript`, `eslint`), which `client` already resolves through the ancestor `node_modules`
lookup. Neither replaces anything; there was no renderer and no bundler before.

**Pixi v8, not v7.** In v8 `Application` initialises asynchronously — `new Application()`
then `await app.init({...})` — where v7 took options in the constructor. `main.ts` uses
top-level await for it rather than wrapping it in an IIFE.

---

## The high-DPI part, which is the actual lesson

Three settings decide whether anything in this game ever looks sharp. All three were measured,
not assumed.

- **`resolution: window.devicePixelRatio`** — how many *real device pixels* back each logical
  pixel. At DPR 2 the canvas drawing buffer is twice the CSS size in each direction. Measured
  on a Retina display: window 1400 × 900 CSS, buffer **2800 × 1800**, ratio exactly 2.
- **`autoDensity: true`** — keeps the canvas *element's* CSS size at the logical size while
  the buffer stays `resolution×` larger. Without it the element itself lays out at buffer
  size and overflows the window.
- **One hand-written resize handler**, calling `renderer.resize(w, h, devicePixelRatio)` —
  not Pixi's `resizeTo: window` option. `resizeTo` covers width and height but **never
  re-reads `devicePixelRatio`**, and *browser zoom changes devicePixelRatio*. A resolution
  captured once at boot therefore goes stale the moment you zoom, and the picture softens
  even though the first paint was sharp. The third argument is what prevents that.

The rectangle is also positioned on **rounded** whole pixels. An odd-width window puts the
centre on a half pixel, and a 4px stroke straddling a half pixel is drawn across two pixel
columns at half strength each — a soft edge that has nothing to do with device pixel ratio.
Rounding means the *only* thing that can blur this rectangle is the resolution setting, which
is what makes break test 2 below a clean experiment rather than a confounded one.

---

## `client/public/` → the site root: confirmed, plus two traps

This is the assumption the whole asset placement rests on, so it was measured on both the dev
server and the built site rather than asserted.

```
/assets/v1/shell.png     dev → HTTP 200  image/png  195,751 bytes
/assets/v1/shell.png  preview → HTTP 200  image/png  195,751 bytes
on disk: client/public/assets/v1/shell.png            195,751 bytes
```

Byte-identical, both servers. **`client/public/X` is served at `/X`. Confirmed.** Nothing is
loaded yet — the loader is step 13.

Two things found while checking, both of which will bite step 13 if forgotten:

1. **A missing asset returns `200` and the HTML page, not `404`.** That is Vite's SPA
   fallback, on both the dev server and the built site. `/assets/v1/nope.png` → `200
   text/html`. The loader must not treat "did the request succeed?" as "does the asset
   exist?".
2. **`/public/assets/...` works in dev and breaks in production.** The dev server also serves
   the project directory, so `/public/assets/v1/shell.png` returns the PNG locally — but in
   the built site the same URL returns the HTML fallback, because `public/` is the directory
   whose *contents* become the root. Never write `/public/` in a URL.

One thing to keep an eye on, not a problem yet: Vite's bundled chunks also land in
`dist/assets/`, so the built output has hashed `.js` files sitting beside the copied
`assets/v1/` tree. No collision today (Vite's filenames are content-hashed) and nothing to
fix, but it is why `dist/assets/` looks like two things mixed together.

---

## Verification — raw output

```
########## pnpm -r build ##########
EXIT CODE = 0
client build: dist/assets/RenderTargetSystem-m0QiHY3a.js         76.67 kB │ gzip: 21.80 kB
client build: dist/assets/CanvasRenderer-B5PH-i6B.js             88.41 kB │ gzip: 27.76 kB
client build: dist/assets/Geometry-BnBtZe5G.js                  104.14 kB │ gzip: 31.75 kB
client build: ✓ built in 94ms
client build: Done

########## pnpm lint ##########
$ eslint .
EXIT CODE = 0
```

**Does the type check actually run?** Planted `const n: number = "not a number";` in
`main.ts`:

```
$ tsc -p tsconfig.json && vite build
src/main.ts(35,7): error TS2322: Type 'string' is not assignable to type 'number'.
[ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL] @rfs/client@0.0.0 build
Exit status 2
```

Exit 2, and **Vite never ran** — no bundler output at all. That is the `&&` doing its job.

**Measured in the browser** (dev server, Retina, DPR 2):

| | window CSS | canvas CSS | drawing buffer | ratio |
|---|---|---|---|---|
| as built | 1400 × 900 | 1400 × 900 | 2800 × 1800 | **2** |
| DPR forced 2 → 4 | 1600 × 380 | 1600 × 380 | 6400 × 1520 | **4** |
| `resolution: 1` (broken) | 800 × 500 | 800 × 500 | 800 × 500 | 1 |
| `autoDensity: false` (broken) | 800 × 500 | *(none set)* | 1600 × 1000 | — |

The second row is the browser-zoom case, and it is the one `resizeTo: window` would have got
wrong. Canvas fills the window exactly at every size tested; no page scroll; console shows
only Vite's two HMR debug lines and **no errors**.

**Centring** was confirmed visually at 320 × 700, 800 × 500, 1400 × 900 and 1600 × 380,
including live resizes with no reload. Stated precisely: what is *measured* is that the canvas
equals the window at every size; centring itself is one unbranched line
(`Math.round(app.screen.width / 2)`) on the renderer's own `resize` event, checked by eye
against those four shapes.

**Booting at zero size recovers on its own.** Found by accident in a browser tab whose
`window.innerWidth` was 0: the renderer is created 0 x 0 and nothing is visible, and then the
first real resize brings it to 900 x 600 CSS / 1800 x 1200 buffer with the rectangle centred.
No clamp or guard was added, because none is needed — the resize handler is the recovery path.

**Step 00's guarantee still holds.** The same `import '@game/dragon-run'` fails in `core/` and
passes in `main.ts` — see break test 4.

---

## What to run, and what to try breaking

```bash
pnpm install
```

```bash
pnpm --filter @rfs/client dev
```

Open http://localhost:5173/. One gold-edged navy rectangle, dead centre. Resize the window
from very wide to very narrow — it stays centred. Zoom the browser to 200% and look hard at
the gold stroke: still a clean, hard edge.

### 1. Remove the high-DPI settings — the point of the step

In `client/src/core/app.ts`, change `resolution: currentResolution()` to `resolution: 1`
(and the same in the resize handler, or it will snap back on your first resize). Reload.

**Expect:** the rectangle goes **soft** — a fuzzy gold stroke instead of a hard edge, most
obvious at 200% zoom. It is still centred and still the right size; only the sharpness
changes. In devtools the canvas `width` attribute now equals its CSS width instead of double
it. Put it back and the edge snaps clean again.

Then try `autoDensity: false` instead, with `resolution` restored.

**Expect:** something much more violent — the canvas gets no CSS size at all, so it lays out
at its buffer size (1600 × 1000 inside an 800 × 500 window) and you see only the **top-left
corner of the rectangle, in the bottom-right of the window**. That is the difference between
the two settings: `resolution` decides how many pixels are drawn, `autoDensity` decides how
big the element pretending to hold them is.

### 2. Delete the resolution argument from the resize handler

In `app.ts`, change `app.renderer.resize(window.innerWidth, window.innerHeight,
currentResolution())` to drop the third argument. Reload, then **zoom to 200%**.

**Expect:** sharp on first load, then soft after you zoom — and it *stays* soft. This is the
exact bug `resizeTo: window` would have given you, and it is why the handler is hand-written.
Zoom back to 100% and it recovers, which is the tell: the picture is only ever correct at the
zoom level the page happened to load at.

### 3. Break the type check — prove the bundler is not lying to you

```bash
printf '\nconst n: number = "nope";\nconsole.log(n);\n' >> client/src/main.ts
pnpm -r build
```

**Expect:** `error TS2322`, exit code 2, and **no Vite output whatsoever** — the bundle is
never even attempted. Now remove those lines and confirm the build goes green.

Worth also doing the opposite, because it is the thing that makes the `&&` matter: run
`pnpm --filter @rfs/client exec vite build` directly with the type error still in place.
**Expect it to succeed** and produce a bundle. esbuild strips types without checking them.
That is the failure the build script exists to prevent.

### 4. This one must STAY WORKING — the tier boundary is directional

```bash
printf "\nimport '@game/dragon-run';\n" >> client/src/main.ts
pnpm lint
```

**Expect: green, exit 0.** Then move the identical line into the kernel:

```bash
git checkout client/src/main.ts 2>/dev/null || true   # or just delete the line you added
printf "import '@game/dragon-run';\nexport {};\n" > client/src/core/break_me.ts
pnpm lint
```

**Expect: red**, `no-restricted-imports`, the Tier violation message, non-zero exit. Then
`rm client/src/core/break_me.ts`.

Why the difference, and why it is not a hole: ARCHITECTURE §4 defines Tier 1 as
`client/src/core/` **only**. `main.ts` is the composition root — the file that will
legitimately route to a game at step 05 — so it sits outside the guarded kernel by design.
The rule is a *direction*, not a blanket ban: the kernel may never reach outward to a game;
the app that composes them may. Worth re-reading when step 05 makes that import real.

### 5. Two more, quickly

- **Break the mount contract.** Rename `id="stage-root"` in `index.html` to anything else.
  **Expect:** a blank page and one clear console error naming `main.ts` and `#stage-root` —
  not a silent nothing. That is deliberate: a missing mount point is a programmer error, so
  it throws rather than degrading.
- **Load it in a zero-size window.** Open the page in a background tab or with the window
  minimised, so `window.innerWidth` reports 0. **Expect:** nothing visible at first, then the
  rectangle appearing correctly the moment the window gains a size. The renderer is genuinely
  created 0 x 0; the resize handler is what rescues it. No console error, because this is not
  an error.
- **Confirm the `public/` claim yourself.** With the dev server up:
  `curl -I http://localhost:5173/assets/v1/shell.png` → `200`, `image/png`. Then
  `curl -I http://localhost:5173/assets/v1/typo.png` → **also `200`, but `text/html`**. That
  second one is the SPA-fallback trap: a missing asset does not 404.

---

## Not done here, deliberately

No layout config object, no scale-to-fit, no letterboxing (step 07 — which is also when the
1180 × 800 stage of §6.0 arrives, and when the rectangle's fixed size stops mattering). No
asset loading (step 13) — `client/public/assets/` was not touched. No scene teardown, no
router, no lobby, no top bar, no state machine, no `SpinSource`, no HTTP. Nothing under
`packages/`, `services/` or `games/`. No game imported.

The rectangle does not scale: below roughly 300 logical pixels of window width it is wider
than the window and its left and right edges fall outside. That is correct, not a bug —
nothing in this game stretches, and letterboxing is step 07.

Step 02 is the top bar. We do not start it now.
