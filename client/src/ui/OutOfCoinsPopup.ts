// client/src/ui/OutOfCoinsPopup.ts — THE OUT-OF-COINS POP-UP ("ROC"), AS FAR AS THE ART ALLOWS (step 29).
//
// Today: when the player presses SPIN with a bet bigger than their balance, the
// game screen does not spin; it shows this instead — a scrim and three
// `bar.winBox` boxes: OUT OF COINS with both numbers, an inert SHOP box (it
// logs the press and does nothing else: there is no shop), and BACK TO LOBBY.
// Later: the SHOP box opens the shop and its SKUs, which is where coins will
// come from (owner's ruling on Q5); the art pass replaces the three boxes with
// a drawn panel and buttons. The logic here does not change.
//
// WHY IT EXISTS AT STEP 29: until now a player who ran low opened a new
// session and got a fresh bankroll (§9.4: "session ends" and "bankroll resets"
// were one event). Step 29 made the bankroll the PLAYER's and permanent, so
// that refill is gone, and the owner ruled that running out is said, on the
// press, with a way to the (future) shop and a way out.
//
// IT DECIDES NOTHING ABOUT MONEY. The game screen compares two SERVER numbers
// — the last balance the server sent and the bet's price from the server's
// ladder — and calls `show`. The server still refuses an unaffordable spin on
// its own (402, decided where the money is); this pop-up only spares the
// player a spin that would be refused.
//
// **WHAT IS MISSING, PLAINLY:** no panel, no button art, no shop. Nothing here
// is a `Graphics` call or a CSS-drawn panel; the scrim is a colour at alpha,
// the same category as the connection overlay's (step 26, ruling 3). Its box
// builder repeats `ConnectionOverlay.ts`'s by design rather than sharing it —
// the art pass replaces both, and a shared helper for two improvisations
// would be a third thing to unpick.
//
// DOM, built once by `main.ts` over the stage, BELOW the connection overlay
// (z-index 999 under its 1000): a connection that drops while this is up must
// be the thing the player sees.
import type { Assets } from '../core/assets';
import { outOfCoinsPopup } from '../core/layout';
import { log } from '../core/log';
import { fitText, formatCoins } from '../core/money';
import { applySprite } from './domAssets';

const SCRIM = 'rgba(8, 6, 20, 0.66)';
const Z_INDEX = '999';
const FONT_STACK = "Poppins, system-ui, -apple-system, 'Segoe UI', sans-serif";
const WEIGHT = 700;
const FULL_SIZE = 20;
const BOX_ID = 'bar.winBox';

/** The copy, in one place, so the doc and the tests can quote it. */
export const OUT_OF_COINS_COPY = {
  message: (balance: string, bet: string) => `OUT OF COINS · BALANCE ${balance} · BET ${bet}`,
  shop: 'SHOP · COMING SOON',
  lobby: 'BACK TO LOBBY',
} as const;

export interface OutOfCoinsPopup {
  /** Put it up, with the two server numbers that decided it. */
  show(balance: number, bet: number): void;
  /** Take it down if it is up (the game screen's teardown calls this). */
  hide(): void;
  /** What is on screen — the tests print it. */
  read(): { readonly shown: boolean; readonly message: string; readonly shop: string; readonly lobby: string; readonly shopPresses: number };
  destroy(): void;
}

let ruler: CanvasRenderingContext2D | null = null;
function measure(text: string, size: number): number {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (ruler === null) return 0;
  ruler.font = `${String(WEIGHT)} ${String(size)}px ${FONT_STACK}`;
  return ruler.measureText(text).width;
}

/**
 * @param backToLobby what BACK TO LOBBY does. `main.ts` hands in the router's
 *   navigation, so neither this file nor the game screen can name a route.
 */
export function createOutOfCoinsPopup(mount: HTMLElement, assets: Assets, backToLobby: () => void): OutOfCoinsPopup {
  const frame = assets.frameFor(BOX_ID);
  const textRoom = frame.width - 2 * outOfCoinsPopup.textInset;

  const root = document.createElement('div');
  root.dataset.overlay = 'out-of-coins';
  Object.assign(root.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    width: '100%',
    height: '100%',
    background: SCRIM,
    zIndex: Z_INDEX,
    display: 'none',
    // THE SCRIM BLOCKS: no press reaches the spin button underneath while it is up.
    pointerEvents: 'auto',
  } satisfies Partial<CSSStyleDeclaration>);

  const box = (tag: 'div' | 'button', at: { x: number; y: number }, copy: string): { el: HTMLElement; text: HTMLSpanElement } => {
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
    write(text, copy);
    return { el, text };
  };
  const write = (text: HTMLSpanElement, copy: string): void => {
    text.textContent = copy;
    text.style.fontSize = `${String(fitText(copy, textRoom, FULL_SIZE, measure))}px`;
  };

  const message = box('div', outOfCoinsPopup.message, '');
  const shop = box('button', outOfCoinsPopup.shop, OUT_OF_COINS_COPY.shop);
  const lobby = box('button', outOfCoinsPopup.lobby, OUT_OF_COINS_COPY.lobby);
  mount.append(root);

  let shown = false;
  let shopPresses = 0;

  const hide = (): void => {
    shown = false;
    root.style.display = 'none';
  };

  shop.el.addEventListener('click', () => {
    shopPresses += 1;
    // INERT, ON PURPOSE (owner's ruling): drawn and logging, like the `i`
    // button was before its screen existed.
    log.warn(`[roc] SHOP pressed (${String(shopPresses)}) — there is no shop yet; coins will come from purchases (step 29's ruling, built later).`);
  });
  lobby.el.addEventListener('click', () => {
    hide();
    backToLobby();
  });

  return {
    show(balance: number, bet: number): void {
      write(message.text, OUT_OF_COINS_COPY.message(formatCoins(balance), formatCoins(bet)));
      shown = true;
      root.style.display = 'block';
    },
    hide,
    read() {
      return {
        shown,
        message: message.text.textContent ?? '',
        shop: shop.text.textContent ?? '',
        lobby: lobby.text.textContent ?? '',
        shopPresses,
      };
    },
    destroy(): void {
      root.remove();
    },
  };
}
