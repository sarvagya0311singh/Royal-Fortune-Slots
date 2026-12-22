// client/src/ui/GamePlate.ts — STEP 93 (ARCHITECTURE §6.7; GDD D20, D38): the one
// region above the reels that a game's own client code may write a line in.
//
// Today: an element at `game.plate` (core/layout.ts) with one line of live text
// that shrinks to fit. Its picture is the GAME's (`game.plate` in its own pack),
// painted only if the pack has it; Viking Raid's does not exist yet (VR-ART), so
// the text stands alone. Later: the same, with that picture.
//
// WHY DOM AND NOT PIXI: it is text over the canvas that changes a few times a
// feature, like the popups; it needs no frame and no texture. It is made only
// when a game writes to it, so a game with no client code never has the element.
import type { Assets } from '../core/assets';
import { game } from '../core/layout';
import { applyBackground } from './domAssets';
import { createLine, TEXT } from './Panel';

const ART = 'game.plate';

export interface GamePlate {
  /** Write the line, or null to take the plate away. */
  write(text: string | null): void;
  read(): string | null;
  destroy(): void;
}

export function createGamePlate(mount: HTMLElement, pack: Assets): GamePlate {
  const root = document.createElement('div');
  root.dataset.part = 'game-plate';
  Object.assign(root.style, {
    position: 'absolute',
    left: `${String(game.plate.x)}px`,
    top: `${String(game.plate.y)}px`,
    width: `${String(game.plate.width)}px`,
    height: `${String(game.plate.height)}px`,
    pointerEvents: 'none',
    display: 'none',
  } satisfies Partial<CSSStyleDeclaration>);
  if (pack.hasFrame(ART)) applyBackground(root, pack, ART);
  const line = createLine(
    root,
    { x: game.plateText.inset, y: 0, width: game.plate.width - 2 * game.plateText.inset, height: game.plate.height },
    game.plateText.size,
    'center',
    '',
    TEXT.button,
  );
  mount.append(root);
  return {
    write(text): void {
      line.write(text ?? '');
      root.style.display = text === null ? 'none' : 'block';
    },
    read: () => (root.style.display === 'none' ? null : line.text),
    destroy(): void {
      root.remove();
    },
  };
}
