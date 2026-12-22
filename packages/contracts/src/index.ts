// @rfs/contracts — Tier 1. The shared vocabulary between client and server.
//
// Today: the two platform-service payloads step 04 introduces
// (`SessionOpenResponse`, `GamesListResponse`), step 10's `LineWinEvent`, step
// 11's `SlotDefinition`/`SlotConfig` (§12.1), and step 14's five spin shapes —
// `SpinRequest`, `SlotSpinRequest`, `SlotSpinOutcome`, `SpinResult` (§12.2) and
// `RoundStateResponse` (§7.6), step 22's `BalanceResponse` (§7.5), and step 25's
// socket ENVELOPE (`SocketRequest` / `SocketReply` / `SocketError`, §7.1), and step
// 26's liveness messages (`SocketControl`, `CLOSE_IDLE_EXPIRED`, §7.2), and step
// 30's `PlayerProgress` and `LevelUpEvent` (§9.7) with the `ResultEvent` union
// (named apart from the client FSM's `SpinEvent`, which is a machine event).
// Later: the JSON schemas that validate all of them.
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
//
// **STEP 29 — THE PLAYER.** The request now carries the player id the browser
// kept (`SessionOpenRequest`), and the answer names the player the session
// belongs to. The SESSION is the connection's and ends with it; the PLAYER owns
// the wallet and does not end (ARCHITECTURE §7.3's "the player's state … lives
// on the server and survives every disconnect", built). The server MINTS player
// ids (owner's ruling Q2): an absent or unknown id is answered with a NEW
// player at the starting bankroll, and the client keeps whatever id comes back.

/**
 * `POST /session/open`'s JSON body · the `session.open` frame's payload. Step 29.
 *
 * `playerId` is the id this browser was given last time, or `null` on a first
 * visit (or when the browser could not keep one: a private window, cleared or
 * refused storage — see `client/src/core/playerId.ts`). It is a bearer token
 * for a wallet, with no login behind it (ruling 1), so it is sent only here and
 * never logged whole.
 */
export interface SessionOpenRequest {
  readonly playerId: string | null;
}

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
  /**
   * STEP 29. The player this session belongs to — the one the request named if
   * the server knew it, otherwise a NEW one minted for this browser. The client
   * keeps it and sends it on every later `session.open`. Opaque, like `sessionId`.
   */
  readonly playerId: string;
  /**
   * STEP 46. The player's PUBLIC number — 1, 2, 3 … in the order players were
   * created, never reused. Safe to show; it is NOT a key: the platform looks a
   * player up by `playerId` only, so sending someone's number gets nothing.
   * A label, so it is never written with comma separators (`GUEST1024`).
   */
  readonly playerNumber: number;
  /** Whole coins (§9.1). The PLAYER's wallet (step 29), the server's number, never the client's. */
  readonly balance: number;
  /**
   * STEP 31. The player's display name — the one they chose, or, until they
   * choose, one the server derives (`GUEST` and the player number, `GUEST1024`,
   * since step 46; `PLAYER 4F2A` from the id before it). Always present. A
   * chosen name passes `checkPlayerName`; the derived one deliberately does NOT
   * (`reserved`), because nobody may choose a name that looks like another
   * player's default. The server's, like the balance.
   */
  readonly name: string;
  /**
   * STEP 30. The player's level and XP, §9.7's three raw numbers — the server's,
   * written into the top bar's model exactly as `balance` is. A player has ONE
   * level across every slot, so it arrives with the session and not with a
   * game's config.
   */
  readonly progress: PlayerProgress;
  /**
   * STEP 53. The avatar the player chose — 1 to `AVATAR_COUNT` — or `null` for
   * the default picture, which every new guest starts with. The server's, like
   * the name; a platform older than step 53 sends nothing, which the client
   * treats as the default.
   */
  readonly avatar: number | null;
}

// ---------------------------------------------------------------------------
// `PlayerProgress` and `LevelUpEvent` — §9.7, step 30
// ---------------------------------------------------------------------------
//
// ```ts
// progress: { level: 4, xp: 1320, xpToNext: 2000 }
// events:   [ …lineWins, { type: "levelUp", from: 4, to: 5 } ]
// ```
//
// **THE SERVER DECIDES XP, EXACTLY LIKE MONEY** (§9.7). The client never
// computes XP from a bet and never infers a level-up by comparing numbers: the
// platform awards `xpGained` inside the round's settlement, says where the
// player now stands in `progress`, and appends a `levelUp` event when a level
// was crossed. The client writes `progress` into its model and plays the event.
//
// **THREE RAW NUMBERS, NOT A PERCENTAGE** (§9.7, step 30's ruling 1). The bar's
// fill and its caption are derived in the view from these three, so they
// cannot disagree. No stored percentage, and no lifetime total (nothing reads
// one).
//
// **THE TOP OF THE TABLE** (step 30's ruling 5, decided without the owner):
// `xpToNext` is `null` there — there is no next level — and `xp` is `0`. XP
// earned at the top is earned into nothing: the bar is full and stays full.
// `null` rather than a sentinel number, because `0` or `Infinity` would be a
// value a view could divide by.

/** §9.7's model: where a player stands. Whole numbers, the server's. */
export interface PlayerProgress {
  /** The badge. 1 is a new player. */
  readonly level: number;
  /** Progress INTO the current level, `0 ≤ xp < xpToNext`. `0` at the top. */
  readonly xp: number;
  /** What this level requires to reach the next; `null` at the top of the table. */
  readonly xpToNext: number | null;
}

/**
 * A level was crossed in this round (§9.7). One event per round however many
 * levels a single spin's XP crossed: `{ from: 4, to: 7 }`.
 *
 * **A KERNEL EVENT, NOT A GAME'S** (ARCHITECTURE §9.7 as corrected at the
 * maintenance pass after step 29). The level is the platform's and spans every
 * slot, so the platform appends this event to every slot's payload, and the
 * client plays it with a second `case` beside `lineWin`. §12.4's registry, which
 * routes events the kernel does NOT recognise to a game, still has no case.
 */
export interface LevelUpEvent {
  readonly type: 'levelUp';
  readonly from: number;
  readonly to: number;
}

/**
 * Every event a `SpinResult` can carry. The slot service produces `lineWin`s
 * (`SlotSpinOutcome.events` stays `LineWinEvent[]`); the platform appends the
 * `levelUp`. Discriminated on `type`.
 */
export type ResultEvent = LineWinEvent | LevelUpEvent;

// ---------------------------------------------------------------------------
// `GamesListResponse` — GET /games
// ---------------------------------------------------------------------------
//
// The lobby's catalog.
//
// ```ts
// {
//   schemaVersion: 1,
//   games: [ { id: "synth-run", name: "Synth Run" } ],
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
// { type: "lineWin", line: 11, symbol: "Q", count: 4, mult: 0.5,
//   cells: [[0,1],[1,2],[2,1],[3,0]],    // [reel, row]
//   win: 50000 }                          // 0.5 × 100,000 (step 86's spin; see below)
// ```
//
// **The example was replaced by the maintenance pass after step 14.** It used to
// copy ARCHITECTURE §12.2's, which read `line: 7` with `cells: [[0,1],[1,1],
// [2,1]]` — three MIDDLE-row cells, which is the shape of line 1, not line 7,
// under any reading. §12.2 has been corrected and this copy with it. The event
// above is real: it is line 11 (`[1,2,1,0,1]`) of the spin at stops
// `[8,2,13,0,9]`, bet 100,000, reading `Q WILD WILD WILD K` — a run of four with
// three wilds substituting, paying a DECIMAL multiplier (step 85). (Step 86
// retuned the strips and pays; at step 83 this was line 8 of `[12,21,2,10,4]`,
// `PIC1 PIC1 WILD PIC2 PIC2`, 5 × the bet; before that line 13 of
// `[25,23,26,19,18]`, `PIC3 WILD WILD A PIC3`, also 5 ×.) It is asserted in
// `packages/math-engine/test/realData.test.ts`, which is why this comment can
// be trusted: **there is a test behind it.**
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
   * STEP 85 (the owner's Q36 b): it may be a DECIMAL, 0.1 meaning a tenth of
   * the total bet. Until step 85 it was always a whole number, which made `win`
   * exact with no rounding; now `win` is the product rounded (below).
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
  /**
   * `mult × totalBet` ROUNDED TO THE NEAREST WHOLE COIN (step 85, the owner's
   * Q39 b). Always a whole number of coins. The rounding only removes float
   * error (2.3 × 100,000 = 229,999.99999999997 in JavaScript): the validator's
   * C2 checks every pay × every bet level is already whole. Until step 85:
   * "Exact — no rounding rule exists (§8.5)".
   */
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
//   gameId: "synth-run",
//   grid: { reels: 5, rows: 3 },
//   reelset: { base: [ ["PIC2","A", …], … ] },   ← step 86's strips (reel 1 began "A","K" at step 83, "PIC3","PIC2" before)
//   paylines: [[1,1,1,1,1], [0,0,0,0,0], … ],
//   paytable: { PIC1: { "3":0.1, "4":3, "5":8 }, … },   ← step 86 (5 / 12 / 50 at step 83; 8 / 20 / 50 before)
//   symbols:  ["PIC1", …, "WILD"],
//   betLevels: [100000, 200000, 300000, 500000, 750000, 1000000, 2000000, 3000000, 5000000, 10000000],
//   defaultLevel: 0,            ← step 82, the owner's ladder of 2026-12-13 (was the six-rung 1000 … 2000000, default 2)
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

/** `paytable[symbol][count]` — the full line win as a multiplier of total bet (§8.5); a decimal since step 85. */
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
   * A FLAT LIST OF IDS, exactly as §12.1 specifies. **Until step 64 this note
   * read:** "`symbols.json`'s `pays` and `substitutes` flags are deliberately
   * NOT sent. §12.3: the presentation never opens the maths, and the client
   * does not evaluate, so it has no use for knowing which symbol substitutes.
   * The server-side evaluator reads `symbols.json` directly and needs nothing
   * from this payload."
   *
   * **WHAT CHANGED, AND WHY (step 64, the owner's ruling R3, 2026-12-03).** The
   * `substitutes` flag now IS sent, as `wilds` below, because a reader appeared
   * that the old reasoning did not foresee: the PAYTABLE's RULES page, which
   * must say which symbol is wild without anybody writing it by hand. That page
   * is an INFORMATION screen, not the win presentation §12.3 keeps away from
   * the maths, and it scores nothing. `pays` is still not sent: a symbol pays
   * exactly when it has a `paytable` row, which the client already receives.
   * The evaluator is unchanged and still reads `symbols.json` itself.
   */
  readonly symbols: readonly string[];
  /**
   * STEP 64. The ids whose `substitutes` is true in `symbols.json` — `['WILD']`
   * in Synth Run. For the paytable's RULES page ONLY (what substitutes, and from
   * the rest of this payload, that it pays nothing alone and which reels it is
   * on). The evaluator does not read it: it reads `symbols.json` itself, on the
   * slot service's side of the boundary.
   *
   * **AN OLDER SLOT SERVICE SENDS NO `wilds`.** The platform forwards the
   * definition as it came, so a client must treat an absent field as "the
   * server named no wild" (the RULES page then shows no wild section) and never
   * fail on it.
   */
  readonly wilds: readonly string[];
  /** Whole coins (§9.1), ascending. Total bets, not per-line bets. */
  readonly betLevels: readonly number[];
  /** An INDEX into `betLevels`, not a coin amount. */
  readonly defaultLevel: number;
  /**
   * STEP 30. The PLAYER level each bet level opens at — one per entry of
   * `betLevels`, the same length, from `betLevels.json` (the gate lives on the
   * ladder, step 30's ruling 3). `minPlayerLevels[defaultLevel]` is always 1
   * (the validator's B6), so a brand-new player can use their own default bet.
   *
   * **THE CLIENT PREDICTS THE GATE WITH THIS; THE PLATFORM ENFORCES IT** (ruling
   * 4, §7.5's rule applied to gating). The stepper will not step onto a locked
   * level, and a request for one is refused 403 by the platform whatever the
   * client did — see `SlotSpinOutcome.minPlayerLevel`.
   */
  readonly minPlayerLevels: readonly number[];
  /**
   * STEP 95 (ARCHITECTURE §19.4). A game's OWN definition data, for that game's own
   * client code: opaque to the platform, which forwards it with the rest of the
   * config, and to the kernel. Absent for a game with none (Synth Run, whose config
   * is byte for byte what it was).
   */
  readonly gameData?: unknown;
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

// ---------------------------------------------------------------------------
// THE SPIN — five shapes, one per LEG of the round (step 14)
// ---------------------------------------------------------------------------
//
// ARCHITECTURE §12.2 documents ONE object, `SpinResult`. Step 14 discovered that
// a round crosses four boundaries, and the types below are that discovery
// written down rather than one type reused in four places where it fits three:
//
//   browser → platform     `SpinRequest`        what the player asked for
//   platform → slot svc    `SlotSpinRequest`    what the maths is asked to do
//   slot svc → platform    `SlotSpinOutcome`    the roll, the score, the seed
//   platform → browser     `SpinResult`         §12.2 in full, both balances
//   platform → browser     `RoundStateResponse` §7.6's recovery answer
//
// Same argument that split `SlotDefinition` from `SlotConfig` at step 11: the
// slot service touches no player data (§5.2), so it can neither produce nor
// consume a balance, and a single type carrying `balance` through all four legs
// would be a type that is wrong on two of them. Naming each leg makes the field
// that is MISSING on each leg visible, which is where the architecture actually
// lives.
//
// **`SlotSpinRequest` and `SlotSpinOutcome` are SERVER-TO-SERVER and the client
// imports neither.** They are here for the same reason `SlotDefinition` is:
// both ends of a wire must not hold private copies of its shape. That the wire
// happens to have no browser on it does not make a disagreement between its two
// ends any less of a bug.

/**
 * The version every payload carries — **including, from step 14, every REQUEST
 * body.**
 *
 * §12.0 states the rule for responses ("adding versioning to a contract that
 * already has live consumers is the genuinely miserable kind of change, so it
 * goes on before there are any consumers at all"). `SpinRequest` is the first
 * request BODY this project has ever had, so it is the first moment that rule
 * can be applied in the other direction, and the argument is symmetrical: an
 * old client sending a field a new server reads differently is exactly as bad
 * as the reverse. It costs one integer and one `curl` field.
 *
 * Both receivers CHECK it and refuse a mismatch with a 400 naming both numbers.
 */

// ---------------------------------------------------------------------------
// `SpinRequest` — browser → platform, `POST /slot/:gameId/spin`
// ---------------------------------------------------------------------------
//
// ```ts
// { schemaVersion: 1, clientRoundId: "8f2c…", betLevel: 2 }
// ```

export interface SpinRequest {
  /** See `SessionOpenResponse.schemaVersion` for why this is `number`. */
  readonly schemaVersion: number;
  /**
   * The CLIENT's id for this round, one per press of spin (§7.4).
   *
   * **This one field is what stands between the player and a double debit.**
   * The client cannot tell a lost request from a lost reply (§7.5), so its only
   * safe move is to send the same request again — and the only thing that makes
   * that safe is that the server recognises the id and returns the result it
   * already computed instead of spinning a second time.
   *
   * **It is scoped to the PLAYER (step 29; to the session before), not
   * global.** It is generated by a client this server does not control, so
   * nothing makes it unique across players. Were it global, one player
   * replaying another's id would be handed that other player's `SpinResult` —
   * which carries THEIR balance — and would silently not spin. See
   * `services/platform/src/slot/spinProxy.ts`.
   *
   * **Why the player and no longer the session.** The wallet is the player's
   * now, and a player has many sessions over time (every RECONNECT is a new
   * one). Keyed by session, the same id sent from a player's NEW session would
   * be a new round charged to the SAME wallet: the double debit this field
   * exists to prevent. Keyed by player, it is the replay.
   *
   * **The READ (`RoundStateResponse`) is scoped the same way** — the player AND
   * the id. Step 27 widened it to "whoever holds the id" because there was no
   * account behind a session; step 29 narrowed it back (debt 73).
   */
  readonly clientRoundId: string;
  /**
   * An INDEX into `SlotDefinition.betLevels`, never an amount of coins.
   *
   * §7.1's `SpinSource.requestSpin(betLevel, clientRoundId)` is typed this way,
   * and the reason is §9.4: the server decides money. A request naming an
   * AMOUNT would be a client stating what its spin costs, and the server would
   * have to either trust it or check it against the ladder — at which point it
   * has done the index lookup anyway, having first accepted a number it did not
   * need. The index is the smallest thing that cannot be a wrong price.
   */
  readonly betLevel: number;
  /**
   * §8.7's dev-only reproducer: five offsets, one per reel, used INSTEAD of
   * rolling.
   *
   * **A caller who can force offsets can force a jackpot.** It is therefore
   * gated OFF by default on the slot service — the only process that could act
   * on it — and a request carrying it while the gate is shut is REFUSED with a
   * 400, not quietly ignored. See `games/synth-run/service/src/config.ts`.
   */
  readonly forcedOffsets?: readonly number[] | null;
}

// ---------------------------------------------------------------------------
// `SlotSpinRequest` — platform → slot service, `POST /slot/:gameId/spin`
// ---------------------------------------------------------------------------
//
// ```ts
// { schemaVersion: 1, betLevel: 2 }
// ```
//
// **What is NOT here is the whole point: no session, no balance, no round id.**
// §5.2 — the slot service "holds no state, has no memory of the previous spin,
// and touches no player data." It is handed a bet level and it hands back a
// spin. It cannot know, and must not be told, whose spin it is.
//
// **And no maths either.** §7.4's sequence diagram labels this leg
// `spin { reelset, paytable, paylines, totalBet }`, which would have the
// platform send the game's maths — but §5's own diagram says
// `M -.->|read at load| S`, step 11 built exactly that, and `eslint.config.js`
// denies every `.ts` file in the repository any path into `games/`, so the
// platform physically cannot read a math folder. The two statements cannot both
// be honoured; the read-at-load one is structural and the sequence label is a
// sketch. Recorded as debt for the owner in `docs/steps/14-slot-service-spin.md`.

export interface SlotSpinRequest {
  readonly schemaVersion: number;
  /** An index into this game's `betLevels`. The slot service resolves the coins. */
  readonly betLevel: number;
  /** §8.7. Refused unless the slot service's debug gate is open. */
  readonly forcedOffsets?: readonly number[] | null;
  /**
   * STEP 89 (ARCHITECTURE §19.4). `true`: the platform takes no bet for this
   * round, which is played at the bet the service itself locked (`betLevel` is
   * then that locked level). SENT ONLY WHEN TRUE, so a request for a game that
   * never declares a free round, Synth Run, is byte for byte what it was.
   */
  readonly free?: boolean;
  /**
   * STEP 89 (§19.4). The game's own state, exactly as its slot service last
   * returned it, handed back unchanged. The platform never reads it. SENT ONLY
   * WHEN THE PLAYER HAS ONE in this game, so Synth Run never receives it.
   */
  readonly state?: unknown;
}

// ---------------------------------------------------------------------------
// `NextRound` — the money facts about the NEXT round (step 89, ARCHITECTURE §19.2)
// ---------------------------------------------------------------------------
//
// Generic on purpose: no game and no feature is named. A game's slot service
// DECLARES it with each outcome; the platform stores it, believes it only about
// money it can check (a level that is a whole index, a bet of whole coins above
// 0), and enforces it on the next spin: a free round takes no debit, at the
// LOCKED bet whatever the client sends (the owner's A77-3). The kernel reads it
// the way it reads a balance (§19.6, step 90 keeps it for the game's code).

/** The next round is PAID (the default, and Synth Run's only kind), or FREE at a locked bet. */
export type NextRound =
  | { readonly kind: 'paid' }
  | {
      readonly kind: 'free';
      /** The LOCKED bet level: an index into the game's betLevels. */
      readonly betLevel: number;
      /** The LOCKED total bet in whole coins (§9.1); what the free round is played at, and never debited. */
      readonly totalBet: number;
    };

/** "No state, next round paid": what a player with no row in a game has, and what Synth Run always answers. */
export const NEXT_ROUND_PAID: NextRound = Object.freeze({ kind: 'paid' as const });

// ---------------------------------------------------------------------------
// `SlotStateResponse` — platform → browser, `GET /slot/:gameId/state` · frame `slot.state`
// ---------------------------------------------------------------------------
//
// STEP 89 (§19.2). Asked when the client ENTERS a game (S3; the owner's Q4
// "further" and Q18 b: entering a slot from the lobby, which a broken connection
// returns to). A plain read of the player's row in this game: it never calls the
// slot service, so it answers even while a Lambda is down. For a game in which the
// player has no row (Synth Run, always): `{ state: null, nextRound: { kind: 'paid' } }`.
// Refusals: 401 for no session or an unknown one (`account_deleted` when that is
// why), 404 for a game this platform has no slot service for.

export interface SlotStateResponse {
  readonly schemaVersion: number;
  readonly gameId: string;
  /** The game's own state, exactly as its slot service wrote it; `null` when it has none. The platform never reads it. */
  readonly state: unknown;
  readonly nextRound: NextRound;
}

// ---------------------------------------------------------------------------
// `SlotSpinOutcome` — slot service → platform
// ---------------------------------------------------------------------------
//
// ```ts
// { schemaVersion: 1, gameId: "synth-run", betLevel: 0, totalBet: 100000,
//   reelStops: [8,2,13,0,9], totalWin: 5330000, events: [ … ],     ← step 86 (was [12,21,2,10,4], 11000000)
//   seed: "9f1c…", forced: false }
// ```
//
// (Step 82: the owner's ladder made the default bet 100,000 at index 0. This
// example read `betLevel: 2, totalBet: 20000` and `totalWin: 340000`, which was
// the three-straight-line subtotal; the real fifty-line total of these stops is
// 47 × the bet, 940,000 then and 4,700,000 at step 82. Step 83 tuned the strips
// and pays, so the example is now the stops [12,21,2,10,4], 110 × the bet, which
// realData.test.ts asserts.)
//
// **`totalBet` travels BACK, not forward.** The platform debits the bet, and it
// does not hold the bet ladder — that is `games/synth-run/math/betLevels.json`,
// on the far side of §5.2's boundary. So the amount a spin costs is an answer
// the maths gives, not a number the platform computes. That is also why the
// debit happens after this response rather than before the request: see
// `services/platform/src/slot/spinProxy.ts`, which states the whole ordering
// argument and what is preserved from §7.4 exactly (everything that matters:
// the round is settled before the reply is sent).

export interface SlotSpinOutcome {
  readonly schemaVersion: number;
  /** Which game actually answered. The platform compares it, as it does for the config. */
  readonly gameId: string;
  /** Echoed back, so the platform never has to remember what it asked for. */
  readonly betLevel: number;
  /** What that level costs, in whole coins (§9.1). The maths is the authority. */
  readonly totalBet: number;
  /**
   * STEP 30. The player level this bet level opens at — `minPlayerLevels
   * [betLevel]`, travelling BACK for `totalBet`'s reason: the ladder (and its
   * gate) is this service's file, and the platform cannot read it.
   *
   * **WHY THE GATE IS ENFORCED BY THE PLATFORM AND NOT HERE.** The slot service
   * "touches no player data" (§5.2) and does not know who is spinning, let
   * alone their level; the platform holds the level and does not hold the
   * ladder. So the maths states the gate and the platform applies it, inside the
   * round's settlement where the player's level is read under a lock — the same
   * division of labour as the price itself. A refused round is released like a
   * 402: nothing is written and nothing is debited.
   */
  readonly minPlayerLevel: number;
  /** Five offsets. **This array is the entire spin** (§8.2). */
  readonly reelStops: readonly number[];
  /** The winning lines added up (§8.3), exact whole coins. */
  readonly totalWin: number;
  /** One per winning line, in payline order — line 1 first (§12.2). */
  readonly events: readonly LineWinEvent[];
  /**
   * The seed the offsets were rolled from — §8.6's "every round records the
   * seed it used" — or `null` when the offsets were FORCED and nothing was
   * rolled.
   *
   * `null` rather than a fabricated seed, because a seed that does not
   * reproduce its own round is worse than no seed: it is a record that lies
   * when somebody finally replays it.
   */
  readonly seed: string | null;
  /** True when §8.7's forced offsets were used. The round record keeps it. */
  readonly forced: boolean;
  /**
   * STEP 89 (§19.4). The game's NEW state after this round; `null` or absent =
   * none. Opaque to the platform, which stores it with the round in one
   * transaction and hands it back on the player's next spin in this game. A
   * service that sends neither this nor `next` (Synth Run's live Lambda, the
   * owner's A77-8) means "no state, next round paid".
   */
  readonly state?: unknown;
  /** STEP 89 (§19.4). The money facts about the NEXT round; absent = `{ kind: 'paid' }`. */
  readonly next?: NextRound;
}

// ---------------------------------------------------------------------------
// `SpinResult` — platform → browser. ARCHITECTURE §12.2 in full.
// ---------------------------------------------------------------------------
//
// ```ts
// { schemaVersion: 1, roundId: "r_…", reelStops: [8,2,13,0,9], totalWin: 5330000,
//   balanceAfterBet: 51180000, balance: 56510000, events: [ … ] }
// (step 86: was `reelStops: [12,21,2,10,4], totalWin: 11000000, balance: 62180000`)
// (step 83: was `reelStops: [5,4,7,6,2], totalWin: 1200000, balance: 52380000`,
// a pairing no strips ever paid; now realData.test.ts's spin at bet 100,000)
// ```
//
// **Two balances, and why** (§12.2): the client already predicted
// `balanceAfterBet` when the player pressed spin (§7.5). When the result
// arrives it SNAPS to the server's value — normally invisible, because the two
// are identical — and then rolls up to `balance` during Stage A. So the client
// displays two authoritative numbers in sequence and performs **no arithmetic
// on money at all.**
//
// `balanceAfterBet` is a reconciliation point, not failure handling. In part 1
// it can never differ: one session, one wallet, one place spending money. It
// earns its keep in part 2, when a persisted profile means a balance can change
// between spins for reasons this client did not cause.

export interface SpinResult {
  readonly schemaVersion: number;
  /**
   * The SERVER's id for this round. Not the client's.
   *
   * The client's `clientRoundId` is the idempotency key and is scoped to one
   * player (step 29); this is the platform's own handle, unique across the service, and
   * it is what a log line or a support question quotes. Two ids for one round
   * looks redundant and is not: one is chosen by a party that may repeat
   * itself, the other by the party that keeps the ledger.
   *
   * §12.2's example reads `"r_01J…"`, which is ULID-shaped. It is a `crypto.
   * randomUUID()` here — same reasoning as `sessionId`: opaque, costs no
   * dependency, and deliberately not ordered, so nothing downstream can start
   * counting rounds by reading one.
   */
  readonly roundId: string;
  /** Five offsets, one per reel (§8.2). The client renders the grid from these. */
  readonly reelStops: readonly number[];
  /** Exact whole coins. `0` on a losing spin — the field is always present. */
  readonly totalWin: number;
  /** After the bet was taken and before the win was paid. The reconciliation point. */
  readonly balanceAfterBet: number;
  /** After the bet AND the win. The number the top bar ends on. */
  readonly balance: number;
  /**
   * An ordered list of things that happened. Empty on a losing spin that
   * crossed no level. The `lineWin`s first, in payline order (the slot
   * service's); then at most one `levelUp` (step 30, the platform's).
   */
  readonly events: readonly ResultEvent[];
  /**
   * STEP 30. The XP this spin earned: `totalBet`, one for one (the owner's
   * answer). The platform's number — the client never computes it (§9.7).
   * Earned on every settled spin, win or lose; at the top of the table it is
   * earned into nothing (`progress` stays full).
   */
  readonly xpGained: number;
  /** STEP 30. Where the player stands AFTER this spin's XP — §9.7's three numbers. */
  readonly progress: PlayerProgress;
  /**
   * STEP 89 (§19.4). `true` when this round took no bet (`balanceAfterBet` then
   * equals the balance before it, and `xpGained` is 0: XP is coins staked, D17).
   *
   * **OPTIONAL IN THE TYPE, ALWAYS SENT BY A STEP-89 PLATFORM.** §19.4 wrote the
   * three fields "REQUIRED in the type"; the owner's run instruction for steps
   * 87–90 says every addition is optional, and the code agrees with him: a
   * round settled BEFORE step 89 is replayed byte for byte from its stored text
   * (recovery, §19.5), and that text has none of the three, so a required type
   * would lie about real payloads. A reader treats absence as `false` / `null` /
   * paid (D64-2). SCHEMA_VERSION is not raised.
   */
  readonly free?: boolean;
  /** STEP 89. The game's state after this round, for the game's own client code; `null` = none. */
  readonly state?: unknown;
  /** STEP 89. The money facts about the next round (the kernel reads it, §19.6); absent = paid. */
  readonly nextRound?: NextRound;
}

// ---------------------------------------------------------------------------
// `RoundStateResponse` — platform → browser, `GET /round?clientRoundId=`
// ---------------------------------------------------------------------------
//
// §7.6's recovery question, answered. Step 23 is the step that ASKS it; the
// endpoint exists at step 14 because the round record it reads is built here,
// and an endpoint written next to the thing it reports is an endpoint that
// cannot report a field the record does not keep.
//
// §7.6 names two answers, `SETTLED` and `UNKNOWN`. **There are three**, because
// §7.4's own lifecycle is `OPEN → SETTLED` and a process that dies between the
// two leaves an `OPEN` round on disk. Reporting that as `UNKNOWN` would be a
// lie in the one case the whole recovery flow exists for — the client would
// snap its reels back and show a balance for a round that may yet settle.
// Step 23 decides what the client DOES with `OPEN`; this contract only refuses
// to hide it.
//
// **Another session's `clientRoundId` answered `UNKNOWN` until step 27, and that
// was reversed on measurement.** A socket drop releases the session (step 26),
// so the RECONNECT's new session is the only one left to ask — and `UNKNOWN`
// ("it never reached the server") was FALSE for a round that had settled and
// paid 940,000 (step 27's report (a)). Step 27 answered on the id alone.
//
// **Step 29 scoped it to the PLAYER and the id** (debt 73). Every session of a
// player finds that player's rounds — which is all a RECONNECT needs — and
// another player's id is `UNKNOWN`. And because the round settled into the
// PLAYER's wallet, its two balances are this player's money: step 27's
// `sameSession` flag ("these balances are a closed wallet's") was removed with
// the reason for it.

export interface RoundStateSettled {
  readonly schemaVersion: number;
  readonly state: 'SETTLED';
  readonly clientRoundId: string;
  readonly roundId: string;
  /** The stored result, byte-for-byte what was sent the first time. */
  readonly result: SpinResult;
  /** The player's CURRENT balance, which later rounds may have moved past `result.balance`. */
  readonly balance: number;
}

export interface RoundStateOpen {
  readonly schemaVersion: number;
  readonly state: 'OPEN';
  readonly clientRoundId: string;
  readonly roundId: string;
  readonly balance: number;
}

export interface RoundStateUnknown {
  readonly schemaVersion: number;
  readonly state: 'UNKNOWN';
  readonly clientRoundId: string;
  readonly balance: number;
}

/** §7.6's answer. Discriminated on `state`, so a client cannot read a field a state does not have. */
export type RoundStateResponse = RoundStateSettled | RoundStateOpen | RoundStateUnknown;

// ---------------------------------------------------------------------------
// `BalanceResponse` — platform → browser, `GET /balance` (step 22)
// ---------------------------------------------------------------------------
//
// ```ts
// { schemaVersion: 1, balance: 49980000 }
// ```
//
// §7.5's question, and ONLY that question: *what is this session's balance?*
// The client asks it when a spin request fails, because by then it has already
// shown a PREDICTION (the balance minus the bet, on the press) and a failed
// request leaves it showing a number nobody has confirmed. "Revert to the
// pre-spin balance" is a guess that is wrong exactly when the round DID happen
// and only the reply was lost; asking is never wrong.
//
// **IT IS NOT `RoundStateResponse`, and the difference is the point.** That one
// answers what a ROUND did (§7.6, step 23's recovery) and needs a round id to
// ask. This one names no round: it is the wallet, read. It did not exist before
// step 22 because nothing had ever needed to ask — until the optimistic debit,
// a failed spin left the displayed balance untouched and therefore right.
//
// The field is named `balance` for the reason `SessionOpenResponse`'s is: it is
// the same number, the server's, and the client performs no arithmetic on it.

export interface BalanceResponse {
  /** See `SessionOpenResponse.schemaVersion` for why this is `number`. */
  readonly schemaVersion: number;
  /** Whole coins (§9.1). The wallet as it stands at the moment of asking. */
  readonly balance: number;
}

// ---------------------------------------------------------------------------
// THE SOCKET ENVELOPE — browser ⇄ platform, over §7.1's one site-wide socket (step 25)
// ---------------------------------------------------------------------------
//
// ```ts
// → { id: 7, type: 'slot.spin', payload: { gameId: 'synth-run', schemaVersion: 1, clientRoundId: '…', betLevel: 2 } }
// ← { id: 7, type: 'slot.spin', status: 200, payload: { …SpinResult… } }
// ```
//
// **THE SAME SEVEN QUESTIONS THE HTTP ROUTES ASK, WITH THE SAME PAYLOADS** (six
// until step 31 added `player.name`). One
// frame type per route, and no new ones: a socket that could ask something HTTP
// cannot would be a second API, and the two transports could no longer be
// compared. A reply's `payload` is, byte for byte, the body the HTTP route sends
// for the same outcome — including `{ error, hint }` on a refusal — and its
// `status` is the HTTP status that route would have used. That is what lets the
// client's `net` line read the same whichever transport is mounted, and what
// lets `curl` still reproduce anything the socket did.
//
// **WHAT THE URL AND THE HEADER USED TO CARRY:**
//   - the path's `:gameId` and the query's `clientRoundId` move into `payload`;
//   - the `x-session-id` header DISAPPEARS. A session is a property of the
//     CONNECTION, not of the call (step 15's prediction): the `session.open`
//     frame opens one and binds it to the socket it arrived on, and every later
//     frame on that socket is that session's.
//
// **REQUEST/RESPONSE ONLY. NOTHING IS PUSHED.** Every frame the server sends is
// a reply to a frame the client sent, carrying that frame's `id`. A pushed
// balance, a heartbeat and a resume are rows 26 and 27; the moment one exists,
// something above the seam has to learn to receive it.
//
// **`id` DECIDES, NEVER ARRIVAL ORDER.** The client numbers its requests per
// connection; the server copies the number onto the reply and promises nothing
// about order. Replies arrive in whatever order their work finishes.

/** Where the platform listens for the socket. One path, beside the HTTP routes on the same port. */
export const SOCKET_PATH = '/socket';

/** The eight questions — one per HTTP route, named in §12.0 / §12.1 / §12.2 / §7.5 / §7.6, step 31's name and step 47's delete. */
export interface SocketRequestPayloads {
  /** `POST /session/open`. Binds the new session to this connection. Step 29: the player the browser kept. */
  readonly 'session.open': SessionOpenRequest;
  /** `GET /games`. Needs no session, exactly as over HTTP. */
  readonly games: Readonly<Record<string, never>>;
  /** `GET /slot/:gameId/config`. */
  readonly 'slot.config': { readonly gameId: string };
  /** STEP 89 (§19.2): `GET /slot/:gameId/state`. Answered with a `SlotStateResponse`. */
  readonly 'slot.state': { readonly gameId: string };
  /** `POST /slot/:gameId/spin` — the `SpinRequest` body unchanged, plus the path's `gameId`. */
  readonly 'slot.spin': SpinRequest & { readonly gameId: string };
  /** `GET /round?clientRoundId=`. */
  readonly round: { readonly clientRoundId: string };
  /** `GET /balance`. */
  readonly balance: Readonly<Record<string, never>>;
  /** `POST /player/name` (step 31). The session's PLAYER takes this name, or the request is refused 400. */
  readonly 'player.name': PlayerNameRequest;
  /** `POST /player/delete` (step 47). The session's PLAYER is retired, or the request is refused 409. */
  readonly 'player.delete': PlayerDeleteRequest;
  /** `POST /player/avatar` (step 53). The session's PLAYER takes this avatar, or the request is refused 400. */
  readonly 'player.avatar': PlayerAvatarRequest;
  /** `GET /player` (step 53). The session's player as stored now. */
  readonly player: Readonly<Record<string, never>>;
}

export type SocketRequestType = keyof SocketRequestPayloads;

/** A request frame. `id` is the client's, unique per connection. */
export interface SocketRequest<T extends SocketRequestType = SocketRequestType> {
  readonly id: number;
  readonly type: T;
  readonly payload: SocketRequestPayloads[T];
}

/**
 * A reply frame: the request's own `id` and `type`, the HTTP status the route
 * would have answered with, and the route's body as `payload`.
 *
 * `id` is `null` only when the frame being answered had no readable id (it was
 * not JSON, or not an envelope) — that reply can correlate with nothing, and the
 * client logs and drops it.
 */
export interface SocketReply {
  readonly id: number | null;
  readonly type: string;
  readonly status: number;
  /** 2xx: the route's response body. Anything else: a `SocketError`. */
  readonly payload: unknown;
}

/** The error shape — the same `{ error, hint }` every HTTP refusal already carries. */
export interface SocketError {
  readonly error: string;
  readonly hint?: string;
}

// ---------------------------------------------------------------------------
// LIVENESS — the control messages and the close code (step 26, ARCHITECTURE §7.2)
// ---------------------------------------------------------------------------
//
// ```ts
// server → { t: 'ping' }                    every PING_INTERVAL_MS (15 s)
// client → { t: 'pong' }                    immediately, automatically
// client → { t: 'input', kind: 'tap' }      a genuine player gesture — resets the idle timer
// ```
//
// **NOT ENVELOPES.** A request frame has an `id` and gets a reply; these have
// neither. `t` is the discriminator, and a frame with `t` is never looked up in
// the pending map. Ping is the ONLY thing the server sends that nobody asked
// for — §7.2's heartbeat, the one push step 26 allows.
//
// **WHY `input` EXISTS.** §7.2's idle timer is the SERVER's ("the server closes
// the session with a distinct code"), and its rule is that only genuine player
// input resets it. The server cannot see most of that input — a bet press, a
// STOP, a tap that changes nothing never become a request — and it cannot tell
// a spin the player pressed from one autoplay pressed (ruling 4: autoplay must
// NOT reset it). So the client's input layer says so, one message per gesture,
// and nothing else resets the timer: not pongs, not frames, not spins.

/** The idle timeout's close code: the client says SESSION EXPIRED rather than CONNECTION LOST. */
export const CLOSE_IDLE_EXPIRED = 4001;

/**
 * STEP 47. The player's account was deleted from ANOTHER tab or window, so this
 * connection's session was released with it. The client treats it as any close
 * that is not `CLOSE_IDLE_EXPIRED` — CONNECTION LOST, one tap to reconnect — and
 * that reconnect opens a session for whatever player id the browser then holds:
 * the deleted one (now unknown, so a NEW guest), or the one a START A NEW GAME in
 * the other tab already kept. Named so the server's log and a reader can tell it
 * from a network drop; no client code branches on it.
 */
export const CLOSE_ACCOUNT_DELETED = 4002;

/**
 * STEP 62 (debt 122). The platform process is SHUTTING DOWN — a redeploy, a
 * restart — and closed this connection on purpose, after answering whatever it
 * was still working on. Reason "server restarting". It is the platform's doing,
 * not the player's, so a client that knows this code RECONNECTS BY ITSELF (with
 * backoff, for a bounded window) instead of asking for a tap; the same is done
 * for an abnormal close (1006: no close frame — a killed process, an older
 * platform). A client that predates this code treats it as any other close:
 * CONNECTION LOST, one tap to reconnect — which is why adding it is safe in
 * either deployment order.
 */
export const CLOSE_SERVER_RESTART = 4003;

/** Which gesture reset the idle timer — for the log line, not for a decision. */
export type InputKind = 'tap' | 'hold' | 'bet' | 'enter' | 'continue';

/** The three control messages. See above. */
export type SocketControl =
  | { readonly t: 'ping' }
  | { readonly t: 'pong' }
  | { readonly t: 'input'; readonly kind: InputKind };

// ---------------------------------------------------------------------------
// THE PLAYER's NAME — `POST /player/name` · frame `player.name` (step 31)
// ---------------------------------------------------------------------------
//
// ```ts
// → { schemaVersion: 1, name: "Synth Hunter" }
// ← { schemaVersion: 1, name: "Synth Hunter", playerNumber: 1024 }   200 (the number: step 46)
// ← { error, hint }                                      400 — refused, nothing stored
// ```
//
// **THE FIRST STRING IN THE PROJECT THAT A PLAYER TYPES.** Every other string
// that crosses a wire was written by this code or by a designer. So the rule
// for what a name may be lives HERE, in the one package both sides import —
// the client runs it to PREDICT a refusal before sending (§7.5's discipline,
// applied to text), and the platform runs it to ENFORCE one (and the database
// refuses the same things a third time, `004_names.sql`). One rule, three
// places that apply it, no place that restates it.
//
// **WHAT IS DELIBERATELY NOT A RULE** (step 31's brief): uniqueness (two
// players may share a name; the id is the identity), a profanity list, and case
// (kept as typed). Each is a guess until a second case asks for it.
//
// **STEP 46 ADDED ONE RULE, ON THE OWNER'S RULING:** no chosen name may start
// with "guest" in any capitals, because `GUEST1024` is what the platform calls
// player 1,024 until they choose. Names chosen before the rule are left as they are.

/** At most this many characters (code points, after trimming). Step 31, decided without the owner. */
export const PLAYER_NAME_MAX = 16;

/** `POST /player/name`'s body · the `player.name` frame's payload. */
export interface PlayerNameRequest {
  readonly schemaVersion: number;
  /** What the player typed. Checked by `checkPlayerName` on both sides. */
  readonly name: string;
}

/** The name as stored — trimmed. The client shows THIS, not what it sent. */
export interface PlayerNameResponse {
  readonly schemaVersion: number;
  readonly name: string;
  /** STEP 46. The same player's public number, as in `SessionOpenResponse.playerNumber`. */
  readonly playerNumber: number;
}

// ---------------------------------------------------------------------------
// DELETE ACCOUNT — `POST /player/delete` · frame `player.delete` (step 47)
// ---------------------------------------------------------------------------
//
// ```ts
// → { schemaVersion: 1 }
// ← { schemaVersion: 1, deleted: true, playerNumber: 1024 }   200 — retired
// ← { error, hint }                                            409 — a round of this player's is unfinished; nothing changed
// ← { error, hint }                                            401 — no session, or it has ended
// ```
//
// **THE PLATFORM RETIRES THE ACCOUNT; IT DOES NOT ERASE IT** (the owner's
// ruling). The player row is marked deleted, with the moment, and every session
// of the player ends. The chosen name, the number, every round and every ledger
// row STAY: money that moved is history, and history is not deleted. From then
// on the platform treats the player's secret key as unknown, so the browser that
// kept it becomes a NEW guest next time — and the number is never handed out
// again (step 46's sequence only moves forward).
//
// **REFUSED (409) WHILE A ROUND OF THIS PLAYER IS UNFINISHED,** from any tab:
// a spin the platform is still settling would otherwise land in an account
// that no longer exists. The player tries again once the reels have landed.

/**
 * STEP 49 (debts 131, 133) — WHY A SESSION WAS REFUSED. A 401 for a session that
 * ended because its ACCOUNT WAS DELETED (in another tab, or on another platform
 * process) carries `reason: "account_deleted"`, so the client can say so instead
 * of a generic failure. The socket's twin is the close code `CLOSE_ACCOUNT_DELETED`.
 * Every other refusal has no `reason`, as before.
 */
export const ACCOUNT_DELETED_REASON = 'account_deleted';

/** The body of a refused session (401). `reason` only when the account was deleted. */
export interface SessionRefusalBody {
  readonly error: string;
  readonly hint?: string;
  readonly reason?: typeof ACCOUNT_DELETED_REASON;
}

/** `POST /player/delete`'s body · the `player.delete` frame's payload. Nothing but the version: the session says who. */
export interface PlayerDeleteRequest {
  readonly schemaVersion: number;
}

/** The answer when the account was retired. */
export interface PlayerDeleteResponse {
  readonly schemaVersion: number;
  readonly deleted: true;
  /** The retired player's public number — never handed out again. */
  readonly playerNumber: number;
}

// ---------------------------------------------------------------------------
// THE AVATAR — `POST /player/avatar` · frame `player.avatar`, and THE PROFILE —
// `GET /player` · frame `player` (step 53)
// ---------------------------------------------------------------------------
//
// ```ts
// → { schemaVersion: 1, avatar: 3 }                                   POST /player/avatar
// ← { schemaVersion: 1, avatar: 3, playerNumber: 1024 }               200 — stored
// ← { error, hint }                                                   400 — not 1..8, nothing stored
//
// GET /player
// ← { schemaVersion: 1, name: "Tiger", playerNumber: 1024, avatar: 3 } 200 — the player as stored now
// ```
//
// **A CHOICE, NOT A PICTURE.** The player picks one of `AVATAR_COUNT` pictures
// the platform ships; what is stored is its NUMBER (1..8), never an image or a
// path. `null` is "never chosen": the default picture. The same rule is applied
// in three places, as the name's is: the client predicts (`isAvatar`), the
// platform enforces (`player/avatar.ts`), and the database refuses anything
// else a third time (`008_avatars.sql`'s CHECK).
//
// **WHY A PROFILE READ** (step 53, decided without the owner): the profile panel
// showed what the session opened with, so a choice made in ANOTHER tab never
// reached this one until a reload. The panel now asks `GET /player` each time it
// opens — one read, no money, no push — and shows the answer.

/** How many avatars a player can choose from. Pictures `01` … `08` (the shell's `profile.avatar.0N`). */
export const AVATAR_COUNT = 8;

/** True for an avatar a player may choose: a whole number from 1 to `AVATAR_COUNT`. */
export function isAvatar(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= AVATAR_COUNT;
}

/** `POST /player/avatar`'s body · the `player.avatar` frame's payload. */
export interface PlayerAvatarRequest {
  readonly schemaVersion: number;
  /** 1 to `AVATAR_COUNT`. Anything else is refused 400. */
  readonly avatar: number;
}

/** The avatar as stored. The client shows THIS, not what it sent. */
export interface PlayerAvatarResponse {
  readonly schemaVersion: number;
  readonly avatar: number;
  readonly playerNumber: number;
}

/** `GET /player` · frame `player`: the session's player as stored NOW. */
export interface PlayerProfileResponse {
  readonly schemaVersion: number;
  /** As in `SessionOpenResponse.name`: the chosen name, or the derived `GUEST1024`. */
  readonly name: string;
  readonly playerNumber: number;
  /** As in `SessionOpenResponse.avatar`. */
  readonly avatar: number | null;
}

/**
 * STEP 46. The default name is this and the player number, with no space and
 * no comma: `GUEST1024`. A name a player TYPES may not start with it, in any
 * capitals (`checkPlayerName`'s `reserved`), so a default name always means
 * "this player has not chosen one" and nobody can pass as player 7.
 */
export const GUEST_NAME_PREFIX = 'GUEST';

/** One character the guard refused: where, and which. */
export interface ControlCharacter {
  /** The UTF-16 index in the string, as `String.prototype.indexOf` would report it. */
  readonly index: number;
  /** The code point, e.g. `0x0000`. */
  readonly codePoint: number;
}

/**
 * THE CONTROL-CHARACTER GUARD (debt 16, open since step 14). Every character
 * nobody can SEE, in order: the C0 controls (U+0000–U+001F), DEL (U+007F), the
 * C1 controls (U+0080–U+009F), and the bidirectional embedding, override and
 * isolate controls (U+202A–U+202E, U+2066–U+2069) that can make text read in
 * a different order from the bytes ("Trojan Source").
 *
 * **WHY IT EXISTS.** Step 14 wrote two raw NUL bytes into `spinProxy.ts` where
 * an escape sequence was meant: valid TypeScript, identical behaviour, and
 * invisible to the code, the diff, the typecheck and the lint. Text a person
 * cannot see is text no review can check. That was a SOURCE file; a player's
 * NAME is the same problem arriving from outside, and step 31 is the first
 * caller. The second caller is `tools/control-chars` (`pnpm chars`), which runs
 * this same function over every tracked source file.
 *
 * `allow` lists code points a caller accepts — the source scan allows TAB, LF
 * and CR, which every text file has; the name allows none.
 */
export function controlCharactersIn(text: string, allow: readonly number[] = []): readonly ControlCharacter[] {
  const found: ControlCharacter[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    const control =
      c <= 0x1f || (c >= 0x7f && c <= 0x9f) || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);
    if (control && !allow.includes(c)) found.push({ index: i, codePoint: c });
  }
  return found;
}

/** `U+0000`. How a refusal names the character it refused. */
export function codePointName(codePoint: number): string {
  return `U+${codePoint.toString(16).toUpperCase().padStart(4, '0')}`;
}

/**
 * Is this a name? Checked IN THIS ORDER, and the order is the point:
 *
 *   1. a string at all;
 *   2. **the guard, on the RAW text** — before trimming, so a name that is a
 *      tab or ends in a newline is refused for the character it contains,
 *      rather than having it silently trimmed away;
 *   3. trimmed of surrounding spaces, not empty;
 *   4. (STEP 46) not starting with `GUEST_NAME_PREFIX` in any capitals — the
 *      default names' prefix. Before the length, so a long `guest…` name is
 *      told the reason it can never pass rather than one it can fix;
 *   5. at most `PLAYER_NAME_MAX` characters, counting code points (`"🐉"` is 1).
 *
 * On success, the TRIMMED name — the one to store and show.
 *
 * STEP 46's rule is about the LETTERS `g u e s t` only. A look-alike from
 * another script (Cyrillic `е`, full-width `ＧＵＥＳＴ`) passes: catching those
 * is a confusables table, which is a guess until someone uses one.
 */
/** Why a name was refused — for a screen that words it in its own copy. `error` is the sentence. */
export type PlayerNameRefusal =
  | { readonly ok: false; readonly reason: 'type'; readonly error: string }
  | { readonly ok: false; readonly reason: 'control'; readonly codePoint: number; readonly error: string }
  | { readonly ok: false; readonly reason: 'empty'; readonly error: string }
  | { readonly ok: false; readonly reason: 'reserved'; readonly error: string }
  | { readonly ok: false; readonly reason: 'length'; readonly length: number; readonly error: string };

export function checkPlayerName(raw: unknown): { readonly ok: true; readonly name: string } | PlayerNameRefusal {
  if (typeof raw !== 'string') return { ok: false, reason: 'type', error: 'a name must be text' };
  const hidden = controlCharactersIn(raw);
  if (hidden.length > 0) {
    const first = hidden[0];
    return {
      ok: false,
      reason: 'control',
      codePoint: first.codePoint,
      error:
        `the name contains a control character (${codePointName(first.codePoint)} at position ${String(first.index + 1)})` +
        (hidden.length > 1 ? ` and ${String(hidden.length - 1)} more` : '') +
        ' — characters nobody can see are refused',
    };
  }
  const name = raw.trim();
  if (name === '') return { ok: false, reason: 'empty', error: 'the name is empty' };
  // `toUpperCase` on the first five UTF-16 units: "guest", "Guest", "gUeSt" all
  // become "GUEST". (Two non-ASCII characters also upper-case into it — the
  // long s `ſ` → `S` and the ligature `ﬆ` → `ST` — so `gueſt` is refused too;
  // erring towards refusing a look-alike is the safe side.)
  if (name.slice(0, GUEST_NAME_PREFIX.length).toUpperCase() === GUEST_NAME_PREFIX) {
    return {
      ok: false,
      reason: 'reserved',
      error: `the name starts with "${GUEST_NAME_PREFIX}" (in any capitals), which only the names the platform gives are allowed to`,
    };
  }
  const length = [...name].length;
  if (length > PLAYER_NAME_MAX) {
    return { ok: false, reason: 'length', length, error: `the name is ${String(length)} characters; at most ${String(PLAYER_NAME_MAX)}` };
  }
  return { ok: true, name };
}
