// client/src/core/SpinSource.ts — THE SEAM. ARCHITECTURE §7.1, verbatim.
//
// Today: the interface, and the one helper that mints the key it is built
// around. Later: NOTHING HERE CHANGES. That is the entire claim — at step 25
// `SocketSpinSource` implements this same interface, `main.ts` constructs a
// different class, and every file above this line is untouched.
//
// **STEP 22 ADDED A FOURTH METHOD, `balance()`, AND THAT IS A DEPARTURE FROM
// §7.1's TEXT, made on the owner's ruling.** §7.1 shows three methods. The
// optimistic debit (step 22) puts a PREDICTION on screen at the press, so a
// failed spin must ASK the server for the balance (§7.5), and that question is
// session traffic like the other three: at step 25 it travels on the same socket.
// Putting it anywhere else would make the socket swap touch two things, which is
// §7.1's own claim failing. So the interface grew rather than the claim broke.
// "Nothing here changes" is kept as the promise for step 25 onward; the
// departure is recorded in docs/decisions.md, and ARCHITECTURE.md was not edited
// (step 22 does not touch it).
//
// **STEP 23 ADDED A FIFTH, `roundState(clientRoundId)`, FOR THE SAME REASON.**
// §7.6's recovery asks "what is the state of round <clientRoundId>?", and that
// question is also session traffic that step 25's socket must carry. Five
// methods in code, three in §7.1's block: debt 48, a maintenance edit of §7.1.
//
// ---------------------------------------------------------------------------
// §7.1, quoted rather than paraphrased, because the shape is the deliverable:
// ---------------------------------------------------------------------------
//
//   interface SpinSource {
//     join(gameId: string): Promise<SlotConfig>
//     requestSpin(betLevel: number, clientRoundId: string): Promise<SpinResult>
//     leave(gameId: string): Promise<void>
//   }
//
// (§7.1's three. The fourth, `balance()`, is step 22's; the fifth, `roundState()`,
// is step 23's — see above.)
//
// > "The swap touches exactly one file, because everything above the seam talks
// > to `SpinSource`, not to a transport. `HttpSpinSource` in part 1,
// > `SocketSpinSource` in part 2. The state machine, the reels and the
// > presentation do not know which one is mounted."
//
// ---------------------------------------------------------------------------
// WHY IT IS KERNEL, WHEN STEP 12 PUT THE CONFIG FETCH IN `game/`
// ---------------------------------------------------------------------------
//
// `game/slotConfig.ts` argued its own placement with `lobby/catalog.ts`'s test:
// *does the OTHER screen ever need this? It does not. The lobby has no use for
// a paytable.* That test was right for a FETCH FUNCTION and it stops applying
// here, because this is not one. It is the site's TRANSPORT CONTRACT, and §3's
// tree names `core/SpinSource.ts` and `core/net/HttpSpinSource.ts` for the same
// reason `core/http.ts` is kernel: step 25 replaces the transport for the WHOLE
// SITE with one socket carrying lobby and slot traffic. A transport abstraction
// that lived inside one screen's folder would have to move on the day the other
// screen shared it — and moving it is the thing the seam exists to avoid.
//
// So `fetchSlotConfig` did not gain a neighbour; it BECAME `HttpSpinSource.join`
// and `game/slotConfig.ts` was deleted. Leaving the old function beside the new
// interface would have defeated the point precisely: `SlotModel` and everything
// above it are supposed to stop knowing where a config came from, and a second
// live path is a second thing that knows.
import type { RoundStateResponse, SlotConfig, SlotStateResponse, SpinResult } from '@rfs/contracts';

/**
 * Where a slot's config and its spins come from.
 *
 * **THE ONLY THING ABOVE THIS INTERFACE THAT MAY NAME A URL IS NOTHING.** That
 * is testable and it is tested: step 15's doc greps the client for `fetch`, for
 * `/slot/`, and for a method string, and `core/net/HttpSpinSource.ts` is the
 * only file above the services that holds any of them.
 */
export interface SpinSource {
  /**
   * Enter a slot and get the machine — §12.1's `SlotConfig` in one response.
   *
   * **This is step 12's config fetch, moved behind the seam rather than
   * duplicated.** It returns the reelset, the paylines, the paytable, the bet
   * ladder AND the balance the platform injected (§5's `B → P → S`), fetched
   * fresh on every entry with nothing cached.
   *
   * It takes a `gameId` and NOT a session id, even though the request carries
   * one. Whose session it is is a property of the transport's connection, not
   * of the call: at step 25 there is a socket that has already identified
   * itself and there is no id to pass. An interface that demanded one here
   * would have to lose the parameter at exactly the step it promises not to
   * change.
   */
  join(gameId: string): Promise<SlotConfig>;
  /**
   * STEP 90 (§19.2): the player's state in `gameId` and whether the next round
   * is paid or free, asked on entering the game (the slot cover waits for it).
   * Needs no `join`. An OLDER platform's 404 is read as "no state, next round
   * paid" (C77-21; `core/slotState.ts`). Synth Run's answer is always that.
   */
  state(gameId: string): Promise<SlotStateResponse>;

  /**
   * Ask for one spin. §12.2's `SpinResult` comes back.
   *
   * **`betLevel` is an INDEX into `SlotConfig.betLevels`, never an amount of
   * coins** — step 14's ruling, and the reason is §9.4: a client that names the
   * price is a client telling the server what to charge it. The index is the
   * smallest thing that cannot be a wrong price.
   *
   * **`clientRoundId` is a PARAMETER, and that is load-bearing.** See
   * `newClientRoundId` below: the caller mints it, because step 23's recovery
   * has to be able to send *the same one again*, and an implementation that
   * generated its own would make every retry a new round — which is the exact
   * thing step 14's idempotency exists to prevent.
   *
   * **`abandon` (step 23, optional, on the owner's ruling).** When the spin's
   * 8 s watchdog gives up on a request it aborts it: the transport stops
   * waiting and — the reason it exists — cannot send it again. Step 23's test
   * A2 watched the browser silently re-send an abandoned POST after recovery
   * had already answered `UNKNOWN`. The platform's fence is what makes that
   * harmless; this is what stops it being attempted. A third parameter on a
   * §7.1 method is part of debt 48's maintenance edit.
   */
  requestSpin(betLevel: number, clientRoundId: string, abandon?: AbortSignal): Promise<SpinResult>;

  /**
   * Ask the server what this session's balance is. §7.5. STEP 22.
   *
   * **THE CLIENT ASKS; IT NEVER REVERTS.** Called when a spin request FAILS,
   * because by then the top bar is showing a prediction (the balance minus the
   * bet, put there at the press) and the client cannot tell which failure it is
   * looking at:
   *
   *     request failed → revert to the pre-spin balance   ← a guess, wrong exactly
   *                                                         when the round DID happen
   *     request failed → ask the server what the balance is ← never wrong
   *
   * One request, one authoritative number. It is NOT §7.6's round-state query
   * (that asks what a ROUND did, and is step 23's), it is not a retry, and it
   * names no game: a balance is the session's, not a slot's, which is also why
   * it takes no argument — whose session it is belongs to the connection, the
   * same reasoning as `join`.
   */
  balance(): Promise<number>;

  /**
   * §7.6's RECOVERY QUESTION: "what is the state of round <clientRoundId>?"
   * STEP 23.
   *
   * Asked from `RECOVERING`, after a spin failed or timed out, with the SAME id
   * the failed spin carried — which is why `requestSpin` takes the id as a
   * parameter rather than minting one (see `newClientRoundId`). Three answers:
   * `SETTLED` (with the stored `SpinResult`), `UNKNOWN` (it never reached the
   * ledger) and `OPEN` (it did, and has not finished settling). Every answer
   * carries the wallet's current `balance`.
   *
   * NOT `balance()`: that asks about the WALLET and names no round. This asks
   * about a ROUND, and the balance rides along because §7.6 needs both.
   *
   * `abandon`, as on `requestSpin`: recovery aborts an ask whose deadline has
   * passed, so a hung request does not hold the next one behind it (test E).
   */
  roundState(clientRoundId: string, abandon?: AbortSignal): Promise<RoundStateResponse>;

  /**
   * Leave a slot.
   *
   * **OVER HTTP THIS DOES NOTHING, AND IT IS CALLED ANYWAY. That is deliberate
   * and it is the one place this project knowingly ships a no-op.**
   *
   * There is no connection to close: part 1 is request/response, so leaving a
   * game is not an event any server can observe. `HttpSpinSource.leave`
   * therefore resolves immediately, having done nothing at all.
   *
   * It exists, and `GameScreen.teardown` calls it, because **part 2's
   * `SocketSpinSource` needs the call site to already be there.** §7.1's whole
   * claim is that the swap touches ONE file. A `leave` introduced at step 25
   * would mean swapping the implementation *and* finding the teardown *and*
   * adding a caller to it — three edits in at least two files, which is the
   * claim failing. The no-op is what buys the claim.
   *
   * This project argues against code with no readers, and this is a real
   * exception rather than an oversight; the step doc argues it out rather than
   * leaving it looking like one.
   */
  leave(gameId: string): Promise<void>;
}

/**
 * A fresh `clientRoundId` — one per press of spin (§7.4).
 *
 * **IT LIVES BESIDE THE INTERFACE AND IS DELIBERATELY NOT CALLED BY ANY
 * IMPLEMENTATION.** The contract is built around this id, so the canonical way
 * to mint one belongs with the contract; but the DECISION to mint one is the
 * caller's, because it is the decision "this is a new round rather than a
 * retry of an old one". §7.1 makes it a parameter of `requestSpin` for exactly
 * that reason, and the signature is the enforcement: a source cannot invent an
 * id it is handed.
 *
 * Step 23 is what cashes this. Its recovery re-sends the SAME id after a
 * failure — that is what makes a retry safe (step 14: one debit, one roll, one
 * record, two identical replies) — and a generator inside the transport would
 * make that impossible to express.
 *
 * `crypto.randomUUID()` is in every browser this project targets and costs no
 * dependency. Opaque and unordered on purpose, the same reasoning as
 * `sessionId`: nothing downstream may start depending on rounds being countable.
 */
export function newClientRoundId(): string {
  return crypto.randomUUID();
}
