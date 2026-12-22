// client/src/game/gameClients.ts — STEP 93 (ARCHITECTURE §6.7): finds a game's
// own client code by the game's id.
//
// Today: looks the id up in the list the BUILD generated
// (`virtual:rfs-game-clients`, made by client/vite.config.ts from
// `games/*/client/index.ts`) and fetches that one chunk; null when the game has
// none, which is Synth Run. Later: unchanged; a new game's folder is a new entry.
//
// WHY A FILE OF ITS OWN: it is the only file that names the generated module,
// which exists inside Vite and nowhere else, so `GameSeam.ts` stays testable in
// Node. It holds no path into `games/` and no game's name.
import { gameClients } from 'virtual:rfs-game-clients';

import type { GameClientModule } from '../core/gameClient';

export async function loadGameClient(gameId: string): Promise<GameClientModule | null> {
  if (!Object.hasOwn(gameClients, gameId)) return null;
  const module = await gameClients[gameId]();
  for (const name of ['attach', 'rulesSection'] as const) {
    if (typeof module[name] !== 'function') {
      throw new Error(`game client: the client code of '${gameId}' does not export a function named '${name}' (ARCHITECTURE §6.7).`);
    }
  }
  return module;
}
