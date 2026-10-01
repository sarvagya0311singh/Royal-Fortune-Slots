# Phase 1 part 1 — the close

**Written at the end of step 24, 2026-10-01.** This is the last document of phase 1 part 1. It is for
the testing phase that comes next: the owner plays Dragon Run, finds what is wrong, and decides when
part 2 begins. **Nothing in part 2 or phase 2 has started**: no sockets, no database, no profile, no
RTP work, no second slot, no AWS. CLAUDE.md: *"Phases never advance on their own. The owner says
when."*

Five sections:

1. what was built, step by step;
2. what it deliberately does not do, so a bug report can tell a gap from a defect;
3. every open debt item, with who owns it;
4. what will look like a bug and is not;
5. what to try breaking, on one page.

---

## 1 · What phase 1 part 1 built

| step | title | what it left behind |
|---|---|---|
| 00 | Monorepo skeleton | pnpm workspaces, the strict shared TS config, the tier lint rule (a game import from shared code fails `pnpm lint`), `docs/decisions.md`. No app. |
| 01 | Client boots | Vite + TS + Pixi; one centred rectangle, crisp on high-DPI, surviving resize. |
| 02 | The top bar | `TopBarModel` + `TopBarController` + `TopBarDomView`; balance and level from the model; `home` disabled by the route, not a flag. |
| 03 | The lobby shell | The 1180 × 800 lobby with its reserved regions, and **Pixi moved off the lobby**: a visitor who never opens a game downloads no game engine. |
| 04 | Platform service · catalog | `POST /session/open`, `GET /games`; the lobby renders tiles from the server, so a new catalog entry is a new tile with no client change. |
| 05 | Tile and routing | History-API routing to `/<gameId>`, back/forward, a shareable URL, the screen teardown hook. |
| 06 | Game shell | Pixi boots on the game screen (background, frame, bottom bar, win box); ten enter/leave laps leak nothing. |
| 07 | Layout config | Scale-to-fit with letterbox; every rectangle in `core/layout.ts` and nowhere else. |
| 08 | Top bar, second view | `TopBarPixiView`: the same model on the game screen; one layout number moves both bars. |
| 09 | The math data | The six JSON files in `games/dragon-run/math/`, and a hand-written validator (31 rules) that rejects a WILD in strip 1 and says why. |
| 10 | The math engine | `window()`, `readLine()`, `evaluateSpin()` in `packages/math-engine`: pure, hand-worked tests, every wild case. |
| 11 | Slot service · config | `GET /slot/dragon-run/config`, read once at load, behind a startup gate that runs the validator. |
| 12 | The slot model | The platform proxies the config; `SlotModel` holds it per entry and is destroyed on exit. |
| 13 | Static reels | Masked, pooled reels drawing the strips at typed offsets. |
| 14 | Slot service · spin | `POST /spin`: the seeded RNG (a 128-bit seed per round), settle-before-send, `clientRoundId` idempotency, `GET /round`, forced offsets behind a gate. |
| 15 | The seam | `SpinSource` / `HttpSpinSource`; the grid on screen always matches the payload. |
| 16 | Spin motion | Delta-time reel motion (accelerate, blur, stagger, ease with overshoot); turbo is one time scale. |
| 17 | The spin FSM | The seven-state machine as hand-written files; illegal events are ignored; button enabling derives from state; `?debug=fsm`. |
| 18 | Intents, turbo, stop | Tap / tap-again / hold (SPIN → STOP → AUTO), the hold fill, turbo, STOP as a simultaneous slam. |
| 19 | Reading the wins | The total in the win box and win frames from `lineWin.cells`; the presentation imports no maths. |
| 20 | Win presentation | Stage A and Stage B, the autoplay variant, turbo scaling, loss messages. |
| 21 | Money on screen | One formatter with full separators, `fitText`, tabular figures, the credit/debit counters and flashes. |
| 22 | Bet ladder and wallet | The stepper, the optimistic debit on the press, server debit and credit, the session bankroll, §9.3's ceiling assertion at module load, `GET /balance`. |
| 23 | Failure and recovery | The 8 s wall-clock watchdog, `ERROR` → `RECOVERING`, the round query with retry, late replay or snap-back, the server-side `UNKNOWN` fence, a 5 s upstream timeout. |
| 24 | Golden test + deploy shape | A seeded 100,000-spin hash committed beside a hash of the maths it was rolled against; `src/lambda.ts`; `pnpm deploy` (validate → package → validate the copy → invoke) and `pnpm slot:lambda`. |

Four maintenance passes sit between the steps: `frame-centring-and-doc-debt.md` (after 07),
`stop-reachability.md`, `stop-face-and-autoplay.md` and `run-to-completion.md` (after 18–19). One more,
after step 14, is recorded only in `decisions.md` (debt 15).

---

## 2 · What it deliberately does not do

If a bug report is about one of these, it is a **gap**, not a defect. Each one is part 2's or phase 2's
on purpose.

| it does not… | so you will see… | whose |
|---|---|---|
| **persist anything.** Sessions, wallets and round records are in memory (§9.4). | A page reload, a new tab or a platform restart gives a **fresh 50,000,000 bankroll**. "Session ends" and "bankroll resets" are the same event. | step 28 |
| **have a socket.** Every call is HTTP. | No heartbeat, no idle timeout, no "connection lost" overlay, no resume on reconnect. | steps 25–27 |
| **have a profile or a login.** | No player name, no saved progress, no XP that means anything. | step 29 |
| **have real bets.** `betLevels.json` is §9.4's placeholder ladder (1,000 … 2,000,000). | The stepper's six values are not tuned for anything. | step 29 |
| **have real art.** Every asset is `placeholder-generated`. | Labels baked into placeholder art (debt 1), tints standing in for glows (debt 40), no `WIN` label (debt 35). | an art pass |
| **have tuned maths.** No RTP, no volatility work, no simulation. | The placeholder paytable pays back more than it takes (debt 14). | phase 2 |
| **have a second slot.** | One tile in the lobby that routes to a game. | phase 2 |
| **run in AWS.** `pnpm deploy` builds the Lambda **package** and invokes it locally; it uploads nothing. | `.lambda/dragon-run/` on disk and nothing in any cloud. | phase 2 |
| **have a designed failure UI.** | One line of placeholder copy in the win box (debt 56). | step 26 |

---

## 3 · The consolidated open debt list

**Numbering.** Item numbers are the ones step 15 §0 reconciled; they have been stable since. Earlier
entries in `decisions.md` use older numbers (for example, its "debt item 12" of 2026-09-18 is today's
item 9). **Closed and not listed below:** 6, 11, 20, 22, 23, 26, 27, 32, 37, 38, 43, 44, 46, and at
this step **10** and **13**.

**Who owns it** is one of three things:

- **a numbered step in part 2**: steps 25–30 of ARCHITECTURE §14;
- **maintenance**: a pass with its own record, editing no game behaviour;
- **the owner's ruling**: a decision no document has taken, and nothing will happen until he takes it.

**"Phase 2"** means work CLAUDE.md forbids until then.

| # | the item | who owns it |
|---|---|---|
| 1 | Placeholder art carries baked text: `lobby.tile.placeholder`'s "GAME TITLE" / "PLACEHOLDER TILE", and the symbol art's id labels. | maintenance (an art change; moves `verify.py`'s baselines) |
| 2 | `?debug=` does not survive a navigation (`layout` and `fsm` both dropped by `router.navigate`). | the owner's ruling (query-string handling) |
| 3 | The ten-lap tables' canvas pixel hash measures a cleared framebuffer. A working `gl.readPixels` technique exists (step 13). | the owner's ruling, then maintenance |
| 4 | Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache. | the owner's ruling (regenerates a font) |
| 5 | The Pixi bar does not clip the profile ring's 1 px overhang; the DOM bar does. | the owner's ruling |
| 7 | The grid has two sources of truth (`config.json` and §12.5's manifest, which does not exist); `gameId` is stated in four places. | the owner's ruling: whichever step first writes the §12.5 manifest. No row in §14 names it. |
| 8 | `tools/math-validate` is not typechecked by `pnpm -r build` and not importable as a function. (Step 24's two new tools share the first half.) | maintenance (promote `tools/` scripts to a workspace package) |
| 9 | `mock.py`'s win frames highlight three different symbols. | maintenance, blocked on `verify.py`'s cross-platform envelope |
| 12 | Two concurrent spins from one session with different `clientRoundId`s can race the wallet (two tabs, or a `curl`). | **step 28** (check-and-debit in one repository call). Not yet written into §14's row. |
| 14 | The placeholder paytable pays back more than it takes. | **phase 2** (the mathematician). See §4: the balance drifts up. |
| 15 | The maintenance pass after step 14 has no record document (`decisions.md` only). | the owner's ruling: close it as "not worth reconstructing" |
| 16 | The control-character guard (raw NUL bytes once found in `spinProxy.ts`) was never built. | maintenance (a tool) |
| 17 | §7.1's "the swap touches exactly one file" holds for slot traffic only; `core/session.ts` and `lobby/catalog.ts` sit behind no seam. | **step 25** |
| 18 | The blur sheet downloads on every game entry, even when nobody spins. | the owner's ruling (needs §12.5's critical/deferred lanes, which no step owns) |
| 19 | Four timing numbers are not §11.3's and are untuned: `reel.speed`, `reel.overshoot`, `reel.blurAbove`, and `holdToAutoplay` (§10.4's number, in the wrong object). | **the owner, by playing**: this testing phase |
| 21 | A backgrounded tab freezes a spin mid-flight while the round has already settled on the server. Step 16 gave it to step 23, which carried it unchanged. | the owner's ruling (natural home: step 26's liveness work). **Currently unowned.** |
| 24 | §13 row 17's done-when contradicts §10.1.1 (a 3 s delay "changes nothing the player can see" vs visible extra spin time). | the owner's ruling (it becomes an errata line) |
| 25 | `CLAUDE.md`'s footer still reads "Current step: 09 — The math data." | **the owner** (his file). The replacement is proposed at the end of this document. |
| 28 | §11.1's "~0.2 s" for STOP is 0.55 s when STOP and the answer land together (`slamSettle` is a floor). | the owner's ruling (tuning) |
| 29 | The slam reschedule changes every on-screen symbol in one frame. | the owner's ruling, then maintenance |
| 30 | A thrown slam schedule leaves `ReelSpin` half-applied (the pool guard fires after the arrays are written). | maintenance |
| 31 | `enablementFor`'s `spin` column is a second hand-written list for the question §10.4's table answers. | the owner's ruling (deriving it departs from §10.3's letter) |
| 33 | **Open half only:** `formatCoins` accepts integers above 2⁵³, which are not exact coin counts. (The win-box overflow half closed at step 21.) | maintenance (kept open by ruling at step 21) |
| 34 | `client/src/game/` is not §12.3's boundary: it also holds `SlotModel.ts`, which imports `window()` from the engine. | maintenance (a refactor for its own session) |
| 35 | §1.7's `WIN` label is not shown; the 320 × 50 box cannot fit label and amount (owner ruled amount only). | the owner's ruling: art (a baked label) or a design change |
| 36 | In development, an unknown event type stops the machine in `EVALUATING` (the dev throw happens inside a notification). Production is unaffected. | maintenance |
| 39 | The debug `motion.step` bypasses Pixi's 100 ms clamp, so one big step can advance Stage B several lines. Unreachable in play. | a note: nobody needs to act |
| 40 | The credit glow is a tint (`0xffd24a`), not art; the pop's 1.06 and the gold are placeholders. | an art pass |
| 41 | The two bars cross over at different magnitudes (`100,000,000,000` is 20 px in the lobby, 19.08 px in the game). | a note: step 08 ruled the bars need not match |
| 42 | `fitText` fits the advance box, not the ink; ink can sit ~1.3 px outside. | the owner's ruling (only matters with a tighter box or another font) |
| 45 | A left screen's late reply is written with no ordering; an old `balance` can briefly overwrite a new prediction. | **step 25** (the socket pushes ordered balances) |
| 47 | C1's text and §9.3 disagree at the edge ("just under 3,602,879,701,896", which passes; `≤` vs `<`, unreachable with 50 lines). | maintenance (an edit of step 09's `tools/math-validate`) |
| 48 | `SpinSource` has **five** methods in code (`join`, `requestSpin`, `balance`, `roundState`, `leave`) and an optional abandon signal; ARCHITECTURE §7.1 shows three. | **maintenance: a known edit of ARCHITECTURE §7.1** |
| 49 | Both halves of §13 row 23 are built (balance at 22, round at 23); row 23's text still lists the balance rule. | **maintenance: a known edit of ARCHITECTURE §13 row 23** |
| 50 | A prediction can go negative when the bet exceeds the balance; the bitmap font may not carry a minus. Never reached. | the owner's ruling (should the stepper grey out unaffordable levels?); otherwise **step 29** |
| 51 | Leaving in the same turn as the press sends no spin; the result is right by an odd route. | **step 25** |
| 52 | A recovered `SETTLED` round ends on `result.balance`, not the recovery's current `balance` (equal in part 1). | **step 27** (resume: "the balance shown is the server's") |
| 53 | A leave during an outage leaves the prediction on the lobby's bar until the next server number. | **step 26** (the connection machine) |
| 54 | A platform restart during recovery strands it: `/round` answers 401 for ever and the message stays up. | **step 26** (a designed "your session ended"); process death itself is **step 28** |
| 55 | The fence set has no lifetime; every `UNKNOWN` adds an id that is never removed. | **step 28** (the database needs a rule) |
| 56 | The failure UI is one line of placeholder copy in the win box: no overlay, no "connection restored", no countdown; "CHECKING YOUR SPIN" lingers through a recovered `STOPPING`. | **step 26** (the reconnect overlay) |
| **57** | *(new at step 24)* **A ROUND record still does not pin the maths.** Debt 13 closed for the golden record, which now carries the maths hash. A round in the platform's ledger carries a seed and no maths identity, so replaying a disputed round still needs someone to know which math files were live. Fixing it is a contract change: the slot service would compute the maths hash at load and return it on every outcome. | **step 28** (when a round record is first a durable RECORD), or the owner's ruling |
| **58** | *(new at step 24)* **`lsof -ti:4100 \| xargs kill` KILLS THE PLATFORM TOO.** Steps 22 and 23 give that command to "stop the slot service". After any spin, the platform holds a keep-alive connection to :4100, so `lsof -ti:4100` lists both processes. Measured at step 24, where it took the platform down. The commands in this document use `lsof -ti tcp:4100 -sTCP:LISTEN`. | maintenance (correct the commands in steps 22–23's docs) |

**Where they land.**

- **Steps 25–28** own 12, 17, 45, 51, 52, 53, 54, 55, 56 and 57.
- **Maintenance** owns 8, 9, 16, 30, 33, 34, 36, 47, 48, 49 and 58. 48 and 49 are a known edit of
  ARCHITECTURE §7.1 and §13 row 23, and the obvious first maintenance pass.
- **The owner's ruling** is the deciding step for 2, 3, 4, 5, 7, 15, 18, 21, 24, 25, 28, 29, 31, 35, 42
  and 50.
- **The testing phase** is where 19 is tuned.
- **Phase 2** owns 14.

---

## 4 · What will look like a bug and is not

| what you see | why it is not a bug | the record |
|---|---|---|
| **The balance drifts UP over a long session.** | The placeholder paytable pays back more than it takes. Step 22's 100 autospins at 20,000 went from 50,000,000 to 63,860,000. Nothing has simulated it, deliberately. | debt 14 · phase 2 |
| **The reels feel slightly wrong**: too fast, the bounce too small or too big, the hold too long before AUTO. | Four timing numbers were invented to have a value and never tuned. Telling us what feels wrong **is** the tuning. | debt 19 |
| **A failed spin says one line in the win box** ("CHECKING YOUR SPIN", "YOUR BET WAS NOT TAKEN") with no overlay. | Placeholder copy where the art exists. The overlay is step 26's. | debt 56 |
| **The win box shows only the amount, never `WIN`.** | The box cannot fit both; the owner ruled amount only. | debt 35 |
| **Placeholder art has words baked into it** (tile titles, symbol ids). | Every asset is `placeholder-generated`. | debt 1 |
| **Reloading the page resets the balance to 50,000,000.** | No persistence: a reload is a new session (§9.4). | §2 above · step 28 |
| **The page reloads by itself, and the balance resets, while you run `pnpm -r build`.** | Vite serves `@rfs/contracts` from its built `dist/`; rebuilding it makes the dev server do a full reload, which opens a new session. Measured at step 24. | — |
| **Re-entering the game resets the bet to 20,000.** | The stepper's level is per entry (step 22). | — |
| **"Stop the slot service" also kills the platform.** | That is the command, not the code: an unfiltered `lsof -ti:4100` matches the platform's connection to it. Use `lsof -ti tcp:4100 -sTCP:LISTEN \| xargs kill`. | debt 58 |
| **A spin in a background tab freezes, and lands when you come back.** | Pixi's ticker stops in a hidden tab; the round was already settled on the server. | debt 21 |
| **STOP takes about half a second, not 0.2.** | `slamSettle` is a floor when STOP and the answer land together. | debt 28 |
| **After a platform restart mid-spin, "CHECKING YOUR SPIN" never goes away.** | The session died with the process; recovery keeps asking. Leave and come back. | debt 54 |
| **Two tabs on one session can overspend.** | The wallet race needs one repository call (step 28). | debt 12 |
| **`pnpm test` fails after you edit a math JSON file.** | The golden test is doing its job: new maths is a new machine. Its message says "THE MATHS CHANGED". If the edit was meant, paste both new hashes from `pnpm golden` into `golden.json` by hand and record why in `decisions.md`. | step 24 |
| **`pnpm slot:lambda` serves the OLD maths or code after an edit.** | It runs the package, not the repo. `pnpm deploy` rebuilds the package, the same rule as `pnpm slot`'s "edit, then restart". | step 24 |
| **`pnpm slot` and `pnpm slot:lambda` will not run together.** | Both are "the slot service" and both want :4100; the platform proxies to whichever answers. | step 24 |
| **`?debug=fsm` or `?debug=layout` disappears when you navigate.** | The router drops the query string. | debt 2 |

---

## 5 · What to try breaking — one page

**Start everything** (three terminals):

```bash
pnpm -r build && pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm dev
```

Open `http://localhost:5173/` and click the tile. **Stop a single service by its LISTEN socket**, never
by a bare `lsof -ti:<port>` (debt 58):

```bash
lsof -ti tcp:4100 -sTCP:LISTEN | xargs kill
```

**Stop everything:**

```bash
lsof -ti tcp:4000,4100,5173 -sTCP:LISTEN | xargs kill
```

### Playing

| try | expect |
|---|---|
| Spin, win, lose, hold for autoplay, tap to stop it | Every balance matches the platform's: `curl localhost:4000/balance -H "x-session-id: …"`, or `window.spinSource.balance()` in the console. |
| Hammer the spin button | Exactly one spin per answer (step 17). |
| Tap during a spin | STOP: all five land together; the grid still matches the payload (step 18). |
| Turbo on, then spin and win | Everything at 0.71×: reels, rollup, line cycle (steps 16, 20). |
| `−` and `+` on the stepper | 1,000 … 2,000,000; both dim at their ends and during a spin (step 22). |
| The balance pill at `topBar.model.balance = 100000000000000` | It shrinks to fit inside the pill; nothing reflows (step 21). |
| Leave and re-enter ten times | Nothing leaks; `window.slotStats().live` is 1 (steps 06, 12). |
| A forced win: `spinSource.debugForceOffsets([25,23,26,19,18])`, then spin | 940,000 over nine lines; Stage A then Stage B (steps 19–20). |

### Failure (step 23)

| try | expect |
|---|---|
| Stop the slot service (`lsof -ti tcp:4100 -sTCP:LISTEN \| xargs kill`), then press SPIN | The bet drops; CHECKING YOUR SPIN; the reels snap back; the bet returns without the gold; YOUR BET WAS NOT TAKEN. Start it again and the next spin works. |
| `kill -STOP $(lsof -ti tcp:4100 -sTCP:LISTEN)`, then SPIN | At ~5 s the platform gives up (504, round released), the client recovers, and the reels snap back. Then `kill -CONT …`. |
| `kill -STOP $(lsof -ti tcp:4000 -sTCP:LISTEN)`, then SPIN, with turbo on and off | 8 s either way before CHECKING YOUR SPIN; recovery keeps asking until `kill -CONT`. |

### The maths and the deploy (steps 09, 11, 22, 24)

| try | expect |
|---|---|
| Plant `"WILD"` at the start of reel 1's strip, then run `pnpm math:validate` / `pnpm slot` / `pnpm deploy` | All three refuse with rule R6's explanation. `pnpm deploy` says NOTHING WAS PACKAGED, and `.lambda/dragon-run` is gone. |
| Add a seventh bet level `3602879701897` to `betLevels.json` | `pnpm slot` and `pnpm deploy` refuse (C1). The module refuses on its own (§9.3), which is what a Lambda sees. |
| Edit any value in `reelStrips.json` or `paytable.json`, then `pnpm test` | The golden fails: "THE MATHS CHANGED", both hashes moved. |
| Edit only a `"note"` string in a math file | The maths hash moves and the spin hash does not, so the message says the edit changed no outcome. |
| Edit `timing.stopEase` or `timing.reel.speed` in `client/src/core/timing.ts` | The golden does not move: the client cannot reach it. The reels visibly change. |
| In `games/dragon-run/service/src/rng.ts`, change the warm-up `12` to `13`, then `pnpm test` | "THE CODE CHANGED": a "harmless" RNG refactor is a breaking change. |
| In `rng.ts`, replace the last three lines of `nextInt` with `void limit; return this.#next32() % maxExclusive;` | **The golden does NOT notice** (one rejection in ~270 million draws). See step 24 §5: the golden is a sample, not a proof. |
| `pnpm deploy`, then `pnpm slot:lambda` in place of `pnpm slot`, and play | The same game, served by the packaged Lambda handler. |
| After `pnpm deploy`, edit `.lambda/dragon-run/dragon-run/math/betLevels.json` past the ceiling, then `pnpm slot:lambda` | INIT FAILED with §9.3's message; every request answers 502, and the client says YOUR BET WAS NOT TAKEN. `pnpm deploy` rebuilds it clean. |

The full per-step lists, with the exact expected numbers, are in each step doc's **WHAT TO RUN, AND
WHAT TO TRY BREAKING**. Where those docs say `lsof -ti:4100 | xargs kill`, use the LISTEN form above.

---

## The proposed CLAUDE.md footer (debt 25)

`CLAUDE.md` is the owner's and was not edited. Its last line reads
`**Current step: 09 — The math data.**`. Proposed replacement:

```markdown
**Current phase: 1 part 1 is COMPLETE (steps 00–24). Testing. Part 2 (step 25) begins only when the owner says so.**
```
