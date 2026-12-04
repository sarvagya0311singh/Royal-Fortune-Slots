// client/src/core/net/connection.ts — THE CONNECTION MACHINE AND ITS GATE (step 26, §10, §7.2–§7.3).
//
// Today: `createConnection` builds §10's fourth machine on the shared mechanism
// (`core/fsm/Machine.ts`) over `connectionTransitions.ts`, and wires it to the
// one thing that can change it — the socket: a close with CLOSE_IDLE_EXPIRED is
// `EXPIRED`, any other close is `CLOSED`, a session bound is `SESSION_OPENED`.
// Entering a state starts its work (§10.2): CONNECTING opens a new connection
// and a new session; LOST spends a silent retry if any are configured (none
// are); INPUT tells the server a person did something. What it hands the rest of
// the client is a `ConnectionGate` — "may a player act now?" — which the game
// screen reads for §10.3's third input and every gesture asks before it acts.
// STEP 62 (debt 122): a close with CLOSE_SERVER_RESTART (4003) or an abnormal
// close (1006) while READY is `DROPPED`: the machine enters RECONNECTING, and
// THIS FILE reconnects by itself — attempts on `reconnect.ts`'s backoff, each a
// new connection and a new session for the same player (the resume path a
// RECONNECT press takes), until a session is bound (READY) or the window runs
// out (`GAVE_UP` → LOST, step 26's overlay and its tap). The page is told which
// kind of session it got (`SessionKind`), because an automatic one shows no
// notice and keeps the screen where it was.
// Later: step 27 resumed the in-flight round after SESSION_OPENED — and needed
// nothing from this file. The resume is the game screen's recovery, which
// watches this gate (asking only while READY) and is kept through the
// RECONNECT rather than remounted; no row and no wiring was added here.
//
// **WHY IN `core/net/`**: §10's table says so, and it is right — the machine
// outlives both screens and is about the transport, so it sits beside `Socket`.
//
// **OVER HTTP THERE IS NO MACHINE.** `alwaysReady()` is the gate the HTTP column
// mounts: no connection exists to lose, so it is always READY, and an input
// goes nowhere (there is no idle timer to reset). What liveness MEANS without a
// socket is: nothing. No heartbeat, no idle timeout; a session lives until the
// platform restarts, as it did through part 1; and a failed request is §7.6(b)'s
// business, exactly as before.
import type { InputKind, SessionOpenResponse } from '@rfs/contracts';
import { CLOSE_IDLE_EXPIRED } from '@rfs/contracts';

import type { Listener, MachineSpec, SendResult, Transition } from '../fsm/Machine';
import { Machine } from '../fsm/Machine';
import { log } from '../log';
import type { ConnEvent, ConnState } from './connectionTransitions';
import { connectionTransitions } from './connectionTransitions';
import { delayBefore, RECONNECT, reconnectsAutomatically } from './reconnect';
import type { Socket } from './Socket';

/**
 * §7.3: "The retry count is a config value starting at `0`, so adding two
 * silent retries later for wifi blips is one number, not a rewrite." This is
 * that number. Raise it and entering LOST sends `RETRY` (CONNECTING again,
 * no overlay press) that many times before the overlay waits for the player.
 * IT STAYS 0 IN STEP 26: §7.3 wants "no silent retry storm — the player asks".
 * Client-side because the client is the one that would retry; the server's three
 * timers live in the platform's `config.ts`.
 */
export const SILENT_RETRIES = 0;

/** What a screen may ask of the connection. Both transports provide one. */
export interface ConnectionGate {
  /** The machine's state. Read-only; nothing outside the machine assigns it. */
  readonly state: ConnState;
  /**
   * A genuine player gesture. Sent to the machine as `INPUT`: accepted only in
   * READY, where it also resets the server's idle timer. **`true` means the
   * gesture may go ahead; `false` means it does nothing** — the machine has
   * already logged it as ignored (§7.6(a)).
   */
  input(kind: InputKind): boolean;
  /** The player pressed RECONNECT. Legal in LOST and EXPIRED; ignored and logged anywhere else. */
  reconnect(): SendResult;
  /** Subscribe to transitions. Returns its own remover; does not fire on subscribe. */
  onChange(listener: Listener<ConnState, ConnEvent>): () => void;
  /** Subscribers right now — test I counts them. */
  listenerCount(): number;
  history(): readonly Transition<ConnState, ConnEvent>[];
  ignoredTotal(): number;
}

const SPEC: MachineSpec<ConnState, ConnEvent> = {
  table: connectionTransitions,
  initial: 'CONNECTING',
  tag: 'conn',
  section: 'the connection machine (connectionTransitions.ts)',
  owner: 'page',
  log: log.conn,
};

/** A detached connection machine, for the matrix test — the same spec, nothing wired. */
export function detachedConnectionMachine(): Machine<ConnState, ConnEvent> {
  return new Machine(SPEC);
}

/**
 * STEP 62: which session this is. `first` the page load's; `manual` one the
 * player asked for by pressing RECONNECT on the overlay; `automatic` one this
 * file opened by itself after a 4003 or 1006 (no overlay was ever shown).
 * Until step 62 this was a boolean, `reconnect` (`first` = false).
 */
export type SessionKind = 'first' | 'manual' | 'automatic';

export interface ConnectionWiring {
  readonly socket: Socket;
  /**
   * Open a session on the socket that just (re)opened. The first call is the
   * page load's `openSession`; every later one is a reconnect's.
   */
  readonly openSession: (kind: SessionKind) => Promise<SessionOpenResponse>;
  /** A session was bound: hand its balance and id to the page, and say which kind it was. */
  readonly sessionOpened: (opened: SessionOpenResponse, kind: SessionKind) => void;
}

export function createConnection(wiring: ConnectionWiring): ConnectionGate {
  const { socket } = wiring;
  const machine = new Machine(SPEC);
  let retriesUsed = 0;
  let pendingInput: InputKind = 'tap';

  // STEP 62 — THE AUTOMATIC RECONNECT's STATE. `attempts` counts this window's
  // attempts; `next` is the timer for the next one (at most one is ever
  // pending, which is what stops one failed attempt — its socket close AND its
  // session's rejection — from scheduling two); `deadline` ends the window.
  let attempts = 0;
  let windowStarted = 0;
  let next: ReturnType<typeof setTimeout> | null = null;
  let deadline: ReturnType<typeof setTimeout> | null = null;
  const stopTrying = (): void => {
    if (next !== null) clearTimeout(next);
    if (deadline !== null) clearTimeout(deadline);
    next = null;
    deadline = null;
  };
  /** Schedule the next attempt, if one fits in the window; otherwise the deadline will give up. */
  const scheduleAttempt = (): void => {
    if (next !== null) return;
    const wait = delayBefore(attempts + 1);
    const elapsed = performance.now() - windowStarted;
    if (elapsed + wait > RECONNECT.windowMs) {
      if (import.meta.env.DEV) log.conn(() => `reconnect: no attempt fits in the ${String(RECONNECT.windowMs)} ms window any more (${String(Math.round(elapsed))} ms gone) — waiting for it to end`);
      return;
    }
    if (import.meta.env.DEV) log.conn(() => `reconnect: attempt ${String(attempts + 1)} in ${String(wait)} ms (${String(Math.round(elapsed))} ms since the close)`);
    next = setTimeout(() => {
      next = null;
      if (machine.state !== 'RECONNECTING') return;
      attempts += 1;
      socket.connect();
      openSession('automatic');
    }, wait);
  };

  const openSession = (kind: SessionKind): void => {
    wiring.openSession(kind).then(
      (opened) => {
        // READY FIRST, then the page. The page's work on a RECONNECT remounts
        // the screen, and a remounted game screen must find the connection
        // READY — its enablement and its "entering a slot" input both read it.
        // STEP 62: an AUTOMATIC session that arrives after the window gave up
        // (LOST) is not handed to the page: the overlay is up and owns the next
        // move. Its socket stays open, so the player's RECONNECT reuses it.
        if (machine.send('SESSION_OPENED') !== 'accepted' && kind === 'automatic') return;
        wiring.sessionOpened(opened, kind);
      },
      (error: unknown) => {
        // A session that could not be opened is a connection that could not be
        // made, whatever the socket says: CONNECTING --CLOSED--> LOST, and the
        // overlay offers RECONNECT. If the socket's own close got there first,
        // this second CLOSED is ignored and logged — harmless, and visible.
        log.error('[conn] could not open a session:', error);
        machine.send('CLOSED');
      },
    );
  };

  // THE ONLY WAY THE SOCKET CHANGES THE MACHINE: its close code. STEP 62: a
  // 4003 or a 1006 while READY is DROPPED (the automatic reconnect); anywhere
  // else, and any other code, exactly as before.
  socket.onClose((code, reason) => {
    const event = code === CLOSE_IDLE_EXPIRED ? 'EXPIRED' : machine.state === 'READY' && reconnectsAutomatically(code) ? 'DROPPED' : 'CLOSED';
    if (import.meta.env.DEV) log.conn(() => `socket closed · code ${String(code)}${reason === '' ? '' : ` (${reason})`} → ${event}`);
    machine.send(event);
  });

  // §10.2: ENTERING A STATE STARTS THE WORK.
  machine.onChange((to, from, event) => {
    if (event === 'INPUT') {
      socket.input(pendingInput);
      return;
    }
    if (to === 'READY') retriesUsed = 0;
    // STEP 62: leaving RECONNECTING either way ends the window's timers.
    if (to !== 'RECONNECTING') stopTrying();
    if (to === 'RECONNECTING') {
      if (from === 'READY') {
        // The window opens: the first attempt is scheduled, and the end is set.
        attempts = 0;
        windowStarted = performance.now();
        deadline = setTimeout(() => {
          deadline = null;
          if (import.meta.env.DEV) log.conn(() => `reconnect: ${String(RECONNECT.windowMs)} ms and ${String(attempts)} attempt(s) without a session — GIVING UP (the overlay asks the player)`);
          machine.send('GAVE_UP');
        }, RECONNECT.windowMs);
      }
      scheduleAttempt(); // on entry, and after each failed attempt (CLOSED)
      return;
    }
    if (to === 'CONNECTING' && from !== 'CONNECTING') {
      socket.connect();
      openSession('manual');
      return;
    }
    if (to === 'LOST' && retriesUsed < SILENT_RETRIES) {
      retriesUsed += 1;
      if (import.meta.env.DEV) log.conn(() => `silent retry ${String(retriesUsed)} of ${String(SILENT_RETRIES)}`);
      machine.send('RETRY'); // queued: run-to-completion drains it after this notification
    }
  });

  // The page load's session: the machine starts in CONNECTING, so this is that state's work.
  openSession('first');

  return {
    get state(): ConnState {
      return machine.state;
    },
    input(kind: InputKind): boolean {
      pendingInput = kind;
      return machine.send('INPUT') === 'accepted';
    },
    reconnect(): SendResult {
      return machine.send('RECONNECT');
    },
    onChange: (listener) => machine.onChange(listener),
    listenerCount: () => machine.listenerCount(),
    history: () => machine.history(),
    ignoredTotal: () => machine.ignoredTotal(),
  };
}

/** The HTTP column's gate: no connection, so nothing to lose and no idle timer to feed. */
export function alwaysReady(): ConnectionGate {
  return {
    state: 'READY',
    input: () => true,
    reconnect: () => 'ignored',
    onChange: () => () => {},
    listenerCount: () => 0,
    history: () => [],
    ignoredTotal: () => 0,
  };
}
