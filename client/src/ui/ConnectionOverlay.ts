// client/src/ui/ConnectionOverlay.ts — §7.3's BLOCKING OVERLAY, AS FAR AS THE ART ALLOWS (step 26).
//
// Today: a full-stage SCRIM (a solid colour at alpha — not art, ruling 3, the
// same category as the masks) that swallows every pointer event, and two
// `bar.winBox` boxes over it: the upper one says what happened (CONNECTION LOST
// / SESSION EXPIRED / CONNECTING), the lower one is the button and its copy says
// what pressing it does. It shows whenever the connection machine is not READY
// — after the page has been READY once, so a page load does not flash it — and,
// after a RECONNECT, it stays up to SAY THAT THE SESSION IS NEW and show the
// balance before and after, until the player taps on (ruling 1). Later: the art
// pass replaces both boxes with a drawn panel and a RECONNECT button (new debt
// 67); the logic here does not change.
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
  // "LAST SEEN", NOT "WAS" — measured, step 26 test F. `before` is the last
  // balance THIS PAGE heard from the server. A round that settled during the
  // drop (its reply lost) moved the old session's wallet after that, and the
  // old session is released, so nobody can say what it finally held. "WAS"
  // claimed a fact the client does not have; "LAST SEEN" says exactly what it
  // knows. (That such a win is lost with the session is debt 71.)
  notice: (before: string, after: string) => ({
    message: `NEW SESSION · LAST SEEN ${before} · NOW ${after}`,
    action: 'TAP TO CONTINUE',
  }),
} as const;

export interface ConnectionOverlay {
  /** After a RECONNECT's session is bound: say so, with both server balances, until tapped. */
  showNewSession(before: number, after: number): void;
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

  const write = (target: { text: HTMLSpanElement }, copy: string): void => {
    target.text.textContent = copy;
    target.text.style.fontSize = `${String(fitText(copy, textRoom, FULL_SIZE, measure))}px`;
  };

  const render = (state: ConnState): void => {
    if (state === 'READY') everReady = true;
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
    }
  });

  const unsubscribe = gate.onChange((to) => {
    render(to);
  });
  render(gate.state);

  return {
    showNewSession(before: number, after: number): void {
      notice = OVERLAY_COPY.notice(formatCoins(before), formatCoins(after));
      render(gate.state);
    },
    read() {
      return { mode, message: message.text.textContent ?? '', action: action.text.textContent ?? '', blocking: root.style.display !== 'none' };
    },
    nodeCount: () => root.querySelectorAll('*').length + 1,
    destroy(): void {
      unsubscribe();
      root.remove();
    },
  };
}
