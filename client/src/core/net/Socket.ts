// client/src/core/net/Socket.ts — THE SITE-WIDE SOCKET (step 25, ARCHITECTURE §7.1).
//
// Today: ONE WebSocket to the platform, opened by `main.ts` when the page loads
// and never reopened, and the PENDING MAP that turns its frames back into
// request/response: `request(type, payload, abandon?)` returns a promise that
// settles exactly as `http.ts`'s `requestJson` does — the body on a 2xx, an
// `Error` otherwise. `SocketSpinSource` and `SocketLobbySource` both talk
// through this one object. Later: step 26 gives the connection a heartbeat and a
// state machine (its open/closed life is what that machine will own), and step
// 27 resumes a round across a reconnect. NEITHER EXISTS HERE: a closed socket
// stays closed, and the player reloads.
//
// **WHY ITS OWN FILE, AND WHY IN `core/net/`:** it outlives both screens. The
// lobby and the game are torn down and rebuilt by the router; the connection is
// not, so it cannot belong to either. It sits beside `HttpSpinSource` because
// it is transport, BELOW both seams: nothing above `SpinSource` or `LobbySource`
// imports it, and only `main.ts` constructs it.
//
// ---------------------------------------------------------------------------
// THE FOUR THINGS THAT GO WRONG WITH A PENDING MAP, AND WHAT HAPPENS TO EACH
// ---------------------------------------------------------------------------
//
// 1. **A REPLY FOR A REQUEST THAT WAS ABANDONED** (step 23's signal fired — the
//    8 s watchdog, a recovery ask's own deadline). The promise rejects AT ONCE,
//    in the shape `fetch` gives an aborted request, and the id moves to
//    `#abandoned`. When its reply arrives it is LOGGED and DROPPED, never
//    delivered: whoever abandoned it has already moved on (recovery owns the
//    round), and delivering it would be the late reply step 23 had to guard
//    against by identity. An abandoned request that had not been SENT yet (the
//    socket was still connecting) is taken out of the queue and never sent.
//
// 2. **A REPLY THAT NEVER COMES.** Nothing here times out, ON PURPOSE. The 8 s
//    watchdog (`GameScreen`) and recovery's per-ask deadline (`Recovery.ts`)
//    already measure wall-clock time and abort through the signal, which is
//    case 1. A second timer here would be a second number for the same question,
//    and the HTTP column has none either (`fetch` has no timeout).
//
// 3. **REPLIES OUT OF ORDER.** The reply's `id` is looked up in the map; arrival
//    order is never consulted. The server answers each frame when its work is
//    done, so a slow spin and a quick balance can cross.
//
// 4. **THE SOCKET CLOSES WITH N IN FLIGHT.** All N reject, each with the same
//    kind of `Error` a failed `fetch` produces, so every caller's existing
//    failure path runs unchanged: a spin → `REQUEST_FAILED` → `ERROR` →
//    `RECOVERING` (§7.6). Every LATER request rejects at once, the way a fetch to
//    a dead server does. **That is where the transports differ, and it is
//    named rather than hidden:** over HTTP, a platform that comes back heals
//    recovery's next ask; a closed socket never comes back, so recovery keeps
//    asking — and failing — until the page is reloaded. Rows 26 and 27 own it.
//
// **NOTHING IS PUSHED.** A frame whose `id` matches nothing pending or
// abandoned is a fault (the server only ever replies), reported with
// `log.warn` and dropped.
import type { SocketReply, SocketRequest, SocketRequestPayloads, SocketRequestType } from '@rfs/contracts';
import { SOCKET_PATH } from '@rfs/contracts';

import { log } from '../log';
import { describeNoReply, describeReply, describeRequest } from '../netSummary';

/**
 * The socket's address: the platform's own origin, `http` → `ws`, at `SOCKET_PATH`.
 *
 * **A SECOND COPY OF THE DEFAULT ORIGIN, NAMED.** `http.ts` holds
 * `'http://localhost:4000'` in a constant it does not export, and `http.ts` is
 * one of step 23's files, which this step does not touch. One environment
 * variable (`VITE_PLATFORM_URL`) still moves both. Debt, recorded in step 25.
 */
export function platformSocketUrl(): string {
  const origin: string = import.meta.env.VITE_PLATFORM_URL ?? 'http://localhost:4000';
  return `${origin.replace(/^http/, 'ws')}${SOCKET_PATH}`;
}

/** One request waiting for its reply. */
interface Pending {
  readonly type: SocketRequestType;
  readonly payload: unknown;
  readonly started: number;
  /** `true` once the frame is written; `false` while it waits for the socket to open. */
  sent: boolean;
  /** The frame, kept while unsent so `open` can write it. */
  readonly text: string;
  readonly resolve: (body: unknown) => void;
  readonly reject: (error: Error) => void;
  /** Removes the abort listener. Called whichever way the request ends. */
  readonly unlisten: () => void;
}

/** Counted, not trusted — test A's "spins / frames / settled" and test E read these. */
export interface SocketStats {
  /** Connections this page has opened. ONE, for the life of the page. */
  readonly opens: number;
  readonly framesSent: number;
  readonly repliesDelivered: number;
  /** Case 1: replies that arrived for an abandoned request and were dropped. */
  readonly droppedAbandoned: number;
  /** Case 1: abandoned before they were sent, and so never sent. */
  readonly abandonedUnsent: number;
  /** Case 4: requests rejected because the socket closed with them in flight. */
  readonly rejectedOnClose: number;
  /** Requests refused at once because the socket was already closed. */
  readonly refusedClosed: number;
  /** Frames that matched nothing. A fault: the server only replies. */
  readonly unmatched: number;
  readonly pending: number;
  readonly state: 'connecting' | 'open' | 'closed';
}

export class Socket {
  readonly #url: string;
  readonly #ws: WebSocket;
  #nextId = 1;
  readonly #pending = new Map<number, Pending>();
  /** Case 1: ids whose caller gave up. Emptied as their replies arrive, and on close. */
  readonly #abandoned = new Map<number, { readonly type: SocketRequestType; readonly payload: unknown; readonly started: number }>();
  #state: 'connecting' | 'open' | 'closed' = 'connecting';
  #closedBecause: string | null = null;
  readonly #openedAt: number;

  #framesSent = 0;
  #repliesDelivered = 0;
  #droppedAbandoned = 0;
  #abandonedUnsent = 0;
  #rejectedOnClose = 0;
  #refusedClosed = 0;
  #unmatched = 0;

  constructor(url: string) {
    this.#url = url;
    this.#openedAt = performance.now();
    if (import.meta.env.DEV) log.socket(() => `opening ${url} (one per page load; never reopened — step 27's)`);
    this.#ws = new WebSocket(url);
    this.#ws.addEventListener('open', () => {
      this.#onOpen();
    });
    this.#ws.addEventListener('message', (event: MessageEvent) => {
      this.#onMessage(event.data);
    });
    // The browser fires `error` and then `close`, and tells `error` nothing
    // useful (no reason, by design). The close is where everything happens.
    this.#ws.addEventListener('close', (event: CloseEvent) => {
      this.#onClose(event.code, event.reason);
    });
  }

  /**
   * Ask the platform one of the six questions.
   *
   * Resolves with the reply's payload on a 2xx and rejects otherwise, in the
   * same terms `requestJson` uses, so a source written over this reads like one
   * written over HTTP. `abandon` is step 23's signal: case 1 above.
   */
  request<T extends SocketRequestType>(type: T, payload: SocketRequestPayloads[T], abandon?: AbortSignal): Promise<unknown> {
    const id = this.#nextId++;
    const label = `${type} #${String(id)}`;
    if (import.meta.env.DEV) log.net(() => describeRequest('WS', label, payload));

    if (abandon?.aborted === true) {
      if (import.meta.env.DEV) log.net(() => describeNoReply('WS', label, payload, 0, true));
      return Promise.reject(new Error(`platform: WS ${label} was abandoned by the caller.`));
    }
    if (this.#state === 'closed') {
      this.#refusedClosed += 1;
      const why = this.#closedBecause ?? 'closed';
      if (import.meta.env.DEV) log.net(() => describeNoReply('WS', label, payload, 0, false, `NOT SENT — the socket is ${why}, and it is not reopened (step 27)`));
      return Promise.reject(new Error(
        `platform: WS ${label} could not be sent — the site's socket to ${this.#url} is ${why}.\n` +
          '  It is never reopened in step 25 (reconnection is step 27): reload the page.',
      ));
    }

    const frame: SocketRequest<T> = { id, type, payload };
    return new Promise<unknown>((resolve, reject) => {
      const onAbort = (): void => {
        this.#abandon(id);
      };
      abandon?.addEventListener('abort', onAbort, { once: true });
      const entry: Pending = {
        type,
        payload,
        started: performance.now(),
        sent: false,
        text: JSON.stringify(frame),
        resolve,
        reject,
        unlisten: () => abandon?.removeEventListener('abort', onAbort),
      };
      this.#pending.set(id, entry);
      if (this.#state === 'open') this.#write(entry);
    });
  }

  /** The numbers above, now. */
  stats(): SocketStats {
    return {
      opens: 1,
      framesSent: this.#framesSent,
      repliesDelivered: this.#repliesDelivered,
      droppedAbandoned: this.#droppedAbandoned,
      abandonedUnsent: this.#abandonedUnsent,
      rejectedOnClose: this.#rejectedOnClose,
      refusedClosed: this.#refusedClosed,
      unmatched: this.#unmatched,
      pending: this.#pending.size,
      state: this.#state,
    };
  }

  #write(entry: Pending): void {
    this.#ws.send(entry.text);
    entry.sent = true;
    this.#framesSent += 1;
  }

  #onOpen(): void {
    this.#state = 'open';
    const queued = [...this.#pending.values()].filter((p) => !p.sent);
    if (import.meta.env.DEV) log.socket(() => `OPEN after ${String(Math.round(performance.now() - this.#openedAt))} ms · ${String(queued.length)} queued request(s) sent now`);
    for (const entry of queued) this.#write(entry);
  }

  /** Case 1. The caller gave up: reject now, and remember the id so its reply is dropped. */
  #abandon(id: number): void {
    const entry = this.#pending.get(id);
    if (entry === undefined) return;
    this.#pending.delete(id);
    entry.unlisten();
    const label = `${entry.type} #${String(id)}`;
    if (entry.sent) {
      this.#abandoned.set(id, { type: entry.type, payload: entry.payload, started: entry.started });
    } else {
      // Never left the client, and now never will.
      this.#abandonedUnsent += 1;
    }
    if (import.meta.env.DEV) log.net(() => describeNoReply('WS', label, entry.payload, Math.round(performance.now() - entry.started), true));
    entry.reject(new Error(`platform: WS ${label} was abandoned by the caller.`));
  }

  #onMessage(data: unknown): void {
    let reply: SocketReply;
    try {
      reply = JSON.parse(String(data)) as SocketReply;
    } catch {
      this.#unmatched += 1;
      log.warn(`[socket] a frame arrived that is not JSON, and was dropped: ${String(data).slice(0, 120)}`);
      return;
    }
    if (typeof reply !== 'object' || reply === null || typeof reply.status !== 'number') {
      this.#unmatched += 1;
      log.warn('[socket] a frame arrived that is not a reply envelope, and was dropped:', reply);
      return;
    }
    const id = reply.id;
    const label = `${String(reply.type)} #${id === null ? '?' : String(id)}`;

    const entry = id === null ? undefined : this.#pending.get(id);
    if (entry === undefined) {
      const gaveUp = id === null ? undefined : this.#abandoned.get(id);
      if (gaveUp !== undefined && id !== null) {
        // CASE 1, the far end: delivered to nobody, said out loud.
        this.#abandoned.delete(id);
        this.#droppedAbandoned += 1;
        if (import.meta.env.DEV) {
          const ms = Math.round(performance.now() - gaveUp.started);
          log.net(() => `${describeReply('WS', label, gaveUp.payload, reply.status, ms, reply.payload)}  → DROPPED: its caller abandoned it; not delivered`, () => reply.payload);
        }
        return;
      }
      // Nothing pending, nothing abandoned: the server sent something nobody
      // asked for. In step 25 that cannot happen (nothing is pushed), so it is
      // a fault, not a feature.
      this.#unmatched += 1;
      log.warn(`[socket] a reply for ${label} matches no request on this page (status ${String(reply.status)}); dropped. The platform only ever replies, so this is a fault.`, reply.payload);
      return;
    }

    // CASE 3: found by id. Arrival order was never consulted.
    this.#pending.delete(id as number);
    entry.unlisten();
    const ms = Math.round(performance.now() - entry.started);
    if (import.meta.env.DEV) log.net(() => describeReply('WS', label, entry.payload, reply.status, ms, reply.payload), () => reply.payload);
    this.#repliesDelivered += 1;
    if (reply.status >= 200 && reply.status < 300) {
      entry.resolve(reply.payload);
      return;
    }
    // The same words `requestJson` uses for a non-2xx, with the frame in place
    // of the URL, so an error message reads the same whichever transport sent it.
    entry.reject(new Error(`platform: WS ${label} to ${this.#url} returned HTTP ${String(reply.status)}.\n  ${JSON.stringify(reply.payload)}`));
  }

  /** Case 4. Every request in flight rejects, every later one is refused, and nothing reopens. */
  #onClose(code: number, reason: string): void {
    const wasOpen = this.#state === 'open';
    this.#state = 'closed';
    this.#closedBecause = `closed (code ${String(code)}${reason === '' ? '' : `, ${reason}`})`;
    const inFlight = [...this.#pending.entries()];
    this.#pending.clear();
    const abandoned = this.#abandoned.size;
    this.#abandoned.clear();
    if (import.meta.env.DEV) log.socket(() =>
      `${wasOpen ? 'CLOSED' : 'FAILED TO OPEN'} · code ${String(code)}${reason === '' ? '' : ` (${reason})`} · ` +
      `${String(inFlight.length)} in flight → rejected · ${String(abandoned)} abandoned id(s) forgotten · ` +
      'NOT reopened: every later request fails at once until the page is reloaded (steps 26–27)',
    );
    for (const [id, entry] of inFlight) {
      entry.unlisten();
      this.#rejectedOnClose += 1;
      const label = `${entry.type} #${String(id)}`;
      const ms = Math.round(performance.now() - entry.started);
      if (import.meta.env.DEV) log.net(() => describeNoReply('WS', label, entry.payload, ms, false, `SOCKET CLOSED with this request in flight (code ${String(code)}) → rejected`));
      entry.reject(new Error(
        `platform: the site's socket to ${this.#url} closed (code ${String(code)}) with WS ${label} in flight` +
          `${entry.sent ? '' : ' (it had not been sent)'}. No answer can arrive for it now.`,
      ));
    }
  }
}
