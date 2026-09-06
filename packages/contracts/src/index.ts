// @rfs/contracts — Tier 1. The shared vocabulary between client and server.
//
// Today: the two platform-service payloads step 04 introduces —
// `SessionOpenResponse` and `GamesListResponse`. Later: `SlotConfig` and
// `SpinResult` (ARCHITECTURE §12.1, §12.2) at steps 11 and 14, the event union
// at §12.4, and the JSON schemas that validate all of them.
//
// It exists as its own package rather than as a folder in either side because
// it is the one thing BOTH the client and the services import. A copy in each
// would be two copies free to disagree, and a contract that can disagree with
// itself is not a contract.
//
// ---------------------------------------------------------------------------
// ARCHITECTURE.md documents §12.1 `SlotConfig` and §12.2 `SpinResult`, but not
// these two — step 04 is the first time they exist. The comments below are
// written to the standard §12 sets for the shapes it does define, so that when
// ARCHITECTURE gains a §12.0 for the platform contracts there is something to
// lift rather than something to reconstruct.
// ---------------------------------------------------------------------------

/**
 * The version every payload carries, from the very first one.
 *
 * ARCHITECTURE §12.2's closing line, and the design brief's "now" row: adding
 * versioning to a contract that already has live consumers is the genuinely
 * miserable kind of change, so it goes on before there are any consumers at
 * all. It costs one integer today.
 *
 * The server stamps this constant; the client compares against it.
 */
export const SCHEMA_VERSION = 1;

// ---------------------------------------------------------------------------
// `SessionOpenResponse` — POST /session/open
// ---------------------------------------------------------------------------
//
// Sent once, when the site loads. Creates the player's session and their
// wallet, and hands back the wallet's balance.
//
// ```ts
// {
//   schemaVersion: 1,
//   sessionId: "4f1c8f0e-…",
//   balance: 50000000,
// }
// ```
//
// **`balance` is the server's number, and the client performs no arithmetic on
// it** (§7.5, §9.4). The top bar shows a value before this resolves; that value
// is a prediction, and this payload overwrites it. From step 14 the same rule
// carries into `SpinResult`, which is why the field is named the same thing.
//
// **`sessionId` is opaque to the client.** It is a string to send back, not a
// structure to read. Making it a UUID rather than an incrementing integer is
// not a security measure here — it is so that nothing downstream can start
// depending on sessions being ordered or countable.

export interface SessionOpenResponse {
  /**
   * Deliberately `number`, not the literal `1`.
   *
   * A literal type would make `if (r.schemaVersion !== SCHEMA_VERSION)` dead
   * code by construction — the compiler would prove the check can never fire,
   * and the one thing the field exists for is to be checked when a newer
   * server talks to an older client. The type has to be able to represent the
   * value the client does not expect.
   */
  readonly schemaVersion: number;
  /** Opaque. Send it back; do not parse it. */
  readonly sessionId: string;
  /** Whole coins (§9.1). The server's number, never the client's. */
  readonly balance: number;
}

// ---------------------------------------------------------------------------
// `GamesListResponse` — GET /games
// ---------------------------------------------------------------------------
//
// The lobby's catalog.
//
// ```ts
// {
//   schemaVersion: 1,
//   games: [ { id: "dragon-run", name: "Dragon Run" } ],
// }
// ```
//
// **What is NOT in `GameCatalogEntry`, and why the absence is the design.**
// There is no `route`, no `status`, no `thumbnail` or tile-asset field. The
// lobby renders every entry with the SAME generic placeholder art and the
// entry's `name` as its label — which is precisely what makes step 04's
// acceptance test possible: adding an entry to the server's catalog makes a
// second tile appear with **no client change at all**.
//
// The moment an entry carries per-game art or a per-game route, adding a game
// stops being data and starts being code, and that test stops meaning
// anything. `route` in particular is step 05's to add, when step 05 has a
// router that needs it — not anticipated here.
//
// The corollary is that a catalog entry is not a game. It is the smallest fact
// the lobby needs in order to show that a game exists.

export interface GameCatalogEntry {
  /** Stable identifier. Matches the game package's folder name. */
  readonly id: string;
  /** Shown on the tile. The only human-readable text the lobby needs. */
  readonly name: string;
}

export interface GamesListResponse {
  /** See `SessionOpenResponse.schemaVersion` for why this is `number`. */
  readonly schemaVersion: number;
  /**
   * Ordered. The lobby fills its reserved tile slots in this order, so the
   * server decides what comes first — the client has no ranking logic and
   * should not grow one.
   */
  readonly games: readonly GameCatalogEntry[];
}
