# Step 10 — The math engine

`ARCHITECTURE.md` §13 row 10, and the whole of §8. **Done when:** *"Hand-worked grids match the
tests, including every wild-substitution case."*

**HAND-WORKED is the operative word.** Every expected number in this step was derived by a person
from §8.3 and §8.5's table before the function was run, and the working is written above the
assertion that uses it. A test whose expected value came out of the code proves only that the code
agrees with itself — the same failure mode as the `getbbox()` identity test and the
cleared-framebuffer hash, twice recorded in this project.

**This step builds pure functions in a package.** It serves nothing, reads no file and rolls no
number. Step 11 — the slot service — is not started.

---

## 0 · THE THREE DECISIONS

### 0a · The test runner is `node:test`, run with `node --test`

Ruled, not open. Step 09 reported that no runner exists anywhere in the repository, and the
reasoning for the platform's own is the same one already on the record four times: bare
`node:http` over Express, a ~60-line router over React Router, a hand-written validator over
`ajv`, sixty hand-written FSM lines over XState. **A dependency earns its place by replacing
something**, and Node 22 already ships the runner, the assertion library and a TAP/spec reporter.

Vitest would buy watch mode and better diffs. If those become genuinely painful that is a
**reversal to record with its reason**, not a decision to pre-empt now. Nothing was installed
except `@types/node`, and that is for the typechecker, not the runner.

**How TypeScript is handled, and the distinction step 09 said matters.**

```
"typecheck": "tsc -p tsconfig.test.json"
"test":      "pnpm typecheck && node --experimental-strip-types --test test/*.test.ts"
```

`--experimental-strip-types` **erases** types; it does not check them. Measured, not assumed —
`const n: number = "a string"` runs and prints the string. So a test file full of type errors
would run perfectly happily. **The tests are therefore typechecked by a real `tsc` pass that gates
the run**, in a second config (`tsconfig.test.json`) because the build config includes only `src`
and must never emit tests into `dist/`.

**Proved, by planting a type error in `test/window.test.ts`:**

```
$ pnpm --filter @rfs/math-engine test
test/window.test.ts(89,7): error TS2322: Type 'string' is not assignable to type 'number'.
[ELIFECYCLE] Command failed with exit code 2.

$ node --experimental-strip-types --test test/window.test.ts     ← the stripper alone
# tests 10
# pass 10
# fail 0
```

The gate catches it; the runner alone does not. **This closes for this package the gap step 09
raised as debt item 8** — that item stands for `tools/math-validate`, which is still unguarded.

Two configuration facts the typecheck immediately forced, which the stripper had been hiding:
`@types/node` had to be added (the `node:*` imports resolved to nothing), and
`allowImportingTsExtensions` had to be turned on, because the test files import `../src/index.ts`
**with** the extension — the stripper resolves specifiers literally and there is no bundler in
this path. TypeScript only permits that when nothing is emitted, which is exactly this config;
the **build** config does not set it, so `src/` can never grow a `.ts` import and still compile.

The root script is `pnpm -r test`, **not** a named filter like `dev` and `platform`. Measured
before writing it: pnpm silently skips a workspace package with no `test` script, so the other
seven are passed over and only `@rfs/math-engine` runs. (Root `package.json`'s `//dev` note says
recursion fails on packages lacking the script; whatever that was, it is not true of `run test`
on pnpm 11.25.0. The `dev` script was left exactly as it is.) Adding a test script to a second
package needs no edit at the root.

### 0b · `LineWinEvent` lives in `packages/contracts`

**What `packages/contracts` held before this step**, reported as asked: `SCHEMA_VERSION`,
`SessionOpenResponse`, `GameCatalogEntry` and `GamesListResponse` — step 04's two platform
payloads and nothing else. 119 lines.

`LineWinEvent` is added because **three modules handle this object and none may hold its
definition privately**: the engine builds it (this step), the slot service embeds it in a
`SpinResult` (step 14), and the client's presentation reads it to light up cells (step 19). That
is exactly the argument that put `SessionOpenResponse` there at step 04 — a copy in each is two
copies free to disagree.

`@rfs/math-engine` → `@rfs/contracts` is an **inward** dependency (§4: Tier 2 → Tier 1) and is
allowed. The reverse would not be.

**Only the line-win event was added.** `roundId`, `reelStops`, `balanceAfterBet` and `balance`
belong to the **service** that assembles a `SpinResult` at step 14. The engine does not know a
round id, does not roll the stops it is handed, and has never seen a wallet — writing those
fields now would be drafting step 14's contract from step 10's chair.

### 0c · `line` is 1-BASED — and §12.2's example needs an owner correction

**The ambiguity is real and is confirmed.** §12.2's worked event reads

```ts
{ type: "lineWin", line: 7, symbol: "PIC1", count: 3, cells: [[0,1],[1,1],[2,1]] }
```

Those cells are three **middle-row** cells on reels 0–2, which is line **1**'s shape. Appendix A's
line 7 is `[1,2,2,2,1]`, whose first three cells would be `[[0,1],[1,2],[2,2]]`. Read 0-based it is
no better: index 7 is Appendix line 8, `[0,0,1,2,2]`, giving `[[0,0],[1,0],[2,1]]`. **Neither
reading fits**, so the example cannot settle the question — it is internally inconsistent.

**Ruled: 1-based**, agreeing with the lean. Appendix A numbers the lines 1–50, the owner's
reference sheet is labelled 1–50, and this number is the one that reaches a human — the win
overlay at step 19, and any log anybody reads. A 0-based value would mean every human-facing
surface did its own `+ 1`, which is the shape that eventually produces an off-by-one in exactly
one of them.

**THE CONVERSION HAPPENS IN EXACTLY ONE PLACE:** inside `evaluateSpin`, at the line that reads

```ts
line: i + 1,
```

while iterating the payline array. Nothing else in the repository converts between the two, and
**`readLine` never sees a line number at all** — it takes the payline itself. That is not an
accident of the signature; it is why the signature is that way.

**Raised for the owner as debt item 11:** §12.2's example should be corrected, and §7c below
gives a third reason it needs attention — under the real data those three cells are not a winning
combination at all.

---

## What was built

### New files — one line each

| file | what it is |
|---|---|
| `packages/math-engine/test/_fixtures.ts` | **Shared test fixtures.** `drawn()` turns a grid written the way a person draws one — three rows of five, top first — into the arguments `evaluateSpin` takes; `deepFreeze()` makes purity provable; §8.5's paytable typed out by hand. **Why not a `.test.ts`:** the runner's glob is `test/*.test.ts`, so this is imported and never run — but `tsconfig.test.json` includes the whole folder, so it is still typechecked. |
| `packages/math-engine/test/window.test.ts` | **§8.2.** Ten tests: offset 0, wrapping, two strips of different lengths in one set, `rows` other than 3, out-of-range failures, purity, determinism. |
| `packages/math-engine/test/readLine.test.ts` | **§8.4.** Eight tests: the three straight lines, a zig-zag, a two-row jump, the symbols-not-a-score contract, and both failure modes. |
| `packages/math-engine/test/evaluateSpin.test.ts` | **§8.3.** Twenty-eight tests: no-win cases, hand-worked plain wins, **every wild-substitution case**, the wild-on-reel-1 precondition, the one-reading guarantee, event shape, integer exactness, purity, determinism. |
| `packages/math-engine/test/realData.test.ts` | **The engine against `games/dragon-run/math/`.** Eleven tests, including the canonical stops `[5,4,7,6,2]` and the `mock-game.png` cross-check. **The engine reads nothing; this test reads a fixture** — see §7. |
| `packages/math-engine/tsconfig.test.json` | **The tests, typechecked but never emitted.** A second config because the build's file set and the typechecker's are genuinely different, and merging them would mean shipping the tests into `dist/`. |

### Changed files — what, why, and what would have broken

| file | what changed | why, and what breaks without it |
|---|---|---|
| `packages/math-engine/src/index.ts` | Was `export {}` from step 00. Now `window`, `readLine`, `evaluateSpin`, their types, and a header stating what "pure" means here. | This is the step. Without the header's list of what lives elsewhere — rolling offsets, assembling `SlotConfig`, debiting money — the next reader's most natural instinct is to add one of them here, because each is "just a small function that needs the maths". |
| `packages/contracts/src/index.ts` | Gained `LineWinEvent`. | §0b. Without it, the engine, the service and the client each define the event, and the first field any of them adds is a field the other two do not have. |
| `packages/math-engine/package.json` | Gained `@rfs/contracts` as a dependency, `@types/node` as a devDependency, and `typecheck` / `test` scripts with their `//` explanations. | pnpm resolves workspace packages from `package.json` alone, so without the dependency the import fails at build. Without `@types/node` the typecheck cannot see `node:test`. |
| `package.json` (root) | Gained `test` (`pnpm -r test`) with its `//test` explanation. | One obvious way to run the suite, and one that a second package's tests join for free. |
| `pnpm-lock.yaml` | Records the two new dependency edges. | Regenerated by `pnpm install`; no new third-party package entered the tree — `@types/node@22.20.1` was already there for the platform service and the client. |

**Nothing else was touched.** No `client/`, no `services/`, no `games/` — and the math JSON is
byte-identical to `HEAD`, confirmed by `git status`.

---

## 1 · The three functions, and why their arguments are shaped that way

### `window(strip, offset, rows)` → the visible symbols for one reel

§8.2 exactly: `row0 = strip[offset % n]` is the **top** symbol, then `+1`, `+2`.

**`% n` is THIS strip's own length, and there is no constant in the file at all.** §8.1 says the
five strips are 30 long today but need not stay that way — *"that is where volatility gets tuned,
one reel at a time"* — and §8.2 adds that *"an offset is only meaningful next to its own reel:
validate each against that reel's own `n`, never a shared constant"*. A module-level
`STRIP_LENGTH` would be the exact bug those sentences exist to prevent, and it would **not** fail
loudly — it would quietly read the wrong symbol off a shorter reel.

Proved rather than asserted, with two lengths in one test:

```
short (n=4):  W X Y Z          long (n=7):  a b c d e f g

offset 3 →  short: Z W X   (wrapped)        long: d e f   (did not wrap)
offset 6 →  short: THROWS  "stops are 0..3"  long: g a b
```

The same offset is legal on one reel and illegal on the other. A shared `n` could not express
that difference.

### `readLine(grid, payline)` → the symbols that payline covers

**Signature justified, as asked.**

**It returns SYMBOLS, not a score.** "What is on this line" and "what that is worth" are two
questions with two different inputs: the first needs only the grid, the second needs the paytable
and the bet. Keeping them apart means a hand-drawn grid can be checked with no paytable in sight —
which is exactly what step 13's acceptance test does when it traces symbols by hand — and it means
scoring has one and only one place to be wrong.

**It does NOT return the coordinates**, even though the event needs them, because the coordinates
*are* the payline: cell `i` is `[i, payline[i]]`. Returning them would be handing back an argument
in a different shape and inviting the two to drift.

**It takes the payline itself, never a line number.** That is what keeps the 1-based conversion in
one place (§0c).

### `evaluateSpin(input)` → `{ totalWin, events, grid }`

**It receives `stops`** — §8.2's *"this array is the entire spin"* — and builds the grid with
`window()` per reel, so the per-reel `% n` runs on the real path rather than only in its own unit
test. It never produces a stop.

**It returns the grid it scored, and that is deliberate.** §13's done-when is *"HAND-WORKED grids
match the tests"*. A hand-drawn grid can only be compared against something the engine hands
back; if the test rebuilt the grid by calling `window` itself, it would be comparing the code to
the code. This project has been bitten twice by checks that could not fail, and the returned grid
is what makes this one able to.

**Arguments, and why each is an argument rather than an import:**

```ts
{ strips, stops, rows, paylines, paytable, totalBet, wild }
```

`eslint.config.js` denies `**/games/**` to every `.ts` file in the repository, deny-by-default.
That rule is not an obstacle this module works around — **it is the rule this module is shaped
by.** An engine that imported Dragon Run's paytable could only ever evaluate Dragon Run, and phase
2's second slot would need a second engine. `wild` is passed in for the same reason: `symbols.json`
is the authority on which id substitutes, and a kernel that hardcodes `"WILD"` is a kernel with a
game in it (§4).

**Proved, both directions** — a `games/` import planted in the engine *and* in a test:

```
packages/math-engine/src/index.ts
  40:1  error  '../../../games/dragon-run/math/paytable.json' import is restricted …
               Tier violation: nothing may import a game (Tier 3). …  no-restricted-imports

packages/math-engine/test/realData.test.ts
  25:1  error  '../../../games/dragon-run/math/paytable.json' import is restricted …
```

Both removed; `pnpm lint` is green. The fixture test's `readFileSync` read of the same file is
untouched by the rule — a path is not a module specifier, the same distinction step 06 drew for
the asset manifest over HTTP.

### A wild on reel 1 THROWS

Agreeing with the lean, and the message names §8.3 and the validator's rule R6 deliberately so
that whichever you hit first tells you the same thing.

The data cannot produce this — `reelStrips.json` has no wild on reel 1 and rule R6 refuses to let
one in — but the engine is handed a grid built from strips the **caller** owns, so a caller can
still construct one. It throws rather than scoring, and rather than returning 0, because:

- **Returning 0 would hide exactly the bug the whole design prevents.** A spin that should have
  been impossible would look like a losing spin, and losing spins are the ones nobody inspects.
- **Scoring it would mean answering rev 2 §6.2's question** — which reading of a wild-led line to
  pay — inside an engine whose entire correctness argument is that the question does not arise.
- Every win in this game is checkable by hand only while this holds.

The check looks at **the whole reel-1 column**, not just the cell the payline uses: the three
visible cells are a window of reel 1's strip, so a wild in any of them means the strip had one,
and §8.3's guarantee is about the strip. Tested.

---

## 2 · THE HAND-WORKED GRIDS

Each grid below was drawn first, the run counted by finger, the multiplier looked up in §8.5's
table and the arithmetic done — then the assertion written. `BET = 100,000` throughout, a real
level from `betLevels.json` and the one §12.2's own example implies (`mult 8 × bet = 800,000`).

```
§8.5    PIC1             3 → 8    4 → 20   5 → 50
        PIC2 PIC3 PIC4   3 → 5    4 → 12   5 → 30
        A K Q 10 9       3 → 2    4 → 5    5 → 15
```

### A · Three of a kind — 8 × 100,000 = 800,000

```
            reel 0   reel 1   reel 2   reel 3   reel 4
 row 0      PIC1     PIC1     PIC1     A        K        ← line 2
 row 1      9        K        A        Q        10       ← line 1
 row 2      Q        10       9        K        A        ← line 3

line 2:  S = PIC1 · reel 1 PIC1 ✓ (2) · reel 2 PIC1 ✓ (3) · reel 3 A ✗ → run 3
         paytable[PIC1][3] = 8                →  8 × 100,000 =   800,000
line 1:  S = 9    · reel 1 K ✗                              → run 1 →        0
line 3:  S = Q    · reel 1 10 ✗                             → run 1 →        0
                                                   totalWin =   800,000
```

Event: `{ type:'lineWin', line:2, symbol:'PIC1', count:3, mult:8,
cells:[[0,0],[1,0],[2,0]], win:800000 }`. **`line: 2`, because the TOP row is line 2** (§8.4) —
and 1-based, so `paylines[1]` → 2.

### B · Two winning lines summing — 2,200,000

```
 row 0      PIC1     PIC1     PIC1     PIC1     A        ← line 2
 row 1      9        9        9        K        Q        ← line 1
 row 2      Q        K        10       A        PIC2     ← line 3

line 2:  PIC1 run 4 · paytable[PIC1][4] = 20  →  20 × 100,000 = 2,000,000
line 1:  9    run 3 · paytable[9][3]    =  2  →   2 × 100,000 =   200,000
line 3:  Q    run 1                                          →         0
                                                  totalWin  = 2,200,000
```

Events arrive **in payline order — line 1 first**, not grid order and not win size. The order is a
property of the payline table, so two runs over the same data produce byte-identical output.

### C · A run that does not begin on reel 1 — 0

```
 row 1      K        A        A        A        A        ← line 1

S = grid[reel 0][row 1] = K.  reel 1 = A, which is neither K nor WILD.
The LEADING run is 1.  Four As on the board and the line is worth nothing.
```

There is no scan for the best window along the line. This is the single most misread sentence in
§8.3, so it has its own test.

### D · Every wild-substitution case

One payline (line 1, the middle row) so each case has exactly one reading. `S` = PIC1 throughout.

| line | trace | run | mult | win |
|---|---|---|---|---|
| `S W S` — `PIC1 WILD PIC1 K Q` | W ✓(2) · PIC1 ✓(3) · K ✗ | **3** | 8 | 800,000 |
| `S W W` — `PIC1 WILD WILD K Q` | W ✓(2) · W ✓(3) · K ✗ | **3** | 8 | 800,000 |
| `S S W S` — `PIC1 PIC1 WILD PIC1 K` | PIC1 ✓(2) · W ✓(3) · PIC1 ✓(4) · K ✗ | **4** | 20 | 2,000,000 |
| `S W W W W` — `PIC1 WILD WILD WILD WILD` | W ✓(2) · W ✓(3) · W ✓(4) · W ✓(5) | **5** | 50 | 5,000,000 |
| `S X W S` — `PIC1 K WILD PIC1 Q` | K ✗ → break immediately | **1** | — | **0** |
| `S W X S` — `PIC1 WILD K PIC1 Q` | W ✓(2) · K ✗ | **2** | — | **0** |
| wild on reel 1 | — | — | — | **THROWS** |

`S W W W W` is the maximum a wild-assisted line can reach, because the grid is five reels wide — a
wild cannot extend a line past the board.

`S X W S` is the case worth staring at: **the wild on reel 3 is behind a wall.** It cannot reach
back across a mismatch, because the run is leading. And the winning event for `S W W W W` names
**`PIC1`, never `WILD`** — the wild has no paytable row at all.

### E · The one-reading guarantee, both halves

**Negative half.** `W W W A K` — the grid rev 2 §6.2 argued about — **throws**. Worked out against
the real paytable, if a wild could lead:

```
A    run 4 → 5        PIC1 run 3 → 8        Q  run 3 → 2
K    run 3 → 2        PIC2 run 3 → 5        10 run 3 → 2
                      PIC3 run 3 → 5        9  run 3 → 2
                      PIC4 run 3 → 5
                                        total = 36× the whole bet, FROM ONE LINE
```

**Positive half.** Wilds all over reels 2–5, none on reel 1:

```
 row 0      PIC1     WILD     PIC1     WILD     PIC1     ← line 2
 row 1      9        WILD     WILD     9        WILD     ← line 1
 row 2      K        K        WILD     WILD     K        ← line 3

line 1:  9    run 5 · [9][5]    = 15  → 1,500,000
line 2:  PIC1 run 5 · [PIC1][5] = 50  → 5,000,000
line 3:  K    run 5 · [K][5]    = 15  → 1,500,000
                        80 × 100,000 = 8,000,000
```

Every line produces **exactly one** event, and each event's symbol is the symbol its own line
starts with on reel 1. That is §8.3's claim, asserted rather than trusted.

### F · Integer exactness at the top bet

Five PIC1 on all three straight lines at the top bet level, 2,000,000:
`50 × 2,000,000 = 100,000,000` per line, `× 3 = 300,000,000`. Exact, and
`Number.isSafeInteger` holds for `totalWin` and every `win`. Nothing in the engine rounds, floors
or truncates, and nothing may be added that does.

---

## 3 · THE TEST LIST — 57 tests, raw output

```
$ pnpm test        (→ pnpm -r test → pnpm typecheck && node --test test/*.test.ts)

✔ nothing matching pays nothing, and emits no events
✔ a run of exactly TWO pays nothing — there is no paytable row below 3
✔ A RUN THAT DOES NOT BEGIN ON REEL 1 PAYS NOTHING (§8.3)
✔ THREE of a kind, PIC1, on line 2 — 8 × 100,000 = 800,000
✔ FOUR of a kind, PIC2, on line 1 — 12 × 100,000 = 1,200,000
✔ FIVE of a kind, a royal, on line 1 — 15 × 100,000 = 1,500,000
✔ THREE of a kind, a royal — 2 × 100,000 = 200,000 (the smallest win)
✔ SEVERAL lines sum to totalWin, and events come in PAYLINE ORDER
✔ WILD: S W S → run 3
✔ WILD: S W W → run 3
✔ WILD: S S W S → run 4
✔ WILD: S W W W W → run 5, the most a wild-assisted line can reach
✔ WILD: S X W S → run 1 — the run stops at the mismatch, so the wild is never reached
✔ WILD: S W X S → run 2, pays nothing
✔ WILD substitutes for a ROYAL exactly as it does for a PIC
✔ WILD NEVER PAYS ON ITS OWN — a wild-only tail is a run of S, not of WILD
✔ A WILD ON REEL 1 THROWS, naming §8.3 and the validator rule
✔ a wild ANYWHERE in reel 1`s column throws, even off the payline scored
✔ THE ONE-READING GUARANTEE — `W W W A K` cannot be reached
✔ with no wild on reel 1, a line has EXACTLY ONE candidate combination
✔ SHAPE — the event matches §12.2 field for field, and cells are [reel, row]
✔ cells always trace the payline being scored
✔ the returned grid is the grid that was scored, [reel][row]
✔ INTEGER EXACTNESS at the largest real bet — no rounding anywhere
✔ a bad total bet FAILS LOUDLY
✔ a stops/strips length mismatch FAILS LOUDLY
✔ PURITY — frozen inputs, and nothing is written back
✔ DETERMINISM — the same stops and the same data give the same result
✔ line 1 is the MIDDLE row (§8.4, ERRATA §6.1)
✔ line 2 is the top row, line 3 the bottom
✔ a zig-zag line picks one cell per reel, in payline order
✔ a two-row jump is fine — 22 of the real 50 do it (§8.4`s removed check)
✔ it returns SYMBOLS, not a score — no paytable is involved
✔ a payline of the wrong length FAILS LOUDLY
✔ a row index off the grid FAILS LOUDLY, naming the reel
✔ PURITY — neither the grid nor the payline is mutated
✔ the fixture is the data step 09 validated
✔ the hand-typed unit-test paytable still matches the game`s file
✔ reel 1 carries no wild, so the engine`s precondition can never fire on real data
✔ every one of the 30^5 windows is legal — no stop can break window()
✔ [5,4,7,6,2] puts exactly the symbols traced by hand on screen
✔ [5,4,7,6,2] is a LOSING spin on all fifty real paylines
✔ a real WINNING spin, hand-worked from Appendix B
✔ the same spin over all FIFTY real paylines sums to its lines
✔ no real stop combination can ever throw — 100,000 spins over the real data
✔ §9.3`s ceiling holds for the real data at the top bet level
✔ FINDING — mock-game.png`s win frames sit on three DIFFERENT symbols
✔ offset 0 returns the first `rows` symbols, top first
✔ offset 2 starts at strip[2] — row 0 is the TOP visible symbol
✔ an offset near the end WRAPS around the start
✔ the last offset wraps twice
✔ TWO STRIPS OF DIFFERENT LENGTHS IN ONE SET — `% n` is per reel (§8.1)
✔ `rows` other than 3 works — the grid height is config.json`s, not a constant
✔ an out-of-range offset FAILS LOUDLY, naming this strip`s range
✔ an empty strip and a bad row count fail loudly too
✔ PURITY — the strip is not mutated and the result is a fresh array
✔ DETERMINISM — same strip, same offset, same answer

ℹ tests 57
ℹ suites 0
ℹ pass 57
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 341.633708
```

---

## 4 · Purity, proved rather than asserted

- **Frozen inputs.** `deepFreeze` is applied to every strip, stop array, payline, payline table and
  paytable the tests hand in. The modules are ES modules, so they are strict mode, so a write to a
  frozen object **throws** rather than being silently dropped. A mutation would fail the run.
- **Nothing written back.** The inputs are JSON-snapshotted before the call and compared after.
- **The returned grid is not an input handed back** — asserted with `notEqual` on identity.
- **Determinism.** The same stops and the same data, three times, produce byte-identical
  `JSON.stringify(events)`.
- **No RNG, no clock, no module-level mutable state.** The 100,000-spin sweep over the real data
  generates its stops with an index walk (`i % 30`, `(i * 7) % 30`, …) precisely so that this
  package can contain no random number generator.

---

## 5 · What is deliberately NOT checked

- **That the engine's answer is "right" in any statistical sense.** No RTP, no volatility, no
  return figure. Phase 2, deliberately. The 100,000-spin sweep asserts only that the preconditions
  hold and that every `totalWin` stays an exact integer; it computes no return and reports none.
- **That the paytable's values are sensible.** The unit tests type §8.5's table out by hand rather
  than loading the game's file, so that **tuning a number is not reported as a broken engine**.
  `realData.test.ts` compares the two in one place, so they cannot drift silently in the meantime.
- **A golden hash.** Step 24.

---

## 6 · Two things the engine does that the sections above do not cover

**It validates the stops it is given, per reel, through `window`.** So a stop that is legal on a
30-symbol reel and illegal on a shorter one is caught at the reel it is illegal on, naming that
reel's range — not at a shared constant.

**It throws if a symbol runs 3+ and has no paytable row.** That is a data defect the validator's
rules P3 and R4 catch, so it can only be reached if the paytable was built in code — and the
message says so. Silently paying nothing there would turn a data defect into a quiet loss.

---

## 7 · THE REAL DATA — and a finding

`realData.test.ts` loads `games/dragon-run/math/*.json` with `readFileSync` and a path.

> **Which side of the line each read sits on.** The **engine** reads nothing: `src/index.ts` has
> exactly one import, a **type** from `@rfs/contracts`, and every number it works on arrives as an
> argument. A **test** may read a fixture. The test is standing in for the slot service that will
> pass these same values at step 11.

### 7a · The canonical stops `[5,4,7,6,2]`

Traced by hand off Appendix B **before** the engine was run:

```
reel 1, offset 5 → positions 5,6,7   = PIC2  A     PIC3
reel 2, offset 4 → positions 4,5,6   = 9     PIC1  10
reel 3, offset 7 → positions 7,8,9   = 10    PIC3  9
reel 4, offset 6 → positions 6,7,8   = K     PIC3  10
reel 5, offset 2 → positions 2,3,4   = K     PIC1  PIC3

on screen:   row 0   PIC2   9      10     K      K
             row 1   A      PIC1   PIC3   PIC3   PIC1
             row 2   PIC3   10     9      10     PIC3
```

**The engine produces exactly this.** And `tools/assetgen/mock.py` — Python, written months
earlier, composing `docs/reference/mock-game.png` from the same stops with `st[(o + row) % n]` —
produces exactly this too. **Two independent implementations of §8.2, in two languages, agree cell
for cell.** That agreement is worth more than the unit tests around it.

**It is a LOSING spin on all fifty real lines**, and the reason is structural rather than luck:
reel 1 shows `{PIC2, A, PIC3}` and reel 2 shows `{9, PIC1, 10}`. Those sets are **disjoint and
contain no wild**, so no line can reach even a run of 2, whatever shape it is. The test asserts
the disjointness, not just the zero.

### 7b · A hand-worked real WIN

Chosen by reading Appendix B, not by searching with the engine. Stops `[25, 23, 26, 19, 18]`, at
the default bet level `20,000`:

```
reel 1, offset 25 → K      10     PIC3
reel 2, offset 23 → K      WILD   PIC2
reel 3, offset 26 → K      WILD   PIC1
reel 4, offset 19 → K      A      9
reel 5, offset 18 → K      Q      PIC3

line 2 (top)     K K K K K          → run 5 · [K][5]  = 15 → 15 × 20,000 = 300,000
line 1 (middle)  10 WILD WILD A Q   → W ✓(2) · W ✓(3) · A ✗
                                    → run 3 · [10][3] =  2 →  2 × 20,000 =  40,000
line 3 (bottom)  PIC3 PIC2 PIC1 9 PIC3 → reel 2 PIC2 ✗ → run 1 →              0
                                                            total =  340,000
```

Matched exactly, event for event, including `cells` and payline ordering.

### 7c · FINDING — `mock-game.png`'s win frames sit on three DIFFERENT symbols

`mock.py`'s default is `win_cells=((0,1),(1,1),(2,1))` — a win frame over the middle row of reels
1–3. On the canonical grid those three cells are:

```
A      PIC1      PIC3
```

Three different symbols, no wild among them. **Under §8.3 that is a run of one and pays nothing** —
which is exactly why the spin is a loss on all fifty lines. Confirmed on the rendered image as
well as in code: the middle row of `mock-game.png` reads `A PIC1 PIC3 PIC3 PIC1`, and the three
highlighted cells are the first three.

**This is not a bug in the engine and not a bug in the strips.** The mockup is an illustration and
`win_cells` is a hardcoded default, drawn to show what a win overlay looks like rather than to
claim that this spin won. But it matters for two reasons:

1. **§12.2's worked example names the same three cells** — `cells: [[0,1],[1,1],[2,1]]` — while
   claiming `symbol: "PIC1", count: 3`. So the inconsistency in §0c has a third dimension: those
   cells are not a winning combination under the real data either.
2. **Step 19 draws the overlay from a real event's `cells`.** Anyone comparing the finished screen
   against `mock-game.png` will find the highlight in a different place and reasonably assume the
   renderer is wrong.

Pinned by a test so it is recorded rather than rediscovered. **Raised as debt item 12; not fixed —
`mock.py` regenerates a committed baseline, which is the owner's call.**

### 7d · FINDING — `ERRATA` §6.2's "28× / 45× / 2,250×" are rev 2's numbers, not the real paytable's

`ERRATA-design-brief.md` §6.2 argues why wilds must not lead a line, using these figures:
`W W W A K` would pay *"28× the bet from one line"*, five leading wilds *"45× on a single line and
2,250× across all fifty"*.

Those are computed under **design brief rev 2's flat `lineWin = count × totalBet`** formula —
which the SAME DOCUMENT replaces at §5.2 with `paytable[symbol][count] × totalBet`. Recomputed
against the real paytable this step implements:

| case | ERRATA §6.2 (rev 2 flat) | real paytable |
|---|---|---|
| `W W W A K`, one line | 28× | **36×** |
| `W W W W W`, one line | 45× | **215×** |
| `W W W W W`, all fifty lines | 2,250× | **10,750×** |

**The argument is unaffected — it is stronger, not weaker.** But the numbers understate the danger
by roughly 4.8×, and they appear in a section whose whole job is to convey the magnitude.

**This also means step 09's own validator message repeats them:** `tools/math-validate/index.ts`'s
rule R6 quotes "28× the bet from a single line" and "2,250× across all fifty", taken from the
errata in good faith. That message is mine and wrong in its arithmetic. **Not corrected here** —
it belongs to step 09's file, this session is step 10, and the errata it quotes is the owner's.
**Raised as debt item 13, with the corrected figures above ready to paste.**

---

## 8 · BUILD, LINT, TYPECHECK, VALIDATE

```
$ pnpm -r build          contracts ✓  math-engine ✓  platform ✓  dragon-run ✓   Done
$ pnpm lint              $ eslint .                                   (no output, exit 0)
$ pnpm --filter @rfs/math-engine typecheck    $ tsc -p tsconfig.test.json   (clean)
$ pnpm test              57 tests, 57 pass, 0 fail
$ pnpm math:validate     31 rules checked, all pass.
```

`games/dragon-run/math/` is untouched — `git status` shows no change under it.

---

## SURVIVING DEBT — carried forward, renumbered

Items 1–10 are step 09's, **unchanged and untouched by this step**. Items 11–13 are new.

1. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
2. **`?debug=layout` does not survive a navigation.**
3. **The ten-lap tables' canvas pixel hash measures a cleared framebuffer.** Neither remedy taken.
4. **Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache.**
5. **The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does.**
6. **Pixi 8.20.1's `BitmapText` bounds are displaced upward.** A note for step 21.
7. **The grid will have TWO sources of truth** — `config.json` and §12.5's manifest, which does not
   exist yet. Belongs to whichever step first writes the manifest.
8. **`tools/math-validate` is not typechecked by `pnpm -r build`.** Still open **for that tool**;
   this step closed the equivalent gap inside `packages/math-engine` with `tsconfig.test.json` and
   a gating `typecheck` script, which is the pattern `tools/` could adopt.
9. **Two documentation defects in the payline provenance** (the 14/15 correction, and line 50).
10. **"Twenty of the real paylines jump two rows" is twenty-two.**
11. **NEW — `ARCHITECTURE.md` §12.2's worked `lineWin` example is internally inconsistent.**
    `line: 7` with `cells: [[0,1],[1,1],[2,1]]` is line **1**'s shape; no 0-based reading fits
    either. It cannot settle the `line` numbering, which this step therefore ruled (1-based, §0c).
    §7c adds that those cells are not a winning combination under the real data at the canonical
    stops. **The owner's file; a correction is his.**
12. **NEW — `tools/assetgen/mock.py`'s `win_cells` highlights three different symbols.** On the
    canonical stops the framed cells are `A PIC1 PIC3`, which pays nothing. Harmless in a mockup,
    misleading the moment step 19 draws the real overlay and somebody compares the two. Fixing it
    regenerates `mock-game.png`, which moves a committed `verify.py` baseline — **the owner's
    ruling**, exactly like debt item 4.
13. **NEW — `ERRATA` §6.2's 28× / 45× / 2,250× are rev 2's flat-formula figures.** Under the real
    paytable they are **36× / 215× / 10,750×**. The argument is unaffected; the magnitudes
    understate it by ~4.8×. Step 09's validator message inherits the error and would need the same
    correction. **Not touched — the errata is the owner's and the validator is step 09's file.**

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm test
```

Expected: `57 pass, 0 fail`. **Nothing needs to be running** — no dev server, no service. This
step added no runtime behaviour; it added pure functions and their tests.

### 1 · Break the rule the whole of §8 rests on

In `packages/math-engine/test/evaluateSpin.test.ts`, find `middleRow` and put `WILD` in the
**first** position of any line passed to it. It must **throw**, and the message must explain that
a leading wild gives one line nine readings — not merely that a value was rejected.

Then do the opposite: in `src/index.ts`, comment out the reel-1 precondition loop and re-run. The
`W W W A K` test and both wild-on-reel-1 tests must fail. If they do not, the tests are not
guarding what they claim to.

### 2 · Break the per-reel modulus

In `window()`, replace `const n = strip.length` with `const n = 30`. `pnpm test` must fail on
*TWO STRIPS OF DIFFERENT LENGTHS IN ONE SET* — that test exists for exactly this edit.

### 3 · Break the leading-run rule

In `evaluateSpin`, change the `break` in the run loop to `continue`. *A RUN THAT DOES NOT BEGIN ON
REEL 1 PAYS NOTHING* and *WILD: S X W S* must both fail — `K A A A A` would start paying.

### 4 · Break the money

- Multiply by `count` as well (`mult * count * totalBet`) — rev 2's trap. Several hand-worked
  totals must fail.
- Divide by `paylines.length` — §8.5 says multipliers are never divided by the number of lines.
- Add `Math.round` anywhere. Nothing should change, and that is the point: **if a rounding call
  can be added without a test failing, the exactness claim is not being guarded.** Prove it by
  changing a paytable value in `_fixtures.ts` to `2.5` and watching the arithmetic tests fail.

### 5 · Break the line numbering

Change `line: i + 1` to `line: i`. The shape test and the fifty-payline test must both fail. There
is exactly one place to make this edit — if you find a second, that is a defect worth reporting.

### 6 · Break the tier rule

Add `import x from '../../../games/dragon-run/math/paytable.json' with { type: 'json' }` to
`src/index.ts`. `pnpm lint` must reject it by name. Then note that `realData.test.ts` reads the
same file with `readFileSync` and is **not** rejected — that distinction is the design, not a
loophole.

### 7 · Break the typecheck gate

Put `const n: number = 'a string';` in any test file. `pnpm test` must fail **before any test
runs**. Then run `node --experimental-strip-types --test` on that file directly and watch it pass
— that gap is why the gate exists.

### 8 · MUST STAY WORKING

```bash
pnpm -r build && pnpm lint && pnpm math:validate && pnpm test
```

Nothing under `client/`, `services/` or `games/` was touched, so steps 01–09 are unaffected.

---

## NOT BUILT — deliberately

No RNG, no `Rng` interface, no `SeededRng` — §8.6's interface arrives with the service that rolls
offsets at step 14. `evaluateSpin` receives stops; it never produces them. No `/slot/*` endpoint,
no `SlotConfig` assembly, **no service of any kind** — step 11, the next step, and the thing this
step was most likely to drift into. No `POST /spin`, no round records, no idempotency (step 14).
No `SlotModel` (step 12). No reel rendering, no symbols on screen, no masks or pools (step 13). No
`forcedOffsets` debug flag (step 14). No RTP, no volatility, no simulation, no golden hash — phase
2 and step 24, deliberately. No changes to `client/` or `services/`. No
`games/dragon-run/manifest.json`. **No edits to the math JSON** — it is byte-identical to `HEAD`.
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and `CLAUDE.md` are untouched.
