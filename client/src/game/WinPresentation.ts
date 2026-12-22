// client/src/game/WinPresentation.ts — §11.2's two stages, the autoplay
// variant and the loss messages, on ONE clock. Step 20.
//
// Today: given a win it lights the union of every line's cells, counts the win
// box 0 → `totalWin` while the pill's own counter rolls the balance
// `balanceAfterBet` → `balance` on the same 500 ms, holds for 400 ms, then either cycles the lines forever (manual) or
// waits `autoPause` and reports `PRESENTATION_DONE` (autoplay). Given a loss it
// puts the next of §11.2's four messages in the box. Since step 23 it also
// carries a NOTICE — the failure and recovery messages (§7.6's "the overlay",
// which has no art; see `notice`). Later: step 21 adds the
// flashes to the counters it drives; big-win tiers (§10.5, "a phase inside
// PRESENTING") would be another phase here, when art exists.
//
// ---------------------------------------------------------------------------
// IT OWNS NO TIMER. IT IS TOLD THE TIME.
// ---------------------------------------------------------------------------
//
// Every duration below is measured on the milliseconds handed to `advance`, and
// the scene hands it `app.ticker.deltaMS / motion.timeScale()` — the SAME
// multiplier the reels divide by (§11.3: "Motion is `y += speed × delta` on
// `app.ticker`, not wall-clock tweens — which is exactly what lets turbo be a
// single multiplier"). There is no `setTimeout` here, no second turbo flag and
// no second scale: change `ReelSpin`'s one number and the reels and every stage
// of this file move together. That is test F, and it is the reason this file
// has no clock of its own. It is also why teardown is simple — when nothing
// calls `advance`, nothing here can fire.
//
// ---------------------------------------------------------------------------
// PIXI-FREE, AND MATHS-FREE
// ---------------------------------------------------------------------------
//
// It draws through a four-method `PresentationSurface` the scene implements,
// and it reads only the payload: `cells` (a set union — no payline knowledge),
// `totalWin`, `balanceAfterBet` and `balance`. **It never adds, subtracts or
// compares money.** The balance ends on `balance` because the server said so,
// never on `balanceAfterBet + totalWin` — which gives the same answer on every
// honest payload, and that is exactly why writing it would be a bug nobody
// could see. Test C hands in a payload where they differ.
import type { LineWinEvent } from '@rfs/contracts';
import { createCounter } from '../core/counter';
import { formatCoins } from '../core/money';
import { timing } from '../core/timing';
import type { WinReading } from './payloadEvents';
// THE `present` CHANNEL (logging pass): Stage A, each phase change, Stage B's
// line changes, losses and notices. Per-frame phase ticks are `present.trace`,
// behind `log.present.tracing`. Numbers via toLocaleString, never formatCoins —
// step 21 counts formatCoins calls.
import { log } from '../core/log';

/**
 * §11.2's four, in its own order, and no fifth. "Loss messages must not
 * promise a win is coming; the maths does not owe the player one" — none of
 * these does. Rotated DETERMINISTICALLY: a random pick repeats by chance and
 * cannot be tested.
 */
export const LOSS_MESSAGES = ['GOOD LUCK', 'SPIN AGAIN', 'KEEP GOING', 'GOOD LUCK NEXT SPIN'] as const;

/**
 * §11.2 SPLITS STAGE A: "500 rolling + 400 holding". The 500 is the money's
 * own number — `rollup.credit`, §9.6's credit count-up — because the win box
 * and the balance roll "on the same 500 ms clock" as that counter. The hold is
 * whatever of `stageA` is left, derived rather than written a second time, so
 * tuning either number keeps the split honest.
 */
const ROLL_MS = timing.rollup.credit;
const HOLD_MS = timing.stageA - timing.rollup.credit;
if (HOLD_MS <= 0) {
  throw new Error(
    `timing: stageA (${String(timing.stageA)}) must be longer than rollup.credit ` +
      `(${String(timing.rollup.credit)}) — §11.2's Stage A is the rollup and then a hold.`,
  );
}

/** What the presentation draws through. The scene implements it. */
export interface PresentationSurface {
  /** Frame exactly these cells, hiding every other frame. */
  frame(cells: readonly (readonly [number, number])[]): void;
  /** Hide every frame. */
  clearFrames(): void;
  /** The win box's one line of text. */
  setBoxText(text: string): void;
}

/** What the presentation needs from the screen. */
export interface PresentationHooks {
  /** Is autoplay running? Asked at each decision point, not remembered. */
  autoplay(): boolean;
  /** §11.2's autoplay variant ends here. The screen sends `PRESENTATION_DONE`. */
  presentationDone(): void;
  /** Write a SERVER balance into the model. Only ever `balance`. */
  commitBalance(coins: number): void;
}

/** Which part of §11.2 is on screen. */
export type PresentationPhase = 'none' | 'rolling' | 'holding' | 'autoPause' | 'cycling';

export interface WinPresentation {
  /**
   * A win. `balances` is null only for a fabricated debug payload that carries
   * none, in which case the balance is left alone.
   */
  present(
    wins: WinReading,
    balances: { readonly balanceAfterBet: number; readonly balance: number } | null,
    /**
     * STEP 93 (§6.7): what the win box shows instead of this round's own win: a
     * label and a running figure, rolled from one SERVER figure to the next on the
     * same clock. Absent or null = the round's win from 0, as always.
     */
    running?: { readonly label: string; readonly from: number; readonly to: number } | null,
  ): void;
  /** A loss: the next message in the box, no frames. */
  loss(): void;
  /**
   * A NOTICE in the box, no frames — step 23's failure and recovery messages.
   *
   * §7.6 says `REQUEST_FAILED` "raises the overlay", and there is no overlay art
   * in either manifest (step 23's report). Nothing an artist will draw is a
   * `Graphics` call, so the message goes where there IS art that takes live
   * text: the fixed-size win box, fitted like everything else in it. It goes
   * THROUGH this file rather than around it because this file is the box's one
   * writer; a second writer would be two things racing for one line of text.
   *
   * Unlike a loss message it is CLEARED by `end()` — the next press — because
   * "checking your spin" left on screen during the next spin would be a lie.
   */
  notice(text: string): void;
  /**
   * The win is over — the press, or the machine leaving `PRESENTING` any other
   * way. Money in flight LANDS on its target (§9.6 rule 2: interruptible,
   * never queued), the frames go, and the box empties. A loss message is left
   * where it is: it is not a win.
   */
  end(): void;
  /** Advance by this many ms of the SCALED clock. See the header. */
  advance(deltaMs: number): void;
  /** TEMPORARY DEBUG: where the presentation is. */
  state(): { phase: PresentationPhase; line: number | null; lit: number; inPhaseMs: number; lossIndex: number };
  /** Stop for good. Nothing fires after this. */
  destroy(): void;
}

export function createWinPresentation(
  surface: PresentationSurface,
  hooks: PresentationHooks,
): WinPresentation {
  let phase: PresentationPhase = 'none';
  let inPhase = 0;
  let lines: readonly LineWinEvent[] = [];
  let line: number | null = null;
  let lit = 0;
  let winShown = false;
  /** Step 23: a notice is in the box, and `end()` should clear it. */
  let noticeShown = false;
  let lossIndex = 0;
  let destroyed = false;

  // THE WIN BOX's COUNTER. It formats ONLY when its displayed integer changes
  // (§9.5), and only while a win is on screen.
  //
  // THE BALANCE's COUNTER USED TO LIVE HERE TOO (step 20), pushing in-between
  // numbers into the bar through a display-only override. Step 21 moved it
  // to where it belongs — the pill's own counter in `TopBarPixiView` — and this
  // file now only COMMITS the server's `balance` into the model (below). The
  // two still share one clock: the scene advances this box counter and the
  // pill's counter from the same tick with the same scaled delta, and both
  // rolls start in the same synchronous block, so "the win box and the balance
  // roll together" (§9.6) still holds — test B of step 20 and test G of step 21.
  /** STEP 93: the running figure's label, while one is shown; '' = the plain win. */
  let label = '';
  const boxText = (value: number): string => (label === '' ? formatCoins(value) : `${label} ${formatCoins(value)}`);
  const box = createCounter(0, (value) => {
    if (winShown) surface.setBoxText(boxText(value));
  });

  const phaseLength = (): number => {
    switch (phase) {
      case 'rolling':
        return ROLL_MS;
      case 'holding':
        return HOLD_MS;
      case 'autoPause':
        return timing.autoPause;
      case 'cycling':
        return timing.stageB;
      case 'none':
        return Infinity;
    }
  };

  const showLine = (n: number): void => {
    line = n;
    surface.frame(lines[n].cells);
    lit = lines[n].cells.length;
    if (import.meta.env.DEV) log.present(() => {
      const e = lines[n];
      return `Stage B ${String(n + 1)}/${String(lines.length)} · line ${String(e.line)} · ${e.symbol} ×${String(e.count)} · win ${e.win.toLocaleString('en-US')} · cells ${e.cells.map((c) => `[${c.join(',')}]`).join(' ')}`;
    });
  };


  /** One phase ends; decide the next. The only place phases change. */
  const next = (): void => {
    inPhase = 0;
    switch (phase) {
      case 'rolling':
        phase = 'holding';
        if (import.meta.env.DEV) log.present(() => `Stage A rollup done · holding ${String(HOLD_MS)} ms`);
        return;
      case 'holding':
      case 'autoPause':
        // §11.2: "In autoplay there is no Stage B." ASKED NOW, not remembered
        // from when the win landed: a tap during Stage A turns autoplay off,
        // and then the player is in manual play and gets Stage B.
        if (hooks.autoplay()) {
          if (phase === 'holding') {
            phase = 'autoPause';
            if (import.meta.env.DEV) log.present(() => `autoplay: no Stage B · autoPause ${String(timing.autoPause)} ms`);
            return;
          }
          // "Stage A plays, the total shows, PRESENTATION_DONE fires, and the
          // next spin begins." The phase goes to `none` BEFORE the hook, because
          // the hook sends an event that makes the screen call `end()`.
          phase = 'none';
          if (import.meta.env.DEV) log.present(() => 'autoPause done → PRESENTATION_DONE');
          hooks.presentationDone();
          return;
        }
        // A payload with a total and no lines (only a fabricated debug one can
        // be) has nothing to cycle: the total stays, and Stage B does not start.
        if (lines.length === 0) {
          phase = 'none';
          return;
        }
        phase = 'cycling';
        showLine(0);
        return;
      case 'cycling':
        // STAGE B LOOPS FOREVER — "until the player presses spin" (§11.2), and
        // §10.1.1: `PRESENTING` "no longer ends by itself in manual play".
        showLine(((line ?? -1) + 1) % lines.length);
        return;
      case 'none':
        return;
    }
  };

  const api: WinPresentation = {
    present(wins, balances, running = null): void {
      if (destroyed) return;
      api.end();
      lines = wins.lineWins;

      // STAGE A's "every icon participating in any winning line" is the UNION
      // of the `cells` arrays (§11.2) — a set union keyed on [reel, row],
      // which needs no idea what a payline is. First appearance order.
      const seen = new Set<string>();
      const union: (readonly [number, number])[] = [];
      for (const event of lines) {
        for (const cell of event.cells) {
          const key = `${String(cell[0])},${String(cell[1])}`;
          if (!seen.has(key)) {
            seen.add(key);
            union.push(cell);
          }
        }
      }
      surface.frame(union);
      lit = union.length;
      line = null;

      // THE WIN BOX, 0 → totalWin. Snapped to 0 first while hidden, then
      // written once, so the first frame of Stage A reads "0" rather than
      // whatever the box said before.
      label = running?.label ?? '';
      const from = running?.from ?? 0;
      box.snapTo(from);
      winShown = true;
      surface.setBoxText(boxText(from));
      box.rollTo(running?.to ?? wins.totalWin, ROLL_MS);

      // THE BALANCE — step 20's ruling 1. The screen moved the MODEL to
      // `balanceAfterBet` on entering `EVALUATING` (the pill counted that down
      // as a debit). Now: write the server's `balance` into the model, so the
      // model is right the instant it is known and leaving mid-rollup cannot
      // lose the win. The pill sees a higher target and rolls UP to it as a
      // credit, `rollup.credit` long — the same 500 ms as the box, begun in this
      // same synchronous block. Two server numbers in sequence, no arithmetic.
      if (balances !== null) {
        hooks.commitBalance(balances.balance);
      }

      phase = 'rolling';
      inPhase = 0;
      if (import.meta.env.DEV) log.present(() => `Stage A · total ${wins.totalWin.toLocaleString('en-US')} · ${String(lines.length)} lines · ${String(union.length)} cells lit · rolling ${String(ROLL_MS)} ms${balances === null ? '' : ` · balance → ${balances.balance.toLocaleString('en-US')}`}`);
    },

    loss(): void {
      if (destroyed) return;
      api.end();
      surface.clearFrames();
      lit = 0;
      surface.setBoxText(LOSS_MESSAGES[lossIndex % LOSS_MESSAGES.length]);
      if (import.meta.env.DEV) log.present(() => `loss · "${LOSS_MESSAGES[lossIndex % LOSS_MESSAGES.length]}"`);
      lossIndex += 1;
    },

    notice(text): void {
      if (destroyed) return;
      api.end();
      surface.clearFrames();
      lit = 0;
      surface.setBoxText(text);
      noticeShown = true;
      if (import.meta.env.DEV) log.present(() => `notice · "${text}"`);
    },

    end(): void {
      const was = phase; // for the log line: `phase` is reset on the next line
      phase = 'none';
      inPhase = 0;
      line = null;
      if (winShown) {
        if (import.meta.env.DEV) log.present(() => `ended in ${was} · the win is cleared`);
        winShown = false;
        box.finish();
        surface.clearFrames();
        lit = 0;
        surface.setBoxText('');
      }
      if (noticeShown) {
        noticeShown = false;
        surface.setBoxText('');
      }
    },

    advance(deltaMs): void {
      if (destroyed || phase === 'none') return;
      box.advance(deltaMs);

      // Carry the remainder across phase boundaries, so a long frame does not
      // stretch a stage: the stage lengths are exact on the scaled clock.
      if (import.meta.env.DEV && log.present.tracing) log.present.trace(() => `${phase} ${inPhase.toFixed(0)} ms in · +${deltaMs.toFixed(1)} ms · line ${String(line)} · lit ${String(lit)}`);
      let left = deltaMs;
      // (`as` because TypeScript narrowed `phase` at the early return above and
      // cannot see that `next()` changes it.)
      while (left > 0 && (phase as PresentationPhase) !== 'none') {
        const need = phaseLength() - inPhase;
        if (left < need) {
          inPhase += left;
          return;
        }
        left -= need;
        next();
      }
    },

    state() {
      return { phase, line, lit, inPhaseMs: inPhase, lossIndex };
    },

    destroy(): void {
      destroyed = true;
      phase = 'none';
    },
  };
  return api;
}
