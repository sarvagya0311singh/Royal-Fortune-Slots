-- services/platform/src/storage/migrations/005_instances.sql — MIGRATION 005: which
-- platform PROCESS holds each socket session, and whether that process is alive.
-- Step 41 (debt 122).
--
-- Today: `platform_instances` — one row per running platform process, whose
-- `lease_until` (ms, the DATABASE's clock) that process pushes forward every few
-- seconds; and `sessions.instance_id`, the process that opened the session. The
-- boot sweep (and a periodic one) releases a socket session only when its
-- process's lease has EXPIRED. Step 29's sweep released every unreleased socket
-- session at boot, on the premise that its process had died; step 40 measured
-- that on Railway the new deployment boots while the old one still serves, so
-- that premise kicked live players. Later: history.
--
-- ADDITIVE ONLY, on purpose: during a switch-over the OLD code is still serving
-- against this schema. It inserts sessions with an explicit column list, so the
-- new nullable column costs it nothing; it never reads the new table.
--
-- NO FOREIGN KEY from sessions to platform_instances: a released session keeps
-- the id of the process that held it (history), while an expired process's row
-- is deleted by the sweep. An id with no row is simply a dead process.
--
-- A NULL instance_id is a session opened by pre-41 code. Nothing can prove that
-- process gone, so the new sweep NEVER releases one (step 41's doc says how
-- many existed at the release, and how to release them by hand).

CREATE TABLE platform_instances (
  id           uuid   PRIMARY KEY,
  started_at   bigint NOT NULL,
  lease_until  bigint NOT NULL
);

ALTER TABLE sessions ADD COLUMN instance_id uuid;

CREATE INDEX sessions_open_sockets_by_instance ON sessions (instance_id)
  WHERE released_at IS NULL AND transport = 'socket';

DO $$
DECLARE
  n bigint;
BEGIN
  SELECT count(*) INTO n FROM sessions WHERE released_at IS NULL AND transport = 'socket';
  RAISE NOTICE 'sessions  % unreleased socket session(s) were opened by pre-41 code (instance_id NULL) — never swept: no process can be proved gone for them', n;
END $$;
