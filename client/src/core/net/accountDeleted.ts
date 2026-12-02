// client/src/core/net/accountDeleted.ts — Tier 1, kernel. "THIS PLAYER's ACCOUNT
// WAS DELETED", heard from whichever transport heard it first. Step 49 (debts
// 131, 133).
//
// Today: three things mean the same fact. The socket closed with
// `CLOSE_ACCOUNT_DELETED` (4002: another tab of this browser deleted the account,
// on the same platform process); a request over the SOCKET was refused 401 with
// `reason: "account_deleted"` (the delete happened through another process); a
// request over HTTP was refused the same way (an HTTP tab learns only on its next
// request). The transports call `reportAccountDeleted`; `main.ts` listens once
// and shows the notice. Later: unchanged when sign-in exists.
//
// WHY ITS OWN FILE, and in the kernel: the transports must not import the UI
// (tiers point inward), and two transports reporting one fact need one place to
// report it to. It holds no DOM and decides nothing; it only fans out.
import type { SessionRefusalBody } from '@rfs/contracts';
import { ACCOUNT_DELETED_REASON } from '@rfs/contracts';

import { log } from '../log';

type Listener = (how: string) => void;
const listeners = new Set<Listener>();
let reported = 0;

/** Listen for the fact. Returns the remover. */
export function onAccountDeleted(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A transport heard it. `how` is for the console: which path said so. */
export function reportAccountDeleted(how: string): void {
  reported += 1;
  log.warn(`[account] this player's account was deleted (heard: ${how})`);
  for (const listener of [...listeners]) listener(how);
}

/** Is this refusal body the account-deleted one? (A 401's body, from either transport.) */
export function isAccountDeleted(status: number, body: unknown): boolean {
  return status === 401 && typeof body === 'object' && body !== null && (body as SessionRefusalBody).reason === ACCOUNT_DELETED_REASON;
}

/** How many times it was reported on this page — the tests read it. */
export function accountDeletedReports(): number {
  return reported;
}
