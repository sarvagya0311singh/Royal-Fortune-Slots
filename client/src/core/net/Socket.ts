// client/src/core/net/Socket.ts — THE SITE-WIDE SOCKET (step 25, ARCHITECTURE §7.1).
//
// Today: ONE WebSocket at a time to the platform — opened by `main.ts` when the
// page loads, and since step 26 opened AGAIN only when the player presses
// RECONNECT (`connect()`; never silently — until step 62, which also lets the
// connection machine reconnect by itself after a 4003 or a 1006, the owner's
// ruling on debt 122) — and the PENDING MAP that turns its frames back into
// request/response: `request(type, payload, abandon?)` returns a promise that
// settles exactly as `http.ts`'s `requestJson` does — the body on a 2xx, an
// `Error` otherwise. `SocketSpinSource` and `SocketLobbySource` both talk
// through this one object. Step 26 added §7.2's half that lives here: it answers
// the server's `{t:"ping"}` with `{t:"pong"}` at once, carries the input layer's
// `{t:"input"}`, and tells `onClose` subscribers the close code — which is how
// the connection machine (`connection.ts`) tells SESSION EXPIRED from
// CONNECTION LOST. It decides nothing about either. Later: step 27 resumed a
// round across a reconnect without touching this file — the round query goes
// down whichever connection `connect()` last made, which is the point.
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
//    a dead server does. Step 25 named the difference this made (debt 66: a
//    closed socket never came back, so recovery asked for ever). Step 26 closes
//    it above this file: any close raises the blocking overlay, and RECONNECT
//    calls `connect()` for a NEW connection and a new session.
//
// **NOTHING IS PUSHED.** A frame whose `id` matches nothing pending or
// abandoned is a fault (the server only ever replies), reported with
// `log.warn` and dropped.
import type { InputKind, SocketControl, SocketReply, SocketRequest, SocketRequestPayloads, SocketRequestType } from '@rfs/contracts';
import { SOCKET_PATH } from '@rfs/contracts';

import { log } from '../log';
import { describeNoReply, describeReply, describeRequest, forConsole } from '../netSummary';
import { isAccountDeleted, reportAccountDeleted } from './accountDeleted';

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
  /** Connections this page has opened: one at load, one more per RECONNECT (step 26). */
  readonly opens: number;
  /** §7.2: pings the server sent, and pongs this page answered with. */
  readonly pingsReceived: number;
  readonly pongsSent: number;
  readonly lastClose: { readonly code: number; readonly reason: string } | null;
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
  /** The current connection. Replaced by `connect()`; an old one's events are ignored by identity. */
  #ws!: WebSocket;
  #opens = 0;
  /** Step 26: who to tell when a connection closes, and with what code. */
  readonly #closeListeners = new Set<(code: number, reason: string) => void>();
  #pingsReceived = 0;
  #pongsSent = 0;
  /** DEV only — step 26's test C: stop answering pings, so the server's heartbeat can be seen to work. */
  #pongsStopped = false;
  /** The last close's code and reason — what the connection machine was told. */
  #lastClose: { readonly code: number; readonly reason: string } | null = null;
  #nextId = 1;
  readonly #pending = new Map<number, Pending>();
  /** Case 1: ids whose caller gave up. Emptied as their replies arrive, and on close. */
  readonly #abandoned = new Map<number, { readonly type: SocketRequestType; readonly payload: unknown; readonly started: number }>();
  #state: 'connecting' | 'open' | 'closed' = 'connecting';
  #closedBecause: string | null = null;
  #openedAt = 0;

  #framesSent = 0;
  #repliesDelivered = 0;
  #droppedAbandoned = 0;
  #abandonedUnsent = 0;
  #rejectedOnClose = 0;
  #refusedClosed = 0;
  #unmatched = 0;

  constructor(url: string) {
    this.#url = url;
    this.#open();
  }

  /**
   * RECONNECT (step 26): open a NEW connection after the last one closed. Only
   * the connection machine calls it: on entering CONNECTING from LOST or
   * EXPIRED (the player pressed RECONNECT), and since step 62 for each attempt
   * of an AUTOMATIC reconnect after a 4003 or a 1006 (RECONNECTING). A no-op on
   * a socket that is not closed.
   */
  connect(): void {
    if (this.#state !== 'closed') return;
    this.#state = 'connecting';
    this.#closedBecause = null;
    this.#open();
  }

  #open(): void {
    this.#opens += 1;
    this.#openedAt = performance.now();
    const url = this.#url;
    const n = this.#opens;
    if (import.meta.env.DEV) log.socket(() => `opening ${url} (connection ${String(n)} on this page${n === 1 ? '' : ' — RECONNECT'})`);
    const ws = new WebSocket(url);
    this.#ws = ws;
    // EVERY HANDLER CHECKS IDENTITY. After a RECONNECT the old connection may
    // still deliver a late `close`; it must not close the new one's pending map.
    ws.addEventListener('open', () => {
      if (ws === this.#ws) this.#onOpen();
    });
    ws.addEventListener('message', (event: MessageEvent) => {
      if (ws === this.#ws) this.#onMessage(event.data);
    });
    // The browser fires `error` and then `close`, and tells `error` nothing
    // useful (no reason, by design). The close is where everything happens.
    ws.addEventListener('close', (event: CloseEvent) => {
      if (ws === this.#ws) this.#onClose(event.code, event.reason);
    });
  }

  /** Step 26: be told when a connection closes, with its code. Returns its own remover. */
  onClose(listener: (code: number, reason: string) => void): () => void {
    this.#closeListeners.add(listener);
    return (): void => {
      this.#closeListeners.delete(listener);
    };
  }

  /**
   * Step 26: tell the server a genuine player gesture happened — the ONLY thing
   * that resets its idle timer (§7.2). The connection machine calls this from
   * its `INPUT` self-transition, i.e. only while `READY`. `false` if there is no
   * open connection to say it on.
   */
  input(kind: InputKind): boolean {
    if (this.#state !== 'open') return false;
    const message: SocketControl = { t: 'input', kind };
    this.#ws.send(JSON.stringify(message));
    if (import.meta.env.DEV) log.socket(() => `→ input · ${kind} (resets the server's idle timer)`);
    return true;
  }

  /** DEV only: stop (or resume) answering pings. Step 26's test C — the heartbeat must kill this connection. */
  debugStopPonging(stopped: boolean): void {
    this.#pongsStopped = stopped;
    if (import.meta.env.DEV) log.socket(() => (stopped ? 'PONGS STOPPED (debug) — the server should declare this connection dead' : 'pongs resumed (debug)'));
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
      if (import.meta.env.DEV) log.net(() => describeNoReply('WS', label, payload, 0, false, `NOT SENT — the socket is ${why} (reopened by RECONNECT, or by itself after 4003 / 1006)`));
      return Promise.reject(new Error(
        `platform: WS ${label} could not be sent — the site's socket to ${this.#url} is ${why}.\n` +
          '  It is reopened by RECONNECT (step 26), or by itself after a server restart or an abnormal close (step 62).',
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
      opens: this.#opens,
      pingsReceived: this.#pingsReceived,
      pongsSent: this.#pongsSent,
      lastClose: this.#lastClose,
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
    // §7.2's HEARTBEAT (step 26). The one frame the server sends unasked. Not
    // an envelope and never looked up: answered here, at once, automatically,
    // and nothing above the seam ever hears of it.
    if (typeof reply === 'object' && reply !== null && (reply as { t?: unknown }).t === 'ping') {
      this.#pingsReceived += 1;
      if (this.#pongsStopped) {
        if (import.meta.env.DEV) log.socket(() => `← ping ${String(this.#pingsReceived)} · NOT answered (debug: pongs stopped)`);
        return;
      }
      const pong: SocketControl = { t: 'pong' };
      this.#ws.send(JSON.stringify(pong));
      this.#pongsSent += 1;
      if (import.meta.env.DEV) log.socket(() => `← ping ${String(this.#pingsReceived)} → pong`);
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
          log.net(() => `${describeReply('WS', label, gaveUp.payload, reply.status, ms, reply.payload)}  → DROPPED: its caller abandoned it; not delivered`, () => forConsole(reply.payload));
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
    if (import.meta.env.DEV) log.net(() => describeReply('WS', label, entry.payload, reply.status, ms, reply.payload), () => forConsole(reply.payload));
    this.#repliesDelivered += 1;
    if (reply.status >= 200 && reply.status < 300) {
      entry.resolve(reply.payload);
      return;
    }
    // STEP 49 (debt 133): refused because the account was deleted (through
    // another platform process, which could not close this socket). Reported;
    // the request still rejects exactly as before.
    if (isAccountDeleted(reply.status, reply.payload)) reportAccountDeleted(`WS ${label} → 401 account_deleted`);
    // The same words `requestJson` uses for a non-2xx, with the frame in place
    // of the URL, so an error message reads the same whichever transport sent it.
    entry.reject(new Error(`platform: WS ${label} to ${this.#url} returned HTTP ${String(reply.status)}.\n  ${JSON.stringify(reply.payload)}`));
  }

  /** Case 4. Every request in flight rejects, every later one is refused, and nothing reopens. */
  #onClose(code: number, reason: string): void {
    const wasOpen = this.#state === 'open';
    this.#lastClose = { code, reason };
    this.#state = 'closed';
    this.#closedBecause = `closed (code ${String(code)}${reason === '' ? '' : `, ${reason}`})`;
    const inFlight = [...this.#pending.entries()];
    this.#pending.clear();
    const abandoned = this.#abandoned.size;
    this.#abandoned.clear();
    if (import.meta.env.DEV) log.socket(() =>
      `${wasOpen ? 'CLOSED' : 'FAILED TO OPEN'} · code ${String(code)}${reason === '' ? '' : ` (${reason})`} · ` +
      `${String(inFlight.length)} in flight → rejected · ${String(abandoned)} abandoned id(s) forgotten · ` +
      'not reopened until RECONNECT: every request fails at once until then',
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
    // Step 26: AFTER the rejections, so a spin's REQUEST_FAILED (from its
    // rejection, on a later microtask) and the overlay (from this) both happen,
    // and the machine is told the code it needs: CLOSE_IDLE_EXPIRED or anything else.
    for (const listener of [...this.#closeListeners]) listener(code, reason);
  }
}
