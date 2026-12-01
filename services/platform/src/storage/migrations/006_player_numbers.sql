-- services/platform/src/storage/migrations/006_player_numbers.sql — MIGRATION 006:
-- every player gets a public PLAYER NUMBER. Step 46.
--
-- Today: `players.number`, 1, 2, 3 … — an IDENTITY column the database assigns
-- on every INSERT. Existing players are numbered first, in creation order
-- (`created_at`, then `id` to break a tie), so the oldest player is 1. The
-- number is what a person may see (the default name `GUEST1024`, log lines);
-- the player id (the UUID) stays the secret key the browser sends and nobody
-- is shown. Later: history.
--
-- ADDITIVE ONLY, like 005: during a switch-over the OLD code is still serving
-- against this schema. It inserts players with an explicit column list
-- (`id, created_at`) and never reads `number`, so the identity fills it in and
-- old code costs nothing. (Old code BOOTING after 006 is refused by `migrate.ts`
-- — "the database records 006" — which is that file's rule, unchanged.)
--
-- NEVER REUSED. A Postgres sequence only moves forward: a deleted player's
-- number is never handed out again, and neither is one taken by a transaction
-- that rolled back. So numbers are UNIQUE and INCREASING, not gapless — a
-- failed `players.create` leaves a gap, and that is the price of never
-- reusing one. `GENERATED ALWAYS` (not BY DEFAULT) refuses an INSERT that
-- names its own number, so nothing but the sequence can choose one; UNIQUE is
-- the database saying it a second time.
--
-- NO CHECK ON NAMES STARTING WITH "guest" HERE, on purpose (step 46). The
-- platform refuses them (`checkPlayerName`), but a CHECK constraint is
-- re-checked on EVERY update of a row — including `settle`'s level and XP
-- update — so a player who already chose "Guest" before this step would have
-- every spin refused by the database. Those names are left as they are and
-- counted below.

-- ── 1 · the column, numbered in creation order ─────────────────────────────
ALTER TABLE players ADD COLUMN number bigint;

UPDATE players p
   SET number = o.n
  FROM (SELECT id, row_number() OVER (ORDER BY created_at, id) AS n FROM players) o
 WHERE p.id = o.id;

-- ── 2 · from now on the database assigns it ────────────────────────────────
ALTER TABLE players ALTER COLUMN number SET NOT NULL;
ALTER TABLE players ALTER COLUMN number ADD GENERATED ALWAYS AS IDENTITY;
ALTER TABLE players ADD CONSTRAINT players_number_unique UNIQUE (number);

-- The sequence starts after the last number handed out above (1 on an empty
-- table). `false`: the next nextval() returns exactly this value.
SELECT setval(pg_get_serial_sequence('players', 'number'),
              COALESCE((SELECT max(number) FROM players), 0) + 1,
              false);

-- ── 3 · what was found — said once ─────────────────────────────────────────
DO $$
DECLARE
  n      bigint;
  guests bigint;
BEGIN
  SELECT count(*) INTO n FROM players;
  IF n = 0 THEN
    RAISE NOTICE 'players   0 existing players — the first new player is 1';
  ELSE
    RAISE NOTICE 'players   % existing player(s) numbered 1 to % in creation order — the next new player is %',
      n, n, n + 1;
  END IF;
  SELECT count(*) INTO guests FROM players WHERE lower(name) LIKE 'guest%';
  RAISE NOTICE 'names     % chosen name(s) already start with "guest" (any capitals) — LEFT AS THEY ARE; from step 46 the platform refuses new ones',
    guests;
END $$;
