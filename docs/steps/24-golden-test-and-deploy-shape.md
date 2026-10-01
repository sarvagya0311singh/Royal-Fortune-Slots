# Step 24 — Golden test + deploy shape

**§13 row 24:** *"Seeded 100k-spin hash committed; slot service packaged as a Lambda handler while
still running locally via `pnpm deploy`."* Learning goal: *why a pure function collapses a whole slot
into one hash.* Done-when: ***"Changing reel code moves the hash; changing easing does not."***

**Met, both directions, and made able to fail.**

- Two easing edits left the hash byte-identical, and the client's built bundle was shown to carry each
  edit, so the edit was real.
- A strip edit, a multiplier edit, an RNG change and an engine change each moved it.
- The run's module list is printed and asserted by the test. It contains nothing from `client/` (§4 A).

**THIS IS THE LAST STEP OF PHASE 1 PART 1.** `docs/phase-1-part-1-close.md` is this step's second
deliverable. Part 2 begins only when the owner says so.

**Not built here:**

- Nothing from §14: no WebSocket, `SocketSpinSource`, heartbeat, idle timeout, connection machine,
  reconnect overlay, resume, database, `Repository` implementation, profile, login, persistent
  bankroll, real bet ladder or Docker Compose.
- Nothing from phase 2: no RTP, volatility, simulation, second slot or agent system.
- No AWS: `pnpm deploy` builds and invokes the package locally and uploads nothing.
- No new rows in `transitions.ts`. No `Graphics`.
- No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the asset manifests or the math
  JSON. The math JSON was edited only temporarily for the measurements, and every edit was reverted.

---

## 0 · THE FOUR REPORTS, BEFORE ANY CODE

### (a) What is already Lambda-shaped — **all of the function. Only the adapter was missing.**

`games/dragon-run/service/src/handler.ts` (step 11) exports

```ts
handle({ method, path, body? }) → { status, body }
```

It imports nothing from `node:http`, has two routes (`GET /slot/dragon-run/config`, and
`POST /slot/dragon-run/spin` → `spin.ts`), and says of itself *"THIS IS WHAT SHIPS TO LAMBDA"*.

**Its only caller is `index.ts`.** That file runs `gateOrExit()`, then `await import('./handler.js')`,
then `listen`, so the order is validate, then load the maths, then listen. It maps `IncomingMessage` to
`ServiceRequest`, writes the headers, caps the body at 64 KB, and calls itself *"THE FILE THAT GETS
DELETED FOR LAMBDA"*. Nothing was rebuilt. `handle()` did not change by a line to gain its second
caller.

### (b) Is there a `pnpm deploy`? — **No script. pnpm has a built-in by that name, and a script wins.**

Root scripts before this step: `build`, `lint`, `dev`, `platform`, `slot`, `slot:debug`,
`math:validate`, `test`. pnpm 11.25.0 has a built-in `deploy` command ("Experimental! Deploy a package
from a workspace").

**Measured** in a scratch workspace whose `package.json` had
`"scripts": { "deploy": "echo I-AM-THE-SCRIPT" }`. `pnpm deploy` printed `$ echo I-AM-THE-SCRIPT` /
`I-AM-THE-SCRIPT`, so a root script named `deploy` takes precedence. Row 24's name is usable as
written.

### (c) The seeded RNG — **a fresh `SeededRng` per round, and it reproduces.**

`src/rng.ts` (step 14):

- `interface Rng { nextInt(maxExclusive) }`;
- `newSeed()`: 128 bits from `crypto.randomBytes`, as 32 hex characters;
- `SeededRng`: sfc32, four 32-bit words, the first 12 outputs discarded, and rejection sampling instead
  of `%`.

Production builds `new SeededRng(newSeed())` **per round** (step 14's reading B: every round records
the seed that reproduces it). Here are the first five spins for one seed, in two separate processes:

```
seed 0123456789abcdef0123456789abcdef
run 1 [15,0,26,15,18] [13,0,16,29,26] [15,15,21,23,4] [6,18,12,18,21] [18,12,8,3,19]
run 2 [15,0,26,15,18] [13,0,16,29,26] [15,15,21,23,4] [6,18,12,18,21] [18,12,8,3,19]
```

### (d) Debt 10's exact shape — **what a Lambda loses without `gate.ts`, and what survives**

A Lambda never runs `index.ts`, so it never runs `gate.ts`. **What is lost is the validator's 31
rules.**

**What survives at MODULE LOAD (`math.ts`), and travels inside a package:**

- the six files are readable and parse, and each required field exists;
- exactly one substituting symbol;
- exactly one reelset;
- **§9.3's ceiling**, which step 22 built at module load for precisely this ("a Lambda's equivalent of
  startup IS module load").

**What survives PER SPIN (`@rfs/math-engine`):**

- every stop is checked against its own strip;
- a missing paytable row or count throws;
- **a WILD on reel 1 throws, but only on a spin whose visible window contains it.**

So a WILD planted in strip 1 would load in a Lambda, serve ordinary-looking spins, and fail only the
spins that happened to show it. A duplicate payline, a wrong strip length, an adjacent repeat or a
paying wild would be served silently. That gap is what the build-time gate closes (ruling 3).

---

## 1 · THE OWNER'S FOUR RULINGS, TAKEN BEFORE ANY CODE

| question | ruled |
|---|---|
| Which event does the Lambda handler take? | **Function URL / HTTP API payload 2.0.** The platform's existing proxy works against it by changing `SLOT_SERVICES` alone. |
| How does the golden reach the maths? | **Through the production `spin()`, with the seed source injected**: one new defaulted parameter. |
| Which bet levels? | **All six, cycling** (`i mod 6`), so `betLevels.json` is pinned too. |
| What is the artefact? | **A folder, gitignored, no zip**: `.lambda/dragon-run/`. |

---

## 2 · THE THREE RULINGS OF THE BRIEF

### Ruling 1 · The hash covers the maths and nothing else, and the record pins the maths

`games/dragon-run/service/test/golden.json` commits **three facts**:

```
seed       6895ac644a13c4652354e1242d92b521        (crypto.randomBytes(16), drawn once)
spinHash   1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984
mathsHash  55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6
```

**THE SPIN HASH** is sha256 over one line per spin, 100,000 spins, each one a call to the production
`spin()`:

```
i | betLevel | totalBet | seed | s0,s1,s2,s3,s4 | totalWin | type:line:symbol:count:mult:r.c;r.c;r.c:win | …
```

| field | why it is in |
|---|---|
| `i` | Without it, two spins trading places would hash the same set in a different order, and the order IS the roll. |
| `betLevel` | The input (`i mod 6`), so a line can be read on its own. |
| `totalBet` | What `betLevels.json` resolved the level to. It pins the ladder: an edited level moves this field even on a losing spin. |
| `seed` | The round's seed, derived from the golden seed. It pins the derivation as well as the roll. |
| `reelStops` | §8.2: *"this array is the entire spin"*. It pins the RNG, the rejection sampling, and each reel's own `n`. |
| `totalWin` | §9.2's sum: what the wallet will credit. |
| every `lineWin` field | `line`, `symbol`, `count`, `mult`, `cells`, `win`, plus `type`. The client renders every one, so a change to any is a change the player can see. |

**Not in:**

- `schemaVersion` and `gameId`: constant for the run, and they cannot move without the contract moving;
- `forced`: always false here;
- **anything from `client/`**, shown in §4 A rather than asserted.

It is built **by hand, not with `JSON.stringify`**. Key order is a property of whoever built the
object, and a refactor that reordered fields would move the hash while changing nothing a player sees.
Every number passes through `int()`, which **throws** on anything that is not a safe integer.

**THE MATHS HASH** is sha256 over every `.json` in the math folder, sorted by name. Each file is
**parsed and re-serialised with its keys sorted**, and prefixed with its name.

- **Parsed, not raw bytes:** git's `core.autocrlf` on Windows rewrites `\n` to `\r\n`, and a byte hash
  would then report changed maths on a machine where nothing changed.
- **`note` strings are included.** They are data in the folder. A note-only edit moves the maths hash
  and not the spin hash, and the test's message then says *"the edit changed no outcome"* (case 7).

**Debt 13, closed for the golden record.** The test checks the maths hash FIRST:

- If **the data** changed: *"THE MATHS CHANGED … a NEW MACHINE, not a defect … paste BOTH new hashes
  by hand"*.
- If the data matches and the spins differ: *"THE CODE CHANGED — same seed, same maths, different
  spins … Even a 'harmless' RNG refactor lands here, correctly"*.

Those are the two responses debt 13 said a bare seed could not tell apart (§4 B shows both firing).
**What it does not close** is the ROUND record. The platform's ledger stores a seed and no maths
identity, so a disputed round still needs someone to know which files were live. That is a contract
change, recorded as **debt 57**.

### Ruling 2 · "Changing easing does not move the hash" must be able to fail

The slot service never imported the client, so the clause is true by construction. Three things make
the test of it measure something:

1. **The easing edits were shown to be real.** After each edit the client was rebuilt and its built
   bundle grepped. The new value was there (`speed:27`, `stopEase:900`), so the edit reached its own
   consumer, and the golden still did not move.
2. **The same harness moves for maths and code.** Five cases moved it, so "it did not move" is not
   "it never moves" (§4 A).
3. **The module list is a test assertion.** `golden.test.ts` installs a resolve hook before importing
   anything and records every module the golden loads. It fails if any file is outside the slot
   service's `dist/`, its `test/`, and its two workspace packages. A `client/` import would fail it,
   and with it the clause.

**The RNG case is correct, and named:** the golden pins the **roll** as well as the evaluation. A
"harmless" RNG refactor would replay every recorded round to a different screen, so it is a breaking
change, and the hash is what says so.

**And its limit, also named.** Replacing rejection sampling with a plain `%` left the hash
**byte-identical** (case 6). For a 30-symbol strip a draw is rejected about once in 268 million, and
the run makes about 500,000 bounded draws, so the biased path is almost never taken. **The golden is a
sample of behaviour, not a proof of equivalence:** a change confined to a rare path can pass it while
changing the machine.

### Ruling 3 · The deploy-time gate replaces the startup gate (debt 10)

**BUILD TIME — `pnpm deploy`** (`tools/slot-deploy`), in order:

1. Delete the old package, so a refusal leaves nothing behind.
2. Run the validator on `games/dragon-run/math`. On failure, print its report verbatim, write
   `NOTHING WAS PACKAGED`, and exit 1.
3. Build the service and its workspace dependencies.
4. Copy what `dist/lambda.js` can **reach**: TypeScript's own `preProcessFile` walks each module's
   imports. Then copy the two `@rfs/*` packages and the math folder.
5. **Run the validator again on the COPY**, so the thing that ships is the thing that was checked.
6. **Invoke the package** from a temp copy outside the repository, with a clean environment (`PATH`
   only). The invocation must give config 200, spin 200, and **forcedOffsets 400**. The last one proves
   §8.7's gate is shut in the artefact as built: debt 10's "also true of §8.7's gate".

**MODULE LOAD:** `lambda.ts` imports `handler.js` statically, so `math.ts`, and with it §9.3, runs at
Lambda init. A ceiling breach fails the init, and the function refuses every invocation (§4 E: fired
from the artefact, outside the repo).

**Which path uses which:**

| how it runs | gate | then |
|---|---|---|
| `pnpm slot` / `pnpm slot:debug` | `gate.ts`: the validator, at process start | module load (§9.3) |
| `pnpm deploy` | the deploy gate: the validator on the repo, then on the copy | module load, in the smoke invocation |
| a Lambda, or `pnpm slot:lambda` | none (a Lambda has no start) | module load only |

**Why `gate.ts` and the deploy gate cannot disagree.** Both spawn the same program
(`tools/math-validate/index.ts`) with the same flags on a math folder, and the validator reads nothing
else. Same program, same files, same verdict; they differ only in when they run. The platform's crash
flag (the rest of debt 10's text) does not apply here: the platform is never a Lambda (§5.1).

---

## 3 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `games/dragon-run/service/src/lambda.ts` | **The Lambda adapter.** *Today:* a Function URL event (payload 2.0) → `handle()` → `{statusCode, headers, body}`. It has `index.ts`'s body rules (GET has no body, empty → `undefined`, bad JSON → 400) and its two headers. *Later:* the file AWS runs per game (§5.3), unchanged. *Why its own file:* it is a second wrapper around the same `handle()`, "how a request travels when this is a function", beside `index.ts`'s "when this is a process". |
| `games/dragon-run/service/test/golden.ts` | **The hash, computed.** The serialiser, the per-round seed derivation, `spinHash`, `mathsHash`, and the record reader. *Later:* the same; phase 2's rebuilt slots are checked against their own copy. *Why its own file:* the test and the printer must hash identically, and a second serialiser is a second thing to disagree. |
| `games/dragon-run/service/test/golden.test.ts` | **The done-when as a test.** (1) The module list, asserted. (2) Recorded seed → recorded hashes, maths checked first, two messages. (3) A second in-process run agrees. |
| `games/dragon-run/service/test/golden.json` | **The record:** seed, spin count, spin hash, maths hash, with comments. *Changed by hand only.* |
| `games/dragon-run/service/test/print-golden.ts` | **`pnpm golden`.** Prints the hashes now beside the recorded ones, with the runtime. **Never writes** `golden.json`: a command that can rewrite the record is a record that gets rewritten when it is inconvenient. |
| `games/dragon-run/service/tsconfig.test.json` | The tests typechecked, never emitted. The same shape and reasons as `packages/math-engine`'s, because strip-types erases types without checking them. |
| `tools/slot-deploy/index.ts` | **`pnpm deploy`.** Ruling 3's six steps, plus the listing and `LAMBDA.json` (handler, runtime, event shape, commit, builtins, packages, left-behind, every file's bytes and sha256). *Later:* phase 2 zips and uploads this tree; nothing here names a game. *Why `tools/`:* it reads a game by path and never imports one (the tier rule), like `math-validate`. |
| `tools/lambda-local/index.ts` | **`pnpm slot:lambda`.** It imports the handler named in `LAMBDA.json` **from the package** and serves it on :4100, mapping HTTP to Function URL events. A failed init is logged once and every request answered 502, as a Function URL does. *Why not in the package:* it stands in for AWS's runtime, which is not part of the function. |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `games/dragon-run/service/src/spin.ts` | `spin(body, drawSeed = newSeed)`: one defaulted parameter, and `seed = drawSeed()`. Doc comment and header say why. | The golden could only re-compose the roll and the score itself. `spin()` wiring them wrongly would then not move the hash, which makes "changing reel code" half-true. |
| `games/dragon-run/service/src/handler.ts` | Comment only: `lambda.ts` added to the seam block, with what the package reaches. | — |
| `games/dragon-run/service/src/gate.ts` | Comment only: the "belongs to step 24" paragraph now says where the deploy gate is, why the two cannot disagree, and which path uses which. | It would have kept promising a gate that now exists. |
| `games/dragon-run/service/src/index.ts` | Comment only: "deleted for Lambda" is now literal ("left behind" by `pnpm deploy`). | — |
| `games/dragon-run/service/package.json` | `typecheck`; **`test`**, which builds the service and its dependencies (`--filter …...`) before typechecking and running; `golden`; description. | Without the dependency build, editing the engine's `src/` and running `pnpm test` hashes the OLD engine `dist/` and reports "unchanged". That is the one way "changing reel code moves the hash" could be silently false. §4 A's engine case relies on this build. |
| `package.json` (root) | `deploy`, `slot:lambda`, `golden`, each with a `//` note. | No way to package; no way to run the package; the golden only from inside the service folder. |
| `.gitignore` | `.lambda/`. | The package, a build product rebuilt on every deploy, would show in `git status`. |

---

## 4 · ACCEPTANCE — raw output

### A · The done-when, both directions — five cases, and two that show the limits

Each case edits, runs `pnpm golden` (which rebuilds the service and its dependencies), prints, then
`git checkout`s the file. The easing cases also rebuild the client and grep its bundle.

```
=== 0 · BASELINE (nothing edited)
spin   1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984   same
maths  55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6   same

=== 1 · EASING: timing.reel.speed 20 → 27          client/src/core/timing.ts | 2 +-
client rebuilt; built bundle now holds: counter-5phehql-.js:speed:27
spin   1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984   same   ← BYTE-IDENTICAL
maths  55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6   same

=== 2 · EASING: timing.stopEase 350 → 900           client/src/core/timing.ts | 2 +-
client rebuilt; built bundle now holds: counter-n3uAsH_b.js:stopEase:900
spin   1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984   same   ← BYTE-IDENTICAL
maths  55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6   same

=== 3 · A REEL STRIP: reelStrips.json, base reel 3 position 0, A → K
spin   21f474d96a8ab92ca54469ff11d9dcf0fcdfcfe208068d67c4e5586f9f7d0e01   MOVED
maths  5fde142a77856690d2c9e2a07a848893a78a47b098edf045753386ff0ad05234   MOVED  ← moved with it

=== 4 · A PAYTABLE MULTIPLIER: "9" three of a kind 2 → 3
spin   0a65160d17c3e299f108a51d1bd3dccba71b3a77ac10b403dfff4bd8a9bfc67f   MOVED
maths  60afe33189033146d4580f519ad2f8be983c9d8c37f525bd17bf090d757ef278   MOVED

=== 5 · THE RNG'S IMPLEMENTATION: sfc32's warm-up discard 12 → 13
spin   2768deff6fdce007f77b82fc60b69efa3a851d0e45cfa2c746792b7adfe18475   MOVED  ← correct: the golden pins the roll
maths  55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6   same

=== 6 · (THE LIMIT) RNG: rejection sampling → plain modulo
spin   1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984   same   ← a real change the sample did not hit
maths  55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6   same

=== 7 · (THE SPLIT) a "note" string only: "has one reelset" → "has exactly one reelset"
spin   1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984   same
maths  5ade1a1f7b7ef32a2c4f523526c36771d3bf649a0e7ece26c7456b95a2b9b61a   MOVED  ← the data changed, the machine did not

=== REVERTED. rebuilt, then:
spin   1f1cf5f8…b3b984   same · maths 55084ce5…5d54c6   same
git status --short: only this step's own files (§3). timing.ts, the math JSON and rng.ts: no diff.
```

(The script's label for case 3 said "PIC1 → K"; its own output said `reel 3, position 0 was A · now K`.
The output is the record.)

**The module list — what the golden can reach** (the test's own output, asserted against the
allow-list):

```
modules the golden loaded (7 files):
  games/dragon-run/service/dist/config.js
  games/dragon-run/service/dist/math.js
  games/dragon-run/service/dist/rng.js
  games/dragon-run/service/dist/spin.js
  games/dragon-run/service/test/golden.ts
  packages/contracts/dist/index.js
  packages/math-engine/dist/index.js
node builtins: node:crypto node:fs node:path node:url
```

**An engine change, through `pnpm test`, without rebuilding the engine by hand.**
`packages/math-engine/src/index.ts`, `count < 3` → `count < 4`, so a run must be four long to pay:

```
not ok 2 - the recorded seed reproduces the recorded hash against the recorded maths
    THE CODE CHANGED — same seed, same maths, different spins.
      spin hash   recorded 1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984
                  now      a8b29e1e6b4dea64e2d7d47c64b5efa5d663a0858ee42ab93655d2ecc2c287e7
      maths hash  55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6 (unchanged)
      Something between the seed and the payout behaves differently: the RNG, the roll,
      spin(), or @rfs/math-engine. Even a "harmless" RNG refactor lands here, correctly: …
```

**The data message** (case 3's strip edit, through `pnpm test`):

```
    THE MATHS CHANGED — …/games/dragon-run/service/test/golden.json was rolled against different data.
      maths hash  recorded 55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6
                  now      5fde142a77856690d2c9e2a07a848893a78a47b098edf045753386ff0ad05234
      spin hash   recorded 1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984
                  now      21f474d96a8ab92ca54469ff11d9dcf0fcdfcfe208068d67c4e5586f9f7d0e01  (moved, as new data would)
      A changed strip, multiplier or bet level is a NEW MACHINE, not a defect. If the edit was
      meant, paste BOTH new hashes into golden.json by hand (`pnpm golden` prints them) and say …
```

### B · The golden is committed and the test reads it — made to fail against a corrupted record

`golden.json`'s `spinHash` last digit, `…b3b984` → `…b3b985`:

```
not ok 2 - the recorded seed reproduces the recorded hash against the recorded maths
    THE CODE CHANGED — same seed, same maths, different spins.
      spin hash   recorded 1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b985
                  now      1f1cf5f8e38fd4e11b47d74fef836c46953ad4b12a94433bf3ec77df96b3b984
      maths hash  55084ce5ba350cc0afc1d1d5d3d6e759227fc48e9da5854782d3cee0ea5d54c6 (unchanged)
      …
      AND IF NOTHING CHANGED: the record itself may have — this message cannot tell a moved
      hash from an edited golden.json. `git diff games/dragon-run/service/test/golden.json` first.
exit with corrupted golden: 1
restored → # tests 3 # pass 3 # fail 0
```

**What this run found.** Its first version said only "THE CODE CHANGED". That was the wrong cause: the
code was fine and the record was wrong. A test can only compare two numbers and cannot know which one
moved. Both messages now say to `git diff` the record when nothing else changed. (Once `golden.json`
is committed, that diff is how a corrupted record shows itself.)

### C · Determinism — the argument, then the check

**Every operation on the path, and why none differs across machines or Node versions:**

| operation | could it differ? | why it does not here |
|---|---|---|
| **floating point** | yes, in general | There is none on the path. sfc32 is int32 arithmetic (`\|0`, `>>>0`, `^`, shifts). `0x1_0000_0000 % n` is an exact double below 2⁵³. `mult × totalBet` is an integer below 2⁵³ by §9.3's ceiling. **`int()` throws** if a non-integer reaches the hash. The only division in `math.ts` (`largestSafeBet`) feeds a log line, never the hash. |
| **number → text** | in principle | `String(n)` for a safe integer is spec-defined (Number::toString) with no exponent below 10²¹. No `toFixed`, `toPrecision` or `parseFloat` on the path. |
| **object key order** | yes | The spin line is hand-built and names its fields; no object is serialised. The maths hash sorts keys with the default `sort()`, which compares UTF-16 code units and ignores locale. (Integer-like keys such as `"3"`, `"4"`, `"5"` would be reordered by `Object.keys` anyway; the sort makes that moot.) |
| **array order** | no | Strips, paylines and events are arrays: index order, preserved by `JSON.parse`. |
| **directory order** | **yes**: APFS and ext4 list files differently | `readdirSync` is sorted before hashing. `math.ts` reads six files by name. |
| **locale** | yes | No `toLocaleString`, `localeCompare` or `Intl` on the path; the banner's `toLocaleString('en-US')` calls never reach the hash. `SeededRng`'s `toLowerCase()` is locale-INDEPENDENT; only `toLocaleLowerCase` is not. Measured under the Turkish dotless-i locale below. |
| **time / timezone** | yes | No `Date` on the path. |
| **text encoding** | in principle | Every hashed byte is ASCII; `hash.update(…, 'utf8')` is explicit. |
| **line endings** | yes, on Windows checkouts | The spin hash is built from values. The maths hash is from parsed JSON. |
| **sha256** | no | A standard; OpenSSL's output is fixed by definition. |
| **V8's compiler tiers** | should not | Measured: `--max-opt=0` (interpreter only, 6× slower) gives the same hash. |

**The check:**

```
two runs, one process (golden.test.ts, test 3)              ok 3 - a second run in the same process agrees
the committed record (recorded in an earlier process)       ok 2 - …   spin 1f1cf5f8…b3b984 · maths 55084ce5…5d54c6
fresh process, default environment                          1f1cf5f8…b3b984 same · 55084ce5…5d54c6 same   428 ms
fresh process, LC_ALL=tr_TR.UTF-8  TZ=Pacific/Kiritimati    1f1cf5f8…b3b984 same · 55084ce5…5d54c6 same
fresh process, LC_ALL=ar_SA.UTF-8  TZ=America/St_Johns      1f1cf5f8…b3b984 same · 55084ce5…5d54c6 same
fresh process, --max-opt=0 (V8 interpreter only)            1f1cf5f8…b3b984 same · 55084ce5…5d54c6 same   2,481 ms
```

(`--jitless` was tried first and could not run: Node's strip-types uses WebAssembly, which
`--jitless` disables.)

**What was NOT measured, said plainly:** another operating system or another Node major. This
machine has one Node (v22.17.1, darwin-arm64), no Docker and no second runtime, and fetching one was
not asked for. Step 03's `.fnt` `xadvance` of 43 vs 44 came from a native font rasteriser computing
in floating point. Nothing on this path is native except sha256 and file reads. **The owner can close
the gap** with `pnpm golden` on any Linux machine: "same, same" is the whole result.

**Runtime.** 100,000 spins through the real `spin()`: **~430 ms**. The golden test file, which runs it
three times: **~1.3 s**. The whole `pnpm test`, including the builds it now does first: **4.7 s**. That
is fast enough to stay in `pnpm test`, so no separate script.

### D · `pnpm deploy` packages, refuses bad maths, and the package answers a real `/spin`

**The package:**

```
[deploy] validated games/dragon-run/math — 31 rules, all pass
[deploy] built @game/dragon-run-service and its workspace dependencies
[deploy] validated the PACKAGED copy .lambda/dragon-run/dragon-run/math — 31 rules, all pass
[deploy] invoked the package from a copy outside the repo: config 200 (dragon-run) · spin 200 [21,24,21,1,1] win 200,000 · forcedOffsets 400 (debug gate shut)
[deploy] PACKAGED .lambda/dragon-run/ — 17 files, 82,519 bytes
     1854  dragon-run/math/betLevels.json
     1927  dragon-run/math/config.json
     2409  dragon-run/math/paylines.json
     3201  dragon-run/math/paytable.json
     3936  dragon-run/math/reelStrips.json
     1775  dragon-run/math/symbols.json
     6410  dragon-run/service/dist/config.js
     5435  dragon-run/service/dist/handler.js
     4215  dragon-run/service/dist/lambda.js
    13962  dragon-run/service/dist/math.js
     8738  dragon-run/service/dist/rng.js
    12008  dragon-run/service/dist/spin.js
     1829  dragon-run/service/node_modules/@rfs/contracts/dist/index.js
      119  dragon-run/service/node_modules/@rfs/contracts/package.json
    14478  dragon-run/service/node_modules/@rfs/math-engine/dist/index.js
      121  dragon-run/service/node_modules/@rfs/math-engine/package.json
      102  dragon-run/service/package.json
[deploy] handler          dragon-run/service/dist/lambda.handler
[deploy] node builtins    node:crypto node:fs node:path node:url
[deploy] left behind      gate.js index.js  (not reachable from lambda.js)
```

(After the comment edits in §3, later runs list 82,912 bytes: `handler.js` grew by its comment.)

**The refusal.** WILD planted at reel 1 position 0 (was `PIC3`):

```
[deploy] removed the previous package at .lambda/dragon-run

[deploy] REFUSED — the maths in games/dragon-run/math is INVALID. A Lambda has no start, so this is the last point at which invalid maths can be stopped before it serves a player.
math-validate · games/dragon-run/math

  FAIL  R6 · WILD NEVER APPEARS IN REEL 1's STRIP
        in reelStrips.json · base · reel 1
        `WILD` appears in reel 1 of "base" at position 0.

        THIS IS THE RULE THE WHOLE EVALUATOR RESTS ON, so here is why, not just what.
        …
  1 failure across 1 rule. The math folder is NOT valid and the slot service must not serve it.

[deploy] NOTHING WAS PACKAGED. .lambda/dragon-run does not exist.
[ELIFECYCLE] Command failed with exit code 1.
--- after:   ls: .lambda/dragon-run: No such file or directory
--- reverted; pnpm deploy again → validated · validated the PACKAGED copy · invoked · PACKAGED
```

C1 refuses the same way for a ceiling-breaking bet level and multiplier (§4 G).

**The package, running locally, answering a real `/spin`.** `pnpm platform` and
`SLOT_DEBUG=1 pnpm slot:lambda`, with no `pnpm slot` running:

```
[lambda-local:dragon-run] serving the PACKAGE .lambda/dragon-run/dragon-run/service/dist/lambda.js → handler, on http://localhost:4100
[lambda-local:dragon-run] a stand-in for AWS's runtime (HTTP → Function URL event); not part of the package
[lambda-local:dragon-run] init ok — the module loaded, so §9.3's ceiling and the maths projection passed
[lambda-local:dragon-run] debug gate OPEN (SLOT_DEBUG=1 on this "function")

curl → platform → packaged handler:
reelStops [7, 5, 8, 20, 27] totalWin 100000 balanceAfterBet 49980000 balance 50080000 events 1
forced [25,23,26,19,18] → totalWin 940000 balance 51000000      (step 14's nine lines, line for line:)
  line  1 10   x3 mult  2 [[0,1],[1,1],[2,1]] 40,000
  line  2 K    x5 mult 15 [[0,0],[1,0],[2,0],[3,0],[4,0]] 300,000
  line  8 K    x3 mult  2 …  line 12 K x3 · line 13 PIC3 x3 100,000 · line 14 K x3 · line 34 K x3 · line 38 K x3
  line 49 K    x5 mult 15 [[0,0],[1,0],[2,1],[3,0],[4,0]] 300,000
curl :4100 directly → HTTP/1.1 200 OK · Content-Type: application/json; charset=utf-8 · Cache-Control: no-store
[platform] round … SETTLED · dragon-run · bet 20000 · win 100000 · stops [7,5,8,20,27] · seed 0c103f210569d5501e58aa72810bcbc2
the seed, replayed from the PACKAGE's own rng.js → [7,5,8,20,27]   (the round reproduces from its record)

in the browser, through the packaged handler:
  forced win  [25,23,26,19,18] → PRESENTING · row 0 K K K K K · 940,000 · balance 50,920,000 = shown
  forced loss [5,4,7,6,2]      → IDLE       · 0               · balance 50,900,000 = shown
  rolled      [17,1,26,25,19]  → PRESENTING · 300,000         · balance 51,180,000 = shown
  platform log: three SETTLED lines, the last with its seed 860bcaa28a1163b246ca4913c6d11a74
```

### E · The ceiling fires FROM THE PACKAGE

The **packaged** `betLevels.json` was edited, not the repo's (`git status games/dragon-run/math`:
empty): `[…, 2000000, 3602879701897]`. This simulates a package altered after its build, or any rule
the validator lacks. The package was copied to `/tmp/lambda-E-1f6t` (outside the repo) and
`lambda.handler` imported with `env -i PATH=…`:

```
INIT FAILED — module load threw, so Lambda would refuse every invocation:
slot-service: §9.3's CEILING ASSERTION FAILED — this maths can pay a win JavaScript cannot count.
  maxBet             3,602,879,701,897   ← the largest value in betLevels.json
  lines              50   ← paylines.json's length
  maxMultiplier      50   ← the largest value in paytable.json (PIC1 × 5)
  maxBet × lines × maxMultiplier = 9,007,199,254,742,500
  which is not below Number.MAX_SAFE_INTEGER = 9,007,199,254,740,991.
  …
  With this paytable the largest bet that passes is 3,602,879,701,896. …
```

The same package under `pnpm slot:lambda`, then asked through the platform:

```
[lambda-local:dragon-run] INIT FAILED — every invocation will be answered 502, as a Function URL would:
Error: slot-service: §9.3's CEILING ASSERTION FAILED — … (as above)
    at file:///…/.lambda/dragon-run/dragon-run/service/dist/math.js:176:15
curl :4100/…/config          → HTTP/1.1 502 Bad Gateway · {"Message":"Internal Server Error"}
POST platform /slot/…/spin   → HTTP 502 · "answered HTTP 502 … The round was released; nothing was debited."
GET /round?clientRoundId=E-1 → {"state":"UNKNOWN","clientRoundId":"E-1","balance":50000000}
pnpm deploy → removed the previous package · … · PACKAGED   (betLevels back to six levels)
```

**This is debt 10's difference, on screen.** `pnpm slot` with the same maths refuses to start. The
Lambda has no start, so it refuses every invocation, and the platform's existing failure path
(release, then UNKNOWN) carries the player's money through untouched.

### F · The service still works the old way

```
pnpm slot   [slot:gate] math validated — 31 rules, all pass (60 ms) · listening on :4100 · debug gate SHUT
            curl spin via the platform → [0,21,27,6,18] win 100000 balance 50080000
            forcedOffsets → refused: "forcedOffsets was sent but this service's debug gate is shut"
pnpm slot:debug (the browser runs below)
  a win   [25,23,26,19,18] → PRESENTING · box "940,000" · balance 50,920,000 = shown
  a loss  [5,4,7,6,2]      → IDLE · box "GOOD LUCK" · balance 50,900,000 = shown
  autoplay  hold → face "auto", IDLE → SPINNING · ran 12 spins · tap → autoplay off
  ledger    14 SETTLED · 50,000,000 − 280,000 + 2,860,000 = 52,580,000
            = GET /balance 52,580,000 = shown 52,580,000
```

**G is in §4 G below.**

---

## 4 G · STILL TRUE — the whole of phase 1 part 1, once, in one session

**The harness.**

- `pnpm platform`, `pnpm slot:debug` (forced offsets), and the client via `pnpm dev`, in the Browser
  pane.
- The pane was hidden, so the reel clock was driven with `motion.manual(true)` plus `motion.step(16)`
  ticks. The watchdog and recovery run on the browser's own timers, unaffected.
- **Step 23's stand-in proxy was replaced by an in-page `fetch` wrapper.** `core/http.ts:105` looks
  `fetch` up at call time. The wrapper can forward a spin and withhold its reply after the platform has
  settled it (`holdReply`), or never send it (`swallow`); either way it honours the abort signal.
- What only the old proxy could show, and this run therefore did not re-show: Chromium's silent
  re-send (debt 46) and the HTTP-cache lock (step 23 E). The fence was proven at step 23 and is
  unchanged; no file under `services/` was touched.

```
pnpm -r build                 exit 0
pnpm lint                     exit 0
pnpm test                     # tests 58 # pass 58 # fail 0   (math-engine)
                              # tests 3  # pass 3  # fail 0   (the golden)          4.7 s wall, builds included
pnpm math:validate            31 rules checked, all pass.
verify.py                     PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/             only this step's service files (§3). games/dragon-run/math/ and assets/: no change.

100 autospins (step 22 A)     posts 100 · settled 100 (platform log) · 46 winning rounds
                              start 51,500,000 − Σ bets 2,000,000 + Σ wins 13,200,000 = 62,700,000
                              GET /balance 62,700,000 · client 62,700,000 · difference 0
                              at EVALUATING: model = balanceAfterBet 100/100, prediction null 100/100 · round queries +0
the ceiling, both ways        bet level 3,602,879,701,897 → pnpm slot FAIL C1 · module: §9.3 ASSERTION FAILED · pnpm deploy REFUSED C1, NOTHING WAS PACKAGED
(step 22 B)                   "9" × 5 = 90,071,993       → pnpm slot FAIL C1 · module: §9.3 ASSERTION FAILED (9 × 5) · pnpm deploy REFUSED C1
                              reverted: 0 math files changed · pnpm deploy → PACKAGED
step 23 A1 · settled late     holdReply, forced win:
                                   0 ms IDLE --SPIN_PRESSED--> SPINNING
                                8005 ms SPINNING --REQUEST_FAILED--> ERROR
                                8005 ms ERROR --RECOVER--> RECOVERING
                                8014 ms RECOVERING --RESULT_FOUND--> STOPPING
                                … STOPPING --REELS_LANDED--> EVALUATING --WINS_FOUND--> PRESENTING
                              POST spin "holdReply platform answered 200 ABORTED" · recovery #1 at 0 ms → SETTLED
                              landed [25,23,26,19,18] = payload · shown 50,920,000 = server 50,920,000
step 23 A2 · unknown round    swallow, forced loss:
                                   0 ms PRESENTING --SPIN_PRESSED--> SPINNING
                                8002 ms SPINNING --REQUEST_FAILED--> ERROR
                                8003 ms ERROR --RECOVER--> RECOVERING
                                8011 ms RECOVERING --NO_ROUND--> IDLE
                              failure {timeout, afterMs 8002} · recovery #1 → UNKNOWN · grid unchanged (snapped back)
                              box "YOUR BET WAS NOT TAKEN" · before 50,920,000 · shown 50,920,000 = server 50,920,000
step 23 B · 8 s in turbo      timeScale 1.00 → failure {timeout, afterMs 8006}
                              timeScale 0.71 → failure {timeout, afterMs 8005}      (a scaled watchdog would give 5,680)
step 23 F · ERROR not terminal  after A1, A2, B×2: forced [5,4,7,6,2] →
                              IDLE --SPIN_PRESSED--> SPINNING --READY_TO_STOP--> STOPPING --REELS_LANDED--> EVALUATING --NO_WINS--> IDLE
                              shown 51,500,000 = server
the 7 × 11 matrix             77 attempts · 13 accepted · 64 ignored · 0 other · transitionCount 13
                              routesReachTheirStates true · acceptedMatchesTable true
                              (rows include STOPPING --STOP_PRESSED--> STOPPING, the stop-reachability amendment)
assertIsRow                   0 fires, across every scenario in this section (window error, unhandledrejection and
                              console.error all watched for "a listener was about to be told")
step 19 A                     box "777,777" (not "3,000") · Stage B, line 1 (phase cycling, line 0, lit 3)
                              frames (222,235) (590,607) (958,421) 178×180 s1   — cells [0,0] [2,2] [4,1]
step 20 C                     model 12,345,678 immediately · pill "10,000,000" → "12,345,678" · box "777,777"
step 21 A                     100,000,000,000,000 → 15.17 px, width 169.951, spans 216.02–385.97 · the other bar elements unmoved
step 21 B                     99,999,999,999 → 20 px (164.688) · 100,000,000,000 → 19.08 px (169.931)
step 21 E                       0 ms 50,000,000 → 60,000,000 credit 0/500 tint ffffff
                              150 ms 56,570,000 → 60,000,000 credit 150/500 tint ffdb6d
                              200 ms 60,000,000 → 70,000,000 credit 0/500 (jumped, flash restarted)
                              450 ms 68,750,000 credit 250/500 · 650 ms 69,990,000 credit 450/500
                              700 ms 70,000,000 none tint ffffff
STOP · slam case 1            STOP_PRESSED in STOPPING at 1,000 → landsAt [1200,1200,1200,1200,1200] · grid == payload
slam case 2                   STOP_PRESSED in SPINNING (same turn as the press) → landsAt all 675, spread 0 · grid == payload
slam case 3                   "ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep, so it would
                              land still showing symbols chosen before the server answered…"   (step 23 saw 3 rows: it depends on t)
hold boundaries               released at 591.2 ms → a tap, autoplay false, 1 post
                              hold seen at 608.9 ms, posts at hold 1, after release 1: the release adds no post
turbo from one source         normal: timeScale 1    · Stage A 900 ms · credit glow 500 ms · tickers 4
                              turbo:  timeScale 0.71 · Stage A 640    · glow 356            · tickers 4
                              timeScale(0.5) set directly, turbo OFF: Stage A 450 · glow 250 · tickers 4
the chunk split               entry index-Cg6EZWfK.js 43,908 bytes · 25 chunks   (step 23: 43,908; the client was not touched)
                              entry: "pixi" "holdFill" "rfs-debug-fsm" "evaluateSpin" "winOverlay.frame" "TOTAL BET" all false
regions                       lobby 7 ("all 7 regions agree with their art") · game 21 ("all 21 regions agree with their art")
                              sessionOpens() 1
ten laps                      every lap: ticker 4 · shared 7/7 · fsmL 2 · ptr 4
                              after exit: game/fsm/controls/spin/motion/reels/win/bet/slot all null · canvases 0
                              round queries +0 · live 0 · model = platform (52,700,000 → 52,520,000, one forced loss a lap)
console                       no TypeError, nothing mentioning "destroyed", no assertIsRow fire
```

**Two things this run found in the record, not the code.**

1. **Step 19 A's frames.** With step 19's own verbatim payload (`cells [[0,0],[2,2],[4,1]]`), the
   frames are (222,235) (590,607) (958,421), exactly as steps 19 and 20 recorded. Steps 22 and 23
   recorded (222,235) (406,607) (590,235), which are cells [0,0] [1,2] [2,0]. That payload is written
   nowhere, so those two re-runs must have used a different fabricated payload without saying so. The
   behaviour is unchanged; the later records are the ones that drifted.
2. **Debt 58**, the `lsof` command (§5): it killed the platform during this section, and the platform
   was restarted. Every row above ran after the restart.

---

## 5 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **10** | The startup gate does not survive deployment. Also true of §8.7's gate and the crash flag. | The deploy gate (refusals measured for R6 and C1, nothing left behind); §9.3 at module load, fired from the artefact outside the repo; §8.7's gate shut in the artefact, which the smoke test requires. The crash flag is the platform's, and the platform is never a Lambda. |
| **13** | A recorded seed does not pin the maths it was rolled against. | **For the golden record:** seed + spin hash + maths hash, and the test tells "code changed" from "data changed" (§4 A, B). The round-record half is debt 57. |

**Added by this step:**

| # | item |
|---|---|
| **57** | **A ROUND RECORD STILL DOES NOT PIN THE MATHS.** The platform's ledger stores a seed and no maths identity. Fixing it is a contract change: the slot service would compute the maths hash at load and return it on every outcome. The natural home is step 28, when a round record first becomes durable. |
| **58** | **`lsof -ti:4100 \| xargs kill` KILLS THE PLATFORM TOO.** Steps 22 and 23 give it to "stop the slot service". After any spin, the platform holds a keep-alive client connection to :4100, so the unfiltered `lsof` lists both. Measured here: it took the platform down mid-acceptance. `lsof -ti tcp:4100 -sTCP:LISTEN` is the safe form. The old step docs are records and were not rewritten; the phase-close document uses the safe form throughout. |

**Not touched, as the brief required:** 1–9, 12, 14–19, 21, 24, 25, 28–31, 33–36, 39–42, 45, 47 and
50–56. Every open item, with its owner, is in `docs/phase-1-part-1-close.md` §3.

**Two limits named, not added as debt:**

- the golden is a sample, not a proof (case 6);
- cross-OS determinism was argued, not measured (§4 C).

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

```bash
pnpm test
```
```bash
pnpm golden
```
```bash
pnpm deploy
```

Then, to play through the package instead of the process (stop `pnpm slot` first; both want :4100):

```bash
pnpm -r build && pnpm platform
```
```bash
SLOT_DEBUG=1 pnpm slot:lambda
```
```bash
pnpm dev
```

Stop everything by LISTEN socket only (debt 58):

```bash
lsof -ti tcp:4000,4100,5173 -sTCP:LISTEN | xargs kill
```

| try this | what should happen |
|---|---|
| Change `timing.reel.speed` or `timing.stopEase` in `client/src/core/timing.ts`, then `pnpm golden` | `same`, `same`. The reels visibly change; the machine does not. |
| Change any symbol in `reelStrips.json`, then `pnpm test` | "THE MATHS CHANGED": both hashes moved. Put it back. |
| Change only a `"note"` string in a math file | The maths hash moves, the spin hash says "same — the edit changed no outcome". |
| In `rng.ts`, change the warm-up `12` to `13` | "THE CODE CHANGED". An RNG refactor is a breaking change. |
| In `rng.ts`, replace the last three lines of `nextInt` (`let x = …`, the `while`, the `return`) with `void limit; return this.#next32() % maxExclusive;` (the `void` keeps `noUnusedLocals` quiet) | **`pnpm test` still passes.** That is the golden's limit: a sample, not a proof. |
| In `packages/math-engine/src/index.ts`, `count < 3` → `count < 4`, then `pnpm test` with no build first | "THE CODE CHANGED": the service's `test` rebuilt the engine. Remove `pnpm --filter …... build &&` from the service's `test` script and it passes wrongly. |
| Edit one hex digit of `spinHash` in `golden.json` | It fails, and says to `git diff` the record. |
| Delete the resolve hook's `loaded.add(…)` line in `golden.test.ts` | Test 1 fails: it no longer saw `spin.js`. The module list is a measurement. |
| Plant `"WILD"` at the start of reel 1, then `pnpm deploy` | REFUSED with R6's explanation; `.lambda/dragon-run` is gone. `pnpm slot:lambda` then says there is no package. |
| After a good deploy, edit `.lambda/dragon-run/dragon-run/math/betLevels.json` past the ceiling, then `pnpm slot:lambda` | INIT FAILED; every request 502; a browser spin says YOUR BET WAS NOT TAKEN with the balance untouched. |
| `SLOT_DEBUG=1 pnpm deploy` | The smoke test still sees the gate SHUT (forcedOffsets 400): the artefact does not inherit the shell. |
| Add `import '../../../../client/src/core/timing.js'` to `lambda.ts`, then `pnpm deploy` | REFUSED — the build failed: `TS6059 … is not under 'rootDir'`, and NOTHING WAS PACKAGED (measured). The tsconfig is the first wall. The closure walk's refusal of `client/` by name is the second, for an import that got past the compiler. |
| `cat .lambda/dragon-run/LAMBDA.json` | The handler string, the commit it was built from, every file's sha256, and what was left behind. |

---

## NOT DONE HERE

Everything in §14 and phase 2 (see the top). No zip, no upload, no AWS account or credential. No
`@types/aws-lambda`, no bundler, no new third-party dependency. No edits to ARCHITECTURE.md,
ERRATA-design-brief.md, CLAUDE.md, the asset manifests or the math JSON. The debt items the brief
listed as the testing phase's input were not touched.

**PHASE 1 PART 1 IS COMPLETE.** There is no step 25 until the owner says so.
