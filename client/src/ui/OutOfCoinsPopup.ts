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
// builder repeated `ConnectionOverlay.ts`'s by design at step 29 — two
// improvisations did not yet earn a shared helper. STEP 31: the profile panel
// was the third, so the scrim and the boxes moved into `Panel.ts` and this file
// keeps only its copy and its two buttons (debt 84's duplication, closed).
//
// DOM, built once by `main.ts` over the stage, BELOW the connection overlay
// (z-index 999 under its 1000): a connection that drops while this is up must
// be the thing the player sees.
import type { Assets } from '../core/assets';
import { outOfCoinsPopup } from '../core/layout';
import { log } from '../core/log';
import { formatCoins } from '../core/money';
import { createPanel, LAYER } from './Panel';

/** Under the connection overlay and the step 47 popup, over the profile panel. */
const Z_INDEX = LAYER.outOfCoins; // step 47: 999 → 998, under the new popup layer (Panel.ts)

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

/**
 * @param backToLobby what BACK TO LOBBY does. `main.ts` hands in the router's
 *   navigation, so neither this file nor the game screen can name a route.
 */
export function createOutOfCoinsPopup(mount: HTMLElement, assets: Assets, backToLobby: () => void): OutOfCoinsPopup {
  // THE SCRIM BLOCKS: no press reaches the spin button underneath while it is up.
  const panel = createPanel(mount, assets, { name: 'out-of-coins', zIndex: Z_INDEX, textInset: outOfCoinsPopup.textInset });
  const message = panel.box('div', outOfCoinsPopup.message, '');
  const shop = panel.box('button', outOfCoinsPopup.shop, OUT_OF_COINS_COPY.shop);
  const lobby = panel.box('button', outOfCoinsPopup.lobby, OUT_OF_COINS_COPY.lobby);

  let shopPresses = 0;

  const hide = (): void => {
    panel.hide();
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
      panel.write(message, OUT_OF_COINS_COPY.message(formatCoins(balance), formatCoins(bet)));
      panel.show();
    },
    hide,
    read() {
      return {
        shown: panel.shown,
        message: message.text.textContent ?? '',
        shop: shop.text.textContent ?? '',
        lobby: lobby.text.textContent ?? '',
        shopPresses,
      };
    },
    destroy(): void {
      panel.destroy();
    },
  };
}
