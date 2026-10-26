// client/src/ui/topbar/levelProgress.ts — §9.7's derivation, written ONCE for
// both bars. Step 30.
//
// Today: turns the model's three raw numbers (`level`, `xp`, `xpToNext`) into
// the two things a bar shows — how full the fill is, and the caption — for
// `TopBarDomView` (lobby) and `TopBarPixiView` (game) alike. Later: a
// `1,320 / 2,000 XP` readout or the profile panel's level line read the same
// function, and nothing in the model changes.
//
// WHY ITS OWN FILE, when steps 02 and 08 derived the fill inline in each view.
// §9.7's whole argument is that a value DERIVED from the same facts cannot
// disagree the way two stored copies can. That held while each view's
// derivation was one line. Step 30 gave it a branch — the top of the table,
// where `xpToNext` is `null` and the caption is `MAX LEVEL` — and two copies of
// a derivation with a branch are two copies free to take it differently. One
// function makes "the DOM bar and the Pixi bar show the same fill and the same
// caption" a property of the code rather than of two edits made the same day.
//
// It is PURE and renderer-free: no DOM, no Pixi, no pixels. Each view still
// turns the fraction into whole pixels of its own track (`Math.round`), and
// CROPS its full-size fill to that width — never scales it (§1.5: nothing
// stretches; `docs/ART-BRIEF.md`'s `topbar.levelFill`).
import type { TopBarState } from './TopBarModel';

/** What a bar shows for a level. */
export interface LevelReading {
  /** How much of the track the fill covers, `0..1`. Not stored anywhere — derived on every render. */
  readonly fraction: number;
  /** `66% TO LEVEL 5`, or `MAX LEVEL` at the top. */
  readonly caption: string;
}

/**
 * The derivation. `xpToNext === null` is the top of the table: the bar is
 * full and says so. A non-positive `xpToNext` is the model's pre-server
 * stand-in (or a bad write): an empty bar, never a division by zero.
 */
export function readLevel(state: Pick<TopBarState, 'level' | 'xp' | 'xpToNext'>): LevelReading {
  if (state.xpToNext === null) return { fraction: 1, caption: 'MAX LEVEL' };
  const fraction = state.xpToNext > 0 ? Math.min(1, Math.max(0, state.xp / state.xpToNext)) : 0;
  return { fraction, caption: `${String(Math.floor(fraction * 100))}% TO LEVEL ${String(state.level + 1)}` };
}
