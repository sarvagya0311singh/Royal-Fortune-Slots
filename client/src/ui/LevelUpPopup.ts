// client/src/ui/LevelUpPopup.ts — LEVEL UP! Step 52 (debt 92).
//
// Today: when a round carries a `levelUp` event (step 30: at most one per round,
// {from, to}), the game screen hands it here and the popup WAITS until a popup may
// open — then shows the kit's plate on the shared dark cover with
// `ui.levelup.burst` behind it (above the cover, so its rays are not dimmed),
// the title "LEVEL UP!", `ui.icon.levelup`, the new level large in Orbitron, the
// line "You reached level N. Keep spinning!", a second line when the new level
// opened a bet rung, and a small primary OK. The top bar's badge has already
// moved (the server's progress, as before): this popup only announces it.
// Later: a sound, an animation of the burst.
//
// WHEN (the architect's default, decided by criteria and recorded): it appears
// at the next moment a popup may open — the same fact the profile ring uses
// (the connection READY, and the screen at rest: the bet live, IDLE or
// PRESENTING, no STOP pending, and autoplay OFF). So never over a round in
// flight, and never interrupting autoplay: it waits until autoplay ends.
// Several level-ups before that moment — several levels in one round, or one per
// round through autoplay — are ONE popup, with the final level and every bet
// they opened.
//
// WHY ITS OWN FILE: the kit's third reuse (after DELETE ACCOUNT and the
// account-deleted notice), and the waiting rule is its own.
import type { Assets } from '../core/assets';
import { formatCoins } from '../core/money';
import { log } from '../core/log';
import { createModal } from './Modal';
import { LAYER } from './Panel';

export const LEVEL_UP_COPY = {
  title: 'LEVEL UP!',
  line: (level: number) => `You reached level ${String(level)}. Keep spinning!`,
  unlocked: (bets: readonly number[]) =>
    bets.length === 1 ? `New bet unlocked: ${formatCoins(bets[0] ?? 0)}` : `New bets unlocked: ${bets.map((b) => formatCoins(b)).join(' · ')}`,
  ok: 'OK',
} as const;

/** What the game screen reports: a level-up, and the bets (in coins) it opened. */
export interface LevelUp {
  readonly from: number;
  readonly to: number;
  readonly unlockedBets: readonly number[];
}

export interface LevelUpPopup {
  /** A level-up happened; show it at the next moment a popup may open. */
  queue(up: LevelUp): void;
  /** Whether a popup may open now (the caller re-asks on every change). */
  release(allowed: boolean): void;
  read(): ReturnType<ReturnType<typeof createModal>['read']> & { readonly pending: LevelUp | null };
}

export function createLevelUpPopup(mount: HTMLElement, assets: Assets): LevelUpPopup {
  const popup = createModal(mount, assets, { name: 'level-up', zIndex: LAYER.popup });
  let pending: LevelUp | null = null;
  let allowedNow = false;

  const show = (): void => {
    if (pending === null || !allowedNow || popup.shown) return;
    const up = pending;
    pending = null;
    if (import.meta.env.DEV) log.level(() => `[level up] popup · level ${String(up.from)} → ${String(up.to)}${up.unlockedBets.length > 0 ? ` · unlocked ${up.unlockedBets.join(', ')}` : ''}`);
    popup.show({
      title: LEVEL_UP_COPY.title,
      icon: 'ui.icon.levelup',
      message: '',
      big: String(up.to),
      lines: [LEVEL_UP_COPY.line(up.to), ...(up.unlockedBets.length > 0 ? [LEVEL_UP_COPY.unlocked(up.unlockedBets)] : [])],
      burst: true,
      actions: [
        {
          art: 'ui.button.small.primary',
          label: LEVEL_UP_COPY.ok,
          press: () => {
            popup.hide();
            show(); // another level-up queued while this one was up
          },
        },
      ],
    });
  };

  return {
    queue(up: LevelUp): void {
      // MERGE, don't stack: one popup for everything since the last one shown.
      pending =
        pending === null
          ? { ...up, unlockedBets: [...up.unlockedBets] }
          : {
              from: Math.min(pending.from, up.from),
              to: Math.max(pending.to, up.to),
              unlockedBets: [...new Set([...pending.unlockedBets, ...up.unlockedBets])].sort((a, b) => a - b),
            };
      if (import.meta.env.DEV) log.level(() => `[level up] queued · ${String(pending?.from)} → ${String(pending?.to)} · ${allowedNow ? 'a popup may open: showing' : 'WAITING (a round in flight, or autoplay)'}`);
      show();
    },
    release(allowed: boolean): void {
      allowedNow = allowed;
      show();
    },
    read: () => ({ ...popup.read(), pending }),
  };
}
