// client/src/game/GameSeam.ts — STEP 93 (ARCHITECTURE §6.7): THE LOGIC of the
// seam between this screen and a game's own client code.
//
// Today: holds what a game asked for (the controls held, a round requested, a
// popup open), decides WHEN a request may start, and passes the four moments on.
// With no client code (`attach` null) it does nothing at all. Later: unchanged
// until a second game has a real feature to compare (§6.7).
//
// WHY A FILE OF ITS OWN AND NOT IN `GameScreen.ts`: every rule here is a rule
// about order (not before the reveal, not under a popup, not while paid, not at
// once after a failure), and as a function over `SeamPorts` Node tests each one
// (`client/test/gameSeam.test.ts`). The DOM and Pixi halves are the ports.
//
// IT NAMES NO GAME AND NO FEATURE, and it cannot move money: no port sets a
// balance. A game's code that throws is DROPPED, not trusted: see `run`.
import type { NextRound, SlotStateResponse, SpinResult } from '@rfs/contracts';

import type { AttachGameClient, GameClient, GameKernel, GamePopup, Landing, RulesSection, SupplyRulesSection } from '../core/gameClient';

/** What the seam needs from the screen. */
export interface SeamPorts {
  /** Is the spin machine in IDLE? */
  idle(): boolean;
  /** Is the connection READY (§10.3)? */
  ready(): boolean;
  /** Send the machine SPIN_PRESSED. Called only when `idle` and `ready` just said yes. */
  startRound(): void;
  stopAutoplay(): void;
  /** Whether the controls are held has changed: redraw what may be pressed. */
  controlsChanged(): void;
  setPlate(text: string | null): void;
  /** Draw the popup; `pressed` is its button. */
  showPopup(view: GamePopup, pressed: () => void): void;
  hidePopup(): void;
  showTotal(label: string, coins: number): void;
  /** Run `then` after `ms`; returns a cancel. */
  after(ms: number, then: () => void): () => void;
  /** Run `then` once the machine has finished with the event it is on. */
  soon(then: () => void): void;
  warn(message: string, error?: unknown): void;
}

export interface GameSeam {
  /** Does this game have client code, still running? */
  readonly attached: boolean;
  /** Are the player's controls held by the game? */
  readonly held: boolean;
  /** The server's latest word on the next round. */
  nextRound(): NextRound;
  /** Before the reveal: attach, and tell the game what the server said. */
  enter(entry: SlotStateResponse): void;
  /** The cover is gone: a request made in `entered` may now start. */
  revealed(): void;
  roundStarted(): void;
  /** `entry` is the state after this result. */
  landed(result: SpinResult, entry: SlotStateResponse): Landing | null;
  roundFailed(): void;
  rested(entry: SlotStateResponse): void;
  /** The connection became READY again: a waiting request may start. */
  connectionReady(): void;
  destroy(): void;
}

const PAID: NextRound = { kind: 'paid' };

/**
 * STEP 97: the RULES section a game's client code supplies, checked before the
 * paytable draws it. A throw, a picture its pack has not got, or more lines than the
 * page holds costs the game its section and nothing else: the paytable still opens.
 */
export function suppliedRules(
  supply: SupplyRulesSection | null,
  gameData: unknown,
  page: { readonly hasPicture: (id: string) => boolean; readonly maxSentences: number },
  warn: (message: string, error?: unknown) => void,
): RulesSection | null {
  if (supply === null) return null;
  try {
    const section = supply(gameData);
    if (section === null) return null;
    const n = section.sentences.length;
    if (n < 1 || n > page.maxSentences) throw new Error(`${String(n)} sentences; the page holds 1 to ${String(page.maxSentences)}`);
    if (!page.hasPicture(section.picture)) throw new Error(`the game's pack has no picture '${section.picture}'`);
    return section;
  } catch (error) {
    warn('[game client] rulesSection() was not usable, so RULES shows no section from this game (ARCHITECTURE §6.7).', error);
    return null;
  }
}

export function createGameSeam(attach: AttachGameClient | null, ports: SeamPorts, backoffMs: readonly number[]): GameSeam {
  let client: GameClient | null = null;
  let next: NextRound = PAID;
  let held = false;
  let shown = false;
  let requested = false;
  let popupOpen = false;
  let failures = 0;
  /** A round has landed since the last rest. False after one that was never played. */
  let landed = false;
  let destroyed = false;
  let cancelPopup: (() => void) | null = null;
  let cancelWait: (() => void) | null = null;

  const closePopup = (): void => {
    cancelPopup?.();
    cancelPopup = null;
    if (!popupOpen) return;
    popupOpen = false;
    ports.hidePopup();
  };

  /** Let go of everything the game holds: on a throw, and on leaving. */
  const letGo = (): void => {
    client = null;
    requested = false;
    cancelWait?.();
    cancelWait = null;
    closePopup();
    ports.setPlate(null);
    if (held) {
      held = false;
      if (!destroyed) ports.controlsChanged();
    }
  };

  /** Run the game's code. A throw costs the game its screen behaviour, never the player a round. */
  const run = <T>(what: string, work: () => T, otherwise: T): T => {
    try {
      return work();
    } catch (error) {
      ports.warn(
        `[game client] ${what} threw. This game's own screen code is switched off until the game is entered again; ` +
          'the kernel plays on, and the rounds the server still owes are played by the SPIN button (ARCHITECTURE §6.7).',
        error,
      );
      letGo();
      return otherwise;
    }
  };

  const tryStart = (): void => {
    if (!requested || destroyed || client === null) return;
    if (!shown || popupOpen || cancelWait !== null) return;
    if (!ports.idle() || !ports.ready()) return;
    if (next.kind !== 'free') {
      requested = false;
      return;
    }
    requested = false;
    ports.startRound();
  };

  const kernel: GameKernel = {
    setPlate(text) {
      if (client !== null || attaching) ports.setPlate(text);
    },
    holdControls(now) {
      if ((client === null && !attaching) || held === now) return;
      held = now;
      ports.controlsChanged();
    },
    popup(view) {
      if (client === null) return;
      closePopup();
      popupOpen = true;
      const done = (): void => {
        if (!popupOpen) return;
        closePopup();
        run("a popup's closed()", view.closed, undefined);
        tryStart();
      };
      ports.showPopup(view, done);
      if ('closeAfterMs' in view) cancelPopup = ports.after(view.closeAfterMs, done);
    },
    requestFreeRound() {
      if (client === null) return;
      if (next.kind !== 'free') {
        ports.warn('[game client] requestFreeRound was ignored: the server says the next round is PAID, and only the player may start a paid round.');
        return;
      }
      requested = true;
      if (failures > 0 && cancelWait === null) {
        const ms = backoffMs[Math.min(failures, backoffMs.length) - 1] ?? 0;
        cancelWait = ports.after(ms, () => {
          cancelWait = null;
          tryStart();
        });
        return;
      }
      ports.soon(tryStart);
    },
    stopAutoplay() {
      if (client !== null) ports.stopAutoplay();
    },
    showTotal(label, coins) {
      if (client !== null) ports.showTotal(label, coins);
    },
  };
  let attaching = false;

  return {
    get attached() {
      return client !== null;
    },
    get held() {
      return held;
    },
    nextRound: () => next,
    enter(entry) {
      next = entry.nextRound;
      if (attach === null) return;
      attaching = true;
      client = run('attach()', () => attach(kernel), null);
      attaching = false;
      const c = client;
      if (c !== null) run('entered()', () => { c.entered(entry); }, undefined);
    },
    revealed() {
      shown = true;
      tryStart();
    },
    roundStarted() {
      const c = client;
      if (c !== null) run('roundStarted()', () => { c.roundStarted(); }, undefined);
    },
    landed(result, entry) {
      next = entry.nextRound;
      failures = 0;
      landed = true;
      const c = client;
      return c === null ? null : run('landed()', () => c.landed(result), null);
    },
    roundFailed() {
      failures += 1;
    },
    rested(entry) {
      next = entry.nextRound;
      const c = client;
      const played = landed;
      landed = false;
      if (c === null) return;
      // NEVER PLAYED: there is no round to follow up, and the state may even be another
      // tab's work, so the game takes the server's word afresh, as on entry. Left to
      // `rested`, each game would have to tell the two apart, and one that did not would
      // show a popup twice or keep the controls for a feature that is over elsewhere.
      if (played) run('rested()', () => { c.rested(entry); }, undefined);
      else run('entered()', () => { c.entered(entry); }, undefined);
    },
    connectionReady: tryStart,
    destroy() {
      destroyed = true;
      letGo();
    },
  };
}
