-- services/platform/src/storage/migrations/009_game_state.sql — MIGRATION 009:
-- a player's state IN A GAME. Step 89 (ARCHITECTURE §19.1, as revised in step
-- 78; board ticket PL-1).
--
-- Today: one row per (player, game) that has ever had a state or a free next
-- round. It holds the game's OPAQUE state (JSON that only that game's slot
-- service writes and reads) and the NEXT round's two money facts: paid or free
-- and, when free, the LOCKED bet. Written only inside a spin's settlement, in the
-- same transaction as the wallet and the round (§19.3 step 5); read by
-- `slot.state` (§19.2) and by the spin's decision. Synth Run never returns a
-- state or declares a free round, so it never has a row (the owner's A77-8).
-- Later: Viking Raid's free games are its first user (VR-3 and its service);
-- any future game's own state lives here too, with no change to this table.
--
-- WHY THE PLATFORM NAMES NO FEATURE HERE: the owner's A77-1, "FREE GAMES ARE A
-- SLOT-SPECIFIC FEATURE OF VIKING RAID, NOT a platform capability". So there is
-- no "games left" column, no total, no award: those live inside `state`, which
-- the platform never reads. What the platform can CHECK it enforces: a free next
-- round names a bet level (an index, ≥ 0) and a bet in whole coins (> 0), and a
-- paid one names neither (`game_state_lock`).
--
-- `json`, NOT `jsonb`, as for `rounds.result`: `json` keeps the exact text, so
-- the service gets back byte for byte what it wrote.
--
-- `last_round_id` IS THE ROW's VERSION (§19.1): the round that last wrote it.
-- A spin reads it before calling the slot service and the settlement re-checks
-- it under the row lock; if another round settled in between, the spin is
-- released with 409 and nothing is written (§19.3 step 5.2, the owner's Q10).
--
-- NO CEILING COLUMN AND NO EXPIRY (the owner's A77-5 and S1): nothing here caps
-- free games, and no time is ever acted on.
--
-- `rounds.free` (step 77's C77-5, kept by §19.1): a FREE round records its
-- locked bet as `total_bet` and has NO debit entry in `wallet_entries`. The
-- default is false, so every existing round, and every round old code inserts
-- during a switch-over (it names its columns), is a paid one — which is what
-- they all were.
--
-- ADDITIVE ONLY, like 005–008: a new table and a column with a default. Old code
-- never reads either. (Old code RESTARTED against this database refuses to run,
-- by design: `migrate.ts` refuses a database that records a migration the
-- checkout has no file for. That is the release note's concern, not this file's.)

CREATE TABLE game_state (
  player_id         uuid     NOT NULL REFERENCES players (id),
  game_id           text     NOT NULL CHECK (game_id <> ''),
  state             json,
  next_round        text     NOT NULL CHECK (next_round IN ('paid', 'free')),
  locked_bet_level  integer  CHECK (locked_bet_level >= 0),
  locked_total_bet  bigint   CHECK (locked_total_bet > 0),
  last_round_id     text     NOT NULL REFERENCES rounds (round_id),
  created_at        bigint   NOT NULL,
  updated_at        bigint   NOT NULL,
  CONSTRAINT game_state_key   PRIMARY KEY (player_id, game_id),
  CONSTRAINT game_state_lock  CHECK (
       (next_round = 'paid' AND locked_bet_level IS NULL     AND locked_total_bet IS NULL)
    OR (next_round = 'free' AND locked_bet_level IS NOT NULL AND locked_total_bet IS NOT NULL)),
  CONSTRAINT game_state_times CHECK (created_at <= updated_at)
);

ALTER TABLE rounds ADD COLUMN free boolean NOT NULL DEFAULT false;

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM rounds;
  RAISE NOTICE 'game_state   a new, empty table: no player has a state in any game yet; % existing round(s) recorded as paid (free = false), which they all were', n;
END $$;
