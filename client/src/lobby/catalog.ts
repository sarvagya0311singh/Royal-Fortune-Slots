// client/src/lobby/catalog.ts — the lobby's catalog fetch.
//
// Today: `fetchCatalog()`, called once when the lobby mounts. Later: unchanged
// in shape — step 05 gives the tiles a route, which changes what the VIEW does
// with an entry, not how the list is obtained.
//
// IT LIVES UNDER lobby/ AND NOT core/, and the test is one question: does the
// game screen ever need this? It does not. A player inside Dragon Run has no
// use for the list of games — they have already chosen. Compare
// `core/session.ts`, which is in the kernel precisely because BOTH screens
// need the same session.
//
// So the split is not stylistic. Kernel means "more than one screen needs it";
// a screen folder means "exactly one does". Putting the catalog in core/ would
// have been the first thing to blur that line.
import type { GamesListResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { assertSchemaVersion, requestJson } from '../core/http';

/** The games the platform is offering, in the server's order. */
export async function fetchCatalog(): Promise<GamesListResponse> {
  const body = await requestJson<GamesListResponse>('/games');
  assertSchemaVersion('/games', body.schemaVersion, SCHEMA_VERSION);
  return body;
}
