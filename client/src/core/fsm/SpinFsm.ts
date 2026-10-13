// client/src/core/fsm/SpinFsm.ts — Tier 1, kernel. §10.1's table on §10.2's mechanism.
//
// Today: the spin FSM — which of §10.1's seven states the round is in — as
// `Machine` (core/fsm/Machine.ts) given `transitions.ts`, starting at `IDLE`,
// logging on `fsm`. Its public surface is exactly what it was at step 17–23:
// `state`, `send`, `onChange`, `onIgnored`, `history`, `ignoredSinceChange`,
// `ignoredTotal`, `listenerCount`, `ignoredListenerCount`, `dispose`, and the
// exported `assertIsRow` — so nothing that uses it changed. Later: unchanged.
// Free spins adds rows to `transitions.ts`; §10.5 is explicit that turbo,
// anticipation, sound and big-win banners are flags or phases and never states.
//
// ---------------------------------------------------------------------------
// STEP 26 REVERSED THIS FILE's "CONCRETE, NOT GENERIC" — WITH THE EVIDENCE IT ASKED FOR
// ---------------------------------------------------------------------------
//
// Until step 26 this header read: "§10 names four machines, which looks like
// four cases to generalise over, and it is one… **Step 26 will have two, and can
// generalise then if it still wants to.**" Step 26 built the connection machine
// and compared the two (docs/steps/26-liveness.md §2): every property this file
// earned — ignore-and-log, the private state, run-to-completion (debt 32), the
// triple assertion, the history — is needed by the second machine for the same
// reasons, and nothing in the mechanism depends on WHICH table it runs. So the
// mechanism moved to `Machine.ts`, with its comments, and this file is the
// spin machine's specification. The step-17 reasoning was right for step 17:
// with one case, a generic class would have been a guess about what varies.
// With two, it is a measurement — the table, the start state, the channel and
// the words.
//
// XState is still not used, for §10.6's reason.
import { log } from '../log';
import type { MachineSpec, Transition, Listener } from './Machine';
import { assertRow, Machine } from './Machine';
import type { SpinEvent, SpinState } from './transitions';
import { transitions } from './transitions';

export type { SendResult } from './Machine';

/** One thing that happened. What the debug overlay lists (§10.6). */
export type SpinTransition = Transition<SpinState, SpinEvent>;

/** What a subscriber is told: `(to, from, event)`. See `Machine`'s `Listener`. */
export type SpinListener = Listener<SpinState, SpinEvent>;

/**
 * §10.1, on `fsm`. `IDLE` from construction: a machine that had no state until
 * something started it would make "nothing has happened yet" and "something is
 * wrong" the same reading.
 */
const SPEC: MachineSpec<SpinState, SpinEvent> = {
  table: transitions,
  initial: 'IDLE',
  tag: 'fsm',
  section: '§10.1',
  owner: 'screen',
  // The `fsm` channel — the channel function itself, or the silent one in a
  // production build, where every call behind `import.meta.env.DEV` is dropped.
  log: log.fsm,
};

/**
 * THE INSTRUMENT THAT WOULD HAVE CAUGHT DEBT ITEM 32 — for §10.1's table. The
 * mechanism (and the full argument) is `assertRow` in `Machine.ts`; this keeps
 * the name and signature the spin machine has always exported.
 */
export function assertIsRow(from: SpinState, event: SpinEvent, to: SpinState): void {
  assertRow(SPEC, from, event, to);
}

export class SpinFsm extends Machine<SpinState, SpinEvent> {
  constructor() {
    super(SPEC);
  }
}
