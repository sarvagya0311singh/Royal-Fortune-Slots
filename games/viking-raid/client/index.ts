// games/viking-raid/client/index.ts — STEP 97 (ARCHITECTURE §6.7): THE DOOR between
// the kernel and Viking Raid's own client code. The build finds this file by its place.
//
// Today: hands the kernel the paytable's FREE GAMES section and, since step 98, the free
// games' screens. Later: unchanged; what a game exports is the kernel's to say.
//
// WHY A FILE OF ITS OWN: the kernel looks for exactly this path and these two names.
export { attach } from './freeGames';
export { rulesSection } from './rulesSection';
