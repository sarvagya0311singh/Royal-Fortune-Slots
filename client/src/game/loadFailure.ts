// client/src/game/loadFailure.ts — WHAT THE PLAYER IS TOLD WHEN A GAME CANNOT
// START. Step 49 (debt 125).
//
// Today: `GameScreen.#fail` puts two lines on screen — what happened, and what
// to do — from `explainLoadFailure`, and keeps the error itself (addresses, HTTP
// statuses, the platform's JSON) for the console. Until step 49 the box showed
// `error.message` verbatim: "platform: WS slot.config #2 to ws://… returned HTTP
// 502. {"error":…,"hint":…}" — a developer's sentence on a player's screen.
// Later: the same two lines move onto the kit's popup (`Modal.ts`) with the other
// screens debt 67 names; the wording here would not change.
//
// STEP 42's RULE, applied to the client: the player sees what happened and what
// to do; the log keeps the detail. The classes below are read from the error
// messages the three loads throw (`core/http.ts`, `core/net/Socket.ts`,
// `core/assets.ts`); an error none of them matches gets the general sentence,
// never its own text. Wording DECIDED WITHOUT THE OWNER (step 49).
//
// WHY ITS OWN FILE: it is a pure function of an error, testable by eye and by a
// table, and `GameScreen.ts` is already the largest file in the client.

/** The two lines the player reads. */
export interface LoadFailureCopy {
  /** What happened, in the player's words. */
  readonly what: string;
  /** What to do about it. */
  readonly todo: string;
}

const AGAIN = 'Press the home button, then open the game again.';

/** What to tell the player about an error that stopped a game from starting. */
export function explainLoadFailure(error: unknown): LoadFailureCopy {
  const text = error instanceof Error ? error.message : String(error);
  if (text.startsWith('platform:')) {
    const status = /returned HTTP (\d{3})/.exec(text);
    if (status !== null) {
      const code = Number(status[1]);
      if (code === 401) return { what: 'Your session has ended.', todo: 'Reload the page to start a new one.' };
      if (code === 502 || code === 504) {
        return { what: "The game's server is not answering right now. Nothing was charged.", todo: AGAIN };
      }
      if (code >= 400 && code < 500) return { what: 'The game turned the request down. Nothing was charged.', todo: AGAIN };
      return { what: 'Something went wrong on our side. Nothing was charged.', todo: AGAIN };
    }
    if (/could not reach|could not be sent|closed/.test(text)) {
      return { what: 'The connection to the game was lost.', todo: 'Check your connection, then reload the page.' };
    }
  }
  return { what: 'Part of the game did not download, or could not be shown.', todo: 'Reload the page to try again.' };
}
