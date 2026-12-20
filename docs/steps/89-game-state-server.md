# Step 89 — The game-state storage of ARCHITECTURE §19, server side (PL-1, plan item B)

**What this step did.** It built the platform's half of ARCHITECTURE §19 (as revised in step 78).
- **One row per (player, game):**
  - the game's OPAQUE state, which only that game's slot service writes and reads;
  - the next round's money facts: paid or free and, when free, the LOCKED bet.
- **`slot.state`:** a new read on HTTP and the socket, which the client will ask on entering a game
  (step 90).
- **A spin that obeys the row:**
  - decided before the slot-service call;
  - re-checked under the locks at settlement;
  - a FREE round takes no debit and no XP;
  - the row moves in the same transaction as the wallet and the round.

**No feature and no game is named anywhere in platform code.** Synth Run never writes a row, so for
it nothing changes. **Not built here:** any Viking Raid code (its service is the backend's, after gate
2), the client (step 90), any release. Nothing is committed or deployed.

**Why:** the owner's plan item B (PL-1), side by side with VR-2. Viking Raid's free games need a place
on the server to live. The owner ruled that it is the platform's generic, opaque storage, never a
platform feature (A77-1).

**Interrupted once.** The session hit its usage limit partway through. A `docs/decisions.md` line
recorded exactly what was built at that point. The owner then said "Finish step 89", and the step was
finished in the same session.

---

## 1 · What was built, against §19 section by section

| §19 | built | where |
|---|---|---|
| **§19.1 the table** | migration `009_game_state.sql`: `game_state` exactly as specified (opaque `json` state, `next_round`, the locked level and bet, `last_round_id` as the version with a foreign key to `rounds`, timestamps, and the CHECKs `game_state_lock`, `game_state_times`, `game_id <> ''` and the two ranges); `rounds.free boolean NOT NULL DEFAULT false`. No ceiling, no expiry. The in-memory repository has the same shape, and `checkGameStateRow` is its copy of the CHECKs | `services/platform/src/storage/migrations/009_game_state.sql`, `storage/*Repository.ts` |
| **§19.2 `slot.state`** | `GET /slot/:gameId/state` and the frame `slot.state` give `{ schemaVersion, gameId, state, nextRound }`, or `state: null, nextRound: paid` when there is no row. 401 with no session or an unknown one (`account_deleted` when that is why), 404 for a game with no slot service, 400 for a frame with no gameId. A plain read: no lock, and the slot service is never called | `slot/stateQuery.ts`, `answers.ts`, `index.ts`, `socket.ts` |
| **§19.3 the spin** | **1** reserve: unchanged. **2** decide, without a lock: read the row and note its version. A free next round makes this round FREE at the locked level, and the client's `betLevel` is ignored (A77-3). **3** call the service with `free: true` and `state` **only when they have a value**. **4** check the declaration (`checkDeclaration`): a well-formed `next`; a free round played at exactly the locked bet; a state of at most 16,384 bytes; anything else is a 502 and the round is released. **5** settle in one transaction, in the order players → game_state → wallets: the retired check; **the re-check** (`stateChanged` → released, 409, "ask slot.state"); the level gate, unchanged; FREE = no debit (so never a 402) with the win credited, no debit entry, no XP; the round row with `free` and the locked level and bet; then the row is upserted (a state or a free next was declared), reset (it exists and nothing was declared) or left alone (no row and nothing declared: Synth Run) | `slot/spinProxy.ts`, `storage/*Repository.ts` |
| **§19.4 the fields** | `NextRound`, `NEXT_ROUND_PAID`, `SlotStateResponse`, the `slot.state` frame; `SlotSpinRequest.free?` and `state?`; `SlotSpinOutcome.state?` and `next?`; `SpinResult.free?`, `state?` and `nextRound?`. All optional; `SCHEMA_VERSION` not raised | `packages/contracts/src/index.ts` |
| **§19.5 recovery** | a settled id replays its stored result, which carries `state` and `nextRound`; `GET /round` returns that result too. Proved in tests and live | unchanged code paths, new payload |

**Two readings, both recorded (decisions.md):**
1. **`SpinResult`'s three fields are OPTIONAL in the type.** §19.4 says "REQUIRED in the type". The
   owner's instruction for this run says "All additions are optional". The code agrees with the owner:
   a round settled before step 89 is replayed byte for byte from its stored text, which has none of
   the three, so a required type would lie about real payloads. The new platform always SENDS them, so
   for every new round the wire is what §19.4 describes.
2. **The state-size limit is 16,384 bytes** (`GAME_STATE_MAX_BYTES` in `config.ts`). The owner's Q2
   answer was "yes, the value chosen at the build step". Viking Raid's designed state is about 150
   bytes (the backend's VR-2 review), whatever the feature's length.

**Not changed, and why:**
- **The level gate still applies to a free round**, as §19.3 step 5.3 says. Under "a ladder only
  grows" a free round's locked level was open when it was triggered, so the gate cannot refuse it
  today. Whether it should be skipped is **Q54**.
- **A "free-spins entry" of `{}` is the game's business.** The platform stores and returns whatever
  state a service sends; `{}` is a state and is kept as one (tested). `null` still means "this game
  holds no state", so Synth Run's answers are unchanged. Where the owner's entry lives is **Q51**.
  §19 already passes a game's events through unchanged, so the owner's Q4 ("no separate events")
  needs nothing from the platform.

## 2 · The proofs

**`test/gameState.test.ts`: 14 tests, in memory, a fake slot service:**
- a service sending none of the new fields;
- a declared free round stored, answered and played;
- the row reset;
- the check-twice 409;
- two tabs with no row;
- recovery;
- four refused declarations;
- a free round at the wrong bet;
- a free round with an empty wallet;
- the 401s and 404 of `slot.state`;
- the CHECK copy.

**14 / 14 pass.**

**`test/gameStatePg.test.ts`: 5 tests, a REAL Postgres.** It runs only with `RFS_TEST_DATABASE_URL`;
otherwise each test is skipped, by name. Against a throwaway `postgres:17` container:
- 009 is applied;
- a paid Synth Run-like round writes `free = false`, a debit entry and no row;
- a free round writes `free = true` at the locked level and bet, a credit and **no debit entry**, and
  the ledger trigger still balances;
- the 409 under the real row lock, with nothing written for the stale round;
- **every impossible row refused by the database itself**: `game_state_lock` (free without a bet,
  paid with one), the two ranges, `next_round`, `game_state_times`, `game_id <> ''`, the foreign keys
  to `rounds` and `players`, the primary key.

**5 / 5 pass.**

**Each test shown able to fail.** One thing was broken at a time in the BUILT output (`dist/`, never
the source), then the file was restored byte for byte and rebuilt:

```
FAILS  in-memory re-check removed                         → CHECK TWICE
FAILS  a free round debited anyway (in-memory)            → the free round; a free round with an empty wallet
FAILS  the row never reset when nothing is declared       → the reset; (and the empty-wallet test)
FAILS  migration 009's in-memory CHECK copy neutered      → the CHECK copy
FAILS  the client's bet used on a free round              → the free round
FAILS  free/state always sent (Synth Run request changed) → "a service that sends NONE of the new fields"
FAILS  XP awarded on a free round                         → the free round
FAILS  the declaration never checked                      → 5 tests (the four refusals, the wrong bet)
FAILS  the 409 answered as a 200-less 402                 → CHECK TWICE
FAILS  slot.state: no 404 for an unknown game             → the 401s and 404
FAILS  Postgres re-check removed                          → CHECK TWICE under the real row lock
FAILS  Postgres: a debit entry written on a free round    → the free round (Postgres)
FAILS  Postgres: rounds.free never written                → the free round (Postgres)
every break was caught
```

The database's constraints, too: a database migrated with a copy of 009 **without
`game_state_lock`** fails the constraint test (`not ok 5`).

**The upgrade path.** A fresh database was migrated with **migrations 001–008 exactly as committed
at `HEAD`**, by the platform's own `migrate()`. The new platform, opened on it, applied only 009:
`migration 009 · game_state   a new, empty table: no player has a state in any game yet; 0 existing
round(s) recorded as paid (free = false), which they all were`. That database had no rounds.
`ADD COLUMN … DEFAULT false` fills existing rows by definition; that part is reasoned, not shown.

**Compatibility, live, as step 64 did:**
- **Synth Run's real slot service, unchanged** (`pnpm slot`), behind **the new platform on Postgres**
  (a fresh database; all nine migrations applied at boot):
  - `slot.state` → `{ state: null, nextRound: { kind: 'paid' } }`;
  - 6 spins at 100,000, each with the right debit, win and XP, and `free: false, state: null,
    nextRound: paid`;
  - a replay of spin 3 returns the same round, and `/round` carries `nextRound: paid`;
  - afterwards: **0 `game_state` rows; 6 rounds, 0 free, 6 debit entries.**
  - The socket frame answered the same: 200 / 404 / 400.
- **An old client against the new platform.** Today's client (step 90 has not changed it) in the
  browser:
  - the lobby, Synth Run, four spins: balance 49,670,000 on screen = the database's wallet, 4 rounds,
    0 free;
  - no console error;
  - it never asked `slot.state` (the platform logged only the scripted calls).
- **Synth Run's golden:** see the checks below. No file of Synth Run's, the engine or the slot
  service changed, so its Lambda needs no redeploy (A77-8).

## 3 · The checks

| check | result |
|---|---|
| `pnpm -r build` | exit 0 |
| `pnpm lint` | exit 0 (chars, covers, ownership: 681 files, 6 owners; eslint) |
| `pnpm test` (with `RFS_TEST_DATABASE_URL` set to the throwaway database, so the Postgres tests RAN) | **196 pass, 0 fail, 0 skipped**: contracts 7 · math-engine 59 · **platform 30** (11 before + 14 + 5) · client 36 · Synth Run service 18 · simulator 46. Without the variable the platform's 5 Postgres tests are skipped by name |
| `pnpm math:validate` | 2 folders: Synth Run 36 rules, Viking Raid 46, all pass |
| `pnpm golden` | spin `bfa6abac…b382` **same**, maths `4c1d4ed8…452c` **same** |
| Synth Run, the engine | `git diff` empty under `games/synth-run` and `packages/math-engine` |
| line endings | no file `w/mixed` |
| secrets | none (a scan of every changed file for keys, private keys and database URLs with real passwords; the tests use only the local `compose.yaml` default) |

The throwaway database (`rfs89-pg`, `postgres:17` on `127.0.0.1:55432`) was the lead's, started
for this step and stopped at its end.

## 4 · Files

| file | new / changed, and why |
|---|---|
| `packages/contracts/src/index.ts` | **changed**: `NextRound`, `NEXT_ROUND_PAID`, `SlotStateResponse`, the `slot.state` frame, the optional fields of §19.4. One vocabulary for the platform and the client |
| `services/platform/src/storage/migrations/009_game_state.sql` | **new**: §19.1's table and `rounds.free`. A migration, because Postgres is where every money fact lives (S2) |
| `services/platform/src/storage/Repository.ts` | **changed**: `GameStateSettlement` (what a settlement needs), `GameStateRow`, `GameStateRepository` (read only: only `settle` writes a row), `refused: 'stateChanged'`, `Storage.gameStates`. Without them the row could not move in the round's own transaction |
| `services/platform/src/storage/InMemoryRepository.ts` | **changed**: the same, as a Map, with `checkGameStateRow` as the CHECKs' copy (step 28's rule: the in-memory storage has the same shape and checks) |
| `services/platform/src/storage/PostgresRepository.ts` | **changed**: the row locked second and re-checked; a free round with no debit and no debit entry; `rounds.free`; the upsert or reset; `game_state` among the tables required at boot |
| `services/platform/src/slot/spinProxy.ts` | **changed**: the decision, `checkDeclaration`, the settlement's `gameState`, the 409, the logs (`FREE`, `next round FREE at …`, `state stored`, never the state's contents) |
| `services/platform/src/slot/stateQuery.ts` | **new**: `slot.state`. A file of its own beside `roundQuery.ts`: a plain read, kept apart from the file that moves money |
| `services/platform/src/answers.ts`, `index.ts`, `socket.ts` | **changed**: `answerSlotState`, the HTTP route (and the 404's route list), the frame (and the `TYPES` list) |
| `services/platform/src/config.ts` | **changed**: `GAME_STATE_MAX_BYTES = 16_384` (Q2) |
| `services/platform/test/gameState.test.ts` | **new**: 14 tests, in memory |
| `services/platform/test/gameStatePg.test.ts` | **new**: 5 tests on a real Postgres, skipped without `RFS_TEST_DATABASE_URL` |
| `ARCHITECTURE.md` | **changed**: one dated note at the top of §19: built, the two readings, and what is still to revise (Q51, Q54) |
| `docs/steps/89-game-state-server.md`, `docs/decisions.md`, `CLAUDE.md` | this record, the lines, the current-step line |

## 5 · The release note (for later; nothing is released in this run)

1. **No Lambda change.** Synth Run's live Lambda sends none of the new fields, so every round stays
   paid (A77-8).
2. **The platform, with migration 009.** At boot it applies 009 in one transaction. The old platform
   process keeps serving until the switch, because 009 is additive. **But an OLD platform RESTARTED
   against the migrated database refuses to start** (`migrate.ts`: "the database records 009, which
   this checkout has no file for"). Release the new platform before anything could restart an old
   one, and do not roll back by redeploying old code; roll forward instead.
3. **The client** (step 90) after the platform. In the other order, the new client's `slot.state`
   would meet the old platform's 404, which step 90 reads as "no state, next round paid" (C77-21).
   That works, but it logs a warning on every entry.
4. Viking Raid is not in `SLOT_SERVICES` or the catalog, and will not be until its own release
   (§19.8).

## 6 · What the owner runs, and tries to break

| run | expect |
|---|---|
| `pnpm --filter @rfs/platform test` | the 14 game-state tests pass; the 5 Postgres tests are listed `# SKIP set RFS_TEST_DATABASE_URL …` |
| `docker run -d --rm --name rfs89 -e POSTGRES_USER=rfs -e POSTGRES_DB=rfs -e POSTGRES_PASSWORD=x -p 127.0.0.1:55432:5432 postgres:17`, then in `services/platform`: `$env:RFS_TEST_DATABASE_URL="postgres://rfs:x@127.0.0.1:55432/rfs"; node --experimental-strip-types --test test/gameStatePg.test.ts` | 5 / 5 pass. Afterwards `docker stop rfs89` |
| `pnpm slot` and `pnpm platform`, then `curl -H "x-session-id: <your session>" http://localhost:4000/slot/synth-run/state` | `{"schemaVersion":1,"gameId":"synth-run","state":null,"nextRound":{"kind":"paid"}}` |
| play Synth Run in the browser (`pnpm dev`) | exactly as before; every spin paid |
| **break it:** in `spinProxy.ts`, change `const xpGained = free ? 0 : …` to `xpFor(outcome.totalBet)`, then `pnpm --filter @rfs/platform test` | "a declared FREE next round …" FAILS (XP on a free round). Put it back |
| **break it:** in `009_game_state.sql` delete the `game_state_lock` constraint, on a FRESH database, then run the Postgres tests | test 5 FAILS: the database accepts a free round with no bet. Put it back |
| **break it:** in `InMemoryRepository.ts` make the re-check `false` | "CHECK TWICE" FAILS: tab A settles from a stale state |
