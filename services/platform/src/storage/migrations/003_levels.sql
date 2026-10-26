-- services/platform/src/storage/migrations/003_levels.sql — MIGRATION 003: a
-- player's level and XP. Step 30.
--
-- Today: two columns on `players` — `level` and `xp`, §9.7's model minus the
-- table's number (`xpToNext` comes from `config/levels.json`, which a database
-- cannot hold an opinion about). Applied once by `migrate.ts`, recorded in
-- `schema_migrations`. Later: history.
--
-- WHY ON `players` AND NOT A TABLE OF ITS OWN: a player has exactly one level
-- (§9.7, "one level across every slot"), and it moves only inside a round's
-- settlement, which already locks this row's wallet. One row per player, one
-- lock, one transaction — ruling 2's "a crash between paying a round and
-- awarding its XP must be impossible" is then a property of the transaction,
-- not of an ordering.
--
-- WHY NO XP LEDGER beside `wallet_entries`: every settled round already stores
-- the exact payload it sent, which carries `xpGained` and `progress`. A second
-- record of the same fact would be a second place for it to disagree.
--
-- EVERY EXISTING PLAYER STARTS AT LEVEL 1 WITH 0 XP (decided without the owner,
-- step 30). Rounds settled before this step reported no `xpGained` — their
-- stored payloads carry none — so a backfill from the ledger would be the
-- platform inventing a fact for rounds that never stated one. Reversible with one
-- UPDATE if the owner wants their history counted.
--
-- THE CHECKS ARE THE DATABASE's HALF OF §9.7's CEILING: a level is at least 1
-- and XP is never negative. "XP below this level's cost" cannot be a CHECK —
-- the cost is in a file — so `levels.ts` holds that half, and `award` heals a
-- row the table has since been lowered under.

ALTER TABLE players
  ADD COLUMN level integer NOT NULL DEFAULT 1,
  ADD COLUMN xp    bigint  NOT NULL DEFAULT 0;

ALTER TABLE players
  ADD CONSTRAINT players_level_from_one  CHECK (level >= 1),
  ADD CONSTRAINT players_xp_not_negative CHECK (xp >= 0);

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM players;
  RAISE NOTICE 'players   % existing player(s) now at level 1 with 0 XP — rounds before step 30 reported no xpGained, so none is invented for them', n;
END $$;
