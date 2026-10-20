// ---------------------------------------------------------------------------
// tools/drop-proxy — `pnpm drop-proxy`: drop the site's socket at a chosen
// moment, with the platform ALIVE. Step 27.
//
// TODAY. A WebSocket proxy on :4201 in front of the platform's socket
// (ws://localhost:4000/socket). Every frame passes through untouched until you
// arm a mode, and then, ONCE, it does one of these:
//
//   dropSpinReply    forward the next `slot.spin`, let the platform SETTLE it,
//                    swallow the reply and kill the connection — §7.5's "the
//                    request arrived and the reply was lost". Step 27's test A.
//   dropSpinBefore   kill the connection instead of forwarding the next
//                    `slot.spin` — "the request never arrived". Test E.
//   dropRoundReply   forward the next `round` question, swallow its answer,
//                    kill — a second drop during the resume. Test G.
//   /__kill          kill every connection now (IDLE, mid-landing, Stage A/B).
//
// "Kill" is `terminate()` on the browser's side (the page sees close code
// 1006, as from a dead network) and a close on the platform's side (it logs
// CLOSED and releases the session, as step 26 built). LATER: nothing — phase
// 2's test tooling may replace it.
//
// WHY IT EXISTS: row 27 is CONNECTION-level. Every one of its tests needs a
// live platform and a dropped socket, and killing the platform is row 28's,
// parked there by the process-death rule. Nothing in the browser can lose ONE
// reply after the server has settled the round; something between the two
// has to.
//
// WHY IN `tools/` AND NOT IN THE APP: it is a test instrument, like
// `lambda-local`. Putting a "drop the next reply" switch inside `Socket.ts`
// would ship test machinery in the transport the step is testing.
//
// ITS ONE BORROWED DEPENDENCY: `ws`, resolved from the platform's own
// node_modules (it is the library the platform's socket is built on). No new
// dependency is installed; `tools/` is not a workspace package.
//
// USE IT WITH THE SOCKET COLUMN ONLY. It proxies `/socket` and nothing else, so
// `?transport=http` pointed at it would find no HTTP routes.
//
//   pnpm drop-proxy
//   VITE_PLATFORM_URL=http://localhost:4201 pnpm dev
//   curl 'localhost:4201/__mode?m=dropSpinReply'      (or fetch() it from the console)
// ---------------------------------------------------------------------------

import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const REPO = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const require = createRequire(resolve(REPO, 'services/platform/package.json'));
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.DROP_PROXY_PORT ?? 4201);
const UPSTREAM = process.env.UPSTREAM ?? 'ws://localhost:4000/socket';
const MODES = ['dropSpinReply', 'dropSpinBefore', 'dropRoundReply', 'none'];

const t0 = Date.now();
const say = (line: string): void => {
  console.log(`[drop-proxy] ${String(Date.now() - t0).padStart(7)} ms  ${line}`);
};

/** The armed mode. One-shot: it fires once, then goes back to `none`. */
let mode = 'none';
const live = new Set<{ kill: (why: string) => void }>();
let opened = 0;

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  res.setHeader('access-control-allow-origin', '*');
  if (url.pathname === '/__mode') {
    const next = url.searchParams.get('m') ?? 'none';
    if (!MODES.includes(next)) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: `no mode '${next}'`, modes: MODES }));
      return;
    }
    mode = next;
    say(`ARMED ${mode}`);
    res.end(JSON.stringify({ mode }));
    return;
  }
  if (url.pathname === '/__kill') {
    const n = live.size;
    for (const c of [...live]) c.kill('/__kill');
    say(`KILL ${String(n)} connection(s)`);
    res.end(JSON.stringify({ killed: n }));
    return;
  }
  res.statusCode = 404;
  res.end(`drop-proxy: GET /__mode?m=${MODES.join('|')} or GET /__kill`);
});

const wss = new WebSocketServer({ server, path: '/socket' });
wss.on('connection', (browser: InstanceType<typeof WebSocket>) => {
  opened += 1;
  const n = opened;
  const up = new WebSocket(UPSTREAM);
  const queue: string[] = [];
  /** Frame ids whose REPLY is to be swallowed. */
  const watched = new Set<number>();
  let dead = false;
  const conn = {
    kill(why: string): void {
      if (dead) return;
      dead = true;
      live.delete(conn);
      say(`#${String(n)} DROPPED (${why}) · browser terminated (1006) · platform side closed`);
      browser.terminate();
      up.close();
    },
  };
  live.add(conn);
  say(`#${String(n)} OPEN`);

  up.on('open', () => {
    for (const text of queue) up.send(text);
    queue.length = 0;
  });
  browser.on('message', (data: Buffer) => {
    const text = data.toString();
    const frame = parse(text);
    if (frame !== null) {
      say(`#${String(n)} → ${frame.type} #${String(frame.id)}${frame.round === null ? '' : ` [${frame.round.slice(0, 8)}]`}`);
      if (mode === 'dropSpinBefore' && frame.type === 'slot.spin') {
        mode = 'none';
        conn.kill('slot.spin never forwarded: the platform will never see it');
        return;
      }
      if ((mode === 'dropSpinReply' && frame.type === 'slot.spin') || (mode === 'dropRoundReply' && frame.type === 'round')) {
        mode = 'none';
        watched.add(frame.id);
      }
    }
    if (up.readyState === WebSocket.OPEN) up.send(text);
    else queue.push(text);
  });
  up.on('message', (data: Buffer) => {
    const text = data.toString();
    const frame = parse(text);
    if (frame !== null && watched.has(frame.id)) {
      watched.delete(frame.id);
      say(`#${String(n)} ← ${frame.type} #${String(frame.id)} SWALLOWED — the platform answered; the browser will never hear it`);
      conn.kill(`${frame.type} reply swallowed`);
      return;
    }
    if (!dead) browser.send(text);
  });
  browser.on('close', () => {
    if (dead) return;
    dead = true;
    live.delete(conn);
    up.close();
  });
  // Pass the platform's own close through — 4001 (session expired) must reach
  // the page as 4001, or the overlay would say CONNECTION LOST for an idle timeout.
  up.on('close', (code: number) => {
    if (dead) return;
    dead = true;
    live.delete(conn);
    browser.close(code === 4001 ? 4001 : 1011, code === 4001 ? 'session expired' : 'upstream closed');
  });
  up.on('error', (error: Error) => {
    say(`#${String(n)} platform error: ${error.message} (is \`pnpm platform\` running on :4000?)`);
  });
  browser.on('error', () => {});
});

server.listen(PORT, () => {
  say(`listening on :${String(PORT)} → ${UPSTREAM} · arm with GET /__mode?m=${MODES.join('|')} · GET /__kill`);
});

/** A request or reply envelope's id, type and round id — or null for a control message (`{t:…}`). */
function parse(text: string): { id: number; type: string; round: string | null } | null {
  try {
    const f = JSON.parse(text) as { id?: unknown; type?: unknown; payload?: { clientRoundId?: unknown } };
    if (typeof f.id !== 'number' || typeof f.type !== 'string') return null;
    const round = typeof f.payload?.clientRoundId === 'string' ? f.payload.clientRoundId : null;
    return { id: f.id, type: f.type, round };
  } catch {
    return null;
  }
}
