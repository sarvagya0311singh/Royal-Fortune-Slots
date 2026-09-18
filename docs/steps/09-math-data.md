# Step 09 — The math data

`ARCHITECTURE.md` §13 row 09, §8, §12.1. **Done when:** *"You can explain every value; the
validator rejects a wild planted in strip 1."*

**Both halves are the deliverable.** §2 below is the first half — a justification for every
number in the folder, and an honest statement of what KIND of justification each one has.
§5 is the second, watched failing and then passing.

This step wrote DATA and a program that CHECKS data. **It evaluates nothing.** No `window()`,
no `readLine()`, no `evaluateSpin()`, no wild substitution, no line scoring, no RNG. Those are
`packages/math-engine` at step 10, which is not this step's and was not started.

---

## 0 · REPORT BEFORE WRITING

CLAUDE.md's "say what you are about to build before writing anything", and the three questions
asked of this step.

### 0a · What was already in `games/dragon-run/math/`, verbatim

Two files, and **nothing had ever checked either of them.** They were generated before step 00
and moved into this folder by step 00's review (`docs/decisions.md`, 2026-09-02: *"the two JSON
files hold ARCHITECTURE Appendix A/B data and belong beside the four math files step 09 will
add. No validator … that is step 09."*).

**`paylines.json` — all fifty, as they stood:**

```
 1  [1,1,1,1,1]   11  [1,2,1,0,1]   21  [2,0,0,0,2]   31  [0,1,2,2,1]   41  [2,2,0,0,0]
 2  [0,0,0,0,0]   12  [0,1,1,1,0]   22  [1,0,2,0,1]   32  [1,0,1,0,1]   42  [1,2,0,1,2]
 3  [2,2,2,2,2]   13  [2,1,1,1,2]   23  [1,2,0,2,1]   33  [1,2,1,2,1]   43  [1,0,2,1,0]
 4  [0,1,2,1,0]   14  [0,1,0,2,1]   24  [0,2,0,2,0]   34  [0,1,0,1,2]   44  [0,1,2,1,1]
 5  [2,1,0,1,2]   15  [2,1,2,0,1]   25  [2,0,2,0,2]   35  [2,1,2,1,0]   45  [2,1,0,2,1]
 6  [1,0,0,0,1]   16  [1,1,0,1,1]   26  [0,2,1,0,2]   36  [2,0,0,1,2]   46  [1,0,1,2,2]
 7  [1,2,2,2,1]   17  [1,1,2,1,1]   27  [2,0,1,2,0]   37  [1,2,2,1,0]   47  [1,2,1,0,0]
 8  [0,0,1,2,2]   18  [0,0,2,0,0]   28  [1,0,2,1,2]   38  [0,0,1,1,2]   48  [2,2,1,2,2]
 9  [2,2,1,0,0]   19  [2,2,0,2,2]   29  [0,2,1,2,0]   39  [2,2,0,1,0]   49  [0,0,1,0,0]
10  [1,0,1,2,1]   20  [0,2,2,2,0]   30  [2,1,0,0,1]   40  [0,0,2,2,2]   50  [2,0,1,0,2]
```

**`reelStrips.json` — one reelset, `base`, five strips of thirty:**

```
reel 1  PIC3 PIC2 A 10 PIC1 PIC2 A PIC3 Q 9 Q PIC4 9 PIC4 PIC1 A K PIC4 Q K
        A 10 Q 10 PIC2 K 10 PIC3 9 K

reel 2  9 PIC1 Q PIC4 9 PIC1 10 PIC3 A Q K 10 PIC4 A PIC2 A Q 9 Q PIC3
        PIC2 PIC3 10 K WILD PIC2 WILD K A PIC4

reel 3  A 10 PIC2 PIC4 Q 9 K 10 PIC3 9 A PIC1 Q A Q PIC2 9 PIC4 Q PIC4
        WILD PIC3 PIC2 10 A PIC3 K WILD PIC1 K

reel 4  PIC3 A PIC1 A PIC4 PIC2 K PIC3 10 PIC2 Q 9 10 WILD Q PIC4 PIC3 9 PIC1 K
        A 9 Q 10 PIC4 PIC2 Q K WILD A

reel 5  PIC2 9 K PIC1 PIC3 Q A PIC4 PIC3 Q 10 WILD A 10 PIC1 A 9 PIC4 K Q
        PIC3 WILD Q K 9 PIC4 PIC2 A PIC2 10
```

**Provenance, from `docs/decisions.md` and the architecture.** The paylines are the OWNER'S,
transcribed from his reference sheet into Appendix A with four corrections agreed in discussion.
The strips are GENERATED, seed `20260828`, and Appendix B says plainly that no RTP was targeted.
Neither file carried a `schemaVersion`; both do now.

### 0b · What §12.1 and §3 commit this folder to

`ARCHITECTURE.md` §12.1's `SlotConfig` example fixes the SHAPE of five of the six files, because
step 11 assembles that payload out of them:

| §12.1 field | the file it comes from | shape it commits to |
|---|---|---|
| `grid: { reels: 5, rows: 3 }` | `config.json` | an object of two integers |
| `reelset: { base: [ … ] }` | `reelStrips.json` | keyed by SET name, five strips of string ids |
| `paylines: [[1,1,1,1,1], … ]` | `paylines.json` | 50 arrays of five row indices |
| `paytable: { PIC1: { "3":8, … } }` | `paytable.json` | `paytable[symbol][count]`, **string** count keys |
| `symbols: ["PIC1", … ,"WILD"]` | `symbols.json` | string ids, never indices |
| `betLevels: […]`, `defaultLevel: 2` | `betLevels.json` | ascending integers, plus an index |
| `schemaVersion: 1` | every file | §12.2's rule, from the first version |
| `gameId`, `balance` | **neither** — the service and the session supply them | — |

§3's tree line is `math/  reelStrips · paylines · paytable · betLevels · symbols · config`.
Six files. **Four did not exist.** This step wrote those four and brought the two that existed
up to the same standard.

### 0c · THERE IS NO TEST RUNNER IN THIS REPOSITORY, and none was added

Checked, not assumed: no `vitest`, `jest`, `mocha`, `ava`, `tap`, `uvu` or `node:test` appears in
any of the eight `package.json` files or in `pnpm-lock.yaml`, and no `test` script exists anywhere.

**This matters for step 10, whose §13 row says "Pure. Unit tested."** That step will have to
choose and install a runner as its first act, and it should not discover that mid-step. Node 22
ships `node:test` and `node --test`, which is the zero-dependency option and is consistent with
this repository's habit of preferring the platform (bare `node:http`, a hand-written router); a
real runner buys watch mode and better diffs. **That is a decision, and it is the owner's — not
taken here.** Nothing was installed.

---

## What was built

### New files — one line each

| file | what it is |
|---|---|
| `games/dragon-run/math/symbols.json` | **The authority on what a symbol IS.** Ten string ids, each with `pays` and `substitutes` booleans. **Today:** every other file in the folder is checked against this list. **Later:** step 11 projects it to §12.1's `symbols` array; the info screen groups from it. **Why it exists rather than the ids living implicitly in the strips:** a symbol that exists only because it appears on a strip is a symbol nothing can disagree with — there would be no file to check a typo against. It also carries the wild rule **as data**, so §8.3 is checkable instead of remembered. |
| `games/dragon-run/math/paytable.json` | **`paytable[symbol][count]` → the FULL line win as a multiplier of total bet.** 27 entries, no `WILD`. **Today:** the numbers §9.3's ceiling is computed from. **Later:** read by the evaluator (step 10) and the info screen, which is why it is one file — two readers that cannot disagree. **Why not a per-symbol value multiplied by count:** the errata records that trap — `count × paytable[s]` would read PIC1 five-of-a-kind as `5 × 50 = 300×`. |
| `games/dragon-run/math/betLevels.json` | **The bet ladder and its default index.** Six ascending whole-coin totals plus `defaultLevel`. **Today:** the data the §9.3 ceiling bounds. **Later:** the stepper at step 22, and the session's opening bet. **Why `defaultLevel` is here and not in `config.json`:** see §2e. |
| `games/dragon-run/math/config.json` | **The maths parameters that belong to no other file.** Today that is `grid: { reels: 5, rows: 3 }`, deliberately alone. **Today:** the source the validator checks paylines and reelsets against. **Later:** whatever genuinely arrives that is not a property of one other file. **Why the grid is not in `paylines.json`:** it constrains the paylines, the strips and the cells at once, so putting it inside any one of them would make the other two read a neighbour's file. |
| `tools/math-validate/index.ts` | **The checker.** Reads the six files and refuses the ones that break a rule; 31 rules, hand-written, each with a sentence saying WHY. **Today:** run by `pnpm math:validate`. **Later:** run before any commit that touches `games/*/math/**`, and the natural thing for step 11 to run at service start. **Why it is in `tools/` and not a package:** §3 · nothing imports it, it is a command; `tools/assetgen/verify.py` is already the same job for the asset data; and `games/*/math/**` is the mathematician's in the ownership map, so its checker must not be owned by the person it exists to catch. |

### Changed files — what, why, and what would have broken

| file | what changed | why, and what breaks without it |
|---|---|---|
| `games/dragon-run/math/paylines.json` | Gained `schemaVersion: 1` and four explanatory string fields. **The fifty arrays are byte-identical to `HEAD` — verified, not asserted.** | §12.2's rule is "versioned from the very first payload", and step 11 turns this file into part of a payload. Without it the field arrives at step 11 or later, which is the change §12.2 calls miserable. The `checkThatMustNotBeHere` field names the adjacent-row rule that must NEVER be added — without it, the next reader sees an obvious missing validation and adds a check that rejects the owner's own sheet. |
| `games/dragon-run/math/reelStrips.json` | Gained `schemaVersion: 1` and four explanatory string fields. **The five strips are byte-identical to `HEAD`.** The `base` key is untouched, so `tools/assetgen/mock.py:39` (`json.load(…)['base']`) still reads it unchanged. | Same §12.2 reason. `theRuleThatIsLoadBearing` states the no-wild-on-reel-1 rule *in the file it governs*, because a rule that lives only in `ARCHITECTURE.md` Appendix B is a rule the person editing the strip is not reading. |
| `package.json` | Added `math:validate` and its `//math:validate` explanation. | There must be one obvious way to run the checker. It is **deliberately not wired into `build`**: nothing reads these files yet, so a failure could not stop anything that matters. Step 11 is the first consumer, and that is the step where this should be able to fail a startup. |

**Nothing else was touched.** No `client/`, no `services/`, no `packages/`. No
`games/dragon-run/manifest.json`. `ARCHITECTURE.md`, `ERRATA-design-brief.md`,
`docs/ART-BRIEF.md` and `CLAUDE.md` are unchanged.

---

## 1 · Where the numbers came from — and three kinds of number

§13's done-when is *"you can explain every value"*. The explanation is worthless unless it is
honest about **what kind of justification is available**, and there are exactly three:

- **RULE** — a structural fact the game is defined by. Changing it changes what the game *is*.
  Not awaiting anything.
- **RULING** — a choice the owner made between real alternatives, recorded with its reason.
  Reversible, but only by the owner and only on the record.
- **PLACEHOLDER** — a number that has never been measured against anything, carrying an internal
  logic and nothing more. **Named with the step that resolves it.**

**RTP and volatility are PHASE 2, deliberately** (CLAUDE.md; `ERRATA` §1: *"an RTP figure
without a simulation to prove it is decoration"*). Nothing in this repository has simulated a
spin. So every magnitude below is a placeholder, and the files say so in their own text — because
a future reader finding `8 / 20 / 50` with no note **will assume it was computed**.

---

## 2 · THE PER-VALUE JUSTIFICATION TABLE

### 2a · `symbols.json` — all ten

| value | kind | why it is that value |
|---|---|---|
| ten symbols | **RULE** | Design brief §2, marked DECIDED, listed in the errata as unchanged. |
| `PIC1 PIC2 PIC3 PIC4` | **RULE** | §2's "high pays". Four of them because §2 plans win animations for the PICs and static royals, which is what makes a separate animation atlas worth packing (`docs/ART-BRIEF.md`). |
| `A K Q 10 9` | **RULE** | §2's "royals" — the standard card ranks. Five of them. |
| `WILD` | **RULE** | §2's single substitute. No scatter, no bonus in v1. |
| `"pays": true` on nine | **RULE** | §2: nine of the ten pay. |
| `"pays": false` on `WILD` | **RULE, and load-bearing** | §8.3: *WILD substitutes for any of the nine paying symbols and **never pays on its own**.* Written as a boolean so the validator can enforce it (rules S5 and P4) rather than a comment nobody executes. |
| `"substitutes": true` on `WILD` only | **RULE** | One substitute. Rule S4 rejects a second. |
| string ids, not indices | **RULE** | Design brief §2, verbatim: *"Indices save nothing and make a strip file unreadable by hand, which defeats the point of an editable math folder."* |
| **no `kind` / tier field** | **RULING, this step's, and reversible** | The high/royal grouping was considered and left out. It has no reader: the validator must not check that tiers agree (§2c), and §8.5 requires the evaluator never to learn that values are shared. A field whose only function is to restate what the paytable's own numbers already show is a second place for the grouping to be wrong. Add it when the info screen needs to group by data rather than prose. |

### 2b · `config.json`

| value | kind | why |
|---|---|---|
| `grid.reels: 5` | **RULE** | Design brief §3 and §4, DECIDED, errata-unchanged. Already live as five column centres in `client/src/core/layout.ts`. It is also the length of every payline — rule L2 checks them against it. |
| `grid.rows: 3` | **RULE** | Same. It is the window height of §8.2's `row0/row1/row2` read, and the range every payline entry must fall in — rule L3. Design brief §3 chose 1180 × 800 over 1180 × 600 precisely so that three rows at full reel width give SQUARE cells. |
| nothing else in the file | **RULING, this step's** | Everything else considered was derivable and would have been a second copy free to drift: the line count is `paylines.length`; the strip length is a strip's own length (and §8.1 requires `% n` **per reel** so a shared constant here would be the exact bug that rule prevents); the reelset name is `reelStrips.json`'s own key; `gameId` is the manifest's. |

### 2c · `paytable.json` — all 27 entries

**Structure — RULING, the owner's, recorded in `ARCHITECTURE.md` §8.5's table and `ERRATA` §6.3:**

- `PIC1` alone at the top.
- `PIC2` `PIC3` `PIC4` identical to one another.
- All five royals identical to one another.
- All 27 entries written out anyway, so the evaluator never learns values are shared and giving
  `Q` its own numbers later stays a JSON edit. **This is why the validator deliberately does NOT
  check that the tiers agree** — such a check would turn the intended edit into a build failure.

**Magnitudes — PLACEHOLDER. Resolved in PHASE 2, with the mathematician agent and a simulation.**

| symbol | 3 | 4 | 5 | kind |
|---|---|---|---|---|
| `PIC1` | 8 | 20 | 50 | placeholder |
| `PIC2` `PIC3` `PIC4` | 5 | 12 | 30 | placeholder |
| `A` `K` `Q` `10` `9` | 2 | 5 | 15 | placeholder |

The internal logic, stated precisely rather than approximately — **and its inconsistency is
itself the evidence that these were chosen to be round rather than computed:**

```
along a row (each extra matching symbol):   4/3      5/4      5/3
  PIC1                                      2.500    2.500    6.250
  PIC2 PIC3 PIC4                            2.400    2.500    6.000
  A K Q 10 9                                2.500    3.000    7.500

across the tiers:                     at 3     at 4     at 5
  PIC1  / royal                       4.000    4.000    3.333
  PIC2  / royal                       2.500    2.400    2.000
  PIC1  / PIC2                        1.600    1.667    1.667
```

A tuned paytable would not drift from 2.400 to 3.000 along one axis and from 4.000 to 3.333 along
the other. **`8 / 20 / 50` was not computed. Do not read it as a return figure.**

**`WILD` has no entry at all.** Not a zero — absent. A zero would be a paying combination worth
nothing; absence is the statement that the combination does not exist (§8.3). Rule P4 enforces it
from the other side: any symbol with `"pays": false` having a row is a failure.

**Where these numbers are already load-bearing:** §9.3's ceiling is `50 lines × 50` = `2,500`,
which fixes the maximum legal bet at just under 3,602,879,701,896. Change the top multiplier and
you change the maximum bet. Rule C1 checks that pair across three files.

### 2d · `paylines.json` — all fifty

| value | kind | why |
|---|---|---|
| exactly 50 | **RULE** | §8.4. Not cosmetic: it is a factor in §9.3's ceiling, and all fifty are always staked. |
| five entries each | **RULE** | One row index per reel, and `grid.reels` is 5. |
| every value in {0,1,2} | **RULE** | Row 0 = top. `grid.rows` is 3. |
| all fifty distinct | **RULE** | A duplicate charges for one line and pays for two. This is the defect the owner's own sheet had. |
| line 1 = `[1,1,1,1,1]` (MIDDLE) | **RULING, the owner's** | `ERRATA` §6.1 change 1: the standard slot convention, and what the reference sheet shows. Design brief rev 2 had line 1 as the top row and was corrected. |
| line 2 = top, line 3 = bottom | **RULING** | Same entry. |
| lines 4–50 | **OWNER'S DATA** — neither rule nor placeholder | Transcribed from his sheet. Not generated, not tuned, and **not for anyone else to adjust.** |
| cell coverage 15–18 of 50 | **OBSERVED**, not designed | Measured this step: row 0 = 16/18/16/16/16, row 1 = 17/15/18/17/17, row 2 = 17/17/16/17/17. It agrees with Appendix A's stated 15–18. Recorded, not enforced — it is a consequence of the owner's shapes, not a target. |
| **the check that must NOT exist** | — | Rev 2 required "adjacent reels never differ by more than one row". **22 of these 50 break it.** That check would reject the owner's own sheet, and it is named in the file itself so nobody adds it back as an obvious oversight. |

### 2e · `betLevels.json`

| value | kind | why |
|---|---|---|
| `[1000, 5000, 20000, 100000, 500000, 2000000]` | **PLACEHOLDER** | §9.4 calls these *"proposed starting values, all trivially editable"*; `ERRATA` §5.5 reverses rev 2's inert single bet. `docs/decisions.md` (2026-09-05) says why they cannot be chosen yet: the ladder spans 1,000 to 2,000,000, so `xpGained` as any function of `totalBet` makes a max-bet player level two thousand times faster than a min-bet one — `betLevels.json` and `levels.json` have to be balanced **together, by feel, with the game running.** Numbers picked now would be picked blind. Live at step 22; tuned in the testing phase. |
| totals, not per-line bets | **RULE** | §8.3's formula multiplies by `totalBet`. |
| ascending, positive, whole | **RULE** | §9.1: whole coins, plain integers. The stepper walks the array, so order is behaviour. |
| `defaultLevel: 2` (= 20,000) | **PLACEHOLDER** | §12.1 and §9.4 both give 2. Third rung of six — not the bottom, so the game does not open at its least interesting setting. Untuned like the ladder it indexes. |

**RULING, this step's — `defaultLevel` lives HERE, not in `config.json`.**

It is an **index into** `betLevels`, not a number that means anything on its own: `2` is
meaningless without the array beside it. Keeping them in one file makes *"the default must be a
valid index"* a **single-file invariant** — you cannot delete a bet level and leave a dangling
default in a file you never opened, because the array you are editing is right there. In
`config.json` it would have been a **cross-file** invariant, catchable only by the validator, and
a rule that can only be caught is strictly worse than one that is hard to break. Two independent
confirmations: §12.1 places `betLevels` and `defaultLevel` side by side in the payload, and §9.4
groups them in one object — splitting them here would be this folder disagreeing with both.

*(Rule B3 still checks it. The point is that the check is now a backstop rather than the only
thing standing between the edit and a broken default.)*

### 2f · `reelStrips.json`

| value | kind | why |
|---|---|---|
| keyed by set name, `base` | **RULE** | §8.1: a free-spins reelset later is a new key, not a new file format. |
| **no `WILD` in reel 1** | **RULE, and the most load-bearing in the folder** | §8.3, `ERRATA` §4.1, Appendix B. See §5a. |
| two `WILD` on reels 2–5 | **PLACEHOLDER count, RULE presence** | That each of reels 2–5 has a wild is structural; that it is exactly two is untuned. |
| five strips of 30 | **PLACEHOLDER** | Appendix B: seed `20260828`, no RTP targeted. **30 is never a constant in code** — §8.1 requires `% n` per reel so strips can differ in length later, which is where volatility gets tuned one reel at a time. The validator therefore checks each strip against its OWN length and does **not** check that the five agree. |
| the symbol mix | **PLACEHOLDER** | reel 1: PIC1 ×2, PIC2/3/4 ×3, A ×4, K ×4, Q ×4, 10 ×4, 9 ×3. Reels 2–5: WILD ×2, PIC1 ×2, PIC2/3/4 ×3, A ×4, K ×3, Q ×4, 10 ×3, 9 ×3. Verified against Appendix B's table this step — exact match. No return figure stands behind these counts. |
| no adjacent repeats, incl. wrap | **OBSERVED and now ENFORCED** | Stated by §8.1 and Appendix B; verified true this step for all five strips. Rule R5 enforces it, and its message says it is a property of the data rather than a correctness rule — a tuning pass may knowingly change the check. |

---

## 3 · THE VALIDATOR — why it is hand-written, and where it lives

### No schema library

**The deliverable IS the error message.** §13's done-when is about what this program *says* when
it rejects a wild in strip 1. `ajv` against a JSON Schema says:

```
data/base/0/8 must NOT be equal to one of the allowed values
```

True, useless, and — the part that matters — **silent about why reel 1 may not hold a wild.** The
rule is what guarantees exactly one reading per payline; a message without that reason invites the
next person to "fix" the data by moving the wild somewhere the schema does not look. Compare §5a.

Half these rules are not schema at all: *"the symbol that substitutes must not pay"*, *"a paytable
row must increase with count"*, *"the top bet × the top multiplier × 50 lines must stay a safe
integer"*. Under a library those become custom keywords or refinements — hand-written checks with
a dependency wrapped around them.

This is the same reasoning already on the record for bare `node:http` over Express and a ~60-line
router over React Router: **a dependency earns its place by replacing something**, and here it
would replace clear sentences with generic ones. **No dependency was added by this step.**

### Placement

`tools/`, beside `tools/assetgen/` — which already contains `verify.py`, the checker for the
ASSET data. Same job on a different folder, now discoverable as a pair. Not `packages/`, because
nothing imports it and it is a command rather than a library. Not inside
`games/dragon-run/math/`, because §3's ownership map gives `games/*/math/**` to the mathematician
and a checker should not be owned by the work it exists to catch.

### It reads FILES, never imports them

`eslint.config.js` denies `**/games/**` to **every** `.ts` file in the repository, deny-by-default,
no exceptions yet. The validator uses `readFileSync` with a path — a path is not a module
specifier, so the import graph never sees a game. Exactly the distinction step 06 drew when it
fetched a game's asset manifest over HTTP. There is a second, independent reason: a validator that
*imported* its subject could not report *"this file is not valid JSON"*, because it would have died
loading it. `pnpm lint` is green.

---

## 4 · THE RULE LIST — all 31

Every failure message names the rule and states the reason; these are the rule names only.

**Files**

| id | rule |
|---|---|
| F1 | all six files exist and parse |
| F2 | every file declares `schemaVersion: 1` |

**Symbols**

| id | rule |
|---|---|
| S1 | `symbols.json` holds a list of symbols |
| S2 | every symbol declares `id`, `pays` and `substitutes` |
| S3 | symbol ids are unique |
| S4 | exactly one symbol substitutes |
| S5 | **the symbol that substitutes never pays** |

**Grid**

| id | rule |
|---|---|
| G1 | `config.json` declares a grid of positive integers |

**Paylines**

| id | rule |
|---|---|
| L1 | exactly 50 paylines |
| L2 | every payline has one entry per reel *(cross-file: `config.json`)* |
| L3 | every entry is a row index on the grid *(cross-file: `config.json`)* |
| L4 | no two paylines are the same |
| L5 | lines 1, 2 and 3 are the middle, top and bottom rows |

**Reel strips**

| id | rule |
|---|---|
| R1 | at least one reelset |
| R2 | a reelset holds one strip per reel *(cross-file: `config.json`)* |
| R3 | every strip is long enough to fill the window *(cross-file: `config.json`)* |
| R4 | every symbol on a strip exists in `symbols.json` *(cross-file)* |
| R5 | no symbol repeats adjacently, including across the wrap |
| **R6** | **`WILD` NEVER APPEARS IN REEL 1's STRIP** *(cross-file: `symbols.json`)* |
| R7 | `WILD` appears on every reel from 2 onwards *(cross-file: `symbols.json`)* |

**Paytable**

| id | rule |
|---|---|
| P1 | `paytable.json` holds a paytable |
| P2 | every paytable symbol exists in `symbols.json` *(cross-file)* |
| P3 | every paying symbol has a row *(cross-file)* |
| P4 | **a symbol that does not pay has NO row** *(cross-file — this is WILD's)* |
| P5 | a row has entries for exactly 3, 4 and 5 |
| P6 | every value is a positive integer |
| P7 | a row increases with count |

**Bet levels**

| id | rule |
|---|---|
| B1 | a ladder of positive whole coins |
| B2 | levels ascend strictly *(which settles duplicates too)* |
| B3 | `defaultLevel` is a valid index |

**Cross-file**

| id | rule |
|---|---|
| C1 | the largest theoretical win stays an exact integer *(`betLevels` × `paytable` × `paylines`)* |

### Two checks deliberately ABSENT, and why

1. **"adjacent reels never differ by more than one row"** — design brief rev 2's rule. **22 of the
   owner's 50 paylines break it.** It would reject his own sheet. Named in `paylines.json` itself
   so it is not re-added as an obvious oversight.
2. **"the three paytable tiers agree internally"** — §8.5 writes the repetition out on purpose so
   that giving `Q` its own numbers later is a JSON edit. A check here would make the intended edit
   a build failure.

### One check that is NOT here yet, and is step 10's

**Validating a reel stop against its own strip's length** (§8.2's *"an offset is only meaningful
next to its own reel"*). There are no offsets in this folder — they arrive with the RNG at step 14
and are consumed by the engine at step 10. Named so it is not forgotten.

---

## 5 · WATCHED FAILING, THEN PASSING — raw output

A validator that has never rejected anything is a decoration. Ten rules watched, including three
cross-file ones.

**Method.** The headline failure was planted **in the real file** and then removed, because that
is the thing the owner will do. The other nine were planted in a scratch copy of the folder,
driven through the validator's optional path argument, so the repository's own data was never at
risk. Both are stated so the difference is visible.

### 5a · R6 — a wild planted in strip 1 · THE NAMED ACCEPTANCE TEST

`games/dragon-run/math/reelStrips.json`, reel 1 position 8: `"Q"` → `"WILD"`.

```
$ pnpm math:validate
math-validate · games/dragon-run/math

  FAIL  R6 · WILD NEVER APPEARS IN REEL 1's STRIP
        in reelStrips.json · base · reel 1
        `WILD` appears in reel 1 of "base" at position 8.

        THIS IS THE RULE THE WHOLE EVALUATOR RESTS ON, so here is why, not just what.

        Scoring reads the symbol under the payline on reel 1 and counts how far that
        symbol (or a wild standing in for it) runs rightwards — §8.3. Because reel 1
        holds no wild, that first symbol ALONE decides what the line is a run of, and
        there is EXACTLY ONE candidate combination per line.

        Put a wild on reel 1 and a leading wild can stand in for any of the nine paying
        symbols, so one line has NINE readings at once. `W W W A K` would pay a
        four-of-a-kind of A and a three-of-a-kind of all eight other symbols — 28× the
        bet from a single line, and five leading wilds would pay 45× on one line and
        2,250× across all fifty. Design brief rev 2 §6.2 debated which of those readings
        to pay; ERRATA §6.2 DELETED the question rather than answering it, because with
        no wild on reel 1 there is only ever one reading and nothing to filter.

        So this is not balance and it is not taste. Every win in this game is checkable
        by hand only while it holds. ARCHITECTURE Appendix B: "The validator must fail
        if WILD ever appears in strip 1." That is this check.

        Reels 2–5 are where wilds belong. Move it there.

  1 failure across 1 rule. The math folder is NOT valid and the slot service must not serve it.

EXIT CODE: 1
```

Removed, and re-run:

```
$ pnpm math:validate
math-validate · games/dragon-run/math

  31 rules checked, all pass.
```

The strip data was then compared to `git show HEAD:…` and is **identical**: `strip data identical
to HEAD: true`.

### 5b · P4 — a paytable row for `WILD` · CROSS-FILE

```
  FAIL  P4 · a symbol that does not pay has NO paytable row
        in paytable.json
        WILD has a paytable row but symbols.json marks it `"pays": false`. `WILD` SUBSTITUTES;
        IT DOES NOT PAY (§8.3). The two files would now disagree about the same symbol, and
        the disagreement is the dangerous kind: the evaluator would find a value, use it, and
        pay a combination the design says cannot exist. Delete the row, or change `pays` in
        symbols.json and mean it.
```

### 5c · S5 — making `WILD` pay · and the SECOND failure it drags in

```
  FAIL  S5 · the symbol that substitutes never pays
        in symbols.json
        `WILD` is marked `"substitutes": true` AND `"pays": true`. ARCHITECTURE §8.3: WILD
        substitutes for any of the nine paying symbols and NEVER PAYS ON ITS OWN. A wild that
        pays is a line that can be read two ways — as a run of the wild and as a run of
        whatever it stands in for — which is precisely the ambiguity design brief rev 2 §6.2
        debated and the errata deleted.

  FAIL  P3 · every paying symbol has a paytable row
        in paytable.json
        WILD is marked `"pays": true` in symbols.json but has no paytable row. …

  2 failures across 2 rules.
```

**Worth keeping:** one edit produced two failures from two different files. The rule pair is
symmetric — you cannot make the wild pay from either side without the other side objecting.

### 5d · R4 — a strip symbol `symbols.json` has never heard of · CROSS-FILE

```
  FAIL  R4 · every symbol on a strip exists in symbols.json
        in reelStrips.json · base · reel 3
        Reel 3 of "base" contains "SCATTER", which symbols.json does not declare. symbols.json
        is the authority on what a symbol is; an id that exists only on a strip is a symbol
        with no paytable row, no art id and no way for the evaluator to know whether it pays.
        Known ids: PIC1, PIC2, PIC3, PIC4, A, K, Q, 10, 9, WILD.
```

### 5e · C1 — the ceiling · CROSS-FILE ACROSS THREE FILES

Top bet level raised to 5,000,000,000,000:

```
  FAIL  C1 · the largest theoretical win stays an exact integer
        in betLevels.json × paytable.json × paylines.json
        maxBet 5,000,000,000,000 × (50 lines × 50 top multiplier = 2,500)
        = 12,500,000,000,000,000, which exceeds Number.MAX_SAFE_INTEGER
        (9,007,199,254,740,991). §9.1: money is plain JavaScript integers, exact only below
        that bound. Past it, addition silently stops being addition and a balance can be
        wrong by a coin with nothing thrown. §9.3 fixes the maximum bet at just under
        3,602,879,701,896 for the current paytable. Lower a bet level, or lower the top
        multiplier — the two are not independent.
```

### 5f · L4 — a duplicated payline

Line 14 set to line 5's shape — **the owner's reference sheet's own defect**:

```
  FAIL  L4 · no two paylines are the same
        in paylines.json
        Line 14 is identical to line 5: [2,1,0,1,2]. A duplicated line is not a harmless copy —
        every line is staked, so the same shape pays twice on the same cells and the player is
        charged for one line and paid for two. This is exactly the defect the owner's reference
        sheet had at positions 14 and 15.
```

### 5g · L5 — line 1 set to the top row (rev 2's convention)

```
  FAIL  L5 · lines 1, 2 and 3 are the middle, top and bottom rows
        in paylines.json
        Line 1 is [0,0,0,0,0]; it must be [1,1,1,1,1]. §8.4 and ERRATA §6.1: line 1 is the
        MIDDLE row, line 2 the top, line 3 the bottom — the standard slot convention and what
        the owner's reference sheet shows. Design brief rev 2 had line 1 as the top row and
        was corrected.

  2 failures across 1 rule.
```

### 5h · B3 — `defaultLevel` off the end of the ladder · AND A FAILED FIRST ATTEMPT

**The first attempt did not trip the rule, and that is worth recording.** Deleting the top TWO
bet levels left a four-entry ladder, and `defaultLevel` is `2` — still a valid index. The
validator was right and the demonstration was wrong. Cut to two levels:

```
  FAIL  B3 · defaultLevel is a valid index into betLevels
        in betLevels.json
        `defaultLevel` is 2; it must be an integer index in 0..1. It is an INDEX INTO the
        ladder, not a coin amount — that is why it lives in this file rather than config.json,
        so the index and the array it indexes cannot be edited apart. A bad index means a new
        session opens at an undefined bet.
```

### 5i · B2 — a bet level out of order

```
  FAIL  B2 · bet levels ascend strictly
        in betLevels.json
        The ladder is [1000,5000,20000,5000,500000,2000000]; level at index 3 does not exceed
        the one before. The stepper is a `−`/`+` pair walking this array (§9.4), so an
        out-of-order or duplicated entry makes `+` lower the bet or do nothing, with no
        visible cause. Strict ascent also settles duplicates without a second check.
```

### 5j · P7 — a paytable row that falls with count

`PIC1` 4-of-a-kind set to 60, above its own 5-of-a-kind:

```
  FAIL  P7 · a paytable row increases with count
        in paytable.json · PIC1
        The row for `PIC1` is 3→8, 4→60, 5→50, which does not strictly increase. Landing one
        more matching symbol cannot be worth less; a row that falls means the player is
        punished for a better outcome, and it would be invisible on screen — the win box would
        simply show a smaller number for a longer line.
```

### 5k · R7 — every wild taken off reel 4

```
  FAIL  R7 · WILD appears on every reel from 2 onwards
        in reelStrips.json · base
        Reel 4 of "base" holds no `WILD`. §8.1 and Appendix B: reel 1 has none and reels 2–5
        have two each. A reel with no wild is not merely rarer — it truncates every line at
        that reel for every symbol the wild would have bridged, which silently removes whole
        four- and five-of-a-kind outcomes rather than making them less likely.
```

### 5l · R5 — a repeat across the WRAP

Position 29 set equal to position 0, which is the case a naive `for i in 0..n-2` loop misses:

```
  FAIL  R5 · no symbol repeats in an adjacent position, including across the wrap
        in reelStrips.json · base · reel 1
        Reel 1 of "base" repeats a symbol at position 29→0 (PIC3). §8.1 and Appendix B both
        state this property of the strips. It is a property of the DATA rather than a
        correctness rule — a deliberate tuning pass could choose to break it — so if you meant
        this, change this check knowingly rather than deleting the line from the strip.
```

### 5m · F2 — `schemaVersion` removed

```
  FAIL  F2 · every file declares schemaVersion
        in config.json
        `config.json` does not declare `"schemaVersion": 1` (found undefined). ARCHITECTURE
        §12.2's closing line: versioning goes on before there are any consumers, because adding
        it to a contract that already has live ones is the miserable kind of change. It costs
        one integer today.
```

### 5n · It does not stop at the first failure

Four unrelated edits at once — a wild in strip 1, a zero multiplier, a bad `defaultLevel`, and
`grid.reels` changed to 6:

```
  FAIL  L2 · every payline has one entry per reel            (×3 shown)
        … and 47 further failures of this same rule, not printed.
  FAIL  L5 · lines 1, 2 and 3 are the middle, top and bottom rows   (×3)
  FAIL  R2 · a reelset holds one strip per reel
  FAIL  R6 · WILD NEVER APPEARS IN REEL 1's STRIP
  FAIL  P6 · every paytable value is a positive integer
  FAIL  P7 · a paytable row increases with count
  FAIL  B3 · defaultLevel is a valid index into betLevels

  58 failures across 7 rules. The math folder is NOT valid and the slot service must not serve it.
```

All four deliberate edits are visible, plus the two consequential ones the grid change caused.

---

## 6 · TWO DEFECTS IN THE VALIDATOR, FOUND BY RUNNING IT

Both were found by the watched-failure runs rather than by reading the code, which is the
argument for doing them at all.

**1 · `join` where `resolve` was needed — and it produced a CONFIDENT WRONG ANSWER.** The
optional path argument was `join(REPO, argv[2])`. `path.join` **concatenates** an absolute second
argument rather than treating it as absolute, so the first scratch-copy run looked inside the repo
under a mangled path, found nothing, and printed **six** *"this file is missing"* failures about
six files that were sitting there. A checker that reports the wrong reason is worse than one that
crashes — the same lesson as the `getbbox()` correction and the ten-lap hash. Fixed to `resolve`,
with the reason written above the line.

**2 · Fifty messages for one mistake.** Changing `grid.reels` to 6 broke one thing and produced
fifty identical L2 failures, burying the three other deliberate edits in the same run. Collecting
every failure is worthless if the output cannot be read. A per-rule cap of three was added, with
the suppressed count always printed so nothing is hidden silently. §5n is the after.

---

## 7 · WHAT THE VALIDATOR AND THE CROSS-CHECK FOUND IN THE PRE-EXISTING DATA

`paylines.json` and `reelStrips.json` had never been read by a program. **Nothing was quietly
corrected.** The data is byte-identical to `HEAD`; what follows is reported for the owner.

### 7a · The data itself is clean — all 31 rules pass

Every structural rule passes on the files as they stood. Independently confirmed against the
architecture's own appendices:

- **Strips vs Appendix B: IDENTICAL**, all five, symbol for symbol.
- **Symbol counts vs Appendix B's table: exact match.** reel 1 — WILD 0, PIC1 2, PIC2/3/4 3 each,
  A 4, K 4, Q 4, 10 4, 9 3. reels 2–5 — WILD 2, PIC1 2, PIC2/3/4 3 each, A 4, K 3, Q 4, 10 3, 9 3.
- **No adjacent repeats**, including across the wrap, on all five strips.
- **Cell coverage 15–18**, as Appendix A claims.

### 7b · The payline cross-check against the reference images

Both committed PNGs were decoded **programmatically** — panels located by white-region bands, the
five vertices of each polyline read per colour channel at the column centres, with occlusion
(where two lines coincide) resolved against the union of all line colours. No hand transcription.

**`docs/reference/dragon-run-paylines.png` vs `paylines.json`: all 50 shapes match, panel for
panel, 0 mismatches.** Line NUMBERING was then confirmed separately from the label positions,
which the renderer places at each line's starting row: 43 of the 50 are pinned exactly.

**A limitation, stated rather than glossed.** Seven pairs — 6/7, 10/11, 16/17, 22/23, 32/33,
42/43, 46/47 — are the pairs whose two lines both start on the middle row, so their labels are
stacked and the image cannot say which polyline carries the lower number. The sheet fixes those as
an unordered PAIR. It does not matter functionally (a line number is a label on a win event, not a
property of the shape), but the check is not 50/50 and should not be reported as though it were.

**A second, larger caveat, and it is the "three sources agree" trap from the maintenance pass.**
Both PNGs are *renders*. The owner's actual sheet is not in this repository. If
`dragon-run-paylines.png` was drawn FROM `paylines.json`, then its agreement with the JSON is
**construction, not measurement** — the same error as counting the design brief, `mock.py` and
`layout.ts` as three sources for the reel frame's x. Stated so the check is not trusted beyond
what it can carry. What *is* independent evidence is §7c, because that image shows data the JSON
does not contain.

### 7c · FINDING — the "four corrections" summary understates the change, in two places

`paylines-transcription-check.png` renders the transcription **before** corrections. Decoded and
diffed against `paylines.json`:

| | |
|---|---|
| identical in both | **34 of 50** |
| positions that moved but kept their shape | 14 (pure renumbering — 1↔2, 28↔29, 30↔31, 36↔37, 42↔43, 48↔49, and 14→4, 15→5) |
| genuinely new shapes | 3 |
| duplicate on the owner's sheet | `[2,1,0,1,2]` at positions **5 and 15** |

**Finding 1 — the line-14/15 correction is not quite what the errata says.** `ERRATA` §6.1 and
Appendix A both say *"lines 14 and 15 duplicated line 5"*. Strictly, only position **15** did.
Position **14** carried `[0,1,2,1,0]`, which appeared **nowhere else on the sheet** and which the
correction promoted into the empty slot 4. So the real correction reads: *the orphan at 14 was
moved to the missing 4, and 14 and 15 were both given new shapes.* One of the "four corrections"
is a move plus two new lines, not a duplicate removal.

**Finding 2 — line 50 did not change only in its final reel.** Appendix A and `ERRATA` §6.1 both
say *"line 50's final reel was unreadable"*. The sheet draws `[2,1,2,0,0]`; the JSON holds
`[2,0,1,0,2]`. **Reels 2, 3, 4 AND 5 all differ** — only reel 1 is shared. Confirmed by eye on
both crops as well as by the decoder. Whatever was agreed for line 50, it was a redraw, not a
one-reel repair.

> **CORRECTION, added by the maintenance pass after step 14 — this finding is wrong by one reel,
> and it is wrong in the same way as the thing it was correcting.**
>
> **It is reels 2, 3 and 5. Three of five, not four.** Reel 4 is `0` in both arrays:
>
> ```
> sheet  [2, 1, 2, 0, 0]
> data   [2, 0, 1, 0, 2]
>         =  ✗  ✗  =  ✗      differ: reels 2, 3, 5      match: reels 1, 4
> ```
>
> No decoder is involved in the correction — it is arithmetic on **this finding's own two
> published arrays**, which is why it can be stated with certainty here. The finding's substance
> stands: line 50 was a redraw and not a one-reel repair, and `ERRATA` §6.1 and Appendix A were
> understating it. Only the magnitude was overstated in turn.
>
> **The decode itself is NOT re-derived and remains this step's.** A re-decode was attempted and
> abandoned: under a saturation-threshold decode `paylines-transcription-check.png` resolves into
> a clean 5 × 5 grid of twenty-five panels, which does not obviously accommodate fifty lines — the
> instrument did not fit the image, and replacing a careful decode with a cruder one is how a
> correct result becomes a confident wrong one.
>
> *(The convention set before step 08 is that **step docs are never edited** — they are the record
> of what was measured. This is an annotation, not a rewrite: the original sentence above is
> untouched and the correction sits beside it, which is `CLAUDE.md` rule 4's shape — the old line
> stays and a new line records the reversal. `ARCHITECTURE.md` Appendix A and `ERRATA` §6.1 now
> carry the corrected count.)*

**Neither was corrected. Both are the owner's.** They are documentation defects, not data
defects: `paylines.json` matches the corrected sheet exactly, and the corrected sheet is what the
owner approved. The only question is whether Appendix A's `*` footnote and `ERRATA` §6.1 should
say what actually happened. `paylines.json`'s `provenance` field now points here.

### 7d · FINDING — "twenty of the real paylines jump two rows" is **twenty-two**

`ARCHITECTURE.md` §8.4's note and `ERRATA` §6.1 both say *"Twenty of the real paylines jump two
rows between adjacent reels."* Counted: **22** of the 50. The argument is unaffected — the point
is that rev 2's check would reject the owner's sheet, and it does either way — but the number is
wrong in two documents. Not corrected here; `ARCHITECTURE.md` and the errata are the owner's.

---

## 8 · BUILD, LINT, TYPECHECK

```
$ pnpm -r build      client build: ✓ built in 170ms · Done          (no errors)
$ pnpm lint          $ eslint .                                      (no output, exit 0)
$ pnpm math:validate 31 rules checked, all pass.
```

**The validator is NOT covered by `pnpm -r build`.** `tools/` is not a workspace package, and
`--experimental-strip-types` **erases** types without checking them — a type error there would
surface only at runtime. It was typechecked by hand this step and is clean:

```bash
npx tsc --noEmit --strict --target ES2022 --module ESNext --moduleResolution Bundler \
  --lib ES2022 --typeRoots "$PWD/node_modules/.pnpm/@types+node@22.20.1/node_modules/@types" \
  --types node tools/math-validate/index.ts
```

Making that automatic means making `tools/math-validate` a workspace package, which is a
structural change nobody asked for. **Carried as debt item 8.**

---

## SURVIVING DEBT — carried forward, renumbered

Items 1–6 are step 08's, **unchanged and untouched by this step**. Items 7–10 are new.

1. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text.**
   Regenerates a shipped asset and moves the shell atlases' `verify.py` baselines. Until then a
   catalog tile's live name sits at the **top** of the tile rather than the bottom.
2. **`?debug=layout` does not survive a navigation.** A ruling about query-string handling.
3. **The ten-lap tables' canvas pixel hash measures a cleared framebuffer.** Replaced by the
   sprite-bounds hash. A real readback needs `preserveDrawingBuffer: true` or Pixi's `extract`;
   both are decisions. **Neither taken.**
4. **Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache.**
   Worked around by addressing fonts by manifest id; the defect is in `tools/assetgen/fonts.py`.
   Fixing it regenerates a font, which is a layout change. **The ruling is the owner's.**
5. **The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does.** The only
   Pixi mechanism is a mask, and a mask is a `Graphics` call — a decision, not a fix.
6. **Pixi 8.20.1's `BitmapText` bounds are displaced upward.** A note for step 21.
7. **NEW — the grid will have TWO sources of truth.** `config.json` declares
   `grid { reels: 5, rows: 3 }`; `ARCHITECTURE.md` §12.5's manifest declares the same thing.
   `games/dragon-run/manifest.json` **does not exist yet**, so there is no conflict today — only a
   scheduled one. One of the two must become derived from the other, most likely the manifest
   declaring it and the maths reading it, since §12.5's first rule is that the manifest says what
   the slot IS. **Flagged, not solved:** inventing the manifest now to settle it would be building
   a step nobody asked for. It belongs to whichever step first writes the manifest.
8. **NEW — `tools/math-validate` is not typechecked by `pnpm -r build`.** `--experimental-strip-types`
   erases types without checking them. Typechecked by hand this step (clean, §8). Automating it
   means making `tools/` a workspace package — a structural change, and the owner's call.
9. **NEW — two documentation defects in the payline provenance, both found by machine comparison
   against the reference images.** (a) The "lines 14 and 15 duplicated line 5" summary: only 15
   did; 14 held an orphan shape that was promoted into the missing slot 4. (b) "Line 50's final
   reel was unreadable": reels 2–5 all differ between the sheet and the JSON. `ARCHITECTURE.md`
   Appendix A and `ERRATA` §6.1 both carry these; **both are the owner's files.** §7c.
10. **NEW — "twenty of the real paylines jump two rows" is twenty-two**, in `ARCHITECTURE.md`
    §8.4 and `ERRATA` §6.1. The argument is unaffected; the number is wrong. §7d.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm math:validate
```

Expected: `31 rules checked, all pass.` and exit 0. **Nothing needs to be running** — no dev
server, no service. This step added no runtime behaviour; it added data and a command.

### 1 · Plant a wild in strip 1 — the step's headline

Open `games/dragon-run/math/reelStrips.json`. In `base`, the **first** array is reel 1. Change any
entry to `"WILD"`. Then:

```bash
pnpm math:validate
```

It must fail with **R6**, exit 1, and the message must tell you *why* reel 1 may not hold a wild —
one reading per line — not merely that a value was not allowed. **Read the message.** If it ever
stops explaining, the check has lost the thing that made it worth writing.

Put the `"WILD"` back and confirm it returns to 31/31.

### 2 · Break the wild rule from the other three directions

- Give `WILD` a row in `paytable.json`. → **P4.**
- Set `WILD`'s `"pays"` to `true` in `symbols.json`. → **S5 and P3**, two files, one edit.
- Mark a second symbol `"substitutes": true`. → **S4.**

### 3 · Break something across two files

- Put `"SCATTER"` on any strip. → **R4**, naming the ten ids it does know.
- Change `grid.reels` to 4 in `config.json`. → **L2** on every payline (capped at three shown,
  the rest counted) **and R2** on the reelset.
- Change `grid.rows` to 2. → **L3.**

### 4 · Break the money

- Raise the top bet level to `5000000000000`. → **C1**, naming all three files it read and the
  bound §9.3 derives.
- Set `"defaultLevel": 6`. → **B3.**
- Reorder two bet levels. → **B2.**
- Set a paytable value to `0`, or to `2.5`. → **P6.**
- Make `PIC1`'s 4-of-a-kind larger than its 5. → **P7.**

### 5 · Try to make it lie

- Delete `paytable.json` entirely. It must say the file is missing and still check the other
  five — **not** crash, and not stop at the first problem.
- Put a stray comma in `symbols.json`. It must say the file is not valid JSON and name it.
- Break **four** things at once. It must report all four rules, not one.

### 6 · The check that must NOT be there

Line 18 is `[0,0,2,0,0]` — a two-row jump between reels 2 and 3. Twenty-two of the fifty do this.
**If a future version of the validator ever rejects line 18, that version is wrong**, and
`paylines.json`'s `checkThatMustNotBeHere` field says so in the file.

### 7 · MUST STAY WORKING

Nothing under `client/` or `services/` was touched, so steps 01–08 are unaffected. Confirm anyway:

```bash
pnpm -r build && pnpm lint
```

---

## NOT BUILT — deliberately

No `packages/math-engine` implementation. No `window()`, `readLine()` or `evaluateSpin()`. No
wild-substitution logic and **no line evaluation of any kind** — that is step 10, the next step,
and the thing this step was most likely to drift into. The validator reads strips; it never spins
them. No RNG. **No test runner and no unit-test framework** — §0c reports that none exists and
none was added. No `/slot/*` endpoint and no `SlotConfig` assembly (step 11). No `SlotModel`
(step 12). No reel rendering and no symbols on screen (step 13). No RTP, no volatility, no
simulation — phase 2, deliberately. No `games/dragon-run/manifest.json`. No client changes, no
service changes. `ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md` and `CLAUDE.md`
are untouched.
