// client/src/core/fsm/transitions.ts — Tier 1, kernel. §10.1's table, verbatim.
//
// Today: the whole of the round's legal moves, as data. Later: unchanged in
// shape. §10.1.1 says free spins is "adding rows" — `FREE_SPINS_INTRO`,
// `FREE_SPINS_OUTRO` and `BONUS_PICK` are §10.5's real future states and they
// arrive here and nowhere else, which is the entire argument for the table
// existing rather than the moves being scattered through `if`s.
//
// ---------------------------------------------------------------------------
// THE TABLE IS THE SPECIFICATION. THE TYPES ARE DERIVED FROM IT.
// ---------------------------------------------------------------------------
//
// `SpinState` and `SpinEvent` are read OUT of the object below rather than
// declared beside it, and that is the only interesting thing in this file.
//
// A hand-written `type SpinState = 'IDLE' | 'SPINNING' | …` would be a second
// statement of the same fact, and the two would drift the first time somebody
// added a state to one and not the other — in the direction that is hardest to
// notice, because the extra name would COMPILE everywhere and simply never
// match a row. Deriving them means **a state or an event that can be spelled in
// a type is a state or an event that appears in the table**, by construction.
//
// `TARGETS_ARE_STATES` below closes the other half: a row whose target is
// misspelled makes that constant's type `never`, and `const x: never = true`
// does not compile.
//
// ---------------------------------------------------------------------------
// WHY THIS IS THE KERNEL, AND WHAT THAT COSTS IT
// ---------------------------------------------------------------------------
//
// §10's own table says the spin FSM lives in `core/fsm/`. It qualifies: there
// is no game id here, no feature name, no `if`, and no import of anything.
// **It is a file of seven words and thirteen rows and it names nothing.** A
// second slot with free spins would add rows to this table, not fork it —
// which is what §4's "any `if` in the kernel naming a game or a feature is a
// bug" is protecting.
//
// What the kernel cannot do is know what any of it MEANS. Nothing here knows
// that `SPINNING` turns reels or that `REQUEST_FAILED` came from HTTP. The
// meanings live in `GameScreen`, which is the only object holding both the
// machine and the scene — the same split `SpinSource` has, and for the same
// reason.

/**
 * §10.1, THE AUTHORITATIVE DEFINITION, copied out character for character.
 *
 * Seven states, thirteen rows, eleven distinct events. (Twelve rows until
 * 2026-09-25 — see the amendment below.)
 *
 * ---------------------------------------------------------------------
 * AMENDED 2026-09-25 — `STOPPING` GAINED A SECOND SELF-TRANSITION
 * ---------------------------------------------------------------------
 *
 * `STOPPING: { STOP_PRESSED: 'STOPPING' }` was added by the owner's ruling on
 * step 18's debt item 27. **It is an AMENDMENT to §10.1, not a bug fix**: the
 * table as written was authoritative and step 18 implemented it faithfully.
 * What step 18 MEASURED is that `SPINNING` lasts about twenty milliseconds at
 * normal latency — `READY_TO_STOP` fires the moment the server answers — while
 * the reels go on turning for another three and a half seconds in `STOPPING`.
 * §11.1 lists "player presses STOP" as one of three everyday behaviours, which
 * it cannot be through a twenty-millisecond window. The owner ruled that §11.1
 * was right and the table was incomplete.
 *
 * **THE ROW ALONE WOULD HAVE DONE NOTHING.** §10.3's enablement did not list
 * `STOPPING`, so the button is dark there — the event would have been legal and
 * unsendable, every test would still have passed, and the amendment would have
 * been inert. The row and §10.3's expression moved together. See
 * `docs/maintenance/stop-reachability.md`.
 *
 * `TRANSITION_COUNT` below moved from 12 to 13 ON ITS OWN, because it is
 * counted from this object. That is convenient and it is also a hazard: a row
 * added by mistake would update its own expectation and the headline test would
 * still read "accepted === expected". **The matrix must be printed in full and
 * read**, which is what the amendment's record does.
 *
 * **`SPIN_REQUESTED` DOES NOT EXIST, and §10.1 calls its absence "the most
 * important thing in this table".** Design brief rev 2 had
 * `IDLE → SPIN_REQUESTED → (result arrives) → SPINNING`, which means that on a
 * slow network the player presses spin and nothing moves — §10.1.1: "the single
 * worst thing a slot can do". The reels start on the press and spin
 * indefinitely; the result only decides where they stop. There was never a
 * moment where nothing should be happening on screen, so there is no state for
 * it.
 */
export const transitions = {
  IDLE:       { SPIN_PRESSED: 'SPINNING' },
  SPINNING:   { STOP_PRESSED:   'SPINNING',       // legal here, but changes no state
                READY_TO_STOP:  'STOPPING',
                REQUEST_FAILED: 'ERROR' },
  STOPPING:   { STOP_PRESSED: 'STOPPING',          // legal here, but changes no state
                REELS_LANDED: 'EVALUATING' },
  EVALUATING: { WINS_FOUND: 'PRESENTING', NO_WINS: 'IDLE' },
  PRESENTING: { SPIN_PRESSED: 'SPINNING', PRESENTATION_DONE: 'IDLE' },
  ERROR:      { RECOVER: 'RECOVERING' },
  RECOVERING: { RESULT_FOUND: 'STOPPING', NO_ROUND: 'IDLE' },
} as const;

/** The seven. Derived — the keys of the table, and nothing else. */
export type SpinState = keyof typeof transitions;

/**
 * The eleven. Derived — the union of every row's keys.
 *
 * Note what this makes impossible: `SpinEvent` cannot contain an event no state
 * accepts. `STOP_PRESSED` is in the union because `SPINNING` and `STOPPING`
 * have rows for it, and if BOTH were deleted the type would lose the name and
 * every `send('STOP_PRESSED')` in the codebase would stop compiling. That is
 * the right failure — a self-transition nobody can reach is a lie in a table
 * whose whole job is to be read in ten seconds.
 *
 * It is also why deleting only ONE of the two would compile silently, which is
 * the hazard the amendment's record warns about: the matrix has to be READ.
 */
export type SpinEvent = {
  [S in SpinState]: keyof (typeof transitions)[S];
}[SpinState];

/** Every target named on the right-hand side of a row. */
type TransitionTargets = {
  [S in SpinState]: (typeof transitions)[S][keyof (typeof transitions)[S]];
}[SpinState];

/**
 * COMPILE-TIME PROOF THAT EVERY TARGET IS ONE OF THE SEVEN STATES.
 *
 * The derivation above makes the left-hand side of the table self-consistent;
 * this closes the right-hand side. A row reading `{ NO_WINS: 'IDEL' }` type-
 * checks perfectly well on its own — it is a string, and `SpinState` would
 * quietly gain nothing because targets are not keys. This makes that typo a
 * build failure: `TransitionTargets` stops extending `SpinState`, the type
 * below collapses to `never`, and `const … : never = true` does not compile.
 *
 * VERIFIED BY DELIBERATELY BREAKING IT, and it turned out to be caught TWICE,
 * which is worth recording because the second catch was not designed:
 *
 *   transitions.ts(107,14): error TS2322: Type 'true' is not assignable to
 *                           type 'never'.
 *   SpinFsm.ts(116,11):     error TS2322: … Type '"IDEL"' is not assignable to
 *                           type '"SPINNING" | … | "IDLE" | undefined'.
 *
 * The second is `SpinFsm.send`'s row lookup, which annotates the row as
 * `Partial<Record<SpinEvent, SpinState>>` and therefore rejects a target that
 * is not a state as a side effect of being typed at all. Two independent
 * failures for one typo is the right number; this one exists because it names
 * THIS file and this line, and a reader of the table should not have to follow
 * an error in the machine back to the data that caused it.
 */
export type TargetsAreStates = TransitionTargets extends SpinState ? true : never;
export const TARGETS_ARE_STATES: TargetsAreStates = true;

/**
 * The seven state names at RUNTIME, in the table's own order.
 *
 * Read out of the table for the same reason the types are, and it is not only
 * tidiness: step 17's headline test walks every state against every event —
 * 7 × 11 = 77 attempts — and a hand-written list would let a state the machine
 * has slip past the test that is supposed to cover all of them.
 */
export const SPIN_STATES = Object.keys(transitions) as readonly SpinState[];

/** The eleven event names at RUNTIME, first-appearance order. Same argument. */
export const SPIN_EVENTS: readonly SpinEvent[] = [
  ...new Set(SPIN_STATES.flatMap((state) => Object.keys(transitions[state]) as SpinEvent[])),
];

/**
 * How many rows the table has — the number of (state, event) pairs that are
 * legal. Twelve.
 *
 * Exported because it is the other half of the headline test: 77 attempts, of
 * which exactly this many must be accepted. Counted from the table rather than
 * written down, so adding a row updates the expectation and the measurement
 * together and the test keeps meaning something.
 */
export const TRANSITION_COUNT = SPIN_STATES.reduce(
  (total, state) => total + Object.keys(transitions[state]).length,
  0,
);
