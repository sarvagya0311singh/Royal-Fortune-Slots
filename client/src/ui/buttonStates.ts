// client/src/ui/buttonStates.ts — THE CHROME BUTTONS' STATE RULE, written once for
// both renderers. Step 56.
//
// Today: the top bar's home, menu and store (in the lobby's DOM bar and the
// game's Pixi bar), and the game bar's info, minus, plus, spin and turbo. Each
// asks this rule which art to show; the DOM bar paints the answer with a sprite
// swap (`domStateButton` in `Button.ts`), the Pixi screens with a texture swap
// (`pixiButton.ts`).
// Later: any chrome button with state art (PLAY, the paytable's arrows and tabs).
//
// THE RULE (the owner's brief):
//   disabled → <id>.disabled, and it ignores presses;
//   pressed  → <id>.pressed — a pointer is down on it, until up or leave;
//   hover    → <id>.hover   — a pointer is over it; NEVER on touch;
//   otherwise <id>.
// A button DECLARES the states it has (the manifest's), and only those are ever
// asked for: a state it does not declare is not part of its look (turbo has
// hover only, so a press keeps its hover). "Disabled" is the exception — a
// button with no disabled art must never be disabled, so that THROWS. And every
// declared state is checked against the manifest when the button is made: a
// missing frame is an error, never a silent fall back to the normal art.
//
// WHY ITS OWN FILE, with no DOM and no Pixi in it: the rule is the same for
// both renderers, and the Pixi chunk must not import DOM code (nor the lobby
// Pixi). The renderer glue is two small functions in the renderers' own files.
//
// SINCE STEP 61 (debt 137 closed) ALSO THE KIT's `Button.ts` (step 47: the
// profile's and every popup's buttons), whose own copy of the four states was
// deleted; its DOM glue, `domStateButton`, is now shared with the lobby's bar.

/** A button's look: its normal art, or one of the three state suffixes. */
export type ButtonLook = 'normal' | 'hover' | 'pressed' | 'disabled';

/** The suffix each look adds to the art id. `normal` is the id itself. */
export const LOOK_SUFFIX: Readonly<Record<ButtonLook, string>> = {
  normal: '',
  hover: '.hover',
  pressed: '.pressed',
  disabled: '.disabled',
};

/** What the pointer and the caller say about one button right now. */
export interface ButtonFacts {
  readonly over: boolean;
  readonly down: boolean;
  readonly disabled: boolean;
}

/** THE RULE: which look these facts ask for, among the states the button declares. */
export function lookFor(facts: ButtonFacts, declared: readonly ButtonLook[], base = 'a button'): ButtonLook {
  if (facts.disabled) {
    if (!declared.includes('disabled')) throw new Error(`buttonStates: ${base} has no disabled art (it declares ${declared.join(', ')}) and must never be disabled.`);
    return 'disabled';
  }
  if (facts.down && declared.includes('pressed')) return 'pressed';
  if (facts.over && declared.includes('hover')) return 'hover';
  return 'normal';
}

/** One stateful button: feed it pointer traffic and the caller's `disabled`; it says which art id to show. */
export interface ButtonLookControl {
  /** A pointer came over it. `pointerType` 'touch' never hovers. */
  enter(pointerType: string): void;
  /** The pointer left: no hover, and a press in progress is over. */
  leave(): void;
  /** A pointer went down on it (ignored while disabled). */
  down(): void;
  /** The pointer came up, or the browser cancelled it. */
  up(): void;
  /** The caller's verdict. Disabling also ends any hover or press on it. */
  setDisabled(disabled: boolean): void;
  readonly disabled: boolean;
  /** The look now, and its art id. */
  readonly look: ButtonLook;
  readonly art: string;
}

/**
 * Make one button's control. `hasFrame` is the manifest's answer (`Assets.hasFrame`);
 * every declared state must have a frame, or this throws. `show` is called with
 * the art id whenever it changes, and once now.
 */
export function createButtonLook(
  base: string,
  declared: readonly ButtonLook[],
  hasFrame: (id: string) => boolean,
  show: (artId: string) => void,
): ButtonLookControl {
  const missing = declared.filter((look) => !hasFrame(base + LOOK_SUFFIX[look]));
  if (missing.length > 0) {
    throw new Error(`buttonStates: ${base} declares ${missing.map((l) => base + LOOK_SUFFIX[l]).join(', ')}, which the manifest does not have.`);
  }
  let over = false;
  let down = false;
  let disabled = false;
  let look: ButtonLook = 'normal';
  const settle = (): void => {
    const next = lookFor({ over, down, disabled }, declared, base);
    if (next === look) return;
    look = next;
    show(base + LOOK_SUFFIX[look]);
  };
  show(base);
  return {
    enter(pointerType: string): void {
      if (pointerType === 'touch') return; // hover never on touch
      over = true;
      settle();
    },
    leave(): void {
      over = false;
      down = false;
      settle();
    },
    down(): void {
      if (disabled) return;
      down = true;
      settle();
    },
    up(): void {
      down = false;
      settle();
    },
    setDisabled(value: boolean): void {
      disabled = value;
      if (value) {
        // A disabled button takes no pointer events, so nothing would ever
        // clear these: end them now, or hover sticks after it comes back.
        over = false;
        down = false;
      }
      settle();
    },
    get disabled(): boolean {
      return disabled;
    },
    get look(): ButtonLook {
      return look;
    },
    get art(): string {
      return base + LOOK_SUFFIX[look];
    },
  };
}
