// client/src/ui/ProfilePanel.ts — THE PROFILE POP-UP, AS FAR AS THE ART ALLOWS (step 31).
//
// Today: pressing the profile ring opens a panel over the stage showing the
// player's avatar, their name (editable), their level, and a line saying what
// happened to the last edit, with a CLOSE box — and five empty regions held
// open for what comes later (`core/layout.ts`'s `profilePanel.reserved`). Later:
// those regions fill (stats, achievements, settings, history, an avatar
// chooser), each mounting into its own element without moving anything here;
// the art pass replaces the boxes and gives the body a panel (`Panel.ts`).
//
// WHAT IT DECIDES: NOTHING THAT IS THE SERVER's. The level line is the model's
// three numbers through the same derivation as both bars (`levelProgress.ts`),
// so it cannot disagree with them and moves the instant a level-up arrives. The
// name shown is the one the SERVER answered with — the session's on load, the
// rename's after an edit. Before sending, the panel runs the contract's
// `checkPlayerName` to PREDICT a refusal (so a bad name is answered at once and
// never sent); the platform enforces the same rule, and the database a third
// time. A refusal puts the last stored name back in the field.
//
// THE AVATAR HAS ONE PICTURE (step 31's ruling 4). `topbar.avatar.default` is
// drawn in its 56 × 56 slot; the slot is what a chooser would fill, and the
// region beside it is reserved for the choices. No chooser is built: a chooser
// with one choice is a control that does nothing (debt 95).
//
// DOM, built once by `main.ts`, page lifetime, UNDER the out-of-coins pop-up and
// the connection overlay (z-index 998). A connection that drops while it is open
// covers it; navigating closes it (`main.ts`).
import type { PlayerNameResponse } from '@rfs/contracts';
import { checkPlayerName, codePointName, GUEST_NAME_PREFIX, PLAYER_NAME_MAX } from '@rfs/contracts';

import type { Assets } from '../core/assets';
import { profilePanel } from '../core/layout';
import { log } from '../core/log';
import { installPanelOutlines } from './debugOutline';
import { applySprite } from './domAssets';
import { createPanel, PANEL_FONT } from './Panel';
import { assertProfilePanelCloses, profileRegions } from './profileRegions';
import { readLevel } from './topbar/levelProgress';
import type { TopBarModel } from './topbar/TopBarModel';

/** Under the out-of-coins pop-up (999) and the connection overlay (1000). */
const Z_INDEX = 998;

/** The copy, in one place, so the doc and the tests can quote it. */
export const PROFILE_COPY = {
  hint: 'EDIT YOUR NAME, THEN PRESS ENTER',
  saving: 'SAVING…',
  saved: 'NAME SAVED',
  close: 'CLOSE',
  level: (level: number, caption: string) => `LEVEL ${String(level)} · ${caption}`,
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

export interface ProfilePanel {
  open(): void;
  close(): void;
  /** The server's name for this player — the session's, or a rename's answer. */
  setName(name: string): void;
  /** What is on screen — the tests print it. */
  read(): {
    readonly shown: boolean;
    readonly name: string;
    readonly field: string;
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
 * @param rename the seam's `setPlayerName`, handed in so this file names no
 *   transport — the same shape as the ROC pop-up's `backToLobby`.
 */
export function createProfilePanel(
  mount: HTMLElement,
  assets: Assets,
  model: TopBarModel,
  rename: (name: string) => Promise<PlayerNameResponse>,
): ProfilePanel {
  // The boxes' sizes are the art's, which `core/layout.ts` cannot know: checked
  // here, against the manifest, before anything is built. Throws (house style).
  assertProfilePanelCloses(assets);

  const panel = createPanel(mount, assets, { name: 'profile', zIndex: Z_INDEX, textInset: profilePanel.textInset });

  // --- the avatar: one picture, in its slot, at its native size ------------
  const AVATAR_ID = 'topbar.avatar.default';
  const avatar = document.createElement('div');
  applySprite(avatar, assets, AVATAR_ID);
  const art = assets.frameFor(AVATAR_ID);
  Object.assign(avatar.style, {
    position: 'absolute',
    left: `${String(profilePanel.avatar.x - art.anchor[0] * art.width)}px`,
    top: `${String(profilePanel.avatar.y - art.anchor[1] * art.height)}px`,
  } satisfies Partial<CSSStyleDeclaration>);
  avatar.dataset.region = 'avatar';
  avatar.dataset.art = AVATAR_ID;
  panel.root.append(avatar);

  // --- the reserved regions: BUILT, EMPTY, held open (step 03's lesson) ----
  const reserved: string[] = [];
  for (const [name, rect] of Object.entries(profilePanel.reserved)) {
    const el = document.createElement('div');
    el.dataset.region = name;
    el.dataset.reserved = 'true';
    Object.assign(el.style, {
      position: 'absolute',
      left: `${String(rect.x)}px`,
      top: `${String(rect.y)}px`,
      width: `${String(rect.width)}px`,
      height: `${String(rect.height)}px`,
    } satisfies Partial<CSSStyleDeclaration>);
    panel.root.append(el);
    reserved.push(name);
  }

  // --- the name: a text field inside a box ---------------------------------
  // An <input> is a form control, not art: it is laid over the box's sprite,
  // transparent, in the panel's font, and its type shrinks to fit the box like
  // every other line (§1.5) — re-fitted on every keystroke.
  const nameBox = panel.box('div', profilePanel.name);
  const field = document.createElement('input');
  field.type = 'text';
  field.spellcheck = false;
  field.autocomplete = 'off';
  field.setAttribute('aria-label', 'Your name');
  Object.assign(field.style, {
    position: 'absolute',
    left: `${String(profilePanel.textInset)}px`,
    top: '0',
    width: `${String(panel.textRoom)}px`,
    height: '100%',
    border: 'none',
    outline: 'none',
    background: 'transparent',
    color: '#ffffff',
    textAlign: 'center',
    fontFamily: PANEL_FONT.family,
    fontWeight: String(PANEL_FONT.weight),
    padding: '0',
  } satisfies Partial<CSSStyleDeclaration>);
  nameBox.el.append(field);
  const fitField = (): void => {
    field.style.fontSize = `${String(panel.fitSize(field.value))}px`;
  };
  field.addEventListener('input', fitField);

  const levelBox = panel.box('div', profilePanel.level);
  const message = panel.box('div', profilePanel.message, PROFILE_COPY.hint);
  const closeBox = panel.box('button', profilePanel.close, PROFILE_COPY.close);

  installPanelOutlines(panel.root, profileRegions(assets), [assets]);

  let name = '';
  let opens = 0;
  let saving = 0;

  const showLevel = (): void => {
    const state = model.state;
    panel.write(levelBox, PROFILE_COPY.level(state.level, readLevel(state).caption));
  };
  // THE LEVEL FOLLOWS THE MODEL, always — so a level-up while the panel is open
  // (a resumed round landing behind it) moves the line with no reload.
  const unsubscribe = model.subscribe(showLevel);
  showLevel();

  const putName = (value: string): void => {
    field.value = value;
    fitField();
  };

  // SAVE ON `change`: Enter, or leaving the field with an edit made.
  field.addEventListener('change', () => {
    const typed = field.value;
    const checked = checkPlayerName(typed);
    if (!checked.ok) {
      // PREDICTED, NOT SENT: the same rule the platform enforces, run first so
      // the player hears at once. The stored name goes back in the field.
      const copy =
        checked.reason === 'control' ? PROFILE_COPY.refused.control(checked.codePoint)
          : checked.reason === 'length' ? PROFILE_COPY.refused.length
            : checked.reason === 'empty' ? PROFILE_COPY.refused.empty
              : checked.reason === 'reserved' ? PROFILE_COPY.refused.reserved
                : PROFILE_COPY.refused.type;
      if (import.meta.env.DEV) log.input(() => `[profile] name refused BEFORE sending · ${checked.error}`);
      panel.write(message, copy);
      putName(name);
      return;
    }
    if (checked.name === name) {
      putName(name);
      return;
    }
    const mine = ++saving;
    panel.write(message, PROFILE_COPY.saving);
    rename(checked.name).then(
      (answer) => {
        if (mine !== saving) return; // a later edit owns the field now
        name = answer.name; // THE SERVER's name, not the one typed
        putName(name);
        panel.write(message, PROFILE_COPY.saved);
        if (import.meta.env.DEV) log.input(() => `[profile] name stored by the server: ${JSON.stringify(name)}`);
      },
      (error: unknown) => {
        if (mine !== saving) return;
        const text = error instanceof Error ? error.message : String(error);
        log.warn(`[profile] the name was not stored: ${text}`);
        panel.write(message, / 400\b|HTTP 400|status 400/.test(text) ? PROFILE_COPY.refused.server : PROFILE_COPY.refused.failed);
        putName(name);
      },
    );
  });

  closeBox.el.addEventListener('click', () => {
    api.close();
  });

  const api: ProfilePanel = {
    open(): void {
      opens += 1;
      putName(name);
      panel.write(message, PROFILE_COPY.hint);
      showLevel();
      panel.show();
    },
    close(): void {
      if (!panel.shown) return;
      field.blur();
      panel.hide();
    },
    setName(value: string): void {
      name = value;
      putName(value);
    },
    read() {
      return {
        shown: panel.shown,
        name,
        field: field.value,
        level: levelBox.text.textContent ?? '',
        message: message.text.textContent ?? '',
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
