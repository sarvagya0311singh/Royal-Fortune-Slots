// client/src/ui/ConnectionOverlay.ts — §7.3's BLOCKING OVERLAY, AS FAR AS THE ART ALLOWS (step 26).
//
// Today: a full-stage SCRIM (a solid colour at alpha — not art, ruling 3, the
// same category as the masks) that swallows every pointer event, and two
// `bar.winBox` boxes over it: the upper one says what happened (CONNECTION LOST
// / SESSION EXPIRED / CONNECTING), the lower one is the button and its copy says
// what pressing it does. It shows whenever the connection machine is not READY
// — after the page has been READY once, so a page load does not flash it — and,
// after a RECONNECT, it stays up to say the connection is back and show the
// balance, until the player taps on (step 26's ruling 1; copy changed at step
// 29, below). Later: the art
// pass replaces both boxes with a drawn panel and a RECONNECT button (new debt
// 67); the logic here does not change.
//
// STEP 27 — THE RESUME's NOTICE (`announce`). A round whose reply was lost in
// the drop is found by its `clientRoundId` on the new connection, and before it
// plays the player is told what it was, in the same two boxes. STEP 29: the
// win IS in the balance shown now — the wallet is the player's, not the
// dropped session's — and the copy says so (owner's Q8: CONNECTION RESTORED).
// `announce` replaces whatever notice is up and resolves when the player taps
// past it — so the round plays from its beginning in front of them, never
// behind the scrim — or resolves `false` if the connection drops first.
//
// **WHAT IS MISSING, PLAINLY:** there is no panel, no RECONNECT button art, no
// icon, no spinner while connecting. A win box used as a button is an
// improvisation the copy has to carry ("TAP TO START A NEW SESSION"). Nothing
// here is a `Graphics` call or a CSS-drawn panel — steps 20, 21 and 23 declined
// that temptation and so does this one.
//
// **DOM, NOT PIXI, AND SITE-WIDE.** Any socket close raises it (§7.3), in the
// lobby (DOM) as much as in the game (Pixi), so it is one DOM layer on the
// stage above both, built once by `main.ts` and never torn down by the router.
// It reads the machine; it never assigns its state — RECONNECT is a `send`.
//
// STEP 31 — THE SCRIM AND THE BOXES ARE `Panel.ts`'s. This file and the
// out-of-coins pop-up each built the same scrim, ruler and `bar.winBox` box
// (debt 84: "repeats ConnectionOverlay.ts's on purpose"); the profile panel was
// the third copy, so the builder moved into one component and all three use it.
// What stays here is what is THIS overlay's: the copy, the modes, and the button.
import type { NextRound } from '@rfs/contracts';

import type { Assets } from '../core/assets';
import { formatCoins } from '../core/money';
import type { ConnectionGate } from '../core/net/connection';
import type { ConnState } from '../core/net/connectionTransitions';
import { notPlayedShort } from '../core/slotState';
import { createModal } from './Modal';
import { LAYER } from './Panel';

/** Above the lobby DOM, the game canvas, and (step 31) the other panels; (step 47) the popup too. */
const Z_INDEX = LAYER.connection; // step 47: the order lives in Panel.ts

/** What the overlay is showing. `notice` is the after-RECONNECT "your session is new". */
export type OverlayMode = 'hidden' | 'lost' | 'expired' | 'connecting' | 'notice';

/** The copy, in one place, so the doc and the test can quote it. */
export const OVERLAY_COPY = {
  lost: { message: 'CONNECTION LOST', action: 'TAP TO START A NEW SESSION' },
  expired: { message: 'SESSION EXPIRED', action: 'TAP TO START A NEW SESSION' },
  connecting: { message: 'CONNECTING', action: 'PLEASE WAIT' },
  // STEP 29 — owner's Q8. Step 26's "NEW SESSION · LAST SEEN x · NOW y" said
  // the balance had been RESET; it no longer is. The RECONNECT's session opens
  // onto the same player's wallet, so there is one number to show, and it is
  // the server's.
  notice: (balance: string) => ({
    message: `CONNECTION RESTORED · BALANCE ${balance}`,
    action: 'TAP TO CONTINUE',
  }),
  // STEP 27's notice, STEP 29's copy (owner's Q8). Step 27 named the win as an
  // ENDED session's, "NOT IN BALANCE", because the dropped session's wallet
  // was closed. Since step 29 the round settled into the PLAYER's wallet, so
  // the balance named — the server's current number — already holds the win.
  resume: {
    won: (win: string, balance: string) => ({
      message: `CONNECTION RESTORED · YOUR LAST SPIN WON ${win}`,
      action: `TAP TO WATCH IT · BALANCE ${balance}`,
    }),
    noWin: (balance: string) => ({
      message: 'CONNECTION RESTORED · YOUR LAST SPIN DID NOT WIN',
      action: `TAP TO WATCH IT · BALANCE ${balance}`,
    }),
    // STEP 102 (Q75): paid or free, as the server had declared the round at its press.
    notTaken: (declared: NextRound, balance: string) => ({
      message: 'SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT',
      action: `TAP TO CONTINUE · ${notPlayedShort(declared)} · BALANCE ${balance}`,
    }),
  },
} as const;

/**
 * STEP 27: what a resumed round turned out to be, for the notice before it plays.
 * Every number in it is the SERVER's: the round's `totalWin`, and the player's
 * current balance.
 *
 *   won / noWin  SETTLED — found by the player and its `clientRoundId`
 *   notTaken     UNKNOWN: no record of it (debt 79 on that copy, untouched)
 *
 * (Step 27's `found` — "settled in THIS session, no new copy" — was removed at
 * step 29: it existed to tell a same-session round from a closed wallet's, and
 * every found round is now the player's.)
 */
export type ResumeFinding =
  | { readonly kind: 'won'; readonly win: number; readonly balance: number }
  | { readonly kind: 'noWin'; readonly balance: number }
  | { readonly kind: 'notTaken'; readonly declared: NextRound; readonly balance: number };

/**
 * STEP 27: the one thing a game screen may ask of the overlay. Resolves `true`
 * when the player has tapped past the notice (at once if none is up), `false`
 * when the connection dropped first and the notice no longer stands. The HTTP
 * column passes one that always resolves `true`: no overlay, no drop.
 */
export interface ResumeNotice {
  announce(finding: ResumeFinding): Promise<boolean>;
  /** The screen that announced is gone: take its notice down (if it is still up) and settle it `false`. */
  withdraw(): void;
}

export interface ConnectionOverlay {
  /** After a RECONNECT's session is bound: say so, with the server's balance, until tapped. */
  showNewSession(balance: number): void;
  /** Step 27: see `ResumeNotice`. */
  announce(finding: ResumeFinding): Promise<boolean>;
  withdraw(): void;
  /** What is on screen now — test G prints it. */
  read(): { readonly mode: OverlayMode; readonly message: string; readonly action: string; readonly blocking: boolean };
  /** DOM nodes the overlay owns (constant: built once) — test I counts it. */
  nodeCount(): number;
  destroy(): void;
}

/**
 * STEP 52 (debt 67): what each state LOOKS like on the kit — the title (the part of
 * the copy's message before " · "), its icon, the lines (the rest of the message,
 * then the copy's action, word for word as step 26 wrote them) and the one wide
 * primary button. The copy itself (`OVERLAY_COPY`) is unchanged, and so is
 * `read()`: tests and the console still see the same message and action.
 */
const BUTTON = { reconnect: 'RECONNECT', continue: 'CONTINUE' } as const;

function viewOf(mode: OverlayMode, copy: { message: string; action: string }): { title: string; icon: string; lines: string[]; button: string } {
  const [title, ...rest] = copy.message.split(' · ');
  const lines = [rest.join(' · '), copy.action].filter((l) => l !== '');
  const notice = mode === 'notice';
  const failed = copy.message.startsWith('SESSION ENDED');
  return {
    title: title ?? copy.message,
    icon: !notice ? 'ui.icon.disconnected' : failed ? 'ui.icon.warning' : 'ui.icon.success',
    lines,
    button: notice ? BUTTON.continue : BUTTON.reconnect,
  };
}

export function createConnectionOverlay(mount: HTMLElement, assets: Assets, gate: ConnectionGate): ConnectionOverlay {
  // STEP 52 (debt 67): on the kit — `modal.plate` on the shared dark cover, the
  // disconnected icon, live text, a wide primary RECONNECT. Same states, same copy.
  const popup = createModal(mount, assets, { name: 'connection', zIndex: Z_INDEX });

  let mode: OverlayMode = 'hidden';
  let everReady = gate.state === 'READY';
  let notice: { message: string; action: string } | null = null;
  let shownCopy: { message: string; action: string } = { message: '', action: '' };
  let waiting: ((tapped: boolean) => void) | null = null;
  const settle = (tapped: boolean): void => {
    const resolve = waiting;
    waiting = null;
    resolve?.(tapped);
  };

  // What the button does, by mode — step 26's tap on the action box, unchanged.
  const press = (): void => {
    if (mode === 'lost' || mode === 'expired') {
      gate.reconnect();
      return;
    }
    if (mode === 'notice') {
      notice = null;
      gate.input('continue');
      render(gate.state);
      settle(true);
    }
  };

  const render = (state: ConnState): void => {
    if (state === 'READY') everReady = true;
    if (state !== 'READY') settle(false);
    let copy: { message: string; action: string } | null = null;
    if (notice !== null && state === 'READY') {
      mode = 'notice';
      copy = notice;
    } else if (state === 'LOST') {
      mode = 'lost';
      copy = OVERLAY_COPY.lost;
    } else if (state === 'EXPIRED') {
      mode = 'expired';
      copy = OVERLAY_COPY.expired;
    } else if (state === 'CONNECTING' && everReady) {
      mode = 'connecting';
      copy = OVERLAY_COPY.connecting;
    } else {
      mode = 'hidden';
    }
    if (copy === null) {
      popup.hide();
      return;
    }
    shownCopy = copy;
    const view = viewOf(mode, copy);
    popup.show({
      title: view.title,
      icon: view.icon,
      message: '',
      lines: view.lines,
      actions: [{ art: 'ui.button.wide.primary', label: view.button, press }],
    });
    // CONNECTING: the button shows the kit's DISABLED state (step 26 dimmed the box).
    popup.disableAll(mode === 'connecting');
  };

  const unsubscribe = gate.onChange((to) => {
    render(to);
  });
  render(gate.state);

  return {
    showNewSession(balance: number): void {
      settle(false);
      notice = OVERLAY_COPY.notice(formatCoins(balance));
      render(gate.state);
    },
    announce(finding: ResumeFinding): Promise<boolean> {
      settle(false);
      if (finding.kind === 'won') notice = OVERLAY_COPY.resume.won(formatCoins(finding.win), formatCoins(finding.balance));
      else if (finding.kind === 'noWin') notice = OVERLAY_COPY.resume.noWin(formatCoins(finding.balance));
      else notice = OVERLAY_COPY.resume.notTaken(finding.declared, formatCoins(finding.balance));
      render(gate.state);
      return new Promise<boolean>((resolve) => {
        waiting = resolve;
      });
    },
    withdraw(): void {
      if (waiting === null) return;
      notice = null;
      settle(false);
      render(gate.state);
    },
    read() {
      // As step 26's boxes did: the last text written, shown or not.
      return { mode, message: shownCopy.message, action: shownCopy.action, blocking: popup.shown };
    },
    nodeCount: () => popup.nodeCount(),
    destroy(): void {
      settle(false);
      unsubscribe();
      popup.destroy();
    },
  };
}
