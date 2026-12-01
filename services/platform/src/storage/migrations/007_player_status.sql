-- services/platform/src/storage/migrations/007_player_status.sql — MIGRATION 007:
-- a player can be RETIRED. Step 47 (DELETE ACCOUNT).
--
-- Today: `players.status` ('active' | 'deleted') and `players.deleted_at` (epoch
-- ms, like `created_at`), tied together by ONE check so they can never disagree:
-- an active player has no deletion time, and a deleted one always has one.
-- `players.retire` (PostgresRepository.ts) sets both, in the transaction that
-- also ends the player's sessions. Later: history.
--
-- RETIRED, NOT ERASED (the owner's ruling). Nothing is deleted from any table:
-- the chosen name, the number, every round and every ledger row stay, so money
-- that moved is still explained by the rounds that moved it, and a retired
-- player's history is still queryable by their number. What changes is that the
-- platform no longer FINDS the player by their secret key (`find` reads active
-- players only), so the browser that kept it becomes a new guest next time.
--
-- ADDITIVE ONLY, like 005 and 006: during a switch-over the OLD code is still
-- serving against this schema. It inserts players with an explicit column list
-- (`id, created_at`), so the DEFAULT makes every player it creates 'active' and
-- the check holds; it never reads either column. (Old code BOOTING after 007 is
-- refused by `migrate.ts` — "the database records 007" — that file's rule.)
--
-- WHY ONE CHECK OVER BOTH COLUMNS rather than a CHECK on `status` and another
-- on `deleted_at`: two checks each allow a row the other did not think about
-- ('deleted' with no time; 'active' with a time). The pair is one fact, so it is
-- one constraint, and the database refuses either half alone (step 47 proves
-- both directions with direct SQL).

-- ── 1 · the two columns, and the one rule that ties them ───────────────────
ALTER TABLE players
  ADD COLUMN status     text   NOT NULL DEFAULT 'active',
  ADD COLUMN deleted_at bigint;

ALTER TABLE players ADD CONSTRAINT players_status_shape CHECK (
     (status = 'active'  AND deleted_at IS NULL)
  OR (status = 'deleted' AND deleted_at IS NOT NULL)
);

-- ── 2 · what was found — said once ─────────────────────────────────────────
DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM players;
  RAISE NOTICE 'players   % existing player(s), every one active — a player is retired only by DELETE ACCOUNT, never by a migration', n;
END $$;
