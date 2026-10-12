// services/platform/src/socket.ts — THE SITE-WIDE SOCKET, SERVER SIDE (step 25, ARCHITECTURE §7.1).
//
// Today: a WebSocket endpoint at `SOCKET_PATH` on the platform's own HTTP
// server. Each frame is one of the six questions the HTTP routes already answer
// (`@rfs/contracts`' envelope), answered by the same `answers.ts` function, and
// replied to with the request's own `id`, the HTTP status, and the HTTP body.
// A `session.open` frame binds the session it creates to the connection it
// arrived on, so no later frame carries a session id. Later: step 26 adds the
// heartbeat and the idle timer HERE (§7.2) — this file owns the connection's
// life — and step 27's resume asks its question through it.
//
// **WHY ITS OWN FILE rather than more of `index.ts`:** that file is HTTP —
// headers, a body stream, a status line. This one is a connection that lives
// for a page load and remembers one thing (its session). The two share only
// `answers.ts`, which is the point: the transports differ, the answers do not.
//
// **REQUEST/RESPONSE ONLY. NOTHING HERE SENDS A FRAME NOBODY ASKED FOR.** Every
// `send` below answers a frame that arrived. No balance is pushed, no ping is
// sent: those are rows 26 and 27, and the moment one exists something above the
// client's seam has to learn to receive it.
//
// **REPLIES GO OUT IN THE ORDER THEIR WORK FINISHES, NOT THE ORDER FRAMES
// ARRIVED.** Each frame is handled on its own; a slow spin does not hold up a
// balance asked after it. The client matches by `id`, never by arrival.
import type { IncomingMessage, Server } from 'node:http';

import type { SocketError, SocketReply, SocketRequestType } from '@rfs/contracts';
import { SOCKET_PATH } from '@rfs/contracts';
import { createLogger, rid } from '@rfs/server-log';
import { WebSocketServer } from 'ws';
import type { RawData, WebSocket } from 'ws';

import type { Answer } from './answers.js';
import {
  answerBalance,
  answerGames,
  answerRound,
  answerSessionOpen,
  answerSlotConfig,
  answerSpin,
} from './answers.js';
import { ALLOWED_ORIGINS } from './config.js';
import type { Storage } from './storage/index.js';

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
const TYPES: readonly SocketRequestType[] = ['session.open', 'games', 'slot.config', 'slot.spin', 'round', 'balance'];

/** Page-load-independent counters, for the boot banner's neighbours and for test C ("count opens server-side"). */
let opened = 0;
let live = 0;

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
    log.socket(() => `OPEN #${String(conn.n)} · origin ${request.headers.origin ?? '(none — not a browser)'} · ${String(live)} live · ${String(opened)} opened since start`);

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

  constructor(ws: WebSocket, n: number, storage: Storage) {
    this.#ws = ws;
    this.n = n;
    this.#storage = storage;
  }

  async handle(data: RawData, isBinary: boolean): Promise<void> {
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
      log.error(`[platform] socket #${String(this.n)} frame ${type} failed:`, error);
      answer = refuse(500, 'could not answer that frame');
    } finally {
      this.working -= 1;
    }

    const reply: SocketReply = { id, type, status: answer.status, payload: answer.body };
    const ms = Math.round(performance.now() - started);
    // The `http` channel, because a frame IS a request and a reply (the
    // conventions table). Same shape as the HTTP line, `WS <type> #<id>` in
    // place of `<METHOD> <path>` — the client's `net` line uses the same words —
    // so `LOG=http` shows both transports in one format.
    const line = (fate: string): string =>
      `WS ${type} #${id === null ? '?' : String(id)} → ${String(answer.status)} · ${String(ms)} ms` +
      (roundId === null ? '' : ` · [${rid(roundId)}]`) + fate;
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
  }

  async #answer(type: string, payload: Record<string, unknown>): Promise<Answer> {
    const storage = this.#storage;
    switch (type) {
      case 'session.open': {
        const answer = await answerSessionOpen(storage);
        if (answer.status === 200) {
          const opened = (answer.body as { sessionId: string }).sessionId;
          // A second `session.open` on one socket opens a second session and
          // REBINDS, exactly as a second `POST /session/open` hands back a new
          // id: the platform does not police how many sessions a caller opens
          // (the client does, `core/session.ts`). Said, because it is odd.
          if (this.session !== null) {
            log.socket(() => `REBOUND #${String(this.n)} · session ${this.session?.slice(0, 8) ?? ''} → ${opened.slice(0, 8)} (a second session.open on one connection)`);
          }
          this.session = opened;
          log.socket(() => `BOUND #${String(this.n)} · session ${opened.slice(0, 8)} · every later frame on this connection is this session's`);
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
      default:
        return {
          status: 404,
          body: { error: `no frame type '${type}'`, types: TYPES },
        };
    }
  }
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
