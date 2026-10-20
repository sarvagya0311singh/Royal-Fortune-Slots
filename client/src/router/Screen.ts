// client/src/router/Screen.ts — the lifecycle contract every screen implements.
//
// Today: two methods and a type alias, implemented twice — by the lobby
// (`lobby/LobbyScreen.ts`) and by the game shell (`game/GameScreen.ts`).
// THE SEAM WAS TESTED AT STEP 06 AND HELD. It was written at step 05 against a
// throwaway placeholder, with the prediction that the real game shell would
// replace it "by being named in one line of main.ts's route table. Nothing else
// changes." That is what happened: one import and one `return` in main.ts, and
// neither method's signature moved. In particular `mount` stayed SYNCHRONOUS
// under the screen that most wanted it not to be — the game shell has to fetch
// a code chunk AND an asset pack before it can draw anything, and it does that
// by starting both in `mount` and revoking them in `teardown`, which is exactly
// what the note below says a screen must do.
//
// It is a file of its own, next to the Router rather than inside it, for the
// same reason `SpinSource` and `Repository` are files of their own: the
// interface is the thing other code depends on, and the machine that drives it
// is an implementation detail. `lobby/LobbyScreen.ts` imports this and does not
// import `Router.ts` — a screen must not be able to reach the router that
// mounted it, or "the router owns the lifecycle" stops being true.

/**
 * Ask the router to go somewhere. Handed to a screen at construction.
 *
 * A screen is given this FUNCTION rather than the Router itself, so it depends
 * on one call signature instead of on a class. Same direction the top bar's
 * `TopBarIntents` runs: a tile reports "the player chose dragon-run" and has no
 * idea what happens next. It is also what keeps the import graph acyclic —
 * `main.ts → Router → (a screen)` with no edge back.
 */
export type Navigate = (path: string) => void;

/**
 * One screen of the site. The router mounts exactly one at a time.
 *
 * MOUNT IS SYNCHRONOUS AND RETURNS NOTHING, which is a decision rather than an
 * omission. A screen that needs the network (the lobby needs the catalog; step
 * 12's game screen needs the slot config) starts that work inside `mount` and
 * fills itself in when it arrives. Three reasons:
 *
 *  1. It is step 04's ordering rule, applied to a screen instead of to the
 *     page: build first, then touch the network, so a dead service costs you
 *     the contents and not the frame. An `await` in the router would reverse
 *     that for every screen at once.
 *  2. An awaited mount makes a click during a slow mount into a race the
 *     ROUTER has to arbitrate — queue it, cancel it, or ignore it. None of
 *     those three is obviously right, and the router is the wrong place to
 *     decide, because only the screen knows what its in-flight work was.
 *  3. It pushes cancellation where it belongs: `teardown` must abandon
 *     whatever `mount` started. That is precisely the discipline step 06 is
 *     graded on — "entering and leaving ten times grows no memory and doubles
 *     no listeners" — and making it the screen's job from the first
 *     implementation means step 06 inherits the habit instead of inventing it.
 *
 * TEARDOWN MUST REMOVE WHAT MOUNT ADDED, not merely hide it: DOM nodes,
 * listeners, timers, and any in-flight request's right to write to the screen.
 * "Still there but invisible" is the failure this interface exists to prevent.
 */
export interface Screen {
  /** Build into `container`. Called once, by the router, and never re-entered. */
  mount(container: HTMLElement): void;
  /** Undo `mount` completely. Called once, by the router, before the next mount. */
  teardown(): void;
  /**
   * STEP 27 — OPTIONAL, and one question, not a lifecycle: after a RECONNECT's
   * session is bound, should this screen be KEPT rather than remounted?
   * `main.ts` asks it once per RECONNECT. The game screen answers yes while a
   * round's result has never arrived, because its recovery IS the resume and a
   * remount would cancel it. A screen that leaves it out (the lobby) is
   * remounted, as every screen was at step 26.
   */
  holdsUnresolvedRound?(): boolean;
}
