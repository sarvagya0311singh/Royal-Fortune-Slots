// client/src/router/PlaceholderGameScreen.ts — SCAFFOLDING. Delete at step 06.
//
// Today: the screen mounted for every path that is not `/`. It renders the id
// it was handed and a button back to the lobby, and it does nothing else — it
// exists to prove that the `Screen` contract in Screen.ts actually holds, by
// being a second implementation of it that has nothing in common with the
// first. Later: it does not get extended. Step 06 writes a real game shell that
// implements the same two methods, changes the one line of main.ts's route
// table that names this class, and deletes this file.
//
// EXPLICITLY NOT HERE, because every one of them is step 06's: no Pixi
// Application, no reel frame, no bottom bar, no win box, no asset loading, no
// game manifest, no slot config. It imports no renderer — the whole point of
// step 03's Pixi removal is that the bundle stays renderer-free until there is
// a renderer to run, and a placeholder that booted one would undo that a step
// early for a screen that draws two sentences.
//
// WHY IT LIVES IN router/ AND NOT IN A FOLDER OF ITS OWN. It is not a game
// screen; it is the router's fallback, and its entire reason to exist is the
// contract next door. A `client/src/game/` created for it would be a folder
// named after something that does not exist yet, which step 06 would then
// inherit whether or not the name turned out to be right. Putting it here says
// what it is — scaffolding owned by the router — and makes its removal one
// file and one line. This is a placement call, not a rule; flagged in the step
// doc.
import { stage, topBar } from '../core/layout';
import { LOBBY_PATH } from './Router';
import type { Navigate, Screen } from './Screen';

export class PlaceholderGameScreen implements Screen {
  readonly #gameId: string;
  readonly #navigate: Navigate;

  /** Null when not mounted. The flag `teardown` flips, and the proof it ran. */
  #root: HTMLDivElement | null = null;
  /** Exactly what was added, so teardown removes exactly that. */
  #teardowns: (() => void)[] = [];

  /**
   * @param gameId the path with its leading slash removed, VERBATIM. It is not
   *   checked against the catalog and it is not sanitised into something
   *   prettier — the screen shows what the URL said, so `/this-game-does-not-
   *   exist` reads as itself. `textContent`, never `innerHTML`, so a hostile id
   *   in a pasted link is text and not markup.
   */
  constructor(gameId: string, navigate: Navigate) {
    this.#gameId = gameId;
    this.#navigate = navigate;
  }

  mount(container: HTMLElement): void {
    const root = document.createElement('div');
    root.id = 'game-placeholder';
    root.style.position = 'absolute';
    root.style.left = '0';
    root.style.top = '0';
    // The same fixed logical stage the lobby uses (§6.0), read from the one
    // place a size may come from. NO COORDINATE IS WRITTEN IN THIS FILE
    // (CLAUDE.md): the stage's box and the bar's height come from
    // core/layout.ts, and everything inside is centred by flexbox rather than
    // positioned, so there is nothing here for step 07 to have to find.
    root.style.width = `${String(stage.width)}px`;
    root.style.height = `${String(stage.height)}px`;
    // Below #top-bar, which is z-index 1 in index.html. Stated rather than
    // relied on, exactly as #lobby states its own 0.
    root.style.zIndex = '0';
    root.style.background = '#0b0f1c';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.alignItems = 'center';
    root.style.justifyContent = 'center';
    root.style.gap = '20px';
    // Clears the top bar, which overlays the stage's first 66px.
    root.style.paddingTop = `${String(topBar.height)}px`;
    root.style.boxSizing = 'border-box';
    root.style.fontFamily = 'Poppins, system-ui, -apple-system, sans-serif';
    root.style.color = '#ffffff';

    const heading = document.createElement('div');
    heading.id = 'game-placeholder-id';
    heading.style.fontSize = '34px';
    heading.style.fontWeight = '700';
    heading.textContent = `You are viewing: ${this.#gameId}`;
    root.appendChild(heading);

    const note = document.createElement('div');
    note.style.fontSize = '15px';
    note.style.opacity = '0.65';
    note.style.textAlign = 'center';
    note.textContent =
      'Placeholder screen. It proves the router mounts and tears down a screen. ' +
      'Step 06 replaces it with the real game shell.';
    root.appendChild(note);

    // A <button>, matching the top bar's five: focusable, keyboard-operable,
    // and reachable without a mouse. The placeholder needs a way back that is
    // not the browser's back button, because "the URL is shareable" means
    // somebody can arrive here without a history entry to go back to.
    const back = document.createElement('button');
    back.type = 'button';
    back.id = 'game-placeholder-back';
    back.textContent = 'Back to the lobby';
    back.style.font = 'inherit';
    back.style.fontSize = '15px';
    back.style.padding = '10px 22px';
    back.style.border = '1px solid rgba(255, 255, 255, 0.35)';
    back.style.borderRadius = '6px';
    back.style.background = 'transparent';
    back.style.color = 'inherit';
    back.style.cursor = 'pointer';
    const onBack = () => {
      this.#navigate(LOBBY_PATH);
    };
    back.addEventListener('click', onBack);
    this.#teardowns.push(() => {
      back.removeEventListener('click', onBack);
    });
    root.appendChild(back);

    container.appendChild(root);
    this.#root = root;
  }

  /**
   * Remove the listener, then the nodes, then forget both.
   *
   * Removing the root alone would already drop the listener with its element —
   * the explicit removal is here because it is the habit step 06 needs, where
   * the listeners are on the Pixi ticker and on `window` and are NOT inside the
   * subtree that disappears. Getting into the habit while it is free is the
   * cheapest time to do it.
   */
  teardown(): void {
    for (const undo of this.#teardowns) undo();
    this.#teardowns = [];
    this.#root?.remove();
    this.#root = null;
  }
}
