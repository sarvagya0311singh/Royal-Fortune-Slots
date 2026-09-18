# Step 14 — Slot service · spin

`ARCHITECTURE.md` §13 row 14, §5.2, §7.4, §7.5, §7.6, §8.2, §8.6, §8.7, §9, §12.2.
**Done when:** *"A `curl` result can be verified by hand; sending the same `clientRoundId` twice
returns the same result and debits once."*
**Learning goal:** *"the round lifecycle, and why settling precedes sending."*

**Reachable only by `curl`.** `git status client/` is empty. No `SpinSource`, no `HttpSpinSource`,
no spin button — those are step 15's and this step did not touch them.

---

## THE HEADLINE FINDING, BECAUSE IT CHANGES ONE OF THE STEP'S OWN ACCEPTANCE FIGURES

The step brief asked for `[25,23,26,19,18]` at bet level `20,000` to come back as **340,000**,
citing step 10. **The live service returns 940,000, and the live service is right.**

Step 10's 340,000 was computed over a **three-payline test fixture** — `packages/math-engine/
test/realData.test.ts` passes `[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2]]`, the three straight rows, and
its own comment says so: *"the three straight lines therefore pay 300,000 + 40,000 = 340,000"*. The
slot service serves the real **fifty**. The two wilds sitting on reels 2 and 3 of the middle row
light up seven more lines that a three-line fixture cannot contain.

Checked three independent ways before believing it — see [test A](#a).

Step 11's doc carries the same figure (`totalWin : 340000 (step 10 hand-worked: 340,000)`) for the
same reason: its test D also evaluated against three paylines. **Neither step is wrong**; both
measured what they said they measured. What is wrong is reading 340,000 as *"what this spin pays"*.
Recorded as **debt item 18**.

---

## 0 · REPORT BEFORE BUILDING

### 0a · `services/platform/src/storage/`, in full

Three files, written at step 04, and **step 04 named this step in all three of them**:

| file | what it is | what it said about step 14 |
|---|---|---|
| `Repository.ts` | the interfaces, and only the interfaces | *"Later: round records (step 14), and at step 28 a database…"* |
| `InMemoryRepository.ts` | two `Map`s | *"NOTHING OUTSIDE `src/storage/` MAY IMPORT THIS FILE."* |
| `index.ts` | the only door; `createStorage(): Storage` | *"the concrete class is named HERE and nowhere else"* |

```ts
interface SessionRepository { create(): Promise<Session>; find(id): Promise<Session | undefined>; }
interface WalletRepository  { open(sessionId, opening); balance(sessionId); credit(sessionId, amount); debit(sessionId, amount); }
interface Storage           { readonly sessions: SessionRepository; readonly wallets: WalletRepository; }

export function createStorage(): Storage { return createInMemoryStorage(); }   // ← step 28 changes this line, and only this line
```

**The grep that proves the rule still holds, with three repositories instead of two:**

```
$ grep -rn 'InMemory' --include='*.ts' . | grep -v node_modules | grep -v '/dist/' \
                                         | grep -v 'services/platform/src/storage/'
(no output)
```

**The real test of step 04's bet was not whether a third repository could be added — it was
whether adding one forced a change to the first two.** It did not. `SessionRepository` and
`WalletRepository` are byte-identical to step 04's; `Storage` gained one field; `index.ts` gained
type re-exports. That is what an interface written before its second implementation is *for*.

### 0b · `WalletRepository`'s methods, and how they shaped this step

Step 04 chose `credit`/`debit` over `setBalance` and wrote the reason down:

> *"a setter would let a caller compute a balance and hand it over, which is exactly the arithmetic
> §9.4 keeps on one side of the wire."*

Three consequences landed on this step:

1. **`spinProxy.ts` performs no arithmetic on money at all.** It calls `debit(totalBet)` and
   `credit(totalWin)` and reads what comes back. `balanceAfterBet` is `debit`'s return value and
   `balance` is `credit`'s — both §12.2 fields are *the wallet's own answers*, not sums this file
   computed. There is no `+` or `-` on a coin anywhere in the file.
2. **The wallet is the last line of defence and it throws.** `#move` refuses a change that would go
   negative. The insufficient-balance check exists for the *message* (test G); the throw is what
   catches the case the message misses.
3. **It forced the one check `spinProxy` does make about numbers** — `checkOutcome` refuses a
   `totalBet`/`totalWin` that is not a safe non-negative integer *before* handing it to the wallet.
   With a setter that check would have been pointless, because a caller computing balances would
   already have done the damage.

### 0c · `handler.ts` and its `ServiceRequest`

Step 11 wrote it with two fields and a promise:

> *"there is no `headers` field because nothing reads one, and no `body` because a GET has none —
> **step 14 adds `body` when `POST /spin` needs it**"*

It needs it. `body` is now there, **optional** and typed **`unknown`**:

* optional, because a GET genuinely has none and a required field the wrapper fills with
  `undefined` for every GET is a lie told to satisfy a type;
* `unknown` rather than `SlotSpinRequest`, because at that seam it really is unknown — it is
  whatever JSON a caller sent. Typing it as the contract would have moved validation into a cast
  and made every field below it a claim rather than a check.

### 0d · `packages/contracts` before this step, and what §12.2 adds

Before: `SCHEMA_VERSION`, `SessionOpenResponse`, `GamesListResponse` (step 04), `LineWinEvent`
(step 10), `SlotDefinition` + `SlotConfig` (step 11).

**`SpinResult` adds, beyond `LineWinEvent`, exactly the four things the engine could not know** —
and step 10's own comment listed them in advance: *"`roundId`, `reelStops`, `balanceAfterBet`,
`balance` belong to the SERVICE that assembles the payload at step 14. The engine does not know a
round id, does not roll the stops it is handed, and has never seen a wallet."* All four arrived,
none earlier, none extra.

### 0e · Step 12's `configProxy.ts` and its five failure modes

| # | outcome | status |
|---|---|---|
| 1 | no session header | 401 |
| 2 | unknown session | 401 |
| 3 | no such game (no address configured) | 404 |
| 4 | slot service unreachable / non-OK / non-JSON / wrong gameId | 502 |
| 5 | session exists but has no wallet (an invariant broke) | 500 |

The pattern it set, followed here without deviation: a plain `{gameId, sessionId}` in, a plain
`{status, body}` out, no `node:http`, every refusal carrying an `error` sentence **and** a `hint`,
and the pair that matters — *"that game does not exist"* versus *"the slot service did not
answer"* — kept apart because they have completely different fixes.

`spinProxy` keeps all five and adds four: a malformed body (400), a bad `schemaVersion` (400), an
upstream **400** passed through as a 400 rather than dressed as a 502 (see §5), an insufficient
balance (402), and a round already OPEN elsewhere (409).

---

## Was this one step or two?

The brief offered a split — *"a roller and an evaluator on one service, and a settlement ledger
with idempotency on another"* — and CLAUDE.md rule 1 says split rather than power through.

**Kept as one, and here is the argument.** §13 row 14's done-when is a single sentence with a
conjunction in it: *"a `curl` result can be verified by hand; sending the same `clientRoundId`
twice returns the same result and debits once."* Neither half is testable alone. A roller with no
ledger has no `clientRoundId` to be idempotent about and no balance to debit; a ledger with no
roller has nothing to record. The row's learning goal — *"the round lifecycle"* — is precisely the
join between them. Splitting here would have produced two steps neither of which could be broken
on purpose, which is the one thing CLAUDE.md rule 5 requires of a step.

It is nonetheless the largest step so far: **4 new files, 11 changed**.

---

## What was built

### New files — one line each

| file | what it is |
|---|---|
| `games/dragon-run/service/src/rng.ts` | **§8.6's ten lines.** `Rng`, `SeededRng` (sfc32, unbiased `nextInt`), `newSeed()` (128 CSPRNG bits). **Today:** rolls and replays. **Later:** unchanged; step 24 hashes it. Here rather than in `packages/math-engine` because the client bundles that package and `node:crypto` would break the browser build. |
| `games/dragon-run/service/src/spin.ts` | **The roll and the score.** Validates, rolls (or accepts §8.7's forced offsets), calls `evaluateSpin`, answers. **Today:** `POST /slot/<id>/spin`. **Later:** unchanged; step 24 packages it. Separate from `handler.ts` because `handler.ts` routes and knows no maths. |
| `services/platform/src/slot/spinProxy.ts` | **The round.** §7.4 made real: reserve, call, settle, *then* send. **Today:** `POST /slot/:gameId/spin`. **Later:** a socket frame calls it at step 25, unchanged. Separate from `index.ts` for the same reason `configProxy.ts` is — that file owns sockets, this one owns decisions. |
| `services/platform/src/slot/roundQuery.ts` | **§7.6's recovery answer.** `GET /round?clientRoundId=`. **Today:** SETTLED / OPEN / UNKNOWN plus the balance. **Later:** step 23 is the step that asks it. Separate from `spinProxy.ts` because it proxies nothing — a round is the platform's own ledger entry and the slot service has never heard of it. |

### Changed files — what changed, why, and what would have broken

| file | what changed | why, and what breaks without it |
|---|---|---|
| `packages/contracts/src/index.ts` | Five new types: `SpinRequest`, `SlotSpinRequest`, `SlotSpinOutcome`, `SpinResult`, `RoundStateResponse` (+ its three members). Header updated. | A round crosses four boundaries and each leg carries a different set of fields. One type reused across all four would be wrong on two — see §4. Without them, both services would hold private copies of one wire shape. |
| `games/dragon-run/service/src/handler.ts` | `body?: unknown` on `ServiceRequest`; a `POST … /spin` branch; `ROUTES`; the misroute regex widened to `(config\|spin)`. | Step 11's promise, kept. The misroute widening matters more for a spin than for a config: a config from the wrong service is visibly the wrong machine, a **spin** from the wrong service is five plausible numbers and a payout nothing downstream could question. |
| `games/dragon-run/service/src/math.ts` | Exports `WILD`, `STRIPS`, `ROWS`, each computed at load from the files already parsed. | Step 11 dropped `pays`/`substitutes` from the wire and said *"the evaluator that DOES need it runs server-side at step 14 and reads `symbols.json` directly"*. Without `WILD`, `evaluateSpin` would have to be handed the literal `'WILD'` — a game's symbol named in code. `STRIPS` **refuses** rather than guessing when there are two reelsets, the same ruling `SlotModel.gridAt` took at step 13. |
| `games/dragon-run/service/src/config.ts` | `DEBUG_ENABLED`, `DEBUG_ENV` — §8.7's gate. | §5. Without it, `forcedOffsets` would be a public payout selector. |
| `games/dragon-run/service/src/index.ts` | `readBody` + a 64 KB cap, a POST path, `JSON.parse`, two new log lines, the debug banner. | A body is a socket fact, so it is in the wrapper — the file that gets deleted for Lambda. Without the cap, an unbounded stream is unbounded memory controlled by the caller. |
| `games/dragon-run/service/package.json` | `@rfs/math-engine` as a workspace dependency, with a `//dependencies` note. | First time this service evaluates anything. **No third-party package entered the tree.** |
| `services/platform/src/storage/Repository.ts` | `RoundState`, `RoundRecord`, `NewRound`, `RoundSettlement`, `RoundReservation`, `RoundRepository`; `Storage.rounds`. | Step 04's third repository. `reserve` is a **test-and-set** — see §3; a `has`+`set` interface cannot be made correct by any implementation. |
| `services/platform/src/storage/InMemoryRepository.ts` | `InMemoryRoundRepository`; a third `Map`; `createInMemoryStorage` returns three. | The implementation. `settle` and `release` throw on illegal transitions, the same standard the wallet's `#move` set. |
| `services/platform/src/storage/index.ts` | Round types re-exported; header updated. | The door stays the only door. Nothing outside `storage/` names a class. |
| `services/platform/src/config.ts` | `CRASH_AFTER_SETTLE`, `CRASH_ENV`. | §3's demonstration needs a process that dies in a window an ordinary run never produces. |
| `services/platform/src/index.ts` | `readBody` + cap, `oneParam`, `sessionOf`, two routes, two handlers, the crash banner, the 404 route list. **And the "no framework" note updated** — it named "a body to parse" as a condition that would change the answer, and that condition arrived. | The transport half. The note was updated rather than left: a body-parser would have replaced about twelve of the ~30 lines and brought a middleware chain every future route would be written into; the 64 KB cap is the only real decision in it and a framework's default would have been a number nobody here chose. |
| `package.json` | `pnpm slot:debug`, with a `//slot:debug` note. | §8.7 says forced offsets are *"needed constantly from step 19 onward"*. A named command is the difference between an env var typed right and one typed wrong once. |

**Not touched:** `client/**` (empty `git status`), `games/dragon-run/math/**` and
`games/dragon-run/assets/**` (byte-identical to HEAD), `packages/math-engine` (used, not changed —
step 10's boundary is unchanged: the engine still receives stops and never rolls them),
`ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md`, `CLAUDE.md`.

---

## 1 · SETTLING PRECEDES SENDING — written out, because it is the row's whole point

The round is debited, evaluated, credited and **recorded** before the response leaves the process.

**The argument in three lines:**

* **A client can never distinguish a lost REQUEST from a lost REPLY.** Both are silence in the
  browser (§7.5). There is no header, no timeout value and no amount of cleverness that separates
  them from the outside. This is not a limitation of this implementation; it is a property of
  networks.
* **If the reply is lost *after* settling, nothing is lost.** The client re-sends the same
  `clientRoundId` and receives the recorded result. One debit, one roll, one record, two identical
  replies.
* **If the server sent first and settled after, a crash in between loses money with no record that
  anything happened** — and no amount of client retry can recover it. The retry would find no
  round, spin again, and charge again for a spin the player already paid for. The state is
  unrecoverable *by construction*: the only witness died with the process.

**The asymmetry is the whole of it.** Settling first can only ever cost a **reply**, which is
retryable. Sending first can cost the **ledger**, which is not. The two orderings are not a
trade-off with a balance to strike; one of them has a failure mode with no remedy and the other
does not.

There is a corollary §7.6 draws out and it is worth restating: **a dropped connection cannot cost
a player a win.** If the round happened, they see it play out late instead of losing it. That is a
better outcome than any rollback scheme, and it costs one endpoint.

Demonstrated rather than asserted — [test D](#d).

### 1a · THE ORDER OF THE MONEY DEPARTS FROM §7.4's DIAGRAM, AND THE OWNER SHOULD RULE ON IT

**This is the decision in this step most worth arguing with.**

§7.4's sequence diagram reads:

```
P->>P: open round · debit bet
P->>S: spin { reelset, paytable, paylines, totalBet }
S-->>P: reelStops · totalWin · events
P->>P: credit win · SETTLE round
```

**The platform cannot do that, and the reason is in the diagram's own label.** That label has the
platform sending the maths *and the bet amount in coins*. The platform has neither:

* §5's other diagram says `M -.->|read at load| S` — the maths is read by the **slot** service,
  which is what step 11 built and what §5.2's Lambda argument rests on;
* `eslint.config.js` denies every `.ts` file in the repository any path into `games/`, so the
  platform process physically cannot open `betLevels.json`;
* `betLevel` is an **index**. What it costs in coins is a fact only the far side holds.

So the debit cannot precede the call: **the amount to debit is part of the call's answer.** The
order built is:

```
reserve OPEN  →  call the slot service  →  check balance  →  debit  →  credit  →  SETTLE  →  send
```

**Everything §7.4 guarantees survives exactly.** The round is opened before anything can happen, so
nothing happens unrecorded. The wallet is moved and the round is settled before the reply is
written. What changes is only the instant the wallet map is touched — and nothing can observe that
instant: a crash before the debit leaves an OPEN round and an untouched wallet, which is precisely
the state §7.6 calls recoverable.

**The two alternatives, and why neither was taken:**

| alternative | why not |
|---|---|
| The platform caches each game's `betLevels` from the config it already proxies | A copy of the maths on the wrong side of §5.2, and a **stale** one the moment the slot service restarts on an edited ladder. A wrong debit that nothing would catch. |
| `SpinSource.join(gameId)` (§7.1) stores the ladder on the session at entry | Same staleness, plus a new failure mode (spin before join) and session state step 15 has not designed yet. |

**Raised rather than settled quietly.** The owner may prefer the `join` design once step 15 exists;
it would restore §7.4's literal order at the cost of a cached ladder. It was not blocked on,
because proceeding under a stated assumption delivers a complete step and the guarantee §7.4
exists to give is preserved intact.

The diagram's field list is itself a defect and is recorded as **debt item 16**.

---

## 2 · THE §8.6 TENSION, AND THE READING TAKEN

§8.6 in full:

```ts
interface Rng { nextInt(maxExclusive: number): number }
```
> Production wraps Node's `crypto.randomInt` — a real CSPRNG, not `Math.random`. A `SeededRng` is
> injected in tests and in dev debug mode. **Every round records the seed it used.**

**`crypto.randomInt` has no seed.** It is a thin wrapper over the OS entropy pool; there is no
value you can record that would make it produce the same numbers again. Read literally, the last
sentence is unsatisfiable given the first, and a round record would carry either nothing or a
decorative field.

| reading | honours "a real CSPRNG" | honours "records the seed" |
|---|---|---|
| **(A)** `crypto.randomInt` in production, `SeededRng` only in tests/debug | exactly | **false for every production round** |
| **(B) — taken** a fresh 128-bit `crypto.randomBytes` seed per round, expanded deterministically, recorded | in the way that matters (see below) | **true for every round** |

**(B) is taken.** Under it every production round is exactly reproducible from its own record,
which is what makes a disputed spin answerable and what step 24's golden hash wants. Under (A) the
golden hash covers only the seeded path — which is to say only the path nobody plays.

**What (B) gives up, stated rather than glossed.** Under (A), an attacker who somehow learned the
entire internal state of the process still could not predict the next spin, because each draw
returns to the kernel. Under (B), an attacker who learns a round's *seed* can reproduce that
round's five offsets. **That is not a weakness, it is the feature** — the seed *is* the record. The
real requirement is that a seed must not be guessable or derivable from published output, and 128
bits from `randomBytes`, drawn fresh per round and never reused, is not. What would make (B)
dangerous is a seed drawn from a clock, a counter, or a short integer; none of those is drawn here.

This is also, for what it is worth, the shape real gaming RNGs have, and for the same reason: an
auditor's question is never *"was it random?"* but *"show me that this specific spin was not
tampered with"*, and only a reproducible round can answer that.

**Two limits of the record, named here rather than discovered later:**

1. **A seed does not pin the maths.** Replaying a seed against edited reel strips gives different
   stops, because the stop is `nextInt(strip.length)` and the length is an input. Reproducing a
   round needs the seed **and** the math files it was rolled against. Step 24's hash is where the
   maths itself gets an identity. Recorded as **debt item 19**.
2. **No endpoint exposes the seed, deliberately.** §12.2 does not carry it and the client has no
   use for it. So the record is observable only through **one log line per settled round**, added
   for exactly this reason — a record nothing can ever read is not a record, it is a variable. The
   line names the round id, never the session id: the session id is the bearer credential for a
   wallet and step 12 already ruled it must stay out of logs.

**The unbiasedness, which is the part that would never be found if it were wrong.** `nextInt` uses
**rejection sampling**, not `% n`. The naive modulo is biased whenever `n` does not divide 2³²: the
low `2³² mod n` outputs map to one more value each than the rest. For a 30-symbol strip the bias is
about one part in 143 million — invisible in play, and fatal in audit. Measured in [test H](#h).

**Where the RNG lives, and why not in `packages/math-engine`.** §8.6 sits under *The maths*, so the
engine looks like the natural home. It is the wrong one: **the client imports `@rfs/math-engine`**
(step 13's `SlotModel.gridAt` calls `window()`), and `node:crypto` in a package Vite bundles is a
browser build failure at best and a silent `Math.random` shim at worst. §5.2 also puts the rolling
on the slot service in so many words. Step 10's boundary is therefore unchanged: **the engine still
receives stops and has never held an `Rng`.**

---

## 3 · THE IDEMPOTENCY RESERVATION, AND THE RACE

This is broken, and it is the shape everybody writes first:

```ts
if (!rounds.has(id)) { await slotService.spin(); rounds.set(id, result) }   // ← BROKEN
```

Two concurrent requests both pass `has()` before either reaches `set()`, and both spin and both
debit. **Node being single-threaded does not save you** — the `await` *is* the yield point, and the
second request runs its `has()` while the first is suspended on a socket.

**Two mechanisms, answering two different questions. Both are load-bearing and each was proved so
by breaking it** ([test C](#c)):

| mechanism | answers | what breaks without it |
|---|---|---|
| `rounds.reserve()` — a **test-and-set** in the repository, one call, no gap | *has this round already happened?* | **Money.** Six concurrent requests all spin and all move the wallet; one record survives. Measured: a balance that went **up 280,000** instead of down 20,000. |
| `inFlight` — one promise per key, registered **synchronously** in `settleSpin` | *what do I do while it is happening?* | **Replies.** One caller gets 200 and the concurrent ones get 409 "already open" instead of the same bytes. Money stays correct. |

**The interface is where the atomicity lives, and that is the design.** A `has` + `set` pair cannot
be made correct by any implementation — in memory there is a gap between two calls, and behind a
database there is a gap between a SELECT and an INSERT. So `RoundRepository` offers no way to write
it: one call decides, and the caller is told which side it landed on. In memory that is a `Map` get
and set with no `await` between them; behind Postgres it is
`INSERT … ON CONFLICT DO NOTHING RETURNING`.

**`settleSpin` is deliberately not `async`.** Everything down to `inFlight.set` runs synchronously,
in one uninterruptible turn, because there is no `await` in it. An `async` function would behave
identically — code before the first `await` also runs synchronously — but it would make the
guarantee depend on the reader knowing that rule, and on nobody ever adding an innocuous `await`
above the reservation. Written this way, adding one is a compile error rather than a silent race.

### 3a · `clientRoundId` is scoped to the SESSION, not global

**The ruling, and the real wrong answer it avoids.**

The id is generated by a client this server does not control. Nothing makes it unique across
players: a buggy client, a fixed id in a test harness, or a curl copied from a colleague all
collide.

**If it were global**, a session replaying another's id would be handed that other player's
`SpinResult` — which carries **their balance** — and would silently not spin. That is a wallet
disclosure and a lost spin in one response. It is not a theoretical concern; it is the first thing
a second browser tab would do.

**Scoped**, the key is `(sessionId, clientRoundId)` in every repository method, so the answer falls
out of the key rather than being a check that could be forgotten. Session B sending session A's id
gets its own fresh spin at its own bet level; A's round is untouched. Proved in [test E](#e).

`GET /round` follows the same rule and answers **UNKNOWN**, not 403, for another session's id:

* from the asking session's point of view the round genuinely *is* unknown — that is the fact, not
  a euphemism;
* "that exists but is not yours" would confirm the existence of another player's round to anyone
  willing to guess ids;
* §7.6's contract has two states and a client written against two would meet a third.

The balance returned is always the asker's own, so a probe learns nothing but its own wallet.

---

## 4 · THE CONTRACTS — five shapes, one per leg

| leg | type | what is deliberately absent |
|---|---|---|
| browser → platform | `SpinRequest` | no amount of coins — `betLevel` is an index |
| platform → slot service | `SlotSpinRequest` | **no session, no balance, no round id, and no maths** |
| slot service → platform | `SlotSpinOutcome` | no balance; `totalBet` travels **back** |
| platform → browser | `SpinResult` (§12.2) | no seed, no `totalBet` |
| platform → browser | `RoundStateResponse` (§7.6) | no seed |

Same argument that split `SlotDefinition` from `SlotConfig` at step 11: the slot service touches no
player data, so it can neither produce nor consume a balance, and one type carrying `balance`
through all four legs would be wrong on two of them. **Naming each leg makes the field that is
missing on each leg visible**, which is where the architecture actually lives.

`SlotSpinRequest` and `SlotSpinOutcome` are server-to-server and the client imports neither. They
are in `@rfs/contracts` for the same reason `SlotDefinition` is: both ends of a wire must not hold
private copies of its shape. That the wire happens to have no browser on it does not make a
disagreement between its two ends any less of a bug.

**`RoundStateResponse` has THREE states where §7.6 names two.** §7.4's own lifecycle is
`OPEN → SETTLED`, and a process that dies between them leaves an OPEN round. Reporting that as
UNKNOWN would be a lie in the one case the recovery flow exists for — the client would snap its
reels back and show a balance for a round that may yet settle. Step 23 decides what the client
*does* with OPEN; this contract only refuses to hide it.

**Requests now carry `schemaVersion` too.** §12.0's rule is stated for responses, but the argument
is symmetrical and `SpinRequest` is the first request **body** this project has ever had — the only
moment the rule is free. An old client sending a field a new server reads differently is exactly as
bad as the reverse. Both receivers check it and refuse a mismatch with a 400 naming both numbers,
which is the first place in the project where that comparison has ever actually run.

---

## 5 · THE FORCED-OFFSETS GATE — the gate is the feature

**A caller who can force offsets can force a jackpot.** Five offsets are the entire spin (§8.2), so
a request that chooses them chooses its own payout.

| decision | ruling | why |
|---|---|---|
| **where** | On the **slot service** only — `games/dragon-run/service/src/config.ts` | It is the only process that can act on the field: it is the one that rolls. A second gate on the platform would be another flag to get wrong and would invent a failure mode ("the platform allowed it, the slot service refused it") that reads as a 502 and diagnoses nothing. The platform forwards the field **without an opinion**, because it has no way to hold one. |
| **how** | An environment variable, `SLOT_DEBUG=1` | A config constant is a source edit — the way to turn it on for an afternoon would be to change a tracked file and hope to remember to change it back, and this project has already recorded that "somebody remembers to remove it" is not a mechanism. A build flag would make the production artefact differ from the tested one. An env var is the only one of the three that is off unless somebody types it, every time, and leaves no trace in the repository. |
| **default** | **OFF.** Unset means off | Not "off in production, on in development" — this service has no notion of which it is, and inferring one from `NODE_ENV` would make a missing variable into a jackpot. |
| **refuse or ignore** | **Refuse, loudly. HTTP 400.** | See below. |

**Refusing rather than ignoring, argued both ways.**

* **The security outcome is identical.** The offsets are not honoured either way. The choice is
  purely about what the caller is told.
* **Silent ignoring is indistinguishable from a bug.** From step 19 onward the owner forces offsets
  constantly. The first time he forgets the flag, silent ignoring shows him a random spin where he
  expected a specific one, and every explanation he reaches for — a typo in the offsets, a broken
  roller, a stale build — is wrong. Step 06's rule one layer down: an error naming the wrong cause
  is worse than one naming none, and silence is the limiting case of naming none.
* **The cost, stated:** a loud refusal tells a stranger that a debug mode exists. That is a real
  disclosure worth almost nothing — the field is named in ARCHITECTURE §8.7 and would be visible in
  any client that ever used it. Hiding a documented field is not security; it is the loss of the
  most useful error message in the system.

**The banner shouts when the gate is open**, because the failure to guard against is not *somebody
turns it on* — that is the point of it — but *somebody leaves it on*.

And §8.2 holds on the forced path too: each offset is validated against **its own reel's** `n`, not
a shared constant, with the reel named in the message.

---

## 6 · WHAT A ROUND RECORD HOLDS, AND WHY EACH FIELD

```ts
{ clientRoundId, roundId, sessionId, gameId, betLevel,
  state: 'OPEN' | 'SETTLED', openedAt, settledAt,
  totalBet, seed, forcedOffsets, result }
```

**Chosen against exactly two questions, and nothing else was kept:**

1. ***Can it answer a replay?*** → `result`, the exact `SpinResult` that was sent the first time.
   A replay recomputed from the stops would be a second answer to a question already answered, and
   the two could differ the moment anything about assembly changes. **Storing the answer rather
   than the ingredients is the only shape where a retry cannot drift.** Measured: the replay is
   byte-identical (`md5` in [test C](#c)).
2. ***Can it reproduce the spin?*** → `seed` (§8.6) plus `betLevel` and `gameId`. Those three plus
   the game's math files regenerate the five offsets exactly. `forcedOffsets` is kept for the
   rounds where nothing was rolled, so a §8.7 round is identifiable as one rather than looking like
   a round whose seed went missing.

**What is deliberately not there:** no grid, no events outside `result`, no timing beyond the two
timestamps, no client IP, no user agent. Every one is derivable, or is data nothing has asked for.
A record that stores what *might* be useful later is a record nobody can state the meaning of.

**`totalBet` is nullable and that is not laziness.** The platform does not hold the bet ladder, so
what a spin costs is not known at the moment the round is reserved. It is filled in at settlement
from the slot service's answer. A non-null `totalBet` on an OPEN round would be a number the
platform invented.

**There is no `VOID` state.** A round that never reached the maths is **removed** (`release`), so
§7.4's two states are the only two that exist. A third state would be a third answer step 23 has to
handle and §7.6 has two. `release` refuses on a SETTLED round: a settled round is a fact, and a
caller trying to delete one has confused *"this request failed"* with *"this round did not
happen"* — which is precisely the confusion §7.5 is about.

**`roundId` is a `crypto.randomUUID()`, not a ULID.** §12.2's example reads `"r_01J…"`, which is
ULID-shaped. Same reasoning as `sessionId`: opaque, costs no dependency, and deliberately not
ordered, so nothing downstream can start counting rounds by reading one.

---

<a name="tests"></a>
## 7 · ACCEPTANCE TESTS — raw output

Both services running; `pnpm slot:debug` where a test forces offsets, `pnpm slot` where it does
not. Helper shell functions in the harness only — every call is a plain `curl`.

<a name="a"></a>
### A · The hand-verified spin — `[25,23,26,19,18]` at bet level 2 (20,000)

**The grid, read off Appendix B by strip position:**

```
reel 1, offset 25 → K      10     PIC3
reel 2, offset 23 → K      WILD   PIC2
reel 3, offset 26 → K      WILD   PIC1
reel 4, offset 19 → K      A      9
reel 5, offset 18 → K      Q      PIC3
```

**Hand-traced over all fifty real paylines, in Python, straight from the JSON — no TypeScript
involved:**

```
line  payline           symbols on the line                 run  mult   win
   1  [1, 1, 1, 1, 1]   10    WILD  WILD  A     Q        3     2    40,000
   2  [0, 0, 0, 0, 0]   K     K     K     K     K        5    15   300,000
   8  [0, 0, 1, 2, 2]   K     K     WILD  9     PIC3     3     2    40,000
  12  [0, 1, 1, 1, 0]   K     WILD  WILD  A     K        3     2    40,000
  13  [2, 1, 1, 1, 2]   PIC3  WILD  WILD  A     PIC3     3     5   100,000
  14  [0, 1, 0, 2, 1]   K     WILD  K     9     Q        3     2    40,000
  34  [0, 1, 0, 1, 2]   K     WILD  K     A     PIC3     3     2    40,000
  38  [0, 0, 1, 1, 2]   K     K     WILD  A     PIC3     3     2    40,000
  49  [0, 0, 1, 0, 0]   K     K     WILD  K     K        5    15   300,000
                                                            total = 940,000
three straight lines only: 340,000
```

**The live `curl`, through the platform:**

```
$ curl -s -X POST localhost:4000/slot/dragon-run/spin -H "x-session-id: $S" \
    -H 'Content-Type: application/json' \
    -d '{"schemaVersion":1,"clientRoundId":"A-1","betLevel":2,"forcedOffsets":[25,23,26,19,18]}'

reelStops [25, 23, 26, 19, 18]   totalWin 940,000
balanceAfterBet 49,980,000   balance 50,920,000

  line  1  10    x3  mult  2  [0,1] [1,1] [2,1]                           40,000
  line  2  K     x5  mult 15  [0,0] [1,0] [2,0] [3,0] [4,0]              300,000
  line  8  K     x3  mult  2  [0,0] [1,0] [2,1]                           40,000
  line 12  K     x3  mult  2  [0,0] [1,1] [2,1]                           40,000
  line 13  PIC3  x3  mult  5  [0,2] [1,1] [2,1]                          100,000
  line 14  K     x3  mult  2  [0,0] [1,1] [2,0]                           40,000
  line 34  K     x3  mult  2  [0,0] [1,1] [2,0]                           40,000
  line 38  K     x3  mult  2  [0,0] [1,0] [2,1]                           40,000
  line 49  K     x5  mult 15  [0,0] [1,0] [2,1] [3,0] [4,0]              300,000
                                            sum = 940,000   equals totalWin: True
```

**Line for line, cells for cells, in payline order.** Step 10's two lines are present with exactly
step 10's numbers; the other seven are the ones a three-payline fixture cannot contain.
Balance arithmetic: `50,000,000 − 20,000 = 49,980,000`; `+ 940,000 = 50,920,000`.

**`[25,23,26,19,18]` now has SIX independent answers** — step 13 counted five (Appendix B by hand,
`window()`, `mock.py`, the live display objects, the framebuffer). The sixth is the live HTTP
payload off two processes. All six agree about the grid.

<a name="b"></a>
### B · A second spin, traced fresh — `[2,24,26,16,12]` at bet level 0 (1,000)

Chosen by **reading** the strips for a PIC1 bottom row behind two wilds, not by searching with the
engine.

```
            row0    row1    row2
  reel 1  A       10      PIC1      (strip positions 2,3,4)
  reel 2  WILD    PIC2    WILD      (strip positions 24,25,26)
  reel 3  K       WILD    PIC1      (strip positions 26,27,28)
  reel 4  PIC3    9       PIC1      (strip positions 16,17,18)
  reel 5  A       10      PIC1      (strip positions 12,13,14)
```

Hand-trace (Python, from the JSON) and the live payload agree on **all seventeen winning lines**
and on **166,000**. The three most interesting, worked out longhand:

* **line 3** `[2,2,2,2,2]` → `PIC1 WILD PIC1 PIC1 PIC1`. `S = PIC1` (reel 1 has no wild, §8.3), the
  wild substitutes, run **5**, `paytable[PIC1][5] = 50`, `50 × 1,000 = 50,000`.
* **line 27** `[2,0,1,2,0]` → `PIC1 WILD WILD PIC1 A`. Run **4** — it stops at reel 5's `A`, which
  is neither PIC1 nor wild. `paytable[PIC1][4] = 20` → `20,000`.
* **line 48** `[2,2,1,2,2]` → `PIC1 WILD WILD PIC1 PIC1`. Run **5** → `50 × 1,000 = 50,000`.

Live:

```
reelStops [2, 24, 26, 16, 12]   totalWin 166,000
balanceAfterBet 50,919,000   balance 51,085,000

  line  3  PIC1  x5  mult 50  [0,2] [1,2] [2,2] [3,2] [4,2]               50,000
  line  8  A     x3  mult  2  [0,0] [1,0] [2,1]                            2,000
  line  9  PIC1  x3  mult  8  [0,2] [1,2] [2,1]                            8,000
  line 10  10    x3  mult  2  [0,1] [1,0] [2,1]                            2,000
  line 11  10    x3  mult  2  [0,1] [1,2] [2,1]                            2,000
  line 25  PIC1  x3  mult  8  [0,2] [1,0] [2,2]                            8,000
  line 26  A     x3  mult  2  [0,0] [1,2] [2,1]                            2,000
  line 27  PIC1  x4  mult 20  [0,2] [1,0] [2,1] [3,2]                     20,000
  line 29  A     x3  mult  2  [0,0] [1,2] [2,1]                            2,000
  line 32  10    x3  mult  2  [0,1] [1,0] [2,1]                            2,000
  line 33  10    x3  mult  2  [0,1] [1,2] [2,1]                            2,000
  line 38  A     x3  mult  2  [0,0] [1,0] [2,1]                            2,000
  line 46  10    x3  mult  2  [0,1] [1,0] [2,1]                            2,000
  line 47  10    x3  mult  2  [0,1] [1,2] [2,1]                            2,000
  line 48  PIC1  x5  mult 50  [0,2] [1,2] [2,1] [3,2] [4,2]               50,000
  line 49  A     x3  mult  2  [0,0] [1,0] [2,1]                            2,000
  line 50  PIC1  x3  mult  8  [0,2] [1,0] [2,1]                            8,000
                                            sum = 166,000   equals totalWin: True
```

It also exercises a **different bet level** from test A, so the ladder index → coins resolution is
checked on two values rather than one: `50,920,000 − 1,000 = 50,919,000`; `+ 166,000 = 51,085,000`.

<a name="c"></a>
### C · Idempotency, sequentially and concurrently

**C1 · Sequential — the same id twice.**

```
balance before replay: 51085000
byte-identical to the first reply: YES
  first : 3ddfe1fd86f3d22e7e0befaaab4bf81e
  second: 3ddfe1fd86f3d22e7e0befaaab4bf81e
balance after replay : 51085000   (unchanged = debited once)

── and a replay at a DIFFERENT bet level, same id ──
totalWin 166000 balance 51085000 — the RECORDED round, the new betLevel ignored
```

That last line matters: the record answers, not the request. A retry that changed its mind about
the bet level does not get a different round.

**C2 · Concurrent — two at once, unforced, so two rolls would produce different stops.**

```
reply 1: roundId r_dc4b3998-… stops [8, 14, 14, 14, 8] win 220000 balance 51285000
reply 2: roundId r_dc4b3998-… stops [8, 14, 14, 14, 8] win 220000 balance 51285000
byte-identical: YES
moved by 200000 = one debit of 20,000 plus one win of 220,000 → 200000 expected
ONE DEBIT: True
round state SETTLED, one record
```

**C3 · Twenty at once.**

```
distinct reply bodies: 1
the one body: roundId r_9d399a47-… stops [3, 18, 24, 23, 12] win 0
moved by -100000   one debit of 100,000 + one win of 0 = -100000
EXACTLY ONE DEBIT of the twenty: True
```

**C4 · THE INSTRUMENT WAS BROKEN ON PURPOSE BEFORE ANY PASS WAS BELIEVED.**

This project has caught four checks that could not fail. Loopback is too fast to distinguish a
coalesced reply from a fast sequential one by timing — all six requests measured `real 0.00` —
so the mechanisms were disabled one at a time in the **compiled output**, the service restarted,
and the same test re-run. Both patches were then discarded and the package rebuilt from source.

**Run 1 — in-flight coalescer removed, `reserve` still atomic.** Six concurrent, same id:

```
  1: r_4c05ddcf-950c-4f57-8793-999336f28f55
  2: HTTP-refusal: round 'BRK1' is already open and was never settled
  3: r_4c05ddcf-…   4: r_4c05ddcf-…   5: r_4c05ddcf-…   6: r_4c05ddcf-…
balance 50000000 → 49980000
```

→ **the money is still right** (one debit), but one caller got a 409 instead of its result. The
coalescer buys *identical replies*, and nothing else.

**Run 2 — `reserve` made non-atomic** (a 50 ms gap between the `get` and the `set`, the scale of one
database round trip), coalescer still off, six requests fired **in one tick** from a single Node
process:

```
  1: 200  r_05307c13-4e5 stops [29,27,17,6,21] win 0 balance 49980000
  2: 500  refusal: that spin failed after its round was opened
  3: 500  …   4: 500  …   5: 500  …   6: 500  …
  distinct roundIds for one clientRoundId: 1
balance before 50000000
balance after  50280000
```

**The balance went UP by 280,000 instead of down by 20,000.** All six passed the check, all six
spun, all six debited and credited; only one could settle, so five ghost rounds moved the wallet
with **no record of any of them**. That is the failure `reserve`'s atomicity prevents, and it is
exactly the shape of the broken snippet in §3.

**The same test on the restored build:**

```
  1: 200  r_4bbf424f-cf5 stops [25,2,6,9,17] win 0 balance 49980000
  2..6: 200  r_4bbf424f-cf5  (identical)
  distinct roundIds for one clientRoundId: 1
balance 50000000 → 49980000
```

<a name="d"></a>
### D · Settling precedes sending

**D1 · A lost REPLY, with the platform alive throughout.**

The reply was lost deterministically rather than by luck: a raw socket writes the request and then
**never reads a byte** of the answer, waits 400 ms (the platform has long since settled and
written), and destroys the connection.

```
balance before: 50000000
  bytes the client actually READ: 0 (2780 sat unread in the socket)
  the client received NOTHING — exactly what a lost reply looks like
balance now   : 50920000   ← the round DID happen; the client has no idea

── the client asks (§7.5), rather than reverting ──
  state: SETTLED   roundId: r_736e1035-…   totalWin: 940,000   balance: 50,920,000
── or re-sends the same clientRoundId ──
  roundId r_736e1035-…  stops [25, 23, 26, 19, 18]  totalWin 940,000  balance 50,920,000
balance after : 50920000   ← UNCHANGED. Two requests, one debit, one round.
```

**D2 · The crash point — settle, then die, then never send.**

```
$ PLATFORM_CRASH_AFTER_SETTLE=1 node dist/index.js
[platform] *** PLATFORM_CRASH_AFTER_SETTLE=1 — THIS PROCESS WILL EXIT AFTER THE NEXT SETTLED SPIN ***

$ curl … -d '{"schemaVersion":1,"clientRoundId":"D-crash","betLevel":2,"forcedOffsets":[25,23,26,19,18]}'
curl: (52) Empty reply from server
  curl exit: 52

[platform] PLATFORM_CRASH_AFTER_SETTLE=1 — EXITING between settle and send.
  round r_d0eb54bd-… (clientRoundId D-crash) is SETTLED: bet 20000, win 940000, balance 50920000.
  The reply was never written. Re-send the same clientRoundId to collect it.

── is the process gone? ──  exited
```

The ledger was complete — wallet moved, round SETTLED, the numbers printed — and the client got
nothing. **That is the ordering, demonstrated.**

**D3 · AND THE LIMIT OF PART-1 STORAGE, STATED PLAINLY.**

The recovery cannot be driven across a **real process death** in part 1, and the reason is §9.4 by
design, not a defect of this step: storage is in memory, so the process takes the session *and the
round record* with it.

```
── the same clientRoundId, re-sent to the restarted process ──
{ "error": "unknown session 'fa8bf559-…'",
  "hint": "Part 1 keeps sessions in memory (§9.4), so restarting the platform service forgets
           every one of them — and with them every round record, so a retry after a platform
           restart would be a NEW spin." }
```

So the claim was split and **both halves proved separately**: D2 proves the **order** (settled
before sent, with the process dying in the window), D1 proves the **recovery** (a reply that never
reached the client, recovered from the record, debited once). What is not demonstrable until step
28 gives storage a database is the two joined across a restart. Step 23's done-when — *"killing the
service mid-spin and restarting it resolves correctly both ways"* — will meet the same wall, and it
is better for it to be known now. Recorded as **debt item 20**.

<a name="e"></a>
### E · `GET /round?clientRoundId=` — three cases

**Known** (elided: the full `SpinResult` is present under `result`):

```json
{ "schemaVersion": 1, "state": "SETTLED", "clientRoundId": "D-lostreply",
  "roundId": "r_736e1035-…",
  "result": { "roundId": "r_736e1035-…", "totalWin": 940000,
              "reelStops": [25,23,26,19,18], "events": "9 events" },
  "balance": 50920000 }
```

**Unknown:**

```json
{ "schemaVersion": 1, "state": "UNKNOWN", "clientRoundId": "no-such-round", "balance": 50920000 }
```

**Another session's id** — the two sessions were first made to hold *different* balances, so the
answer cannot be read ambiguously:

```
S7 balance 50919000   |   S9 balance 50920000
S7 asks for S9's round id:
{ "schemaVersion": 1, "state": "UNKNOWN", "clientRoundId": "D-lostreply", "balance": 50919000 }
   → UNKNOWN, and the balance is S7's OWN (50,919,000), not S9's (50,920,000).
```

**And the cross-session SPIN replay — the question with a real wrong answer:**

```
S7 SPINS with S9's clientRoundId 'D-lostreply':
  roundId r_112043cd-…        ← its OWN new round
  stops   [14, 20, 6, 2, 10]  ← a fresh roll, not S9's forced [25,23,26,19,18]
  S7 before 50919000 → after 50918000   (a new spin of its own, at ITS bet level)
  S9's round untouched: r_736e1035-… win 940,000
  S9's balance unmoved: 50920000
```

Under a global key, S7 would have received S9's 940,000 payload and S9's balance, and would not
have spun.

<a name="f"></a>
### F · The forced-offsets gate, both ways

**Open** (`pnpm slot:debug`):

```
[slot:dragon-run] *** DEBUG GATE OPEN (SLOT_DEBUG=1) — forcedOffsets IS ACCEPTED ***
  A caller can choose this machine's reel stops, and five offsets are the entire
  spin (§8.2). That is a caller who can choose their own payout. Development only.

  accepted: [0, 0, 0, 0, 0] win 0
```

An out-of-range offset, **validated against its own reel's `n`**:

```json
{ "error": "the slot service for 'dragon-run' refused this spin",
  "upstream": {
    "error": "forcedOffsets[4] is 30, which is not a stop on reel 5",
    "hint": "That reel's strip holds 30 symbols, so its stops are 0..29. §8.2: \"an offset is only
             meaningful next to its own reel — validate each against that reel's own n, never a
             shared constant.\" Reels may hold different lengths, so a stop that is legal on one
             can be illegal here." },
  "hint": "The maths refused the request itself. Nothing was rolled and nothing was debited; the
           round was released and this clientRoundId may be reused." }
```

A partial list: `forcedOffsets has 3 entries; this machine has 5 reels`.

**Shut** (`pnpm slot`):

```
[slot:dragon-run] debug gate SHUT — forcedOffsets is refused (open it with SLOT_DEBUG=1)

  HTTP 400
  upstream.error: "forcedOffsets was sent but this service's debug gate is shut"
  upstream.hint : "…It is off unless SLOT_DEBUG=1 is set in this process's environment. Start the
                   service with `pnpm slot:debug` to open it. The request was REFUSED rather than
                   silently rolled, so that a forgotten flag cannot look like a broken roller."

balance after : unchanged   ← REFUSED, not silently rolled
round state   : UNKNOWN     ← released, so the id is not wedged
same id without forcedOffsets: accepted, r_e3ab9a65-… [1, 23, 28, 10, 7]
```

Note the status: **400, not 502.** A refusal by the maths is a fact about the request, and dressing
it as a bad gateway would send the caller looking at a process that is working perfectly.

<a name="g"></a>
### G · Insufficient balance, and §9.3's ceiling

**G1 · Insufficient balance.** The wallet had to be made poor by patching the harness's compiled
`STARTING_BANKROLL` to 5,000, because **the placeholder paytable pays back more than it takes**: a
first attempt drained a 50,000,000 session with 25 spins at the top level and finished on
306,000,000. That is an observation about step 09's deliberately-placeholder magnitudes, not a
measurement — quantifying it is step 24's and phase 2's. Recorded as **debt item 21**.

```
balance before: 5000
  HTTP 402
{ "error": "that spin costs 20,000 coins and this wallet holds 5,000",
  "hint": "Nothing was rolled into a ledger, nothing was debited, and the round was released — so
           the same clientRoundId may be sent again at a lower bet level. §9.4: a new session
           starts with the default bankroll, so opening one is the part-1 way to get more." }
balance after : 5000      ← unchanged, no debit
round state   : UNKNOWN   ← released
the same id at level 0 (1,000): accepted, balanceAfterBet 4,000
```

**G2 · The ceiling.** Step 09's rule **C1** computes it. A scratch copy of the math folder with a
top bet level of 4,000,000,000,000:

```
$ pnpm math:validate /tmp/.../math
  FAIL  C1 · the largest theoretical win stays an exact integer
        in betLevels.json × paytable.json × paylines.json
        maxBet 4,000,000,000,000 × (50 lines × 50 top multiplier = 2,500) = 10,000,000,000,000,000,
        which exceeds Number.MAX_SAFE_INTEGER (9,007,199,254,740,991). §9.1: money is plain
        JavaScript integers, exact only below that bound. Past it, addition silently stops being
        addition and a balance can be wrong by a coin with nothing thrown. §9.3 fixes the maximum
        bet at just under 3,602,879,701,896 for the current paytable. Lower a bet level, or lower
        the top multiplier — the two are not independent.
  1 failure across 1 rule. The math folder is NOT valid and the slot service must not serve it.
exit 1
```

And live — the real folder temporarily given that ladder, then reverted:

```
$ pnpm slot
  FAIL  C1 · the largest theoretical win stays an exact integer
  …
[slot:gate] Nothing is being served. Fix the data, or run `pnpm math:validate` to see
            this again without starting the service.
Exit status 1

── reverted. git status games/dragon-run/math: (empty — byte-identical to HEAD)
```

**That is §9.3's own wording — "it fails the service at startup" — working.** No runtime ceiling
assertion was added to the spin path: §13 row 22 owns *"the §9.3 ceiling assertion"* and building
it here would be building ahead.

<a name="h"></a>
### H · The production path, unseeded

**200 spins through the platform, every stop checked against its own reel's `n`:**

```
  spins: 200   out-of-range stops: 0
  reel 1: min  0  max 29  distinct 30/30
  reel 2: min  0  max 29  distinct 30/30
  reel 3: min  0  max 29  distinct 30/30
  reel 4: min  0  max 29  distinct 30/30
  reel 5: min  0  max 29  distinct 30/30
  distinct stop-tuples: 200 of 200 (a stuck roller would be 1)
```

**The recorded seed reproduces its own round**, replayed through the service's own `SeededRng` and
`STRIPS`:

```
[platform] round r_5e016b26-… SETTLED · dragon-run · bet 1000 · win 6000 · stops [9,18,19,1,27] · seed eb06f57ce6166158355a303d000864c2
[platform] round r_3d24f43f-… SETTLED · dragon-run · bet 1000 · win 0    · stops [9,27,9,24,23] · seed 4754a5c5f7e614ccd521c7362e148e75
[platform] round r_f0f8554b-… SETTLED · dragon-run · bet 1000 · win 2000 · stops [17,15,14,6,10] · seed 16736f3dee7df1489731f3bec8d7a920

  seed eb06f57ce6166158355a303d000864c2 → replayed [9,18,19,1,27]   REPRODUCED true
  seed 4754a5c5f7e614ccd521c7362e148e75 → replayed [9,27,9,24,23]   REPRODUCED true
  seed 16736f3dee7df1489731f3bec8d7a920 → replayed [17,15,14,6,10]  REPRODUCED true
```

**Can that check fail? One hex digit changed:**

```
  recorded stops : [17,15,14,6,10]
  replayed stops : [20,0,3,3,9]
  REPRODUCED     : false
```

**§8.2 at the roll, proved structurally rather than by inspection** — `rollOffsets` called with
five strips of five *different* lengths, 200,000 rolls:

```
  reel 1: n= 3  distinct  3/3   range 0..2   EVERY position, and none beyond
  reel 2: n= 7  distinct  7/7   range 0..6   EVERY position, and none beyond
  reel 3: n=11  distinct 11/11  range 0..10  EVERY position, and none beyond
  reel 4: n=30  distinct 30/30  range 0..29  EVERY position, and none beyond
  reel 5: n=97  distinct 97/97  range 0..96  EVERY position, and none beyond
```

A shared bound would either exceed the short strips or never reach the top of the long one. And
there is no strip-length constant in the file: the only `30` in `spin.ts` is inside the comment
explaining why there isn't one.

**The rejection sampling, measured** — 3,000,000 draws over a 30-symbol strip:

```
  expected per position: 100,000
  min 99,363   max 100,679
  chi-square (29 df): 33.04   — 5% critical value is 42.56, 1% is 49.59
```

<a name="i"></a>
### I · The platform's failure modes, in step 12's shape

```
1 · NO SESSION                    HTTP 401  no session: this request carried no x-session-id header
2 · UNKNOWN SESSION               HTTP 401  unknown session 'not-a-session'
3 · UNKNOWN GAME                  HTTP 404  no such game 'tiger-gold'
4 · BAD SCHEMA VERSION            HTTP 400  spin request schemaVersion 2 is not this platform's 1
5 · BET LEVEL OUT OF RANGE        HTTP 400  betLevel 99 is not a level on this machine   (upstream, passed through)
6 · NOT JSON                      HTTP 400  the request body is not valid JSON
7 · NO clientRoundId              HTTP 400  clientRoundId undefined is not an id
8 · SLOT SERVICE DOWN             HTTP 502  the slot service for 'dragon-run' did not answer
```

Eight distinct sentences. **3 and 8 are the pair that matters** — *"that game does not exist"*
versus *"the slot service did not answer"* — and they stay apart, as step 12 required, because one
is fixed by adding a catalog entry and the other by starting a process. 8's hint adds what 12's
could not: *"THE ROUND WAS RELEASED: nothing was rolled and nothing was debited, so the same
clientRoundId may be sent again."* Confirmed: the round reads UNKNOWN afterwards.

<a name="j"></a>
### J · Still true

```
pnpm -r build           0 errors
pnpm lint               clean
pnpm test               # tests 57   # pass 57   # fail 0
pnpm math:validate      31 rules checked, all pass.
verify.py               PASS — non-text assets pixel-identical; text assets within their envelopes.
                        (run as `.venv/bin/python tools/assetgen/verify.py` — the system python
                         has no PIL)

git status client/                             (empty)
git status games/dragon-run/math               (empty)
git status games/dragon-run/assets             (empty)
grep -rn 'InMemory' outside services/platform/src/storage/   (no output)

one session per page load — one lobby load plus an in-app route change into the game:
  POST /session/open            → 200   (×1)
  GET  /games                   → 200
  OPTIONS /slot/dragon-run/config → 204
  GET  /slot/dragon-run/config  → 200

lobby regions:  7   (middle, heroColumn, tileSlot 1–4, bottomBar)
game regions:  21   ([debug] layout outlines on — 21 regions. … all 21 regions agree with their art)
```

> **`git diff games/` is NOT empty, and could not be.** The brief's test J carried step 13's line
> forward, but the slot service *lives* in `games/dragon-run/service/` and this step's whole first
> half is that service. What the line was protecting is the **data**, and that is intact: the math
> folder and the asset folder are byte-identical to HEAD, as is `manifest.json` (which still does
> not exist — debt item 7). Everything changed under `games/` is TypeScript in `service/src/`.

---

## SURVIVING DEBT — carried forward

Items 1–15 are steps 08–13's, unchanged. **Six were added this step**, which is more than any step
so far; four of them (16, 18, 19, 20) are documentation or architecture defects found by building
against the documents rather than by reading them.

1. **`lobby.tile.placeholder` should lose its baked "GAME TITLE" / "PLACEHOLDER TILE" text**, and
   the placeholder symbol art its baked id labels.
2. **`?debug=layout` does not survive a navigation.** Re-confirmed; the 21 regions were read by
   hard-loading the URL.
3. **The ten-lap tables' canvas pixel hash measures a cleared framebuffer.** Remedy available since
   step 13; taking it is still the owner's.
4. **Both `.fnt` files declare `info face="Poppins"`, so they collide in Pixi's font cache.**
5. **The Pixi bar does not clip the profile ring's 1px overhang; the DOM bar does.** The argument
   that deferred it changed at step 13; still the owner's call.
6. **Pixi 8.20.1's `BitmapText` bounds are displaced upward.** A note for step 21.
7. **The grid will have two sources of truth** — `config.json` and §12.5's manifest, which still
   does not exist. `gameId` is stated in four places.
8. **`tools/math-validate` is not typechecked by `pnpm -r build`**, and is not importable as a
   function. Unchanged — the startup gate still spawns it as a command.
9. **Two documentation defects in the payline provenance.**
10. **"Twenty of the real paylines jump two rows" is twenty-two.**
11. **`ARCHITECTURE.md` §12.2's worked `lineWin` example is internally inconsistent** (`line: 7`
    with `cells: [[0,1],[1,1],[2,1]]`).
12. **`tools/assetgen/mock.py`'s `win_cells` highlights three different symbols.**
13. **`ERRATA` §6.2's 28× / 45× / 2,250× are rev 2's flat-formula figures.**
14. **The startup gate does not survive deployment** — step 24 needs a deploy-time equivalent. Now
    also true of the §8.7 gate and the crash flag, which are env vars a deployment must set or
    omit deliberately.
15. **The platform proxy has no upstream timeout** — now true of TWO routes. `/spin` is the one
    that matters: a slot service that accepts a connection and never answers leaves the round OPEN
    and the caller hanging. Belongs with step 23's 8-second spin timeout.

**NEW THIS STEP:**

16. **`ARCHITECTURE.md` §7.4's sequence diagram labels the platform→slot leg
    `spin { reelset, paytable, paylines, totalBet }`**, which would have the platform send the
    game's maths and the bet in coins. It contradicts §5's `M -.->|read at load| S`, step 11's
    build, and `eslint.config.js`'s deny-by-default. The coherent reading was taken and the
    consequence — the debit follows the upstream call — is argued in §1a. **The owner's to
    resolve**, since ARCHITECTURE is his.
17. **Two concurrent spins from one session with DIFFERENT `clientRoundId`s can race the wallet.**
    The balance check and the debit are two calls, so both can pass the check. It fails **loudly**
    rather than silently — the wallet's `#move` throws on a change that would go negative, which
    surfaces as a 500 with a logged wallet error — and it is unreachable through the intended
    client, because §10's FSM sends one spin at a time (step 17). Not fixed here: the fix is either
    per-session serialisation or a check-and-debit in one repository call, and both are changes to
    step 04's `WalletRepository` shape.
18. **Step 10's and step 11's 340,000 for `[25,23,26,19,18]` is a THREE-PAYLINE figure**, not what
    the machine pays. The real answer over all fifty is **940,000**. Neither step is wrong about
    what it measured; the number is quotable out of context and was quoted out of context in this
    step's own brief. Worth a line in those step docs.
19. **A recorded seed does not pin the maths it was rolled against.** Reproducing a round needs the
    seed *and* the math files of the day. A `mathsFingerprint` on the round record would close it;
    that is step 24's golden-hash territory and was deliberately not pre-solved here.
20. **The settle-before-send recovery cannot be demonstrated across a real process death in part
    1**, because storage is in memory (§9.4) and the process takes the session and the round record
    with it. Both halves were proved separately (test D). **Step 23's done-when — *"killing the
    service mid-spin and restarting it resolves correctly both ways"* — will meet the same wall**,
    and it is better known now than discovered then. It closes at step 28.
21. **The placeholder paytable pays back more than it takes.** A 50,000,000 session finished a
    25-spin run at the top bet level on 306,000,000. Step 09 already recorded the magnitudes as
    placeholders ("structure is a ruling, magnitudes are placeholders"); this is the first time
    anything has *observed* the consequence. Quantifying it is step 24's and phase 2's, not this
    step's.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

**No browser.** Two terminals and `curl`.

```bash
pnpm -r build && pnpm platform
```

```bash
pnpm slot
```

Then a third for the `curl`s. **Stop the services with `lsof -ti:4000,4100 | xargs kill` when you
are done.**

### 1 · Open a session and spin

```bash
S=$(curl -s -X POST localhost:4000/session/open | python3 -c 'import sys,json;print(json.load(sys.stdin)["sessionId"])'); echo $S
```

```bash
curl -s -X POST localhost:4000/slot/dragon-run/spin -H "x-session-id: $S" -H 'Content-Type: application/json' -d '{"schemaVersion":1,"clientRoundId":"try-1","betLevel":2}' | python3 -m json.tool
```

### 2 · Send it again. Exactly the same bytes, and the balance does not move.

```bash
curl -s -X POST localhost:4000/slot/dragon-run/spin -H "x-session-id: $S" -H 'Content-Type: application/json' -d '{"schemaVersion":1,"clientRoundId":"try-1","betLevel":2}' | python3 -m json.tool
```

### 3 · Ask what happened to that round

```bash
curl -s "localhost:4000/round?clientRoundId=try-1" -H "x-session-id: $S" | python3 -m json.tool
```

### 4 · Force a spin — and watch it be refused first

```bash
curl -s -X POST localhost:4000/slot/dragon-run/spin -H "x-session-id: $S" -H 'Content-Type: application/json' -d '{"schemaVersion":1,"clientRoundId":"forced-1","betLevel":2,"forcedOffsets":[25,23,26,19,18]}' | python3 -m json.tool
```

Then restart the slot service with the gate open and send it again:

```bash
pnpm slot:debug
```

You should get **940,000** and the nine lines in test A.

### 5 · Crash it between settling and sending

```bash
cd services/platform && PLATFORM_CRASH_AFTER_SETTLE=1 node dist/index.js
```

Open a fresh session against it, spin, and watch `curl` get nothing while the log says the round is
SETTLED. **Then note what you cannot do next** — the process is gone and so is the record (debt
item 20). To see the recovery work, use a lost *reply* instead of a dead process: the harness
script for that is described in test D1.

### THINGS WORTH TRYING TO BREAK

| try this | what should happen |
|---|---|
| Two `curl`s with the same `clientRoundId`, `&` on both | Identical bytes, one debit. |
| Twenty of them in a loop with `&` | Same. Check the balance moved once. |
| A `clientRoundId` from a **different** session | A fresh spin of your own; the other session untouched. |
| `"betLevel": 99`, `"betLevel": 1.5`, `"betLevel": "2"` | 400, each with its own sentence. |
| `"schemaVersion": 2` | 400 naming both numbers. |
| `forcedOffsets: [0,0,0,0,30]` with the gate open | 400 naming **reel 5** and its own `n`. |
| `forcedOffsets` with the gate shut | 400 saying the gate is shut and how to open it — and the id still usable afterwards. |
| Kill the slot service, then spin | 502 naming `pnpm slot`, round released, id reusable. |
| Spin at `"betLevel": 5` until the wallet runs out | …it probably won't (debt item 21). Patch `STARTING_BANKROLL` down to see the 402. |
| Add a bet level of `4000000000000` to `betLevels.json` and run `pnpm slot` | It refuses to start, naming §9.3's ceiling. **Revert the file.** |
| `GET /round?clientRoundId=a&clientRoundId=b` | 400 — a repeated parameter is not an id. |
| A 1 MB request body | 413. |

---

## NOT DONE HERE

No client changes at all. No `SpinSource`, no `HttpSpinSource`, no spin button — **step 15**. No
reels jumping to the offsets, no motion, no blur sheet (15, 16). No state machine (17). No win
overlay or payline rendering (19). No rollup, counters or `fitText` (21). No bet stepper UI — the
bet level arrives in the request (22). No retry, no reconnect, no spin timeout, **no upstream
timeout** — step 23 owns timeout policy and debt item 15 stays parked there. No autoplay. No golden
hash, no RTP, no simulation (24, phase 2). No `games/dragon-run/manifest.json`. No edits to the
math JSON or the asset manifests. `ARCHITECTURE.md`, `ERRATA-design-brief.md`, `docs/ART-BRIEF.md`
and `CLAUDE.md` untouched — the debt list is now twenty-one items and it is the owner's.
