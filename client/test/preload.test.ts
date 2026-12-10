// client/test/preload.test.ts — the loader's rules (step 67; the owner's L3, L4,
// L7, L8 of 2026-12-10).
//
// Today: a screen's list from the manifest (each sheet once, the lane's file, no
// duplicate, a hole throws); the progress (by bytes where the size is known, never
// backwards, exactly 1 only after the last decode); a file retried twice and then
// named as failed, and a second request retrying ONLY that file; a later request
// jumping the queue; the visit's cache (a second request downloads nothing).
// Later: a change to any of these rules is a change to this file first.
//
// WHY IT RUNS IN NODE: `core/preload.ts` reaches the browser only through
// `PreloadDeps`. Here `fetch` answers with Node's own `Response` over a stream the
// test feeds by hand, so the bytes arrive exactly when the test says; `decode`
// resolves when the test says. The real browser path is proved in steps 68 and 69.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createPreloader, idsWithPrefix, listFor, PRELOAD_CONCURRENCY, PreloadFailure } from '../src/core/preload.ts';
import type { PreloadDeps } from '../src/core/preload.ts';

/** A file the test controls: its stream, its declared size, whether to fail. */
interface Wire {
  push(bytes: number): void;
  end(): void;
  /** The connection breaks mid-file. */
  fail(): void;
}

/** A fake network: every request is held until the test feeds it. */
function fakeNet(options: { sizes?: Record<string, number | null>; failures?: Record<string, number> } = {}) {
  const wires = new Map<string, Wire>();
  const requests: string[] = [];
  const decodes = new Map<string, () => void>();
  const failuresLeft = new Map(Object.entries(options.failures ?? {}));
  const deps: PreloadDeps = {
    fetch(url) {
      requests.push(url);
      const left = failuresLeft.get(url) ?? 0;
      if (left > 0) {
        failuresLeft.set(url, left - 1);
        return Promise.resolve(new Response('', { status: 503 }));
      }
      let controller!: ReadableStreamDefaultController<Uint8Array>;
      const body = new ReadableStream<Uint8Array>({
        start(c) {
          controller = c;
        },
      });
      wires.set(url, {
        push: (n) => controller.enqueue(new Uint8Array(n)),
        end: () => controller.close(),
        fail: () => controller.error(new Error('connection reset')),
      });
      const size = options.sizes?.[url];
      const headers: Record<string, string> = { 'content-type': 'image/png' };
      if (size !== null && size !== undefined) headers['content-length'] = String(size);
      return Promise.resolve(new Response(body, { status: 200, headers }));
    },
    decode(_blob, url) {
      return new Promise((resolve) => {
        decodes.set(url, () => resolve({ paintUrl: `blob:${url}`, image: { url }, width: 10, height: 20 }));
      });
    },
    wait: () => Promise.resolve(),
  };
  return { deps, wires, requests, decodes };
}

/** Let every pending promise and stream read run. */
const settle = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

/** Feed a whole file, then decode it. */
async function deliver(net: ReturnType<typeof fakeNet>, url: string, bytes: number): Promise<void> {
  await settle();
  const wire = net.wires.get(url);
  assert.ok(wire, `no request for ${url}`);
  wire.push(bytes);
  wire.end();
  await settle();
  const decode = net.decodes.get(url);
  assert.ok(decode, `${url} was never handed to the decoder`);
  decode();
  await settle();
}

// ─── the list ───────────────────────────────────────────────────────────────

const fakePack = {
  frames: {
    'topbar.home': '/assets/v1/shell@2x.png',
    'topbar.menu': '/assets/v1/shell@2x.png',
    'lobby.bg': '/assets/v1/lobby-bg@2x.jpg',
    'ui.toggle.on': '/assets/v1/kit3@2x.png',
    'ui.loading.track': '/assets/v1/kit3@2x.png',
  } as Record<string, string>,
  frameFor(id: string) {
    const url = this.frames[id];
    if (url === undefined) throw new Error(`assets: unknown id '${id}'`);
    return { imageUrl: url } as ReturnType<import('../src/core/assets.ts').Assets['frameFor']>;
  },
  ids() {
    return Object.keys(this.frames);
  },
};

test('the list: each sheet once, each loose file, in the order first named, on the lane the manifest chose', () => {
  assert.deepEqual(listFor(fakePack, ['topbar.home', 'lobby.bg', 'topbar.menu', 'ui.toggle.on', 'ui.loading.track']), [
    '/assets/v1/shell@2x.png',
    '/assets/v1/lobby-bg@2x.jpg',
    '/assets/v1/kit3@2x.png',
  ]);
  assert.deepEqual(listFor(fakePack, []), []);
});

test('the list: an id the manifest does not hold throws (a list with a hole is a screen in pieces)', () => {
  assert.throws(() => listFor(fakePack, ['topbar.home', 'topbar.nothing']), /unknown id 'topbar.nothing'/);
});

test('the list: a family by prefix', () => {
  assert.deepEqual(idsWithPrefix(fakePack, ['topbar.', 'lobby.']), ['topbar.home', 'topbar.menu', 'lobby.bg']);
  assert.deepEqual(listFor(fakePack, idsWithPrefix(fakePack, ['ui.'])), ['/assets/v1/kit3@2x.png']);
});

// ─── progress ───────────────────────────────────────────────────────────────

test('progress is by BYTES where the sizes are known: the 1,000-byte file is a tenth of the bar, not half', async () => {
  const net = fakeNet({ sizes: { '/a.png': 1_000, '/b.png': 9_000 } });
  const loader = createPreloader(net.deps);
  const job = loader.load(['/a.png', '/b.png']);
  await deliver(net, '/a.png', 1_000);
  // /b.png's headers have arrived (it started with /a.png), so its 9,000 bytes weigh.
  assert.ok(Math.abs(job.progress() - 0.1) < 1e-9, `expected 0.1, got ${String(job.progress())}`);
  await deliver(net, '/b.png', 9_000);
  await job.done;
  assert.equal(job.progress(), 1);
});

test('progress by FILES when no size is said', async () => {
  const net = fakeNet({ sizes: { '/a.png': null, '/b.png': null } });
  const loader = createPreloader(net.deps);
  const job = loader.load(['/a.png', '/b.png']);
  await deliver(net, '/a.png', 1_000);
  assert.equal(job.progress(), 0.5);
  await deliver(net, '/b.png', 9_000);
  await job.done;
  assert.equal(job.progress(), 1);
});

test('progress never goes backwards and is exactly 1 only after the LAST decode', async () => {
  const net = fakeNet({ sizes: { '/a.png': 4_000, '/b.png': 4_000, '/c.png': null } });
  const loader = createPreloader(net.deps);
  const seen: number[] = [];
  const job = loader.load(['/a.png', '/b.png', '/c.png'], { onProgress: (f) => seen.push(f) });
  await settle();
  for (const url of ['/a.png', '/b.png', '/c.png']) {
    for (let i = 0; i < 4; i++) {
      net.wires.get(url)?.push(1_000);
      await settle();
    }
    net.wires.get(url)?.end();
    await settle();
  }
  // Every byte of every file has arrived; nothing is decoded yet: NOT the end.
  assert.ok(job.progress() < 1, `all bytes in, nothing decoded, yet progress is ${String(job.progress())}`);
  net.decodes.get('/a.png')?.();
  net.decodes.get('/c.png')?.();
  await settle();
  assert.ok(job.progress() < 1, 'two of three decoded and the bar is already at the end');
  net.decodes.get('/b.png')?.();
  await job.done;
  assert.equal(job.progress(), 1);
  assert.equal(seen.at(-1), 1);
  assert.equal(seen.filter((f) => f === 1).length, 1, 'the end was reported more than once');
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] > seen[i - 1], `went backwards or stood still at report ${String(i)}: ${String(seen[i - 1])} → ${String(seen[i])}`);
});

test('a retry restarts a file from 0 bytes and the bar does not go back', async () => {
  const net = fakeNet({ sizes: { '/a.png': 1_000, '/b.png': 1_000 } });
  const loader = createPreloader(net.deps);
  const seen: number[] = [];
  const job = loader.load(['/a.png', '/b.png'], { onProgress: (f) => seen.push(f) });
  await deliver(net, '/a.png', 1_000);
  // /b.png breaks after 800 of its 1,000 bytes: 0.9 of the bar was shown.
  net.wires.get('/b.png')?.push(800);
  await settle();
  const before = job.progress();
  assert.ok(Math.abs(before - 0.9) < 1e-9, `expected 0.9, got ${String(before)}`);
  net.wires.get('/b.png')?.fail();
  await settle();
  // Its second attempt has started from 0 bytes: the bar keeps 0.9.
  assert.equal(job.progress(), before);
  await deliver(net, '/b.png', 1_000);
  await job.done;
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] > seen[i - 1], `went backwards: ${String(seen[i - 1])} → ${String(seen[i])}`);
  assert.equal(seen.at(-1), 1);
  assert.equal(net.requests.filter((u) => u === '/b.png').length, 2);
});

// ─── retry, then failure ────────────────────────────────────────────────────

test('a file is tried three times (two retries), then the request fails NAMING it; the others are kept', async () => {
  const net = fakeNet({ sizes: { '/ok.png': 10, '/bad.png': 10 }, failures: { '/bad.png': 3 } });
  const loader = createPreloader(net.deps);
  const job = loader.load(['/ok.png', '/bad.png']);
  await deliver(net, '/ok.png', 10);
  await assert.rejects(job.done, (error: unknown) => {
    assert.ok(error instanceof PreloadFailure);
    assert.deepEqual(error.failed, ['/bad.png']);
    assert.match(error.message, /\/bad\.png: HTTP 503/);
    return true;
  });
  assert.equal(net.requests.filter((u) => u === '/bad.png').length, 3, 'not exactly three attempts');
  assert.ok(job.progress() < 1, 'a failed request reached the end of its bar');
  // L7: a tap retries ONLY what failed.
  const again = loader.load(['/ok.png', '/bad.png']);
  await deliver(net, '/bad.png', 10);
  await again.done;
  assert.equal(net.requests.filter((u) => u === '/ok.png').length, 1, '/ok.png was downloaded again');
  assert.equal(net.requests.filter((u) => u === '/bad.png').length, 4);
});

test('a file that fails twice and then arrives is loaded (the retries are used)', async () => {
  const net = fakeNet({ sizes: { '/flaky.png': 10 }, failures: { '/flaky.png': 2 } });
  const loader = createPreloader(net.deps);
  const job = loader.load(['/flaky.png']);
  await deliver(net, '/flaky.png', 10);
  await job.done;
  assert.equal(net.requests.length, 3);
});

// ─── the queue ──────────────────────────────────────────────────────────────

test('a later URGENT request jumps the queue: its file starts before every file still waiting', async () => {
  const net = fakeNet();
  const loader = createPreloader(net.deps);
  const background = Array.from({ length: 8 }, (_, i) => `/bg${String(i)}.png`);
  void loader.load(background).done.catch(() => {});
  await settle();
  assert.equal(loader.startedOrder().length, PRELOAD_CONCURRENCY);
  // A popup wants /bg7.png (last in the queue) and /popup.png (not asked yet).
  void loader.load(['/bg7.png', '/popup.png'], { urgent: true }).done.catch(() => {});
  await deliver(net, '/bg0.png', 1);
  await deliver(net, '/bg1.png', 1);
  const order = loader.startedOrder();
  assert.deepEqual(order.slice(0, PRELOAD_CONCURRENCY), ['/bg0.png', '/bg1.png', '/bg2.png', '/bg3.png']);
  // IN THE URGENT REQUEST'S OWN ORDER (step 69: the slot's splash is named first).
  assert.deepEqual(order.slice(PRELOAD_CONCURRENCY, PRELOAD_CONCURRENCY + 2), ['/bg7.png', '/popup.png']);
});

test('an urgent request keeps its own order at the front: its first file starts first (step 69)', async () => {
  const net = fakeNet();
  const loader = createPreloader(net.deps);
  void loader.load(['/a.png', '/b.png', '/c.png', '/d.png', '/e.png', '/f.png']).done.catch(() => {});
  void loader.load(['/splash.png', '/x.png', '/y.png'], { urgent: true }).done.catch(() => {});
  for (const url of ['/a.png', '/b.png', '/c.png', '/d.png', '/splash.png', '/x.png']) await deliver(net, url, 1);
  assert.deepEqual(loader.startedOrder().slice(4, 9), ['/splash.png', '/x.png', '/y.png', '/e.png', '/f.png']);
});

// ─── the visit's cache ──────────────────────────────────────────────────────

test('the visit keeps what it decoded: a second request downloads and decodes nothing, and is at 1 at once', async () => {
  const net = fakeNet({ sizes: { '/a.png': 5 } });
  const loader = createPreloader(net.deps);
  const first = loader.load(['/a.png']);
  await deliver(net, '/a.png', 5);
  await first.done;
  const second = loader.load(['/a.png', '/a.png']);
  assert.equal(second.progress(), 1);
  await second.done;
  assert.equal(net.requests.length, 1);
  assert.equal(loader.paintUrl('/a.png'), 'blob:/a.png');
  assert.equal(loader.paintUrl('/never.png'), '/never.png');
  // L8's estimate: width × height × 4.
  assert.deepEqual(loader.stats(), { files: 1, bytes: 5, decodedBytes: 10 * 20 * 4 });
});

test('a file that answers HTML (step 01: the missing-file fallback) is a failure, not a picture', async () => {
  const net = fakeNet();
  net.deps.fetch = () => Promise.resolve(new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } }));
  const loader = createPreloader(net.deps);
  await assert.rejects(loader.load(['/typo.png']).done, /returned HTML/);
});

// ─── painting (step 68) ─────────────────────────────────────────────────────

test('whenDecoded paints as the picture enters the cache, BEFORE done resolves, and never fetches by itself', async () => {
  const net = fakeNet({ sizes: { '/a.png': 5 } });
  const loader = createPreloader(net.deps);
  const order: string[] = [];
  loader.whenDecoded('/a.png', (d) => order.push(`painted ${d.paintUrl}`));
  await settle();
  assert.equal(net.requests.length, 0, 'whenDecoded fetched on its own');
  const job = loader.load(['/a.png']);
  void job.done.then(() => order.push('done'));
  await deliver(net, '/a.png', 5);
  await job.done;
  assert.deepEqual(order, ['painted blob:/a.png', 'done']);
  // Already decoded: painted at once.
  let now = '';
  loader.whenDecoded('/a.png', (d) => (now = d.paintUrl));
  assert.equal(now, 'blob:/a.png');
});
