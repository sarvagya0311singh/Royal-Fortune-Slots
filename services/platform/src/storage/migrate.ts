// services/platform/src/storage/migrate.ts — THE MIGRATION RUNNER. Step 29.
//
// Today: applies the numbered `.sql` files in `migrations/` that this database
// has not had yet — in order, each once — and records each in a
// `schema_migrations` table. All pending files go in ONE transaction, under the
// advisory lock step 28's boot already took, so a failure anywhere leaves the
// database exactly as it was and the platform refuses to start. Each file's
// `RAISE NOTICE` lines are printed on the boot channel; that is how 002 says
// what it found, moved, closed and dropped. Later: unchanged — 003 is a file.
//
// WHY IT EXISTS (report (e), owner's Q6: "whichever is best suited"). Step 28
// ruled "one schema file, not a migration framework" with one schema and zero
// migrations, and deferred the question to the second real change. This step's
// change RENAMES columns, swaps constraints and moves money's bookkeeping once
// — none of it idempotent by construction — so "has this run?" needs an answer
// the database keeps. That answer is a table and a loop. It is NOT a framework:
// no dependency, no down-migrations, no checksums, no CLI. Each of those is a
// guess until a real case asks for it.
//
// WHY ITS OWN FILE and not more of `PostgresRepository.ts`: that file is the
// three repositories. This one runs once at boot and is about the SCHEMA's
// history, not about any row a player owns.
//
// A DATABASE STEP 28 BUILT has no `schema_migrations` table. It is created here,
// and 001 runs against tables that already exist — a no-op, because every
// statement in 001 is idempotent (that was step 28's mechanism) — and is
// recorded. Then 002 runs. No special case.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type pg from 'pg';

/** `001_schema.sql` → `001`. A file that does not start with three digits and `_` is not a migration. */
const NUMBERED = /^(\d{3})_[a-z0-9_]+\.sql$/;

export interface MigrationReport {
  /** Versions applied by THIS boot, in order. */
  readonly applied: readonly string[];
  /** Every version the database now records. */
  readonly recorded: readonly string[];
}

/**
 * Apply every pending migration. Must be called on a client that is INSIDE a
 * transaction holding the schema lock (`openPostgresStorage` does both): this
 * function neither begins nor commits, so the caller's single transaction
 * covers the migrations and the check that follows them.
 *
 * @param say prints one line on the boot channel, prefixed with the version.
 */
export async function migrate(
  client: pg.PoolClient,
  dir: string,
  say: (version: string, line: string) => void,
): Promise<MigrationReport> {
  const files = readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const f of files) {
    if (!NUMBERED.test(f)) {
      throw new Error(`migrations: '${f}' in ${dir} is not named NNN_name.sql, so its order is unknown. Rename it or move it out.`);
    }
  }

  await client.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       version     text    PRIMARY KEY,
       file        text    NOT NULL,
       applied_at  bigint  NOT NULL
     )`,
  );
  const { rows } = await client.query<{ version: string }>('SELECT version FROM schema_migrations ORDER BY version');
  const done = new Set(rows.map((r) => r.version));

  // A recorded version with no file is a database newer than this code — a
  // rollback of the code, or the wrong checkout. Running against it would be
  // running code against a schema it has never seen.
  const known = new Set(files.map((f) => f.slice(0, 3)));
  const unknown = [...done].filter((v) => !known.has(v));
  if (unknown.length > 0) {
    throw new Error(
      `migrations: the database records ${unknown.join(', ')}, which this checkout has no file for. ` +
        'It was migrated by newer code; refusing to run older code against it.',
    );
  }

  const applied: string[] = [];
  let current = '';
  const onNotice = (notice: { message?: string }): void => {
    say(current, notice.message ?? '');
  };
  client.on('notice', onNotice);
  try {
    for (const file of files) {
      const version = file.slice(0, 3);
      if (done.has(version)) continue;
      current = version;
      say(version, `applying ${file}`);
      await client.query(readFileSync(join(dir, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations (version, file, applied_at) VALUES ($1, $2, $3)', [version, file, Date.now()]);
      applied.push(version);
    }
  } finally {
    client.off('notice', onNotice);
  }
  return { applied, recorded: [...done, ...applied].sort() };
}
