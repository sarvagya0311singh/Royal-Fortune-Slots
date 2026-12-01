# Step 46 — Player numbers and guest names

**§14 row 46** (added by this step): *"Two identifiers: the secret key stays the player UUID (the only
thing the browser sends, never shown); a public **player number** (1, 2, 3 …) is an identity column
in migration 006 (additive; existing players numbered in creation order; never reused). The default
name is `GUEST<number>` (no space, no comma), made on read. The name guard refuses any chosen name
starting with "guest" in any capitals; names chosen before stay. `session.open` and
`POST /player/name` carry `playerNumber`; log lines show it. No money path changes."* Done-when:
***"50 players created at once get 50 different numbers; existing players are numbered in creation
order; a deleted player's number is never handed out again; a guessed number gets nothing; "Guest",
" GUEST7" and "guestly" are refused and "Tiger" accepted; migration 006 applies on an empty database
and on one holding 001–005 rows (with old code still serving), in Compose from a fresh clone; the
in-memory path behaves the same."***

**Branch:** `dev`, committed as "Step 46: player numbers and guest names", **not pushed**. Nothing
merged into `main` (the owner's ruling of 2026-11-30), so the live game is unchanged.
**Measured on:** Windows 11, Node 22.17.1, Docker Desktop, `postgres:17` in Docker on :55446
(container `rfs46-pg`, removed afterwards). Platforms on :4651 (the pre-46 code, built from `HEAD`
into a scratch copy), :4652 / :4653 (this step, Postgres) and :4654 (this step, in memory). A
Compose project `rfs46` from a fresh clone, platform published on :4646 by a scratch override,
removed afterwards with `down -v --rmi local`. **A platform on :4000 and a Vite on :5173 were
already running; this step did not start or touch them.**

---

## 1 · THE TWO IDENTIFIERS

| | the **secret key** | the **player number** |
|---|---|---|
| what | the player UUID (`players.id`), unchanged since step 29 | `players.number`, new: 1, 2, 3 … |
| who makes it | the platform, `crypto.randomUUID()` | the database, an identity column (migration 006) |
| who sends it | the browser, in `session.open`, and nothing else | nobody — it only travels server → client |
| who sees it | nobody. Logs print 8 characters at most (debt 129: five error lines print it whole) | anyone: the default name `GUEST1024`, the log lines |
| finds a player? | **yes — the only key** | **no.** There is no lookup by number anywhere |

Before this step, the default name was `PLAYER 4F2A`: the first four characters of the **secret**
key, on screen. Now it is `GUEST` and the number.

## 2 · MIGRATION 006 — `services/platform/src/storage/migrations/006_player_numbers.sql`

```sql
ALTER TABLE players ADD COLUMN number bigint;
UPDATE players p SET number = o.n
  FROM (SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM players) o
 WHERE p.id = o.id;
ALTER TABLE players ALTER COLUMN number SET NOT NULL;
ALTER TABLE players ALTER COLUMN number ADD GENERATED ALWAYS AS IDENTITY;
ALTER TABLE players ADD CONSTRAINT players_number_unique UNIQUE (number);
SELECT setval(pg_get_serial_sequence('players', 'number'), COALESCE((SELECT max(number) FROM players), 0) + 1, false);
```

- **Why not the one-liner `ADD COLUMN number bigint GENERATED ALWAYS AS IDENTITY`.** It numbers the
  rows in the order they sit on disk, not the order they were created. A renamed player's row moves
  to the end of the table. Measured in §4(b): the oldest player became number 9 of 9.
- **`GENERATED ALWAYS`:** an INSERT that names its own number is refused. Only the sequence picks.
- **Never reused, not gapless.** A sequence only moves forward. A deleted player's number is never
  handed out again, and neither is one taken by a create that rolled back.
- **Additive.** The pre-46 code inserts `(id, created_at)` and never reads `number`, so while it is
  still serving it keeps working and its new players get numbers too (measured in §4(c)).
- **No database check for "guest"** (see §3).
- It prints how many players it numbered and **how many chosen names already start with "guest"**.

## 3 · THE NAME GUARD — `checkPlayerName` in `@rfs/contracts`

A new refusal, `reserved`, checked after `empty` and before `length`:

```ts
if (name.slice(0, 5).toUpperCase() === 'GUEST') → { ok: false, reason: 'reserved', … }
```

- Runs on the **trimmed** name, so `" GUEST7"` is refused. Any capitals.
- The platform enforces it (`400`, *"Nothing was stored."*). The client predicts it, so the panel
  says **`NOT SAVED · A NAME CANNOT START WITH GUEST`** before anything is sent.
- **The default name `GUEST1024` now fails `checkPlayerName` on purpose.** Nobody can choose a name
  that looks like another player's default.
- **The database does NOT check it, unlike step 31's other rules.** A CHECK constraint is
  re-checked on **every** update of a row, including `settle`'s level-and-XP update. A player who
  chose "Guest" before this step would then have every spin refused by the database. Measured
  (§4(f)). Existing names are left as they are, as the owner ruled, and those players still spin
  (§4(h)).
- Not covered: look-alike letters from other scripts (Cyrillic `е`, full-width `ＧＵＥＳＴ`).

## 4 · THE PROOFS — raw output

`h.mjs` and `spin.mjs` are scratch harnesses (not committed) calling `POST /session/open`,
`POST /player/name` and `POST /slot/synth-run/spin` over HTTP.

### (a) 50 at once, empty database (Postgres, :4653)

```
migration 006 · players   0 existing players — the first new player is 1
opened 50 at once · statuses 200 · distinct numbers 50 · min 1 max 50
numbers in arrival order: 1 7 8 3 6 4 9 10 50 49 2 5 11 12 13 …
psql: count 50 | distinct 50 | min 1 | max 50
```

**Shown able to fail:** the obvious alternative, `INSERT … SELECT max(number) + 1`, fifty at once:

```
max+1, 50 at once: 15 created, 35 refused — duplicate key value violates unique constraint
max+1 with no UNIQUE, 50 at once: 8 distinct numbers among 50
```

### (b) Existing players, in creation order (a database filled by the pre-46 code)

The pre-46 platform (built from `HEAD`) created nine players and stored the names "Guest", "guestly"
and "Tiger". The oldest player was then renamed "Early", which moved its row to the end of the table
(`ctid (0,13)`). **The one-line identity column, inside a transaction that was rolled back:**

```
    id    |  created_at   |  name   | naive
 fdc9a36e | 1796146768884 | Early   |     9      ← the OLDEST player
 515212ba | 1796146769115 |         |     1
```

**This step's 006**, on the same database:

```
migration 006 · players   9 existing player(s) numbered 1 to 9 in creation order — the next new player is 10
migration 006 · names     2 chosen name(s) already start with "guest" (any capitals) — LEFT AS THEY ARE; …
 number |    id    |  created_at   |  name
      1 | fdc9a36e | 1796146768884 | Early
      2 | 515212ba | 1796146769115 |
      …
      7 | 2cf32dce | 1796146770232 | Guest
      8 | 4c847e56 | 1796146770518 | guestly
      9 | 06165947 | 1796146770804 | Tiger
```

### (c) Old code still serving after 006 (the switch-over)

```
pre-46 :4651, still running, creates a player → 200 {"name":"PLAYER 630A", …}   (got number 10)
this step :4652                                → 200 {"playerNumber":11,"name":"GUEST11", …}
returning players through :4652                → {"playerNumber":1,"name":"Early"} · {"playerNumber":2,"name":"GUEST2"}
```

### (d) The counter never goes back

```
highest before 15 · delete player 15 (its sessions, wallet, row) · highest after 14 · max+1 would hand out 15
next create → {"playerNumber":16,"name":"GUEST16"}
a create that ROLLS BACK took 17 → next create → {"playerNumber":18}
INSERT … number = 7 → ERROR: cannot insert a non-DEFAULT value into column "number" … GENERATED ALWAYS
platform restarted (Postgres, 50 players) → next create {"playerNumber":51}
```

### (e) A guessed number gets nothing

```
open(7)        → 200 {"playerNumber":13,"name":"GUEST13", …}   a NEW player, not player 7
open("7")      → 200 {"playerNumber":14, …}
open("GUEST7") → 200 {"playerNumber":15, …}
x-session-id "7"      name "Hacked" → 401 unknown session '7'
x-session-id "GUEST7" name "Hacked" → 401 unknown session 'GUEST7'
player 7 afterwards: name Guest · balance 50000000 (untouched)
```

**Shown able to fail:** the in-memory `find` changed in `dist/` to fall back on the number
(`?? [...players].find((p) => String(p.number) === id)`), platform restarted:

```
open("7") → 200 {"playerNumber":7,"name":"GUEST7","balance":50000000,"playerId":"40ce3f7c"}
```

Player 7's wallet, and their secret key in the answer, given to anyone who typed "7". The file
was restored from a copy.

### (f) Why the database cannot check "guest"

```
BEGIN; ALTER TABLE players ADD CONSTRAINT would_be CHECK (lower(name) NOT LIKE 'guest%') NOT VALID;
UPDATE players SET level = level, xp = xp WHERE number = 7;      -- what settle does
ERROR:  new row for relation "players" violates check constraint "would_be"
ROLLBACK
```

### (g) The guard through the platform (Postgres; identical in memory)

```
player 12 name "Guest"   → 400 {"error":"the name starts with \"GUEST\" (in any capitals), which only the names the platform gives are allowed to","hint":"… Step 46: it may not start with \"GUEST\" in any capitals. Nothing was stored."}
player 12 name " GUEST7" → 400 (the same)
player 12 name "guestly" → 400 (the same)
player 12 name "GUEST11" → 400 (the same)
player 12 name "Tiger"   → 200 {"schemaVersion":1,"name":"Tiger","playerNumber":12}
log: [platform] wallet player 51 · name REFUSED · the name starts with "GUEST" …
log: [platform] wallet player 11 (d623f503) · NEW (the browser sent no player id) · balance 50,000,000 · level 1 · session bee9b97f over http
```

The unit test, `packages/contracts/test/playerName.test.ts`: 7/7. **Shown able to fail:** with the
rule's comparison changed to a word nothing matches, 4 of 7 fail (the three names, any capitals, the
default name, the long `guest…` name). The file was restored from a copy.

### (h) Compose from a fresh clone, project `rfs46`

`git clone` of this repository at `addaa05` (the pre-46 code), `docker compose -p rfs46 -f
compose.yaml -f <override publishing :4646> up --build -d`:

```
migrations 001, 002, 003, 004, 005 · found 0 player(s)
5 players created; names stored by the pre-46 code: "GUEST" then "Tiger" (one player), "Guesthouse"
two spins settled: "Guesthouse" 50,000,000 → 50,033,000 · "Tiger" 50,000,000 → 49,999,000
```

Then this step's diff applied to the clone, and `up --build -d` again **on the same volume**:

```
migration 006 · players   5 existing player(s) numbered 1 to 5 in creation order — the next new player is 6
migration 006 · names     1 chosen name(s) already start with "guest" (any capitals) — LEFT AS THEY ARE; …
migrations 001, 002, 003, 004, 005, 006 · found 5 player(s), 7 session(s) … 2 settled round(s)
numbers 1–5 in created_at order; player 5 "Guesthouse" spins → 200 · 50,033,000 → 50,032,000
opened 50 at once · distinct numbers 50 · min 6 max 55
"Guest" / " GUEST7" / "guestly" → 400 · "Tiger" → 200 playerNumber 56 · open("7") → a new player, 57
```

Then `down -v` and `up -d`: **an empty volume.**

```
migration 006 · players   0 existing players — the first new player is 1
opened 50 at once · distinct numbers 50 · min 1 max 50 · psql 50|50|1|50
```

Then `down -v --rmi local`: four containers, the volume, the network and three images removed.
The owner's own `royal-fortune-slots` project and its volume were never touched.

### (i) In memory (:4654, no `DATABASE_URL`)

```
storage: IN MEMORY (DATABASE_URL is not set)
opened 50 at once · statuses 200 · distinct numbers 50 · min 1 max 50 · names GUEST1 GUEST2 …
"Guest" / " GUEST7" / "guestly" → 400 · "Tiger" → 200 playerNumber 51
open(7) → a new player, 52 · open("7") → 53 · x-session-id "7" → 401
```

### (j) The gates

```
pnpm -r build EXIT=0 · lint EXIT=0
test EXIT=0 (contracts 7/7 — new, platform 8/8, math-engine 58/58, synth-run service 3/3)
math:validate EXIT=0 · chars EXIT=0 (240 tracked text files)
golden: spin 1f1cf5f8…b984 same · maths d15b7f71…476f same
git ls-files --eol: no w/mixed · no secret in the diff
```

## 5 · WHAT CHANGED

### New files

| file | what it is |
|---|---|
| `services/platform/src/storage/migrations/006_player_numbers.sql` | Migration 006: `players.number`. Existing players are numbered in creation order, then the column becomes an identity, and the counts are printed. Later it is history. A migration, not code, because the database is what makes the numbers unique under concurrency. |
| `packages/contracts/test/playerName.test.ts` | The name guard's test: the brief's three refusals and its acceptance, capitals, the default name, and step 31's order. It lives in contracts because the guard does, and needs no build. |
| `packages/contracts/tsconfig.test.json` | Typechecks that test without emitting it, the same arrangement as math-engine's. |
| `docs/steps/46-player-numbers.md` | This document. |

### Changed files

| file | what changed | why — and what would break otherwise |
|---|---|---|
| `packages/contracts/src/index.ts` | `SessionOpenResponse.playerNumber` and `PlayerNameResponse.playerNumber`; `GUEST_NAME_PREFIX`; `checkPlayerName` gains `reserved`; the name docs say the default no longer passes | the client could not be sent the number, and without the guard anyone could name themselves `GUEST7` |
| `packages/contracts/package.json` | a `typecheck` and `test` script; `@types/node` (dev, types only) | `pnpm -r test` would not run the new test |
| `pnpm-lock.yaml` | that dev dependency | `pnpm install --frozen-lockfile` (the Dockerfile) would refuse |
| `services/platform/src/storage/Repository.ts` | `Player.number`; `find` is documented as by the secret key only | the number had no place in the type |
| `services/platform/src/storage/PostgresRepository.ts` | `create` reads the number back (`RETURNING number`); `find` selects it | the platform would not know the number the database gave |
| `services/platform/src/storage/InMemoryRepository.ts` | a counter, incremented as each player is made | the in-memory path would have no numbers |
| `services/platform/src/player/name.ts` | `defaultPlayerName(number)` → `GUEST1024`; `updateName` reads the player first, logs `player 1024`, answers with `playerNumber`; the hint names the new rule | the default name showed part of the secret key |
| `services/platform/src/answers.ts` | `session.open` answers with `playerNumber` and the new default; its log line reads `player 1024 (4f1c8f0e)` | the client and the log would not have the number |
| `client/src/ui/ProfilePanel.ts` | `NOT SAVED · A NAME CANNOT START WITH GUEST` for `reserved` | a refused guest name would show "A NAME MUST BE TEXT" (the fallback) |
| `client/src/core/session.ts` | the dev log names the player by number, not by 8 characters of the id | the console printed part of the secret key |
| `ARCHITECTURE.md` | §9.5's one exception (`GUEST1024`); `SessionOpenResponse` with `playerNumber` (and `name`, `progress`, which were missing) and the two-identifier note; §14 row 46 | rule |
| `docs/decisions.md` | step 46's lines | rule 4 |

## 6 · THE DEBT LIST

**Added:**

| # | item | who owns it |
|---|---|---|
| **129** | **Five invariant-error lines print the WHOLE player id** (`answers.ts` ×2, `configProxy.ts`, `roundQuery.ts`, `balanceQuery.ts`, "has no wallet / no standing"), against "never logged whole". They only fire when storage's invariant has already broken. `roundQuery.ts`'s two ordinary lines still name a player by 8 characters of the id, not the number (no extra read was added to recovery). | a later step |
| **130** | **Once a player chooses a name, nothing on screen shows their number.** The client receives `playerNumber` but draws only the name. Showing it means a new box in `core/layout.ts` and the art brief. | the owner |

## WHAT WAS PROVED

- 50 players at once get 50 different numbers, in Postgres and in memory; "max + 1" fails the
  same test.
- Existing players are numbered by creation order (the one-line migration fails that test).
  Pre-46 code keeps creating players beside 006.
- A deleted or rolled-back number is never handed out again, and the counter survives a restart.
- A guessed number gets a new player or a 401. A `find` that falls back on the number would
  give out player 7's wallet.
- "Guest", " GUEST7" and "guestly" are refused and "Tiger" is accepted, through the platform and
  in the unit test. Existing "guest…" names stay and still spin.
- 006 ran in Compose from a fresh clone, on a volume pre-46 code filled and on an empty one.

## WHAT WAS NOT

- **The live database.** Nothing went to `main`, so 006 has not run on Railway, and **the live count
  of chosen names starting with "guest" is not known yet**. 006 prints it the first time it runs
  there.
- **The profile panel in a browser.** The `NOT SAVED` copy was not seen on screen. The step ran
  over HTTP, and a browser check is the first row of the table below.
- **The socket.** `session.open` and `player.name` over the socket call the same `answers.ts`
  functions the HTTP routes do (step 25's design), but only HTTP was exercised.

## WHAT TO RUN, AND WHAT TO TRY BREAKING

Three terminals (PowerShell), from the repository root. `pnpm -r build` first. Nothing else may be on
:4000, :4100 or :5173. This runs **in memory**. The Compose rows at the bottom use the database. `LOG` turns on the
`wallet` channel, where the player lines are (it is off by default).

```powershell
pnpm slot
```
```powershell
$env:LOG='boot,round,wallet'; pnpm platform
```
```powershell
pnpm dev
```

| try this | what should happen |
|---|---|
| open `http://localhost:5173` in a **private window**, open the profile | the name is `GUEST1` (or the next number); the platform terminal prints `player 1 (xxxxxxxx) · NEW …` |
| type `Guest` and press Enter; then ` GUEST7`; then `guestly` | each time: `NOT SAVED · A NAME CANNOT START WITH GUEST`, and the field goes back to your name. Nothing reaches the platform (the client refused first) |
| type `Tiger` and press Enter | `NAME SAVED`; the platform prints `player 1 · name → "Tiger"` |
| a second private window | `GUEST2` |
| `curl.exe -s -X POST localhost:4000/session/open -H "content-type: application/json" -d '{\"playerId\":\"1\"}'` | a NEW player (`playerNumber` 3), not player 1: a number is not a key |
| **break it:** in `services/platform/src/storage/InMemoryRepository.ts`, change `find` to `return Promise.resolve(this.#players.get(id) ?? [...this.#players.values()].find((p) => String(p.number) === id));`, then `pnpm -r build` and restart `pnpm platform`; open a window, then run the `curl` above with `\"1\"` | you get player 1's balance AND their secret `playerId` back. That is what "a number is never a key" prevents. `git checkout -- services/platform/src/storage/InMemoryRepository.ts`, build, restart |
| **break it:** in `packages/contracts/src/index.ts`, change `=== GUEST_NAME_PREFIX) {` to `=== 'NEVER') {`, then `pnpm --filter @rfs/contracts test` | 4 of 7 tests fail; `git checkout -- packages/contracts/src/index.ts` |
| **the database:** `docker compose -p rfs46try up --build -d` (stop `pnpm platform` first: Compose publishes :4000), then run the `curl` with `'{\"playerId\":null}'` a few times | numbers 1, 2, 3 …; `docker compose -p rfs46try logs platform` shows `migration 006 · players 0 existing players — the first new player is 1` |
| `docker compose -p rfs46try exec db psql -U rfs -d rfs -c "INSERT INTO players (id, created_at, number) VALUES (gen_random_uuid(), 0, 7)"` | refused: `cannot insert a non-DEFAULT value into column "number"` |
| delete your highest player in psql (`DELETE FROM sessions WHERE player_id = '<id>'; DELETE FROM wallets WHERE id = '<id>'; DELETE FROM players WHERE id = '<id>';`), then open another | the new player gets the NEXT number, not the deleted one |
| `docker compose -p rfs46try down -v --rmi local` | your try-out project, its volume and images are gone; your own `royal-fortune-slots` project is untouched |
