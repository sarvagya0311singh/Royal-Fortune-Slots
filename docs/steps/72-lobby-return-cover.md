# Step 72 — Back to the lobby behind a loading cover

**§14 row 72**, from the owner's report and ruling (2026-12-11, live): pressing HOME in the slot loads
the lobby, but its key art appears late, in pieces. **Ruling: returning to the lobby gets a loading
cover too** — the lobby fully loaded first, then the cover lifts — by L1–L8's rules.

**Branch:** `dev`, committed as "Step 72: back to the lobby behind a loading cover". **Not pushed;
`main` untouched.** Start state true: `dev` = `origin/dev` = `43c5224`; `main` = `origin/main` =
`48c5ca0`, an ancestor.

---

## 1 · WHY THE RETURN WAS SLOW — the cause, with evidence

Measured from the HOME press (headless Chrome through the DevTools protocol, @2x; a cold first load,
then the player's own cache):

| | the lobby rebuilt | the featured card drawn | picture requests |
|---|---:|---:|---:|
| live, no throttle (`48c5ca0`), two returns | 569 / 354 ms | **1,216 / 1,024 ms** | **0** |
| production build, Fast 4G | 312 ms | 537 ms | 0 |
| production build, Slow 4G | 253 ms | 867 ms | 0 |

The brief's four questions, answered:

- **Is any lobby picture requested again?** **No.** On every return the only requests were the
  platform's `games` frame on the socket (the catalog), Synth Run's `manifest.json` (revalidated:
  `no-cache`, step 63) and, live, `favicon.ico`.
- **Is the lobby rebuilt?** **Yes**, on every return (step 05's lifecycle: a screen is built on mount
  and destroyed on teardown) — and its elements paint the in-memory copies the loader decoded at page
  open (`.lobby-featured`'s background is `url("blob:…")`).
- **Did leaving the game drop anything the lobby needs?** **No**: no picture was fetched or decoded
  again.
- **Is the cache keyed differently?** **No**: same lane, same URLs (no picture request at all).

**The cause:** the lobby draws its featured card and tiles only after TWO round trips that it makes on
every mount — the catalog (step 04: fresh on every visit, so a game added to the catalog appears) and
then the featured game's manifest (step 39) — and showed itself without them in between. The frames
before this step show exactly that: **one frame of the lobby WITHOUT its featured card (15 % of the
stage wrong), on screen 0.25 – 0.6 s** (`docs/art/loading/return/72-BEFORE-return-slow4g-every-100ms.jpg`).

**Not a picture problem, so nothing about caching changed.** Removing the two requests would mean
keeping data in the client; asked, **the owner chose to keep both requests and let the cover hide the
wait** (2026-12-11). Step 63's headers and step 04's freshness are unchanged.

## 2 · THE COVER

- **HOME, from any game:** the lobby's cover — the opening cover itself (step 68: opaque, ROYAL
  FORTUNE SLOTS, the bar at (290, 720)) — goes up **first**; only then does the navigation tear the
  game down (steps 70/71's path, unchanged) and build the lobby beneath it.
- **The browser's BACK from a game:** the router tears down and mounts in one go; the cover goes up in
  that same task, before anything is painted.
- Behind it, the one order (`core/coverSequence.ts`'s `runLobbyCover`, shared with the page's
  opening): the lobby's data in → every picture it shows decoded (the bar; anything held counts at
  once) → held until 0.8 s after the cover's first painted frame (`holdCover`) → revealed in one frame
  → the background loading (L4: the popups, the splashes; already held, so instant).
- **The bar:** real progress (L3). It stays empty while the catalog and manifest are fetched (the list
  is not complete before the featured art is known), then fills at once — measured on the frames: full
  width, x 293 … 887.
- **Failure (L7):** a picture not yet in the visit that fails three times → COULD NOT LOAD · TAP TO
  RETRY; a tap asks for what failed.
- **No game is named** in the platform code.

## 3 · THE PROOFS

### a · The order, in Node — `client/test/coverSequence.test.ts` (5 tests)

On a virtual clock, every step a promise the test resolves by hand: cover → game torn down → lobby
settled → pictures decoded → 0.8 s → reveal → background; no reveal while the pictures are not decoded
(5 s in); no reveal before 0.8 s even when everything is cached; L2 counted from the first PAINTED
frame; the constant is 800. **Each shown failing:**

| mutation of `core/coverSequence.ts` | fails |
|---|---|
| the reveal before the pictures and the hold | 3 tests |
| no hold | 2 |
| the hold not waiting for the painted frame | 1 |
| the minimum ignored | 3 |
| the game torn down before the cover is up | 1 |

### b · Frames, HOME → the lobby (production build, cold first load)

| | frames | from HOME |
|---|---|---|
| **before** this step, Fast 4G / Slow 4G | 158 / 167 | GAME → **PARTIAL** (the lobby without its card) → LOBBY |
| **after**, Fast 4G | 170 | GAME (8) → COVER (57) → LOBBY (105) — **0 PARTIAL, 0 empty** |
| **after**, Slow 4G | 135 | GAME (7) → COVER (21) → LOBBY (107) — **0 PARTIAL, 0 empty** |

The same classifier as steps 68–69 (an empty screen would be BLANK, a failure). Sheets:
`docs/art/loading/return/72-return-fast4g-every-100ms.jpg`, `72-return-slow4g-every-100ms.jpg`, and the
before-sheet.

### c · Three returns in a row (game → HOME, ×3, each throttle)

| | cover up | HOME → complete lobby | cover before the teardown |
|---|---|---|---|
| Fast 4G | 812, 808, 807 ms | 1,117, 1,009, 1,022 ms | yes ×3 |
| Slow 4G | 811, 805, 810 ms | 1,035, 956, 1,025 ms | yes ×3 |

No exception in any lap (steps 70/71 hold). The featured card paints the in-memory copy each time.

### d · The network on return

Per return: **no picture**. Two `manifest.json` revalidations of the game's pack — one by the lobby for
its featured art (~0.25 s after HOME), one at the reveal by the background's splash check (L4) — and
the catalog on the socket. Live, `favicon.ico` too.

### e · L7 on a return

On a normal visit every lobby picture is already held, so a blocked URL is never asked for and the
return simply succeeds. To exercise L7, the page is opened on the GAME's address (so the lobby's
pictures were never loaded) with `hero@2x.png` blocked; HOME → **COULD NOT LOAD · TAP TO RETRY**
(`72-l7-return-could-not-load.jpg`); unblocked, a tap → the lobby, complete (`72-l7-return-after-the-
tap.jpg`), 1.7 s (Fast 4G) / 8.8 s (Slow 4G).

### f · HOME during a spin

SPIN, then HOME 150 ms later, twice: the cover, then the lobby; the bar shows the server's balance of
that round (49,980,000 = the reply; 49,960,000 = the reply); no exception.

### g · The other covers, unchanged (Fast 4G)

The opening: BLANK → COVER → LOBBY → PROFILE, 0 PARTIAL; a warm reload's cover 811 / 812 ms; L7 as
before. The slot: LOBBY → COVER → SPLASH-FADE → SPLASH → GAME → PAYS → LINES → RULES, 0 PARTIAL; the
paytable 0 unpainted; re-entry 813 ms, 0 pictures; L7 as before.

## 4 · MEASUREMENTS

A return takes **about 1.0 s** from HOME (Fast and Slow 4G alike), of which the cover is up **0.81 s**
(L2) — the catalog and manifest round trips now fit inside the minimum. Requests per return: 0
pictures; 2 manifest revalidations; 1 socket frame.

## 5 · DECIDED WITHOUT THE OWNER

| # | decision | why |
|---|---|---|
| D72-1 | The return uses THE opening cover (one element, its name `opening-cover` kept), made on every page load | "the same look as the opening cover"; one element, one set of proofs |
| D72-2 | The order moved out of `main.ts` into `core/coverSequence.ts` (`runLobbyCover`, `holdCover`), used by the opening and the return | the brief's test needs the order where Node can reach it; `LoadingCover` uses `holdCover` for every cover |
| D72-3 | The browser's BACK from a game is a return too; its cover goes up in the router's own task (after the teardown in code, before any paint) | the ruling says "returning to the lobby"; the router mounts synchronously, so no frame shows between |
| D72-4 | A second return while one is running only navigates | the cover is already up |
| D72-5 | At page open the cover is not shown a second time by the sequence | showing it again would restart L2's clock |
| D72-6 | L7 on a return is proved with the page opened on a game's address | on a normal visit every lobby picture is already held |

**Classified failures:** none of the product. **WINDOWS:** Docker Desktop was still stopped and was
started for the frame classifier. **HARNESS:** none.

## 6 · CHECKS

| check | result |
|---|---|
| `pnpm -r build` | pass |
| `pnpm lint` (chars 329 / 250 binaries; covers 79 files; eslint) | pass |
| `pnpm test` — contracts 7, math-engine 58, platform 11, **client 35**, slot service 8 | pass |
| `pnpm math:validate` | pass |
| golden spin `1f1cf5f8…b984`, maths `d15b7f71…476f` | **same** |
| no `w/mixed` · no secret | yes · 0 |

## WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `client/src/core/coverSequence.ts` | **The lobby cover's order** (`runLobbyCover`) and **L2's arithmetic** (`holdCover`), with no DOM. Today the page's opening and every return use it; a new way into the lobby would be a new caller. Kernel, so Node can test it. |
| `client/test/coverSequence.test.ts` | **Its 5 tests** on a virtual clock. |
| `docs/art/loading/return/72-*.jpg` | the frame sheets (after, both throttles; before, Slow 4G) and the L7 pair |
| `docs/steps/72-lobby-return-cover.md` | this document |

### Changed files

| file | what changed | what would have broken otherwise |
|---|---|---|
| `client/src/main.ts` | the lobby's cover made on every page load; `openTheLobby` follows `runLobbyCover` and takes a `leave`; `returnToLobby`; HOME → the cover first, then the navigation; the router's callback covers a BACK from a game | the lobby showed without its featured card for up to 0.6 s (the owner's report) |
| `client/src/ui/LoadingCover.ts` | its hold is `holdCover` | L2's arithmetic in two places |
| `ARCHITECTURE.md` §14 · `docs/decisions.md` | row 72 · the step's lines | — |

## WHAT TO RUN, AND WHAT TO TRY BREAKING

After `pnpm -r build`: `pnpm slot`; `pnpm platform`; `pnpm --filter @rfs/client exec vite preview
--port 5173 --strictPort`; Chrome at http://localhost:5173/ with DevTools (Network tab).

| try this | what should happen |
|---|---|
| *Slow 4G*, enter Synth Run, press **HOME** | the ROYAL FORTUNE SLOTS cover at once (never the lobby without its key art, never an empty screen), about 1 s, then the whole lobby |
| HOME and enter, several times | the cover every time, about 0.8 – 1 s; the Console clean |
| SPIN, and press HOME while the reels move | the cover, then the lobby; the balance is the server's for that spin |
| open the profile the moment the lobby appears | it opens complete (its pictures were loaded in the background) |
| open the page on `/synth-run`, block `hero@2x.png` (Network → Block request URL), press HOME | COULD NOT LOAD · TAP TO RETRY; unblock, click → the lobby. (On a normal visit the hero is already held, so blocking it changes nothing.) |
| **break it:** in `client\src\core\coverSequence.ts` swap `steps.show();` and `steps.leave();`, run `pnpm --filter @rfs/client test` | "the order …" fails. Undo it |
| **break it:** set `coverMinimumMs: 0` in `client\src\core\timing.ts`, run the same | two tests fail (and in the browser the cover would flash). Undo it |
