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

// ---------------------------------------------------------------------------
// `LineWinEvent` — one winning payline, produced by the math engine
// ---------------------------------------------------------------------------
//
// ARCHITECTURE §12.2's `events` array, added at step 10 because that is the
// step that first PRODUCES one.
//
// ```ts
// { type: "lineWin", line: 7, symbol: "PIC1", count: 3, mult: 8,
//   cells: [[0,1],[1,1],[2,1]],          // [reel, row]
//   win: 800000 }
// ```
//
// **Why the event lives here and not in `@rfs/math-engine`.** Three modules
// handle this object and none of them may hold its definition privately: the
// engine builds it (step 10), the slot service embeds it in a `SpinResult`
// (step 14), and the client's presentation reads it to light up cells (step
// 19). That is the same argument that put `SessionOpenResponse` here at step
// 04 — a copy in each is two copies free to disagree, and a contract that can
// disagree with itself is not a contract. The engine importing `@rfs/contracts`
// is an INWARD dependency (§4: Tier 2 → Tier 1) and is allowed; the reverse
// would not be.
//
// **What is deliberately NOT here yet.** `SpinResult`'s own fields — `roundId`,
// `reelStops`, `balanceAfterBet`, `balance` — belong to the SERVICE that
// assembles the payload at step 14. The engine does not know a round id, does
// not roll the stops it is handed, and has never seen a wallet. Adding those
// now would be writing step 14's contract from step 10's chair, and §12.2 is
// the place where the assembled shape is already documented in full.
//
// **`events` is an ordered list of things that happened** (§12.2). The engine
// emits one per winning line in PAYLINE ORDER — line 1 first — so the order is
// a property of the payline table rather than of the grid, and two runs over
// the same data produce byte-identical output. Step 20's win presentation may
// cycle them in any order it likes; it is not reading an ordering from the
// maths that was never there.

/**
 * One winning payline.
 *
 * Every question the presentation could ask is answered here: which line,
 * which symbol, how many, which cells to light up, and how much it paid — so
 * the presentation never opens the paytable, the strips or the payline table
 * (§12.3). The acceptance test for step 19 is that deleting every paytable
 * import from the presentation folder breaks nothing, because there wasn't one.
 */
export interface LineWinEvent {
  /**
   * Discriminant. §12.4's dispatch reads this and hands anything it does not
   * recognise to the current game's handler registry, so the field has to be
   * present from the first event type rather than added when a second appears.
   */
  readonly type: 'lineWin';
  /**
   * The payline's number as a PERSON counts them: 1..50, matching
   * ARCHITECTURE Appendix A. **NOT the index into `paylines`.**
   *
   * Appendix A numbers the lines 1–50, the owner's reference sheet is labelled
   * 1–50, and this number is the one that reaches a human — on the win overlay
   * at step 19 and in any log anybody reads. A 0-based value here would mean
   * every human-facing surface did its own `+ 1`, which is the shape that
   * eventually produces an off-by-one in exactly one of them.
   *
   * **The conversion happens in exactly ONE place:** `evaluateSpin`, where it
   * emits `line: i + 1` while iterating the payline array. Nothing else in the
   * repository converts between the two, and `readLine` never sees a line
   * number at all — it takes the payline itself.
   */
  readonly line: number;
  /**
   * The symbol the line is a run of. Never the wild: a wild substitutes and
   * never pays on its own (§8.3), and because reel 1 carries no wild the
   * symbol under the line on reel 1 alone decides what the run is OF.
   */
  readonly symbol: string;
  /** How many matched, counting the wilds that stood in. Always 3, 4 or 5. */
  readonly count: number;
  /**
   * `paytable[symbol][count]` — the multiplier applied to the WHOLE total bet
   * (§8.5). Never a per-line value, never divided by the number of lines.
   * Always a whole number, which is what makes `win` an exact integer.
   */
  readonly mult: number;
  /**
   * The cells that won, left to right — exactly `count` of them, `[reel, row]`,
   * row 0 = top.
   *
   * `[reel, row]` and not `[x, y]`: these are grid coordinates, and the only
   * module allowed to turn them into pixels is `client/src/core/layout.ts`.
   */
  readonly cells: readonly (readonly [number, number])[];
  /** `mult × totalBet`, in whole coins. Exact — no rounding rule exists (§8.5). */
  readonly win: number;
}

// ---------------------------------------------------------------------------
// `SlotDefinition` and `SlotConfig` — ARCHITECTURE §12.1
// ---------------------------------------------------------------------------
//
// §12.1 documents ONE object, `SlotConfig`, sent once on entering a slot. Step
// 11 discovered that it cannot be produced by one service, and the two types
// below are that discovery written down rather than worked around.
//
// ```ts
// {
//   schemaVersion: 1,
//   gameId: "dragon-run",
//   grid: { reels: 5, rows: 3 },
//   reelset: { base: [ ["PIC3","PIC2", …], … ] },
//   paylines: [[1,1,1,1,1], [0,0,0,0,0], … ],
//   paytable: { PIC1: { "3":8, "4":20, "5":50 }, … },
//   symbols:  ["PIC1", …, "WILD"],
//   betLevels: [1000, 5000, 20000, 100000, 500000, 2000000],
//   defaultLevel: 2,
//   balance: 50000000,          ← the one field the slot service cannot know
// }
// ```
//
// **WHY THE SPLIT.** `balance` is PLAYER DATA. §5.2: the slot service "holds no
// state, has no memory of the previous spin, and touches no player data" — it
// has no session, no wallet, and no way to know who is asking. So the slot
// service returns a `SlotDefinition`: everything §12.1 lists EXCEPT the
// balance. Returning a zero or a placeholder in that field would be worse than
// the honest shape, because a zero balance is a value the client can render.
//
// **WHO FILLS THE GAP, AND WHEN.** Whoever assembles the payload the browser
// finally receives adds `balance` from the wallet — and the wallet lives in the
// platform service (§5.1, §9.4). §5's diagram is `B → P → S`, so the natural
// reading is that the platform proxies this endpoint and injects the balance
// from the caller's session. **That is not decided and not built.** It is
// raised in `docs/steps/11-slot-service-config.md` as a question for the owner,
// because it determines whether the client ever talks to the slot service
// directly, and that is an architecture ruling rather than a step's detail.
//
// `SlotConfig` is declared here, today, with no producer — deliberately. A
// named type whose only difference is one documented field makes the gap
// *nameable*; leaving it out would mean the gap existed only in prose and the
// next reader would have to rediscover why the service's return type is not
// §12.1's.
//
// **What these types do NOT do is define the maths.** They are the WIRE shapes.
// `@rfs/math-engine` declares its own argument types for the same data and the
// two are not linked, because across a JSON boundary nominal typing is a
// fiction — what matters is that real bytes off the wire feed the engine, which
// is asserted with an actual HTTP response in step 11's test D.

/** The machine's dimensions. Not the visible symbols — that is the engine's `Grid`. */
export interface GridSize {
  readonly reels: number;
  readonly rows: number;
}

/**
 * Every reelset the game has, keyed by SET name — `{ base: [ … ] }` (§8.1).
 * A free-spins reelset later is a new key, not a new field.
 */
export type ReelSets = Readonly<Record<string, readonly (readonly string[])[]>>;

/** `paytable[symbol][count]` — the full line win as a multiplier of total bet (§8.5). */
export type PaytableWire = Readonly<Record<string, Readonly<Record<string, number>>>>;

/**
 * Everything about the slot machine itself: the maths, the grid and the bet
 * ladder. Produced by the slot service (§5.2) from `games/<id>/math/*.json`,
 * read once at load.
 *
 * It is the whole of §12.1 **except `balance`**. See the block above.
 */
export interface SlotDefinition {
  /** See `SessionOpenResponse.schemaVersion` for why this is `number`. */
  readonly schemaVersion: number;
  /** Which slot this describes. The client compares it against the one it asked for. */
  readonly gameId: string;
  readonly grid: GridSize;
  readonly reelset: ReelSets;
  /** All 50, in order. `paylines[0]` is line 1 — see `LineWinEvent.line`. */
  readonly paylines: readonly (readonly number[])[];
  readonly paytable: PaytableWire;
  /**
   * Every symbol id, including the wild.
   *
   * A FLAT LIST OF IDS, exactly as §12.1 specifies — `symbols.json`'s `pays`
   * and `substitutes` flags are deliberately NOT sent. §12.3: the presentation
   * never opens the maths, and the client does not evaluate, so it has no use
   * for knowing which symbol substitutes. The server-side evaluator reads
   * `symbols.json` directly and needs nothing from this payload.
   */
  readonly symbols: readonly string[];
  /** Whole coins (§9.1), ascending. Total bets, not per-line bets. */
  readonly betLevels: readonly number[];
  /** An INDEX into `betLevels`, not a coin amount. */
  readonly defaultLevel: number;
}

/**
 * What the browser finally receives on entering a slot — §12.1 in full.
 *
 * **Nothing produces this yet.** The slot service produces a `SlotDefinition`
 * and cannot know a balance; whoever assembles this adds the balance from the
 * wallet. Declared now so the one-field gap has a name.
 */
export interface SlotConfig extends SlotDefinition {
  /** Whole coins. The server's number, and the client performs no arithmetic on it. */
  readonly balance: number;
}
