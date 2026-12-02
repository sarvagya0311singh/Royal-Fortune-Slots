// client/src/ui/ProfilePanel.ts — THE PROFILE PANEL (step 31), REDESIGNED AT
// STEP 47 to the owner's mocks, with placeholder art.
//
// Today: pressing the top bar's avatar ring — in the lobby or in any game —
// opens a panel over the stage: a title band (PROFILE and a close X); a left
// card with the avatar in a large ring and three fields — USERNAME (editable),
// USER ID (the public player number, step 46) and LEVEL; a right card holding
// step 31's five RESERVED regions, empty; and DELETE ACCOUNT, which opens the
// popup (`DeleteAccountPopup.ts`, wired by `main.ts`). Later: the reserved
// regions fill; EMAIL replaces LEVEL as the third field once sign-in exists; the
// owner's final art arrives through `tools/assetgen/replace/` with no change here.
//
// PLATFORM UI, NOT SLOT UI (the owner's ruling). Every picture is a SHELL
// asset by a generic id (`profile.*`, `ui.*`); nothing here names a game or
// loads a game's pack. Every coordinate is `core/layout.ts`'s `profilePanel`.
//
// WHAT IT DECIDES: NOTHING THAT IS THE SERVER's. The name shown is the one the
// SERVER answered with (the session's, then each rename's); the number is the
// session's; the level is the model's three numbers through the bars' own
// derivation (`levelProgress.ts`). Before sending a name the panel runs the
// contract's `checkPlayerName` to PREDICT a refusal — the platform enforces it.
//
// THE NAME's MESSAGE (NAME SAVED / NOT SAVED …) sits in the band under the
// fields (`core/layout.ts` says why), and a refusal also turns the USERNAME
// field to its `error` art until the player next types or focuses it.
//
// DOM, built once by `main.ts`, page lifetime, at `LAYER.profile` (997): under
// the out-of-coins pop-up, the DELETE ACCOUNT popup and the connection overlay.
import type { PlayerNameResponse } from '@rfs/contracts';
import { checkPlayerName, codePointName, GUEST_NAME_PREFIX, PLAYER_NAME_MAX } from '@rfs/contracts';

import type { Assets } from '../core/assets';
import { profilePanel } from '../core/layout';
import type { Rect } from '../core/layout';
import { log } from '../core/log';
import { countOrDash, textOrDash } from '../core/serverText';
import { createButton } from './Button';
import type { KitButton } from './Button';
import { installPanelOutlines } from './debugOutline';
import { applyBackground, applySprite } from './domAssets';
import { createLine, createPanel, fitLine, LAYER, TEXT, textCss } from './Panel';
import type { Line } from './Panel';
import { assertProfilePanelCloses, profileRegions } from './profileRegions';
import { readLevel } from './topbar/levelProgress';
import type { TopBarModel } from './topbar/TopBarModel';

/** The copy, in one place, so the doc and the tests can quote it. */
export const PROFILE_COPY = {
  title: 'PROFILE',
  username: 'USERNAME',
  userId: 'USER ID',
  levelLabel: 'LEVEL',
  deleteAccount: 'DELETE ACCOUNT',
  hint: 'EDIT YOUR NAME, THEN PRESS ENTER',
  saving: 'SAVING…',
  saved: 'NAME SAVED',
  level: (level: number, caption: string) => `${String(level)} · ${caption}`,
  refused: {
    control: (codePoint: number) => `NOT SAVED · ${codePointName(codePoint)} IS A CONTROL CHARACTER`,
    empty: 'NOT SAVED · A NAME CANNOT BE EMPTY',
    // STEP 46: `GUEST1024` is what the platform calls a player who has not chosen.
    reserved: `NOT SAVED · A NAME CANNOT START WITH ${GUEST_NAME_PREFIX}`,
    length: `NOT SAVED · AT MOST ${String(PLAYER_NAME_MAX)} CHARACTERS`,
    type: 'NOT SAVED · A NAME MUST BE TEXT',
    server: 'NOT SAVED · THE SERVER REFUSED IT',
    failed: 'NOT SAVED · TRY AGAIN',
  },
} as const;

type FieldState = 'normal' | 'focus' | 'error';

export interface ProfilePanel {
  open(): void;
  close(): void;
  /** The server's name and public number for this player — the session's, or a rename's answer. */
  setPlayer(name: string, playerNumber: number): void;
  /** The panel's buttons, for the debug handle (states on screen). */
  buttons(): { readonly close: KitButton; readonly deleteAccount: KitButton };
  /** What is on screen — the tests print it. */
  read(): {
    readonly shown: boolean;
    readonly name: string;
    readonly field: string;
    readonly fieldState: FieldState;
    readonly userId: string;
    readonly level: string;
    readonly message: string;
    readonly avatar: string;
    readonly reserved: readonly string[];
    readonly opens: number;
  };
  nodeCount(): number;
  destroy(): void;
}

/**
 * Place `el` at `rect` (container-relative) inside `parent`. `sized`: the element
 * takes the rectangle's size — for a LOOSE plate (`applyBackground` sets no size)
 * and for text and reserved regions; an atlas sprite is sized by its art instead.
 */
function put(parent: HTMLElement, el: HTMLElement, rect: Rect, sized: boolean): HTMLElement {
  Object.assign(el.style, {
    position: 'absolute',
    left: `${String(rect.x)}px`,
    top: `${String(rect.y)}px`,
    ...(sized ? { width: `${String(rect.width)}px`, height: `${String(rect.height)}px` } : {}),
  } satisfies Partial<CSSStyleDeclaration>);
  parent.append(el);
  return el;
}

/**
 * @param rename the seam's `setPlayerName`, handed in so this file names no transport.
 * @param deleteAccount what DELETE ACCOUNT does — `main.ts` opens the popup.
 */
export function createProfilePanel(
  mount: HTMLElement,
  assets: Assets,
  model: TopBarModel,
  rename: (name: string) => Promise<PlayerNameResponse>,
  deleteAccount: () => void,
): ProfilePanel {
  // Every group still closes with the ART's sizes — checked before anything is
  // built. Throws (house style). The declared sizes are checked at load.
  assertProfilePanelCloses(assets);

  const p = profilePanel;
  // The scrim and show/hide are step 31's `Panel.ts`; its `bar.winBox` boxes are not used any more.
  const panel = createPanel(mount, assets, { name: 'profile', zIndex: LAYER.profile, textInset: 0 });

  const body = put(panel.root, document.createElement('div'), p.body, true);
  body.dataset.region = 'body';

  // --- the header: PROFILE, and the close X ------------------------------------
  const header = put(body, document.createElement('div'), p.header, true);
  applyBackground(header, assets, 'profile.header');
  createLine(header, p.title, p.type.title, 'left', PROFILE_COPY.title, TEXT.title);
  const closeButton = createButton(body, assets, 'ui.button.close', p.close, { name: 'Close' });

  // --- the left card: the avatar in its ring, three fields, the message --------
  const left = put(body, document.createElement('div'), p.leftCard, true);
  applyBackground(left, assets, 'profile.card.left');
  const AVATAR_ID = 'profile.avatar.default';
  const avatar = put(left, document.createElement('div'), p.avatar, false);
  applySprite(avatar, assets, AVATAR_ID);
  avatar.dataset.region = 'avatar';
  avatar.dataset.art = AVATAR_ID;
  // The ring is drawn OVER the avatar: its centre is transparent.
  const ring = put(left, document.createElement('div'), p.ring, false);
  applySprite(ring, assets, 'profile.avatar.ring');

  const field = (rect: Rect, label: string): { box: HTMLElement; value: Line; draw: (state: FieldState) => void } => {
    const box = put(left, document.createElement('div'), rect, false);
    const draw = (state: FieldState): void => {
      applySprite(box, assets, state === 'normal' ? 'ui.field' : `ui.field.${state}`);
      box.dataset.state = state;
    };
    draw('normal');
    // STEP 48: the label cyan Poppins Bold, the value white Poppins Medium (the mocks).
    createLine(box, p.fieldLabel, p.type.label, 'left', label, TEXT.label);
    return { box, value: createLine(box, p.fieldValue, p.type.value, 'left', '', TEXT.value), draw };
  };
  const username = field(p.fields.username, PROFILE_COPY.username);
  const userId = field(p.fields.userId, PROFILE_COPY.userId);
  const level = field(p.fields.level, PROFILE_COPY.levelLabel);
  // STEP 48: under the left card, in the body (`core/layout.ts` says why).
  const message = createLine(body, p.message, p.type.message, 'center', PROFILE_COPY.hint, TEXT.message);

  // The name is an <input> laid over USERNAME's value line — a form control, not
  // art — transparent, in the panel's font, re-fitted on every keystroke (§1.5).
  const input = document.createElement('input');
  input.type = 'text';
  input.spellcheck = false;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', 'Your name');
  Object.assign(input.style, {
    border: 'none',
    outline: 'none',
    background: 'transparent',
    textAlign: 'left',
    ...textCss(TEXT.value), // STEP 48: the value's style, as the other two fields
    caretColor: '#00E5FF',
    padding: '0',
    margin: '0',
  } satisfies Partial<CSSStyleDeclaration>);
  put(username.box, input, p.fieldValue, true);
  username.value.el.style.display = 'none'; // the input IS the value
  const fitInput = (): void => {
    input.style.fontSize = `${String(fitLine(input.value, p.fieldValue.width, p.type.value, TEXT.value))}px`;
  };

  // --- the right card: step 31's five reserved regions, BUILT and EMPTY ----------
  const right = put(body, document.createElement('div'), p.rightCard, true);
  applyBackground(right, assets, 'profile.card.right');
  const reserved: string[] = [];
  for (const [name, rect] of Object.entries(p.reserved)) {
    const el = put(right, document.createElement('div'), rect, true);
    el.dataset.region = name;
    el.dataset.reserved = 'true';
    reserved.push(name);
  }

  // --- DELETE ACCOUNT, with the trash icon left of its label --------------------
  const deleteButton = createButton(body, assets, 'ui.button.wide.danger', p.deleteButton, {
    label: PROFILE_COPY.deleteAccount,
    labelRect: p.deleteLabel,
    labelSize: p.type.button,
    icon: { id: 'ui.icon.trash', rect: p.deleteIcon },
  });

  installPanelOutlines(panel.root, profileRegions(), [assets]);

  let name = '';
  let opens = 0;
  let saving = 0;
  let fieldState: FieldState = 'normal';
  const setField = (state: FieldState): void => {
    fieldState = state;
    username.draw(state);
  };

  const showLevel = (): void => {
    const state = model.state;
    level.value.write(PROFILE_COPY.level(state.level, readLevel(state).caption));
  };
  // THE LEVEL FOLLOWS THE MODEL, always — a level-up while the panel is open
  // moves the line with no reload.
  const unsubscribe = model.subscribe(showLevel);
  showLevel();

  const putName = (value: string): void => {
    input.value = value;
    fitInput();
  };

  input.addEventListener('input', () => {
    fitInput();
    if (fieldState === 'error') setField('focus');
  });
  input.addEventListener('focus', () => {
    setField('focus');
  });
  input.addEventListener('blur', () => {
    if (fieldState === 'focus') setField('normal');
  });

  // SAVE ON `change`: Enter, or leaving the field with an edit made (step 31).
  input.addEventListener('change', () => {
    const typed = input.value;
    const checked = checkPlayerName(typed);
    if (!checked.ok) {
      // PREDICTED, NOT SENT: the platform enforces the same rule.
      const copy =
        checked.reason === 'control' ? PROFILE_COPY.refused.control(checked.codePoint)
          : checked.reason === 'length' ? PROFILE_COPY.refused.length
            : checked.reason === 'empty' ? PROFILE_COPY.refused.empty
              : checked.reason === 'reserved' ? PROFILE_COPY.refused.reserved
                : PROFILE_COPY.refused.type;
      if (import.meta.env.DEV) log.input(() => `[profile] name refused BEFORE sending · ${checked.error}`);
      message.write(copy);
      putName(name);
      setField('error');
      return;
    }
    if (checked.name === name) {
      putName(name);
      return;
    }
    const mine = ++saving;
    message.write(PROFILE_COPY.saving);
    rename(checked.name).then(
      (answer) => {
        if (mine !== saving) return; // a later edit owns the field now
        name = textOrDash(answer.name, 'the stored name (PlayerNameResponse.name)'); // THE SERVER's name, not the one typed
        userId.value.write(countOrDash(answer.playerNumber, 'the player number (PlayerNameResponse.playerNumber)'));
        putName(name);
        message.write(PROFILE_COPY.saved);
        if (fieldState === 'error') setField(document.activeElement === input ? 'focus' : 'normal');
        if (import.meta.env.DEV) log.input(() => `[profile] name stored by the server: ${JSON.stringify(name)}`);
      },
      (error: unknown) => {
        if (mine !== saving) return;
        const text = error instanceof Error ? error.message : String(error);
        log.warn(`[profile] the name was not stored: ${text}`);
        message.write(/ 400\b|HTTP 400|status 400/.test(text) ? PROFILE_COPY.refused.server : PROFILE_COPY.refused.failed);
        putName(name);
        setField('error');
      },
    );
  });

  closeButton.onPress(() => {
    api.close();
  });
  deleteButton.onPress(() => {
    input.blur();
    deleteAccount();
  });

  const api: ProfilePanel = {
    open(): void {
      opens += 1;
      putName(name);
      setField('normal');
      message.write(PROFILE_COPY.hint);
      showLevel();
      panel.show();
    },
    close(): void {
      if (!panel.shown) return;
      input.blur();
      panel.hide();
    },
    setPlayer(value: string, playerNumber: number): void {
      // STEP 50: "—", never "undefined", against a platform older than this
      // client (no `name` before step 31, no `playerNumber` before step 46).
      name = textOrDash(value, 'the player name (SessionOpenResponse.name)');
      putName(name);
      // STEP 47 (debt 130): the number, as plain digits — a label, not a quantity.
      userId.value.write(countOrDash(playerNumber, 'the player number (playerNumber)'));
    },
    buttons: () => ({ close: closeButton, deleteAccount: deleteButton }),
    read() {
      return {
        shown: panel.shown,
        name,
        field: input.value,
        fieldState,
        userId: userId.value.text,
        level: level.value.text,
        message: message.text,
        avatar: avatar.dataset.art ?? '',
        reserved,
        opens,
      };
    },
    nodeCount: () => panel.nodeCount(),
    destroy(): void {
      unsubscribe();
      panel.destroy();
    },
  };
  return api;
}
