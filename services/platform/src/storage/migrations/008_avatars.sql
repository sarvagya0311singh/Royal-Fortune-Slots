-- services/platform/src/storage/migrations/008_avatars.sql — MIGRATION 008: the
-- avatar a player chose. Step 53 (debt 95).
--
-- Today: `players.avatar`, a whole number from 1 to 8 — which of the eight
-- pictures the shell ships (`profile.avatar.01` … `08`) — or NULL, "never
-- chosen", shown as the default picture. Every player starts NULL, so nothing is
-- backfilled, and a new guest has the default. Written only by
-- `player/avatar.ts` (`POST /player/avatar` · `player.avatar`). Later: more
-- pictures means a wider range here and a larger `AVATAR_COUNT`, together.
--
-- THE CHECK IS THE DATABASE's COPY OF `isAvatar` (@rfs/contracts) — the third
-- place the rule is applied, after the client's prediction and the platform's
-- refusal, as `004_names.sql` is for the name. `smallint` refuses text ('x')
-- before the CHECK is asked. MEASURED (step 53): a FRACTION is not refused here —
-- Postgres ROUNDS it into a smallint (2.5 is stored as 2) and the CHECK sees 2.
-- The column can still only hold a whole number from 1 to 8; refusing a
-- fraction is the platform's job (`isAvatar`, a 400), and it does.
--
-- A RETIRED PLAYER KEEPS THEIRS (step 47's "retired, not erased"): retiring
-- touches `status` and `deleted_at` only, so the avatar stays with the row.
--
-- ADDITIVE ONLY, like 005, 006 and 007: old code still serving during a
-- switch-over inserts players with an explicit column list, so the column is
-- NULL for them and the check holds; it never reads it.

ALTER TABLE players ADD COLUMN avatar smallint;

ALTER TABLE players ADD CONSTRAINT players_avatar_range CHECK (avatar IS NULL OR avatar BETWEEN 1 AND 8);

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM players;
  RAISE NOTICE 'players   % existing player(s), every one with no avatar chosen — each shows the default picture until they choose', n;
END $$;
