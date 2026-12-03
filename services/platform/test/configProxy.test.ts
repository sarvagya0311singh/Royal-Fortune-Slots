// services/platform/test/configProxy.test.ts — the platform assembles §12.1's
// SlotConfig from the slot service's definition. Step 64.
//
// Today: `wilds` (the owner's ruling R3) reaches the browser's SlotConfig exactly
// as the slot service sent it, and a definition WITHOUT `wilds` (an older slot
// service) is forwarded as it came — no field invented, no refusal — with the
// balance added either way. Later: any field the platform must forward gets its
// case here.
//
// HOW: the real `proxySlotConfig`, the real in-memory storage with a real player
// and session, and a stand-in for the slot service — `globalThis.fetch` answers
// with a definition. Nothing listens on a port.
//
// THE BUILT PLATFORM (`dist/`), as the slot service's golden reads its own:
// `configProxy.ts` imports with `.js` specifiers that exist only after `tsc`, and
// `@rfs/server-log`, whose code lives in its `dist/`. So since step 64 the
// platform's `test` script builds the platform and its workspace dependencies
// first (it needed no build while the signer was its only test).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { SlotDefinition } from '@rfs/contracts';

// SLOT_SERVICES is read once, when the catalog module loads: set it first.
process.env.SLOT_SERVICES = 'test-game=http://slot.invalid';
const { proxySlotConfig } = await import('../dist/slot/configProxy.js');
const { createInMemoryStorage } = await import('../dist/storage/InMemoryRepository.js');

/** A definition as a slot service would send it. Not Synth Run's: no game is named here. */
const DEFINITION: SlotDefinition = {
  schemaVersion: 1,
  gameId: 'test-game',
  grid: { reels: 5, rows: 3 },
  reelset: { base: [['A', 'X'], ['A', 'X'], ['A'], ['A'], ['A']] },
  paylines: [[1, 1, 1, 1, 1]],
  paytable: { A: { '3': 1, '4': 2, '5': 3 } },
  symbols: ['A', 'X'],
  wilds: ['X'],
  betLevels: [1000],
  defaultLevel: 0,
  minPlayerLevels: [1],
};

/** Answer every fetch with `body`, and record what was asked. */
function slotServiceAnswers(body: unknown): string[] {
  const asked: string[] = [];
  globalThis.fetch = ((input: string | URL | Request) => {
    asked.push(String(input));
    return Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } }));
  }) as typeof fetch;
  return asked;
}

async function aSession(): Promise<{ storage: ReturnType<typeof createInMemoryStorage>; sessionId: string }> {
  const storage = createInMemoryStorage();
  const player = await storage.players.create(50_000);
  const session = await storage.sessions.create(player.id, 'http');
  return { storage, sessionId: session.id };
}

test('wilds reaches the SlotConfig exactly as the slot service sent it, with the balance added', async () => {
  const asked = slotServiceAnswers(DEFINITION);
  const { storage, sessionId } = await aSession();
  const result = await proxySlotConfig({ gameId: 'test-game', sessionId }, storage);
  assert.equal(result.status, 200);
  assert.deepEqual(asked, ['http://slot.invalid/slot/test-game/config']);
  assert.deepEqual((result.body as { wilds: unknown }).wilds, ['X']);
  assert.deepEqual(result.body, { ...DEFINITION, balance: 50_000 });
});

test('an OLDER slot service (no wilds): forwarded as it came — 200, no wilds field invented', async () => {
  const { wilds: _dropped, ...old } = DEFINITION;
  slotServiceAnswers(old);
  const { storage, sessionId } = await aSession();
  const result = await proxySlotConfig({ gameId: 'test-game', sessionId }, storage);
  assert.equal(result.status, 200);
  assert.equal(Object.hasOwn(result.body as object, 'wilds'), false);
  assert.deepEqual(result.body, { ...old, balance: 50_000 });
});
