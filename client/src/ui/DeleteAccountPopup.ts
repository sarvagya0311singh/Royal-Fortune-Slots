// client/src/ui/DeleteAccountPopup.ts — DELETE ACCOUNT: the confirmation, the
// request, and the "deleted" screen. Step 47.
//
// Today: the profile panel's DELETE ACCOUNT opens this over the panel. NO
// closes it and changes nothing. YES asks the platform (through the lobby seam,
// handed in, so this file names no transport) and, while it waits, disables
// both buttons. Then one of three things:
//   * DELETED — the same plate shows the success icon, "YOUR ACCOUNT HAS BEEN
//     DELETED" and START A NEW GAME, which is `main.ts`'s to do (forget the old
//     key, open a new session, land in the lobby);
//   * REFUSED (409) — a round of this player's is still being settled, in this
//     tab or another: said in the message line, nothing changed, NO and YES
//     work again;
//   * ENDED (401) — this session is already over (the account was deleted from
//     another tab, or the session ended): START A NEW GAME is the only way on;
//   * anything else — "not confirmed, try again", NO and YES work again.
// Later: unchanged when sign-in exists.
//
// WHY ITS OWN FILE: it is a flow with its own states, built on the kit
// (`Modal.ts`) the later popups will share; neither the kit nor the profile
// panel should know what deleting an account means.
//
// THE CLIENT DECIDES NOTHING. Whether the account was retired is the
// platform's answer; this only shows it. The deleted screen sits at
// `LAYER.popup`, above the profile panel; only the connection overlay is above it.
import type { PlayerDeleteResponse } from '@rfs/contracts';

import type { Assets } from '../core/assets';
import { log } from '../core/log';
import type { KitButton } from './Button';
import { createModal } from './Modal';
import { LAYER } from './Panel';

/** The copy, in one place, so the doc and the tests can quote it. */
export const DELETE_COPY = {
  title: 'DELETE ACCOUNT',
  confirm: 'Are you sure? This cannot be undone.',
  no: 'NO',
  yes: 'YES',
  deleting: 'Deleting your account…',
  unfinished: 'A spin is still landing. Nothing was deleted. Try again.',
  failed: 'The server did not confirm it. Nothing changed here. Try again.',
  ended: 'This session has already ended.',
  doneTitle: 'ACCOUNT DELETED',
  done: 'YOUR ACCOUNT HAS BEEN DELETED',
  startAgain: 'START A NEW GAME',
} as const;

export type DeleteAccountMode = 'closed' | 'confirm' | 'deleting' | 'deleted' | 'ended';

export interface DeleteAccountPopup {
  /** DELETE ACCOUNT pressed: show the confirmation. */
  open(): void;
  /** Close it — unless the account is gone, when only START A NEW GAME may. */
  close(): void;
  readonly mode: DeleteAccountMode;
  buttons(): readonly KitButton[];
  read(): ReturnType<ReturnType<typeof createModal>['read']> & { readonly mode: DeleteAccountMode };
  nodeCount(): number;
  destroy(): void;
}

/** The status a seam's rejection carries — both transports put "HTTP <status>" in the message. */
function statusOf(error: unknown): number | null {
  const text = error instanceof Error ? error.message : String(error);
  const found = /HTTP (\d{3})/.exec(text);
  return found === null ? null : Number(found[1]);
}

/**
 * @param remove the seam's `deletePlayer`.
 * @param startAgain START A NEW GAME — `main.ts` forgets the key and reloads into the lobby.
 */
export function createDeleteAccountPopup(
  mount: HTMLElement,
  assets: Assets,
  remove: () => Promise<PlayerDeleteResponse>,
  startAgain: () => void,
): DeleteAccountPopup {
  const modal = createModal(mount, assets, { name: 'delete-account', zIndex: LAYER.popup });
  let mode: DeleteAccountMode = 'closed';

  const finished = (title: string, message: string, next: 'deleted' | 'ended'): void => {
    mode = next;
    modal.show({
      title,
      icon: next === 'deleted' ? 'ui.icon.success' : 'ui.icon.warning',
      message,
      actions: [{ art: 'ui.button.wide.primary', label: DELETE_COPY.startAgain, press: startAgain }],
    });
  };

  const yes = (): void => {
    if (mode !== 'confirm') return;
    mode = 'deleting';
    modal.disableAll(true);
    modal.message(DELETE_COPY.deleting);
    remove().then(
      (answer) => {
        if (import.meta.env.DEV) log.input(() => `[profile] account deleted · player ${String(answer.playerNumber)} retired by the platform`);
        finished(DELETE_COPY.doneTitle, DELETE_COPY.done, 'deleted');
      },
      (error: unknown) => {
        const status = statusOf(error);
        log.warn(`[profile] the account was not deleted: ${error instanceof Error ? error.message : String(error)}`);
        if (status === 401) {
          finished(DELETE_COPY.title, DELETE_COPY.ended, 'ended');
          return;
        }
        mode = 'confirm';
        modal.message(status === 409 ? DELETE_COPY.unfinished : DELETE_COPY.failed);
        modal.disableAll(false);
      },
    );
  };

  const api: DeleteAccountPopup = {
    open(): void {
      if (mode !== 'closed') return;
      mode = 'confirm';
      modal.show({
        title: DELETE_COPY.title,
        icon: 'ui.icon.warning',
        message: DELETE_COPY.confirm,
        // STEP 48: the confirmation is a DANGER popup: its title glows red-magenta.
        danger: true,
        actions: [
          { art: 'ui.button.small.secondary', label: DELETE_COPY.no, press: () => api.close() },
          { art: 'ui.button.small.danger', label: DELETE_COPY.yes, press: yes },
        ],
      });
    },
    close(): void {
      // NO changes nothing. A request in flight, or an account already gone,
      // keeps the popup: only the platform's answer or START A NEW GAME moves on.
      if (mode !== 'confirm') return;
      mode = 'closed';
      modal.hide();
    },
    get mode(): DeleteAccountMode {
      return mode;
    },
    buttons: () => modal.buttons(),
    read: () => ({ ...modal.read(), mode }),
    nodeCount: () => modal.nodeCount(),
    destroy(): void {
      modal.destroy();
    },
  };
  return api;
}
