# Step 29 — Identity and the persistent bankroll

**§14 row 29, as the owner split it** (row 29 as written is three sessions of work):

| row | holds | done when |
|---|---|---|
| **29** — this step | Anonymous identity (a player id kept by the browser, a `players` row, nothing else) and the **persistent bankroll**: the wallet belongs to the player, and the connection session only points at it. The bet ladder loses the word "placeholder". | **(1)** The balance survives **closing the browser**. **(2, row 27's deferred clause)** A socket dropped mid-spin on a live server resumes with the balance shown being **the server's**: the one that round produced. **(3, row 28's done-when 3)** `kill -9`, restart, reconnect: the balance is **exactly right**, and can now fail. |
| **30** | §9.7's XP and levels: `xpGained`, the `levelUp` event, `levels.json`, the badge and track. §12.4's handler registry is designed there (`levelUp` is the second event type that earns it). | — (step 30's brief) |
| **31** | The profile: panel, popup, name, avatar, close control. | — (step 31's brief) |
| **32** | Docker Compose (was row 30). | A fresh clone runs the whole stack with no manual setup. |

**All three done-whens are met, and each was shown failing when broken:**
1. **Done-when 1 is met.** Test A spun to 50,900,000, then quit Chrome (a real process exit) and relaunched it on the same profile. The pill, the platform and the database row all still read 50,900,000, and it held through a reload and a new tab too.
2. **Done-when 2 is met** (test B, and test D, which is step 26's test F again). The resumed round's
   balance is the round's own, and it matches the row. Broken on purpose: the RECONNECT took a fresh
   bankroll, so the screen showed 50,000,000 and "NEVER REACHED IT" while the row held 51,840,000.
   Reverted.
3. **Done-when 3 is met** (test C, both halves, every death a SIGKILL). The memory column fails it
   by design: test E shows a new player at 50,000,000 and the round's lie.

**The owner's rulings, taken after the reports** (§0.2), and the build follows them:

| # | question | the owner's answer | what I had recommended |
|---|---|---|---|
| Q1 | The pre-29 money, which no row links to a browser | **Close & keep** | the same |
| Q2 | Who mints the player id | **The server mints**; the browser keeps what it is given | the client mints |
| Q3 | Debt 76 | **Widen `settle`** to carry the money | the same |
| Q4 | Debt 78 | **The session rule, plus a boot sweep of socket sessions** | the same |
| Q5 | A player who cannot afford the bet | **A "Run out of coins" (ROC) pop-up** on the press, when the balance is below *the bet being pressed*; an inert SHOP and a BACK TO LOBBY | stuck, recorded as a debt |
| Q6 | Migration framework or second file | **"Whichever is best suited"**, so I chose the tiny runner (§0, report (e)) | the tiny runner |
| Q7 | The maths hash moves when the note changes | **Update `golden.json` by hand** | the same |
| Q8 | Overlay copy | **CONNECTION RESTORED** | — |

**ARCHITECTURE.md was not edited.** The maintenance session now owes **five** edits: debt 48
(§7.1), debt 49 (§13 row 23), §14 row 27, §14 row 28, and **§14 rows 29–32**, which is this split.
The fifth also carries two sentences this step made false:
- §9.4's "The **platform service session** owns the balance";
- §12.0's `SessionOpenResponse`, which has no `playerId` and no request body.

**`git status games/` is not empty for the first time since step 09:** `betLevels.json` (ruling 6's
note) and `golden.json` (Q7's hand-pasted maths hash, the second file the brief did not foresee).
§0.1 (i) says why.

**Not built here:**
- **No step 30** (XP, levels, badge) and **no step 31** (profile, name, avatar, panel). No step 32,
  no phase 2.
- No login, password, email or cross-device identity.
- No shop and no SKUs. The ROC pop-up's SHOP box is inert.
- No new rows in either machine's table. No `Graphics`.
- No edits to ARCHITECTURE.md, ERRATA, CLAUDE.md or the asset manifests.
- Debts 45, 52, 53, 56, 57–65, 67, 70, 72, 74, 75, 77 and 79 were not worked on. §5 says where two
  of them moved anyway, as side effects.

---

## 0 · THE FIVE REPORTS, BEFORE ANY CODE

These reports were written before any code. The database they read is the owner's `rfs`, as step
28's tests left it, counted on 2026-10-22 with nothing listening on :4000, :4100, :4201 or :5173.

### (a) What owns a wallet today — and the money nobody can reach

**The session owns it, in both columns.**

| | Postgres (`schema.sql`) | memory (`InMemoryRepository.ts`) |
|---|---|---|
| the key | `wallets.session_id uuid PRIMARY KEY REFERENCES sessions (id)` | `#balances: Map<sessionId, Coins>` |
| opened | `answers.ts` `answerSessionOpen`: `sessions.create()` then `wallets.open(session.id, STARTING_BANKROLL)` (50,000,000) | the same call |
| closed | `socket.ts` `releaseSession`: `sessions.release(id)` then `wallets.close(id)`, which sets `closed_at` and keeps the last balance | the same call; `#balances.delete(id)`, so the number is gone |
| read | `balance(sessionId)` answers only while `closed_at IS NULL` | while the key exists |
| the ledger | `wallet_entries.session_id` → `wallets (session_id)`, and `(round_id, session_id)` → `rounds` | none |

`wallets.closed_at` means "the session this wallet belonged to was released". Nothing reads a closed
wallet: `balance` filters it out, and no API exposes it. Since step 28 it is a number on a row that
only `psql` can see.

**What step 28's test D called "an OPEN wallet nobody can reach".** A `kill -9` never runs the
socket's close handler. The session bound at that moment is never released and its wallet is never
closed. After the restart the client RECONNECTs into a new session, and nothing in the system ever
names the old session again. The wallet is open, correct, and unreachable.

**Measured in the database today:**

```
sessions                               105   (19 never released, 86 released)
wallets OPEN                            19   holding 956,440,000   ·  7 moved from their opening, net +6,440,000
wallets CLOSED                          86   holding 4,320,120,000 · 14 moved from their opening, net +20,120,000
wallets that never spun                 83   (each still exactly its 50,000,000 opening)
settled rounds                         128   · ledger: 128 debits (2,560,000), 64 credits (29,120,000)
fences                                   1   (written by an HTTP session that was never released)
open wallet whose session is released    0   · closed wallet whose session is not   0
```

The 21 wallets that moved, in the order they were opened:

```
    s     | opening  | balance  |  delta   | open | rounds
 1e9f8e26 | 50000000 | 50920000 |   920000 | t    |      1      ← step 28 test E (HTTP)
 6e3f61f5 | 50000000 | 50920000 |   920000 | t    |      1      ← step 28 test C (HTTP)
 a3b25890 | 50000000 | 50920000 |   920000 | t    |      1
 d8029e6b | 50000000 | 50920000 |   920000 | t    |      1
 4ced27ec | 50000000 | 50920000 |   920000 | t    |      1      ← step 28 test D: the SIGKILLed socket session
 a5a572bc … 43436309 (6 rows)      +920000 each, closed           ← step 27's suite re-run (debt 71's win, closed)
 83f57354 | 49900000 |  -100000 closed · 5 rounds
 b39e32f5, 7987c1eb  |   -40000 closed · 2 rounds each
 a2b39c76, 973f4498  |   -20000 closed · 1 round each
 4ec2deb8 | 62980000 | 12980000 closed · 100 rounds           ← step 28 B: the 100 autospins
 7b95e775, e8dc1932  |  +920000 closed
 afe3773e | 50920000 |   +920000 | t    ← step 28 test J: socket session, platform killed while idle
 e88722f5 | 50920000 |   +920000 | t    ← step 28 test J: HTTP session
```

**This is the step's first problem, and it has no owner.** Every one of these wallets belongs to a
session, and no session was ever linked to a browser: the socket client keeps nothing, and the HTTP
client holds its session id in page memory until the next reload. So **there is no player to pay any
of it to.** Not the 4ced27ec 940,000 (step 28 test D), not afe3773e's (test J), not the closed
wallets' debt-71 wins. Nothing on any row says which browser pressed the button, and no browser can
prove it. Where it goes is **question Q1**.

What changes for money settled **after** this step: it settles into the player's wallet, and a
session release or a crash leaves it there. Debt 71 and step 28 test D's orphan stop being possible
for new rounds, by construction rather than by recovery. Tests C and D are where that is measured.

### (b) Every place a session id is used as an owner

| # | where | what the session owns there | proposal |
|---|---|---|---|
| 1 | `wallets.session_id` PK; `#balances` key | **the money** | **re-point → player** (ruling 2) |
| 2 | `WalletRepository.open/balance/credit/debit(sessionId)` | the same, at the interface | **re-point**: callers pass `session.playerId` |
| 3 | `WalletRepository.close(sessionId)`; `socket.ts` `releaseSession` calls it | "the bankroll resets when the session ends" (§9.4) | **removed.** A player's wallet never closes. This is the bug ruling 2 exists to remove. |
| 4 | `rounds_once UNIQUE (session_id, client_round_id)`; in-memory `#rounds` key; `reserve / find / settle / release (sessionId, id)` | **the spend's idempotency key** | **re-point → (player, id).** Not optional once the wallet is the player's: with the key left on the session, the same `clientRoundId` sent from a new session of the same player would be a new round charged to the **same** wallet. That is a double charge, and it is exactly what the key exists to stop. Different players keep separate key spaces, so `SpinRequest.clientRoundId`'s argument (one player's replay must never return another player's result) is untouched. |
| 5 | `RoundRepository.fence(askingSessionId, id)` and its "own / another-session / ambiguous / nowhere" | **the read's scope** (debt 73) | **narrowed → (player, id)** (ruling 4). "Another session" stops being a separate case: every session of the player sees the player's rounds, and another player's round is `nowhere`. |
| 6 | `fences.client_round_id` PK (global since step 27) | the fence's key | **re-point → (player, id).** A late copy of the spin can only be a spend by the same player (#4), so a fence only has to close the id for that player. |
| 7 | `fences.asking_session_id` | **the fence's lifetime** (step 28 Q3) | **deliberately left as the anchor**, plus a rule for the two kinds of session that never end: **question Q4** (debt 78) |
| 8 | `wallet_entries.session_id` and FK `(round_id, session_id)` → `rounds` | which wallet a ledger entry moved | **re-point → the wallet** (report (e) for how, since these rows are append-only) |
| 9 | `PostgresStorage.#openBySession`, `sessionFree` | **the unit of work's anchor** (debt 76) | **question Q3** |
| 10 | `RoundStateSettled.sameSession` (contract), `GameScreen.#resultIsForeign`, the `NOT IN BALANCE` copy | "this round's balances are a closed wallet's" | **removed.** That is never true once the wallet is the player's. A found round's balances are this player's, so it plays like any round: snap to `balanceAfterBet`, then roll to `balance`. This is done-when 2. Step 27 recorded "step 29 removes the special case". |
| 11 | `spinProxy.ts`'s 402 hint: "a new session starts with the default bankroll, so opening one is the part-1 way to get more" | the refill | **becomes false: question Q5** |
| 12 | `sessions` table; `x-session-id`; `Connection.session` | the connection | **left, deliberately.** The session is still what a connection or an HTTP page speaks as, and it is still the bearer for that connection. It now carries a `player_id`. |
| 13 | log lines `session 3adfdfdb …` | naming | left |

### (c) What the client can keep across a browser close

**Today it keeps nothing about identity.** The only thing the client writes to storage is the log
switches (`localStorage["rfs.log"]`, `core/log.ts`). The socket session lives in `main.ts`'s
`currentSession` and `window.topBar.sessionId`, and the HTTP one is held by `HttpSpinSource`'s
promise. Both are page memory.

| store | survives reload | new tab | browser close | notes |
|---|---|---|---|---|
| page memory (today) | no | no | no | |
| `sessionStorage` | yes | **no** (each tab has its own) | **sometimes**: Chrome's "continue where you left off" restores it | so a browser close alone cannot tell it from `localStorage`. The new-tab case can. |
| **`localStorage`** | yes | yes | **yes** | per origin, synchronous, readable and deletable in DevTools |
| cookie (server-set, `HttpOnly`) | yes | yes | yes, if `Max-Age` is set | ports are not part of a cookie's scope, so `localhost:4000`'s cookie would reach `:4201` too. It needs `credentials: 'include'` + CORS `Allow-Credentials` on every fetch, and `drop-proxy` must forward `Cookie` on the upgrade. Invisible to page JS. |

**The rules that decide what a player loses:**

- **Origin, not site.** `http://localhost:5173` and `http://127.0.0.1:5173` are two origins, so two
  players. Changing `VITE_PLATFORM_URL` does not change the page's origin, so it keeps the player.
- **Private windows.** Chrome Incognito, Firefox Private and Safari Private all give `localStorage`
  that works, and that is wiped when the last private window closes. That means **a new player for
  every private-window session.**
- **Cleared.** "Clear site data", or clearing browsing data, means a new player.
- **Refused.** With Chrome's "Block all cookies" (and some enterprise policies), *touching*
  `window.localStorage` **throws** `SecurityError`. The client must catch that and play anyway, as a
  new player on every load, and say so in the console. Not crash.
- **Evicted.** Safari's ITP deletes script-written storage after 7 days without a visit. Chrome can
  evict "best-effort" storage under disk pressure.
- **A different device, browser or profile** is a different player. There is no cross-device
  identity, and ruling 1 says there will not be one here.

**What happens to the lost player's money:** it stays on its row, correct and unreachable, just like
report (a)'s legacy wallets. The browser starts a **new player with a fresh 50,000,000**. In a
learning project that is acceptable, and it is now explained here and shown in the boot/session log
(`player 1a2b3c4d · NEW` vs `· RETURNING`).

### (d) Debt 76's assumption — what the persistent bankroll breaks

Step 28: *"every wallet move made while a session has a round open belongs to that round."* The unit
of work is anchored on the **session**: `#openBySession` holds one OPEN round per session.
`wallets.balance(s)` adds that round's pending money. `debit/credit(s)` add to it. `sessionFree(s)`
serialises a session's rounds.

**Step 28 predicted the second mover would be a top-up. It is not.** Nothing in this step credits
money outside a round. What arrives is a **second session on the same wallet**: the RECONNECT's
session while the dropped one's round is still settling (`socket.ts` releases only after its work
drains), or two tabs. Re-keying the wallet and leaving the unit of work on the session breaks it this
way:

1. Session A (the dropped one) has round 1 OPEN, with a pending debit and credit.
2. Session B (the RECONNECT, same player) spins. `wallets.balance(player)` adds **B's** pending
   (none) and not A's. The 402 check reads a balance A has already spent.
3. Both settle. `UPDATE wallets SET balance = balance - $2 + $3` is relative, so the arithmetic is
   right. But a balance that A's debit took below B's bet is caught only by `wallets_no_overdraft`
   **at COMMIT**. B's settle throws, its round is left OPEN, and the client gets 500.
4. `#move` finds "the session's open round" by session, so a move for player P made while P has a
   round open **in another session** is refused as "no round in flight". Today that cannot happen
   (`spinProxy` moves money only inside its own round), but the assumption no longer says what the
   code does.

At a 50,000,000 bankroll and a 2,000,000 maximum bet, (3) needs a nearly empty wallet. It is a real
wrong answer all the same, and test G will show it on purpose.

**The memory column** moves money immediately, with no pending state. Two sessions of one player
interleave their debits and credits on one `Map` entry. The 402 check and the debit are two awaits
apart, so the same race ends in `#move`'s overdraft throw (500), not in a wrong balance.

**The alternative on record** (step 28, my Q1 recommendation, not chosen) is **to widen `settle`**.
`rounds.settle(…, { totalBet, totalWin, … })` would carry the money, and the debit would be a
guarded statement inside settle's own transaction (`UPDATE … WHERE balance >= $bet`). The 402 check
becomes the database's, `debit`/`credit` leave the interface, and no pending state exists. It changes
`spinProxy.ts`, which is no longer on a zero-diff list. Which one: **question Q3.**

### (e) The second migration — and the deferred question

**What changes in the schema** (proposal; exact DDL after the rulings):

```
players            NEW   id uuid PK · created_at bigint
sessions           + player_id uuid REFERENCES players — NULL on the 105 pre-29 rows;
                     CHECK (player_id IS NOT NULL) NOT VALID, so every NEW row must have one
wallets            RE-KEYED to an owner: session_id renamed id; + player_id uuid UNIQUE REFERENCES players
                     (NULL = a pre-29 session wallet; a player's wallet id IS the player id);
                     the FK to sessions dropped; closed_at stays, and only pre-29 wallets ever get one
rounds             + player_id uuid (NULL on the 128 pre-29 rows)
                   + wallet_id uuid GENERATED ALWAYS AS (COALESCE(player_id, session_id)) STORED
                   rounds_once  (session_id, client_round_id) → (wallet_id, client_round_id)
wallet_entries     session_id renamed wallet_id; FK (round_id, wallet_id) → rounds (round_id, wallet_id)
fences             + player_id; keyed (player_id, client_round_id); asking_session_id stays (Q4)
the three trigger functions rewritten for the new column names
```

**Why the generated column.** `rounds` and `wallet_entries` are append-only. `ledger_is_append_only`
refuses any `UPDATE`, which is the point of it. So the 128 settled rounds **cannot be re-pointed by
writing to them**. A `STORED` generated column is computed when it is added, without an `UPDATE` and
without firing a row trigger. Every pre-29 round gets `wallet_id = session_id`, its key is
byte-for-byte the old one, and every round after it is keyed on its player. The alternative is to
suspend the append-only trigger for one backfill inside the migration, which makes the migration the
one thing allowed to edit a fact. I would rather not.

**Is a framework earned now? Two cases in hand.**

| | step 28's change | this one |
|---|---|---|
| shape | only `CREATE … IF NOT EXISTS`, `CREATE OR REPLACE` | **renames, a dropped FK, a replaced UNIQUE, an added generated column**, rewritten triggers |
| idempotent by construction? | yes: re-running is a no-op | **no.** `ALTER TABLE … RENAME` fails the second time, and each statement needs a `DO $$ IF EXISTS (catalog query) $$` guard |
| one-time effects? | none | **yes:** Q1's found / moved / dropped report and the closing of the open legacy wallets must happen **once**, not print on every boot |
| order matters? | no | yes: 002 assumes 001's tables |

**My recommendation: a mechanism, not a framework.** A `schema_migrations (version, applied_at)`
table and numbered files, `001_schema.sql` (step 28's file, renamed) and `002_players.sql`, each
applied **once**, in order, in its own transaction, under the existing advisory lock, and recorded.
About 40 lines in `PostgresRepository.ts`'s open, with **no dependency** (no `node-pg-migrate`, no
`knex`). A database that predates the table is recognised as "001 already applied" by its five
tables. A guarded second idempotent file *could* be written, but every statement in it would carry
its own catalog check, and the one-time money report would need its own "already done" flag. That
flag is a migrations table, written by hand and once.

That is **question Q6**.

---

## 0.1 · Two things found while reporting, which the brief did not anticipate

**(i) Ruling 6 cannot leave the golden UNCHANGED as written.** The brief says the golden hash stays
unchanged "because ruling 6 touches `betLevels.json` and nothing the golden covers". But step 24's
**maths hash covers `note` and `provenance` strings on purpose** (`golden.ts` `mathsHash`: "a note
edit moves the maths hash and not the spin hash"). Rewriting the provenance note **will move the
maths hash**, and `golden.test.ts` will fail with `THE MATHS CHANGED`. Its own fix is "paste BOTH new
hashes into golden.json by hand". The **spin hash will not move**, because no value changes. That
makes `golden.json` a **second file under `games/`**, which the brief forbids. **Question Q7.**

**(ii) The "out of money" path disappears.** Since step 22 a player whose balance falls under the
cheapest bet (1,000) is told that a new session brings a fresh bankroll. After this step that is
false: the player keeps the wallet for good. **Question Q5.**

---

## 0.2 · THE QUESTIONS PUT TO THE OWNER BEFORE ANY CODE (answers above)

| # | question | my recommendation |
|---|---|---|
| Q1 | Report (a)'s legacy money: 105 session wallets, 19 still open, no owner | close the 19, keep every row, and print found / moved 0 / unreachable |
| Q2 | Who mints the player id, where is it kept, and what about an unknown one? | the client mints a UUID and keeps it in `localStorage`; the server finds or creates the player |
| Q3 | Debt 76: re-key the implicit unit of work to the player, or widen `settle`? | — see the question |
| Q4 | Debt 78: the fence rule | keep the session rule; release a dead process's socket sessions at boot |
| Q5 | A player who runs out of money | stuck; a new player means clearing site data; recorded as a debt |
| Q6 | Migrations: framework, or a second idempotent file? | a `schema_migrations` table + numbered files, no dependency |
| Q7 | The maths hash moves on the provenance edit | update `golden.json`'s maths hash by hand (2 files under `games/`) |
| Q8 | The overlay copy, now that a reconnect keeps the balance | — see the question |

---

## 1 · THE SIX RULINGS, AS BUILT

### Ruling 1 · Identity is anonymous, and that is the whole of it

- **A `players` row** (`id`, `created_at`) and **a player id the browser keeps** in
  `localStorage["rfs.player"]`. Nothing else: no name, no login, no recovery.
- **The server mints the id** (Q2). The flow:
  - `session.open` carries `{ playerId }` (the new `SessionOpenRequest`).
  - The platform finds that player, or **mints a new one with a fresh 50,000,000** when the id is
    absent or unknown.
  - The answer carries `playerId`, and the client keeps whatever came back.
- **When the id is lost** (report (c); measured in test A2):

  | how it is lost | what happens |
  |---|---|
  | cleared site data | a new player at 50,000,000 (measured: `6a909ceb`) |
  | a private window | a new player each private session |
  | storage refused | the page plays on as a new player on every load, and says why once in the console (measured: `localStorage` throwing `SecurityError`) |
  | another device or browser | a new player |

  In every case the old player's wallet stays on its row, correct and unreachable: there is no
  login to recover it with.
- **Every open is logged on the `wallet` channel** as one of three:
  `player a680f40c · NEW (the browser sent no player id)`, `· RETURNING`, or
  `· NEW (the browser sent 8238451d…, which this platform does not know)`. Ids are logged as 8
  characters only: a player id is a bearer token.

### Ruling 2 · The wallet belongs to the player; the session only points at it

Step 26's conflict (§7.2 releases a session; §7.3 says the balance survives every disconnect) is
resolved: **releasing a session no longer touches money.**

| method | what it means now |
|---|---|
| `sessions.release(id)` | ends the connection's session (marked, as at step 28) and deletes the fences it wrote. Nothing else. Its log line now reads `RELEASED #8 · session 29349e1a ended · no money touched`. |
| `wallets.close(id)` | **deleted from the interface.** A wallet that closes with a session is the bug. Migration 002 makes it unwritable for a player's wallet (`wallets_players_never_close`). |
| `wallets.open` | **moved into `players.create(opening)`**, which makes the player and its wallet in one transaction, so a player without a wallet cannot exist. |
| `wallets.debit` / `credit` | **deleted** (Q3, ruling 4 below). Money moves only inside `rounds.settle`. |

`WalletRepository` is now one read: `balance(playerId)`.

### Ruling 3 · Debt 71's money is recovered, not just shown

- **For every round from now on** the win settles into the **player's** wallet. A session release or
  a crash leaves it there, and the RECONNECT's session reads the same wallet. Measured in test D:
  - **before the drop:** 51,840,000;
  - **after it:** session released, wallet **open**, 52,760,000;
  - **after the RECONNECT:** pill 52,760,000 = platform = row.
- **The pre-29 money** (report (a); Q1 "close & keep") cannot be paid, because nothing links any of
  it to a browser. Migration 002 closed it and printed what it did once, at boot (§2). Nothing was
  deleted.

### Ruling 4 · Debt 73: the round read is scoped to the player and the id

`rounds.fence(playerId, askingSessionId, clientRoundId)`:
- **The key is (player, id).** The asking session is kept only as the fence's lifetime.
- **Step 27's four answers are now two** (`found` / `nowhere`): "another session" and "ambiguous"
  cannot happen inside one player's key space.
- **The idempotency key moved with it.** `rounds_once` is now UNIQUE `(wallet_id, client_round_id)`,
  and `wallet_id` is the player for every new round. Report (b) #4 explains why: left on the
  session, a player's new session could re-spend an id against the same wallet. Test step-28-C shows
  a retry from a **new** session of the same player being a REPLAY.
- **The fence is keyed the same way.**
- **Test F shows the scope refusing.**
- `RoundStateSettled.sameSession` was **removed from the contract**, along with the client's
  "foreign round" path and its `NOT IN BALANCE` copy. Step 27 recorded that step 29 would remove
  them.

### Ruling 5 · Debt 78: a rule for the fences, measured, and its cost

**The rule (Q4):**
- A fence lives while the session that wrote it does (step 28's rule, kept).
- **A socket session cannot outlive the process that held its socket.** So at boot, every socket
  session the last process left unreleased is released, with its fences, in one transaction.
  `sessions.transport` records which sessions those are.

**Measured** (test G78): fences 2 → 8 (two sockets held open) → 8 after `kill -9` → **1** after the
restart, which swept 3 sessions and 7 fences.

**What the rule costs** (measured in G78):
- **HTTP sessions are never released**, so their fences live as long as the database: 8 unreleased
  HTTP sessions and 1 fence at the end. That is new debt 82, the HTTP column only.
- **One write at boot.**
- **A new column**, `sessions.transport`.

**Found while measuring:** a *polite* stop (SIGTERM from the preview tool) does not run the socket
close handlers either. The sweep caught that case too (`SWEPT · session 3bd7fa3e`).

### Ruling 6 · The bet ladder keeps its values and loses the word "placeholder"

- **`betLevels.json`'s `provenance`** is now a recorded decision: *"A RECORDED DECISION (step 29,
  2026-10-24, the owner's ruling 6) … The owner kept every value: 1,000 · 5,000 · 20,000 · 100,000 ·
  500,000 · 2,000,000, default index 2 (20,000). They are the real ladder now, by decision and not by
  default …"*
- **No value moved.** The spin hash is UNCHANGED; the maths hash MOVED (test H).
- **§9.3's ceiling** still refuses in both directions (test H). The ceiling lives in the slot service
  and never reads a wallet. The player-owned wallet's own guard is unchanged:
  - BIGINT values past `MAX_SAFE_INTEGER` are refused;
  - `wallets_no_overdraft` still holds.

### The owner's added ruling (Q5) · the ROC pop-up

- **When it shows.** A press whose bet is more than the balance does not spin; it shows `OUT OF
  COINS · BALANCE n · BET m`, an inert `SHOP · COMING SOON`, and `BACK TO LOBBY`.
- **It decides nothing about money.** The check compares two server numbers: the model's last
  server balance (never its prediction) and the ladder's price for the current level.
- **The server still refuses an unaffordable spin with 402**, decided by the guarded update.
- **One check, both senders.** The tap and autoplay both ask the same `mayPress()`. Autoplay turns
  itself off when it fails.
- **No machine row.** The event is simply not sent, like a press the connection refused (§7.6(a)).

---

## 2 · THE SCHEMA CHANGE, AND THE MIGRATION's NUMBERS

**The mechanism is `src/storage/migrate.ts`** (Q6, report (e)):
- a `schema_migrations (version, file, applied_at)` table, plus numbered files in
  `src/storage/migrations/`;
- each file applied once, in order, inside the boot's one transaction, under step 28's advisory lock;
- each file's `RAISE NOTICE` lines printed on the boot channel.

**001** is step 28's `schema.sql`, moved and with a new header. On step 28's database it ran as a
no-op, because every statement is idempotent, and was recorded.

**002** is step 29's:

| table | change | why |
|---|---|---|
| `players` | NEW | ruling 1 |
| `sessions` | + `player_id`, + `transport`; `sessions_name_a_player` CHECK **NOT VALID** | every NEW session must name a player; the 105 pre-29 rows are not checked |
| `wallets` | `session_id` → `id`; FK to sessions dropped; + `player_id` UNIQUE; `wallets_player_is_id`, `wallets_players_never_close`, `wallets_name_a_player` NOT VALID | a wallet is its owner's; a player's wallet id IS the player id, and never closes |
| `rounds` | + `player_id`; + `wallet_id` **GENERATED ALWAYS AS (COALESCE(player_id, session_id)) STORED**; `rounds_once` → `(wallet_id, client_round_id)`; `rounds_round_session` → `rounds_round_wallet` | the 128 settled rows cannot be UPDATEd (`ledger_is_append_only`). A generated column is computed when it is added, by a rewrite that fires no row trigger, so every old round keeps its old key byte for byte. |
| `wallet_entries` | `session_id` → `wallet_id` (a rename, not an UPDATE); FK `(round_id, wallet_id)` → rounds | the ledger names the wallet |
| `fences` | + `player_id`; PK → `(player_id, client_round_id)` | ruling 4 |
| functions | `rfs_wallet_matches_ledger` and `rfs_fenced_xor_settled` rewritten for the new names and the player key | — |

**The order inside 002 is forced by Postgres.** The pre-29 wallets are closed with the ledger check
**IMMEDIATE**, *before* any `ALTER`. A deferred check would leave "pending trigger events" on
`wallets`, and Postgres refuses to ALTER a table that has them.

**002 was first rehearsed on a throwaway copy of `rfs`** (`createdb -T rfs rfs_m002`): it applied,
a new player's round passed every constraint, a session with no player was refused, and the copy was
dropped. Before the real run the database was dumped to the scratchpad (`pg_dump`, 122,274 bytes).

**The real run, the platform's first boot of step 29, verbatim:**

```
[platform] boot   migration 001 · applying 001_schema.sql
[platform] boot   migration 001 · relation "sessions" already exists, skipping
          … (seven such lines: 001 is a no-op on step 28's database)
[platform] boot   migration 002 · applying 002_players.sql
[platform] boot   migration 002 · found     105 pre-29 wallet(s) holding 5,276,560,000 — 19 open (956,440,000), 86 closed (4,320,120,000)
[platform] boot   migration 002 · found     21 of them had moved from their opening: net +26,560,000  (of the open ones: 7, net +6,440,000)
[platform] boot   migration 002 · moved     0 coins to a player — no row links a pre-29 session to a browser, so no player can be shown to own any of it (owner's Q1)
[platform] boot   migration 002 · closed    19 wallet(s) holding 956,440,000 — closed_at set; every balance and ledger entry KEPT, readable with psql
[platform] boot   migration 002 · dropped   0 coins · wallets 105 → 105 · rounds 128 → 128 · ledger entries 192 → 192  (nothing deleted)
[platform] boot   migration 002 · released  19 pre-29 session(s) the last process left open, and 1 fence(s) with them
[platform] boot   migration 002 · after     every wallet is opening + ledger: 0 of 105 off · open wallets: 0 · players: 0
[platform] boot   storage: postgres postgres://localhost/rfs · migrations 001, 002 · found 0 player(s), 105 session(s) (not released: 0 http, 0 socket), 128 settled round(s), 0 fence(s) — they survived the last process · swept 0 socket session(s) the last process left open, and 0 fence(s) with them
```

**Found 5,276,560,000 · moved 0 · closed 956,440,000 (19 wallets) · dropped 0.** Every later boot
says `migrations 001, 002` and applies nothing.

---

## 3 · WHAT WAS BUILT

### New files

| file | what it is |
|---|---|
| `services/platform/src/storage/migrate.ts` | **The migration runner.** **Today:** applies the numbered `.sql` files a database has not had, in order, each once. It records each in `schema_migrations`, prints their notices, and refuses to run older code against a database that records a version it has no file for. **Later:** 003 is a file; the runner does not change. **Why its own file:** it is about the schema's history, not about any row a player owns, which is what `PostgresRepository.ts` holds. |
| `services/platform/src/storage/migrations/002_players.sql` | **Migration 002.** **Today:** adds players, re-keys wallet / round / ledger / fences to the player, closes the pre-29 wallets, and prints found / moved / closed / dropped. **Later:** history. **Why a migration and not more of 001:** renames and a once-only money report are not idempotent by construction (report (e)). |
| `client/src/core/playerId.ts` | **The one thing the browser keeps.** **Today:** reads and writes `localStorage["rfs.player"]`, absorbing a throwing or refused storage in one place, said once. **Later:** steps 30–31 find XP and a profile through the same id; nothing more is kept here. **Why its own file:** storage access can throw, and that failure needs exactly one home. |
| `client/src/ui/OutOfCoinsPopup.ts` | **The ROC pop-up** (owner's Q5). **Today:** a scrim and three `bar.winBox` boxes: OUT OF COINS with both numbers, an inert SHOP, and BACK TO LOBBY. **Later:** SHOP opens the shop; the art pass replaces the boxes. **Why its own file:** it is a DOM layer like the connection overlay, built once by `main.ts`, and the game screen may only `show` / `hide` it. |
| `docs/steps/29-identity-and-bankroll.md` | This document. |

**Moved:** `src/storage/schema.sql` → `src/storage/migrations/001_schema.sql`. The only change is
its header, which now says it is migration 001 and is history.

### Changed files — what changed, why, and what would have broken otherwise

| file | what changed | what would have broken otherwise |
|---|---|---|
| `packages/contracts/src/index.ts` | `SessionOpenRequest { playerId }` (NEW); `SessionOpenResponse.playerId`; the socket's `session.open` payload typed as the request; `RoundStateSettled.sameSession` **removed**; the `clientRoundId` and round-query notes say "player". | No way to carry identity; `sameSession` would claim a closed wallet that no longer exists. |
| `services/platform/src/storage/Repository.ts` | `Player`, `PlayerRepository`, `Transport`; `Session.playerId`; `sessions.create(playerId, transport)`; `WalletRepository` → `balance(playerId)` only; rounds keyed by player; `RoundSettlement` carries `totalBet`, `totalWin` and `result(money)`; `RoundSettleOutcome`; `RoundFinding` → found / nowhere; `Storage.players`. | Rulings 2–4 cannot be expressed at the interface. |
| `services/platform/src/storage/PostgresRepository.ts` | **The unit of work is gone.** `settle` is one transaction with a guarded `UPDATE … WHERE balance >= bet`. Player-keyed reserve / fence / replay; `players.create` with its wallet; `openPostgresStorage` runs `migrate`, checks seven tables, and **sweeps orphaned socket sessions**. | Debt 76's race (report (d), test G76); orphaned sockets and their fences for ever (debt 78). |
| `services/platform/src/storage/InMemoryRepository.ts` | The same re-keying; `settle` checks and moves in one synchronous turn; players `Map`; wallets shared by players / wallets / rounds. | The two columns would differ in kind, not only in surviving restarts. |
| `services/platform/src/storage/index.ts` | Exports the new types; the in-memory boot line says a restart makes every returning browser a NEW player. | — |
| `services/platform/src/answers.ts` | `answerSessionOpen(storage, transport, body)` finds or mints the player, then opens a session pointing at it, and logs NEW / RETURNING. | No identity. |
| `services/platform/src/index.ts` | `POST /session/open` reads a JSON body (empty = no id). | The HTTP column could not name its player. |
| `services/platform/src/socket.ts` | `session.open` passes its payload and `'socket'`; the release no longer calls `wallets.close`. | **The bug itself:** the release closed the wallet (debt 71). |
| `services/platform/src/slot/spinProxy.ts` | Reserve and release by `session.playerId`; **the 402 check, debit, credit and payload moved into one `rounds.settle` call**; `wallet` log lines print **after** the commit; the 402 hint says the bankroll persists. | Two sessions of one player could both pass the 402 check (debt 76). |
| `services/platform/src/slot/roundQuery.ts` | `fence(player, session, id)`; `ambiguous` and `sameSession` removed; the log names which session of the player spun it. | Debt 73's scope stays "whoever holds the id". |
| `services/platform/src/slot/configProxy.ts`, `wallet/balanceQuery.ts` | `wallets.balance(session.playerId)`. | They would read a wallet keyed by session that no longer exists. |
| `services/platform/src/config.ts` | `STARTING_BANKROLL`'s comment: a new **player's** opening, once. | A comment saying "every session". |
| `client/src/core/session.ts` | `openAsPlayer`: sends the kept id, keeps the answered one, logs RETURNING / NEW. **`reopenSession` now opens onto the same player.** | Done-when 1 and 2. |
| `client/src/core/LobbySource.ts`, `net/HttpLobbySource.ts`, `net/SocketLobbySource.ts` | `openSession(playerId)`; HTTP sends a JSON body. | — the carrier. |
| `client/src/core/net/HttpSpinSource.ts`, `net/SocketSpinSource.ts` | The `sameSession` check removed. | Every SETTLED answer would be rejected (the field is gone). |
| `client/src/game/GameScreen.ts` | The "foreign round" path removed: a found round snaps to its `balanceAfterBet` and rolls to its `balance`. `mayPress()` (ROC) guards the tap's `SPIN_PRESSED`. Teardown hides the pop-up. Two new constructor arguments. | Done-when 2 (the pill would not move on a resumed win), and Q5. |
| `client/src/game/Autoplay.ts` | `createAutoplay(fsm, mayPress)`: asks before each spin and turns itself off on `false`. | Autoplay would fire 402s into recovery. |
| `client/src/ui/ConnectionOverlay.ts` | Q8's copy: `CONNECTION RESTORED · BALANCE n` and `CONNECTION RESTORED · YOUR LAST SPIN WON n / TAP TO WATCH IT · BALANCE n`; `showNewSession(balance)`; `ResumeFinding.found` removed. | The screen would say "NOT IN BALANCE" about money that is. |
| `client/src/main.ts` | The RECONNECT writes the player's balance and one-number notice; builds the ROC pop-up (BACK TO LOBBY = the router); passes `() => model.balance` and the pop-up to `GameScreen`; `window.net.player` and `window.net.outOfCoins`. | — the wiring. |
| `client/src/core/layout.ts` | `outOfCoinsPopup` positions (the only place coordinates live). | Coordinates in a UI file. |
| `games/dragon-run/math/betLevels.json` | **Only the `provenance` string** (ruling 6). | — |
| `games/dragon-run/service/test/golden.json` | **Only `mathsHash`**, pasted by hand (Q7): `55084ce5…` → `85c7c33a…`. The spin hash is unchanged. | `pnpm test` fails with `THE MATHS CHANGED`. |

---

## 4 · ACCEPTANCE — raw output

**The harness** (scratch, not committed, like steps 25–28):
- **The stack:** Postgres 17.11 (Homebrew) with `rfs`; the platform on :4000, as `t29-pg` / `-crash`
  (Postgres) or `t29-mem` / `-crash` (memory); `slot:debug` on :4100; `pnpm drop-proxy` on :4201; the
  client on :5173 through the proxy.
- **Process deaths are always SIGKILL.** Either the step-28 preload (`sigkill-exit.mjs`), which turns
  the crash seam's `process.exit(70)` into `kill -9`, or `kill -9` from outside, with the exit status
  read by `wait`: 137.
- **Test A uses the installed Chrome**, headless, on a **throwaway profile directory** in the
  scratchpad, driven over the DevTools protocol (`cdp.mjs`, borrowing `ws` from the platform).
  Quitting it is a real process exit (`Browser.close`, checked by `pgrep`), and reopening it is a new
  process on the same on-disk profile. The idle and heartbeat runs used the same driver. Everything
  else ran in the Browser pane, which was hidden, so the reels were stepped by `motion.step`.

### A · DONE-WHEN 1 — A REAL BROWSER CLOSE

```
chrome Chrome/156.0.8078.47 · pid 35495 · profile …/scratchpad/chrome-profile-A
first visit: player 964ee29d minted · localStorage rfs.player = 964ee29d · balance 50000000
{"label":"BEFORE THE CLOSE","player":"964ee29d","pill":"50,900,000","model":"50,900,000","platform":"50,900,000","dbRow":"50900000|50000000|t","session":"1f1c27fb"}
CLOSED: chrome exit code 0 signal null · chrome processes on port 9333 left: 0
REOPENED: chrome pid 35545 (a new process) · same profile directory
{"label":"AFTER THE BROWSER CLOSE","player":"964ee29d","pill":"50,900,000","model":"50,900,000","platform":"50,900,000","dbRow":"50900000|50000000|t","session":"dbe8cdec"}
{"label":"AFTER A RELOAD","player":"964ee29d","pill":"50,900,000","model":"50,900,000","platform":"50,900,000","dbRow":"50900000|50000000|t","session":"bcc45695"}
{"label":"IN A NEW TAB","player":"964ee29d","pill":"50,900,000","model":"50,900,000","platform":"50,900,000","dbRow":"50900000|50000000|t","session":"c41532f2"}
same player and same number in all three: true
```

The spins were a forced 940,000 win, then one unforced loss, giving 50,900,000.
- **Pill:** the lobby's DOM text.
- **Platform:** `GET /balance` with the page's session.
- **Row:** `wallets` (balance | opening | open).
- **Four sessions, one player.**

**Which of the three tests the done-when?**
- **The browser close.** Only state on disk survives it.
- **A reload** passes with `sessionStorage` too. It shows only that the page re-reads.
- **A new tab** is the one that tells `sessionStorage` (per tab) from `localStorage` (per origin).
- **The browser close alone** could pass with `sessionStorage` under Chrome's "continue where you
  left off".

So the three together are what pin it to `localStorage`. The close is the done-when.

**A2 · the losses** (ruling 1):

```
kept player 964ee29d · balance 50900000
after localStorage.clear() + reload: player 6a909ceb (NEW) · balance 50000000 · the old player's row still holds 50900000
REFUSED (storage throws SecurityError): load 1 → player id kept: null · balance 50000000 · load 2 → kept: null · page READY · lobby tiles 20
[platform] wallet player af3f1c3a · NEW (the browser sent no player id) · balance 50,000,000 · session dfdb653c over socket
[platform] wallet player 4ff58e39 · NEW (the browser sent no player id) · balance 50,000,000 · session 3747d290 over socket
```

### B · DONE-WHEN 2 — DROPPED MID-SPIN ON A LIVE SERVER, AND IT CAN NOW FAIL

`dropSpinReply`, a forced win, RECONNECT:

```
before            player a680f40c · 50,000,000
during the drop   conn LOST · fsm RECOVERING · overlay CONNECTION LOST · round queries 0
[platform] wallet [b1c34e9c] debit 20,000 · 50,000,000 → 49,980,000
[platform] wallet [b1c34e9c] credit 940,000 · 49,980,000 → 50,920,000
[platform] socket RELEASED #1 · session 56971726 ended · no money touched (step 29: the wallet is the player's, not the session's)
[platform] wallet player a680f40c · RETURNING · balance 50,920,000 · session 432cf8b5 over socket
[platform] round  [b1c34e9c] query → SETTLED r_dfc67d47-… · spun in session 56971726, the same player's (a680f40c) — the same wallet · the stored result goes back (afterBet 49,980,000 → 50,920,000) · the player's balance now 50,920,000
notice            CONNECTION RESTORED · YOUR LAST SPIN WON 940,000 / TAP TO WATCH IT · BALANCE 50,920,000
after the tap     IDLE>SPIN_PRESSED>SPINNING · SPINNING>REQUEST_FAILED>ERROR · ERROR>RECOVER>RECOVERING · RECOVERING>RESULT_FOUND>STOPPING · STOPPING>REELS_LANDED>EVALUATING · EVALUATING>WINS_FOUND>PRESENTING
                  stops 25,23,26,19,18 · box 940,000 · pill 50,920,000 · platform 50,920,000 · same player a680f40c
rows              round b1c34e9c · session 56971726 · bet 20000 · debit 20000, credit 940000
```

**Broken on purpose.** In `core/session.ts`, a RECONNECT sends no player id (`const kept = why ===
'RECONNECT session' ? null : readPlayerId();`):

```
start             player a680f40c · 50,920,000
notice            SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT / TAP TO CONTINUE · BET NOT TAKEN · BALANCE 50,000,000
after             RECOVERING>NO_ROUND>IDLE · pill 50,000,000 · platform (this session) 50,000,000 · player now 37a93733
THE DATABASE      a680f40c | 51,840,000        37a93733 | 50,000,000
                  a680f40c's round c446aa7a: bet 20000 · win 940000 · balance 51840000
```

The screen showed **50,000,000** and "never reached it". The row holds **51,840,000**, with that
round settled and paid. Step 27's test B kept a lie out only while the clause could not fail; this
is the clause failing. **Reverted** (the file copied back from the scratchpad; `grep BREAK` finds
nothing). Re-pointed at `a680f40c`, the page read **51,840,000**: the money was there all along.

### C · DONE-WHEN 3 — `kill -9`, RESTART, RECONNECT

**The round that settled** (the crash seam, SIGKILL):

```
before            player a680f40c · pill 53,680,000 · session 108f66a5
[platform] wallet [6054accc] debit 20,000 · 53,680,000 → 53,660,000
[platform] wallet [6054accc] credit 940,000 · 53,660,000 → 54,600,000
[platform] round  [6054accc] r_29307ffd-… SETTLED · dragon-run · bet 20000 · win 940000 · …
[sigkill-exit] process.exit(70) at the crash seam → kill -9 35850 (SIGKILL)          · port 4000: nothing listening
client            IDLE>SPIN_PRESSED>SPINNING · SPINNING>REQUEST_FAILED>ERROR · ERROR>RECOVER>RECOVERING · conn LOST · asks 0
rows              wallet a680f40c 54,600,000 OPEN · session 108f66a5 released_at NULL (orphaned) · round 6054accc debit 20000, credit 940000
— restart —
[platform] socket SWEPT · session 108f66a5 was a socket session the last process never released (its close handler never ran) · released now
[platform] boot   storage: postgres … migrations 001, 002 · found 6 player(s), 123 session(s) (not released: 0 http, 0 socket), 135 settled round(s), 0 fence(s) … · swept 1 socket session(s) …
RECONNECT         asks 1 · notice CONNECTION RESTORED · YOUR LAST SPIN WON 940,000 / TAP TO WATCH IT · BALANCE 54,600,000
after the tap     …RECOVERING>RESULT_FOUND>STOPPING · STOPPING>REELS_LANDED>EVALUATING · EVALUATING>WINS_FOUND>PRESENTING
                  stops 25,23,26,19,18 · box 940,000 · pill 54,600,000 = platform = row · player a680f40c
```

Step 28's test D found this money "on an open wallet row that nothing can reach"; it is now the
player's.

**The round that never settled.** A test-only `pg_sleep(8)` trigger (created and dropped by
`killwindow.sh`, never in a migration) holds settle's one transaction at a chosen statement. The
script confirms through `pg_stat_activity` that the platform is waiting there, then runs `kill -9`.

```
wallets  INSIDE THE WINDOW: [PgSleep · UPDATE wallets SET balance = balance - $2 + $3 WHERE id = $1] · kill -9 35977 → exit status 137 · curl 000 · rounds 0 · entries 0 · wallet 50000000
rounds   INSIDE THE WINDOW: [PgSleep · INSERT INTO rounds (round_id, player_id, session_id, client_] · kill -9 36222 → exit status 137 · curl 000 · rounds 0 · entries 0 · wallet 50000000
entries  INSIDE THE WINDOW: [PgSleep · INSERT INTO wallet_entries (round_id, wallet_id, kind, amoun] · kill -9 36452 → exit status 137 · curl 000 · rounds 0 · entries 0 · wallet 50000000
entries  (again, for step 28 D below) · kill -9 39912 → 137 · nothing written
entries  (again) · kill -9 40170 → 137 · nothing written
CONTROL  the same stall, NOT killed → HTTP 200 after the stall · rounds 1 · entries 2 · wallet 50920000
every run: off-ledger wallets 0 · orphan entries 0
```

`rounds` is the hard window: the wallet row has already moved, *inside* the transaction, when the
process dies.

**The same kill through the real client** (window `rounds`, player `a680f40c`):

```
before            pill 54,600,000 · tap (a forced win)
INSIDE THE WINDOW: [PgSleep · INSERT INTO rounds (round_id, player_id, session_id, client_] · kill -9 36745 → exit status 137
rows              a680f40c: rounds 5 (unchanged) · wallet 54,600,000
— restart, RECONNECT —
notice            SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT / TAP TO CONTINUE · BET NOT TAKEN · BALANCE 54,600,000
after             RECOVERING>NO_ROUND>IDLE · pill 54,600,000 = platform = row
```

**Six kills, all seen inside the window, all exit 137, none wrote anything; the control committed.**
Step 28 ran nine; this step ran six (five by HTTP, one through the client), plus the control. The
`NEVER REACHED IT` copy is debt 79's and was not touched.

### D · DEBT 71's 940,000, PAID — step 26's test F, end to end

```
BEFORE        wallet a680f40c | balance 51840000 | opening 50000000 | closed_at NULL
              session 669133de | socket | released_at NULL
client        drop (dropSpinReply) · conn LOST · fsm RECOVERING · pill shows 51,820,000 (prediction)
DURING        wallet a680f40c | balance 52760000 | opening 50000000 | closed_at NULL        ← the release did NOT close it
              session 669133de | socket | released_at 1792838090504
              last round a15cdeaf | session 669133de | bet 20000 | debit 20000, credit 940000
RECONNECT     notice CONNECTION RESTORED · YOUR LAST SPIN WON 940,000 / TAP TO WATCH IT · BALANCE 52,760,000
              …RECOVERING>RESULT_FOUND>STOPPING · STOPPING>REELS_LANDED>EVALUATING · EVALUATING>WINS_FOUND>PRESENTING
              stops 25,23,26,19,18 · box 940,000 · pill 52,760,000 · platform 52,760,000 · session d607cd3c · player a680f40c
AFTER         wallet a680f40c | balance 52760000 | opening 50000000 | closed_at NULL
              session d607cd3c | socket | released_at NULL
```

At step 26 the same flow closed the wallet and showed `LAST SEEN 50,000,000`. **The win settled
during the drop is in the balance after the reconnect.**

**What the pill does while the late round plays** (every server write to the model, a third run):

```
52,740,000 (prediction) → 53,680,000 (the RECONNECT's session) — notice up: TAP TO WATCH IT · BALANCE 53,680,000 — 52,740,000 → 53,680,000
```

After the tap the pill **steps back** to the round's `balanceAfterBet` and rolls up to its
`balance`. Both are server numbers from that round, but the first is no longer current. New debt
80, a feel decision.

### E · THE TWO COLUMNS

| test | POSTGRES | MEMORY |
|---|---|---|
| **A** (browser close, reload, new tab) | 50,900,000 throughout, plus the row | identical (50,900,000; player `aa3d4a8d`), **while the process lives** |
| **B / D** (drop on a live server) | 50,920,000 = platform; notice `…WON 940,000 / … BALANCE 50,920,000` | identical: `…BALANCE 50,920,000`, pill 50,920,000 = platform |
| **F** (scope) | wrong player UNKNOWN · right player SETTLED | identical (wrong `405e1f1c` → UNKNOWN 50,000,000; right player, new session → SETTLED 940,000 / 50,920,000) |
| **G76** (two sessions race for the last 2,000,000) | A 200 (→ 0) · B **402** · `/balance` 0 · rows: 25 rounds, opening + ledger = 0 | identical: A 200 (→ 0) · B **402** · `/balance` 0 |
| **C** (kill -9, restart, RECONNECT) | the round found, the balance exact | **cannot**: `player a3382ac6 · NEW` … the kept id unknown after the restart → player `c78102cc`, `SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT / … BALANCE 50,000,000`, pill 50,000,000, a round that SETTLED a 940,000 win reported as never reached |
| **G78** (the boot sweep) | measured | **cannot**: nothing survives to sweep |

**The differences, named rather than explained away:**
1. **Memory forgets players at a restart, by design.** Done-when 3 and the boot sweep cannot run
   there, and the lie lives exactly where the process-death rule says it does.
2. **Q2's cost, measured here.** The pane's kept `a680f40c` was unknown to the memory platform, so
   it was handed a NEW player (`8238451d`) and the kept id was replaced. Switching a browser between
   the columns orphans its Postgres player from that browser; I re-pointed it by hand. And the
   RECONNECT that landed on that new player said `CONNECTION RESTORED · BALANCE 50,000,000`: a reset,
   explained only in the console. New debts 81 and 83.

**Everything memory can run, it matches.**

### F · DEBT 73's SCOPE REFUSES

```
the round: clientRoundId 6054accc-caa0-4143-bd28-12fdf75e1c11 · player a680f40c
WRONG player: player fd6a9145 · session 25e5874f
  GET /round → {'schemaVersion': 1, 'state': 'UNKNOWN', 'clientRoundId': '6054accc-…', 'balance': 50920000}
RIGHT player: a680f40c · session 3a41d083 (a NEW session, not the one that spun it)
  GET /round → {'state': 'SETTLED', 'roundId': 'r_29307ffd…', 'reelStops': [25, 23, 26, 19, 18], 'totalWin': 940000, 'balanceAfterBet': 53660000, 'result.balance': 54600000, 'balance now': 54600000, 'no sameSession field': 0}
[platform] round  [6054accc] query → UNKNOWN · player fd6a9145 has no round under this id · now FENCED for this player: a late copy of the spin will be refused 409 · balance 50,920,000
[platform] round  [6054accc] query → SETTLED r_29307ffd-… · spun in session 108f66a5, the same player's (a680f40c) — the same wallet · …
```

The wrong player's fence is its own `(player, id)` pair and does not touch `a680f40c`'s round.

### G · DEBTS 76 AND 78, MEASURED

**76 · two sessions of one player, the same last coins, at once:**

```
player fe21b07d · session A 5c7dfda4 · session B 7e381698 (same player, same wallet) · balance 50,000,000
after 24 losing max-bet spins on A: 2,000,000 — exactly one 2,000,000 bet left
RACE  session A: HTTP 200 · balanceAfterBet 0 → balance 0
RACE  session B: HTTP 402 · that spin costs 2,000,000 coins and this wallet holds 0
GET /balance → 0
rows: wallet 0 · rounds 25 · debits 25 50000000 · opening + ledger = 0
[platform] round  [45b4df4f] RELEASED r_699c3a2d-… · the wallet holds 0 and the spin costs 2,000,000 · nothing rolled into the ledger, nothing debited
```

**One 200, one 402, decided by the database.** No 500, no round left OPEN, and the ledger balances.
- **What step 28's unit of work would have done instead** (report (d)): session B's 402 check could
  not see A's pending debit, and the overdraft would have been caught only at COMMIT, as a 500 with
  the round left OPEN.
- **That half is reasoned, not measured.** The combination "a per-session unit of work in front of a
  per-player wallet" never existed to run.

**78 · fence row counts:**

```
0 · BEFORE                     · fences 2 (by unreleased socket sessions 1, by unreleased http sessions 1, by released sessions 0) · unreleased sessions: socket 1, http 8
1 · a socket session wrote 3 fences and closed politely → fences 2 (its 3 deleted on release)
2 · two socket sessions wrote 3 each and were HELD OPEN  · fences 8 (by unreleased socket sessions 7, by unreleased http sessions 1) · unreleased sessions: socket 3, http 8
    kill -9 37014 · port 4000: nothing listening
3 · after kill -9 (no close handler ran)                · fences 8 (by unreleased socket sessions 7, …) · unreleased sessions: socket 3, http 8
— restart —
[platform] socket SWEPT · session 6f1a5e9c … · SWEPT · session 4df48cb0 … · SWEPT · session ab525359 …
[platform] boot   storage: … swept 3 socket session(s) the last process left open, and 7 fence(s) with them
4 · after the restart                                   · fences 1 (by unreleased socket 0, by unreleased http 1) · unreleased sessions: socket 0, http 8
the fence that stays · fd6a9145 · 6054accc · written by http session 25e5874f
```

### H · THE CEILING STILL REFUSES BOTH WAYS; THE GOLDEN

Step 22's test B, re-run on the step-29 ladder (the maths module loaded directly, no gate; then
`pnpm math:validate`):

```
H0 · the step-29 ladder        LOADED · §9.3 ceiling · maxBet 2,000,000 (betLevels.json) × 50 lines (paylines.json) × 50 (paytable.json, PIC1 × 5) = 5,000,000,000 < 9,007,199,254,740,991
H1a · a 7th level 3,602,879,701,896   LOADED · … = 9,007,199,254,740,000 < 9,007,199,254,740,991
H1b · 3,602,879,701,897                slot-service: §9.3's CEILING ASSERTION FAILED — … maxBet × lines × maxMultiplier = 9,007,199,254,742,500 …
                                       FAIL  C1 · the largest theoretical win stays an exact integer
H2a · '9' × 5 = 90,071,992             LOADED · … × 90,071,992 (paytable.json, 9 × 5) = 9,007,199,200,000,000 < 9,007,199,254,740,991
H2b · '9' × 5 = 90,071,993             slot-service: §9.3's CEILING ASSERTION FAILED — … = 9,007,199,300,000,000 …
                                       FAIL  C1 · …
reverted · git status --short games/ → betLevels.json, golden.json (ruling 6 and Q7 only)
```

**The golden** (`pnpm golden`), before and after ruling 6's note:

```
before   spin hash  1f1cf5f8e38f…  same    maths hash  55084ce5ba35…  same
after    spin hash  1f1cf5f8e38f…  same    maths hash  85c7c33ab15e…  MOVED
pnpm test (before pasting):  THE MATHS CHANGED — …golden.json was rolled against different data.
                             maths hash  recorded 55084ce5…  now 85c7c33a…
                             spin hash   now 1f1cf5f8…  (same — the edit changed no outcome)
                             # tests 3 # pass 2 # fail 1
after pasting the maths hash by hand:  # tests 3 # pass 3 # fail 0
```

**Which it should be:** the **maths hash should move and the spin hash should not.** Step 24 made
the maths hash cover `note` and `provenance` on purpose: "a note edit moves the maths hash and not
the spin hash, and the test's message then says 'the data changed and the machine did not'." That
is exactly the message it printed. The brief's premise ("nothing the golden covers") was the one
thing here that was wrong, and §0.1 (i) raised it before any code.

### I · TEARDOWN — ten laps

```
lap 1  · enter, leave                                  · in: fsmL 2 connL 3 nodes 5 roc 7 canvas 1 · out: connL 2 nodes 5 roc 7 canvas 0 overlay hidden · player a680f40c
lap 2  · drop and resume · pill 55,520,000             · in: fsmL 2 connL 3 nodes 5 roc 7 canvas 1 · out: connL 2 nodes 5 roc 7 canvas 0 overlay hidden · player a680f40c
lap 3–8 · (4, 6, 8 drop and resume: 56,440,000 · 57,360,000 · 58,280,000)  · identical counts, every lap
lap 9  · left while LOST                               · in: identical · out: connL 2 nodes 5 roc 7 canvas 0 overlay lost
lap 10 · left with the resume notice up                · in: identical · out: connL 2 nodes 5 roc 7 canvas 0 overlay hidden
after the laps: player a680f40c · balance 58,320,000 · platform 58,320,000 · reopens 6
DB, sampled every 0.25 s across the laps (102 samples): pool connections 0 or 1 (max 1) · players 11 in all 102 · unreleased socket sessions 1 (0 briefly between a drop and its RECONNECT)
11 s idle later: pool 0
```

**No player row per lap**: six RECONNECTs, one player. (`fsmL 2` with this harness, which did not
subscribe; step 28's was 3 because its harness did.)

### J · STILL TRUE

```
pnpm -r build              exit 0
pnpm lint                  exit 0
pnpm test                  # tests 58 # pass 58 # fail 0 · # tests 3 # pass 3 # fail 0
pnpm math:validate         31 rules checked, all pass.
verify.py                  PASS — non-text assets pixel-identical; text assets within their envelopes.   (with the repo's .venv: system python3 has no Pillow)
the chunk split            entry index-BCQIKayU.js 59,948 bytes (step 28: 57,951; +1,997 = playerId.ts + the ROC pop-up + its layout) · 25 chunks · "pixi" in the entry: 0
regions                    "[debug] region sizes: all 7 regions agree with their art" · "all 21 regions agree with their art" · sessionOpens() 1
concrete classes outside src/storage/   none
100 autospins exact        100 SPIN_PRESSED · 100 spins on the wire · 100 rounds in the database · 100 debits, 38 credits · round queries 0 · prediction after: false
                           58,580,000 − 2,000,000 + 10,080,000 = 66,660,000 = the wallet row = server = client · difference 0
                           (my counter read 101 — it also counted the STOP self-transition SPINNING>STOP_PRESSED>SPINNING it sent to end the run)
five-minute idle expiry    expired 300,107 ms after the tap · close 4001 "session expired" · SESSION EXPIRED · still PRESENTING · 2,966 presentation changes in the wait
30-second heartbeat        DEAD #9 … 30003 ms after the first unanswered ping · client CONNECTION LOST (close 1011 — the proxy's translation) · re-run: 30002 ms
step 19 A                  777,777 (222,235)(590,607)(958,421)
step 21 B                  99,999,999,999 20/164.688 · 100,000,000,000 19.08/169.931 · 100,000,000,000,000 15.17/169.951 · 1,000,000,000,000,000 13.98/169.944
step 21 E                  0 ms 50,000,000→60,000,000 credit 0/500 ffffff · 150 ms 56,570,000 150/500 ffdb6d · 200 ms 60,000,000→70,000,000 0/500 ffffff · 450 ms 68,750,000 250/500 ffd24a · 650 ms 69,990,000 450/500 fff1c7 · 700 ms 70,000,000 none ffffff
matrices                   7 × 11 = 77 · legal 13 · ignored 64 · connection 4 × 6 = 24 · legal 8 · ignored 16 · triple-assertion fires 0
STOP slam 1 / 2 / 3        STOP at 1,000 in STOPPING → landsAt 1200 ×5, grid 5,4,7,6,2 = payload · STOP at the answer's instant → 675 ×5, spread 0, grid = payload · FIRED "ReelSpin.slam: reel 1 has only 2 rows left to travel and the pool is 7 deep, …"
step 27 A                  = test B above
step 27 C (nothing in flight)  lost after 49,283 ms (pongs stopped) · remounted IDLE · round queries 0 · CONNECTION RESTORED · BALANCE 68,460,000 · pill 68,460,000 → 68,460,000 = platform   ← step 26's reset is gone
step 27 E (never reached)  …RECOVERING>NO_ROUND>IDLE · SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT / TAP TO CONTINUE · BET NOT TAKEN · BALANCE 66,640,000 · offsets 10,5,18,21,28 before and after · box YOUR BET WAS NOT TAKEN · pill = platform
step 27 F (/__kill)        STOPPING → IDLE · queries 0 · pill 72,140,000 = server · Stage A (rolling) → IDLE · queries 0 · 73,060,000 = server · Stage B (holding) → IDLE · queries 0 · 73,980,000 = server · IDLE → IDLE · queries 0 · unchanged
step 27 G1 (resume's answer swallowed)  second drop: LOST, RECOVERING, not announcing · then: landings 1 · presentations 1 · round queries 2 · box 940,000 · pill 67,560,000 = platform · rows 1 record, 1 debit, 1 credit
step 27 G2 (drop with the notice up)    DEAD 30,002 ms · notice withdrawn → CONNECTION LOST · then: landings 1 · presentations 1 · round queries 2 · box 940,000 · pill 68,480,000 = platform · rows 1 / 1 / 1
step 28 A                  not applicable as written (its done-when was "no calling code changes"; this step changed callers by design). What survives of it: no file outside src/storage/ names a concrete class.
step 28 C                  crash after settle over HTTP, restart · retry #1, #2 (same session) → 200 · 1,113 bytes · bytes identical to the stored row: True · retry #3 from a NEW session of the same player → 200, REPLAY, identical · rows 1 / 1 / 1 · GET /round → SETTLED 50,920,000
step 28 D                  killed before COMMIT · GET /round (the HTTP session survived) → UNKNOWN · balance 50,920,000 · a late copy → 409 "round '…' was declared UNKNOWN by a recovery query and is closed"
step 28 E                  rounds_once · wallet_entries_round · wallet_matches_ledger ("holds 67660000 but its opening 50000000 plus its ledger 16660000 is 66660000") · wallet_entries_once · wallets_no_overdraft · ledger_is_append_only (DELETE rounds, UPDATE entries) · fenced_xor_settled (both ways) — each REFUSED; and the three new ones: sessions_name_a_player, wallets_players_never_close, wallets_player_is_id — each REFUSED · after all of it: balance 66,660,000 = opening + ledger
step 28 F                  six kills in three windows (C above), all inside, all 137, none wrote; the control committed
```

Step 27 F is **better than before**, not merely the same. At steps 27 and 28, a kill in STOPPING
showed the old balance because the win belonged to the released session. Now the win is in the
balance (72,140,000) even though the player never watched the round land (debt 72 is about the
watching, and stays).

### THE ROC POP-UP (owner's Q5) — and broken on purpose

```
player 5c5435e7 at exactly 1,000,000 (24 losing max-bet spins + 2 at 500,000, by HTTP)
bet 2,000,000 · tap → fsm stays IDLE · spins sent 0 · no prediction (pill 1,000,000, predicted false)
                     OUT OF COINS · BALANCE 1,000,000 · BET 2,000,000 / SHOP · COMING SOON / BACK TO LOBBY
SHOP pressed         still shown · shopPresses 1 · [roc] SHOP pressed (1) — there is no shop yet …
BACK TO LOBBY        path / · pop-up hidden
bet 500,000 · tap → SPINNING · 1 spin sent · balance 500,000 · no pop-up
balance 500,000 = bet 500,000 · hold → autoplay ON → 1 spin (forced loss) → OUT OF COINS · BALANCE 0 · BET 500,000 · autoplay OFF · IDLE
screenshot           the three boxes over the reels, pill 0, bet 500,000
```

**Broken:** the tap's check skipped (`fsm.send('SPIN_PRESSED')` without `mayPress()`):

```
pill showed   -20,000 (prediction) → 0
history       IDLE>SPIN_PRESSED>SPINNING · SPINNING>REQUEST_FAILED>ERROR · ERROR>RECOVER>RECOVERING · RECOVERING>NO_ROUND>IDLE
error         platform: WS slot.spin #3 … returned HTTP 402. {"error":"that spin costs 20,000 coins and this wallet holds 0", …
pop-up        not shown
```

A **negative** balance on screen, and a refusal routed through the lost-reply recovery path. That
is what the check prevents. **Reverted.**

**Said rather than smoothed over:** that edit made Vite reload **every** open client, including the
headless tab running the five-minute idle test, which came back IDLE instead of cycling a win. The
run was discarded and re-run with no file edits during it (the result above is the clean run). Step
28 lost an idle run the same way.

---

## 5 · THE DEBT LIST

**Closed by this step:**

| # | item | what closed it |
|---|---|---|
| **68** | RECONNECT reset the balance to the starting bankroll. | The session opens onto the player's wallet: test C (after a SIGKILL), step 27 C (`68,460,000 → 68,460,000`). |
| **71** | A win settled during a drop was lost with the released session. | Test D: the release no longer closes the wallet; 52,760,000 = the row after the RECONNECT. The pre-29 money is closed and kept, by the owner's ruling, with the numbers (§2). |
| **73** | The round read was "whoever holds the id". | (player, id): test F refused the right id with the wrong player. |
| **76** | The unit of work assumed one session per wallet. | Q3: `settle` carries the money; the guarded UPDATE decides affordability (G76: 200 / 402 in both columns). The unit of work is deleted. |
| **78** | Fences lived for ever under HTTP and kill -9 orphans. | The rule (Q4), measured (G78: 8 → 1 across a kill and restart). **Its stated cost is carried as new debt 82** rather than hidden inside a closed item. |

**Not worked on, but moved by this step's rulings (named, left open for the owner to judge):**

| # | what moved |
|---|---|
| **72** | Its MONEY half is gone: a drop mid-STOPPING now leaves the win in the balance (step 27 F). The player still never watches the round land. |
| **77** | Its premise is gone: there is no pending money, and the `wallet debit` / `credit` lines now print after the commit (Q3 moved them). Not closed here, because the brief said not to touch 77. |

**Carried forward, unchanged:** 1, 2, 3, 4, 5, 7, 8, 9, 12, 14, 15, 16, 18, 19, 21, 24, 25, 28, 29,
30, 33 (open half), 34, 35, 36, 39, 40, 41, 42, 45, 47, 50, 52, 53, 56, 57, 58, 59, 60, 61, 62, 63,
64, 65, 67, 70, 72, 74, 75, 77, 79.

**Added by this step:**

| # | item | who owns it |
|---|---|---|
| **80** | **A resumed round replays its own two balances.** After the tap, the pill steps back from the current balance to the round's `balanceAfterBet`, then rolls up to its `balance` (measured: 53,680,000 → 52,740,000 → 53,680,000). Every number is a server number, but the first is no longer current. With two tabs, another session's spending between the round and the resume would leave the pill on a stale `balance` until the next server message. | **the owner** (feel), **step 31** if multi-tab matters |
| **81** | **A session that lands on a NEW player says so only in the console.** This is the case where the server did not know the kept id: memory restarted, or the database was wiped. The overlay reads `CONNECTION RESTORED · BALANCE 50,000,000`. Ruling 1 accepts a fresh bankroll; the screen does not explain this one. | **the owner** (copy) |
| **82** | **HTTP sessions are never released, so their fences live as long as the database.** That is debt 78's rule's cost, measured: 8 unreleased HTTP sessions and 1 fence. It is the HTTP column only, which part 2 does not ship. | **the owner**, if the HTTP column outlives part 2 |
| **83** | **Q2's cost: a browser switched to a platform that does not know its id is handed a new one, and the kept id is overwritten.** Measured in E: memory replaced `a680f40c` with `8238451d`, orphaning the Postgres player from that browser until re-pointed by hand. | **the owner** (the alternative on record: the client mints, the server adopts) |
| **84** | **The ROC pop-up has no art and no shop.** Three win boxes over a scrim; the message shrinks to fit (`OUT OF COINS · BALANCE 0 · BET 500,000` is small); SHOP is inert; its box builder repeats `ConnectionOverlay.ts`'s on purpose. | **the art pass** and **the shop** (owner) |
| **85** | **`CONNECTION LOST / TAP TO START A NEW SESSION`** is still step 26's copy. It is now a new *connection* session onto the same wallet. Q8 covered the notices, not this button. | **the owner** (copy) |
| **86** | **The same `clientRoundId` sent concurrently from two sessions of one player** is claimed (in `spinProxy.ts`'s comment) to be refused 409 by `reserve`'s (player, id) key. That is **reasoned, not measured**. The 409's hint ("the process that opened it died") would also be wrong in that case. | **a logging / test pass** |

**The maintenance session now owes FIVE edits to ARCHITECTURE.md**, to be made together:
- **48:** §7.1's interface block.
- **49:** §13 row 23's text.
- **§14 row 27:** step 27's re-scope.
- **§14 row 28:** step 28's re-scope, and §7.6's `UNKNOWN` sentence (debt 79).
- **NEW, the fifth: §14 rows 29–32** (the owner's split: 29 identity and bankroll, 30 XP and levels,
  31 profile, 32 Docker Compose). With it, §9.4's "the platform service session owns the balance"
  and §12.0's `SessionOpenResponse` (no `playerId`, no request body), both false since this step.

---

## WHAT TO RUN, AND WHAT TO TRY BREAKING

In four terminals (Postgres as at step 28):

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

The platform's boot line says `migrations 001, 002` (it applies nothing; 002 already ran here) and
`swept N socket session(s)`. In the browser console, `window.net.player()` is your player id.

1. **Close the browser.** Spin a few times, note the balance, **quit the browser entirely**, and
   open `http://localhost:5173` again. The same number, and the platform log says `RETURNING`. Then
   look at your row:

```bash
/opt/homebrew/opt/postgresql@17/bin/psql -d rfs -c "select id, balance, opening, closed_at from wallets where player_id is not null order by balance desc limit 5"
```

2. **Drop it mid-spin.** In the console: `fetch('http://localhost:4201/__mode?m=dropSpinReply');
   window.spinSource.debugForceOffsets([25,23,26,19,18])`, then press SPIN. The overlay says
   CONNECTION LOST. Press RECONNECT: `CONNECTION RESTORED · YOUR LAST SPIN WON 940,000 / TAP TO
   WATCH IT · BALANCE …`, and the number already includes the win.
3. **Kill it after it paid.** Restart the platform with `PLATFORM_CRASH_AFTER_SETTLE=1` in front,
   force a win and press SPIN. Restart it without the flag; the boot line says `swept 1 socket
   session(s)`. RECONNECT: the win is found and is in the balance.
4. **Run out of coins.** Raise the bet above your balance (or play a fresh player down to it) and
   press SPIN.

| try this | what should happen |
|---|---|
| DevTools → Application → Local Storage → delete `rfs.player`, reload | A NEW player at 50,000,000 (`NEW (the browser sent no player id)`). Your old row is untouched in `psql`. |
| In `core/session.ts`, make `openAsPlayer` send `null` on a RECONNECT (test B's break) | After a drop the screen shows 50,000,000 and "NEVER REACHED IT" while `psql` shows your real balance with the round paid. |
| In `psql`: `UPDATE wallets SET closed_at = 1 WHERE player_id IS NOT NULL;` (closing a wallet with its session, the bug) | Refused: `wallets_players_never_close`. And `wallets.close` no longer exists to call. |
| In `PostgresRepository.ts` `settle`, drop `AND balance >= $2` from the UPDATE | Test G76's race: the second session's spin hits `wallets_no_overdraft` at COMMIT → 500, its round left OPEN. |
| In `GameScreen.ts`, call `fsm.send('SPIN_PRESSED')` without `mayPress()` | The ROC break: a negative prediction on the pill, then a 402 routed through recovery. |
| In `psql`: `INSERT INTO sessions (id, opened_at) VALUES (gen_random_uuid(), 1);` | Refused: `sessions_name_a_player`. |
| In `psql`: `select version, file from schema_migrations;` then delete 002's row and restart | Predicted, not run: 002 runs again and fails partway (its step 3 tries to close every open wallet, now players' too, and `wallets_players_never_close` refuses). The whole boot transaction rolls back and the platform **refuses to start**. The table is the record that a migration ran. (Put the row back: `insert into schema_migrations values ('002', '002_players.sql', 0)`.) |
| Start without `DATABASE_URL`, then reconnect an existing browser | `NEW (the browser sent …, which this platform does not know)`: memory has never seen your player. Switch back to Postgres and that browser now holds the memory player's id (debt 83). Re-point it: `localStorage.setItem('rfs.player', '<your id>')`. |

Stop everything by LISTEN socket:

```bash
lsof -ti tcp:4000,4100,4201,5173 -sTCP:LISTEN | xargs kill
```

---

## NOT DONE HERE

- **No step 30** (no `xpGained`, no `levelUp`, no `levels.json`, no badge, no XP track; §12.4's
  registry still waits). **No step 31** (no profile panel, profile popup, name, avatar or close
  control). **No step 32. No phase 2.**
- No login, password, email or cross-device identity. No shop, no SKUs.
- No new rows in either machine's table. No `Graphics` art.
- No edits to ARCHITECTURE.md, ERRATA-design-brief.md, CLAUDE.md or the asset manifests. Under
  `games/`, only `betLevels.json`'s provenance note and `golden.json`'s hand-pasted maths hash.
- Debts 45, 52, 53, 56, 57–65, 67, 70, 72, 74, 75, 77 and 79 not worked on.

**Step 30 is a separate session, and begins only when the owner says so.**
