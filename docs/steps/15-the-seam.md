# Step 15 — The seam

`ARCHITECTURE.md` §13 row 15, §7.1, §12.2.
**Done when:** *"The grid on screen always matches the payload that produced it."*

**The reels JUMP.** No motion, no easing, no stagger, no blur sheet, no ticker callback in the
reel path — step 16 owns all of it. There is no state machine (step 17), no tap/hold intents
(step 18), no win overlay (step 19), no rollup (step 21) and no bet stepper (step 22).

---

## 0 · THE DEBT LIST, RECONCILED

The maintenance pass after step 14 closed six items and deferred one, but never wrote a record
document — so step 14's doc still lists the pre-pass twenty-one. **This list is rebuilt from
`docs/decisions.md`'s twenty-three `2026-09-18 · Maintenance` entries and is the current one.**

**Closed by the maintenance pass, and struck from the list:**

| old # | item | what closed it |
|---|---|---|
| 9 | payline provenance | Appendix A's footnote and `ERRATA` §6.1 rewritten as a table of what actually happened |
| 10 | "twenty" is twenty-two | corrected in `ARCHITECTURE.md` §8.4 and `ERRATA` §6.1 |
| 11 | §12.2's worked `lineWin` example | replaced with two real events; the copy in `@rfs/contracts` too |
| 13 | `ERRATA` §6.2's 28× / 45× / 2,250× | recomputed to 36× / 215× / 10,750×; `math-validate`'s R6 message with it |
| 16 | §7.4's diagram | corrected to what is built, with the debit-after-call ordering argued |
| 18 | 340,000 is a three-payline figure | **closed in substance**: the 940,000 is ruled correct and `realData.test.ts` now asserts it, re-deriving 340,000 from the same result |
| 20 | row 23's done-when unsatisfiable | re-scoped, and generalised into the process-death rule — which caught row 27 as well |

**The surviving fourteen, renumbered, plus two the pass itself left behind:**

| # | was | item |
|---|---|---|
| 1 | 1 | **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text**, and the placeholder symbol art its baked id labels. |
| 2 | 2 | **`?debug=layout` does not survive a navigation.** Re-confirmed this step; the 21 regions were read by hard-loading the URL. |
| 3 | 3 | **The ten-lap tables' canvas pixel hash measures a cleared framebuffer.** Remedy available since step 13; taking it is the owner's. |
| 4 | 4 | **Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache.** |
| 5 | 5 | **The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does.** |
| 6 | 6 | **Pixi 8.20.1's `BitmapText` bounds are displaced upward.** A note for step 21. |
| 7 | 7 | **The grid will have two sources of truth** — `config.json` and §12.5's manifest, which still does not exist. `gameId` is stated in four places. |
| 8 | 8 | **`tools/math-validate` is not typechecked by `pnpm -r build`**, and is not importable as a function. |
| 9 | 12 | **`tools/assetgen/mock.py`'s win frames highlight three different symbols.** Deferred with the real blocker recorded: `verify.py` holds a CROSS-PLATFORM envelope for `mock-game.png` (0.002194 / 32.6) that cannot be re-derived from one machine. The fix's shape is recorded too. |
| 10 | 14 | **The startup gate does not survive deployment** — step 24 needs a deploy-time equivalent. Also true of §8.7's gate and the crash flag. |
| 11 | 15 | **The platform proxy has no upstream timeout**, on either route. `/spin` is the one that matters. Step 23. |
| 12 | 17 | **Two concurrent spins from one session with DIFFERENT `clientRoundId`s can race the wallet.** **This step's in-flight boolean is a client-side stopgap for it** — see §3. |
| 13 | 19 | **A recorded seed does not pin the maths it was rolled against.** Step 24's golden-hash territory. |
| 14 | 21 | **The placeholder paytable pays back more than it takes.** Quantifying it is step 24's and phase 2's. |
| **15** | — | **NEW. The maintenance pass's record is `docs/decisions.md` ALONE.** `docs/maintenance/misleading-numbers.md` was never written: the decisions survive as twenty-three entries, the raw output and the renumbered list did not. **Not worth reconstructing** — recorded here so nobody hunts for a missing file, and so the pass is not mistaken for undocumented. |
| **16** | — | **NEW. The control-character guard was not built.** Step 14 found two raw NUL bytes in `spinProxy.ts` — valid TypeScript, identical behaviour, and **invisible to the code, the diff, the typecheck and the lint**. It is the only defect class this project has met that no human review can catch. A ~3-line check in `tools/`. **A tool belongs in a maintenance pass, not in a step**, and this step deliberately did not build it. |

**One more is added by this step's own findings — see §6:**

| # | item |
|---|---|
| **17** | **§7.1's "the swap touches exactly one file" is true for SLOT traffic and not for the socket.** Step 25 opens one site-wide socket *"carrying both lobby and slot traffic"*, but `core/session.ts` (`POST /session/open`) and `lobby/catalog.ts` (`GET /games`) sit behind no seam at all. Found by this step's own grep. |

---

## 1 · What was built

### New files — one line each

| file | what it is |
|---|---|
| `client/src/core/SpinSource.ts` | **§7.1's interface, verbatim**, plus `newClientRoundId()`. **Today:** what everything above the seam is typed against. **Later:** unchanged — that is the entire claim. Kernel because step 25 replaces the transport for the whole site. |
| `client/src/core/net/HttpSpinSource.ts` | **The one file step 25 replaces.** `join` / `requestSpin` / `leave` over HTTP, and the only file above the services naming a route or a method for spins and configs. It ABSORBED `game/slotConfig.ts`, which was deleted. |

### Deleted

| file | why |
|---|---|
| `client/src/game/slotConfig.ts` | **`fetchSlotConfig` BECAME `HttpSpinSource.join`** rather than gaining a neighbour. A config path reachable without going through the seam is a path that does not have to change at step 25 — which is how a one-file swap quietly becomes a two-file swap. Every word of step 12's reasoning about *why the request looks like this* was carried across; only the door it is behind changed. |

### Changed files — what changed, why, and what would have broken

| file | what changed | why |
|---|---|---|
| `client/src/core/http.ts` | One optional parameter, `body`, `JSON.stringify`d with `Content-Type` set **only when there is one**. | `POST /spin` is the first request in the client with a body. A GET that announced a content type would describe a body it does not have and turn two simple requests into preflighted ones for nothing. |
| `client/src/core/layout.ts` | `game.spinButton` — `{ x: 1030, y: derived }`. | §3. "No coordinate appears anywhere except `core/layout.ts`." Y is the win box's own (both sit on the bar's centre line); X is the mockup's, which is the only place it exists. **Deliberately NOT added to `gameRegions.ts`** — the game still declares twenty-one regions, see §3. |
| `client/src/game/GameScene.ts` | A sixth parameter `onSpin`, the `bar.spin.idle` sprite, and `setSpinEnabled` on the interface. | §3. The scene draws and reports presses; it is handed a **callback** and knows nothing about sources, networks or results — the same narrowing `topBarHost` gets. |
| `client/src/game/GameScreen.ts` | Takes a `SpinSource`; `#spin()`; the in-flight boolean; `window.spin`; `leave` at teardown. **LOST its `session` parameter.** | §2, §3. The session parameter going away is the seam paying for itself — see below. |
| `client/src/main.ts` | Constructs `HttpSpinSource` once for the page; hands it to `GameScreen`; exposes it in DEV only. | **This is the one line step 25 changes.** `new SocketSpinSource(session)` goes here. |

**Not touched:** `games/**` (`git status games/` empty — math, assets and manifests byte-identical), `packages/**`, `services/**`, `ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md`, `CLAUDE.md`.

### THE SEAM PAID FOR ITSELF AT THE STEP THAT BUILT IT

`GameScreen`'s constructor **lost a parameter**. Step 12 gave it `session: Promise<SessionOpenResponse>` because the config request is per-player and had to name a session. All of that is still true — it is just no longer that file's problem. `SpinSource.join(gameId)` takes no session id, because **a session is a property of the CONNECTION rather than of the call**: `HttpSpinSource` holds the promise and awaits it per request, and at step 25 the socket has already identified itself and there is no id to pass anywhere.

The compiler found it, not a review: `#session is declared but its value is never read`.

---

## 2 · TWO THINGS PRESENT WITHOUT READERS

This project argues against fields and functions with no readers. **Both of these are real
exceptions**, and the argument is written out rather than left looking like an oversight.

### `leave(gameId)` does nothing over HTTP — and is called anyway

There is no connection to close. Part 1 is request/response, so leaving a game is not an event any
server can observe, and `HttpSpinSource.leave` resolves immediately.

**It exists, and `GameScreen.teardown` calls it, because part 2's `SocketSpinSource` needs the
call site to already be there.** §7.1's whole claim is that the swap touches ONE file. A `leave`
introduced at step 25 would mean swapping the implementation *and* finding the teardown *and*
adding a caller to it — three edits across two files, which is the claim failing at the moment it
is supposed to be cashed. **The no-op is what buys the claim.**

It is not quite a pure no-op, and the one honest thing it does is testable: it clears the source's
`#gameId`, so a source that has left cannot answer a `requestSpin` for a screen that is gone. Test
E measures exactly that.

### `balanceAfterBet` is received and not read

§12.2 has the client snap to `balanceAfterBet` and then **roll up** to `balance` during Stage A.
The rollup is **step 21**; the optimistic client-side debit it reconciles against is **step 22**.
With neither built, snapping to the mid-round number and stopping there would show a balance
missing the win — so this step takes `balance` and ignores the other.

**Step 21 is the reader.** §12.2 already argues for carrying it early, in its own words: *"adding a
field to a contract that already has live consumers is the miserable kind of change."* It is also
the field that makes step 22's prediction checkable, which is the only moment it can ever differ
in part 1 (one session, one wallet, one place spending money).

The `lineWin` events are in the same position: they arrive, they are kept on `#lastResult` so the
debug handle can print them, and **nothing draws them until step 19**. That is how this step's
940,000 is verified with no win overlay on screen.

---

## 3 · THE TEMPORARY BUTTON, AND THE ONE GUARD

### Real art, not a debug affordance — and the justification

**`bar.spin.idle` exists in the shell atlas at 180 × 64, anchored `[0.5, 0.5]`.** Four reasons:

1. **CLAUDE.md: "nothing an artist will draw is ever a `Graphics` call."** The artist has drawn
   this one. Drawing a placeholder rectangle over the top of it would be that rule inverted.
2. **The position belongs in `core/layout.ts` regardless.** Step 18 needs it; putting it there now
   means step 18 adds behaviour rather than coordinates.
3. **One frame is exactly "the affordance, not the behaviour".** `bar.spin.stop`,
   `bar.spin.auto` and `bar.spin.holdFill` are in the same atlas and are **not touched** — the
   `SPIN → STOP → AUTO` label and the hold-to-autoplay fill are step 18's three intents.
4. A DOM debug button floating over a letterboxed, scaled Pixi stage is its own positioning
   problem and would prove nothing about the seam.

**It is not in `gameRegions.ts`, and the game still declares twenty-one regions.** That list is the
RESERVED-space audit — rectangles held open so filling them later moves nothing — and this one is
now *filled* rather than reserved. A region for it would be built by `rectFromArt`, which that file
itself calls *"the tautology machine"*: a rectangle made out of the art's size can never disagree
with the art's size. It would add a row to the table and no check at all.

### ONE BOOLEAN, AND IT IS A STOPGAP — say so plainly

`#spinInFlight` is set before the request and cleared in a `finally`. `setSpinEnabled` changes
`eventMode` (which is what actually stops a press) and `alpha` (which is what stops it being a
button that is dead and looks alive).

**IT IS NOT A STATE MACHINE AND MUST NOT BECOME ONE.** §10 gives the spin FSM seven states and
**step 17** builds it; §10.3's *"every button's enabled state derives from the machine"* replaces
the two `setSpinEnabled` calls with one derivation.

**Why it cannot wait for step 17.** Debt item 12: two concurrent spins from one session with
DIFFERENT `clientRoundId`s can race the wallet on the server, because the balance check and the
debit are two calls. **Step 14's idempotency does not cover this** — that protects a *repeated*
id, and these are two *different* ids. A button that can be pressed twice before the first answer
arrives makes a server-side money bug reachable in one click, and a temporary button that can lose
money is not a temporary problem.

**WHAT IT DOES NOT COVER.** It is per-screen and per-client. **Two browser tabs on the same
session still race. A `curl` beside the page still races.** The real fix is server-side —
per-session serialisation, or a check-and-debit in one repository call — and it is still debt item
12. This closes the hole the button opens, not the hole underneath it.

It also, as a side effect, prevents the out-of-order corruption in test C. That is a second reason
to have it and not the reason it exists.

---

## 4 · WHERE `clientRoundId` IS GENERATED, AND WHY THERE

**In `GameScreen.#spin`, one per press, via `newClientRoundId()` from `core/SpinSource.ts`.**

`newClientRoundId` lives beside the interface and is **deliberately not called by any
implementation**. The contract is built around this id, so the canonical way to mint one belongs
with the contract — but **the decision to mint one is the caller's**, because it is the decision
*"this is a new round rather than a retry of an old one"*.

§7.1's signature is the enforcement: `requestSpin(betLevel, clientRoundId)` takes the id as a
**parameter**, so a source cannot invent one it is handed.

**Step 23 is what cashes this.** Its recovery re-sends the *same* id after a failure — that is
what makes a retry safe (step 14: one debit, one roll, one record, two identical replies) — and a
generator inside the transport would make every retry a new round, which is precisely what step
14's idempotency exists to prevent.

`crypto.randomUUID()`: no dependency, opaque, and deliberately unordered, the same reasoning as
`sessionId` — nothing downstream may start depending on rounds being countable.

---

## 5 · §8.7's FORCED OFFSETS REACHED THE CLIENT — WITHOUT TOUCHING §7.1's SIGNATURE

Test B needs the canonical spin **on screen**, which means the client must be able to send
`forcedOffsets`. Adding a third parameter to `requestSpin` was rejected: §7.1's signature is
quoted verbatim in `core/SpinSource.ts`, and changing the contract every file above the seam is
typed against — to carry a field that exists only for debugging — is the opposite of what the seam
is for.

So it lives on the **implementation**: `HttpSpinSource.debugForceOffsets(offsets | null)`, not on
the interface, reachable only through `window.spinSource`, which `main.ts` installs **under
`import.meta.env.DEV`** (substituted with `false` in a production build, branch dropped by Rollup).
`GameScreen` neither knows nor can reach it. It is **one-shot** — read and cleared as the request
is built — because a sticky force is how somebody spends an afternoon wondering why the reels never
move.

**The gate is still the server's.** Step 14 put it on the slot service, the only process that can
act on the field, and made it refuse loudly when shut. Nothing here grants permission; it only
asks, and against a normally-started service it gets a 400 saying the gate is shut.

---

## 6 · TEST D — THE SEAM IS REAL, AND ONE THING THE GREP FOUND

**The grep, unfiltered** — every line in `client/src/**` naming `fetch(`, `/slot/`, `'GET'`,
`'POST'`, `/session/open` or `/games`, comments excluded:

```
client/src/core/assets.ts
     50: return `/games/${encodeURIComponent(gameId)}/assets/manifest.json`;
    167: const response = await fetch(url);
client/src/core/http.ts
     78: method: 'GET' | 'POST' = 'GET',
     98: response = await fetch(url, init);
client/src/core/net/HttpSpinSource.ts
    138: const body = await requestJson<SlotConfig>(path, 'GET', sessionHeader(sessionId));
    216: 'POST',
client/src/core/session.ts
     62: const body = await requestJson<SessionOpenResponse>('/session/open', 'POST');
client/src/lobby/catalog.ts
     22: const body = await requestJson<GamesListResponse>('/games');
```

**For spins and configs, `HttpSpinSource.ts` is the only file.** That is the claim and it holds.
The other four are reported rather than filtered out, because a grep edited until it looks clean
is not a measurement:

* `core/assets.ts` — **art over HTTP**, not slot traffic. Step 06 drew this distinction
  deliberately: a URL segment is not a module specifier, which is why the tier lint never sees it.
* `core/http.ts` — the transport primitive the seam sits on. It names **no route**; the `'GET' |
  'POST'` is a parameter's type.
* `core/session.ts` and `lobby/catalog.ts` — `/session/open` and `/games`. **Neither is slot
  traffic and neither is behind a seam.**

**AND THAT LAST PAIR IS A FINDING (debt item 17).** §7.1 says part 2 is *"one site-wide WebSocket
… carrying both lobby and slot traffic"* and that *"the swap touches exactly one file"*. Both
sentences cannot be true together: `/session/open` and `/games` also move onto that socket, and
they sit behind no interface at all, so step 25 will have to change them too — or give them their
own seam first. **The `SpinSource` half of the promise is kept; the lobby half was never built.**
Raised, not acted on: inventing a `LobbySource` now would be a second seam with one implementation,
which is the guess CLAUDE.md names.

**The config demonstrably goes through `join`** — one page load, in order:

```
POST    http://localhost:4000/session/open              → 200
GET     http://localhost:4000/games                     → 200
OPTIONS http://localhost:4000/slot/dragon-run/config    → 204     (the X-Session-Id preflight)
GET     http://localhost:4000/slot/dragon-run/config    → 200     ← SpinSource.join
OPTIONS http://localhost:4000/slot/dragon-run/spin      → 204
POST    http://localhost:4000/slot/dragon-run/spin      → 200     ← SpinSource.requestSpin
```

and **the old path does not exist**: `game/slotConfig.ts` is deleted, and `git status` shows it
as `D`.

---

## 7 · ACCEPTANCE TESTS — raw output

<a name="a"></a>
### A · THE HEADLINE — the grid always matches the payload

**60 spins. Zero mismatches.** Run twice; the second run is the one that counts, because the
first compared the screen against `SlotModel.gridAt` — *the same function the screen had just
used*. The strengthened version derives the expected grid **in the test**, from §8.2 written out
against the config's own reelset, so `gridAt` appears on only one side:

```js
const expect = (stops) => [0,1,2].map(row => [0,1,2,3,4].map(reel => {
  const s = strips[reel]; return s[(stops[reel] + row) % s.length];   // §8.2, independently
}));
```

The other side is `window.reels.grid()` — **read back off the live display objects** via step 13's
`ReelView.readCells()`, not recomputed.

```
{ spins: 60, mismatches: 0, firstMismatch: null }
```

**AND IT CAN FAIL.** A control compares one spin's screen against a *different* spin's stops:

```
{ staleStops: [24,25,25,27,4], current: [23,22,2,24,4], matchesStalePayload: false }
```

First run, for the record: `{ n: 60, mismatches: 0, allOneRequestPerPress: true }` — one press,
one request, every time.

<a name="b"></a>
### B · The deterministic case — four steps agreeing on screen

`[25,23,26,19,18]` forced through §8.7, pressed through the real button path:

```
reelStops        [25, 23, 26, 19, 18]
totalWin         940,000          payingLines 9
balanceAfterBet  49,980,000       balance 50,920,000

gridOnScreen (read off the sprites):
  row 0   K     K      K      K   K
  row 1   10    WILD   WILD   A   Q
  row 2   PIC3  PIC2   PIC1   9   PIC3

line  1  10   x3  mult  2 =  40,000        line 14  K    x3  mult  2 =  40,000
line  2  K    x5  mult 15 = 300,000        line 34  K    x3  mult  2 =  40,000
line  8  K    x3  mult  2 =  40,000        line 38  K    x3  mult  2 =  40,000
line 12  K    x3  mult  2 =  40,000        line 49  K    x5  mult 15 = 300,000
line 13  PIC3 x3  mult  5 = 100,000
```

That grid is **exactly** step 10's hand-trace off Appendix B, step 11's replay off HTTP bytes,
step 13's drawing, and the maintenance pass's 940,000 ruling — now arriving as a payload from two
services and landing on the screen. Balance arithmetic: `50,000,000 − 20,000 = 49,980,000`;
`+ 940,000 = 50,920,000`.

Screenshot taken: five Ks across the top row, two wilds in the middle, top bar reading
`50,920,000`.

<a name="c"></a>
### C · Out-of-order responses cannot corrupt the grid

The platform's compiled output was patched to delay any round whose `clientRoundId` contains
`SLOW` by 2,000 ms; the client's guard was disabled with `if (false && …)`. **Both patches were
reverted afterwards and the platform rebuilt from source** — verified below.

**Guard DISABLED.** First press asks for `[0,0,0,0,0]` (slow); second press, 150 ms later, asks
for `[25,23,26,19,18]` (fast):

```
t+250ms   top row: K K K K K              ← the SECOND press's result lands first
t+1750ms  top row: K K K K K
t+2000ms  top row: PIC3 9 A PIC3 PIC2     ← the FIRST press's result arrives and REPLACES it
t+3250ms  top row: PIC3 9 A PIC3 PIC2
finalMatches: "the FIRST press — THE GRID IS SHOWING A STALE PAYLOAD"
spinsSent: 2
```

**Guard RESTORED**, identical sequence:

```
busyWhenSecondPressArrived: true
requestsSentForTwoPresses:  1
secondPressWasDropped:      true
t+500ms   top row: PIC2 9 10 K K          ← still the initial [5,4,7,6,2]
t+2000ms  top row: PIC3 9 A PIC3 PIC2     ← the only payload requested
t+3500ms  top row: PIC3 9 A PIC3 PIC2
finalMatchesTheOnlyRequestSent: true
```

Restoration verified: `in-flight guard intact: True`, `no BROKEN ON PURPOSE: True`,
`no __forceId hook: True`, `platform SLOW patch gone: True`.

<a name="e"></a>
### E · Ten laps

Lobby ↔ game ten times, **spinning once per lap**:

```
lap  1 | canvas 1 | ticker 2 | shared 6/6 | models c1/d0/live1  | configs  1 | spins  1 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap  2 | canvas 1 | ticker 2 | shared 6/6 | models c2/d1/live1  | configs  2 | spins  2 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap  3 | canvas 1 | ticker 2 | shared 6/6 | models c3/d2/live1  | configs  3 | spins  3 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap  4 | canvas 1 | ticker 2 | shared 6/6 | models c4/d3/live1  | configs  4 | spins  4 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap  5 | canvas 1 | ticker 2 | shared 6/6 | models c5/d4/live1  | configs  5 | spins  5 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap  6 | canvas 1 | ticker 2 | shared 6/6 | models c6/d5/live1  | configs  6 | spins  6 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap  7 | canvas 1 | ticker 2 | shared 6/6 | models c7/d6/live1  | configs  7 | spins  7 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap  8 | canvas 1 | ticker 2 | shared 6/6 | models c8/d7/live1  | configs  8 | spins  8 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap  9 | canvas 1 | ticker 2 | shared 6/6 | models c9/d8/live1  | configs  9 | spins  9 | after: live 0, canvas 0, slot=null reels=null spin=null game=null
lap 10 | canvas 1 | ticker 2 | shared 6/6 | models c10/d9/live1 | configs 10 | spins 10 | after: live 0, canvas 0, slot=null reels=null spin=null game=null

lap1EqualsLap10: true
```

**Ten entries, ten configs, ten spins** — `configs` stuck at 1 would have meant a module-level
cache, and every create/destroy counter would still have read perfectly. Six shared sources alive
throughout (the over-destroy check). All four handles `null` after leaving.

**The two lifetimes, accounted for separately.** `SlotModel` is **per-entry**: ten created, nine
destroyed at the point of measurement, `live 0` after the tenth leaves. `SpinSource` is
**per-page**: ONE instance, constructed in `main.ts` above the route table, outliving every
screen — which is what lets `configs`/`spins` be page-load totals at all.

**`leave` proved to do its one honest thing:**

```
after leaving  → requestSpin threw: "spin source: requestSpin was called before join.
                  A spin belongs to a game, and this source has not entered one."
after rejoining → resolved, stops 0,0,18,17,7
```

<a name="f"></a>
### F · Failure paths

**F1 · The slot service is down** (`:4100` killed; the platform up and answering) — **real,
end-to-end**:

```
HTTP 502  "the slot service for 'dragon-run' did not answer"
          "Nothing answered at http://localhost:4100/slot/dragon-run/spin. The game EXISTS …
           Start it with `pnpm slot`. THE ROUND WAS RELEASED: nothing was rolled and nothing
           was debited … There is no retry and no upstream timeout (step 23)."
gridUnchanged: true   balanceUnchanged: true   buttonUsableAgain: true
handlesStillAlive: slot=true reels=true spin=true
```

**F2 · The platform is down** — **real, at boot**. The loud failure box, `canvases: 0`, all four
handles `null`:

```
Could not load "dragon-run"
platform: could not reach http://localhost:4000/session/open. Is the platform service running?
  pnpm --filter @rfs/platform start …
```

> **AT SPIN TIME THIS COULD NOT BE DRIVEN IN THIS HARNESS, AND THAT IS STATED RATHER THAN
> GLOSSED.** Killing `:4000` makes the Browser pane **reload the page** — confirmed by setting
> `window.__marker`, killing only `:4000` (with `:5173` and `:4100` verified still up), and
> finding the marker gone. That is the preview tooling's behaviour, not the app's. A reloaded page
> re-boots, opens a new session, and the spin-time failure never happens. What *is* proved is the
> boot-time path above and F1, which is the same `requestJson` rejection branch reached through a
> live platform.

**F3 · A refused bet** — `betLevel 99` through the real source:

```
HTTP 400  "the slot service for 'dragon-run' refused this spin"
  upstream: "betLevel 99 is not a level on this machine"
            "betLevel is an INDEX into betLevels, not an amount of coins. This machine has 6 levels…"
```

**F4 · An unknown session.** Driven with a second `HttpSpinSource` holding an id the platform
never issued — same class, same method, same transport, same **live** platform, only the session
wrong, which is exactly what a restarted platform produces:

```
join  → HTTP 401 "unknown session '00000000-dead-beef-0000-000000000000'"
                 "Part 1 keeps sessions in memory (§9.4), so restarting the platform …"
spin  → "spin source: requestSpin was called before join."   ← join failed, so no game was entered
liveScreenStillWorks: true   balanceMoved: true
```

The last line matters: a second source failing changes nothing about the live screen's.

**Teardown after every one of these is the success path's** — see the ten-lap table, which spins
on each lap and leaves cleanly regardless.

<a name="g"></a>
### G · Still true

```
pnpm -r build        0 errors
pnpm lint            clean
pnpm test            # tests 58   # pass 58   # fail 0
pnpm math:validate   31 rules checked, all pass.
verify.py            PASS — non-text assets pixel-identical; text within their envelopes.
                     (run as `.venv/bin/python tools/assetgen/verify.py`)

git status games/    (empty — math, assets and manifests byte-identical)

THE CHUNK SPLIT:
  index.html loads exactly one entry: assets/index-Dz5CKGEi.js
  entry chunk 27,261 bytes, contains "pixi": FALSE
  25 chunks total; largest are WebGLRenderer (71,386), Geometry (65,328), GraphicsContext (61,717)
  the entry DOES carry "/slot/" — correct: HttpSpinSource is kernel and statically imported

one session per page load:
  POST /session/open → 200  (×1)
  GET  /games        → 200
  GET  /slot/dragon-run/config → 200   (+ its OPTIONS preflight)

lobby regions:  7
game regions:  21   ([debug] layout outlines on — 21 regions … all 21 agree with their art)
```

> **I did not measure the entry chunk's growth against HEAD.** The attempt built a mixed tree —
> `git checkout HEAD -- client/src` restores tracked files but leaves the two new untracked ones,
> `tsc` failed, and the size read back came from a stale `dist`. Rather than report a number from
> a failed build, the absolute figure and the Pixi absence are reported and the delta is not
> claimed. The working tree was restored from a snapshot taken beforehand and re-verified.

---

## 8 · FINDING — `window.game` WAS NEVER INITIALISED TO `null`

Step 12 recorded the rule when it fixed `window.slot` and `window.reels`:

> *"`null` FROM THE START, not `undefined`. The handle's whole job is to answer 'is there a model
> right now?', and `undefined` would make 'no game has ever been entered' and 'the handle is
> spelled wrong' the same reading."*

**`window.game` was missed.** Step 06 introduced it and only ever assigned it inside `#boot` and
`teardown`, so on every page load before a game was entered it read `undefined` — and
`window.game !== null` answered **true** with no game on screen and `canvases: 0`.

Found by this step's own failure-path test, which asked exactly that question while the platform
was down and got a confident wrong answer from a handle that had simply never been initialised.

**Fixed** — one line beside the three that were already right, with the history in the comment.
It is a one-line correction to a debug handle in a file this step already rewrites, applying a
rule the owner has already ruled on; it is reported here rather than folded in silently. The fix
is visible in test F4's re-run, where all four handles read `null`.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

Three terminals:

```bash
pnpm -r build && pnpm platform
```

```bash
pnpm slot
```

```bash
pnpm dev
```

Open `http://localhost:5173/dragon-run`. **Stop everything with
`lsof -ti:4000,4100,5173 | xargs kill` when you are done.**

### 1 · Press the button

It is the gold **SPIN** pill at the right of the bottom bar. The reels jump, the balance in the
top bar changes, and nothing animates.

### 2 · Check the grid against the payload BY HAND

```js
window.spin.last().reelStops
```

```js
window.reels.grid()
```

Now trace it yourself: for each reel, `reelStrips.json`'s strip at `(stop + row) % 30`. The three
rows `window.reels.grid()` prints must be exactly what you traced. **That is the step's
done-when**, and it is the check worth doing before any of the automated ones.

### 3 · The canonical spin, on demand

```bash
lsof -ti:4100 | xargs kill; pnpm slot:debug
```

then, in the console:

```js
window.spinSource.debugForceOffsets([25,23,26,19,18]); window.spin.press();
```

Five Ks across the top, two wilds in the middle, **940,000** across nine lines:

```js
window.spin.last().events.map(e => `line ${e.line} ${e.symbol} x${e.count} = ${e.win}`)
```

### THINGS WORTH TRYING TO BREAK

| try this | what should happen |
|---|---|
| Hammer the button as fast as you can | One request per answer. `window.slotStats().spins` rises by exactly one per completed spin. |
| Press, then immediately press again | The second press does nothing; the button is dim while busy. |
| `window.spin.busy()` mid-spin | `true`, and `false` again afterwards — including after a failure. |
| Kill `pnpm slot`, then press | A 502 naming `pnpm slot`. The grid and the balance do not move; the button comes back. |
| `window.spinSource.requestSpin(99, crypto.randomUUID())` | A 400: "betLevel 99 is not a level on this machine". |
| `window.spinSource.debugForceOffsets([0,0,0,0,30])` then press, gate open | A 400 naming **reel 5** and its own `n`. |
| Force offsets with `pnpm slot` (gate shut) | A 400 saying the gate is shut and how to open it. |
| `window.reels.setOffsets([5,4,7,6,2])` | Still works — step 13's handle is untouched, and it is the control a spin's result is checked against. |
| Enter and leave ten times, spinning each time | `window.slotStats()` shows configs and spins rising together, `live 0` after each exit. |
| Leave mid-spin | Nothing throws. The round settles on the server regardless (§7.4); the screen is simply gone. |
| `window.game`, `window.slot`, `window.reels`, `window.spin` on the lobby | All four `null` — see §8. |

---

## NOT DONE HERE

**NO MOTION** — no acceleration, no easing, no stagger, no overshoot, no `symbols-blur`, no ticker
callback in the reel path (**step 16**). NO state machine, no seven states, no `READY_TO_STOP`, no
button enabling derived from anything but the one boolean (step 17). NO tap/hold intents, no
`SPIN → STOP → AUTO` label, no fill sweep, no turbo — `bar.spin.stop`, `bar.spin.auto` and
`bar.spin.holdFill` are in the atlas and untouched (step 18). NO win overlay, no payline drawing —
the events arrive and are ignored (step 19). NO rollup, no counters, no `fitText` (step 21). NO bet
stepper, no optimistic debit, no prediction — `balanceAfterBet` arrives and is not read (step 22).
NO retry, no reconnect, no spin timeout (step 23). NO autoplay. NO evaluation in the client. NO
`games/dragon-run/manifest.json`. NO edits to the math JSON or the asset manifests. **NO
control-character guard — it is debt item 16 and it is a tool.** `ARCHITECTURE.md`,
`ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and `CLAUDE.md` untouched — the debt list is now
**seventeen** items and it is the owner's.
