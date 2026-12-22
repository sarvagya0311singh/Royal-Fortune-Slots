// games/viking-raid/client/index.ts — STEP 97 (ARCHITECTURE §6.7): THE DOOR between
// the kernel and Viking Raid's own client code. The build finds this file by its place.
//
// Today: supplies the paytable's FREE GAMES section, and an `attach` that does NOTHING:
// it calls nothing the kernel offers and shows every round as any round, so the game
// plays exactly as it did with no client code. Later: `attach` holds the free games'
// screens (VR-3): the counter, the popups, the rounds that play by themselves.
//
// WHY A FILE OF ITS OWN: the kernel looks for exactly this path and these two names.
import type { AttachGameClient } from '../../../client/src/core/gameClient';

export { rulesSection } from './rulesSection';

const nothing = (): void => undefined;

export const attach: AttachGameClient = () => ({
  entered: nothing,
  roundStarted: nothing,
  landed: () => null,
  rested: nothing,
});
