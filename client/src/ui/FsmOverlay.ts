// client/src/ui/FsmOverlay.ts — DEV ONLY. §10.6's debug overlay.
//
// Today: a corner panel showing the current state and the last ten transitions.
// Later: unchanged. §10.6 budgets "ten minutes of work at step 17" and the
// return is that every future "why didn't it spin?" becomes something you can
// just look at — so it is deliberately not designed, not styled beyond being
// legible, and not extended.
//
// ---------------------------------------------------------------------------
// DOM, NOT PIXI — and it is the same rule `debugOutline.ts` follows
// ---------------------------------------------------------------------------
//
// Drawing this with Pixi would mean a `BitmapText` per line, a container to
// destroy, and a font — and it would mean this module named Pixi, which is what
// keeps `ui/debugOutline.ts` in the DOM too. It is reached only through a
// dynamic `import()` behind `import.meta.env.DEV`, so Vite substitutes `false`,
// Rollup drops the branch, and **this file never enters the production graph at
// all** — which is also why it cannot appear in the lobby bundle.
//
// It sits inside the game screen's own host element, which `GameScreen.teardown`
// removes wholesale, so the panel goes with the screen it describes. That is
// not enough on its own: it also SUBSCRIBES to the machine, and a subscription
// outlives a removed node. `destroy` unsubscribes, and the ten-lap test counts
// subscribers rather than trusting that.
//
// ---------------------------------------------------------------------------
// THE SAME `?debug=` FLAG, NOT A SECOND ONE
// ---------------------------------------------------------------------------
//
// `?debug=fsm`, read off `location.search` exactly as `debugOutline.ts` reads
// `?debug=layout`. A comma list is accepted so `?debug=fsm,layout` can mean
// both later — but **it does not work today**, because `debugOutline.ts` tests
// `=== 'layout'` and a list would turn the outlines off. That is a wart and it
// is recorded rather than fixed: touching that predicate is a change to step
// 07's file for the convenience of step 17's, and debt item 2 (the flag not
// surviving a navigation) is the owner's to schedule.
import type { SpinFsm } from '../core/fsm/SpinFsm';
import { log } from '../core/log';

/** The class the panel hangs off, and the string the test greps for. */
const OVERLAY_CLASS = 'rfs-debug-fsm';

/** `?debug=fsm`, or a comma list containing it. See the header. */
function requested(): boolean {
  const flag = new URLSearchParams(window.location.search).get('debug');
  if (flag === null) return false;
  return flag.split(',').some((part) => part.trim() === 'fsm');
}

export interface FsmOverlay {
  /** Unsubscribe from the machine and remove the panel. */
  destroy(): void;
}

/**
 * Install the overlay, or do nothing at all if the flag is absent.
 *
 * @returns `null` when not requested, so the caller has nothing to destroy and
 *   cannot accidentally hold a handle to a panel that was never built. The
 *   alternative — a no-op object — would make "the overlay is off" and "the
 *   overlay is broken" the same reading from the outside.
 */
export function installFsmOverlay(host: HTMLElement, fsm: SpinFsm): FsmOverlay | null {
  if (!requested()) return null;

  const panel = document.createElement('pre');
  panel.className = OVERLAY_CLASS;
  panel.style.position = 'absolute';
  // Bottom-LEFT. The top-left is the top bar's home button, the right-hand end
  // of the bottom bar is the spin button, and the middle is the win box; this
  // is the one corner of the 1180 x 800 stage nothing is drawn in.
  panel.style.left = '12px';
  panel.style.bottom = '92px';
  panel.style.margin = '0';
  panel.style.padding = '8px 10px';
  panel.style.font = '12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace';
  panel.style.color = '#ffffff';
  panel.style.background = 'rgba(0, 0, 0, 0.66)';
  panel.style.border = '1px solid #ff2d95';
  panel.style.borderRadius = '4px';
  panel.style.whiteSpace = 'pre';
  // THE CANVAS UNDERNEATH STAYS CLICKABLE. `debugOutline.ts` makes the same
  // point at length and it is the same rule: a debug flag that changes what the
  // player can press is a debug flag that changes the game's behaviour, which
  // is the one thing it must never do. The spin button is not under this
  // corner, but "not today" is not a reason to leave it interactive.
  panel.style.pointerEvents = 'none';
  panel.style.zIndex = '20';

  const render = (): void => {
    const rows = fsm.history();
    const lines = [`FSM  ${fsm.state}`];
    if (rows.length === 0) {
      lines.push('  (no transitions yet)');
    } else {
      // Oldest first, which is the order they happened in. The ring is ten
      // deep, so what is on screen IS the last ten and nothing is sliced here.
      for (const row of rows) lines.push(`  ${row.from} --${row.event}--> ${row.to}`);
    }
    const ignored = fsm.ignoredSinceChange();
    // The literal answer to §10.6's motivating question. See
    // `SpinFsm.ignoredSinceChange` for why this is a count and not ten more
    // rows in the ring.
    if (ignored > 0) lines.push(`  (${String(ignored)} event(s) ignored since)`);
    panel.textContent = lines.join('\n');
  };

  render();
  // TWO SUBSCRIPTIONS, AND BOTH ARE NEEDED.
  //
  // `onChange` redraws the state line and the ring. `onIgnored` redraws the
  // count below them — because that number changes WITHOUT the state changing,
  // and an overlay that only listened for transitions showed a stale "3
  // ignored" until something else happened. Measured, not theorised: step 17's
  // ring test drove six refusals in a row and the panel went on claiming the
  // count from before them.
  //
  // `render` reads `fsm.state` and `fsm.history()` rather than anything it is
  // handed, so it shows the machine's truth whatever order the subscribers were
  // registered in. See `SpinFsm.send`'s note on nested sends.
  const unsubscribeChange = fsm.onChange(render);
  const unsubscribeIgnored = fsm.onIgnored(render);
  host.appendChild(panel);

  if (import.meta.env.DEV) log.scene(
    () =>
      `[debug] fsm overlay on — ${fsm.state}, ring of 10 (§10.6).\n` +
      '        Ignored events are NOT in the ring; they are counted, and every one is\n' +
      "        logged by SpinFsm.send on the logger's `fsm` channel. Remove ?debug=fsm to turn it off.",
  );

  return {
    destroy(): void {
      unsubscribeChange();
      unsubscribeIgnored();
      panel.remove();
    },
  };
}
