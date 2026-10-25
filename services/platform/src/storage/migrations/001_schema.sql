-- services/platform/src/storage/migrations/001_schema.sql — MIGRATION 001: the
-- platform's first schema. Step 28 (as `src/storage/schema.sql`).
--
-- Today: the five tables step 28 built, unchanged except for this header and
-- its path. Since step 29 it is the FIRST of the numbered migrations that
-- `migrate.ts` applies once each, in order, and records in `schema_migrations`.
-- Every statement is idempotent (IF NOT EXISTS, OR REPLACE, DROP … IF EXISTS
-- before a constraint trigger) — that was step 28's whole mechanism — so a
-- database step 28 already built runs it as a no-op and records it. Later: never
-- edited again. A change to the schema is a new numbered file; 002 is step 29's.
--
-- READ IT AS HISTORY. Migration 002 renamed `wallets.session_id` to `id`,
-- `wallet_entries.session_id` to `wallet_id`, re-keyed `rounds_once` and the
-- fences on the player, and rewrote the three trigger functions. This file says
-- what step 28 built; 002 says what changed and why.
--
-- THE POINT OF THE FILE: "exactly once" stops being a promise the code makes and
-- becomes something the database refuses to violate (owner's ruling 2). Each
-- constraint below carries one guarantee, and is named after it:
--
--   rounds_once                  a round is settled at most once per (session, id)
--   wallet_entries_once          a round debits at most once and credits at most once
--   wallet_entries_round         no money moves without a settled round in the SAME transaction
--   wallet_matches_ledger        a wallet's balance is its opening plus its ledger, at COMMIT
--   wallets_no_overdraft         no balance below zero
--   ledger_is_append_only        a settled round and its entries are never edited or deleted
--   fenced_xor_settled           an id answered UNKNOWN is never settled, and vice versa
--
-- Money is BIGINT whole coins (§9.1); `PostgresRepository.ts` refuses any value
-- past Number.MAX_SAFE_INTEGER on the way out. Times are BIGINT epoch
-- milliseconds, the unit `RoundRecord` and `Session` already use.

-- ── sessions ───────────────────────────────────────────────────────────────
-- A released session is MARKED, never deleted (report (c)). Step 27's
-- cross-session read finds a round by its clientRoundId under a session the
-- drop released; a deleted session row would take the round's anchor with it.
CREATE TABLE IF NOT EXISTS sessions (
  id           uuid    PRIMARY KEY,
  opened_at    bigint  NOT NULL,
  released_at  bigint
);

-- ── wallets ────────────────────────────────────────────────────────────────
-- One per session (§9.4: the session owns the balance until step 29). `opening`
-- is kept so the ledger check below has something to add to. A closed wallet
-- keeps its last balance: the 940,000 debt 71 loses is now on a row.
CREATE TABLE IF NOT EXISTS wallets (
  session_id  uuid    PRIMARY KEY REFERENCES sessions (id),
  opening     bigint  NOT NULL CHECK (opening >= 0),
  balance     bigint  NOT NULL CONSTRAINT wallets_no_overdraft CHECK (balance >= 0),
  closed_at   bigint
);

-- ── rounds ─────────────────────────────────────────────────────────────────
-- SETTLED rounds only. An OPEN round lives in the process that is working on it
-- (owner's ruling, step 28): it means "a live process is settling this", which
-- no row can mean after that process is dead. `result` is JSON, NOT JSONB:
-- JSONB reorders keys, and the replay must be the bytes that were sent.
CREATE TABLE IF NOT EXISTS rounds (
  round_id         text     PRIMARY KEY,
  session_id       uuid     NOT NULL REFERENCES sessions (id),
  client_round_id  text     NOT NULL,
  game_id          text     NOT NULL,
  bet_level        integer  NOT NULL CHECK (bet_level >= 0),
  opened_at        bigint   NOT NULL,
  settled_at       bigint   NOT NULL,
  total_bet        bigint   NOT NULL CHECK (total_bet > 0),
  seed             text,
  forced_offsets   json,
  result           json     NOT NULL,
  -- THE IDEMPOTENCY KEY, AS A CONSTRAINT. A second settle of the same
  -- (session, clientRoundId) is refused however the code is called.
  CONSTRAINT rounds_once UNIQUE (session_id, client_round_id),
  -- Lets an entry name its round AND its session in one foreign key, below.
  CONSTRAINT rounds_round_session UNIQUE (round_id, session_id)
);
CREATE INDEX IF NOT EXISTS rounds_by_client_round_id ON rounds (client_round_id);

-- ── wallet_entries — the ledger ────────────────────────────────────────────
-- Every coin that moves is a row here, and every row names the round that moved
-- it. A debit with no round cannot be written: the foreign key is NOT NULL and
-- is checked at COMMIT, so the round must exist by the end of the same
-- transaction. The primary key makes "debited exactly once" structural.
CREATE TABLE IF NOT EXISTS wallet_entries (
  round_id    text    NOT NULL,
  session_id  uuid    NOT NULL REFERENCES wallets (session_id),
  kind        text    NOT NULL CHECK (kind IN ('debit', 'credit')),
  amount      bigint  NOT NULL CHECK (amount > 0),
  CONSTRAINT wallet_entries_once PRIMARY KEY (round_id, kind),
  CONSTRAINT wallet_entries_round FOREIGN KEY (round_id, session_id)
    REFERENCES rounds (round_id, session_id) DEFERRABLE INITIALLY DEFERRED
);

-- ── fences ─────────────────────────────────────────────────────────────────
-- Step 23's fence, keyed by the id alone since step 27. `asking_session_id` is
-- the session whose recovery query wrote it, and its LIFETIME (debt 55, the
-- owner's ruling at step 28): a fence lives while that session does, and is
-- deleted in the same transaction that releases it.
CREATE TABLE IF NOT EXISTS fences (
  client_round_id    text    PRIMARY KEY,
  asking_session_id  uuid    NOT NULL REFERENCES sessions (id),
  fenced_at          bigint  NOT NULL
);
CREATE INDEX IF NOT EXISTS fences_by_asking_session ON fences (asking_session_id);

-- ── wallet_matches_ledger ──────────────────────────────────────────────────
-- Checked at COMMIT, after every statement of the transaction has run, so a
-- settlement may write its entries and its new balance in either order. A raw
-- `UPDATE wallets SET balance = …` with no entries behind it is refused here.
CREATE OR REPLACE FUNCTION rfs_wallet_matches_ledger() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  w        wallets%ROWTYPE;
  ledger   bigint;
BEGIN
  SELECT * INTO w FROM wallets WHERE session_id = NEW.session_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT COALESCE(SUM(CASE kind WHEN 'credit' THEN amount ELSE -amount END), 0)
    INTO ledger FROM wallet_entries WHERE session_id = NEW.session_id;
  IF w.balance <> w.opening + ledger THEN
    RAISE EXCEPTION 'wallet_matches_ledger: wallet % holds % but its opening % plus its ledger % is %',
      NEW.session_id, w.balance, w.opening, ledger, w.opening + ledger
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS wallet_matches_ledger ON wallets;
CREATE CONSTRAINT TRIGGER wallet_matches_ledger
  AFTER INSERT OR UPDATE ON wallets
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION rfs_wallet_matches_ledger();
DROP TRIGGER IF EXISTS wallet_entries_match_ledger ON wallet_entries;
CREATE CONSTRAINT TRIGGER wallet_entries_match_ledger
  AFTER INSERT ON wallet_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION rfs_wallet_matches_ledger();

-- ── ledger_is_append_only ──────────────────────────────────────────────────
-- In-memory `release` throws on a settled round ("a settled round is a fact");
-- this is the same rule where it cannot be bypassed.
CREATE OR REPLACE FUNCTION rfs_ledger_is_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'ledger_is_append_only: % on % refused — a settled round and its money are facts',
    TG_OP, TG_TABLE_NAME USING ERRCODE = 'restrict_violation';
END $$;

DROP TRIGGER IF EXISTS rounds_append_only ON rounds;
CREATE TRIGGER rounds_append_only
  BEFORE UPDATE OR DELETE ON rounds FOR EACH ROW EXECUTE FUNCTION rfs_ledger_is_append_only();
DROP TRIGGER IF EXISTS wallet_entries_append_only ON wallet_entries;
CREATE TRIGGER wallet_entries_append_only
  BEFORE UPDATE OR DELETE ON wallet_entries FOR EACH ROW EXECUTE FUNCTION rfs_ledger_is_append_only();

-- ── fenced_xor_settled ─────────────────────────────────────────────────────
-- Step 23's promise: an id answered UNKNOWN can never be charged. The process
-- already serialises fence and reserve per id; this is the database refusing
-- the same thing. The advisory lock makes the check-then-write race-free between
-- two transactions on the same id.
CREATE OR REPLACE FUNCTION rfs_fenced_xor_settled() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('rfs:round:' || NEW.client_round_id));
  IF TG_TABLE_NAME = 'rounds' AND EXISTS (SELECT 1 FROM fences WHERE client_round_id = NEW.client_round_id) THEN
    RAISE EXCEPTION 'fenced_xor_settled: round % was answered UNKNOWN and is fenced; it cannot be settled',
      NEW.client_round_id USING ERRCODE = 'unique_violation';
  END IF;
  IF TG_TABLE_NAME = 'fences' AND EXISTS (SELECT 1 FROM rounds WHERE client_round_id = NEW.client_round_id) THEN
    RAISE EXCEPTION 'fenced_xor_settled: round % is settled; it cannot be fenced',
      NEW.client_round_id USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS rounds_fenced_xor_settled ON rounds;
CREATE TRIGGER rounds_fenced_xor_settled
  BEFORE INSERT ON rounds FOR EACH ROW EXECUTE FUNCTION rfs_fenced_xor_settled();
DROP TRIGGER IF EXISTS fences_fenced_xor_settled ON fences;
CREATE TRIGGER fences_fenced_xor_settled
  BEFORE INSERT ON fences FOR EACH ROW EXECUTE FUNCTION rfs_fenced_xor_settled();
