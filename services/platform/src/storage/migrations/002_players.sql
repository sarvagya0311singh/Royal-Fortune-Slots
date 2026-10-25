-- services/platform/src/storage/migrations/002_players.sql — MIGRATION 002: the
-- wallet belongs to the PLAYER. Step 29.
--
-- Today: adds `players`; points every session at one; re-keys the wallet, the
-- round's idempotency key, the ledger and the fences from the SESSION to the
-- PLAYER; closes the pre-29 wallets nobody can own, and says so with the numbers.
-- Applied once by `migrate.ts`, inside the same transaction as every other
-- pending migration, and recorded in `schema_migrations`. Later: history — the
-- next change is 003.
--
-- WHY THIS IS A MIGRATION AND NOT MORE OF 001's IDEMPOTENT FILE (report (e)):
-- it RENAMES columns, drops and replaces constraints, adds a generated column,
-- and moves money's bookkeeping once. None of that is "IF NOT EXISTS"-shaped:
-- `RENAME COLUMN` fails the second time, and the found / moved / dropped report
-- must print once, not on every boot. Running it exactly once is the only
-- honest way to write it.
--
-- THE ORDER BELOW IS FORCED BY POSTGRES, NOT CHOSEN:
--   1. snapshot what was found (before anything moves);
--   2. release the pre-29 sessions and their fences (no triggers involved);
--   3. close the pre-29 wallets with the ledger check IMMEDIATE, under the OLD
--      column names — a deferred check would leave "pending trigger events" on
--      `wallets`, and Postgres refuses to ALTER a table that has them;
--   4. the DDL;
--   5. print the report and the after-state, from the database itself.

-- ── 1 · what was found ─────────────────────────────────────────────────────
CREATE TEMP TABLE m002_found ON COMMIT DROP AS
SELECT
  (SELECT count(*)                         FROM wallets)                                         AS wallets,
  (SELECT coalesce(sum(balance), 0)        FROM wallets)                                         AS held,
  (SELECT count(*)                         FROM wallets WHERE closed_at IS NULL)                 AS open_wallets,
  (SELECT coalesce(sum(balance), 0)        FROM wallets WHERE closed_at IS NULL)                 AS open_held,
  (SELECT count(*)                         FROM wallets WHERE closed_at IS NOT NULL)             AS closed_wallets,
  (SELECT coalesce(sum(balance), 0)        FROM wallets WHERE closed_at IS NOT NULL)             AS closed_held,
  (SELECT count(*)                         FROM wallets WHERE balance <> opening)                AS moved_wallets,
  (SELECT coalesce(sum(balance - opening), 0) FROM wallets)                                      AS moved_net,
  (SELECT count(*)                         FROM wallets WHERE closed_at IS NULL AND balance <> opening) AS open_moved,
  (SELECT coalesce(sum(balance - opening), 0) FROM wallets WHERE closed_at IS NULL)              AS open_moved_net,
  (SELECT count(*)                         FROM sessions WHERE released_at IS NULL)              AS unreleased,
  (SELECT count(*)                         FROM fences)                                          AS fences,
  (SELECT count(*)                         FROM rounds)                                          AS rounds,
  (SELECT count(*)                         FROM wallet_entries)                                  AS entries,
  (extract(epoch FROM clock_timestamp()) * 1000)::bigint                                         AS at;

-- ── 2 · the pre-29 sessions end ────────────────────────────────────────────
-- Every session in the database is pre-29 at this point, and none has a
-- player. Those never released were left by a `kill -9` (their close handler
-- never ran) or are HTTP sessions (nothing releases one). After this migration
-- a session must name a player, so none of these can be used again; they are
-- ENDED, as `sessions.release` ends one — the row kept, `released_at` set, and
-- the fences they wrote deleted with them (step 28's rule for debt 55).
DELETE FROM fences
 WHERE asking_session_id IN (SELECT id FROM sessions WHERE released_at IS NULL);
UPDATE sessions SET released_at = (SELECT at FROM m002_found) WHERE released_at IS NULL;

-- ── 3 · the pre-29 wallets close — and nothing is deleted ──────────────────
-- Owner's ruling Q1: "close & keep". No row links a pre-29 session to a
-- browser (report (a)), so there is no player to move this money to. Each open
-- wallet is closed exactly as `wallets.close` closed one at step 28: the
-- balance stays on the row, the ledger behind it stays, and `psql` can read
-- both. The ledger check runs NOW, under the old column names, so the close is
-- proven consistent before the columns are renamed under it.
SET CONSTRAINTS ALL IMMEDIATE;
UPDATE wallets SET closed_at = (SELECT at FROM m002_found) WHERE closed_at IS NULL;
SET CONSTRAINTS ALL DEFERRED;

-- ── 4a · players ───────────────────────────────────────────────────────────
-- Anonymous (ruling 1): an id the server mints and the browser keeps, and when.
CREATE TABLE players (
  id          uuid    PRIMARY KEY,
  created_at  bigint  NOT NULL
);

-- ── 4b · sessions point at a player ────────────────────────────────────────
-- NOT VALID: the constraint is enforced for every row written from now on and
-- NOT checked against the 105 pre-29 rows, which have no player to name. That
-- is exactly "every NEW session has a player", in one Postgres keyword.
-- `transport` is for debt 78's boot sweep: a socket session cannot outlive the
-- process that held its socket; an HTTP session has nothing to die with.
ALTER TABLE sessions ADD COLUMN player_id uuid REFERENCES players (id);
ALTER TABLE sessions ADD COLUMN transport text CHECK (transport IN ('http', 'socket'));
ALTER TABLE sessions ADD CONSTRAINT sessions_name_a_player
  CHECK (player_id IS NOT NULL AND transport IS NOT NULL) NOT VALID;
CREATE INDEX sessions_open_sockets ON sessions (transport) WHERE released_at IS NULL;

-- ── 4c · the wallet belongs to its owner ───────────────────────────────────
-- `session_id` becomes `id`: a wallet's own key. A pre-29 wallet keeps its
-- session's id as its id and has no player; a player's wallet has the PLAYER's
-- id as its id (`wallets_player_is_id`), so "the player's wallet" is one
-- primary-key lookup. The FK to sessions goes: a wallet is no longer a
-- session's. A player's wallet never closes (`wallets_players_never_close`) —
-- the bug ruling 2 removes, made unwritable.
ALTER TABLE wallets RENAME COLUMN session_id TO id;
ALTER TABLE wallets DROP CONSTRAINT wallets_session_id_fkey;
ALTER TABLE wallets ADD COLUMN player_id uuid UNIQUE REFERENCES players (id);
ALTER TABLE wallets ADD CONSTRAINT wallets_player_is_id CHECK (player_id IS NULL OR player_id = id);
ALTER TABLE wallets ADD CONSTRAINT wallets_players_never_close CHECK (player_id IS NULL OR closed_at IS NULL);
ALTER TABLE wallets ADD CONSTRAINT wallets_name_a_player CHECK (player_id IS NOT NULL) NOT VALID;

-- ── 4d · rounds name their player — WITHOUT EDITING A SETTLED ROUND ────────
-- `ledger_is_append_only` refuses every UPDATE of `rounds`, which is the point
-- of it, so the 128 settled rows cannot be re-pointed by writing to them. A
-- STORED GENERATED column is computed when it is added, by a table rewrite
-- that fires no row trigger: every pre-29 round gets `wallet_id = session_id`
-- (its old key, byte for byte), and every round after it `wallet_id = player_id`.
-- The idempotency key becomes (wallet, id): for a pre-29 round exactly the old
-- (session, id); for every new one (player, id) — owner's step-29 report (b) #4.
ALTER TABLE rounds ADD COLUMN player_id uuid REFERENCES players (id);
ALTER TABLE rounds ADD CONSTRAINT rounds_name_a_player CHECK (player_id IS NOT NULL) NOT VALID;
ALTER TABLE rounds ADD COLUMN wallet_id uuid GENERATED ALWAYS AS (COALESCE(player_id, session_id)) STORED;

-- The ledger's foreign key to the round is rebuilt on the wallet. It must go
-- first: it depends on `rounds_round_session`.
ALTER TABLE wallet_entries DROP CONSTRAINT wallet_entries_round;
ALTER TABLE rounds DROP CONSTRAINT rounds_once;
ALTER TABLE rounds ADD CONSTRAINT rounds_once UNIQUE (wallet_id, client_round_id);
ALTER TABLE rounds DROP CONSTRAINT rounds_round_session;
ALTER TABLE rounds ADD CONSTRAINT rounds_round_wallet UNIQUE (round_id, wallet_id);

-- ── 4e · the ledger names the wallet ───────────────────────────────────────
-- A rename, not an UPDATE: the append-only trigger is untouched and no entry
-- changes. The foreign keys follow the column (they reference it by position).
ALTER TABLE wallet_entries RENAME COLUMN session_id TO wallet_id;
ALTER TABLE wallet_entries RENAME CONSTRAINT wallet_entries_session_id_fkey TO wallet_entries_wallet;
ALTER TABLE wallet_entries ADD CONSTRAINT wallet_entries_round FOREIGN KEY (round_id, wallet_id)
  REFERENCES rounds (round_id, wallet_id) DEFERRABLE INITIALLY DEFERRED;

-- ── 4f · fences are the (player, id) pair's ────────────────────────────────
-- Step 2 deleted every fence (all were written by pre-29 sessions), so the key
-- can change on an empty table. `asking_session_id` stays: it is the fence's
-- LIFETIME (step 28's ruling), not its key.
ALTER TABLE fences DROP CONSTRAINT fences_pkey;
ALTER TABLE fences ADD COLUMN player_id uuid NOT NULL REFERENCES players (id);
ALTER TABLE fences ADD CONSTRAINT fences_pkey PRIMARY KEY (player_id, client_round_id);

-- ── 4g · the three guarantees, rewritten for the new names ─────────────────
-- wallet_matches_ledger: unchanged rule (balance = opening + ledger, at COMMIT),
-- one function for both tables, which now name the wallet differently.
CREATE OR REPLACE FUNCTION rfs_wallet_matches_ledger() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  wid     uuid;
  w       wallets%ROWTYPE;
  ledger  bigint;
BEGIN
  IF TG_TABLE_NAME = 'wallets' THEN wid := NEW.id; ELSE wid := NEW.wallet_id; END IF;
  SELECT * INTO w FROM wallets WHERE id = wid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT COALESCE(SUM(CASE kind WHEN 'credit' THEN amount ELSE -amount END), 0)
    INTO ledger FROM wallet_entries WHERE wallet_id = wid;
  IF w.balance <> w.opening + ledger THEN
    RAISE EXCEPTION 'wallet_matches_ledger: wallet % holds % but its opening % plus its ledger % is %',
      wid, w.balance, w.opening, ledger, w.opening + ledger
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;

-- fenced_xor_settled: the same promise (an id answered UNKNOWN is never
-- settled, and vice versa), now per PLAYER — a late copy of a spin can only be
-- that player's spend. `wallet_id = player_id` for every post-29 round.
CREATE OR REPLACE FUNCTION rfs_fenced_xor_settled() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('rfs:round:' || NEW.player_id || ':' || NEW.client_round_id));
  IF TG_TABLE_NAME = 'rounds' AND EXISTS (
       SELECT 1 FROM fences WHERE player_id = NEW.player_id AND client_round_id = NEW.client_round_id) THEN
    RAISE EXCEPTION 'fenced_xor_settled: round % was answered UNKNOWN and is fenced; it cannot be settled',
      NEW.client_round_id USING ERRCODE = 'unique_violation';
  END IF;
  IF TG_TABLE_NAME = 'fences' AND EXISTS (
       SELECT 1 FROM rounds WHERE wallet_id = NEW.player_id AND client_round_id = NEW.client_round_id) THEN
    RAISE EXCEPTION 'fenced_xor_settled: round % is settled; it cannot be fenced',
      NEW.client_round_id USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END $$;
-- (ledger_is_append_only names no column and is unchanged.)

-- ── 5 · what was found, moved, closed and dropped — said once ──────────────
-- Read from the database itself, before (step 1's snapshot) and after. Every
-- line is a NOTICE, which `migrate.ts` prints on the platform's boot channel.
DO $$
DECLARE
  f          m002_found%ROWTYPE;
  n          text := 'FM999,999,999,999,999,990';
  off        bigint;
  rows_now   bigint;
  entries_now bigint;
  closed_now bigint;
BEGIN
  SELECT * INTO f FROM m002_found;
  RAISE NOTICE 'found     % pre-29 wallet(s) holding % — % open (%), % closed (%)',
    f.wallets, to_char(f.held, n), f.open_wallets, to_char(f.open_held, n), f.closed_wallets, to_char(f.closed_held, n);
  RAISE NOTICE 'found     % of them had moved from their opening: net %  (of the open ones: %, net %)',
    f.moved_wallets, (CASE WHEN f.moved_net >= 0 THEN '+' ELSE '' END) || to_char(f.moved_net, n),
    f.open_moved, (CASE WHEN f.open_moved_net >= 0 THEN '+' ELSE '' END) || to_char(f.open_moved_net, n);
  RAISE NOTICE 'moved     0 coins to a player — no row links a pre-29 session to a browser, so no player can be shown to own any of it (owner''s Q1)';
  SELECT count(*) INTO closed_now FROM wallets WHERE closed_at = f.at;
  RAISE NOTICE 'closed    % wallet(s) holding % — closed_at set; every balance and ledger entry KEPT, readable with psql',
    closed_now, to_char(f.open_held, n);
  SELECT count(*) INTO rows_now FROM wallets;
  SELECT count(*) INTO entries_now FROM wallet_entries;
  RAISE NOTICE 'dropped   0 coins · wallets % → % · rounds % → % · ledger entries % → %  (nothing deleted)',
    f.wallets, rows_now, f.rounds, (SELECT count(*) FROM rounds), f.entries, entries_now;
  RAISE NOTICE 'released  % pre-29 session(s) the last process left open, and % fence(s) with them',
    f.unreleased, f.fences;
  SELECT count(*) INTO off FROM wallets w
   WHERE w.balance <> w.opening + COALESCE((SELECT SUM(CASE kind WHEN 'credit' THEN amount ELSE -amount END)
                                              FROM wallet_entries e WHERE e.wallet_id = w.id), 0);
  RAISE NOTICE 'after     every wallet is opening + ledger: % of % off · open wallets: % · players: %',
    off, rows_now, (SELECT count(*) FROM wallets WHERE closed_at IS NULL), (SELECT count(*) FROM players);
END $$;
