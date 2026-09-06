// client/src/core/session.ts — Tier 1, kernel. The player's session.
//
// Today: one call, `openSession()`, made once when the site loads. Later: the
// session id travels on every spin request (step 14), survives a reconnect
// (step 27), and carries a real profile (step 29).
//
// IT IS KERNEL, AND THAT IS THE WHOLE REASON IT IS NOT IN lobby/. There is one
// session for the whole site: the lobby opens it, and the game screen at step
// 06 uses the SAME one — it does not open its own, because two sessions would
// be two wallets and the player would watch their balance change by walking
// between screens. A session client living under lobby/ would make that
// mistake the natural thing to do.
//
// Contrast `lobby/catalog.ts`, which is lobby-only by the same test: the game
// screen never asks what games exist.
import type { SessionOpenResponse } from '@rfs/contracts';
import { SCHEMA_VERSION } from '@rfs/contracts';
import { assertSchemaVersion, requestJson } from './http';

/**
 * Open a session and get the wallet's balance.
 *
 * POST, not GET, because it CREATES something — a session and a wallet. A GET
 * that has side effects is the kind of thing a browser prefetcher or a retry
 * turns into two wallets.
 */
export async function openSession(): Promise<SessionOpenResponse> {
  const body = await requestJson<SessionOpenResponse>('/session/open', 'POST');
  assertSchemaVersion('/session/open', body.schemaVersion, SCHEMA_VERSION);
  return body;
}
