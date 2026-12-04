// services/platform/test/shutdown.test.ts — the socket half of a graceful
// shutdown (step 62, debt 122).
//
// Today: the BUILT `attachSocket` and `closeSocketsForRestart` on a real HTTP
// server (an ephemeral port) with in-memory storage, and a real `ws` client in
// place of the browser. Proves: a frame still being answered gets its reply
// BEFORE the 4003 close; an idle connection is closed with 4003 "server
// restarting"; the shutdown resolves only once the sessions are released; a new
// connection during the shutdown is refused (503). Later: anything else the
// shutdown waits for gets its case here.
//
// WHY NOT index.ts's `shutdown` itself: that file starts a listening server and
// opens storage the moment it is imported, and its last act is `process.exit`.
// The order it runs (stop listening, close sockets, close storage, exit) is
// proved in the step doc against the real process under Compose; this file
// proves the part with the rules in it.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, test } from 'node:test';

import { CLOSE_SERVER_RESTART, SOCKET_PATH } from '@rfs/contracts';
import { WebSocket } from 'ws';

process.env.SLOT_SERVICES = 'test-game=http://slot.invalid';
const { attachSocket, closeSocketsForRestart } = await import('../dist/socket.js');
const { createInMemoryStorage } = await import('../dist/storage/InMemoryRepository.js');

// A FAILED ASSERTION MUST NOT HANG THE RUN (found when this test was first made to
// fail): the server and the clients are closed here, whatever the test did, and
// the test itself has a timeout, so a mutation that never resolves fails instead.
const server = createServer();
const clients: WebSocket[] = [];
after(() => {
  for (const ws of clients) ws.terminate();
  server.closeAllConnections();
  server.close();
});

/** What one client saw, in order: replies by type, then the close. */
interface Seen {
  readonly events: string[];
  readonly closed: Promise<{ code: number; reason: string }>;
  readonly ws: WebSocket;
  ask(id: number, type: string, payload: unknown): Promise<{ status: number; payload: { sessionId?: string } }>;
}

function connect(port: number): Promise<Seen> {
  const ws = new WebSocket(`ws://127.0.0.1:${String(port)}${SOCKET_PATH}`);
  clients.push(ws);
  const events: string[] = [];
  const waiting = new Map<number, (reply: { status: number; payload: { sessionId?: string } }) => void>();
  ws.on('message', (data) => {
    const frame = JSON.parse(String(data)) as { t?: string; id?: number; type?: string; status: number; payload: { sessionId?: string } };
    if (frame.t !== undefined) return; // a ping
    events.push(`reply ${String(frame.type)} ${String(frame.status)}`);
    if (frame.id !== undefined) waiting.get(frame.id)?.(frame);
  });
  const closed = new Promise<{ code: number; reason: string }>((resolve) => {
    ws.on('close', (code, reason) => {
      events.push(`close ${String(code)}`);
      resolve({ code, reason: reason.toString('utf8') });
    });
  });
  return new Promise((resolve, reject) => {
    ws.on('open', () => {
      resolve({
        events,
        closed,
        ws,
        ask: (id, type, payload) =>
          new Promise((settle) => {
            waiting.set(id, settle);
            ws.send(JSON.stringify({ id, type, payload }));
          }),
      });
    });
    ws.on('error', reject);
  });
}

test('a graceful shutdown: in-flight frames answered first, then 4003; sessions released; new connections refused', { timeout: 10_000 }, async () => {
  const storage = createInMemoryStorage();
  attachSocket(server, storage);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;

  // Two pages: A will have a frame in flight when the shutdown starts; B is idle.
  const a = await connect(port);
  const b = await connect(port);
  const openA = await a.ask(1, 'session.open', { playerId: null });
  const openB = await b.ask(1, 'session.open', { playerId: null });
  assert.equal(openA.status, 200);
  const sessionA = openA.payload.sessionId ?? '';
  const sessionB = openB.payload.sessionId ?? '';
  assert.ok((await storage.sessions.find(sessionA)) !== undefined, 'A has a live session');

  // A's slot.config goes to a "slot service" that answers after 300 ms.
  globalThis.fetch = (() =>
    new Promise((resolve) => {
      setTimeout(() => {
        resolve(new Response(JSON.stringify({ schemaVersion: 1, gameId: 'test-game' }), { status: 200, headers: { 'content-type': 'application/json' } }));
      }, 300);
    })) as typeof fetch;
  a.ws.send(JSON.stringify({ id: 2, type: 'slot.config', payload: { gameId: 'test-game' } }));
  await new Promise((resolve) => setTimeout(resolve, 50)); // the frame is now being worked on

  const done = closeSocketsForRestart();
  const [closedA, closedB, summary] = await Promise.all([a.closed, b.closed, done]);

  assert.deepEqual(closedB, { code: CLOSE_SERVER_RESTART, reason: 'server restarting' }, 'the idle page: 4003 at once');
  assert.deepEqual(closedA, { code: CLOSE_SERVER_RESTART, reason: 'server restarting' });
  assert.deepEqual(a.events.slice(-2), ['reply slot.config 200', `close ${String(CLOSE_SERVER_RESTART)}`], 'the in-flight reply arrived BEFORE the close');
  assert.equal(summary.connections, 2);
  assert.equal(summary.working, 1);
  // Resolved only after the releases: both sessions are gone now.
  assert.equal(await storage.sessions.find(sessionA), undefined, "A's session released");
  assert.equal(await storage.sessions.find(sessionB), undefined, "B's session released");

  // A page that tries to connect during the shutdown is refused.
  const refused = await new Promise<number>((resolve) => {
    const late = new WebSocket(`ws://127.0.0.1:${String(port)}${SOCKET_PATH}`);
    clients.push(late);
    late.on('unexpected-response', (_request, response) => {
      resolve(response.statusCode ?? 0);
    });
    late.on('open', () => {
      resolve(101);
    });
    late.on('error', () => {});
  });
  assert.equal(refused, 503);
});
