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
import type { Assets } from '../core/assets';
import { connectionOverlay } from '../core/layout';
import { fitText, formatCoins } from '../core/money';
import type { ConnectionGate } from '../core/net/connection';
import type { ConnState } from '../core/net/connectionTransitions';
import { applySprite } from './domAssets';

/** The scrim. A colour at alpha, not an asset — ruling 3. */
const SCRIM = 'rgba(8, 6, 20, 0.66)';
/** Above the lobby DOM and the game canvas, both of which the router mounts later. */
const Z_INDEX = '1000';
const FONT_STACK = "Poppins, system-ui, -apple-system, 'Segoe UI', sans-serif";
const WEIGHT = 700;
const FULL_SIZE = 20;
const BOX_ID = 'bar.winBox';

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
    notTaken: (balance: string) => ({
      message: 'SESSION ENDED · YOUR LAST SPIN NEVER REACHED IT',
      action: `TAP TO CONTINUE · BET NOT TAKEN · BALANCE ${balance}`,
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
  | { readonly kind: 'notTaken'; readonly balance: number };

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

let ruler: CanvasRenderingContext2D | null = null;
function measure(text: string, size: number): number {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (ruler === null) return 0;
  ruler.font = `${String(WEIGHT)} ${String(size)}px ${FONT_STACK}`;
  return ruler.measureText(text).width;
}

export function createConnectionOverlay(mount: HTMLElement, assets: Assets, gate: ConnectionGate): ConnectionOverlay {
  const frame = assets.frameFor(BOX_ID);
  const textRoom = frame.width - 2 * connectionOverlay.textInset;

  const root = document.createElement('div');
  root.dataset.overlay = 'connection';
  Object.assign(root.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: '100%',
    height: '100%',
    background: SCRIM,
    zIndex: Z_INDEX,
    display: 'none',
    // THE SCRIM BLOCKS: every pointer event on the stage lands here, not on
    // the spin button, the stepper or a lobby tile underneath (§7.6(a)'s first
    // line of defence; the machine's ignored INPUT is the second).
    pointerEvents: 'auto',
  } satisfies Partial<CSSStyleDeclaration>);

  const box = (tag: 'div' | 'button', at: { x: number; y: number }): { el: HTMLElement; text: HTMLSpanElement } => {
    const el = document.createElement(tag);
    applySprite(el, assets, BOX_ID);
    Object.assign(el.style, {
      position: 'absolute',
      left: `${String(at.x - frame.anchor[0] * frame.width)}px`,
      top: `${String(at.y - frame.anchor[1] * frame.height)}px`,
      border: 'none',
      padding: '0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: FONT_STACK,
      fontWeight: String(WEIGHT),
      color: '#ffffff',
      whiteSpace: 'nowrap',
      cursor: tag === 'button' ? 'pointer' : 'default',
    } satisfies Partial<CSSStyleDeclaration>);
    const text = document.createElement('span');
    el.append(text);
    root.append(el);
    return { el, text };
  };
  const message = box('div', connectionOverlay.message);
  const action = box('button', connectionOverlay.action);
  mount.append(root);

  let mode: OverlayMode = 'hidden';
  let everReady = gate.state === 'READY';
  let notice: { message: string; action: string } | null = null;
  /** Step 27: the resume waiting for this notice's tap, if one is. */
  let waiting: ((tapped: boolean) => void) | null = null;
  const settle = (tapped: boolean): void => {
    const resolve = waiting;
    waiting = null;
    resolve?.(tapped);
  };

  const write = (target: { text: HTMLSpanElement }, copy: string): void => {
    target.text.textContent = copy;
    target.text.style.fontSize = `${String(fitText(copy, textRoom, FULL_SIZE, measure))}px`;
  };

  const render = (state: ConnState): void => {
    if (state === 'READY') everReady = true;
    // A drop under a waiting resume: that notice no longer stands (its balance
    // was a session that is now being released too). The resume asks again on
    // the next connection and announces again.
    if (state !== 'READY') settle(false);
    let copy: { message: string; action: string } | null = null;
    if (notice !== null && state === 'READY') {
      mode = 'notice';
      copy = notice;
    } else if (state === 'LOST') {
      // Including a page that never connected at all (the platform was down at
      // load): it is still a lost connection, and RECONNECT still works.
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
    root.style.display = copy === null ? 'none' : 'block';
    if (copy === null) return;
    write(message, copy.message);
    write(action, copy.action);
    (action.el as HTMLButtonElement).disabled = mode === 'connecting';
    action.el.style.opacity = mode === 'connecting' ? '0.55' : '1';
  };

  action.el.addEventListener('click', () => {
    if (mode === 'lost' || mode === 'expired') {
      gate.reconnect();
      return;
    }
    if (mode === 'notice') {
      notice = null;
      // Tapping on is a genuine gesture in a READY session: it feeds the idle timer.
      gate.input('continue');
      render(gate.state);
      // AFTER the scrim is down, so the resumed round starts in front of the player.
      settle(true);
    }
  });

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
      else notice = OVERLAY_COPY.resume.notTaken(formatCoins(finding.balance));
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
      return { mode, message: message.text.textContent ?? '', action: action.text.textContent ?? '', blocking: root.style.display !== 'none' };
    },
    nodeCount: () => root.querySelectorAll('*').length + 1,
    destroy(): void {
      settle(false);
      unsubscribe();
      root.remove();
    },
  };
}
