# Slot Project — Consolidated Design Brief

**Status:** design complete for v1, nothing built yet · **Date:** 25 Aug 2026 · **Rev 2** — all open items answered
**Stack:** Pixi.js + TypeScript + Vite, serverless (static JSON) to begin with
**Nature:** personal learning project, not commercial or organisational work

This document merges two planning documents:

- **Part A — First Reel Blueprint:** the specification and build plan for the first slot.
- **Part B — The Hundred Slot Problem:** the platform architecture that lets this grow to many slots without the codebase rotting.

Everything marked **DECIDED** is settled and should not be re-litigated. Everything marked **OPEN** still needs input from the project owner.

---

## 0. How this project must be built — read this first

This is a **learning project**. The owner's explicit requirement is that he understands why every file in the codebase exists. That constrains *how* the work is done, not just what is built:

1. **One numbered step per working session.** The build order in §10 is authoritative. A session implements exactly one step and stops. No building ahead, no "while I was in there".
2. **Explain back.** Every session ends with one line per new file: what it does and why it exists. If that line is hard to write, the file is probably wrong.
3. **A decisions log.** A running `docs/decisions.md`, one line per choice with its reason.
4. **The owner runs each step.** Every step ends with something visible on screen that can be broken on purpose — change a JSON value, type a bad offset, spam a button.

**Do not deliver a working slot machine in one go.** That is an explicit failure condition for this project.

---

# PART A — THE FIRST SLOT

## 1. Product shape

### 1.1 Two screens, two bundles — DECIDED

```
entry (index.html) → lobby shell (DOM)  → [tile click] → game bundle (lazy) → Pixi GameScene
                                                          └ atlas + audio + logic
```

The **lobby is plain DOM/CSS, not Pixi.** The game is a separately-loaded bundle so a lobby visitor never downloads a game's atlases. The math JSON is *not* inside the bundle — it sits beside it as static files the game fetches.

### 1.2 Lobby — DECIDED

- 66px top bar (see §1.4)
- A "MOST POPULAR" row, 230px wide column, containing **one** game tile (animated; assets pending from the owner)
- The rest of the middle: dashed reserved space for future rows
- 86px bottom bar: reserved, empty

### 1.3 Game screen — DECIDED

- Background image
- Reel frame containing a 3-row × 5-reel grid
- Same 66px top bar, with `home` now enabled
- 78px bottom bar (see §1.5)
- One payline overlay drawn over the reels when a line wins

### 1.4 Top bar — 1180 × 66, identical on both screens — DECIDED

| Element | v1 behaviour |
|---|---|
| `home` | **Live.** Returns to lobby. **Disabled while in the lobby** — wire it to the router's current route, do not hide the button (the bar must never change shape between screens). |
| `profile` | Drawn and positioned. Click logs to console. Nothing else. |
| `balance` | **Live.** Shows the player's coin balance. |
| `store` | Drawn and positioned. Click logs to console. Nothing else. |
| `level bar` | Placeholder at a fixed percentage. No progression logic. |
| `menu` (hamburger) | Space only — not drawn in v1. |

"Inert" is a state that gets **built**, not a feature left out. The layout must be complete.

### 1.5 Bottom bar — 1180 × 78, game only — DECIDED

Left to right:

1. **Info `i` button** — 44 × 46. Drawn. Logs a click. **There is no paytable screen in v1.**
2. **Bet stepper** — height 46: `[− 44×46] [ value, padding 0 20 ] [+ 44×46]`, value shown with a `TOTAL BET` caption. **Drawn and positioned but inert in v1** — there is no bankroll and no bet ladder yet, so it displays a single placeholder value from `betLevels.json` and the − / + buttons do nothing. See §5.5.
3. **Win box** — 320 × 50, centred in the bar. Three states, see §1.7.
4. **Turbo** — 64 × 50. Its own separate toggle button, *not* a mode of the spin button.
5. **Spin button** — pill, height 56, padding 0 34, radius 28. Label switches `SPIN / STOP / AUTO`. See §7.

### 1.6 Reserved space — held in the layout, nothing drawn — DECIDED

| Region | Size / position |
|---|---|
| Jackpot meter strip (MINI/MINOR/MAJOR/MEGA) | 936 × 44 at (94, 80) |
| Left spacer | 64px wide, x 16–80 |
| Right spacer | 120px wide, x 1044–1164 |
| Lobby future tile rows | the rest of the lobby middle |
| Lobby bottom bar | 86px |

Reserving this space is deliberate: adding the jackpot meter later must move nothing.

### 1.7 The win box — three states — DECIDED

| When | Content |
|---|---|
| On entry, never spun (`IDLE`) | `PRESS SPIN TO PLAY` |
| After a spin with `totalWin === 0` (`IDLE`) | one of `GOOD LUCK` / `SPIN AGAIN` / `KEEP GOING` / `GOOD LUCK NEXT SPIN`, rotating |
| During win presentation (`PRESENTING`) | `WIN` label above the amount |

Rules: one line only — 320 × 50 has no room for two, and the amount must never be pushed out of view. The amount **replaces** the message rather than sitting beside it. Loss messages must not promise that a win is coming (avoid "you will win" — it asserts something the maths does not owe the player).

The box is a pure function of `(state, totalWin)` and needs no logic of its own.

### 1.8 Explicitly NOT in v1 — DECIDED

Free spins · scatter symbol · bonus symbol · expanding wild · sticky wild · hold & respin · jackpot mechanics (display space only) · level/XP progression · store functionality · portrait layout · RTP or volatility tuning · anticipation · **the paytable / info screen** · **sound** · **the hamburger menu** · **anything in the lobby bottom bar** · **a bankroll, a bet ladder, or balance debiting** (see §5.5).

All of the above are deferred deliberately, not forgotten. Each is listed in step 13+ of §10.

---

## 2. Symbols — DECIDED

**Ten symbols**, nine of which pay:

- **High pays:** `PIC1`, `PIC2`, `PIC3`, `PIC4`
- **Royals:** `A`, `K`, `Q`, `10`, `9`
- **Substitute:** `WILD` — stands in for any of the nine paying symbols

No scatter and no bonus symbol in v1.

**Art specification:** draw each symbol on a **180 × 180 square** (360 × 360 for @2x) and let the renderer centre it into the 178 × 180 cell.

**Atlas planning:** the four PICs will carry win animations; the royals stay static. Pack the animation frames into a **separate atlas** so the base atlas stays small and loads first — the reels can render before the win animations have arrived.

**Symbol identity is a string id in JSON** (`"PIC1"`, `"A"`, `"WILD"`), never an array index. Indices save nothing and make a strip file unreadable by hand, which defeats the point of an editable math folder.

---

## 3. Layout — 1180 × 800 logical — DECIDED

Chosen over the wireframe's 1180 × 600 because it makes the symbol cells square at full reel width. Scale-to-fit with letterboxing.

| Thing | Size | Position |
|---|---|---|
| Canvas (logical) | 1180 × 800 | — |
| Top bar | 1180 × 66 | (0, 0) |
| Bottom bar | 1180 × 78 | (0, 722) |
| Middle region | 1180 × 656 | (0, 66), padding 14 vertical / 16 horizontal |
| Reserved jackpot strip | 936 × 44 | (94, 80) |
| **Reel frame** | **936 × 574** | **(94, 134)** |
| Grid area (frame padding 10) | 916 × 554 | (104, 144) |
| **Symbol cell** | **178 × 180**, 6px gap | — |

- **Column centres (x):** 194, 378, 562, 746, 930
- **Row centres (y):** 235, 421, 607

There is 2px of slack horizontally and vertically inside the grid area; centre the grid to absorb it.

**All of these numbers live in one layout config object.** No coordinate appears anywhere else in the codebase. When the design shifts, only that object changes.

---

## 4. The spin model — DECIDED

### 4.1 Reel strips

Each reel has **its own strip**. Three symbols from each strip are visible on screen at a time — that is the 3 of the 3×5 grid.

**For v1, all five strips share a common length.** This is deliberate: it removes a whole class of off-by-one problems from the first build. The code must still be written with `% n` per reel (§4.2) so that differing lengths work later without a rewrite, because strip length and composition is where volatility eventually gets tuned, one reel at a time.

A slot may also have **more than one named reelset** — a base-game set and a free-game set, or sets chosen to serve particular maths scenarios. v1 has exactly one, but `reelStrips.json` should be keyed by set name (`"base": [...]`) rather than being a bare array, so adding a second set later is a new key rather than a new file format.

### 4.2 The rule, per reel

```
n      = strip.length
offset = rand(0, n - 1)

row0 = strip[ offset      % n ]     // top visible symbol
row1 = strip[(offset + 1) % n ]
row2 = strip[(offset + 2) % n ]
```

The offset is the index of the **top** visible symbol. The window wraps: with `n = 30`, offset 28 shows indices 28, 29, 0.

### 4.3 reelStops

```
reelStops: [5, 4, 7, 6, 2]
```

Five offsets, one per reel. **This array is the entire spin** — the same five numbers describe the same screen on the client today and from the server later.

### 4.4 Two consequences

1. **An offset is only meaningful next to its own reel.** Validate each one against that reel's own `n`, never a shared constant — otherwise reel 3 silently wraps somewhere unintended.
2. **The sprite pool does not care about strip length.** Rendering only ever sees three symbols, so `n` never reaches the reel renderer.

### 4.5 Debug mode — free

Because a spin is five numbers, a forced-offsets flag that reproduces any spin exactly is about five lines of code. Build it in step 05; it will be needed constantly from step 10 onward.

---

## 5. Money — DECIDED

### 5.1 Units

**Whole coins, no decimals. Plain JavaScript integers everywhere.** No `BigInt`.

Balance range: **100,000 → 100,000,000,000,000** (100 trillion).

Why this works: JavaScript is exact for integers only up to `Number.MAX_SAFE_INTEGER = 9,007,199,254,740,991` (16 digits). 100 trillion in whole coins is 15 digits and sits 90× clear. Had money carried cents, the safe ceiling would have been 90.07 trillion — *below* the target — and it would have worked all through testing before quietly rounding at the top.

### 5.2 How a win is calculated

**Each winning line pays against the WHOLE total bet. There is no division by the number of lines.**

For v1 the multiplier is simply **the number of matching symbols on that line**:

```
lineWin  = count × totalBet          // count is 3, 4 or 5
totalWin = sum of every winning line
```

- 3 of a kind on a line → `3 × totalBet`
- 4 of a kind on a line → `4 × totalBet`
- 5 of a kind on a line → `5 × totalBet`

This applies **per line that hits**, and it is the same for every symbol — `PIC1` and `9` pay identically in v1. That is intentional: it keeps every win checkable by hand, which is the point of the first build.

Worked example: bet **100,000**, four lines each hitting 3 of a kind.

```
3 × 100,000 = 300,000 per line
× 4 lines   = 1,200,000 total win
```

**Write the formula so per-symbol multipliers can arrive later without a rewrite:**

```
lineWin = count × symbolMultiplier × totalBet     // symbolMultiplier = 1 for every symbol in v1
```

**Consequences:** bet levels have no divisibility constraint, and because every multiplier is a whole number (§5.4) every product is an exact integer — **no rounding rule is needed anywhere.**

### 5.3 The ceiling — deferred, but the number is known

Because a win is a *multiple* of the bet, the balance is not the number at risk:

```
maxBet × maxTotalMultiplier  <  9,007,199,254,740,991
```

Under the v1 formula the worst theoretical case is trivial to state: 50 lines × 5 of a kind = **250 × the bet**. So the safe ceiling is:

```
maxBet  <  9,007,199,254,740,991 / 250  ≈  36,000,000,000,000     (36 trillion)
```

**This assertion is deferred with the bet ladder** (§5.5) — there is no maximum bet to check yet. Write it the moment `betLevels.json` gains real values, computed from the paytable at math-module load so it fails loudly at startup. Then the day someone adds a bigger symbol multiplier or a bigger bet level, the game refuses to start rather than paying a wrong number.

(In practice the true maximum is far lower — fifty overlapping paylines cannot all land 5 of a kind on fifteen cells — but the theoretical bound is the one that is safe to assert.)

### 5.4 Every multiplier is a whole number — DECIDED

No fractional multipliers anywhere. There is therefore **no rounding rule**, and every win is an exact integer by construction. If a fractional multiplier is ever introduced, a floor rule applied once inside the maths becomes necessary — but that is not the case now.

### 5.5 No bankroll in v1 — DECIDED

v1 has **no bet ladder, no balance debiting and no crediting.** Specifically:

- `betLevels.json` exists and holds **one placeholder value**, used by the maths as `totalBet`
- the bet stepper is drawn and shows that value; the − / + buttons do nothing
- the balance in the top bar is a **display value from config** — it is not debited on spin or credited on win
- the win box still shows the real `totalWin` for the spin, computed against the placeholder bet

Everything about the *format* of money in §5.1 and §5.6 still applies, because the numbers are still displayed. Only the wallet mechanics are absent.

### 5.6 Display

- Full digits with separators below 1,000,000; abbreviated above: `1.25M`, `84.12B`, `100T`
- **Size the balance pill and win box for the longest string they can ever hold**, not the current one — otherwise the bar reflows mid-rollup
- Use tabular (fixed-width) figures for anything that counts up, or digits visibly jitter
- Ease the rollup over a fixed duration; do not add a fixed amount per frame (a 100T win would take an hour). Turbo snaps to the final value
- Never call `toLocaleString` inside the ticker — format on change, cache the string

---

## 6. Paylines and scoring — DECIDED

### 6.1 Paylines

**50 fixed paylines.** A payline is five row indices, one per reel. All 50 live in `paylines.json`, and the overlay renderer draws whatever is in that array — **no line is ever hand-drawn**.

**Ordering convention — DECIDED.** The first three lines are the three straight rows, in this order:

```
line 1  [0,0,0,0,0]     top row
line 2  [1,1,1,1,1]     middle row
line 3  [2,2,2,2,2]     bottom row
```

**Lines 4–50 — PLACEHOLDER, generated, replace when the real set arrives.** Generated by a reproducible rule so the table can be regenerated or checked at any time: enumerate every 5-tuple over rows {0,1,2} where adjacent reels differ by at most one row (99 such patterns exist), then sort by number of direction changes, then lexicographically, and take the first 50. That rule puts the three straights first automatically and produces conventional-looking lines with no jumps.

```
 1  [0,0,0,0,0]   11  [1,1,1,1,0]   21  [0,0,0,1,2]   31  [0,1,2,2,2]   41  [1,2,1,1,1]
 2  [1,1,1,1,1]   12  [1,1,1,1,2]   22  [0,0,1,0,0]   32  [1,0,0,0,1]   42  [1,2,2,1,1]
 3  [2,2,2,2,2]   13  [1,1,1,2,2]   23  [0,0,1,1,0]   33  [1,0,0,1,1]   43  [1,2,2,2,1]
 4  [0,0,0,0,1]   14  [1,1,2,2,2]   24  [0,0,1,1,2]   34  [1,0,1,1,1]   44  [2,1,0,0,0]
 5  [0,0,0,1,1]   15  [1,2,2,2,2]   25  [0,0,1,2,2]   35  [1,1,0,0,1]   45  [2,1,1,0,0]
 6  [0,0,1,1,1]   16  [2,1,1,1,1]   26  [0,1,0,0,0]   36  [1,1,0,1,1]   46  [2,1,1,1,0]
 7  [0,1,1,1,1]   17  [2,2,1,1,1]   27  [0,1,1,0,0]   37  [1,1,1,0,1]   47  [2,1,1,1,2]
 8  [1,0,0,0,0]   18  [2,2,2,1,1]   28  [0,1,1,1,0]   38  [1,1,1,2,1]   48  [2,1,1,2,2]
 9  [1,1,0,0,0]   19  [2,2,2,2,1]   29  [0,1,1,1,2]   39  [1,1,2,1,1]   49  [2,1,2,2,2]
10  [1,1,1,0,0]   20  [0,0,0,1,0]   30  [0,1,1,2,2]   40  [1,1,2,2,1]   50  [2,2,1,0,0]
```

Distribution: 3 straight lines, 16 with a single step, 31 with two steps. Every line is unique and no line jumps more than one row between adjacent reels.

### 6.2 How one line is scored

1. Read the symbol under the line on each reel, left to right
2. `WILD` stands in for any of the nine paying symbols
3. Count consecutive matches **starting from reel 1 only** — a run that does not begin on reel 1 does not pay
4. A run of 3, 4 or 5 pays; a run of 1 or 2 pays nothing
5. `win = count × totalBet` (see §5.2)

`totalWin` = every winning line added up.

**A line may pay more than one combination — DECIDED for v1.** Where a line legitimately satisfies two different reads (typically because wilds allow it — `W W PIC1 PIC1 K` can be read as four `PIC1` or as two `WILD`), **v1 pays both** rather than only the higher one.

> This departs from slot convention, where a line pays only its best combination. It inflates payouts and it will need filtering later. It is recorded here as a **deliberate temporary simplification** — the owner intends to add the filtering when QA work begins. Whoever builds this should keep the "which combinations did this line satisfy" step separate from the "which of them do we pay" step, so that adding a best-only filter later is a change in one function rather than a rewrite of the evaluator.

### 6.3 The paytable — structure only in v1

In v1 **no per-symbol paytable is needed**, because the count *is* the multiplier and every symbol pays the same (§5.2). Create the file anyway, with every multiplier at `1`, so the evaluator reads its multipliers from data from the very first day:

```json
{
  "PIC1": { "3": 1, "4": 1, "5": 1 },
  "PIC2": { "3": 1, "4": 1, "5": 1 },
  "…":    { "3": 1, "4": 1, "5": 1 }
}
```

Nine paying symbols × 3/4/5 of a kind = 27 entries, all `1` for now. Filling in real values later is editing a JSON file, not changing code.

**When real values do arrive: one file, two readers.** The evaluator and the paytable screen must read the same numbers so they cannot disagree, and because nothing in the file depends on the bet, the screen shows `count × multiplier × totalBet` and recalculates every row the moment the bet changes. **The paytable screen itself is not in v1** — the `i` button is drawn and logs a click.

### 6.4 Where the win line is shown

The bottom bar's centre is a fixed 320 × 50 win box, so **winning lines must be shown over the reels**, not in the bar. The presentation cycles the winning lines it was handed; it never runs the scoring rule itself.

---

## 7. The spin button — three intents — DECIDED

This is a **second, smaller state machine in the input layer**. It turns pointer events into *intents*; the game state machine (§8) decides whether each intent is currently legal.

| Gesture | Result |
|---|---|
| tap (in `IDLE`) | spin starts; label becomes `STOP` |
| tap again (in `SPINNING`) | reels slam to their stops; state → `STOPPING` |
| hold 600 ms (in `IDLE`) | autoplay on; label becomes `AUTO` |
| tap (in autoplay) | autoplay stops after the current spin |

Implementation notes:

- **A hold is invisible.** The pill needs a fill that sweeps across it while held, or nobody discovers the gesture.
- On touch, a long press fires the browser's context menu unless you use **pointer events** and cancel it. Do not build this with a `click` listener.
- **Autoplay is not a state of the spin machine.** It is a small separate controller that fires `SPIN_PRESSED` whenever the machine returns to `IDLE`.

**Turbo** is its own button and its own concern: a **time scale** on the state machine, not a second set of animations. It must shorten the `PRESENTING` state too, or fast spins still feel slow.

---

## 8. The spin state machine — DECIDED

### 8.1 The six states

| State | Meaning |
|---|---|
| `IDLE` | controls live |
| `SPIN_REQUESTED` | awaiting the result |
| `SPINNING` | reels free |
| `STOPPING` | reels landing left to right |
| `EVALUATING` | reading the result |
| `PRESENTING` | cycling lines, rolling up the counter |

### 8.2 The transition table — this is the authoritative definition

```ts
export const transitions = {
  IDLE:           { SPIN_PRESSED: 'SPIN_REQUESTED' },
  SPIN_REQUESTED: { RESULT_RECEIVED: 'SPINNING' },
  SPINNING:       { STOP_PRESSED: 'STOPPING', MIN_TIME_ELAPSED: 'STOPPING' },
  STOPPING:       { REELS_LANDED: 'EVALUATING' },
  EVALUATING:     { WINS_FOUND: 'PRESENTING', NO_WINS: 'IDLE' },
  PRESENTING:     { PRESENTATION_DONE: 'IDLE' },
} as const
```

Keeping it as a **table rather than a pile of `if`s** means the whole game's legal moves read in ten seconds, and adding free spins later is adding rows.

### 8.3 Three files

```
src/core/
  states.ts             // states, events, the transition table   — data
  GameStateMachine.ts    // ~60 lines: send(), can(), onChange()   — mechanism
  GameController.ts      // reacts to state changes, drives Pixi   — behaviour
```

### 8.4 The rule that kills the bug class

```ts
send(event) {
  const next = transitions[this.state]?.[event]
  if (!next) {
    console.debug(`[fsm] ignored ${event} in ${this.state}`)
    return false          // illegal events are IGNORED, not thrown
  }
  ...
}
```

Spam the spin button during `STOPPING` and nothing happens, because `STOPPING` has no `SPIN_PRESSED` row. Double spins and stop-during-evaluate die here.

Two disciplines: **nothing outside the machine assigns `state`** (everything calls `send`), and **entering a state starts the work; the work reports back with an event** (the machine never polls).

### 8.5 Every button's enabled state derives from this machine and nothing else

```ts
fsm.onChange((to) => {
  ui.setEnabled({
    spin: to === 'IDLE' || to === 'SPINNING',
    bet:  to === 'IDLE',
  })
  ...
})
```

### 8.6 What becomes a state later, and what never does

**Real future states:** `FREE_SPINS_INTRO`, `FREE_SPINS_OUTRO` (the banners block input), `ERROR` and `RECOVERING` (when a real server exists and a spin request goes unanswered — resuming an incomplete round is real slot behaviour), `BONUS_PICK`.

**Never states — these are flags or context:** turbo, anticipation, sound on/off, big-win banners (a phase inside `PRESENTING`).

**Never states — these are separate machines:** autoplay, the spin button's input machine, asset loading, open overlays.

**Free spins reuses the same six states.** Only `context` changes:

```ts
context = { mode: 'base' | 'free', spinsLeft: 0, multiplier: 1 }
```

This is what prevents state explosion. Six states, not forty.

### 8.7 On XState

Not recommended for this project. Sixty lines written by hand are readable and debuggable; XState's actors/guards/services would sit between the owner and the concept he is trying to learn. Revisit only if genuinely nested states appear.

### 8.8 Build a debug overlay

A corner overlay showing the current state and the last ten transitions. Ten minutes of work; turns every future "why didn't it spin?" into something you can just look at.

---

## 9. The math / presentation seam — DECIDED

### 9.1 The interface

```
SpinSource.requestSpin(betLevel) → SpinResult
```

- **Today:** `LocalMathSource` — `fetch`es `/math/*.json`, rolls the offsets, scores the lines, returns the result.
- **Later:** `RemoteSource` — `POST /api/spin`, no maths on the client. **Same interface, same payload.** Nothing above the seam changes.

### 9.2 fetch, never import

The math JSON must be **fetched at runtime, not imported**. An import is baked into the bundle at build time, so changing a reel strip would need a rebuild — and the call site would have to change again when the server arrives. Fetching from `/math/` today and `/api/` tomorrow is the same line with a different URL.

Files:

```
public/math/lucky-reels/
  reelStrips.json
  paylines.json
  paytable.json
  betLevels.json
  symbols.json
  config.json
```

**"Edit a file, reload the page, the game changes" must be true.**

### 9.3 The payload

```js
SpinResult {
  schemaVersion : 1,
  reelStops     : [ 5, 4, 7, 6, 2 ],
  totalWin      : 1200000,

  events        : [
    { type: "lineWin",  line: 7, symbol: "PIC1", count: 3, mult: 3,
      cells: [ [0,1], [1,1], [2,1] ],        // [reel, row]
      win:   300000 },
    // ... one per winning line
  ]
}
```

`events` is an **ordered list of things that happened**. Every question the presentation could ask is already answered: which line, which symbol, how many of it, which cells to light up, how much it paid.

In v1, `mult === count` and `win === count × totalBet` (§5.2). Keep `mult` as its own field anyway — when per-symbol multipliers arrive, `mult` becomes `count × symbolMultiplier` and no consumer of the payload changes.

### 9.4 The hard rule

**The presentation layer never opens the paytable, the reel strips or the payline table.** It renders the payload. A useful acceptance test for step 10: *deleting every paytable import from the presentation folder breaks nothing, because there wasn't one.*

### 9.5 Event dispatch

The core plays the event types every slot has (`lineWin`, reel stops, rollup) and hands anything it does not recognise to the current game's handler registry.

- **In development:** an event with no registered handler **throws**. A mistyped event name must not become a feature that silently does nothing.
- **In production:** the same case is logged and ignored, so a payload from a newer server cannot break an older client.

This is what makes features additive: adding one adds an event type and a handler in one game package, and the core is not edited at all.

---

## 10. Build order — one step per session

| # | Step | What | Learn | Done when |
|---|---|---|---|---|
| **00** | Project skeleton | Vite + TS + Pixi; one centred rectangle that survives a resize. The `core/` and `games/lucky-reels/` split, the `manifest.json`, and the registry — all in place from the first commit. | What `Application`, `stage` and `ticker` are; how the dev server finds files | The rectangle is crisp on high-DPI and survives a resize |
| **01** | Render the lobby | Plain DOM/CSS. The whole top bar: home (disabled), profile, balance, store, level bar, menu space. Middle area, reserved bottom bar. **No Pixi on this page.** | Why the lobby is deliberately not Pixi; that "inert" is a state you build | Profile and store log a click, home is visibly disabled, the level bar sits at a fixed %, the bar holds layout at narrow widths |
| **02** | Add the tile | The "MOST POPULAR" row with one tile, driven by an array of tile configs — id, title, thumbnail, route | Config-as-data: game #2 is one more object in an array, not new markup | Clicking the tile navigates to the game route with the id in the URL |
| **03** | The game shell | Pixi boots: background, reel frame as an empty outline, same top bar with home enabled, bottom bar with the win box reading `PRESS SPIN TO PLAY` | Scene lifecycle and **teardown** — removing ticker listeners and destroying textures on exit | Entering and leaving ten times doesn't grow memory or double up listeners |
| **04** | Layout config | 1180 × 800, scale-to-fit with letterbox, every rectangle from §3 in one config object | Why coordinates never get sprinkled through files | Reads correctly on a laptop, a wide monitor and a narrow window, reserved regions still empty |
| **05** | Math folder and the seam | `/math/*.json`, the `SpinSource` interface, `LocalMathSource`: roll one offset per reel (common strip length in v1), take each window with the wrap, score the 50 lines as `count × totalBet` against the placeholder bet, return the full `SpinResult`. **Nothing visual.** | The whole of §4 and §9. The evaluator is pure — unit-test it here with no Pixi running. Keep "which combinations matched" separate from "which we pay" (§6.2) | A hand-written grid produces the win total you worked out on paper; editing a JSON file changes the result after a plain reload; a forced-offsets flag reproduces the same spin every time |
| **06** | Static reels | Draw the 3×5 grid from the strips at hand-typed offsets, inside a masked container, using a sprite pool | Atlas loading, masking and pooling — while it's standing still | Typing `[5,4,7,6,2]` puts exactly the symbols on screen you can trace by hand in the strips |
| **07** | Spin motion | Reels accelerate, blur, land on the offsets the maths produced — staggered left to right, ease-out with a small overshoot | Delta-time animation on the ticker, which is what later lets turbo be one multiplier | The landed grid always matches the result logged before the spin started |
| **08** | The state machine | §8 as three real files, every button's enabled state derived from it, plus the debug overlay | Why an illegal event is ignored rather than thrown | Hammering the spin button produces exactly one spin, and you can watch why in the overlay |
| **09** | Button intents + turbo | §7: tap / tap-again / hold, label switching `SPIN → STOP → AUTO`, fill sweep while held. Turbo as a time scale | Separating input intent from game state — two small machines talking | A long press never opens a context menu on touch; auto stops on the next tap |
| **10** | Reading the wins | Render what the result already contains: the total in the win box, and one static overlay drawn from a `lineWin` event's `cells`. No cycling, no animation | That the presentation imports nothing from the maths — only the payload | Deleting every paytable import from the presentation folder breaks nothing, because there wasn't one |
| **11** | Win presentation | Highlight winning symbols, cycle the line wins over the reels one at a time, roll the counter up, small/big/mega tiers, loss message when `totalWin` is 0 | How much of the feel comes from the rollup and the line cycle rather than the maths | Turbo shortens the whole presentation, not only the reels |
| **12** | Numbers on screen | The bet stepper drawn with its single placeholder value from `betLevels.json` and inert − / + buttons. One formatter turning integers into `84.12B`. The balance shown from config. **No debiting, no crediting, no bet ladder** (§5.5) | Everything in §5.6 — why the pill is sized for the longest string it can ever hold, not the current one | A balance of 84,120,500,000 neither overflows its pill nor reflows the bar mid-rollup; the win box counts up correctly against the placeholder bet |
| **13+** | Then, one at a time | **The bankroll** — real bet ladder, balance debit and credit, and the §5.3 ceiling assertion. **Per-symbol paytable values** and the best-combination-only filter (§6.2). Then: sound · the paytable / info screen · the hamburger menu · the lobby bottom bar · the jackpot meter · scatter and bonus symbols · free spins · level and store · portrait. And only after all of that, the real server behind `RemoteSource`. | Whether the seam in §9 held — each of these should touch one layer, not all of them | — |

---

## 11. Reel rendering mechanics — DECIDED

The reel is **not** a tall scrolling image.

- A **masked container** per reel, with a pool of **7 sprites**: 3 visible + 2 buffer rows above + 2 below. The buffers mean the mask never reveals an empty cell.
- The sprite that leaves the bottom **moves to the top and swaps its texture** to the next symbol on the strip. **Nothing is created or destroyed while spinning.**
- Motion is `y += speed × delta` on `app.ticker`, **not** wall-clock tweens. This is what lets turbo be a single time-scale multiplier.
- For motion blur, **pre-render blurred symbol variants into the atlas.** Do not run Pixi's blur filter on five containers every frame.
- One texture atlas for symbols, separate ones for UI and background — adopt this habit from the start.

---

# PART B — PLATFORM ARCHITECTURE

## 12. The problem being solved

The owner's professional experience: app code, art and engine in separate repos; check out the branch for slot 47; symlink them together; minify; ship to S3; the lobby pulls a slot's bundle on demand. Every part of that is sound, and it is why slot 47 can never break slot 3.

**The one flaw: "branch per slot" means "copy of the engine per slot."** Once copied, each one drifts. There is no shared artefact left to fix, so a legacy bug found across 100 slots costs 100 checkouts, 100 reviews and 100 deploys.

The root cause stated precisely: **the shared code was duplicated instead of depended upon.**

The goal is both properties at once: per-slot isolation *and* fleet-wide fixability.

---

## 13. Three tiers, three change policies — the target shape

One engine with 100 feature flags fails because every slot's behaviour runs through shared branches. A hundred forks fails the other way. The way out is to split "the engine" by **how often each part is allowed to change**.

### Tier 1 — Kernel: one, small, boring, stable

Loop + ticker · scaling and resolution · asset loader · audio bus · money and formatting · the `SpinSource` contract · the state machine skeleton · telemetry.

- **Blast radius:** everything.
- **Change policy:** additive only. A major version is a deliberate, staged migration.
- **Most legacy bugs that reach 100 slots live here** — resize maths, audio unlock on iOS, a leaked ticker listener, number formatting. Exactly the ones you want to fix once.

**The kernel is thinner than instinct suggests. Reel behaviour is NOT in it.** Nudging, sliding windows and cascades live one tier up.

### Tier 2 — Capability packages: many, small, each versioned

`@reels/classic-spin` · `@reels/nudge` · `@reels/sliding` · `@feature/free-spins-classic` · `@feature/hold-respin` · `@ui/bar-classic` · `@present/line-cycle`

- **Blast radius:** only the slots that use that package.
- **Change policy:** semver per package. A fix to nudge reaches only nudge slots.
- **This is where "every slot has a different free game" goes.** Not one implementation with 100 flags — N variants as separate packages, and slots sharing a variant share its fixes.

### Tier 3 — Slot package: one per slot

`manifest.json` · theme · math data · asset atlases · a little glue.

- **Blast radius:** 1 slot.
- **Change policy:** diverge freely, in any style. **Nothing depends on it.**

### The rule that makes it work

**Dependencies point inward only: Tier 3 → Tier 2 → Tier 1, never back.** Enforce with a lint rule, not memory.

**The litmus test:** any `if` inside the kernel that names a game or a feature is a bug. Search the kernel for the name of any game or feature; every hit is a defect.

---

## 14. Manifest-driven loading — BUILD THIS NOW

This is the starting design, and the versioning machinery in §15–§17 is what it grows into *when deployments start diverging* — not one hour before.

**Important reassurance:** while there is a **single deployment**, fleet-fixability is already free. The hundred-slot problem is caused by every slot owning a *copy* of the engine. If the engine lives in one folder that all slots load from, a fix is one edit and every slot has it on the next deploy — no versions, no matrix. **Versioning only becomes necessary the day two slots must run different engine builds.**

### 14.1 The load sequence

```
tile pressed → fetch manifest.json → resolve roles via registry
             → load CRITICAL assets (progress bar) → boot the slot
                                                   ↓ after first paint
                                          load DEFERRED assets
```

### 14.2 The manifest — declare what the slot IS, not which files it uses

```json
{
  "manifestVersion": 1,
  "id":   "lucky-reels",
  "name": "Lucky Reels",

  "grid":   { "reels": 5, "rows": 3 },
  "canvas": { "w": 1180, "h": 800 },

  "reel":     "classic",
  "bar":      "classic",
  "features": [],

  "math": "math/v1",

  "assets": {
    "critical": [ "assets/v1/symbols.atlas.json",
                  "assets/v1/frame.png",
                  "assets/v1/bg.jpg" ],
    "deferred": [ ]
  }
}
```

A future slot would read `"reel": "nudge"`, `"features": ["freeSpins.classic", "expandingWild"]`.

A manifest that lists **file paths for behaviour** is a build artefact — rename a file and the slot breaks, and you cannot tell what the game does by reading it. A manifest that names **roles** reads like a description of the slot, and the file layout underneath becomes an implementation detail. Assets are the exception: those genuinely are a list of things to download.

### 14.3 The registry — how a name becomes a module

```ts
// core/registry.ts — a flat map. No branching, one line per implementation.
export const reels = {
  classic: () => import("../reels/classic"),
  nudge:   () => import("../reels/nudge"),
}
export const features = {
  "freeSpins.classic": () => import("../features/freeSpinsClassic"),
  "expandingWild":     () => import("../features/expandingWild"),
}

// core/loadSlot.ts
const m = await fetchManifest(id)
assertKnown(reels, m.reel)        // throws, and lists the valid names
const reel  = await reels[m.reel]()
const feats = await Promise.all(m.features.map(f => features[f]()))
```

**Do not write `import("../reels/" + m.reel)`.** A computed path cannot be analysed by the bundler, so it either fails outright or forces you to ship every reel type to every slot — and a typo becomes a runtime 404 instead of a build error. A registry is one added line per implementation and it is **a map, not a branch**.

### 14.4 Six rules that keep this healthy

1. **Roles, not files.** The manifest says what the slot *is*; paths are derived from that, never the reverse.
2. **Map, not path.** A registry of static imports, so the bundler sees every module and a typo fails at build time.
3. **Fail loudly.** `"reel": "nudje"` must throw *unknown reel "nudje"; known: classic, nudge* — never silently fall back to a default. A silent fallback turns a typo into a slot that ships with the wrong reels.
4. **Two asset lanes.** Critical blocks the loading bar; deferred arrives after the first spin is possible. One key, seconds of load time. Without it the bar waits on a 6MB free-spins background most players never reach.
5. **Never a program.** Names, numbers and lists only. **The moment the manifest wants an `if`, that logic belongs in the slot's code file** — otherwise you have invented an untyped, untestable language and stored it in JSON.
6. **Version it.** `manifestVersion: 1` from the very first one.

### 14.5 The drift check — automate early

The failure this design invites is a quiet mismatch: the manifest declares `freeSpins.classic` but the maths never emits a free-spins event, so the feature loads and never fires. Or the reverse.

Cross-check at load time in development: every declared feature must register at least one handler, and every event type the maths can emit must have a handler registered. Two loops, ten lines.

---

## 15. CDN layering — LATER

What §14 grows into once slots deploy independently. Same design, versions in the paths.

```
cdn/
  kernel/4.2.7/kernel.[hash].js            180 KB   ← once, for every slot
  pkg/@reels/classic-spin/2.1.0/…           30 KB   ← shared by its users
  pkg/@feature/hold-respin/1.3.0/…          45 KB   ← shared by its users

  slots/pirate-hold/
    code/v34/game.[hash].js                 25 KB   ← the only per-slot code
    assets/v7/…                             18 MB   ← immutable, rarely rebuilt
    math/v12/*.json                         12 KB   ← tiny, hand-editable
```

Every path contains a version and never changes content once written, so everything caches for a year with no invalidation logic.

Two consequences: **a kernel patch reships 180 KB, not 18 MB × 100**; and a player who tries five slots downloads the kernel **once** (in the fork model they download five copies of the same engine).

Slot manifests pin **ranges** (`"kernel": "4.2.x"`) so patches flow in, but a **lockfile is written at build time and archived beside the deployed bundle**. Any live bundle can then be rebuilt byte-for-byte, which is what makes bisecting a regression across 100 slots possible at all.

---

## 16. The fleet-fix pipeline — LATER

```
bug found → patch the kernel → CI rebuild matrix → verify each build → ┬ pass → staged rollout (1 → 10% → all)
            release 4.2.7      every slot on 4.2.x   goldens+screenshots └ fail → quarantine, stays on 4.2.6
```

**A person reads the failures, never the passes.** That is the whole change: from a hundred jobs to as many jobs as there are surprises. Rollout is staged with a kill switch, because "we rebuilt everything at once" is only safe if you can also un-rebuild everything at once.

### The test that makes rebuilds safe — WRITE THIS ON SLOT #1

```ts
// one per slot, runs on every rebuild, takes about a second
const rng  = seeded(20260825)
const hash = createHash("sha256")

for (let i = 0; i < 100_000; i++) {
  hash.update(JSON.stringify(math.spin(rng, betLevel)))
}

expect(hash.digest("hex")).toBe("9f2c…a41b")   // committed per slot

// plus: render at a fixed set of offsets, diff against a stored PNG
```

**This is where §4 pays off enormously.** Because a spin is five offsets from a seeded RNG and the maths is a pure function of data, a whole slot's behaviour collapses to one hash. Change the reel code and the hash moves; change the easing and it does not. That single test converts "rebuilding 100 games" from terrifying into routine — and it costs an hour on the first slot.

---

## 17. Repos, folders and checkouts

| Thing | Where |
|---|---|
| Kernel + capability packages | **One monorepo.** A single PR can fix the kernel and update every package's test together; you get atomic refactors across shared code, which 100 separate repos deny you. |
| Slots | One directory or repo each, depending on **published versions**, not on source. A slot never contains engine code, so there is nothing in it to drift. |
| Replacing the symlinks | **Workspaces are the modern form of that trick.** `pnpm` or `npm` workspaces give the same "edit the kernel, see it live in the slot" loop, but with a real version boundary at release — linked in development, pinned in production. Symlinks cannot make that distinction, and that gap is where the drift came from. |
| Art | **Not in git.** Content-hashed names in object storage; the manifest of hashes goes in git, the bytes do not. |
| Maths | **In git**, per slot, as plain JSON — small, diffable, reviewable. A changed reel strip is a changed game. |

---

## 18. When a slot needs the kernel to behave differently

This arrives around slot four: a game needs reels that nudge, or a window that slides. The instinct is to fork the kernel for that slot — and that single act is what creates the hundred-slot problem. Two mechanisms, and nothing else:

1. **Add a hook** when the kernel simply lacks a moment you need. Additive, benefits every slot, patch release.
2. **Inject a strategy** when a slot needs different behaviour where the kernel already owns the code. The kernel takes the behaviour as a parameter instead of containing it:

```ts
// core/reels.ts — kernel. Knows pooling, masking, timing. Nothing else.
createReels({ strategy, onLanded })

// games/pirate-hold/index.ts — the slot chooses
import { nudgeStrategy } from "@reels/nudge"
createReels({ strategy: nudgeStrategy, onLanded: … })
```

The kernel has no branch, no flag and no mention of nudging.

If a behaviour cannot be expressed as a strategy or a hook, that is real information: the kernel's boundaries are drawn in the wrong place, and the fix is to **move the boundary, not to fork**.

**Quarantine beats pretending.** Some slot will need to stay behind — a certification snapshot, a partner build, a bug you cannot safely fix in time. Allow it: let a manifest pin an exact version and mark itself quarantined, with a reason and a date. The goal was never that all 100 slots always move together; it is that **you know which ones don't, and why**, from a report rather than from an incident.

---

## 19. What this architecture costs — honestly

**The taxes:** version management on every slot forever · a kernel change means thinking about 100 consumers · CI to build and maintain · golden hashes to re-bless whenever maths legitimately changes · constant discipline not to fork under deadline. Roughly a day per slot of overhead.

**Where it flips:** at 2–3 slots forking wins clearly · at 5–10 roughly even · at 20+ forking is already hurting · at 100 forking is the situation described in §12.

**The trap:** the crossover arrives long after the decision that determines which side of it you land on.

**The resolution:** the *structure* costs almost nothing early; the *machinery* can wait for real pressure; retrofitting structure is the expensive half. So — **structure now, machinery later.**

---

## 20. Adoption ladder

| When | Adopt |
|---|---|
| **Now, in slot #1** | `core/` and `games/lucky-reels/` as separate folders with a lint rule stopping `core` importing from `games`. The `manifest.json` from §14.2 — roles, critical/deferred assets, `manifestVersion: 1` — even with one slot. The registry, even with one entry. Assets and maths under versioned paths (`assets/v1`, `math/v1`). `schemaVersion` on the spin payload. The golden hash test. |
| **At slot #2** | Extract the first capability packages — only the ones both slots actually use. Introduce workspaces. Write the event dispatcher, now that two real features exist to design it against. |
| **At slot #5** | Real semver on kernel and packages. The CDN layer split with immutable paths. A build that reads a manifest and produces a deployable bundle with a lockfile beside it. |
| **At slot #10** | The CI rebuild matrix, screenshot diffing, staged rollout with a kill switch, a dashboard of which slot is on which kernel. |
| **Beyond #30** | Quarantine reporting, automatic PRs to move a slot forward, deprecation windows for kernel majors, per-slot ownership so a failing rebuild has a name attached. Past thirty the problem stops being technical and becomes bookkeeping. |

**Why the "now" row is the "now" row:** every item on it is a folder decision or a one-hour job, and every one is painful to retrofit. `schemaVersion` especially — adding versioning to a contract that already has live consumers is genuinely miserable.

**Do not build in slot #1:** a `Feature` interface, a hook list, a plugin lifecycle, real npm packages, the CI matrix, staged rollout. Every one of those is a guess until two real features exist to compare. One example is never enough to design an interface from.

---

# ANSWERED — the former open items

All nine open questions have been answered by the owner. Recorded here so nothing gets re-litigated:

| # | Question | Answer |
|---|---|---|
| 1 | The 50 paylines | Lines 1–3 are `[0,0,0,0,0]`, `[1,1,1,1,1]`, `[2,2,2,2,2]` in that order. Lines 4–50 are a generated placeholder — see §6.1 |
| 2 | Payout formula | `lineWin = count × totalBet`, per line that hits. 3 of a kind → ×3, 4 → ×4, 5 → ×5. Same for every symbol in v1. A line pays every combination it satisfies, not only the best one — a temporary simplification, see §6.2 |
| 3 | Reel strips | Three symbols visible per reel. **All five strips share a common length in v1.** Reelsets keyed by name to allow a second set later. See §4.1 |
| 4 | Bet ladder | **Deferred.** No bankroll in v1 — one placeholder bet value, inert stepper, no debiting. See §5.5 |
| 5 | Rounding | Not needed. Every multiplier is a whole number. See §5.4 |
| 6 | Paytable screen | **Not in v1.** The `i` button is drawn and logs a click |
| 7 | Sound | **Not in v1.** Deferred to step 13+ |
| 8 | Hamburger menu | **Not in v1.** Space only |
| 9 | Lobby bottom bar | **Not in v1.** Reserved and empty |

---

# WHAT IS STILL NEEDED TO START BUILDING

Only three things, and none of them block steps 00–04:

| # | Item | Needed by | Notes |
|---|---|---|---|
| 1 | **The five reel strips** | step 05 | Contents plus the common length (30 is a reasonable starting number). Placeholder contents are fine — step 05 needs the shape, not the balance |
| 2 | **Confirmation of the payout reading** | step 05 | This brief takes `lineWin = count × totalBet` with no per-symbol multiplier in v1. If the intent was `count × symbolMultiplier × totalBet` with real paytable values from the start, say so — it is one line in the evaluator but it changes what step 05 needs |
| 3 | **Confirmation that the balance is display-only** | step 12 | §5.5 assumes the top-bar balance is a static config value in v1, since there is no bankroll. If it should count down as spins happen, that is a bankroll and belongs in step 13+ |

Real paylines, real paytable values and a real bet ladder can all replace their placeholders later by editing JSON, with no code change.

---

# QUICK REFERENCE CARD

```
Canvas            1180 × 800 logical, scale-to-fit + letterbox
Grid              3 rows × 5 reels
Symbol cell       178 × 180, 6px gap  (draw art at 180×180 / 360×360 @2x)
Reel frame        936 × 574 at (94, 134)
Column centres x  194 · 378 · 562 · 746 · 930
Row centres y     235 · 421 · 607
Top bar           1180 × 66 at (0, 0)
Bottom bar        1180 × 78 at (0, 722)

Symbols           PIC1–4 (high) · A K Q 10 9 (royals) · WILD
Paylines          50 fixed, five row indices each; lines 1–3 are the straight rows
Money             whole coins, plain integers, up to 100,000,000,000,000
Line win          count × TOTAL bet      (3→×3, 4→×4, 5→×5; never bet ÷ 50)
                  all symbols pay the same in v1; multipliers are whole numbers
Bankroll          none in v1 — one placeholder bet, inert stepper, no debiting
Spin              5 offsets, one per reel; offset = index of TOP visible symbol
Strips            all five the same length in v1; code still uses % n per reel
Window            strip[o % n], strip[(o+1) % n], strip[(o+2) % n]
Payload           { schemaVersion, reelStops, totalWin, events[] }
States            IDLE → SPIN_REQUESTED → SPINNING → STOPPING → EVALUATING → PRESENTING → IDLE
Spin button       tap = spin · tap again = stop · hold 600ms = auto
Turbo             separate button, a time scale on the state machine
Language          TypeScript, Vite, Pixi.js
Math delivery     fetch (never import) from /math/<gameId>/*.json
```
