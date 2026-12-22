// games/viking-raid/client/test/fakeKernel.ts — STEP 98: A SCREEN MADE OF VARIABLES, and
// the service's real states, for freeGames.test.ts.
//
// Today: records what the game asks for and plays the four moments in the kernel's own
// order. It refuses what the real kernel would ignore (a request while the next round is
// paid), so a test fails there instead of passing quietly. Later: a call added to the seam.
//
// WHY ITS OWN FILE: the test reads as what the player sees; this is how it is watched. The
// real seam is the lead's check, in Node and in a browser.
import type { AttachGameClient, GamePopup, Landing, NextRound, SlotStateResponse, SpinResult } from '../../../../client/src/core/gameClient.ts';

export const BET = 500_000;
export const PAID: NextRound = { kind: 'paid' };
export const FREE: NextRound = { kind: 'free', betLevel: 3, totalBet: BET };

/** A round as the service answered it: its state, its declaration, its own win. */
export interface Round {
  readonly state: unknown;
  readonly next: NextRound;
  readonly win: number;
}

const feature = (remaining: number, awarded: number, triggerWin: number, featureWin: number, combinedWin: number): Record<string, unknown> => ({
  v: 1, remaining, betLevel: 3, totalBet: BET, awarded, triggerWin, featureWin, combinedWin, complete: remaining === 0,
});
const round = (state: Record<string, unknown>, win: number): Round => ({ state, next: state.complete === false ? FREE : PAID, win });

/**
 * THE BACKEND'S HAND-TRACED CASES, written out from service/test/freeGames.test.ts at bet
 * level 3 (its screens are named beside each). Every figure is one that test holds the
 * service to; none is worked out here.
 */
export const CASES = {
  /** NOTHING, in the base game. */
  nothing: { state: {}, next: PAID, win: 0 },
  /** TRIGGER: 3 scatters, and two A lines of its own. */
  trigger: round(feature(8, 8, 100_000, 0, 100_000), 100_000),
  /** TRIGGER_SECOND_COPY: 3 scatters and nothing else. */
  triggerNoWin: round(feature(8, 8, 0, 0, 0), 0),
  /** SCATTER_LED, the first free game after `trigger`. */
  freeWin: round(feature(7, 0, 100_000, 5_050_000, 5_150_000), 5_050_000),
  /** NOTHING, seven times after `trigger`: one game left. */
  oneLeft: round(feature(1, 0, 100_000, 0, 100_000), 0),
  /** TRIGGER again after two empty games: 6 left, − 1 + 5. */
  retrigger: round(feature(10, 5, 100_000, 100_000, 200_000), 100_000),
  /** FOUR_SCATTERS twice: the second is a retrigger that wins nothing. */
  retriggerNoWin: round(feature(12, 5, 0, 0, 0), 0),
  /** TRIGGER on the last game: from 0 to 5, and not complete. */
  retriggerOnLast: round(feature(5, 5, 100_000, 100_000, 200_000), 100_000),
  /** SCATTER_LED on the last game. */
  lastWin: round(feature(0, 0, 100_000, 5_050_000, 5_150_000), 5_050_000),
  /** NOTHING on the last game, after eight empty ones. */
  lastNothing: round(feature(0, 0, 100_000, 0, 100_000), 0),
} satisfies Record<string, Round>;

export const entryOf = (state: unknown, nextRound: NextRound): SlotStateResponse => ({ schemaVersion: 1, gameId: 'viking-raid', state, nextRound });

export function play(attach: AttachGameClient) {
  let next: NextRound = PAID;
  const seen = {
    plate: null as string | null,
    held: false,
    box: null as string | null,
    popup: null as GamePopup | null,
    popups: 0,
    asked: 0,
    autoplayStopped: 0,
  };
  const client = attach({
    setPlate: (text) => { seen.plate = text; },
    holdControls: (held) => { seen.held = held; },
    popup: (view) => {
      if (seen.popup !== null) throw new Error(`'${view.title}' replaced '${seen.popup.title}', whose closed() never runs`);
      seen.popup = view;
      seen.popups += 1;
    },
    requestFreeRound: () => {
      if (next.kind !== 'free') throw new Error('a free round was asked for while the next round is PAID');
      seen.asked += 1;
    },
    stopAutoplay: () => { seen.autoplayStopped += 1; },
    showTotal: (label, coins) => { seen.box = `${label} ${String(coins)}`; },
  });

  return {
    /** What is on screen now. A copy, so a check cannot narrow the next one. */
    now: () => ({ ...seen }),
    enter: (state: unknown, declared: NextRound): void => {
      next = declared;
      client.entered(entryOf(state, declared));
    },
    /** The press: the kernel empties the win box, then tells the game. */
    start: (): void => {
      seen.box = null;
      client.roundStarted();
    },
    land: (r: Round, free: boolean): Landing | null => {
      next = r.next;
      return client.landed({
        schemaVersion: 1, roundId: 'r', reelStops: [0, 0, 0, 0, 0], totalWin: r.win, balanceAfterBet: 0, balance: 0, events: [],
        xpGained: 0, progress: { level: 1, xp: 0, xpToNext: 1 }, free, state: r.state, nextRound: r.next,
      } satisfies SpinResult);
    },
    rest: (r: Round): void => {
      client.rested(entryOf(r.state, r.next));
    },
    /** One whole round. */
    round(r: Round, free: boolean): Landing | null {
      this.start();
      const landing = this.land(r, free);
      this.rest(r);
      return landing;
    },
    /** The button, or a timed popup's own end: closed first, then told. */
    close: (): void => {
      const { popup } = seen;
      if (popup === null) throw new Error('no popup is open');
      seen.popup = null;
      popup.closed();
    },
  };
}
