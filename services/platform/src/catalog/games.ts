// services/platform/src/catalog/games.ts — the catalog, as curated config.
//
// Today: one entry. Later: a second entry when there is a second game, and
// nothing else — adding a game to the lobby is adding an object here.
//
// WHY THIS IS HAND-WRITTEN AND NOT DERIVED. The obvious-looking source would be
// a game's own manifest, and it is the wrong one for three reasons:
//
//   1. `games/synth-run/manifest.json` DOES NOT EXIST YET. ARCHITECTURE §12.5
//      specifies it — grid, canvas, reel, bar, features, math, assets — and it
//      belongs to whichever step first needs a slot to describe itself. Writing
//      it here to feed the catalog would be building that step ahead.
//      (`games/synth-run/assets/manifest.json` does exist, but it is the ASSET
//      PACK's manifest: 24 pictures and their sizes. It carries no `name`, and
//      it describes files rather than a game.)
//
//   2. The catalog is a PRODUCT decision, not a technical one. Which games this
//      platform offers, and in what order, is not a property of any game — it is
//      a property of the platform. A game that exists in the repository but is
//      not for sale should not appear in the lobby, and deriving the catalog
//      from the games folder makes that state unrepresentable.
//
//   3. Deriving would couple the platform service to the games directory, which
//      is the arrow the tier rule (§4) exists to forbid. A service reading a
//      game's files points the dependency the wrong way.
//
// It is static config rather than storage, for the same reason it sits outside
// `src/storage/`: it is identical for every player and every process, it does
// not change while running, and it need not survive a restart — because it is
// not state, it is the program.
import type { GameCatalogEntry } from '@rfs/contracts';

import { slotServiceOrigin } from './slotServices.js';

/**
 * Ordered. The lobby fills its reserved tile slots in this order, so the order
 * here IS the order on screen — the client has no ranking logic and should not
 * grow one.
 *
 * Adding an entry is the whole of "adding a game to the lobby". Step 04's
 * headline test is exactly that: add one, restart this service, refresh the
 * browser, and a second tile appears with no client rebuild.
 *
 * STEP 95 — AND ONLY IF THIS PLATFORM HAS THE GAME'S SLOT SERVICE. This is every
 * game the platform KNOWS, in lobby order; `CATALOG` is the ones it can serve:
 * those with an address in SLOT_SERVICES (`slotServices.ts`). A tile nobody can
 * play was never worth showing, and it makes "Viking Raid is in the LOCAL lobby
 * and not in production's" one fact, set where the deployment is configured:
 * `local.env` and compose.yaml name its service, production's settings do not.
 * VIKING RAID GOES LIVE ONLY WITH ITS OWN ART (ticket VR-ART): today every
 * picture in its pack is a stand-in.
 */
const KNOWN: readonly GameCatalogEntry[] = [
  { id: 'synth-run', name: 'Synth Run' },
  { id: 'viking-raid', name: 'Viking Raid' }, // after Synth Run (the owner's Q9)
];

export const CATALOG: readonly GameCatalogEntry[] = KNOWN.filter((game) => slotServiceOrigin(game.id) !== undefined);
