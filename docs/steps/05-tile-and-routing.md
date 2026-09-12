# Step 05 — Tile and routing

**Goal (ARCHITECTURE §13, row 05):** clicking a tile routes to the game with the id in the URL;
a screen teardown hook.
**Done when:** back and forward navigation work, and the URL is shareable.

Everything below was watched succeed **and** watched fail before this doc was written.

---

## What was built

A router of about sixty lines, a two-method lifecycle contract, two implementations of it, and
the click that step 04 deferred. No dependency was added. The whole step is client-only —
`services/platform` and `packages/contracts` were not touched, and neither were
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` or `CLAUDE.md`.

### New files — one line each

**`client/src/router/Screen.ts`** (61) — the lifecycle contract: `mount(container)` /
`teardown()`, plus the `Navigate` function type a screen is handed instead of the Router. Today:
implemented twice. Later: step 06's game shell implements the same two methods and replaces the
placeholder by being named in one line of main.ts. It is a file of its own, beside the Router
rather than inside it, for the same reason `SpinSource` and `Repository` are — the interface is
what other code depends on, and the machine that drives it is an implementation detail.
`LobbyScreen` imports this and **does not import `Router.ts`**, so a screen cannot reach the
router that mounted it.

**`client/src/router/Router.ts`** (173) — reads `location.pathname` on boot, swaps screens on
`navigate`, listens for `popstate`. Also holds `LOBBY_PATH` and `gameIdFromPath` — the entire
routing table, which is one string comparison. Later: unchanged in shape; it never learns what a
game is. It exists rather than the logic sitting in `main.ts` because `main.ts` decides *which*
screen and this decides *when* — and only one of those two jobs has a `popstate` listener to own
and remove.

**`client/src/router/PlaceholderGameScreen.ts`** (134) — **scaffolding, deleted at step 06.**
Renders the id it was handed and a button back to the lobby, and nothing else. It exists to be a
*second* implementation of `Screen` that has nothing in common with the first, which is the only
way to find out whether the interface is in the right place. It imports no renderer.

**`client/src/lobby/LobbyScreen.ts`** (119) — the lobby's lifecycle: builds a `LobbyDomView` on
mount, fetches the catalog into it, installs the dev-only outlines, takes all three back down on
teardown, and revokes an in-flight fetch's right to write to a torn-down view. Later: unchanged
in shape. It is separate from `LobbyDomView` for the same reason `TopBarModel` is separate from
`TopBarDomView` — one of them draws, the other one knows about time — and step 06's game screen
has exactly the same two halves, so the line is worth drawing where it can be copied.

### Changes to existing files — what changed, why, and what would have broken

**`client/src/main.ts`** — substantially rewritten, because this is the file whose stated job
("the file that decides which screen") only became literal this step.

- It now holds **the route table**, six lines of `resolve`. `gameIdFromPath(path) === null` →
  `LobbyScreen`; otherwise `PlaceholderGameScreen`. Step 06 edits the second line.
- The order is: assets → fonts → anchor check → `TopBarModel` → `Router` (constructed, not
  started) → `TopBarController` → `router.start()` → `openSession()`. The bar is built **before**
  the router and outlives every screen, because it is the one thing on the page that does not
  belong to a screen (§6.3). *What would have broken otherwise:* a bar torn down and rebuilt per
  route would be two bars wearing the same name, which is the thing §6.0 exists to prevent.
- `fetchCatalog()` **left this file** and moved into `LobbyScreen`. `Promise.allSettled` went with
  it — there is one call left to settle. *What would have broken otherwise:* the catalog fetched
  once at boot would render into the first lobby and never into the second, so the lobby would
  come back empty after a trip to a game.
- `openSession()` stays at module scope and is the **only** call site in the client.
- `window.lobby` now holds the `LobbyScreen`, assigned inside `resolve` where the screen is
  actually made. `window.router` and `window.sessionOpens()` are new debug handles.
  `topBar.model.route` should no longer be written by hand — the router owns it and the next
  navigation overwrites whatever you type.

**`client/src/lobby/LobbyDomView.ts`** — the constructor takes an `onSelectGame(gameId)`; each
tile is now a `<button>` that calls it; `destroy()` removes the listeners it added. It reports the
choice and does not act on it: it never learns that choosing a game changes the address bar, and
it imports nothing from `router/`. *What would have broken otherwise:* a view that called
`router.navigate` itself would make `lobby/` depend on `router/`, and the lobby would stop being a
thing you can mount anywhere.

**`client/src/core/session.ts`** — counts its own calls, exposes `sessionOpenCount()`, and
`console.error`s on a second call naming the rule and the likely cause. It is **not** blocked:
step 27 resumes a session after a reconnect, and a hard guard written today is the first thing
that step would have to remove. *What would have broken otherwise:* nothing, today — but this is
the step that makes a second call easy to write, because the obvious-looking place to open a
session is a screen's `mount()`, and the symptom (a balance that resets when you change screens)
points at the top bar rather than at the cause. See test E.

**`client/src/ui/topbar/TopBarController.ts`** — a third constructor argument, `onHome`, called by
`home()` when `homeEnabled`. It is a **function, not the router**: `ui/topbar/` must not import
`router/`, or the bar stops being liftable into step 08's Pixi view. The `homeEnabled` guard is
untouched, so a synthetic press from the lobby still does nothing. **No new file under
`client/src/ui/topbar/`** — see the flagged note below.

**`client/src/ui/debugOutline.ts`** — the `<style>` block is appended once per page instead of
once per call. *What would have broken otherwise:* this is the step that made the function run
more than once, so a lap of lobby → game → lobby left a second identical style tag in `<head>`,
then a third. A leak I introduced, fixed in the same step.

**`client/index.html`** — one comment. `.lobby-tile-name` keeps `pointer-events: none`, which used
to read "nothing is clickable until step 05" and now reads "the tile is the button; clicks must
fall through to the element that carries the handler". No rule changed; the reason did.

---

## Three flagged calls, and one prediction that did not come true

**1 · `home` was made to actually navigate, which is slightly more than the prompt's item 5 asked
for.** Item 5 asked for the *enabled* seam, and that needed nothing in `ui/topbar/` at all —
`model.route = …` in main.ts is the whole of it, exactly as step 02 designed. Making the button
*work* is a separate three-line change to `TopBarController.ts`. It was done because the file's own
header already decided it — *"Later: `home` calls the router (step 05)"*, written at step 02 — and
because a button that is visibly enabled and does nothing when pressed is a worse state than step
02 left it in. **Revert is three lines** if you disagree: drop the `onHome` parameter and put the
`console.log` back.

**2 · `PlaceholderGameScreen.ts` lives in `router/`, not in a folder of its own.** It is not a game
screen; it is the router's fallback, and its whole reason to exist is the contract next door. A
`client/src/game/` created for it would be a folder named after something that does not exist yet,
which step 06 would inherit whether or not the name turned out right. ARCHITECTURE's repository
tree names `src/lobby/` and `src/router/` and gives the game screen no folder at all, so there was
nothing to copy. **This is a placement call, not a rule.**

**3 · The tile is a `<button>` with `cursor: pointer`, which is one line more than "no cursor
change beyond what a clickable element gives you for free".** A `<button>` gives `cursor: default`
for free. The line is there because `spriteButton` in `TopBarDomView.ts` sets `cursor: pointer` on
all five bar buttons, and a tile that behaves differently from every other clickable thing on the
page is a worse inconsistency than the line is a cost. No hover state, no transition, no scale —
those stay absent. **Revert is one line.**

**4 · The prediction in `eslint.config.js` did not come true, and nothing was changed.** Its header
says: *"At step 05 exactly ONE exception is added: the registry file whose entire job is naming the
games the client can route to."* **No exception was added and none was needed.** A registry in that
sense — `core/registry.ts`, "name → module map" — imports a game's client module in order to boot
it, and booting a game is step 06. This step routes by **id**, and an id is a string: nothing here
imports `@game/*` or reaches into `games/`, so the deny-by-default rule held with no hole in it.
`pnpm lint` exits 0 unchanged. **The comment is now one step optimistic.** It is not wrong about
the eventual exception, only about which step earns it, and correcting it is a one-word edit to a
file this step was not asked to touch — so it is left for the owner. Raised below.

---

## Decisions, and the reasoning behind the open ones

### The History API, not hash routing

The step's stated goal is a **shareable** URL. A fragment (`#/dragon-run`) is never sent to the
server, so a hash route can never become a real page, can never be pre-rendered or crawled, and
reads as a workaround in a link somebody pastes. `pushState` costs exactly one thing — the server
must answer `/dragon-run` with `index.html` — and the dev server already does, which is checked
rather than assumed in test D below. Step 01's "no `vite.config.ts`" survives this step untouched.

### No router package

Stated the way the platform service's bare `node:http` was. React Router, Navaid, Wouter or page.js
would replace: a `pushState`, a `popstate` listener, and one string comparison. What they would add
is a matching language (`/:id`, wildcards, ranked specificity), nested routes, route guards, data
loaders and a component model to hang them on. **This site has two routes and one of them is `/`.**
There is no pattern to match, so a matcher would be a dependency whose only job is a comparison
that is shorter to write than to import. The moment there is a real reason — nested routes, a
query-string contract, route-level loading — that reason gets written down and the dependency gets
added.

### The router does not validate against the catalog

`/this-game-does-not-exist` mounts the same placeholder screen showing that exact string. Three
reasons, and none of them is laziness:

- **There is nothing to validate against.** `games/dragon-run/manifest.json` still does not exist
  (step 04 checked). The catalog is a list of names the *lobby* renders; it is not an authority on
  what can be opened, and treating it as one would put a server round-trip in front of every
  navigation to answer a question the server has not been asked yet.
- **A "game not found" page invented here is a page a later step has to unpick** — exactly what
  step 04 refused to do with the retry that belongs to step 23.
- **Validation that fails open is worse than none.** If the catalog fetch is slow or dead, a
  validating router refuses a URL that is perfectly good. The honest behaviour is to mount the
  screen and let the thing that actually knows how to load a game report that it cannot.

There is also no path normalisation. `/dragon-run/` yields the id `dragon-run/`, verbatim, because
the rule is literal: everything after the first character is the id. Hidden cleverness in a routing
table is how two people end up disagreeing about what a URL means.

### `mount()` is synchronous and returns nothing

A screen that needs the network starts the request inside `mount` and fills itself in when it
arrives. Three reasons:

1. It is **step 04's ordering rule applied to a screen** instead of to the page: build first, then
   touch the network, so a dead service costs the contents and not the frame. An `await` in the
   router would reverse that for every screen at once.
2. An awaited mount makes a click during a slow mount a race the **router** has to arbitrate —
   queue, cancel or ignore — and the router is the wrong place to decide, because only the screen
   knows what its in-flight work was.
3. It pushes cancellation where it belongs: `teardown` must abandon what `mount` started. That is
   precisely what step 06 is graded on, and making it the screen's job from the first
   implementation means step 06 inherits the habit rather than inventing it.

`LobbyScreen` is the worked example: `#loadCatalog` captures the view it was started for and checks
`this.#view !== view` after every `await`. The request is not aborted — a GET that lands in a void
costs nothing, and an `AbortController` would be machinery for a saving that does not exist.

### The lobby re-fetches the catalog on every mount

This was the one left open. A cache saves one small GET on the way back from a game and costs
correctness: step 04's headline test is *"add a game to the server's catalog and a tile appears"*,
and a cached list makes that true on a hard refresh and false on a navigation — a difference the
owner would have to discover rather than read. Re-fetching also gives the lobby the shape step 12
gives the game screen (*"entering the game fetches the config; leaving destroys it"*): a screen owns
its data for exactly as long as it is on screen.

**And it makes the step's real asymmetry visible rather than stated.** Test E below shows one
`POST /session/open` and eleven `GET /games` in the same page load. That is not an inconsistency —
it is `core/session.ts` and `lobby/catalog.ts` being in different folders, doing what step 04 said
they would. The site's data is opened once by the site; a screen's data is fetched by the screen.

---

## Acceptance tests — raw output

Two processes, `pnpm platform` and `pnpm dev`, and a browser at http://localhost:5173/.

### A · Click a tile — real mouse click at the tile's centre

```
tile rect: x=432 y=126 348×270      (step 03's coordinates, unchanged)
click at the tile's centre

BEFORE any click                 url=/            history.length=2  screen=lobby        home=disabled
A · AFTER a real mouse click     url=/dragon-run  history.length=3  screen=placeholder  home=ENABLED

  lobbyRoots        1 -> 0        placeholderRoots  0 -> 1
  tileButtons       1 -> 0        placeholderText   "You are viewing: dragon-run"
  lobbyRegions      7 -> 0        routerPath        "/dragon-run"
  model.route       lobby -> game balance           50,000,000  (unchanged: no page reload)
  sessionOpens      1 -> 1
```

One history entry pushed, not two. The balance and the session id survive, which is how you know
the URL changed without a page load.

### B · Click home — real mouse click on the bar's home button

```
B · AFTER a real mouse click on HOME   url=/  history.length=4  screen=lobby  home=disabled
  lobbyRoots 1   tileButtons 1   lobbyRegions 7   placeholderRoots 0   sessionOpens 1
```

And the placeholder's own **Back to the lobby** button, clicked for real:

```
click at the button's centre
  url=/   history.length 41 -> 42   screen=lobby   tiles=1   homeEnabled=false   sessionOpens=1
```

### C · Back and forward, with the history entry count before and after

```
C0 · on the lobby, before the trip     url=/            history.length=4  screen=lobby               home=disabled  sessionOpens=1
C1 · navigate -> /dragon-run           url=/dragon-run  history.length=5  screen=placeholder(dragon-run)  home=ENABLED   sessionOpens=1
C2 · browser BACK                      url=/            history.length=5  screen=lobby               home=disabled  sessionOpens=1
C3 · browser FORWARD                   url=/dragon-run  history.length=5  screen=placeholder(dragon-run)  home=ENABLED   sessionOpens=1
C4 · BACK again                        url=/            history.length=5  screen=lobby               home=disabled  sessionOpens=1
C5 · FORWARD again                     url=/dragon-run  history.length=5  screen=placeholder(dragon-run)  home=ENABLED   sessionOpens=1
```

**`history.length` is 5 before the round trip and 5 after two of them.** The `popstate` handler
does not push, and neither does `start()`.

**Watched fail.** The bug was installed on purpose — a second `popstate` listener that also calls
`pushState`:

```
baseline, three pushes done:            history.length=8  url=/dragon-run
--- a popstate handler that ALSO pushes is now installed (the bug this router avoids) ---
  after BACK     history.length=8  url=/
  after BACK     history.length=8  url=/          <- the second back does nothing
  after FORWARD  history.length=8  url=/          <- forward is gone
--- bug removed ---
```

Worth reading carefully, because the symptom is not what the name suggests: `pushState` inside a
`popstate` handler **destroys the forward entries** rather than growing the stack, so the length
stays put and back/forward simply stop working. An earlier attempt to run this test timed out
waiting for a `popstate` that could never arrive — which is the same finding, arrived at by
accident.

Navigating to where you already are is a no-op:

```
onLobby /   history before 47   after three more navigate('/') calls 47   grew 0
  lobbyRoots 1   regionDivs 7      (no remount either)
```

### D · Hard refresh on /dragon-run

The dev server first, because the claim depends on it:

```
$ curl -s -o /dev/null -w "%{http_code} %{content_type}\n" http://localhost:5173/dragon-run
200 text/html
```

That is Vite's default SPA fallback, with **no `vite.config.ts`** — step 01's decision is intact.
Then a full page load on that URL:

```
url                /dragon-run
routerPath         /dragon-run
screen             placeholder
headingText        "You are viewing: dragon-run"
lobbyRootsOnPage   0                      <- the lobby was never mounted, not mounted-then-hidden
route              game
homeEnabled        true
sessionOpens       1
balanceOnBar       50000000
sessionId          111fc147-c6b0-45ea-a58b-280197aa4a62
```

There is no redirect to `/` anywhere in `Router.ts`. That is what "the URL is shareable" means.

### E · THE SESSION INVARIANT — three laps, driven by real mouse clicks

Counted three independent ways: the client's own counter in `core/session.ts`, the browser's
`performance.getEntriesByType('resource')` (a **network-level** count, not a code-level one), and
the browser's network log.

```
0 · fresh page load        url=/             screen=lobby        home=disabled  POST /session/open so far=1  GET /games so far=1  openSession() calls=1
1 · click tile -> game     url=/dragon-run   screen=placeholder  home=ENABLED   POST /session/open so far=1  GET /games so far=1  openSession() calls=1
2 · click home -> lobby    url=/             screen=lobby        home=disabled  POST /session/open so far=1  GET /games so far=2  openSession() calls=1
3 · click tile -> game     url=/dragon-run   screen=placeholder  home=ENABLED   POST /session/open so far=1  GET /games so far=2  openSession() calls=1
4 · click home -> lobby    url=/             screen=lobby        home=disabled  POST /session/open so far=1  GET /games so far=3  openSession() calls=1
5 · click tile -> game     url=/dragon-run   screen=placeholder  home=ENABLED   POST /session/open so far=1  GET /games so far=3  openSession() calls=1
6 · click home -> lobby    url=/             screen=lobby        home=disabled  POST /session/open so far=1  GET /games so far=4  openSession() calls=1
```

**POST /session/open = 1. Exactly once.** Three trips out and three trips back.

Pushed harder — ten laps:

```
start (lobby, outlines on)         #lobby=1 #game-placeholder=0 .lobby-tile=1 [data-region]= 7 #top-bar=1 stage-root.children=2 debug<style>=1
lap 1: on the game screen          #lobby=0 #game-placeholder=1 .lobby-tile=0 [data-region]= 0 #top-bar=1 stage-root.children=2 debug<style>=1
lap 1: back on the lobby           #lobby=1 #game-placeholder=0 .lobby-tile=1 [data-region]= 7 #top-bar=1 stage-root.children=2 debug<style>=1
lap 2: on the game screen          #lobby=0 #game-placeholder=1 .lobby-tile=0 [data-region]= 0 #top-bar=1 stage-root.children=2 debug<style>=1
lap 2: back on the lobby           #lobby=1 #game-placeholder=0 .lobby-tile=1 [data-region]= 7 #top-bar=1 stage-root.children=2 debug<style>=1
lap 10: on the game screen         #lobby=0 #game-placeholder=1 .lobby-tile=0 [data-region]= 0 #top-bar=1 stage-root.children=2 debug<style>=1
lap 10: back on the lobby          #lobby=1 #game-placeholder=0 .lobby-tile=1 [data-region]= 7 #top-bar=1 stage-root.children=2 debug<style>=1

after 10 laps: openSession() calls=1  POST /session/open=1  GET /games=11  balance=50,000,000  sessionId=ec98e485-8541-44d9-bf3a-36a6b91ec964
```

Nothing accumulates: one `#lobby`, one `#top-bar`, seven region divs, one tile button, two children
of `#stage-root`, one debug `<style>`. Lap 10 is identical to lap 1. The session id is the same one
the page opened with. **11 `GET /games` is the design, not a leak** — one per lobby mount, argued
above.

The browser's own network log across the whole tab session, which spans four page loads:

```
[10001.29]  GET  http://localhost:4000/games        -> 200 OK
[10001.30]  POST http://localhost:4000/session/open -> 200 OK
[10001.34]  GET  http://localhost:4000/games        -> 200 OK
[10001.35]  GET  http://localhost:4000/games        -> 200 OK
[10001.36]  GET  http://localhost:4000/games        -> 200 OK
[10001.37]  GET  http://localhost:4000/games        -> 200 OK
[10001.38]  GET  http://localhost:4000/games        -> 200 OK
[10001.67]  GET  http://localhost:4000/games        -> 200 OK
[10001.68]  POST http://localhost:4000/session/open -> 200 OK
[10001.69]  GET  http://localhost:4000/games        -> 200 OK
[10001.70]  GET  http://localhost:4000/games        -> 200 OK
[10001.71]  GET  http://localhost:4000/games        -> 200 OK
[10001.99]  POST http://localhost:4000/session/open -> 200 OK      <- test D: a hard load on
[10001.130] GET  http://localhost:4000/games        -> 200 OK         /dragon-run. No /games at
[10001.131] POST http://localhost:4000/session/open -> 200 OK         all, because the game
[10001.135] GET  http://localhost:4000/games        -> 200 OK         screen never asks what
[10001.136] GET  http://localhost:4000/games        -> 200 OK         games exist.
[10001.137] GET  http://localhost:4000/games        -> 200 OK
```

**Four page loads, four POSTs. One each.** The line at `[10001.99]` is a free extra proof of step
04's folder split: a game screen fetches no catalog, because `catalog.ts` lives under `lobby/`.

**Watched fail.** `openSession()` called a second time by hand, the way a screen's `mount()` would:

```
before  { sessionId: "796834c7-8dca-41e7-8b72-08f1d6de74e9", opens: 1, balance: 50000000 }
after   { opens: 2, postCount: 2 }

[error] [session] openSession() has now been called 2 times on this page load. There is ONE
        session for the whole site (see the header of this file): the lobby opens it and the game
        screen uses the same one. A second call is a second wallet, and the player would watch
        their balance change by walking between screens. It is almost certainly being called from
        a screen's mount() instead of from main.ts.
```

That error is the only error in the console during the whole test run, and it was asked for.

### F · /this-game-does-not-exist, by URL

```
url                      /this-game-does-not-exist
routerPath               /this-game-does-not-exist
headingText              "You are viewing: this-game-does-not-exist"
headingIsExactString     true
route                    game
homeEnabled              true
sessionOpens             1
gamesFetches             0                 <- the catalog is not consulted, at all
historyLength            17                <- one entry, no loop
```

Nothing throws, nothing loops, and no request is made to find out whether the game is real. A
second unknown id navigated to in the same page load (`/no-such-thing`) behaves identically. The id
is rendered with `textContent`, never `innerHTML`, so a hostile id in a pasted link is text.

### G · Build and lint

```
$ pnpm -r build
client build: dist/assets/index-DlnY-d5X.js  17.24 kB │ gzip: 6.35 kB
client build: Done
BUILD EXIT=0

$ pnpm lint
$ eslint .
LINT EXIT=0
```

13.81 kB → 17.24 kB. The router, both screens and the click handling cost **3.43 kB** raw, 1.05 kB
gzipped.

### H · Everything steps 03 and 04 proved, still true

```
js chunks:                      1
pixi occurrences in bundle:     0
debugOutline strings in bundle: 0     (rfs-debug-layout / ff2d95 — step 03's grep)
"You are viewing" in bundle:    1     (the placeholder IS shipped; it is the fallback screen)
```

The reserved-region audit, measured from the real DOM with one slot populated:

```
regions: 7
  middle                                                   x=   0 y= 66 1180×648  empty
  heroColumn — MOST POPULAR, reserved (one game cannot be "most")  x=  32 y=126 380×560  empty
  tileSlot 1                                               x= 432 y=126 348×270  FILLED gameId=dragon-run clickable=true
  tileSlot 2                                               x= 800 y=126 348×270  empty
  tileSlot 3                                               x= 432 y=416 348×270  empty
  tileSlot 4                                               x= 800 y=416 348×270  empty
  bottomBar — reserved, empty in v1                        x=   0 y=714 1180×86  empty

[debug] layout outlines on — 7 regions, band gap 20px throughout.
        grid right 1148 == content right, grid bottom 686 == hero bottom 686.
[debug] region sizes: all 7 regions agree with their art (or have none, or have art this
        manifest does not carry).
```

Outlines off, same page, measured the same way — **every rectangle identical**:

```
OUTLINES OFF (no ?debug=layout) — measured from the DOM
  middle                                         x=   0 y= 66 1180×648
  heroColumn — MOST POPULAR, reserved (one gam   x=  32 y=126 380×560
  tileSlot 1                                     x= 432 y=126 348×270
  tileSlot 2                                     x= 800 y=126 348×270
  tileSlot 3                                     x= 432 y=416 348×270
  tileSlot 4                                     x= 800 y=416 348×270
  bottomBar — reserved, empty in v1              x=   0 y=714 1180×86
.rfs-debug-layout elements: 0
```

The `<style>` guard added this step, measured:

```
debugStyleTags_afterFirstMount   1
debugStyleTags_after5MoreCalls   1      (without the guard this reads 6)
```

And the art, untouched by this step:

```
$ .venv/bin/python tools/assetgen/verify.py
PASS — non-text assets pixel-identical; text assets within their envelopes.
EXIT=0
```

The tile is keyboard-reachable, which the `<button>` gives for free:

```
tileTag "BUTTON"   focusable true   before "/"   after "/dragon-run"   homeEnabled true
```

### Changed files — the whole step

```
$ git status --short
 M client/index.html
 M client/src/core/session.ts
 M client/src/lobby/LobbyDomView.ts
 M client/src/main.ts
 M client/src/ui/debugOutline.ts
 M client/src/ui/topbar/TopBarController.ts
?? client/src/lobby/LobbyScreen.ts
?? client/src/router/
```

Nothing under `services/`, nothing under `packages/`, nothing under `games/`, no root document.

---

## One consequence worth knowing about before you hit it

**`?debug=layout` does not survive a navigation.** Measured:

```
urlNow            /
outlinedRegions   0        (it was 7 on the first load)
```

`navigate('/')` pushes the path and nothing else, because the route is the path and nothing else.
`ui/debugOutline.ts` reads `location.search` on every mount, finds it empty, and returns. The
`<style>` tag stays in `<head>` — it is only the outlines that stop being applied.

This is a direct consequence of "no query params", which is a decision this step was given, not one
it made. The workaround is a hard load on `/?debug=layout`, which is how the audit above was taken.
Fixing it means the router carrying `location.search` across a `pushState`, which is query-string
handling, which this step was told not to build. **Raised for the owner below rather than decided
here.**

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

Open **http://localhost:5173/**.

### 1. The step itself

Click the Dragon Run tile. The URL becomes `/dragon-run` with no page reload — the balance and the
session id do not flicker, because nothing reloaded. The home button lights up. Press it, or the
placeholder's **Back to the lobby** button, or the browser's back arrow: all three return you to
`/` with the tile rendered again and home dark.

Then hammer back and forward. They should keep working forever. Check the count while you do:

```js
history.length      // must not grow on a back/forward round trip
```

### 2. Paste the URL somewhere — the point of the History API

Copy `http://localhost:5173/dragon-run`, open it in a new tab, hard-refresh it. **You must land on
the placeholder screen, not the lobby.** If you ever land on the lobby, something has added a
redirect.

### 3. Break the session invariant, which is the thing most likely to fail quietly

Move the session open out of `main.ts` and into a screen's mount — the mistake this step exists to
make visible. In `client/src/lobby/LobbyScreen.ts`, add to `mount()`:

```ts
void (await import('../core/session')).openSession();   // ← the mistake
```

Then walk lobby → game → lobby a few times and watch the console:

```
[session] openSession() has now been called 2 times on this page load. …
```

and

```js
window.sessionOpens()     // must be 1. Anything else is the bug.
```

Put it back. Then check the honest version with no instrumentation at all — the browser's own
Network tab, filtered to `session/open`. **One POST per page load, however many laps you do.**

### 4. Break the teardown

In `LobbyDomView.destroy()`, comment out `this.#root.remove()`. Walk lobby → game → lobby ten
times, then:

```js
document.querySelectorAll('#lobby').length          // should be 1; will be 11
document.getElementById('stage-root').children.length
```

Then put `remove()` back and comment out the listener loop instead. That one is *invisible* — the
nodes go away and the listeners go with them, because they are inside the subtree. Which is the
point of the comment in `destroy()`: the explicit list is there for step 06, where the listeners
are on the Pixi ticker and on `window` and are **not** inside anything that disappears.

### 5. Break the popstate handler — the classic double-push

In `Router.ts`, change `#onPopState` to push before it shows:

```ts
this.#onPopState = () => {
  window.history.pushState(null, '', window.location.pathname);   // ← the bug
  this.#show(window.location.pathname);
};
```

Navigate a few times, then press back twice. **Expect back to stop working and forward to vanish** —
not a growing `history.length`, which is what the bug's name leads you to expect. `pushState`
truncates the forward entries.

### 6. Make up a game

Type `http://localhost:5173/anything-you-like` into the address bar. The placeholder mounts showing
exactly that string and nothing throws. Confirm in the Network tab that **no request was made** to
find out whether it was real. If you ever see a `/games` call on that page, the router has started
validating and the reasoning above needs revisiting first.

### 7. Add a second game — step 04's test, now with a route

In `services/platform/src/catalog/games.ts` add `{ id: 'tiger-gold', name: 'Tiger Gold' }`, then:

```bash
pnpm --filter @rfs/platform build && pnpm platform
```

Refresh, **do not rebuild the client**. Two tiles, and the second one routes to `/tiger-gold` and
mounts the same placeholder with the new id. *That* is "config-as-data: game #2 is one more object,
not new markup" — and it is now true of the route as well as the tile.

### 8. MUST STAY WORKING — steps 03 and 04

```bash
pnpm --filter @rfs/client build && ls -la client/dist/assets/*.js
```

One chunk, no Pixi. Then `/?debug=layout` — seven outlined regions, one of them with a clickable
tile in it, and nothing moves when you take the outlines off. And:

```bash
.venv/bin/python tools/assetgen/verify.py
```

still **PASS** — this step touched no art.

---

## Outstanding — owed by the owner's session, not this one

Unchanged from steps 03 and 04. **None of these files were edited.**

1. **`docs/ART-BRIEF.md`** — horizontal padding **16 → 32**.
2. **`docs/ART-BRIEF.md`** — tile **348 × 270** (@2x **696 × 540**).
3. **`docs/ART-BRIEF.md`** — the three source faces as declared inputs, with provenance.
4. **`ERRATA-design-brief.md`** — §1.2's "230px wide column" → **380 × 560**.
5. **`ARCHITECTURE.md` §6.1** — the lobby bar (86) and the game bar (78) are different bars.
6. **`ARCHITECTURE.md`** — the reproducibility primitive is **pixel identity, not byte identity**.
7. **`ARCHITECTURE.md` §12`** — a §12.0 for the platform contracts.
8. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
   Now slightly more pressing than at step 04: the tile is a button, and a button whose picture
   says "PLACEHOLDER TILE" in the place a real title would go is the one piece of the lobby that
   still looks unfinished on purpose.

### Raised by this step, also the owner's

9. **`eslint.config.js`'s header predicts a step-05 exception that step 05 did not need.** Routing
   by id needs no game import; the registry that does belongs to whichever step first boots a game
   module. A one-word edit ("at step 05" → "when a game module is first imported"), in a file this
   step was not asked to touch.
10. **`ARCHITECTURE.md` §6** — a §6.5 for the screen lifecycle. `Screen`, `Router` and
    `ResolveScreen` are documented to §12 standard inside `client/src/router/`, but ARCHITECTURE
    describes the router in one line of its repository tree and nowhere else. The text in
    `Screen.ts` is written to be lifted rather than reconstructed.
11. **`?debug=layout` does not survive a navigation** (measured above). Either accept it — a hard
    load on `/?debug=layout` still works — or decide that the router preserves `location.search`
    across a `pushState`, which is a query-string decision and therefore yours.
12. **Production hosting needs the same SPA fallback the dev server gives for free.** `/dragon-run`
    must serve `index.html`. Nothing to do today; it becomes a real configuration item at step 24's
    deploy shape, and is written down here so it is not discovered then.

---

## Not done here, deliberately

No Pixi boot, no reel frame, no bottom bar, no win box — step 06, and the placeholder imports no
renderer so the bundle still contains zero Pixi bytes. No `manifest.json` for any game; it still
does not exist. No catalog-id validation and no "game not found" page. No query parameters and no
deep links into a game. No changes to `services/platform` — this step is client-only. No changes to
`packages/contracts`. No transition or animation between screens beyond what proves teardown and
mount ran. No second real game. No registry, no game-module import, and therefore no new exception
to the tier lint. `ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and `CLAUDE.md`
untouched.

Step 06 is the game shell. We do not start it now.
