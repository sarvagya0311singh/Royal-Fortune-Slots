// client/src/ui/AccountDeletedNotice.ts — "THIS ACCOUNT WAS DELETED", for a tab
// that did NOT press YES itself. Step 49 (debts 131, 133).
//
// Today: shown by `main.ts` when the kernel hears the fact
// (`core/net/accountDeleted.ts`) — a socket closed with `CLOSE_ACCOUNT_DELETED`,
// or a request refused 401 with `reason: "account_deleted"`. One plate, the
// warning icon, the message, and START A NEW GAME (the same action as the deleted
// screen's: forget the retired key, reload into the lobby). Until step 49 that
// tab said "CONNECTION LOST", then "CONNECTION RESTORED · BALANCE 50,000,000" for
// what was really a brand-new guest (debt 131), or a generic failure (debt 133).
// Later: unchanged when sign-in exists.
//
// WHY ITS OWN FILE: it is the kit's first REUSE (`Modal.ts`), and like
// `DeleteAccountPopup.ts` it should not live in the wiring.
//
// TERMINAL, AT `LAYER.accountDeleted` (1001) — over the connection overlay, because
// the same close that brings it also drops the connection, and the overlay's
// "connection lost" would be the wrong story. No NO, no close: the account is gone.
import type { Assets } from '../core/assets';
import { createModal } from './Modal';
import { LAYER } from './Panel';

export const ACCOUNT_DELETED_COPY = {
  title: 'ACCOUNT DELETED',
  message: 'THIS ACCOUNT WAS DELETED',
  startAgain: 'START A NEW GAME',
} as const;

export interface AccountDeletedNotice {
  show(): void;
  readonly shown: boolean;
  read(): ReturnType<ReturnType<typeof createModal>['read']>;
}

export function createAccountDeletedNotice(mount: HTMLElement, assets: Assets, startAgain: () => void): AccountDeletedNotice {
  const modal = createModal(mount, assets, { name: 'account-deleted', zIndex: LAYER.accountDeleted });
  return {
    show(): void {
      if (modal.shown) return;
      modal.show({
        title: ACCOUNT_DELETED_COPY.title,
        icon: 'ui.icon.warning',
        message: ACCOUNT_DELETED_COPY.message,
        actions: [{ art: 'ui.button.wide.primary', label: ACCOUNT_DELETED_COPY.startAgain, press: startAgain }],
        danger: true,
      });
    },
    get shown(): boolean {
      return modal.shown;
    },
    read: () => modal.read(),
  };
}
