// services/platform/src/catalog/slotServices.ts — WHERE EACH GAME'S SLOT
// SERVICE LIVES. The repository's first per-game DEPLOYMENT config.
//
// Today: one entry, `dragon-run → http://localhost:4100`. Later: a second entry
// when there is a second game, and in AWS the values become Lambda names or API
// Gateway URLs rather than localhost ports — which is the reason this is a
// separate file from `catalog/games.ts` rather than two more fields on a
// catalog entry. The catalog is a PRODUCT fact (which games are offered, in
// what order); this is an OPERATIONS fact (where the code that serves one is
// running). They change for different reasons, at different times, by different
// people — §5.3's "one service per thing that has its own lifecycle" applied to
// configuration.
//
// ---------------------------------------------------------------------------
// THIS MUST NOT REACH THE BROWSER, AND "must not" HAD TO BE MADE STRUCTURAL.
// ---------------------------------------------------------------------------
//
// Step 04 made `GameCatalogEntry` `{ id, name }` and nothing else on purpose:
// no `route`, no `thumbnail`, no `status`. The whole point of the platform
// proxying `/slot/:id/config` (§5's `B → P → S`) is that the browser never
// learns the slot service's address — if it knew the address it could call it
// directly, which is the architecture the owner ruled out, and which step 25's
// one site-wide socket would then have to accommodate as a hybrid.
//
// "Absent from `GamesListResponse` today" is not good enough; a field nobody
// added yet is one edit away from existing. Three things make it structural:
//
//   1. **THIS MODULE EXPORTS A FUNCTION, NOT A RECORD.** `ADDRESSES` below is
//      module-private and there is no accessor that hands it over. You cannot
//      spread a function into a response body, and you cannot `Object.entries`
//      one. The commonest way a secret leaks into a payload — `{ ...entry }` on
//      an object that quietly grew a field — is not available here.
//   2. **THE TYPE LIVES IN THE SERVICE, NOT IN `@rfs/contracts`.** The client
//      imports exactly one server-side package, `@rfs/contracts`, and nothing
//      in it names an address. Putting an address on the wire would mean first
//      moving a type into the shared package, which is a visible, reviewable
//      act rather than an accident.
//   3. **`catalog/games.ts` DOES NOT IMPORT THIS FILE.** The dependency runs
//      one way: the proxy reads both, the catalog reads neither. Nothing that
//      builds `GamesListResponse` can see an address at all.
//
// Point 1 is the one that actually bites, and it is deliberately awkward: if a
// later step genuinely needs the whole map (a health check, say) it has to add
// an export and say why. Proved rather than asserted — step 12's test E greps
// the `/games` payload and the built client bundle for `4100`.

/**
 * Game id → the origin of the service that serves its maths.
 *
 * MODULE-PRIVATE. See the header: the absence of an export is the mechanism.
 *
 * Origins only — no path. The path is `/slot/<id>/config` on both sides
 * (step 11's pass-through argument), so a path stored here would be a second
 * place the route is written down and a second place it can be wrong.
 */
const ADDRESSES: ReadonlyMap<string, string> = new Map(
  (process.env.SLOT_SERVICES ?? 'dragon-run=http://localhost:4100')
    .split(',')
    .map((pair) => pair.trim())
    .filter((pair) => pair !== '')
    .map((pair) => {
      // `split(/=(.*)/)` rather than `split('=')`: an origin can contain no `=`
      // today, but splitting on the FIRST one only is the version that does not
      // quietly truncate the day one does.
      const at = pair.indexOf('=');
      if (at === -1) {
        throw new Error(
          `SLOT_SERVICES: "${pair}" is not <gameId>=<origin>. ` +
            'Example: SLOT_SERVICES=dragon-run=http://localhost:4100',
        );
      }
      return [pair.slice(0, at).trim(), pair.slice(at + 1).trim()] as const;
    }),
);

/**
 * Where `gameId`'s slot service is, or `undefined` if this platform does not
 * know of one.
 *
 * `undefined` is a REAL ANSWER and the caller must distinguish it: "no address
 * configured" means the game does not exist as far as this platform is
 * concerned, which is a 404 — a different thing from "the address is configured
 * and nobody answered", which is a 502. Step 06's rule, applied one layer down:
 * an error naming the wrong cause is worse than one naming none.
 */
export function slotServiceOrigin(gameId: string): string | undefined {
  return ADDRESSES.get(gameId);
}

/**
 * How many slot services this platform knows about — for the startup log line
 * only.
 *
 * A COUNT AND NOT THE ENTRIES, for the same reason the map is private: the log
 * should say the config was read, not print the addresses into a terminal
 * somebody screenshots. The ids are safe (they are already public in
 * `/games`); the origins are the part that is not, so neither is printed and
 * the number is enough to catch "I set SLOT_SERVICES wrong and it parsed to
 * nothing".
 */
export function slotServiceCount(): number {
  return ADDRESSES.size;
}
