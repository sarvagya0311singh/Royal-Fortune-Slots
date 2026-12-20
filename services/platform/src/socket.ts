// services/platform/src/socket.ts — THE SITE-WIDE SOCKET, SERVER SIDE (step 25, ARCHITECTURE §7.1).
//
// Today: a WebSocket endpoint at `SOCKET_PATH` on the platform's own HTTP
// server. Each frame is one of the six questions the HTTP routes already answer
// (`@rfs/contracts`' envelope), answered by the same `answers.ts` function, and
// replied to with the request's own `id`, the HTTP status, and the HTTP body.
// A `session.open` frame binds the session it creates to the connection it
// arrived on, so no later frame carries a session id. Since step 26 it also
// owns §7.2's two timers for each connection: the HEARTBEAT (a `{t:"ping"}`
// every PING_INTERVAL_MS; two consecutive misses and the connection is declared
// dead) and the IDLE TIMER (reset only by the client's `{t:"input"}`; at
// IDLE_TIMEOUT_MS the connection is closed with CLOSE_IDLE_EXPIRED). However a
// connection ends, its session is RELEASED — once nothing is still being worked
// on for it — and since step 29 that touches no money: the wallet is the
// PLAYER's, and the next connection's session points at the same one. Later:
// unchanged by steps 30–31.
//
// **WHY ITS OWN FILE rather than more of `index.ts`:** that file is HTTP —
// headers, a body stream, a status line. This one is a connection that lives
// for a page load and remembers one thing (its session). The two share only
// `answers.ts`, which is the point: the transports differ, the answers do not.
//
// **REQUEST/RESPONSE, PLUS ONE PUSH.** Every envelope this file sends answers a
// frame that arrived. The one exception, since step 26, is §7.2's `{t:"ping"}` —
// a control message, not an envelope, answered by the client's socket itself
// and never seen above the seam. No balance is pushed (rows 27–28).
//
// **REPLIES GO OUT IN THE ORDER THEIR WORK FINISHES, NOT THE ORDER FRAMES
// ARRIVED.** Each frame is handled on its own; a slow spin does not hold up a
// balance asked after it. The client matches by `id`, never by arrival.
import type { IncomingMessage, Server } from 'node:http';

import type { SocketControl, SocketError, SocketReply, SocketRequestType } from '@rfs/contracts';
import { CLOSE_ACCOUNT_DELETED, CLOSE_IDLE_EXPIRED, CLOSE_SERVER_RESTART, SOCKET_PATH } from '@rfs/contracts';
import { createLogger, rid } from '@rfs/server-log';
import { WebSocketServer } from 'ws';
import type { RawData, WebSocket } from 'ws';

import type { Answer } from './answers.js';
import {
  answerBalance,
  answerPlayerName,
  answerPlayerAvatar, // step 53
  answerPlayerProfile, // step 53
  answerPlayerDelete,
  answerGames,
  answerRound,
  answerSessionOpen,
  answerSlotConfig,
  answerSlotState, // step 89
  answerSpin,
} from './answers.js';
import { ALLOWED_ORIGINS, IDLE_TIMEOUT_MS, PING_INTERVAL_MS, PING_MISSES_ALLOWED } from './config.js';
import type { Storage } from './storage/index.js';
import { describeError } from './secrets.js';

const log = createLogger('platform');

/**
 * The largest frame accepted: the HTTP side's `MAX_BODY_BYTES`, 64 KB, for the
 * same reason (a spin request is about a hundred bytes). **One difference,
 * named:** over HTTP an oversized body is answered 413; `ws` answers an
 * oversized frame by CLOSING the connection (1009), which rejects every request
 * in flight on it. Unreachable from the client, which sends small frames only.
 */
const MAX_FRAME_BYTES = 64 * 1024;

/** The six types, for the "no such type" answer — the socket's version of the 404's route list. */
const TYPES: readonly SocketRequestType[] = ['session.open', 'games', 'slot.config', 'slot.state', 'slot.spin', 'round', 'balance', 'player.name', 'player.delete'];

/**
 * STEP 47: every live connection in THIS process with a session bound, by
 * session id — so DELETE ACCOUNT can close the player's OTHER connections (a
 * second tab) the moment their sessions end. A connection in another process
 * (overlapping deployments) is not here; its next frame is answered 401.
 */
const bySession = new Map<string, Connection>();

/**
 * STEP 62 (debt 122): EVERY live connection in this process, session or not —
 * what a graceful shutdown has to close. `bySession` holds only those with a
 * session bound, and a page that opened its socket but not yet its session
 * must be told "server restarting" too.
 */
const connections = new Set<Connection>();

/** STEP 62: set once a shutdown has begun. A new upgrade is then refused (503). */
let restarting = false;

/**
 * STEP 62: after `close(4003)` the browser answers with its own close frame; a
 * page that never does (a frozen tab, a dead pipe) is terminated after this
 * long, so one silent client cannot hold the shutdown to its hard limit.
 */
const CLOSE_HANDSHAKE_MS = 2_000;

/**
 * STEP 62 (debt 122) — THE SOCKET HALF OF A GRACEFUL SHUTDOWN. Called by
 * `index.ts` on SIGTERM / SIGINT, after the HTTP server stopped listening.
 *
 * 1. No new connection: `restarting` makes `verifyClient` refuse (503).
 * 2. Every connection closes with `CLOSE_SERVER_RESTART` ("server restarting")
 *    — at once if it is working on nothing, otherwise THE MOMENT ITS LAST
 *    IN-FLIGHT FRAME IS ANSWERED. So a spin that was being settled gets its
 *    reply on the open socket, and the client never needs a recovery for it.
 * 3. Resolves when every connection has closed AND its session is released
 *    (`Connection.finished`) — nothing money-related is left half-done, and the
 *    caller may close storage.
 *
 * The caller's hard limit (`SHUTDOWN_LIMIT_MS`) bounds all of it.
 */
export async function closeSocketsForRestart(): Promise<{ readonly connections: number; readonly working: number }> {
  restarting = true;
  const all = [...connections];
  const working = all.reduce((n, c) => n + c.working, 0);
  log.socket(() => `RESTART · closing ${String(all.length)} connection(s) with ${String(CLOSE_SERVER_RESTART)} · ${String(working)} frame(s) in flight, answered first`);
  for (const conn of all) conn.restart();
  await Promise.all(all.map((conn) => conn.finished));
  return { connections: all.length, working };
}

/** Page-load-independent counters, for the boot banner's neighbours and for test C ("count opens server-side"). */
let opened = 0;
let live = 0;
/**
 * Timers armed right now, across every connection — §7.2's two per connection.
 * Printed on every OPEN and CLOSED line, so a leak is a number that climbs
 * (step 26's test I) rather than something somebody has to notice.
 */
let heartbeatsArmed = 0;
let idleTimersArmed = 0;
const armed = (): string => `timers armed: ${String(heartbeatsArmed)} heartbeat, ${String(idleTimersArmed)} idle`;

/**
 * Mount the socket on the platform's HTTP server.
 *
 * **ORIGINS — the same list as CORS, and the same rule.** A browser sends
 * `Origin` on the upgrade; one not in `ALLOWED_ORIGINS` is refused before a
 * connection exists (403, logged). A caller that sends no `Origin` at all is a
 * non-browser — a test script, `wscat` — and is let through, exactly as CORS
 * never stops `curl`: CORS protects a player's browser from another site's
 * page, not the server from a program.
 */
export function attachSocket(server: Server, storage: Storage): void {
  const wss = new WebSocketServer({
    server,
    path: SOCKET_PATH,
    maxPayload: MAX_FRAME_BYTES,
    // The CALLBACK form, because the one-argument form refuses with 401 —
    // measured — and this is not "who are you", it is "not from that page": 403.
    verifyClient: (info: { origin: string; req: IncomingMessage }, done: (ok: boolean, code?: number, message?: string) => void) => {
      // STEP 62: a process that is shutting down takes no new connection.
      if (restarting) {
        log.socket(() => 'REFUSED · this process is shutting down → 503, no connection');
        done(false, 503, 'server restarting');
        return;
      }
      const origin = info.req.headers.origin;
      if (origin === undefined || ALLOWED_ORIGINS.includes(origin)) {
        done(true);
        return;
      }
      log.socket(() => `REFUSED · origin ${origin} is not in ALLOWED_ORIGINS (${ALLOWED_ORIGINS.join(', ')}) → 403, no connection`);
      done(false, 403, 'origin not allowed');
    },
  });

  wss.on('connection', (ws, request) => {
    opened += 1;
    live += 1;
    const conn = new Connection(ws, opened, storage);
    connections.add(conn); // step 62
    log.socket(() => `OPEN #${String(conn.n)} · origin ${request.headers.origin ?? '(none — not a browser)'} · ${String(live)} live · ${String(opened)} opened since start · ${armed()}`);

    ws.on('message', (data: RawData, isBinary: boolean) => {
      void conn.handle(data, isBinary);
    });
    ws.on('close', (code: number, reason: Buffer) => {
      live -= 1;
      log.socket(() =>
        `CLOSED #${String(conn.n)} · code ${String(code)}${reason.length > 0 ? ` (${reason.toString('utf8')})` : ''} · ` +
        `session ${conn.session === null ? 'none' : conn.session.slice(0, 8)} · ${String(conn.frames)} frame(s) answered · ` +
        (conn.working === 0 ? '' : `${String(conn.working)} still being worked on (their replies will be dropped; any round they settle stays settled, §7.4) · `) +
        `${String(live)} live`,
      );
      // AFTER the line, so it names the session; `closed()` stops both timers
      // and releases the session (now, or when in-flight work drains).
      connections.delete(conn); // step 62
      conn.closed();
    });
    // `ws` emits `error` and then `close`; the close line says what happened.
    // Without a listener an `error` event would crash the process.
    ws.on('error', (error: Error) => {
      log.socket(() => `ERROR #${String(conn.n)} · ${error.message}`);
    });
  });
}

/** One browser's connection: its number, its session once opened, and what it is still working on. */
class Connection {
  /** This process's count of connections at the moment this one opened. */
  readonly n: number;
  /**
   * THE SESSION IS A PROPERTY OF THE CONNECTION (step 15's prediction, cashed).
   * `null` until a `session.open` frame succeeds on THIS socket. Every question
   * that needs one gets the same 401 the HTTP route gives a request with no
   * `x-session-id` header — the deciders do not know which transport asked.
   */
  session: string | null = null;
  /** Replies written. */
  frames = 0;
  /** Frames received and not yet answered. The close line reports it. */
  working = 0;

  readonly #ws: WebSocket;
  readonly #storage: Storage;

  // ── §7.2's HEARTBEAT ─────────────────────────────────────────────────────
  /** The ping interval. Armed at OPEN, cleared at CLOSE. */
  #heartbeat: ReturnType<typeof setInterval> | null = null;
  /** True from a ping until its pong. Still true at the next tick = a miss. */
  #unanswered = false;
  /** Consecutive misses. PING_MISSES_ALLOWED of them and the connection is dead. */
  #misses = 0;
  #pings = 0;
  #pingSentAt = 0;
  /** When the first still-unanswered ping went out — the clock test C reads. */
  #firstUnansweredAt: number | null = null;

  // ── §7.2's IDLE TIMER ────────────────────────────────────────────────────
  /** Armed when a session is bound; reset only by `{t:"input"}`. */
  #idle: ReturnType<typeof setTimeout> | null = null;
  #idleDeadline = 0;

  /** Set by `closed()`. A session still being worked on is released when the work drains. */
  #closed = false;

  /** STEP 62: a shutdown asked this connection to close once its in-flight work is answered. */
  #restarting = false;
  /**
   * STEP 62: settles when this connection is closed AND its session released
   * (or it never had one) — what a graceful shutdown waits for before it
   * closes storage.
   */
  readonly finished: Promise<void>;
  #finish: () => void = () => {};

  constructor(ws: WebSocket, n: number, storage: Storage) {
    this.#ws = ws;
    this.n = n;
    this.#storage = storage;
    this.finished = new Promise<void>((resolve) => {
      this.#finish = resolve;
    });
    this.#heartbeat = setInterval(() => {
      this.#beat();
    }, PING_INTERVAL_MS);
    heartbeatsArmed += 1;
  }

  /**
   * One heartbeat tick. If the last ping is still unanswered, that is a miss;
   * PING_MISSES_ALLOWED consecutive misses and the connection is declared dead
   * — `PING_MISSES_ALLOWED × PING_INTERVAL_MS` after the first unanswered ping,
   * 30 s at the real numbers. Dead means `terminate()`: no close handshake,
   * because a pipe that does not answer pings will not answer a close either.
   */
  #beat(): void {
    if (this.#unanswered) {
      this.#misses += 1;
      if (this.#misses >= PING_MISSES_ALLOWED) {
        const since = this.#firstUnansweredAt === null ? 0 : Math.round(performance.now() - this.#firstUnansweredAt);
        log.socket(() => `DEAD #${String(this.n)} · ${String(this.#misses)} consecutive pings unanswered · ${String(since)} ms after the first unanswered ping · terminating, session ${this.session === null ? 'none' : this.session.slice(0, 8)} will be released`);
        this.#ws.terminate();
        return;
      }
      log.socket(() => `MISS #${String(this.n)} · ping ${String(this.#pings)} unanswered (${String(this.#misses)} of ${String(PING_MISSES_ALLOWED)})`);
    } else {
      this.#misses = 0;
      this.#firstUnansweredAt = null;
    }
    this.#pings += 1;
    this.#pingSentAt = performance.now();
    this.#firstUnansweredAt ??= this.#pingSentAt;
    this.#unanswered = true;
    const ping: SocketControl = { t: 'ping' };
    this.#ws.send(JSON.stringify(ping));
    if (log.socket.tracing) log.socket.trace(() => `PING #${String(this.n)} · ${String(this.#pings)}`);
  }

  /** Seconds until the idle timeout, for the log lines that prove what did and did not reset it. */
  #idleLeft(): string {
    if (this.#idle === null) return '';
    return ` · idle ${String(Math.max(0, Math.round((this.#idleDeadline - performance.now()) / 1000)))} s left`;
  }

  /** (Re)arm the idle timer. At a bind, and on every `{t:"input"}` — and NOTHING ELSE. */
  #armIdle(): void {
    if (this.#idle === null) idleTimersArmed += 1;
    else clearTimeout(this.#idle);
    this.#idleDeadline = performance.now() + IDLE_TIMEOUT_MS;
    this.#idle = setTimeout(() => {
      this.#idle = null;
      idleTimersArmed -= 1;
      const reason = `session expired: no player input for ${String(Math.round(IDLE_TIMEOUT_MS / 1000))} s`;
      log.socket(() => `EXPIRED #${String(this.n)} · ${reason} · closing with ${String(CLOSE_IDLE_EXPIRED)}`);
      this.#ws.close(CLOSE_IDLE_EXPIRED, reason);
    }, IDLE_TIMEOUT_MS);
  }

  /** The connection is gone, however it went. Stop both timers; release the session when nothing is in flight. */
  closed(): void {
    if (this.#closed) return;
    this.#closed = true;
    const timersBefore = armed();
    if (this.#heartbeat !== null) {
      clearInterval(this.#heartbeat);
      this.#heartbeat = null;
      heartbeatsArmed -= 1;
    }
    if (this.#idle !== null) {
      clearTimeout(this.#idle);
      this.#idle = null;
      idleTimersArmed -= 1;
    }
    log.socket(() => `TIMERS #${String(this.n)} · cleared · was ${timersBefore} · now ${armed()}`);
    this.#releaseIfDrained();
  }

  /**
   * §7.2: "releases the session". NOT while a frame is still being worked on:
   * a spin mid-settlement whose wallet vanished under it would leave its round
   * OPEN and answer 500. So the release waits for `working` to reach zero —
   * the settlement finishes, its reply is dropped (§7.4), and then the session
   * goes.
   */
  #releaseIfDrained(): void {
    if (!this.#closed || this.working > 0) return;
    if (this.session === null) {
      this.#finish(); // step 62: nothing to release
      return;
    }
    const id = this.session;
    this.session = null;
    if (bySession.get(id) === this) bySession.delete(id);
    this.#storage.sessions.release(id).then(
      () => {
        log.socket(() => `RELEASED #${String(this.n)} · session ${id.slice(0, 8)} ended · no money touched (step 29: the wallet is the player's, not the session's)`);
        this.#finish();
      },
      (error: unknown) => {
        // STEP 62: said, and still finished — a shutdown must not wait for ever on one.
        log.error(`[platform] socket #${String(this.n)}: session ${id.slice(0, 8)} could not be released:`, describeError(error));
        this.#finish();
      },
    );
  }

  /**
   * STEP 62 (debt 122): the process is shutting down. Close with
   * `CLOSE_SERVER_RESTART` now if nothing is in flight; otherwise `handle` does
   * it the moment the last in-flight frame is answered.
   */
  restart(): void {
    if (this.#restarting) return;
    this.#restarting = true;
    this.#closeIfRestartingAndIdle();
  }

  #closeIfRestartingAndIdle(): void {
    if (!this.#restarting || this.working > 0 || this.#closed || this.#ws.readyState !== this.#ws.OPEN) return;
    log.socket(() => `RESTART #${String(this.n)} · closing with ${String(CLOSE_SERVER_RESTART)} (server restarting) · session ${this.session === null ? 'none' : this.session.slice(0, 8)} · ${String(this.frames)} frame(s) answered`);
    this.#ws.close(CLOSE_SERVER_RESTART, 'server restarting');
    setTimeout(() => {
      if (!this.#closed) {
        log.socket(() => `RESTART #${String(this.n)} · no close frame back in ${String(CLOSE_HANDSHAKE_MS)} ms · terminating`);
        this.#ws.terminate();
      }
    }, CLOSE_HANDSHAKE_MS).unref();
  }

  /**
   * STEP 47: this connection's player deleted their account from another
   * connection, which already ended this session. Forget it here (nothing to
   * release) and close, so the page shows CONNECTION LOST.
   */
  closeForDeletedAccount(): void {
    if (this.session !== null && bySession.get(this.session) === this) bySession.delete(this.session);
    this.session = null;
    this.#ws.close(CLOSE_ACCOUNT_DELETED, 'account deleted in another tab');
  }

  /** `{t:"pong"}` and `{t:"input"}`. Anything else with a `t` is ignored and logged. */
  #control(message: { t?: unknown; kind?: unknown }): void {
    if (message.t === 'pong') {
      const rtt = Math.round(performance.now() - this.#pingSentAt);
      this.#unanswered = false;
      this.#misses = 0;
      this.#firstUnansweredAt = null;
      log.socket(() => `PONG #${String(this.n)} · ping ${String(this.#pings)} · ${String(rtt)} ms${this.#idleLeft()} (a pong does NOT reset it)`);
      return;
    }
    if (message.t === 'input') {
      if (this.session === null) {
        log.socket(() => `INPUT #${String(this.n)} · ${String(message.kind)} · no session bound, nothing to keep alive`);
        return;
      }
      const before = this.#idleLeft();
      this.#armIdle();
      log.socket(() => `INPUT #${String(this.n)} · ${String(message.kind)} · idle timer reset${before === '' ? '' : ` (was${before.replace(' · idle', '')})`}${this.#idleLeft()}`);
      return;
    }
    log.socket(() => `IGNORED #${String(this.n)} · control message t=${JSON.stringify(message.t)} is not pong or input`);
  }

  async handle(data: RawData, isBinary: boolean): Promise<void> {
    // CONTROL MESSAGES FIRST (step 26). A text frame whose JSON has `t` is
    // liveness, not a question: no id, no reply, never counted as work.
    if (!isBinary) {
      const control = parseControl(data);
      if (control !== null) {
        this.#control(control);
        return;
      }
    }
    const started = performance.now();
    this.working += 1;
    let id: number | null = null;
    let type = '?';
    let roundId: string | null = null;
    let answer: Answer;
    try {
      const frame = isBinary ? null : parseFrame(data);
      if (frame === null) {
        answer = refuse(400, 'the frame is not a request envelope', 'Send one text frame of JSON: { "id": <integer>, "type": "<one of ' + TYPES.join(' | ') + '>", "payload": { … } }.');
      } else {
        id = frame.id;
        type = frame.type;
        roundId = typeof frame.payload.clientRoundId === 'string' ? frame.payload.clientRoundId : null;
        answer = await this.#answer(frame.type, frame.payload);
      }
    } catch (error) {
      // `answers.ts` never throws; this is the frame-handling code itself.
      log.error(`[platform] socket #${String(this.n)} frame ${type} failed:`, describeError(error)); // step 49
      answer = refuse(500, 'could not answer that frame');
    } finally {
      this.working -= 1;
      this.#releaseIfDrained();
    }

    const reply: SocketReply = { id, type, status: answer.status, payload: answer.body };
    const ms = Math.round(performance.now() - started);
    // The `http` channel, because a frame IS a request and a reply (the
    // conventions table). Same shape as the HTTP line, `WS <type> #<id>` in
    // place of `<METHOD> <path>` — the client's `net` line uses the same words —
    // so `LOG=http` shows both transports in one format.
    const line = (fate: string): string =>
      `WS ${type} #${id === null ? '?' : String(id)} → ${String(answer.status)} · ${String(ms)} ms` +
      (roundId === null ? '' : ` · [${rid(roundId)}]`) + this.#idleLeft() + fate;
    if (this.#ws.readyState !== this.#ws.OPEN) {
      // §7.4 made visible: the work is done — a spin may have settled and moved
      // the wallet — and there is nobody to tell. The client's §7.6 recovery is
      // what finds out, if it can still ask.
      log.http(() => line(` · REPLY DROPPED: connection #${String(this.n)} already closed`));
      return;
    }
    this.#ws.send(JSON.stringify(reply));
    this.frames += 1;
    log.http(() => line(''));
    // STEP 62: a shutdown waiting on this frame closes the connection now, after the reply.
    this.#closeIfRestartingAndIdle();
  }

  async #answer(type: string, payload: Record<string, unknown>): Promise<Answer> {
    const storage = this.#storage;
    switch (type) {
      case 'session.open': {
        // STEP 29: the payload is the `SessionOpenRequest` — the player id the
        // browser kept, passed as the HTTP route passes its parsed body.
        const answer = await answerSessionOpen(storage, 'socket', payload);
        if (answer.status === 200) {
          const opened = (answer.body as { sessionId: string }).sessionId;
          // A second `session.open` on one socket opens a second session and
          // REBINDS, exactly as a second `POST /session/open` hands back a new
          // id: the platform does not police how many sessions a caller opens
          // (the client does, `core/session.ts`). Said, because it is odd.
          if (this.session !== null) {
            log.socket(() => `REBOUND #${String(this.n)} · session ${this.session?.slice(0, 8) ?? ''} → ${opened.slice(0, 8)} (a second session.open on one connection)`);
          }
          if (this.session !== null) bySession.delete(this.session);
          this.session = opened;
          bySession.set(opened, this);
          // The idle timer starts with the session: "five minutes with no
          // player action" is a question about a player, and until a session
          // exists there is no player on this connection. A bind is not
          // input; it starts the clock, it does not feed it.
          this.#armIdle();
          log.socket(() => `BOUND #${String(this.n)} · session ${opened.slice(0, 8)} · every later frame on this connection is this session's${this.#idleLeft()}`);
        }
        return answer;
      }
      case 'games':
        return answerGames();
      case 'slot.config': {
        const gameId = payload.gameId;
        if (typeof gameId !== 'string' || gameId === '') return refuse(400, 'slot.config needs a gameId', 'The HTTP route reads it from the path: GET /slot/:gameId/config. The frame carries it as payload.gameId.');
        return answerSlotConfig(storage, gameId, this.session);
      }
      // STEP 89 (§19.2): the player's state in a game; the same answer as GET /slot/:gameId/state.
      case 'slot.state': {
        const gameId = payload.gameId;
        if (typeof gameId !== 'string' || gameId === '') return refuse(400, 'slot.state needs a gameId', 'The HTTP route reads it from the path: GET /slot/:gameId/state. The frame carries it as payload.gameId.');
        return answerSlotState(storage, gameId, this.session);
      }
      case 'slot.spin': {
        const gameId = payload.gameId;
        if (typeof gameId !== 'string' || gameId === '') return refuse(400, 'slot.spin needs a gameId', 'The HTTP route reads it from the path: POST /slot/:gameId/spin. The frame carries it as payload.gameId, beside the SpinRequest fields.');
        // THE PAYLOAD IS THE `SpinRequest` BODY, passed as the HTTP route passes
        // its parsed body. The extra `gameId` key is ignored by the parser,
        // which reads only the fields it names.
        return answerSpin(storage, gameId, this.session, payload);
      }
      case 'round': {
        const id = payload.clientRoundId;
        return answerRound(storage, this.session, typeof id === 'string' ? id : null);
      }
      case 'balance':
        return answerBalance(storage, this.session);
      case 'player.name':
        // STEP 31: the payload is the `PlayerNameRequest`, as the HTTP route's body is.
        return answerPlayerName(storage, this.session, payload);
      case 'player.avatar':
        // STEP 53: the payload is the `PlayerAvatarRequest`, as the HTTP route's body is.
        return answerPlayerAvatar(storage, this.session, payload);
      case 'player':
        // STEP 53: `GET /player`'s twin — the session's player as stored now.
        return answerPlayerProfile(storage, this.session);
      case 'player.delete': {
        // STEP 47: DELETE ACCOUNT. On success every session of the player has
        // ended; each OTHER connection holding one is closed with
        // CLOSE_ACCOUNT_DELETED, so that tab shows CONNECTION LOST and its tap
        // reconnects as whoever the browser then holds — never this player.
        // THIS connection is left open: its page is showing the deleted screen,
        // and START A NEW GAME reloads it.
        const answer = await answerPlayerDelete(storage, this.session, payload);
        for (const ended of answer.endedSessions ?? []) {
          const other = bySession.get(ended);
          if (other === undefined || other === this) continue;
          log.socket(() => `ACCOUNT DELETED #${String(other.n)} · session ${ended.slice(0, 8)} ended by connection #${String(this.n)} · closing with ${String(CLOSE_ACCOUNT_DELETED)}`);
          other.closeForDeletedAccount();
        }
        return { status: answer.status, body: answer.body };
      }
      default:
        return {
          status: 404,
          body: { error: `no frame type '${type}'`, types: TYPES },
        };
    }
  }
}

/** A control message (`{t: …}`), or `null` when the frame is not one. */
function parseControl(data: RawData): { t?: unknown; kind?: unknown } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText(data));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  return 't' in parsed ? (parsed as { t?: unknown; kind?: unknown }) : null;
}

/** A request envelope, or `null` when the frame is not one. */
function parseFrame(data: RawData): { id: number; type: string; payload: Record<string, unknown> } | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText(data));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
  const f = parsed as { id?: unknown; type?: unknown; payload?: unknown };
  if (typeof f.id !== 'number' || !Number.isSafeInteger(f.id)) return null;
  if (typeof f.type !== 'string') return null;
  const payload = f.payload === undefined ? {} : f.payload;
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
  return { id: f.id, type: f.type, payload: payload as Record<string, unknown> };
}

function rawText(data: RawData): string {
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
  return data.toString('utf8');
}

function refuse(status: number, error: string, hint?: string): Answer {
  const body: SocketError = hint === undefined ? { error } : { error, hint };
  return { status, body };
}
