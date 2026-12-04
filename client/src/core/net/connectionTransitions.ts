// client/src/core/net/connectionTransitions.ts — §10's FOURTH MACHINE, AS A TABLE (step 26).
//
// Today: the connection machine's legal moves — "can we talk to the server?" —
// in the shape §10.1 gives the spin machine: a const object, each state naming
// only the events it accepts, everything else ignored and logged. Later: step
// 27 was expected to add a resume row and did NOT — the resume is "ask once
// when READY returns", which this table already says. A silent retry is
// already a row (`RETRY`), fired only if `SILENT_RETRIES` (connection.ts) is
// raised above its 0.
//
// It is its own file for the reason `transitions.ts` is: the table is the
// specification, and the matrix test counts from it, not from the code that
// runs it.
//
//   CONNECTING  the socket is opening and the session is being opened on it.
//               The page's first state, and where RECONNECT goes.
//   READY       a session is bound and the socket is open. The only state in
//               which a spin, a bet press or any player gesture does anything
//               (§10.3's third input, §7.6(a)).
//   LOST        the socket closed for any reason but the idle timeout — the
//               server died, the heartbeat killed a dead pipe, the network
//               dropped. §7.3: the blocking overlay with RECONNECT.
//   EXPIRED     the server closed it with CLOSE_IDLE_EXPIRED: five minutes with
//               no player input. The same overlay, different words — *session
//               expired*, not *connection lost* (§7.2).
//   RECONNECTING STEP 62 (debt 122): the socket closed with CLOSE_SERVER_RESTART
//               (4003) or abnormally (1006) while READY — a redeploy, a killed
//               process — and the page is reconnecting BY ITSELF, with backoff,
//               for about 30 s (`reconnect.ts`). No overlay: the win box says
//               RECONNECTING and every gesture is refused, as in any state but
//               READY. Each failed attempt is a `CLOSED` self-transition (its work
//               schedules the next); a session bound is `SESSION_OPENED` → READY;
//               the window running out is `GAVE_UP` → LOST, step 26's overlay.
//
// **`DROPPED` IS ONLY IN `READY`.** A close while CONNECTING — the page load's
// first connection, or one the player asked for with RECONNECT — is still
// `CLOSED` → LOST, unchanged: the automatic path is for a connection that was
// working and was taken away by the platform.
//
// **`INPUT` IS A SELF-TRANSITION, LEGAL ONLY IN `READY`** — the same device as
// the spin table's `STOP_PRESSED`. Every player gesture is sent here before it
// does anything: accepted, it tells the server to reset its idle timer and the
// gesture goes ahead; in any other state it is IGNORED AND LOGGED by the
// machine (`[conn] ignored INPUT in LOST`), and the gesture does nothing. That
// is §7.6(a) — "pressing it does nothing — the state machine ignores the event"
// — and ruling 4 at once: autoplay's own `SPIN_PRESSED` never passes through
// here, so it can never keep a session alive.
//
// **`RETRY` IS IN `LOST` AND NOT IN `EXPIRED`.** A silent retry is for a wifi
// blip; an expired session has nobody at the keyboard, and reconnecting it
// without one would be the idle timeout defeating itself.
export const connectionTransitions = {
  CONNECTING: { SESSION_OPENED: 'READY', CLOSED: 'LOST' },
  READY:      { INPUT: 'READY',             // legal here, but changes no state
                CLOSED: 'LOST',
                EXPIRED: 'EXPIRED',
                DROPPED: 'RECONNECTING' },    // step 62: 4003 or 1006
  RECONNECTING: { SESSION_OPENED: 'READY',
                  CLOSED: 'RECONNECTING',     // an attempt failed: its work schedules the next
                  GAVE_UP: 'LOST' },          // the ~30 s window ran out
  LOST:       { RECONNECT: 'CONNECTING', RETRY: 'CONNECTING' },
  EXPIRED:    { RECONNECT: 'CONNECTING' },
} as const;

export type ConnState = keyof typeof connectionTransitions;

export type ConnEvent = {
  [S in ConnState]: keyof (typeof connectionTransitions)[S];
}[ConnState];

export const CONN_STATES = Object.keys(connectionTransitions) as readonly ConnState[];

export const CONN_EVENTS: readonly ConnEvent[] = [
  ...new Set(CONN_STATES.flatMap((state) => Object.keys(connectionTransitions[state]) as ConnEvent[])),
];

/** Rows in the table — what the matrix's accepted count must equal. Counted, not typed. */
export const CONN_TRANSITION_COUNT = CONN_STATES.reduce(
  (total, state) => total + Object.keys(connectionTransitions[state]).length,
  0,
);
