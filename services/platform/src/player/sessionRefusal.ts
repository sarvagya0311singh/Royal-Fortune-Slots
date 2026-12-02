// services/platform/src/player/sessionRefusal.ts — WHAT A REFUSED SESSION IS TOLD.
// Step 49 (debts 131, 133).
//
// Today: every decider that finds no open session for the id it was sent (the
// config, the spin, the round query, the balance, the name, the delete) answers
// 401 through `sessionRefusal`. If that session ended because its ACCOUNT WAS
// DELETED — from another tab, or through another platform process — the body
// says so (`reason: "account_deleted"`, the contract's `ACCOUNT_DELETED_REASON`)
// and the client shows "THIS ACCOUNT WAS DELETED"; otherwise the decider's own
// body goes out unchanged. Later: a sign-out would be a second reason here.
//
// WHY ITS OWN FILE: six deciders answer the same question; one reading of "was
// this account deleted?" keeps their answers from drifting apart. In `player/`
// because the fact it reports is about the player, not the session.
import type { SessionRefusalBody } from '@rfs/contracts';
import { ACCOUNT_DELETED_REASON } from '@rfs/contracts';

import type { Storage } from '../storage/index.js';

/** The 401 body for a session id with no open session: the account-deleted one, or `ordinary`. */
export async function sessionRefusal(
  storage: Storage,
  sessionId: string,
  ordinary: { readonly error: string; readonly hint: string },
): Promise<SessionRefusalBody> {
  if (await storage.sessions.endedByRetirement(sessionId)) return accountDeleted();
  return ordinary;
}

/** The body that says the account was deleted. Also used where the player is known to be retired. */
export function accountDeleted(): SessionRefusalBody {
  return {
    error: "this session's account was deleted",
    hint:
      'STEP 49: the player behind this session was retired (DELETE ACCOUNT, perhaps in another tab), ' +
      'which ended every session of it. Nothing more can be done with it; open a new session to play on as a new guest.',
    reason: ACCOUNT_DELETED_REASON,
  };
}
