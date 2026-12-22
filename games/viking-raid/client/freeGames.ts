// games/viking-raid/client/freeGames.ts — STEP 98 (VR-3; GDD D13, D18–D30, D37–D43, D47):
// THE FREE GAMES ON SCREEN, as the four moments of a round (ARCHITECTURE §6.7).
//
// Today: the counter, the held controls, the START, retrigger and FEATURE COMPLETED
// popups, the games that play by themselves, and the running and combined wins. Later:
// the scatter's own animation, once the seam and the art have one (D41, D48).
//
// WHY ITS OWN FILE: index.ts is only the door, state.ts reads, config.ts words; this is
// the one place that decides WHEN.
//
// IT DECIDES NO MONEY. Each coin figure is printed as the server sent it. The one sum here
// is a count of GAMES: `remaining` is the count after a round, and D38 drops the counter as
// the next one STARTS, so one is taken off then and the server's reply confirms it.
import type { AttachGameClient, GamePopup, SlotStateResponse } from '../../../client/src/core/gameClient';
import { COPY, TIMES } from './config';
import { standing } from './state';
import type { Feature } from './state';

/** The round that has just landed, as far as what follows it is concerned. */
interface Landed {
  readonly free: boolean;
  readonly wonNothing: boolean;
}

export const attach: AttachGameClient = (kernel) => {
  /** The feature whose games are still to play; null in the base game and once all are played. */
  let playing: Feature | null = null;
  let landed: Landed | null = null;
  /** The feature COLLECT was pressed on, since this entry. */
  let collected: Feature | null = null;

  const nextGame = (): void => {
    kernel.requestFreeRound();
  };

  const release = (): void => {
    kernel.setPlate(null);
    kernel.holdControls(false);
  };

  /** Everything the popup says is already made, so nothing here can fail inside the timer. After leaving, the kernel ignores it. */
  const open = (popup: GamePopup, after: Landed | null): void => {
    if (after?.wonNothing === true) setTimeout(() => { kernel.popup(popup); }, TIMES.beforePopupAfterNoWin);
    else kernel.popup(popup);
  };

  /**
   * SHOW WHERE THE SERVER SAYS THE PLAYER IS. `after` is the round that led here, or null
   * when none did (an entry, or a round that was never played). It sets everything both
   * ways, so it never matters what was on screen before.
   */
  const show = (entry: SlotStateResponse, after: Landed | null): void => {
    const now = standing(entry.state, entry.nextRound);
    playing = now.at === 'playing' ? now.feature : null;

    if (now.at === 'base') {
      release();
      return;
    }

    const { feature } = now;
    if (now.at === 'completed') {
      // A paid spin that was never played, after COLLECT: the server still has the same
      // finished feature (Q52 a). The player has collected it, so it is not shown again.
      if (collected !== null && collected.featureWin === feature.featureWin && collected.combinedWin === feature.combinedWin) {
        release();
        return;
      }
      kernel.holdControls(true);
      kernel.setPlate(COPY.remaining(feature.remaining));
      kernel.showTotal(COPY.runningLabel, feature.combinedWin);
      open({
        ...COPY.completed(feature.featureWin),
        closed: () => {
          collected = feature;
          release();
          kernel.showTotal(COPY.combinedLabel, feature.combinedWin);
        },
      }, after);
      return;
    }

    collected = null;
    kernel.holdControls(true);
    kernel.setPlate(COPY.remaining(feature.remaining));
    // NEWS ONLY WHEN A ROUND HAS JUST LANDED. On a return `awarded` may still tell of a
    // trigger already seen, and D29 and D39 go straight in with no popup.
    if (after === null || feature.awarded === 0) nextGame();
    else if (after.free) open({ ...COPY.retrigger(feature.awarded, feature.remaining), closeAfterMs: TIMES.retriggerPopup, closed: nextGame }, after);
    else open({ ...COPY.start(feature.awarded, now.totalBet), closed: nextGame }, after);
  };

  return {
    entered(entry) {
      landed = null;
      show(entry, null);
    },

    roundStarted() {
      if (playing === null) return;
      kernel.setPlate(COPY.remaining(playing.remaining - 1));
      kernel.showTotal(COPY.runningLabel, playing.combinedWin);
    },

    landed(result) {
      const now = standing(result.state, result.nextRound ?? { kind: 'paid' });
      const free = result.free === true;
      landed = { free, wonNothing: result.totalWin === 0 };
      if (now.at === 'base') return null;
      if (!free) {
        // THE TRIGGER: its own win first, all symbols together (D18, D47), and from here
        // on the controls are the feature's (D13, D26, D28).
        kernel.stopAutoplay();
        kernel.holdControls(true);
        return { stageAOnly: true, winBox: null, insteadOfLoss: COPY.triggerWithNoWin };
      }
      // A FREE GAME. The counter takes the server's word; a retrigger raises it here, in the light.
      kernel.setPlate(COPY.remaining(now.feature.remaining));
      const { combinedWin } = now.feature;
      return {
        stageAOnly: true,
        winBox: { label: COPY.runningLabel, from: playing?.combinedWin ?? combinedWin, to: combinedWin },
        insteadOfLoss: null,
      };
    },

    rested(entry) {
      const after = landed;
      landed = null;
      show(entry, after);
    },
  };
};
