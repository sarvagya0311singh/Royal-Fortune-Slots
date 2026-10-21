# Step 28 — Persistence

**§14 row 28:** *"A real database behind the existing `Repository` interfaces. Sessions, rounds,
balances survive a restart."* Done-whens, as the owner scoped them:

1. ***"Swapping the implementation changes no calling code."*** **Met** (test A: zero diff in every
   caller; test B: the same suite through both implementations, identical in every row but process death).
2. ***(from row 23) "Killing the platform mid-spin and restarting it resolves correctly both ways."***
   **Met, through `SIGKILL` every time.**
   - **Settled before the crash:** after the restart, a retry of the same `clientRoundId` got the
     **recorded** result back, byte for byte (1,113 of 1,113). The wallet shows **one** debit row and
     **one** credit row, and the round has one record (test C).
   - **Never settled:** nine kills inside the settlement transaction, at three different statements,
     wrote nothing: no round, no debit, wallet untouched. The client is told `UNKNOWN`, and a late copy
     is refused 409 (tests D, F).
   - **Step 27's lie cannot recur:** a round that settled before a crash is found, `SETTLED`, by the
     real client after the restart, and played (test D).
3. ***(from row 27) "Killing the server mid-spin and reconnecting leaves the balance exactly
   right."*** **DEFERRED BY THE OWNER TO STEP 29, and not built toward.** Over the socket, every
   reconnect is still a new session at the starting bankroll (test J). **Debts 68 and 71 stay open,
   owned by step 29**, re-stated here rather than let pass.

**The owner's four rulings, taken after the reports** (§1):
- an **implicit unit of work** inside the Postgres implementation, so no calling code changes;
- an OPEN round lives in the process only;
- a fence lives while the session that wrote it does;
- Postgres 17 via Homebrew.

**ARCHITECTURE.md was not edited.** §14 row 28 is the **fourth** edit owed to the maintenance session
(§5).

**Not built here:**
- no player identity, persistent bankroll, wallet that outlives a session, or real bet ladder
  (step 29);
- no Docker Compose (step 30), no phase 2;
- no migration framework, ORM, caching layer or read replicas;
- `InMemoryRepository` is not deleted;
- no new rows in either machine's table, and no `Graphics` art;
- no edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON, the golden record or
  the asset manifests;
- debts 45, 52, 53, 56, 57–65, 67, 70 and 72–75 untouched.

---

## 0 · THE FIVE REPORTS, BEFORE ANY CODE

### (a) Are the `Repository` methods already async? **Yes, all 13.**

```
SessionRepository  create(): Promise<Session>
                   find(id: string): Promise<Session | undefined>
                   release(id: string): Promise<void>
WalletRepository   open(sessionId: string, opening: Coins): Promise<Coins>
                   balance(sessionId: string): Promise<Coins | undefined>
                   credit(sessionId: string, amount: Coins): Promise<Coins>
                   debit(sessionId: string, amount: Coins): Promise<Coins>
                   close(sessionId: string): Promise<void>
RoundRepository    reserve(round: NewRound): Promise<RoundReservation>
                   find(sessionId: string, clientRoundId: string): Promise<RoundRecord | undefined>
                   settle(sessionId: string, clientRoundId: string, settlement: RoundSettlement): Promise<RoundRecord>
                   release(sessionId: string, clientRoundId: string): Promise<void>
                   fence(askingSessionId: string, clientRoundId: string): Promise<RoundFinding>
```

A database fits behind these signatures; step 04's bet on `async` paid. **But the report found a
second problem of the same shape, one level down: granularity.** `spinProxy.ts` settles a round in
four calls:

```
wallets.balance(s)                    → the 402 check
wallets.debit(s, bet)                 → balanceAfterBet
wallets.credit(s, win)                → balance
rounds.settle(s, id, {…, result})     ← the result embeds both balances
```

As four transactions, a `kill -9` between `debit` and `settle` would leave money moved and no settled
round. **Ruling 2 (one transaction) and done-when 1 (no calling code changes) could not both hold as
written.** That was raised for the owner before a line was written; ruling Q1 (§1) resolved it.

Also: `createStorage()` is called **synchronously** by `src/index.ts`, which is on the zero-diff
list, while opening Postgres is asynchronous. Resolved inside `storage/` with a top-level `await`.

### (b) Every caller outside `src/storage/` — test A's zero-diff set

| file | calls |
|---|---|
| `src/index.ts` | `createStorage()` |
| `src/answers.ts` | `sessions.create`, `wallets.open` |
| `src/slot/spinProxy.ts` | `sessions.find`, `rounds.reserve`, `rounds.release`, `wallets.balance`, `wallets.debit`, `wallets.credit`, `rounds.settle` |
| `src/slot/roundQuery.ts` | `sessions.find`, `wallets.balance`, `rounds.fence` |
| `src/slot/configProxy.ts` | `sessions.find`, `wallets.balance` |
| `src/wallet/balanceQuery.ts` | `sessions.find`, `wallets.balance` |
| `src/socket.ts` | `sessions.release`, `wallets.close` |

### (c) What step 26's `release` and `close` should mean when rows are durable

**Marks, not deletes.**
- `sessions.release` sets `released_at`, and `find` stops answering: the same 401 the in-memory
  delete gives.
- `wallets.close` sets `closed_at`, and `balance` stops answering; the last balance stays on the row.
- Round rows keep their reference to the session, so **step 27's cross-session read still finds a
  released session's round.** Losing that row is what made `UNKNOWN` lie at step 27.
- **A side effect worth having:** debt 71's lost win is now a number on a row someone can read
  (`psql`), though no API reads it.

**Found while answering it:** a `kill -9` never runs the socket's close handler. The sessions bound at
the moment of a crash are therefore never released, and their wallets stay open (measured, test D).

### (d) Debt 55's rule — the fence's lifetime

**My proposal was a time window:** 24 hours, about 100× the slowest plausible late copy of a request
(TCP gives up after ~15 minutes), swept by storage. I argued against "expire with the session":
- since step 27 the fence is global and written by the ASKING session, and the session that minted
  the id is unknown;
- over HTTP, sessions never end.

**The owner ruled for the session** (Q3): *"the data should be kept till the session is there. Once
the session is completed, we should remove the data."* Built as: **a fence lives while the session
that wrote it does, and is deleted in the same transaction that releases that session.** "The data" is
read as the fences only. Round records and released sessions are the ledger, and the step brief itself
says a released session's rows must not vanish. The two residuals my argument named are recorded as
debt 78, not hidden.

### (e) The dependency, and the one line that brings Postgres up

- **`pg` 8.23.1** (node-postgres, published 2026-09-30) and **`@types/pg` 8.23.1** (dev), both pinned
  exactly, as step 25 pinned `ws`.
- About **0.5 MB unpacked across 13 small pure-JavaScript packages** (`pg-pool`, `pg-protocol`,
  `pg-types`, …). `pg-native` is an optional peer and is not installed. No native code.
- **It replaces nothing:** the in-memory `Map`s stay (ruling 1).
- **This machine had no Docker and no Postgres**, but it has Homebrew. The owner approved installing
  Postgres 17 with it. The one line:

```bash
brew install postgresql@17 && brew services start postgresql@17 && /opt/homebrew/opt/postgresql@17/bin/createdb rfs
```

With Docker instead:

```bash
docker run -d --name rfs-pg -p 5432:5432 -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=rfs postgres:17
```

Row 30's Compose replaces both.

---

## 1 · THE RULINGS

### The owner's four answers, after the reports

| # | question | the answer | what I had recommended |
|---|---|---|---|
| Q1 | Settlement is four calls; one transaction, or no calling-code change? | **An implicit unit of work inside the Postgres implementation**; no calling code changes | widening `settle` to carry the money (one interface correction before the swap) |
| Q2 | Where does an OPEN round live? | **In the process only**; only SETTLED rounds and fences are rows | the same |
| Q3 | How long does a fence live? | **While the session that wrote it does** | 24 hours |
| Q4 | May I install Postgres? | **Yes, via Homebrew** | the same |

### Ruling 1 · the in-memory implementation stays; one env var chooses

- **`DATABASE_URL` set → Postgres; unset → memory.** The boot line says which, and what it found:

```
[platform] boot   storage: postgres postgres://localhost/rfs · schema applied · found 55 session(s) (14 not released), 5 settled round(s), 1 fence(s) — they survived the last process
[platform] boot   storage: IN MEMORY (DATABASE_URL is not set) — nothing survives a restart: sessions, wallets, rounds and fences die with the process
```

- **A set but unreachable database is a refusal to start, never a fall back to memory.** A platform
  that silently forgot every round while its operator believed it durable would be worse than either.

### Ruling 2 · the database enforces "exactly once"; the code stops promising it

**How Q1 is built.** Rounds are serialised per session in the process.
- While a session has a round OPEN, `wallets.debit` and `wallets.credit` add to that round's
  **pending** money instead of writing, and `wallets.balance` includes it.
- `rounds.settle` writes the round, its ledger entries and the wallet's new balance in **one
  transaction**.
- `rounds.release` discards the pending money.

So a crash before COMMIT leaves nothing at all.

**The assumption, said plainly (debt 76):** every wallet move made while a round is open belongs to
that round. That is true today, because `spinProxy.ts` is the only caller that moves money. A wallet
move with no round open is refused, because the schema has nowhere to put money no round moved.

**Which constraint carries which guarantee** (each one refusing, test E):

| constraint | the guarantee |
|---|---|
| `rounds_once` UNIQUE (session_id, client_round_id) | a round is settled at most once: the idempotency key, as a constraint |
| `wallet_entries_once` PRIMARY KEY (round_id, kind) | a round debits at most once and credits at most once |
| `wallet_entries_round` FOREIGN KEY (round_id, session_id) → rounds, DEFERRABLE INITIALLY DEFERRED | no coin moves without its round existing by the end of the SAME transaction |
| `wallet_matches_ledger` (deferred constraint trigger) | a wallet's balance equals its opening plus its ledger at COMMIT; a raw `UPDATE wallets` is refused |
| `wallets_no_overdraft` CHECK (balance >= 0) | no balance below zero |
| `ledger_is_append_only` (triggers) | a settled round and its entries are never edited or deleted |
| `fenced_xor_settled` (triggers, under an advisory lock) | an id answered `UNKNOWN` is never settled, and a settled id is never fenced |

**Money moves as ledger entries that name their round.** "A debit without its round" is therefore a
missing foreign key, not a convention.

### Ruling 3 · the crash test is `kill -9`

**Every process death in this step is SIGKILL:**

| test | how the signal was sent |
|---|---|
| C, and D through the client | `PLATFORM_CRASH_AFTER_SETTLE=1` (step 14's seam, between settle and send) calls `process.exit(70)`, which is a polite exit. A **scratch preload** (`node --import sigkill-exit.mjs`) turns exactly that call into `process.kill(process.pid, 'SIGKILL')`. Logged: `[sigkill-exit] process.exit(70) at the crash seam → kill -9 7803 (SIGKILL)`. |
| D and F (in the transaction) | `kill -9 <pid>` from outside. The platform's exit status, read by `wait`: **137** (128 + 9) every time. |

### Ruling 4 · one schema file, not a migration framework

- `src/storage/schema.sql` is applied at startup in one transaction under an advisory lock, and every
  statement is idempotent.
- Afterwards all five tables must exist, or the platform refuses to start.
- The framework arrives with the second schema change (step 29's), designed against two real
  migrations.

---

## 2 · THE SCHEMA, AND WHY EACH CONSTRAINT EXISTS

Five tables. The full file is [`services/platform/src/storage/schema.sql`](../../services/platform/src/storage/schema.sql).

| table | holds | why it is shaped this way |
|---|---|---|
| `sessions` | id, opened_at, **released_at** | released = marked, never deleted (report (c)) |
| `wallets` | session_id, **opening**, balance, closed_at | `opening` is what the ledger check adds to; a closed wallet keeps its last balance |
| `rounds` | SETTLED rounds only, `result` as **JSON** | OPEN lives in the process (Q2). JSON, not JSONB, because JSONB reorders keys and the replay must be the bytes that were sent. `rounds_once` is the idempotency key. |
| `wallet_entries` | (round_id, kind) → amount | the ledger: every coin that moves names its round |
| `fences` | client_round_id, **asking_session_id**, fenced_at | the step-23 fence, keyed by the id (step 27), deleted with the session that wrote it (Q3) |

Money is BIGINT whole coins (§9.1). `pg` hands BIGINT back as a string; it is parsed to a Number and
refused past MAX_SAFE_INTEGER, the same standard as §9.3's ceiling. Times are BIGINT epoch
milliseconds, the unit `RoundRecord` already used.

---

## 3 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `services/platform/src/storage/PostgresRepository.ts` | **The second implementation of the three repositories.** **Today:** sessions, wallets, settled rounds and fences as rows. The unit of work (pending money per open round, one round per session at a time, settled in one transaction). OPEN rounds in the process. A per-id lock so `reserve` and `fence` never interleave. Release-as-mark, and fences deleted with their session. `openPostgresStorage` connects, applies the schema, checks it and describes what it found. **Later:** step 29's schema change happens behind it. **Why its own file:** `storage/index.ts` names concrete classes and nothing else may; one file per implementation is step 04's shape. |
| `services/platform/src/storage/schema.sql` | **The schema, one idempotent file** (ruling 4). **Today:** five tables and seven named constraints, each carrying one guarantee. **Later:** the first migration's "before". **Why a `.sql` file and not a string in TypeScript:** it is also what the owner can apply and read with `psql`. It is read from `src/` at runtime, since the platform always runs from the repo (§5.1: never a Lambda). |

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `services/platform/src/storage/index.ts` | Chooses on `DATABASE_URL` and opens Postgres with a **top-level `await`**, so `createStorage()` stays synchronous for `src/index.ts`. Refuses to start if the database cannot be opened. Exports `RoundFinding`. | `src/index.ts` would have had to change (done-when 1), or the platform would start before its storage existed. |
| `services/platform/src/storage/InMemoryRepository.ts` | Q3 for the in-memory column too: `#fenced` is a Map of id → the session that wrote it; `sessions.release` calls `forgetFencesOf` (wired in `createInMemoryStorage`), with the same log lines as Postgres. | The two columns would differ on debt 55, so test B could not be identical. |
| `services/platform/package.json` | `pg` 8.23.1 and `@types/pg` 8.23.1 (dev), pinned, with the `//dependencies` note extended. | — the dependency. |
| `pnpm-lock.yaml` | The 14 packages `pg` brings, and `@types/pg`. | — |

**Nothing outside `services/platform/src/storage/`, the manifest and the lockfile changed** (test A).

---

## 4 · ACCEPTANCE — raw output

**The harness (scratch, not committed, like steps 25–27):**
- **The stack:** Postgres 17.11 (Homebrew) with database `rfs`; the platform on :4000 (Postgres
  column: `DATABASE_URL=postgres://localhost/rfs`; memory column: unset); the slot service
  (`slot:debug`); `pnpm drop-proxy` on :4201; the client at :5173 through the proxy.
- **In-process scripts:** the SIGKILL preload (`sigkill-exit.mjs`); the in-transaction kill loop
  (`killwindow.sh`); a WebSocket session driver (`sessions.mjs`); the in-page harness (step 27's,
  extended).
- **The clock:** the Browser pane was hidden, so the reels were stepped by `motion.step` on an
  interval.

### A · DONE-WHEN 1 — THE ZERO DIFF

```
$ git diff --stat              (the whole step, new files included)
 docs/decisions.md                                  |  15 +
 docs/steps/28-persistence.md                       | 689 +++++++++++++++++++++
 pnpm-lock.yaml                                     | 122 +++++
 services/platform/package.json                     |   4 +-
 .../platform/src/storage/InMemoryRepository.ts     |  54 +-
 .../platform/src/storage/PostgresRepository.ts     | 559 +++++++++++++++++++++
 .../platform/src/storage/index.ts                  |  63 ++-
 .../platform/src/storage/schema.sql                | 172 +++++++
 8 files changed, 1661 insertions(+), 17 deletions(-)

$ git diff --stat -- src/index.ts src/answers.ts src/slot/spinProxy.ts src/slot/roundQuery.ts \
                     src/slot/configProxy.ts src/wallet/balanceQuery.ts src/socket.ts
(nothing)
$ git diff --stat -- client packages games tools
(nothing)
```

**Every file in report (b)'s caller list shows zero.** Nothing in the client, the contracts or the
maths moved.

### B · DONE-WHEN 1 — THE SAME SUITE, TWO COLUMNS

Both columns ran the same in-page harness against the same client (through `pnpm drop-proxy`), on a
platform started with `DATABASE_URL=postgres://localhost/rfs` (**POSTGRES**) or without it
(**MEMORY**). The drops are the proxy's (live platform); the process deaths are C, D and F.

| test | POSTGRES | MEMORY |
|---|---|---|
| **100 autospins**: presses / spins on the wire / settled | **100 / 100 / 100** (100 `rounds` rows · ledger 100 debits, 48 credits) | **100 / 100 / 100** (100 `SETTLED` lines) |
| start − Σ bets + Σ wins = server = client · difference | 50,000,000 − 2,000,000 + 14,980,000 = **62,980,000** = the wallet row = server = client · **0** | 50,000,000 − 2,000,000 + 9,340,000 = **57,340,000** = server = client · **0** |
| prediction after · round queries during | null · +0 | null · +0 |
| **step 27 A** — dropped mid-spin, settled; RECONNECT | `IDLE>SPIN_PRESSED>SPINNING · SPINNING>REQUEST_FAILED>ERROR · ERROR>RECOVER>RECOVERING · RECOVERING>RESULT_FOUND>STOPPING · STOPPING>REELS_LANDED>EVALUATING · EVALUATING>WINS_FOUND>PRESENTING` · asks during the drop 0 · after: `SETTLED` · notice `SESSION ENDED · ITS LAST SPIN WON 940,000 / TAP TO WATCH IT · NOT IN BALANCE 50,000,000` · stops 25,23,26,19,18 · box 940,000 · pill 50,000,000 = server · foreign true | identical, every field |
| **step 27 C** — nothing in flight | remounted · IDLE · round queries **0** · `NEW SESSION · LAST SEEN 50,000,000 · NOW 50,000,000` | identical |
| **step 27 E** — never reached the platform | `…RECOVERING>NO_ROUND>IDLE` · `NEVER REACHED IT / … BET NOT TAKEN · BALANCE 50,000,000` · offsets 5,4,7,6,2 before and after · box `YOUR BET WAS NOT TAKEN` · pill 50,000,000 = server | identical |
| **step 27 F** — STOPPING | kept false · IDLE · queries 0 · `LAST SEEN 50,000,000` · pill 49,980,000(prediction)→50,000,000 | identical |
| F — Stage A | kept false · IDLE · queries 0 · `LAST SEEN 50,920,000` · pill …→50,920,000→50,000,000 · presentation none | identical |
| F — Stage B | as Stage A · presentation none | identical |
| F — IDLE | kept false · IDLE · queries 0 · pill unchanged | identical |
| **step 27 G1** (the resume's answer swallowed by a second drop) | same screen · landings 1 · presentations 1 · box 940,000 · pill 50,000,000 · **the round's rows: 1 record, 1 debit, 1 credit** | same screen · landings 1 · presentations 1 · box 940,000 · pill 50,000,000 |
| **step 27 G2** (the second drop while the notice waits) | identical to G1 · rows 1 / 1 / 1 | identical to G1 |
| **settled round plays out late · unknown round returns the balance untouched** | = A and E above | = A and E above |
| **the five-minute idle expiry** (real config) | expired **300,012 ms** after the tap · close **4001** · `SESSION EXPIRED` · still PRESENTING / cycling · 207 Stage B changes in the wait | expired **300,057 ms** after the tap · close **4001** · `SESSION EXPIRED` · still PRESENTING / cycling · 152 Stage B changes |
| **the 30-second heartbeat** (`stopPonging`) | `DEAD … 30002 ms after the first unanswered ping` · client `CONNECTION LOST` (close 1011: the proxy's translation of the platform's terminate) | `DEAD … 30001 ms after the first unanswered ping` · identical |
| **7 × 11 matrix** · connection matrix | **77 / 13 / 64** · **24 / 8 / 16** | identical |
| triple-assertion fires | 0 | 0 |
| **step 19 A** | `777,777 (222,235)(590,607)(958,421)` | identical |
| **step 21 B** (99,999,999,999 · 10¹¹ · 10¹⁴ · 10¹⁵) | 20/164.688 · **19.08/169.931** · **15.17/169.951** · 13.98/169.944 | identical |
| **step 21 E** | 50,000,000 credit 0 ffffff · 56,570,000 credit 150 ffdb6d · 60,000,000 credit 0 (restarted) · 68,750,000 credit 250 ffd24a · 69,990,000 credit 450 fff1c7 · 70,000,000 none ffffff | identical |
| **STOP slam 1 / 2 / 3** | landsAt `1200 ×5`, grid 5,4,7,6,2 · `675 ×5`, spread 0 · FIRED "reel 1 has only 2 rows left to travel and the pool is 7 deep" | identical |
| **ten laps** (2, 4, 6, 8 drop and resume; 9 left while LOST; 10 left with the notice up) | every lap in `fsmL 3 connL 3 nodes 5 canvas 1`, out `connL 2 nodes 5 canvas 0 overlay hidden` · DB connections 1 → 0 | identical, every lap |
| **process death** (C, D, F) | the round survives: SETTLED round found and replayed; unsettled round absent and `UNKNOWN` | **the round dies with the process:** the same SIGKILL after a paid 940,000 win → HTTP session `401 unknown session`; over the socket `UNKNOWN` → `SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT / … BET NOT TAKEN` — **step 27's lie, exactly where the process-death rule said it lives** |

(`fsmL 3` is the machine's two subscribers plus the harness's own; step 26 measured 2 without it.)

**The differences, named rather than explained away:**
1. **Process death** (the last row). It is the purpose of the step, and the only difference the suite
   can see.
2. **The autospin totals differ** (62,980,000 vs 57,340,000). The spins are unforced (random); the
   invariants are N / N / N and difference 0, in both.
3. **Not exercised by the suite, but real:** two concurrent spins in ONE session run in parallel in
   memory and are serialised under Postgres (the unit of work, debt 76). The client never sends them.

**Everything else is identical in both columns.** Done-when 1 holds: swapping the implementation
changed no calling code, and the program above it cannot tell which is mounted until a process dies.

### C · DONE-WHEN 2 — THE SETTLED ROUND, THROUGH A REAL CRASH

Platform started with `PLATFORM_CRASH_AFTER_SETTLE=1` and the SIGKILL preload, over HTTP so that the
retry can carry the same session:

```
platform pid 7803 · session 6e3f61f5 · clientRoundId 07c5a005-e8e7-4ba2-9763-a947251957ae
[platform] round  [07c5a005] OPEN r_b777febc-… · dragon-run · level 2 · FORCED [25,23,26,19,18] · asking the slot service
[platform] wallet [07c5a005] debit 20,000 · 50,000,000 → 49,980,000
[platform] wallet [07c5a005] credit 940,000 · 49,980,000 → 50,920,000
[platform] round  [07c5a005] r_b777febc-… SETTLED · dragon-run · bet 20000 · win 940000 · stops [25,23,26,19,18] · FORCED …
[platform] PLATFORM_CRASH_AFTER_SETTLE=1 — EXITING between settle and send.
[sigkill-exit] process.exit(70) at the crash seam → kill -9 7803 (SIGKILL)
curl: HTTP 000, 0 bytes · curl exit 52 (empty reply) · pid 7803 is gone
```

Restarted (no crash flag):

```
[platform] boot   storage: postgres … found 2 session(s) (2 not released), 2 settled round(s), 0 fence(s) — they survived the last process
retry #1 (same session, same clientRoundId) → 200 · [platform] round [07c5a005] REPLAY of SETTLED r_b777febc-… · the stored payload, no roll, no debit
retry #2 → 200 · 1113 bytes
  schemaVersion    ==  1
  roundId          ==  "r_b777febc-59f5-4ddf-9de7-c6057084c4ff"
  reelStops        ==  [25, 23, 26, 19, 18]
  totalWin         ==  940000
  balanceAfterBet  ==  49980000
  balance          ==  50920000
  events           ==  [{"type": "lineWin", "line": 1, "symbol": "10", "count": 3, "mult": 2, "cells": …
  bytes identical to the stored row: True (1113 bytes)
the rows:  round records 1 · debits 1 · credits 1 · wallet balance 50,920,000 (opening 50,000,000)
GET /round (same session, after the restart) → SETTLED · sameSession true · balance 50,920,000
```

**Recorded result back, debited exactly once (read off the ledger rows, not a counter), one record.**

### D · DONE-WHEN 2 — THE ROUND THAT NEVER SETTLED, AND THE LIE THAT CANNOT RECUR

**Killed before COMMIT** (the last of test F's nine kills, `kill -9`, exit 137). The platform was
restarted, and the session that pressed the spin asked over HTTP (its session survived):

```
rows after the kill:  rounds 0 · entries 0 · wallet 50,000,000 (untouched) · orphan entries 0 · off-ledger wallets 0
GET /round → UNKNOWN · balance 50,000,000
[platform] round [6742f3e4] query → UNKNOWN · found in no session · the id is now FENCED in every session …
a late copy of that spin → 409 "round '6742f3e4-…' was declared UNKNOWN by a recovery query and is closed"
[platform] round [6742f3e4] REFUSED 409 · a recovery query already answered UNKNOWN for this id (the fence) · nothing rolled, nothing debited
```

**The balance is untouched, the round does not exist, and the answer says so.** Two honest caveats,
both recorded as debts:
- The platform's log shows `wallet [6742f3e4] debit 20,000 …` and `credit 940,000 …` for this round.
  Under the unit of work those lines describe **pending** moves, printed before `settle`. Nothing was
  written. The line lives in `spinProxy.ts`, which is on the zero-diff list (debt 77).
- §7.6 defines `UNKNOWN` as "it never reached the server". After a process death it can also mean "it
  reached the server and died before COMMIT". What it says about the money is still true; what it says
  about the request is not quite, and nor is step 27's copy `NEVER REACHED IT` (debt 79).

**Step 27's lie — a round that DID settle reported `UNKNOWN` after a restart — through the real
client.** A socket, a forced win, and the platform SIGKILLed between settle and send:

```
client: SPINNING>REQUEST_FAILED>ERROR · ERROR>RECOVER>RECOVERING · conn LOST · asks 0
[platform] round [1ef7c8b2] … SETTLED · bet 20000 · win 940000 …
[sigkill-exit] process.exit(70) at the crash seam → kill -9 8518 (SIGKILL)      · port 4000: nothing listening
— restart —
[platform] boot   storage: postgres … found 55 session(s) (14 not released), 5 settled round(s), 1 fence(s)
RECONNECT → recovery asks once (at 13,108 ms, after waiting through the restart) → SETTLED
[platform] round [1ef7c8b2] query → SETTLED r_f350af30-… · found in ANOTHER session (4ced27ec) by its clientRoundId
           — identification, not inheritance · its balances are that session's (afterBet 49,980,000 → 50,920,000), sameSession false
notice    SESSION ENDED · ITS LAST SPIN WON 940,000 / TAP TO WATCH IT · NOT IN BALANCE 50,000,000
then      RECOVERING>RESULT_FOUND>STOPPING · STOPPING>REELS_LANDED>EVALUATING · EVALUATING>WINS_FOUND>PRESENTING
          stops 25,23,26,19,18 · box 940,000 · pill 50,000,000 = server
the dead session's rows:  released_at NULL (never released: kill -9 skips the close handler) · wallet 50,920,000 · OPEN
```

**Found, `SETTLED`, played.** The 940,000 step 27 measured as lost is, after a crash, on an open
wallet row that nothing can reach. That is done-when 3's territory: step 29.

### E · THE CONSTRAINTS REFUSE — written straight at the database

```
── 1 · rounds_once: a SECOND settle of the same (session, clientRoundId)
ERROR:  duplicate key value violates unique constraint "rounds_once"
DETAIL:  Key (session_id, client_round_id)=(1e9f8e26-…, 3035023d-…) already exists.
── 2 · wallet_entries_round: a debit whose round does not exist, alone in its transaction
BEGIN · INSERT 0 1 · UPDATE 1 · COMMIT →
ERROR:  insert or update on table "wallet_entries" violates foreign key constraint "wallet_entries_round"
DETAIL:  Key (round_id, session_id)=(r_no_such_round, 1e9f8e26-…) is not present in table "rounds".
── 3 · wallet_matches_ledger: a raw debit of the balance with no ledger entry behind it
ERROR:  wallet_matches_ledger: wallet 1e9f8e26-… holds 50900000 but its opening 50000000 plus its ledger 920000 is 50920000
── 4 · wallet_entries_once: a second debit for a round already debited
ERROR:  duplicate key value violates unique constraint "wallet_entries_once"
DETAIL:  Key (round_id, kind)=(r_39ebf791-…, debit) already exists.
── 5 · wallets_no_overdraft
ERROR:  new row for relation "wallets" violates check constraint "wallets_no_overdraft"
── 6 · ledger_is_append_only: delete a settled round, and edit its money
ERROR:  ledger_is_append_only: DELETE on rounds refused — a settled round and its money are facts
ERROR:  ledger_is_append_only: UPDATE on wallet_entries refused — a settled round and its money are facts
── 7 · fenced_xor_settled: fence a settled id; then settle a fenced id
ERROR:  fenced_xor_settled: round 3035023d-… is settled; it cannot be fenced
INSERT 0 1   (a fence on a fresh id)
ERROR:  fenced_xor_settled: round fenced-test-id was answered UNKNOWN and is fenced; it cannot be settled
── after all of it:  balance 50,920,000 · opening + ledger 50,920,000 · rounds 1
```

**Seven constraints, seven refusals.** Case 2 is the one ruling 2 named: the debit and the balance
change were both written inside the transaction, and the deferred foreign key refused them at COMMIT,
so neither exists.

### F · THE TRANSACTION IS ATOMIC UNDER A KILL — nine kills, three windows

**How the window was hit.** A test-only trigger (`zz_test_stall`, `pg_sleep(4)`, created and dropped
by the script, never in `schema.sql`) holds settle's transaction at a chosen statement. The script then:
1. confirms through `pg_stat_activity` that the platform's transaction is waiting at that statement;
2. runs `kill -9` on the platform;
3. waits for Postgres to finish the sleep, find its client gone and roll back;
4. reads the database.

```
kill 1 · after the round row, before any money · inside: [PgSleep · INSERT INTO wallet_entries …] · kill -9 7963 (exit 137) · curl 000 · rounds/entries/balance/orphan-entries/off-ledger-wallets: 0 0 50000000 0 0
kill 2 · after the round row, before any money · inside: [PgSleep · INSERT INTO wallet_entries …] · kill -9 7987 (exit 137) · … 0 0 50000000 0 0
kill 3 · after the round row, before any money · inside: [PgSleep · INSERT INTO wallet_entries …] · kill -9 8012 (exit 137) · … 0 0 50000000 0 0
kill 4 · after the debit entry, before the credit and the balance · inside: [PgSleep · INSERT INTO wallet_entries …] · kill -9 8036 (exit 137) · … 0 0 50000000 0 0
kill 5 · after the debit entry, before the credit and the balance · … kill -9 8064 (exit 137) · … 0 0 50000000 0 0
kill 6 · after the debit entry, before the credit and the balance · … kill -9 8102 (exit 137) · … 0 0 50000000 0 0
kill 7 · after both entries, before the balance moves · inside: [PgSleep · UPDATE wallets SET balance = balance - $2 + $3 …] · kill -9 8128 (exit 137) · … 0 0 50000000 0 0
kill 8 · after both entries, before the balance moves · … kill -9 8153 (exit 137) · … 0 0 50000000 0 0
kill 9 · after both entries, before the balance moves · … kill -9 8176 (exit 137) · … 0 0 50000000 0 0

control: the same stall at "before the balance moves", NOT killed → HTTP 200 after 4.02 s · rounds 1 · entries 2 · balance 50,920,000
```

**9 attempts, 9 hits inside the window (each one seen waiting there), 0 rows written by any of them.**
The control proves the window was real: left alone, the same transaction commits all of it.

### G · DEBT 55's RULE — the fence lives while the session that wrote it does

Postgres: a socket session asked about three fresh ids (each answered `UNKNOWN`, so three fences), was
held open, then had its socket closed:

```
fences before: 1
session 1 3adfdfdb · UNKNOWN,UNKNOWN,UNKNOWN
fences with session 3adfdfdb alive: 4 · written by it: 3
after its socket closed: session released_at set · fences now: 1 · written by it: 0
[platform] round [af3701ee] fence removed · the session that wrote it (3adfdfdb) was released
[platform] round [5bd90f56] fence removed · the session that wrote it (3adfdfdb) was released
[platform] round [031c7d6f] fence removed · the session that wrote it (3adfdfdb) was released
[platform] round fences · 3 removed with session 3adfdfdb
[platform] socket RELEASED #1 · session 3adfdfdb ended · its wallet closed
```

Memory, the same driver:

```
session 1 e7e7d7ee · UNKNOWN,UNKNOWN,UNKNOWN
[platform] round [b645939d] fence removed · the session that wrote it (e7e7d7ee) was released
[platform] round [335ac1e1] fence removed · the session that wrote it (e7e7d7ee) was released
[platform] round [e62b8f10] fence removed · the session that wrote it (e7e7d7ee) was released
[platform] round fences · 3 removed with session e7e7d7ee · 0 remain
```

**The fence that remains** belongs to the HTTP session from test D. An HTTP session is never released,
so its fences live as long as the database (debt 78).

### H · THE POOL DOES NOT LEAK

```
platform connections at the start:                            1 (idle)
after 10 sessions opened, 20 fences written, 10 released:     2 (idle,idle)
after 10 MORE sessions (20 in all):                           2 (idle,idle)
after 20 MORE (40 in all):                                    2 (idle,idle)
11 s idle later:                                              0
before the ten laps:                                          1
after the ten laps (4 drops and resumes, 2 left mid-resume):  0
```

Counted in `pg_stat_activity` by `application_name = 'rfs-platform'`. **A high-water mark of 2 (two
queries overlapped once), flat across 40 sessions and ten laps, and reaped to 0 when idle.** `pg`'s
pool closes an idle client after 10 s. Nothing grows per session.

### I · STILL TRUE

```
pnpm -r build              exit 0
pnpm lint                  exit 0
pnpm test                  # tests 58 # pass 58 # fail 0 (math-engine) · # tests 3 # pass 3 # fail 0 (the golden)
pnpm math:validate         31 rules checked, all pass.
the golden hash            UNCHANGED — spin 1f1cf5f8e38f… same · maths 55084ce5ba35… same
verify.py                  PASS — non-text assets pixel-identical; text assets within their envelopes.
git status games/          empty
the chunk split            entry index-w3zREAT-.js 57,951 bytes (unchanged from step 27: the client was not touched) · 25 chunks · "pixi" in the entry: 0
regions                    lobby "all 7 regions agree with their art" · game "all 21 regions agree with their art" · sessionOpens() 1
pnpm deploy                validated 31 rules twice · invoked the package from a copy outside the repo:
                           config 200 (dragon-run) · spin 200 [5,16,16,5,29] win 0 · forcedOffsets 400 (debug gate shut)
```

**Said rather than smoothed over:** running `pnpm deploy` rebuilds workspace packages, and the Vite dev
server reloaded every open tab. That cost one run of the five-minute idle test, which was re-armed.

### J · THE BALANCE STILL RESETS, AND THE DOC SAYS SO

**Measured once, on Postgres, as the owner asked.** A forced win on the socket (balance 50,920,000),
and the same on an HTTP session. Then `kill -9` of the platform while it was **idle** (pid 10572;
nothing in flight), a restart, and RECONNECT:

```
before the kill      socket session afe3773e · 50,920,000 (= server)        HTTP session e88722f5 · 50,920,000
[platform] boot      storage: postgres … found 96 session(s) (16 not released), 128 settled round(s), 1 fence(s) — they survived the last process
SOCKET, RECONNECT    NEW SESSION · LAST SEEN 50,920,000 · NOW 50,000,000 / TAP TO CONTINUE      (new session 1d1b6fbb)
HTTP, same session   GET /balance → 200 {"balance": 50920000}
the rows             afe3773e · never released · wallet 50,920,000 · OPEN        e88722f5 · never released · wallet 50,920,000 · OPEN
```

- **Over the socket, the balance still resets.** Debt 68 is unchanged: every RECONNECT opens a new
  session at the starting bankroll. The old session's 50,920,000 is not lost this time (a `kill -9`
  never ran the release), but it sits on an open wallet that nothing can reach. Making the RECONNECT's
  player find it is step 29's persistent bankroll, done-when 3, and was not built toward.
- **Over HTTP, the balance survived the restart.** The page re-uses its session id, and the session is
  now a row. That is a property of the HTTP column, which part 2 does not ship; it is recorded so
  nobody mistakes it for done-when 3 being met.
- **Debts 68 and 71 stay open, owned by step 29.**

---

## 5 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **54** | A platform restart stranded recovery: `/round` answered 401 for ever. | With `DATABASE_URL` set, sessions and rounds survive a restart. Over HTTP the same session's `/round` answered `SETTLED` after a SIGKILL (test C). Over the socket the RECONNECT's session finds the round across sessions (test D). The in-memory column still forgets, by design and on the boot line. |
| **55** | The fence set had no lifetime. | The owner's rule, implemented in both columns and measured (test G). The residuals are new debt 78, not hidden. |

**Re-stated, still open — NOT fixed here, by the owner's deferral:**

| # | item | owner |
|---|---|---|
| **68** | RECONNECT resets the balance to the starting bankroll. Measured again in test J. | **step 29** |
| **71** | A win settled during a drop is lost with the released session. It is SHOWN since step 27, and now also ON A ROW (`wallets.closed_at` + its last balance), but not recovered. After a crash it sits on an OPEN wallet nobody can reach (test D). | **step 29** |

**The maintenance session now owes FOUR edits to ARCHITECTURE.md**, to be made together:
- **48:** §7.1's interface block.
- **49:** §13 row 23's text.
- **§14 row 27:** step 27's re-scope.
- **NEW, the fourth: §14 row 28.** Done-when 3 moves to row 29. Done-when 2's "a round that never
  settled" is met by an OPEN round that lives only in the process (Q2), not by a durable OPEN record.
  Also §7.6's `UNKNOWN` sentence (debt 79).

**Carried forward, unchanged:** 1, 2, 3, 4, 5, 7, 8, 9, 12, 14, 15, 16, 18, 19, 21, 24, 25, 28, 29,
30, 33 (open half), 34, 35, 36, 39, 40, 41, 42, 45, 47, 50, 52, 53, 56, 57, 58, 59, 60, 61, 62, 63,
64, 65, 67, 70, 72, 73, 74, 75.

**Added by this step:**

| # | item | who owns it |
|---|---|---|
| **76** | **The unit of work assumes every wallet move made while a session has a round open belongs to that round.** True today (only `spinProxy.ts` moves money). Also: two concurrent spins in one session are SERIALISED under Postgres and run in parallel in memory. The client never sends them, and the suite does not exercise it, but it is a difference between the columns. | **the owner**, when a second caller moves money (step 29's bankroll is the likely first) — the alternative on record is widening `settle` to carry the money |
| **77** | **Under Postgres, `spinProxy`'s `wallet debit` / `wallet credit` log lines describe pending moves** and print even when the transaction is then killed. `SETTLED` is the line that means committed. | **a logging pass** (`spinProxy.ts` was on this step's zero-diff list) |
| **78** | **A fence lives as long as the session that wrote it, and two kinds of session never end:** HTTP sessions (no release exists) and socket sessions orphaned by a `kill -9` (their close handler never ran). Their fences, and their wallets, stay. | **step 29** (a player's session lifecycle) or **the owner** (a window, as reported in (d)) |
| **79** | **`UNKNOWN` after a process death means "no record of it", not only "never reached the server".** True about the money; over-claims about the request, in §7.6's sentence and in step 27's copy `YOUR LAST SPIN NEVER REACHED IT`. | **the owner** (copy) and **the maintenance session** (§7.6) |

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

Postgres, once:

```bash
brew install postgresql@17 && brew services start postgresql@17 && /opt/homebrew/opt/postgresql@17/bin/createdb rfs
```

Then, in four terminals:

```bash
pnpm -r build && DATABASE_URL=postgres://localhost/rfs LOG=boot,round,socket,wallet pnpm platform
```
```bash
pnpm slot:debug
```
```bash
pnpm drop-proxy
```
```bash
VITE_PLATFORM_URL=http://localhost:4201 pnpm dev
```

The platform's first `boot` line says `storage: postgres … found N session(s) …`. Leave out
`DATABASE_URL` and it says `storage: IN MEMORY`. Stop everything by LISTEN socket:

```bash
lsof -ti tcp:4000,4100,4201,5173 -sTCP:LISTEN | xargs kill
```

### 1 · Kill it after it has paid (done-when 2, the settled half)

Start the platform with the crash seam: `PLATFORM_CRASH_AFTER_SETTLE=1` in front of the platform
command. That seam is a `process.exit(70)`; for a real SIGKILL, run `kill -9` yourself (part 2).

In the game, force a win and press SPIN. The platform settles, exits before replying, and the page says
CONNECTION LOST. Start the platform again without the flag, press RECONNECT, and the round is found
(`found in ANOTHER session`), announced and played. Then look at it:

```bash
/opt/homebrew/opt/postgresql@17/bin/psql -d rfs -c "select r.client_round_id, e.kind, e.amount from rounds r join wallet_entries e using (round_id) order by r.settled_at desc limit 4"
```

One debit, one credit.

### 2 · Kill it before it has paid (the other half)

```bash
/opt/homebrew/opt/postgresql@17/bin/psql -d rfs -c "CREATE FUNCTION rfs_test_stall() RETURNS trigger LANGUAGE plpgsql AS \$\$ BEGIN PERFORM pg_sleep(8); RETURN NEW; END \$\$; CREATE TRIGGER zz_test_stall BEFORE UPDATE ON wallets FOR EACH ROW EXECUTE FUNCTION rfs_test_stall();"
```

Press SPIN. Within 8 s, kill the platform: `lsof -ti tcp:4000 -sTCP:LISTEN | xargs kill -9`. Drop the
trigger:

```bash
/opt/homebrew/opt/postgresql@17/bin/psql -d rfs -c "DROP TRIGGER zz_test_stall ON wallets; DROP FUNCTION rfs_test_stall();"
```

Restart the platform and press RECONNECT. `SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT` (debt 79
on that wording), and the balance is untouched. `psql` shows no round for it.

### Things worth trying to break

| try this | what should happen |
|---|---|
| In `psql`: `UPDATE wallets SET balance = balance + 1000000 WHERE closed_at IS NULL;` | Refused at COMMIT by `wallet_matches_ledger`: a balance must equal its opening plus its ledger. |
| In `psql`: `DELETE FROM rounds;` | Refused by `ledger_is_append_only`. |
| In `schema.sql`, change `result json` to `result jsonb`, then drop and re-create the database | Test C's "bytes identical" turns false: JSONB reorders keys, and the replay is no longer the bytes that were sent. |
| In `PostgresRepository.ts` `settle`, split the transaction (commit after the round INSERT) | Test F finds rounds with no money: kill 1–3 leave a round row and no entries. |
| `DATABASE_URL=postgres://localhost/nope pnpm platform` | `REFUSING TO START — DATABASE_URL is set, so storage must be Postgres, and it could not be opened`, exit 1. Never a silent fall back to memory. |
| Leave out `DATABASE_URL` and repeat part 1 | The memory column forgets: after the restart the session is unknown (401 over HTTP; a new session over the socket), and the round is `UNKNOWN`: step 27's lie, exactly where the process-death rule said it would be. |

---

## NOT DONE HERE

- **No step 29:** no player identity, no persistent bankroll, no wallet that outlives a session, no
  real bet ladder. Done-when 3 is the owner's deferral; debts 68 and 71 are open, owned by step 29.
- **No step 30** (Docker Compose): report (e) gives one command, not a stack. **No phase 2.**
- No migration framework, ORM, caching layer or read replicas. `InMemoryRepository` is not deleted.
- No new rows in either machine's table. No `Graphics` art.
- No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md, the math JSON, the golden record or
  the asset manifests. Debts 45, 52, 53, 56, 57–65, 67, 70, 72, 73, 74 and 75 were not touched.

**Step 29 is a separate session, and begins only when the owner says so.**
