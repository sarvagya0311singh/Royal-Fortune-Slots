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
import { log } from '../core/log';
import { formatCoins } from '../core/money';
import { createModal } from './Modal';
import { LAYER } from './Panel';

/** Under the connection overlay and the step 47 popup, over the profile panel. */
const Z_INDEX = LAYER.outOfCoins; // step 47: 999 → 998, under the new popup layer (Panel.ts)

/** The copy, in one place, so the doc and the tests can quote it. */
export const OUT_OF_COINS_COPY = {
  message: (balance: string, bet: string) => `OUT OF COINS · BALANCE ${balance} · BET ${bet}`,
  // STEP 52 (debt 84, the art half): on the kit — the title, then the same balance
  // and bet, then OK. The SHOP and BACK TO LOBBY boxes are gone: the brief's popup
  // has one small primary OK, and the shop stays LATER (step 29's ruling: coins
  // will come from purchases, not built). The way back to the lobby is the top
  // bar's home button, as on every game screen.
  title: 'OUT OF COINS',
  line: (balance: string, bet: string) => `BALANCE ${balance} · BET ${bet}`,
  ok: 'OK',
} as const;

export interface OutOfCoinsPopup {
  show(balance: number, bet: number): void;
  hide(): void;
  read(): { readonly shown: boolean; readonly message: string; readonly title: string; readonly line: string; readonly button: string };
  destroy(): void;
}

export function createOutOfCoinsPopup(mount: HTMLElement, assets: Assets): OutOfCoinsPopup {
  const popup = createModal(mount, assets, { name: 'out-of-coins', zIndex: Z_INDEX });
  let message = '';

  const hide = (): void => {
    popup.hide();
  };

  return {
    show(balance: number, bet: number): void {
      const b = formatCoins(balance);
      const c = formatCoins(bet);
      message = OUT_OF_COINS_COPY.message(b, c);
      if (import.meta.env.DEV) log.input(() => `[roc] ${message}`);
      popup.show({
        title: OUT_OF_COINS_COPY.title,
        icon: 'ui.icon.coins.empty',
        message: '',
        lines: [OUT_OF_COINS_COPY.line(b, c)],
        actions: [{ art: 'ui.button.small.primary', label: OUT_OF_COINS_COPY.ok, press: hide }],
      });
    },
    hide,
    read() {
      const r = popup.read();
      return { shown: r.shown, message, title: r.title, line: r.lines[0] ?? '', button: r.buttons[0]?.label ?? '' };
    },
    destroy(): void {
      popup.destroy();
    },
  };
}
