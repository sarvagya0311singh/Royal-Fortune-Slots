// client/src/ui/pixiButton.ts — the state rule (`buttonStates.ts`) on a Pixi sprite.
// Step 56.
//
// Today: the game's Pixi top bar (home, menu, store) and bottom bar (info, minus,
// plus, spin, turbo). It loads a texture for every state the button declares,
// feeds the sprite's pointer events to the shared rule, and swaps the sprite's
// texture to whatever the rule answers. Nothing is tinted, scaled or faded: a
// state is the art's own frame (the kit's rule since step 47).
//
// WHY ITS OWN FILE: it imports Pixi, so it must live where only the renderer
// chunk reaches it (`GameScene.ts`, `TopBarPixiView.ts`); the rule itself stays in
// `buttonStates.ts`, which the DOM bar shares.
//
// TEXTURE OWNERSHIP (step 06/18's rule): the sprite's NORMAL texture is the one
// `pixiSprite` made, and the scene's `root.destroy({ texture: true })` destroys
// whichever texture the sprite holds at the time. So before that sweep the
// caller calls `reset()` (the sprite back on its normal texture), and after it
// `destroySpares()` (the state textures this file made, once each, with
// `destroy(false)`: the sheet underneath is borrowed).
import type { FederatedPointerEvent, Sprite, Texture } from 'pixi.js';
import type { Assets } from '../core/assets';
import { createButtonLook, LOOK_SUFFIX } from './buttonStates';
import type { ButtonLook, ButtonLookControl } from './buttonStates';
import { frameTexture } from './pixiAssets';

export interface PixiStateButton extends ButtonLookControl {
  /**
   * While false, the button keeps tracking the pointer but does NOT touch the
   * sprite's texture — the spin button shows its STOP / AUTO faces this way, which
   * have no states of their own. Turning it back on paints the current look.
   */
  setActive(active: boolean): void;
  /** Put the sprite back on its normal texture (before the scene's destroy sweep). */
  reset(): void;
  /** Destroy the state textures this made (after the sweep). */
  destroySpares(): void;
}

/**
 * Give `sprite` (already showing `base`, from `pixiSprite`) its declared states.
 * Presses are the caller's (`pointertap` or a gesture recogniser); this only
 * draws. `eventMode` follows `disabled`: a disabled button takes no presses.
 */
export async function pixiStateButton(
  sprite: Sprite,
  assets: Assets,
  base: string,
  declared: readonly ButtonLook[],
  options: {
    /** The normal texture when it is not the sprite's own (the turbo's ON face, a second family on one sprite). The caller owns it. */
    readonly normal?: Texture;
    /** Start inactive (that second family): track, but leave the texture alone. */
    readonly active?: boolean;
  } = {},
): Promise<PixiStateButton> {
  const normal: Texture = options.normal ?? sprite.texture;
  const textures = new Map<string, Texture>([[base, normal]]);
  for (const look of declared) {
    const id = base + LOOK_SUFFIX[look];
    if (!textures.has(id) && assets.hasFrame(id)) textures.set(id, await frameTexture(assets.frameFor(id)));
  }
  let active = options.active ?? true;
  let shown = base;
  const paint = (id: string): void => {
    shown = id;
    if (!active) return;
    const texture = textures.get(id);
    if (texture !== undefined) sprite.texture = texture;
  };
  // Throws here, at construction, if a declared state is not in the manifest.
  const control = createButtonLook(base, declared, (id) => assets.hasFrame(id), paint);

  sprite.on('pointerover', (e: FederatedPointerEvent) => {
    control.enter(e.pointerType);
  });
  sprite.on('pointerout', () => {
    control.leave();
  });
  sprite.on('pointerdown', () => {
    control.down();
  });
  sprite.on('pointerup', () => {
    control.up();
  });
  sprite.on('pointerupoutside', () => {
    control.up();
  });
  sprite.on('pointercancel', () => {
    control.up();
  });

  return {
    enter: (t) => {
      control.enter(t);
    },
    leave: () => {
      control.leave();
    },
    down: () => {
      control.down();
    },
    up: () => {
      control.up();
    },
    setDisabled(value: boolean): void {
      control.setDisabled(value);
      // A disabled button ignores presses: Pixi delivers it no pointer event.
      sprite.eventMode = value ? 'none' : 'static';
      sprite.cursor = value ? 'default' : 'pointer';
    },
    get disabled(): boolean {
      return control.disabled;
    },
    get look(): ButtonLook {
      return control.look;
    },
    get art(): string {
      return control.art;
    },
    setActive(value: boolean): void {
      active = value;
      if (active) paint(shown);
    },
    reset(): void {
      sprite.texture = normal;
    },
    destroySpares(): void {
      for (const [id, texture] of textures) if (id !== base) texture.destroy(false);
    },
  };
}
