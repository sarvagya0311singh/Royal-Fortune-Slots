// services/platform/src/storage/index.ts — the ONLY door into storage.
//
// Today: hands back the in-memory implementation, typed as the interface.
// Later: step 28 changes the one line below to return a database
// implementation, and nothing else in the service is edited — which is the
// claim ARCHITECTURE §14 makes and the reason the interface exists at step 04
// rather than at step 28.
//
// THE RULE THIS FILE ENFORCES: the concrete class is named HERE and nowhere
// else. `createStorage()` is typed as `Storage`, so a caller cannot reach a
// method the interface does not have even by accident — and step 04's
// acceptance test greps for `InMemory` outside this folder and expects nothing.
//
// It is a barrel, which this project has otherwise avoided (see
// client/src/core/index.ts, which exports nothing on purpose). It earns the
// exception because it is not re-exporting for convenience — it is narrowing
// the surface deliberately, which is the opposite job.
import { createInMemoryStorage } from './InMemoryRepository.js';
import type { Storage } from './Repository.js';

export type { Coins, Session, SessionRepository, Storage, WalletRepository } from './Repository.js';

/**
 * Build the service's storage.
 *
 * The return type is the INTERFACE, deliberately. Were it inferred, callers
 * would silently gain access to whatever the concrete class happens to expose,
 * and the swap at step 28 would break them one by one.
 */
export function createStorage(): Storage {
  // ← step 28 changes this line, and only this line.
  return createInMemoryStorage();
}
