// services/platform/src/storage/index.ts — the ONLY door into storage.
//
// Today: hands back ONE of two implementations, typed as the interface —
// Postgres when `DATABASE_URL` is set, the in-memory Maps when it is not
// (step 28, owner's ruling 1: both stay, one env var chooses, and the whole
// suite runs through each). Later: unchanged in shape. Step 29's schema change
// happened behind it (`migrations/002_players.sql`, applied by `migrate.ts`);
// what this file exports grew by the player types and lost nothing.
//
// STEP 28 — WHAT ACTUALLY CHANGED HERE, against step 04's prediction ("step 28
// changes the one line below"). The line changed, and the module grew one
// TOP-LEVEL `await`: opening Postgres is asynchronous (connect, apply the
// schema, check it), and `createStorage()` is called synchronously by
// `src/index.ts`, which is on step 28's zero-diff list. Awaiting at module load
// means `index.ts` — which imports this file — does not run a line until the
// database is ready or the process has refused to start. Nothing outside
// `src/storage/` was edited to accommodate it.
//
// STEP 41 — THE TOP-LEVEL `await` IS GONE (debt 122). Because it ran at IMPORT,
// the database was opened, migrated and SWEPT before `index.ts` could run its
// own refusals — step 40 measured a deployment refused for half-configured
// signing that had already opened storage and swept on every attempt. Storage
// now opens only when `index.ts` calls `openStorage()`, after every config
// refusal. What is opened, and the refusal when it cannot be, are unchanged.
//
// THE RULE THIS FILE ENFORCES: the concrete class is named HERE and nowhere
// else. `openStorage()` is typed as `Promise<Storage>`, so a caller cannot reach a
// method the interface does not have even by accident — and step 04's
// acceptance test greps for `InMemory` outside this folder and expects nothing.
//
// It is a barrel, which this project has otherwise avoided (see
// client/src/core/index.ts, which exports nothing on purpose). It earns the
// exception because it is not re-exporting for convenience — it is narrowing
// the surface deliberately, which is the opposite job.
import { createLogger } from '@rfs/server-log';

import { createInMemoryStorage } from './InMemoryRepository.js';
import { openPostgresStorage } from './PostgresRepository.js';
import type { Storage } from './Repository.js';

const log = createLogger('platform');

export type {
  Coins,
  NewRound,
  Player,
  PlayerRepository,
  RetireOutcome,
  RoundFinding,
  RoundRecord,
  RoundRepository,
  RoundReservation,
  RoundSettleOutcome,
  RoundSettlement,
  RoundState,
  Session,
  SessionRepository,
  SettledMoney,
  Storage,
  Transport,
  WalletRepository,
} from './Repository.js';

/**
 * Build the service's storage.
 *
 * The return type is the INTERFACE, deliberately. Were it inferred, callers
 * would silently gain access to whatever the concrete class happens to expose,
 * and the swap at step 28 would break them one by one.
 */
export async function openStorage(): Promise<Storage> {
  // ← step 28 changed this line (it returned the module-level `chosen`); step 41
  // made the whole function the moment of opening, called once by `index.ts`.
  return choose();
}

/**
 * OWNER'S RULING 1: ONE ENV VAR CHOOSES. Set → Postgres; unset → memory.
 *
 * A database that cannot be reached, or whose schema cannot be applied, is a
 * REFUSAL TO START — the posture of §9.3's ceiling and step 24's deploy gate —
 * never a quiet fall back to memory. A platform that silently forgot every
 * round on restart while the operator believed it durable would be the worst
 * of both.
 */
async function choose(): Promise<Storage> {
  const url = process.env.DATABASE_URL;
  if (url === undefined || url === '') {
    log.boot(() => 'storage: IN MEMORY (DATABASE_URL is not set) — nothing survives a restart: players, sessions, wallets, rounds and fences die with the process, so every returning browser is a NEW player after one');
    return createInMemoryStorage();
  }
  try {
    const { storage, describe } = await openPostgresStorage(url);
    log.boot(() => `storage: ${describe}`);
    return storage;
  } catch (error) {
    log.error(
      '\n[platform] REFUSING TO START — DATABASE_URL is set, so storage must be Postgres, and it could not be opened.\n' +
        `  ${error instanceof Error ? error.message : String(error)}\n` +
        '  Start Postgres (`brew services start postgresql@17`), create the database (`createdb rfs`),\n' +
        '  or unset DATABASE_URL to run in memory.\n',
    );
    process.exit(1);
  }
}
