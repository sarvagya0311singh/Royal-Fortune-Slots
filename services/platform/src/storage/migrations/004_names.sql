-- services/platform/src/storage/migrations/004_names.sql — MIGRATION 004: a
-- player's display name. Step 31.
--
-- Today: `players.name`, NULL until the player chooses one. A NULL name is shown
-- as one the platform derives from the id (`PLAYER 4F2A`, `player/name.ts`), so
-- nothing has to be backfilled and a player who never opens the panel never
-- gets a row edit. Later: history.
--
-- THE CHECK IS THE DATABASE's COPY OF `checkPlayerName` (@rfs/contracts) — the
-- third place the same rule is applied, after the client's prediction and the
-- platform's refusal. A name is 1 to 16 characters, already trimmed, and holds
-- no character nobody can see: the C0 and C1 controls and DEL, and the
-- bidirectional controls that reorder text (U+202A–U+202E, U+2066–U+2069). NUL
-- needs no rule here: Postgres `text` cannot hold one at all.
--
-- NO UNIQUE INDEX, ON PURPOSE (step 31's brief): two players may share a name.
-- The id is the identity; the name is what is shown.

ALTER TABLE players ADD COLUMN name text;

ALTER TABLE players ADD CONSTRAINT players_name_shape CHECK (
  name IS NULL OR (
    char_length(name) BETWEEN 1 AND 16
    AND name = btrim(name)
    AND name !~ '[\u0001-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]'
  )
);

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM players;
  RAISE NOTICE 'players   % existing player(s) have no chosen name — each is shown as PLAYER + the first four characters of its id until it chooses one', n;
END $$;
